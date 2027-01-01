// Runs the payment routes against a real MySQL and a fake ATH Móvil API.
// Creates and drops its own database. Never contacts ATH Móvil or sends alerts or email.
//
//   TEST_DB_USER=root TEST_DB_PASSWORD=... npm test
import { after, before, beforeEach, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import http from 'node:http';
import tls from 'node:tls';
import express from 'express';
import mysql from 'mysql2/promise';

const DB = 'huevos_express_payments_test';
const { TEST_DB_HOST: host = '127.0.0.1', TEST_DB_USER: user = 'root', TEST_DB_PASSWORD: password = '' } = process.env;

// ---- Fake ATH Móvil: `ath` holds what it will answer ----
let ath;
const fakeAth = http.createServer(async (req, res) => {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const body = raw ? JSON.parse(raw) : {};
    const name = req.url.split('/').pop();
    ath.calls.push({ name, body, auth: req.headers.authorization });
    const ok = (data) => res.end(JSON.stringify({ status: 'success', data }));
    const fail = (errorcode) => res.end(JSON.stringify({ status: 'error', message: 'x', errorcode, data: null }));

    if (name === 'payment') {
        if (ath.createError) return fail(ath.createError);
        ath.total = body.total;
        return ok({ ecommerceId: ath.ecommerceId, auth_token: 'jwt' });
    }
    if (name === 'findPayment') {
        return ok({ ecommerceStatus: ath.status, total: ath.total, referenceNumber: ath.status === 'COMPLETED' ? 'ref-1' : '' });
    }
    if (name === 'authorization') {
        if (ath.authorizeError) return fail(ath.authorizeError);
        ath.status = 'COMPLETED';
        if (ath.dropAuthorizeResponse) return req.socket.destroy(); // charged, but we never hear back
        return ok({ ecommerceStatus: 'COMPLETED', referenceNumber: 'ref-1' });
    }
    if (name === 'cancel') {
        ath.status = 'CANCEL';
        return ok('Payment Cancelled.');
    }
});

// ---- Fake EmailJS: refuses the first `emailFailures` requests ----
let emails;
let emailFailures;
const fakeEmailJs = http.createServer(async (req, res) => {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    if (emailFailures > 0) {
        emailFailures -= 1;
        res.statusCode = 500;
        return res.end('try later');
    }
    emails.push(JSON.parse(raw));
    return res.end('OK');
});

const listen = (server) => new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${server.address().port}`));
});
// The alert goes out after the email
const waitForAlert = async () => {
    for (let i = 0; i < 100 && !alerts.mock.callCount(); i += 1) await new Promise((resolve) => setTimeout(resolve, 20));
    assert.equal(alerts.mock.callCount(), 1);
    return alerts.mock.calls[0].arguments[0];
};
const calls = (name) => ath.calls.filter((call) => call.name === name);

let root, api, apiServer, db, payments, notices, alerts, failedAlerts;

before(async () => {
    const key = crypto.randomBytes(32);
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);
    const encrypted = cipher.update(password, 'utf8', 'hex') + cipher.final('hex');
    Object.assign(process.env, {
        DB_HOST: host, DB_USER: user, DB_NAME: DB,
        ENCRYPTION_KEY: key.toString('hex'), DB_PASSWORD: `${iv.toString('hex')}:${encrypted}`,
        ATHM_BASE_URL: await listen(fakeAth), ATHM_PUBLIC_TOKEN: 'public', ATHM_POLL_MS: '20',
        EMAILJS_URL: await listen(fakeEmailJs), EMAILJS_PRIVATE_KEY: 'private', EMAILJS_RETRY_MS: '10', DB_TIMEOUT_MS: '2000',
    });

    root = await mysql.createConnection({ host, user, password, multipleStatements: true });
    await root.query(`DROP DATABASE IF EXISTS ${DB}; CREATE DATABASE ${DB}; USE ${DB};`);
    for (const file of ['001_ath_movil.sql', '002_order_notices.sql', '003_delivery_orders.sql']) {
        await root.query(await fs.readFile(new URL(`../migrations/${file}`, import.meta.url), 'utf8'));
    }
    assert.deepEqual((await root.query('SELECT item, price FROM order_prices ORDER BY price'))[0]
        .map(({ item, price }) => [item, price]), [['Platos', '12.00'], ['alta', '20.00'], ['Caja', '140.00']]);
    // Cents, to catch rounding errors, and one type without a price
    await root.query("UPDATE order_prices SET price = 18.10 WHERE item = 'Platos'; DELETE FROM order_prices WHERE item = 'Caja'");

    const { orderAlert } = await import('../utils/orderAlert.js');
    alerts = mock.method(orderAlert, 'send', async () => true);
    failedAlerts = mock.method(orderAlert, 'sendFailed', async () => true);
    payments = await import('../utils/athPayments.js');
    notices = await import('../utils/orderNotices.js');
    db = (await import('../db.js')).default;
    const { default: router } = await import('../routes/payments.js');
    const app = express();
    app.set('trust proxy', 1); // lets each test use its own IP for the rate limit
    app.use(express.json());
    app.use('/api/payments', router);
    app.use('/api/payments/orders', (await import('../routes/orders.js')).default);
    app.use('/api/payments/health', (await import('../routes/health.js')).default);
    apiServer = http.createServer(app);
    api = `${await listen(apiServer)}/api/payments`;
});

after(async () => {
    await db.end();
    await root.query(`DROP DATABASE ${DB}`);
    await root.end();
    for (const server of [apiServer, fakeAth, fakeEmailJs]) {
        server.closeAllConnections();
        server.close();
    }
});

let ip = 0;
beforeEach(() => {
    ip += 1;
    ath = { ecommerceId: crypto.randomUUID(), status: 'OPEN', calls: [] };
    alerts.mock.resetCalls();
    failedAlerts.mock.resetCalls();
    emails = [];
    emailFailures = 0;
});

const ORDER = {
    name: 'Ana', business: 'Café', address: 'Calle 1', city: 'Cidra', zip: '00739',
    phone: '787', email: 'a@b.co', qty: '3', type: 'Platos', priority: 'normal', message: '',
};

const request = async (method, path, body) => {
    const res = await fetch(api + path, {
        method,
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': `10.0.0.${ip}` },
        body: body && JSON.stringify(body),
    });
    return { code: res.status, body: await res.json() };
};
const start = (order = {}, rest = {}) => request('POST', '/ath-movil', {
    order: { ...ORDER, ...order }, athPhone: '(787) 123-4567', expectedTotal: 54.3, ...rest,
});
const waitForEmail = async () => {
    for (let i = 0; i < 100 && !emails.length; i += 1) {
        await new Promise((resolve) => setTimeout(resolve, 20));
    }
    assert.equal(emails.length, 1);
    return emails[0];
};
const waitFor = async (id, status) => {
    for (let i = 0; i < 100; i += 1) {
        const { body } = await request('GET', `/ath-movil/${id}`);
        if (body.status === status) return body;
        await new Promise((resolve) => setTimeout(resolve, 20));
    }
    assert.fail(`never became ${status}`);
};

test('refuses a database server signed by another authority', async () => {
    const { getSslOptions } = await import('../db.js');
    const ssl = getSslOptions(tls.rootCertificates[0]);
    await assert.rejects(mysql.createConnection({ host, user, password, ssl }), /certificate/i);
});

test('repairs a badly pasted certificate, and reports one it cannot read', async () => {
    const { getSslOptions } = await import('../db.js');
    const pem = tls.rootCertificates.find((text) => new crypto.X509Certificate(text).ca);
    const { ca } = getSslOptions(pem);
    assert.equal(new crypto.X509Certificate(ca).fingerprint256, new crypto.X509Certificate(pem).fingerprint256);
    for (const pasted of [`"${pem}"`, pem.replaceAll('\n', ' '), pem.replaceAll('\n', '\\n'), pem.replaceAll('\n', '\r\n'), `DB_SSL_CA=${pem}`]) {
        assert.deepEqual(getSslOptions(pasted), { ca, rejectUnauthorized: true });
    }

    const log = mock.method(console, 'warn', () => {});
    for (const wrong of ['-----BEGIN CERTIFICATE-----\nsubject=CN=MySQL\n-----END CERTIFICATE-----', pem.slice(0, 300), 'x']) {
        assert.deepEqual(getSslOptions(wrong), { rejectUnauthorized: false });
    }
    assert.equal(log.mock.callCount(), 3);
    log.mock.restore();
});

test('lists prices as numbers', async () => {
    assert.deepEqual((await request('GET', '/prices')).body, {
        prices: { Platos: 18.1, alta: 20 }, athMovil: true,
    });
});

test('charges once after the customer confirms, and notifies the business once', async () => {
    const { code, body } = await start();
    assert.equal(code, 201);
    assert.equal(body.total, 54.3);
    assert.equal(calls('payment')[0].body.phoneNumber, '7871234567');
    await waitFor(body.id, 'OPEN');
    assert.equal(calls('authorization').length, 0);

    ath.status = 'CONFIRM';
    assert.equal((await waitFor(body.id, 'COMPLETED')).referenceNumber, 'ref-1');
    assert.equal(calls('authorization').length, 1);
    assert.equal(calls('authorization')[0].auth, 'Bearer jwt');
    assert.equal(await waitForAlert(), 'Nueva orden PAGADA con ATH Móvil: 3 Platos, $54.30.\nRevisen el correo para ver los detalles.');
    const email = await waitForEmail();
    assert.equal(email.accessToken, 'private');
    assert.equal(email.template_params.name, 'Ana');
    assert.equal(email.template_params.business, 'Café');
    assert.equal(email.template_params.message, 'Total: $54.30\nPago: PAGADO con ATH Móvil. Ref. ref-1');
    assert.match(email.template_params.googleMapsLink, /Cidra/);
    const [[row]] = await db.query('SELECT auth_token FROM ath_payments WHERE id = ?', [body.id]);
    assert.equal(row.auth_token, null);
});

test('takes a home order without a business, and maps the address', async () => {
    const { code, body } = await start({ business: '' });
    assert.equal(code, 201);
    ath.status = 'CONFIRM';
    await waitFor(body.id, 'COMPLETED');
    const { template_params: params } = await waitForEmail();
    assert.equal(params.business, 'N/A');
    assert.equal(new URL(params.googleMapsLink).searchParams.get('q'), 'Calle 1, Cidra, PR 00739');
});

test('adds the high-priority charge once per order', async () => {
    const { code, body } = await start({ priority: 'alta' }, { expectedTotal: 74.3 });
    assert.equal(code, 201);
    assert.equal(body.total, 74.3);
    assert.deepEqual(calls('payment')[0].body.items.map((i) => [i.name, i.quantity, i.price]),
        [['Platos', 3, 18.1], ['Prioridad alta', 1, 20]]);
    await request('POST', `/ath-movil/${body.id}/cancel`);
});

test('refuses bad orders without contacting ATH Móvil', async () => {
    assert.equal((await start({}, { expectedTotal: 1 })).code, 409);
    assert.equal((await start({ priority: 'alta' })).code, 409); // total without the charge
    assert.equal((await start({ qty: '2' })).code, 400);
    assert.equal((await start({ type: 'Caja', qty: '1' })).code, 400); // no price
    assert.equal((await start({ type: 'constructor' })).code, 400);
    assert.equal((await start({ name: ' ' })).code, 400);
    assert.equal((await start({ business: 'x'.repeat(201) })).code, 400);
    assert.equal((await start({}, { athPhone: '123' })).code, 400);
    assert.equal(ath.calls.length, 0);
});

test('reports a refused payment request', async () => {
    ath.createError = 'BTRA_0001';
    assert.equal((await start()).code, 502);
    assert.equal(failedAlerts.mock.callCount(), 0); // the customer can correct the phone
});

test('alerts the business when ATH Móvil is not working', async () => {
    ath.createError = 'BTRA_9999';
    assert.equal((await start()).code, 502);
    assert.equal(failedAlerts.mock.calls[0].arguments[0].name, 'Ana');
});

test('concurrent callers authorize only once', async () => {
    const { body } = await start();
    ath.status = 'CONFIRM';
    // A second server process has its own `tracked` set
    const other = await import('../utils/athPayments.js?second');
    await Promise.all([other.track(body.id), payments.track(body.id)]);
    await waitFor(body.id, 'COMPLETED');
    assert.equal(calls('authorization').length, 1);
    await waitForEmail();
    await waitForAlert();
});

test('a lost authorization response is looked up, not retried', async () => {
    const { body } = await start();
    Object.assign(ath, { dropAuthorizeResponse: true, status: 'CONFIRM' });
    await waitFor(body.id, 'COMPLETED');
    assert.equal(calls('authorization').length, 1);
});

test('emails a paid order even if EmailJS fails at first', async () => {
    emailFailures = 2;
    const { body } = await start();
    ath.status = 'CONFIRM';
    await waitFor(body.id, 'COMPLETED');
    await waitForEmail();
});

test('a payment still completes if EmailJS is down, and the alert says so', async () => {
    emailFailures = 99;
    const { body } = await start({ priority: 'alta' }, { expectedTotal: 74.3 });
    ath.status = 'CONFIRM';
    await waitFor(body.id, 'COMPLETED');
    const alert = await waitForAlert();
    assert.equal(emailFailures, 96); // three attempts
    assert.match(alert, /Prioridad alta\.\nOJO: el correo no se pudo enviar/);
    assert.match(alert, /Nombre: Ana\nTeléfono: 787\nCorreo: a@b\.co$/);
});

test('a refused charge fails', async () => {
    const { body } = await start();
    Object.assign(ath, { authorizeError: 'BTRA_0004', status: 'CONFIRM' });
    await waitFor(body.id, 'FAILED');
    assert.equal(failedAlerts.mock.callCount(), 1);
    const [customer, reason] = failedAlerts.mock.calls[0].arguments;
    assert.equal(customer.name, 'Ana');
    assert.match(reason, /no aprobó el pago.*3 Platos, \$54\.30/);
    assert.equal(alerts.mock.callCount(), 0);
    assert.equal(emails.length, 0);
});

test('an uncertain charge ends in review, never a second charge', async () => {
    const { body } = await start();
    Object.assign(ath, { authorizeError: 'BTRA_9999', status: 'CONFIRM' });
    await waitFor(body.id, 'AUTHORIZING');
    await db.query('UPDATE ath_payments SET created_at = NOW() - INTERVAL 16 MINUTE WHERE id = ?', [body.id]);
    await waitFor(body.id, 'REVIEW');
    assert.equal(calls('authorization').length, 1);
    assert.match(await waitForAlert(), /Verifiquen en ATH Business[^]*Teléfono: 787/);
    assert.match((await waitForEmail()).template_params.message, /PENDIENTE DE CONFIRMAR/);
});

test('a cancelled payment is never charged', async () => {
    const { body } = await start();
    const cancelled = await request('POST', `/ath-movil/${body.id}/cancel`);
    assert.equal(cancelled.body.status, 'CANCELLED');
    ath.status = 'CONFIRM'; // confirmed at the last moment
    await new Promise((resolve) => setTimeout(resolve, 100));
    assert.equal(calls('authorization').length, 0);
});

test('an expired payment is cancelled', async () => {
    const { body } = await start();
    ath.status = 'CANCEL';
    await waitFor(body.id, 'CANCELLED');
});

test('a different amount is never charged', async () => {
    const { body } = await start();
    Object.assign(ath, { total: 1, status: 'CONFIRM' });
    await waitFor(body.id, 'CANCELLED');
    assert.equal(calls('authorization').length, 0);
});

test('a restarted server finishes pending payments', async () => {
    const id = crypto.randomUUID();
    await db.query("INSERT INTO ath_payments (id, ecommerce_id, auth_token, total, order_data) VALUES (?, ?, 'jwt', 5, ?)",
        [id, ath.ecommerceId, JSON.stringify(ORDER)]);
    Object.assign(ath, { total: 5, status: 'CONFIRM' });
    await payments.resumePendingPayments();
    await waitFor(id, 'COMPLETED');
});

test('deletes personal data after 90 days, and keeps the sale', async () => {
    const add = async (days, status) => {
        const id = crypto.randomUUID();
        await db.query(`INSERT INTO ath_payments (id, ecommerce_id, status, total, reference_number, order_data, created_at, updated_at)
            VALUES (?, ?, ?, 54.3, 'ref-9', ?, NOW() - INTERVAL ? DAY, NOW() - INTERVAL ? DAY)`,
        [id, id, status, JSON.stringify({ ...ORDER, qty: 3 }), days, days]);
        return id;
    };
    const read = async (id) => (await db.query('SELECT * FROM ath_payments WHERE id = ?', [id]))[0][0];
    const old = await Promise.all(['COMPLETED', 'CANCELLED', 'FAILED', 'REVIEW'].map((status) => add(91, status)));
    const untouched = [await add(89, 'COMPLETED'), await add(91, 'OPEN')];
    const before = await Promise.all([...old, ...untouched].map(read));

    await payments.deleteOldPersonalData();
    await payments.deleteOldPersonalData(); // a second run changes nothing

    const now = await Promise.all([...old, ...untouched].map(read));
    old.forEach((_, i) => assert.deepEqual(now[i], { ...before[i], order_data: { qty: 3, type: 'Platos', priority: 'normal' } }));
    assert.deepEqual(now.slice(old.length), before.slice(old.length));
});

const readPayment = async (id) => (await db.query('SELECT * FROM ath_payments WHERE id = ?', [id]))[0][0];
const addPayment = async (status, notifyAfter) => {
    const id = crypto.randomUUID();
    await db.query(`INSERT INTO ath_payments (id, ecommerce_id, status, total, reference_number, order_data, updated_at, notify_after)
        VALUES (?, ?, ?, 54.3, 'ref-9', ?, NOW() - INTERVAL 1 HOUR, ${notifyAfter})`, [id, id, status, JSON.stringify(ORDER)]);
    return id;
};

test('sends the notice that a restart interrupted, once, and keeps the payment time', async () => {
    const paid = await addPayment('COMPLETED', 'NOW() - INTERVAL 1 MINUTE');
    const failed = await addPayment('FAILED', 'NOW() - INTERVAL 1 MINUTE');
    await addPayment('COMPLETED', 'NOW() + INTERVAL 1 MINUTE'); // another server may be sending it
    await addPayment('COMPLETED', 'NULL'); // already sent
    const before = await readPayment(paid);

    await Promise.all([notices.sendPendingNotices(), notices.sendPendingNotices()]);
    await notices.sendPendingNotices();

    assert.equal(emails.length, 1);
    assert.match(emails[0].template_params.message, /PAGADO con ATH Móvil. Ref. ref-9/);
    assert.equal(alerts.mock.callCount(), 1);
    assert.equal(failedAlerts.mock.callCount(), 1);
    assert.deepEqual(await readPayment(paid), { ...before, notify_after: null });
    assert.equal((await readPayment(failed)).notify_after, null);
});

test('a notice that nobody got stays pending', async () => {
    emailFailures = 99;
    alerts.mock.mockImplementationOnce(async () => false);
    const id = await addPayment('REVIEW', 'NOW() - INTERVAL 1 MINUTE');
    await notices.sendPendingNotices();
    assert.ok((await readPayment(id)).notify_after > new Date());

    emailFailures = 0;
    await db.query('UPDATE ath_payments SET notify_after = NOW() - INTERVAL 1 MINUTE WHERE id = ?', [id]);
    await notices.sendPendingNotices();
    assert.equal(emails.length, 1);
    assert.equal((await readPayment(id)).notify_after, null);
});

test('does not start with a database without the last migration', async () => {
    await payments.checkDatabase();
    await root.query('ALTER TABLE ath_payments RENAME COLUMN notify_after TO x');
    await assert.rejects(payments.checkDatabase(), /002_order_notices/);
    await root.query('ALTER TABLE ath_payments RENAME COLUMN x TO notify_after');
});

test('gives up if the database does not answer, and works again afterwards', async () => {
    // More than the pool's 10 connections, so that some are waiting for one
    const slow = Array.from({ length: 12 }, () => db.execute('SELECT SLEEP(20)'));
    for (const { status, reason } of await Promise.allSettled(slow)) {
        assert.equal(status, 'rejected');
        assert.equal(reason.code, 'DB_TIMEOUT');
    }
    assert.equal((await db.execute('SELECT 1 AS n'))[0][0].n, 1);
});

test('asks ATH Móvil to cancel if the payment could not be saved', async () => {
    await root.query('ALTER TABLE ath_payments RENAME COLUMN order_data TO x');
    try {
        assert.equal((await start()).code, 502);
    } finally {
        await root.query('ALTER TABLE ath_payments RENAME COLUMN x TO order_data');
    }
    assert.equal(calls('cancel').length, 1);
});

test('charges the current price, even if an older one is on the page', async () => {
    const shown = async () => (await request('GET', '/prices')).body.prices.Platos;
    assert.equal(await shown(), 18.1);
    await root.query("UPDATE order_prices SET price = 19 WHERE item = 'Platos'");
    try {
        assert.equal(await shown(), 18.1);
        assert.equal((await start()).code, 409);
        assert.equal(await shown(), 19); // the page can now show the right one
    } finally {
        await root.query("UPDATE order_prices SET price = 18.10 WHERE item = 'Platos'");
    }
});

test('the health check says whether the database answers', async () => {
    assert.deepEqual(await request('GET', '/health'), { code: 200, body: { ok: true } });
    const down = mock.method(db, 'execute', async () => { throw new Error('down'); });
    assert.deepEqual(await request('GET', '/health'), { code: 503, body: { ok: false } });
    down.mock.restore();
});

// ---- Orders to be paid on delivery ----

const placeOrder = (order = {}, rest = {}) => request('POST', '/orders', {
    id: crypto.randomUUID(), order: { ...ORDER, ...order }, expectedTotal: 54.3, ...rest,
});
const waitUntilSent = async (id) => {
    for (let i = 0; i < 100 && (await readPayment(id)).notify_after; i += 1) await new Promise((resolve) => setTimeout(resolve, 20));
    assert.equal((await readPayment(id)).notify_after, null);
};

test('saves, emails, and reports an order to be paid on delivery', async () => {
    const { code, body } = await placeOrder({ business: '', message: 'Hola', priority: 'alta' }, { expectedTotal: 74.3 });
    assert.equal(code, 201);
    await waitUntilSent(body.id);
    const { status, total, order_data: order } = await readPayment(body.id);
    assert.deepEqual([status, total, order.name, order.qty], ['ON_DELIVERY', '74.30', 'Ana', 3]);
    assert.equal(emails.length, 1);
    assert.equal(emails[0].template_params.message, 'Hola\nTotal: $74.30\nPago: al recibir');
    assert.equal(emails[0].template_params.total, '$74.30');
    assert.equal(emails[0].template_params.payment, 'al recibir');
    assert.equal(emails[0].template_params.business, 'N/A');
    assert.equal(new URL(emails[0].template_params.googleMapsLink).searchParams.get('q'), 'Calle 1, Cidra, PR 00739');
    assert.equal(alerts.mock.calls[0].arguments[0],
        'Nueva orden para pagar al recibir: 3 Platos, $74.30.\nPrioridad alta.\nRevisen el correo para ver los detalles.');
});

test('takes an order once, even if the browser sends it again', async () => {
    const id = crypto.randomUUID();
    const answers = await Promise.all([placeOrder({}, { id }), placeOrder({}, { id })]);
    assert.deepEqual(answers.map(({ code }) => code).sort(), [200, 201]);
    await waitUntilSent(id);
    assert.equal(emails.length, 1);
});

test('refuses orders that are not valid, or whose price changed', async () => {
    for (const bad of [{ qty: '99' }, { email: 'x' }, { name: ' ' }, { type: 'x' }]) assert.equal((await placeOrder(bad)).code, 400);
    assert.equal((await placeOrder({}, { id: 'x' })).code, 400);
    assert.equal((await placeOrder({}, { expectedTotal: 1 })).code, 409);
    assert.equal(emails.length, 0);
});

test('takes an order without prices, as nothing is charged now', async () => {
    const { code, body } = await placeOrder({ type: 'Caja', qty: '1' }, { expectedTotal: null }); // Caja has no price here
    assert.equal(code, 201);
    await waitUntilSent(body.id);
    assert.equal(emails[0].template_params.message, 'Pago: al recibir');
    assert.equal(emails[0].template_params.total, 'Por confirmar');
    assert.match(alerts.mock.calls[0].arguments[0], /^Nueva orden para pagar al recibir: 1 Caja\.\n/);
});

test('an order that cannot be saved is emailed right away, or refused if nobody gets it', async () => {
    await root.query('DELETE FROM ath_payments WHERE ecommerce_id IS NULL');
    await root.query('ALTER TABLE ath_payments MODIFY ecommerce_id VARCHAR(64) NOT NULL'); // as before the migration
    try {
        assert.equal((await placeOrder()).code, 201);
        assert.equal(emails.length, 1);
        emailFailures = 99;
        alerts.mock.mockImplementationOnce(async () => false);
        assert.equal((await placeOrder()).code, 502);
    } finally {
        await root.query('ALTER TABLE ath_payments MODIFY ecommerce_id VARCHAR(64) NULL');
    }
});

test('an order to be paid on delivery survives a restart, and loses its personal data after 90 days', async () => {
    const id = crypto.randomUUID();
    await db.query(`INSERT INTO ath_payments (id, status, order_data, created_at, notify_after)
        VALUES (?, 'ON_DELIVERY', ?, NOW() - INTERVAL 5 MINUTE, NOW() - INTERVAL 1 MINUTE)`, [id, JSON.stringify(ORDER)]);
    await notices.sendPendingNotices();
    assert.equal(emails.length, 1);
    await db.query('UPDATE ath_payments SET created_at = NOW() - INTERVAL 91 DAY WHERE id = ?', [id]);
    await payments.deleteOldPersonalData();
    assert.deepEqual((await readPayment(id)).order_data, { qty: '3', type: 'Platos', priority: 'normal' });
});
