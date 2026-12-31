// Never sends alerts: orderAlert.send is mocked.
import { after, before, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';

let server, url, alerts, failedAlerts;

before(async () => {
    const { orderAlert } = await import('../utils/orderAlert.js');
    alerts = mock.method(orderAlert, 'send', async () => {});
    failedAlerts = mock.method(orderAlert, 'sendFailed', async () => {});
    const { default: router } = await import('../routes/notifications.js');
    const app = express();
    app.set('trust proxy', 1); // lets each request choose its own IP
    app.use(express.json());
    app.use('/api/notify-order', router);
    server = http.createServer(app);
    await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
    url = `http://127.0.0.1:${server.address().port}/api/notify-order`;
});

after(() => {
    server.closeAllConnections();
    server.close();
});

const notify = (ip, body = {}, path = '') => fetch(url + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip },
    body: JSON.stringify(body),
});

test('sends a fixed message and does not reveal who gets it', async () => {
    const res = await notify('10.0.0.1', { customerName: 'visita http://malo.example' });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    assert.deepEqual(alerts.mock.calls[0].arguments, ['Nueva orden para pagar al recibir. Revisen el correo para ver los detalles.']);
});

test('reports an order that the browser could not email', async () => {
    const customer = { name: 'Ana', phone: '787-123-4567', email: 'a@b.co' };
    assert.equal((await notify('10.0.0.3', customer, '/failed')).status, 200);
    assert.deepEqual(failedAlerts.mock.calls[0].arguments[0], customer);
    for (const bad of [{ name: ' ' }, { phone: undefined }, { email: 'x' }, { name: 'x'.repeat(201) }]) {
        assert.equal((await notify('10.0.0.4', { ...customer, ...bad }, '/failed')).status, 400);
    }
    assert.equal(failedAlerts.mock.callCount(), 1);
});

test('limits the alerts from one address', async () => {
    const before = alerts.mock.callCount();
    const codes = [];
    for (let i = 0; i < 7; i += 1) codes.push((await notify('10.0.0.2')).status);
    assert.deepEqual(codes, [200, 200, 200, 200, 200, 429, 429]);
    assert.equal(alerts.mock.callCount() - before, 5);
});

test('limits the total from many addresses', async () => {
    for (let i = 0; i < 40; i += 1) await notify(`10.0.1.${i}`);
    assert.equal(alerts.mock.callCount(), 30 - 5); // five were for failed orders
    assert.equal((await notify('10.0.2.1')).status, 429);
});
