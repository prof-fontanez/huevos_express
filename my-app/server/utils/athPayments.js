// server/utils/athPayments.js
// Takes each ATH Móvil payment from creation to its final status.
//
//   OPEN         waiting for the customer to confirm in the ATH Móvil app
//   AUTHORIZING  the customer confirmed and we are collecting the money
//   COMPLETED    paid
//   CANCELLED    cancelled or expired, nothing was charged
//   FAILED       ATH Móvil refused the charge
//   REVIEW       we could not find out whether it was charged: check ATH Business
//
// The server, not the browser, follows the payment. Customers leave the page to
// confirm in the app, and phones pause pages that are in the background.
import crypto from 'crypto';
import db from '../db.js';
import * as athMovil from './athMovil.js';
import * as orderEmail from './orderEmail.js';
import { contactInfo, orderAlert } from './orderAlert.js';
import { reportProblem } from './reportProblem.js';

const POLL_MS = Number(process.env.ATHM_POLL_MS) || 3000;
const GIVE_UP_MINUTES = 15; // ATH Móvil expires payments after 10
const PENDING = ['OPEN', 'AUTHORIZING'];
const KEEP_PERSONAL_DATA_DAYS = 90; // the privacy page says so too

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// e.g. { Platos: 18, Caja: 200, alta: 20 }
export async function getPrices() {
    const [rows] = await db.execute('SELECT item, price FROM order_prices WHERE price > 0');
    return Object.fromEntries(rows.map(({ item, price }) => [item, Number(price)]));
}

export async function getPayment(id) {
    const [rows] = await db.execute(
        `SELECT *, created_at < NOW() - INTERVAL ${GIVE_UP_MINUTES} MINUTE AS is_stale
         FROM ath_payments WHERE id = ?`,
        [id]
    );
    return rows[0];
}

// Changes the status only if it is still one of `from`. Returns whether this
// call made the change, so each step runs once even with several callers.
// In the same step, it records that the business has to be told.
async function transition(id, from, to, referenceNumber = null) {
    const isFinal = !PENDING.includes(to);
    const [result] = await db.execute(
        `UPDATE ath_payments
         SET status = ?, reference_number = COALESCE(?, reference_number),
             auth_token = ${isFinal ? 'NULL' : 'auth_token'},
             notify_after = ${NOTIFY[to] ? 'NOW() + INTERVAL 2 MINUTE' : 'NULL'}
         WHERE id = ? AND status IN (${from.map(() => '?').join(', ')})`,
        [to, referenceNumber, id, ...from]
    );
    return result.affectedRows === 1;
}

const getOrder = ({ order_data: data }) => (typeof data === 'string' ? JSON.parse(data) : data);
const summary = (order, payment) => `${order.qty} ${order.type}, $${payment.total}`;

// Emails the order, and then alerts the business. The alert has the customer's
// contact information only if someone needs to call. Returns whether they know.
async function sendOrder(payment, { emailText, alertText, contact = false }) {
    const order = getOrder(payment);
    const emailed = await orderEmail.sendOrderEmail(order, payment.total, emailText);
    if (!emailed) reportProblem('A paid order could not be emailed');

    const alerted = await orderAlert.send([
        `${alertText}: ${summary(order, payment)}.`,
        order.priority === 'alta' && 'Prioridad alta.',
        emailed
            ? 'Revisen el correo para ver los detalles.'
            : 'OJO: el correo no se pudo enviar. Contacten al cliente para coordinar la entrega.',
        (contact || !emailed) && contactInfo(order),
    ].filter(Boolean).join('\n'));
    return emailed || alerted;
}

// What the business is told about each final status. Cancelled payments are not
// reported: many customers just change their mind.
const NOTIFY = {
    COMPLETED: (payment) => sendOrder(payment, {
        emailText: `PAGADO con ATH Móvil. Ref. ${payment.reference_number}`,
        alertText: 'Nueva orden PAGADA con ATH Móvil',
    }),
    REVIEW: (payment) => sendOrder(payment, {
        // The customer gets a copy of this email
        emailText: 'ATH Móvil, PENDIENTE DE CONFIRMAR. No pague otra vez; nos comunicaremos con usted.',
        alertText: 'Verifiquen en ATH Business si se cobró esta orden',
        contact: true,
    }),
    FAILED: (payment) => {
        const order = getOrder(payment);
        return orderAlert.sendFailed(order, `ATH Móvil no aprobó el pago y no se cobró: ${summary(order, payment)}.`);
    },
};

// The notice stays pending until someone got it, so a restart does not lose it
async function notifyBusiness(id) {
    const payment = await getPayment(id);
    if (await NOTIFY[payment.status](payment)) {
        await db.execute(
            'UPDATE ath_payments SET notify_after = NULL, updated_at = updated_at WHERE id = ?',
            [id]
        );
    }
}

// Sends the notices that were interrupted, or that nobody got
export async function sendPendingNotices() {
    try {
        const [rows] = await db.execute(
            'SELECT id FROM ath_payments WHERE notify_after < NOW() AND created_at > NOW() - INTERVAL 7 DAY'
        );
        for (const { id } of rows) {
            // Moving the time first keeps two servers from sending the same one
            const [{ affectedRows }] = await db.execute(
                `UPDATE ath_payments SET notify_after = NOW() + INTERVAL 10 MINUTE, updated_at = updated_at
                 WHERE id = ? AND notify_after < NOW()`,
                [id]
            );
            if (affectedRows && !stopping) await finishBeforeStopping(notifyBusiness(id));
        }
    } catch (error) {
        reportProblem('Could not send pending order notices', error);
    }
}

// The server waits for these when it is told to stop
let stopping = false;
const inProgress = new Set();
function finishBeforeStopping(work) {
    inProgress.add(work);
    return work.finally(() => inProgress.delete(work));
}

export async function stop() {
    stopping = true;
    await Promise.allSettled(inProgress);
}

async function complete(payment, referenceNumber) {
    if (await transition(payment.id, PENDING, 'COMPLETED', referenceNumber)) await notifyBusiness(payment.id);
}

async function authorize(payment) {
    if (!(await transition(payment.id, ['OPEN'], 'AUTHORIZING'))) return;

    try {
        const result = await athMovil.authorizePayment(payment.auth_token);
        if (result?.ecommerceStatus === 'COMPLETED') await complete(payment, result.referenceNumber);
    } catch (error) {
        console.error('ATH Móvil authorization error (%s):', payment.id, error.message);
        // If the outcome is uncertain, leave it as AUTHORIZING: the next checks
        // look it up. Never authorize again, to rule out a double charge.
        if (!error.rejected) return;

        const { ecommerceStatus, referenceNumber } = await athMovil.findPayment(payment.ecommerce_id);
        if (ecommerceStatus === 'COMPLETED') await complete(payment, referenceNumber);
        else if (await transition(payment.id, ['AUTHORIZING'], 'FAILED')) await notifyBusiness(payment.id);
    }
}

async function giveUp(payment) {
    if (payment.status === 'OPEN') {
        await cancel(payment.id);
    } else if (await transition(payment.id, ['AUTHORIZING'], 'REVIEW')) {
        reportProblem('ATH Móvil did not say whether an order was charged');
        await notifyBusiness(payment.id);
    }
}

// Moves a payment one step forward, if there is anything to do.
async function advance(id) {
    const payment = await getPayment(id);
    if (!payment || !PENDING.includes(payment.status)) return;

    let remote;
    try {
        remote = await athMovil.findPayment(payment.ecommerce_id);
    } catch (error) {
        if (payment.is_stale) await giveUp(payment);
        throw error;
    }

    if (remote.ecommerceStatus === 'COMPLETED') {
        await complete(payment, remote.referenceNumber);
    } else if (remote.ecommerceStatus === 'CANCEL') {
        await transition(id, PENDING, 'CANCELLED');
    } else if (payment.is_stale) {
        await giveUp(payment);
    } else if (remote.ecommerceStatus === 'CONFIRM' && payment.status === 'OPEN') {
        if (Number(remote.total) === Number(payment.total)) {
            await authorize(payment);
        } else {
            reportProblem('ATH Móvil has a different total for an order', `${id}: ${remote.total} vs ${payment.total}`);
            await cancel(id);
        }
    }
}

const tracked = new Set();

// Follows a payment until it reaches a final status. Safe to call repeatedly.
export async function track(id) {
    if (tracked.has(id)) return;
    tracked.add(id);

    let failures = 0;
    const stopAt = Date.now() + (GIVE_UP_MINUTES + 5) * 60 * 1000;
    try {
        while (!stopping && Date.now() < stopAt) {
            try {
                await finishBeforeStopping(advance(id));
                const payment = await getPayment(id);
                if (!payment || !PENDING.includes(payment.status)) return;
            } catch (error) {
                console.error('ATH Móvil payment check failed (%s):', id, error.message);
                failures += 1; // one alone is usually a brief network problem
                if (failures === 5) reportProblem('Payments cannot be checked', error);
            }
            await sleep(POLL_MS);
        }
    } finally {
        tracked.delete(id);
    }
}

// An old database would leave charged orders halfway, so the server must not
// start with one. Render then keeps the previous version running.
export async function checkDatabase() {
    try {
        await db.execute('SELECT notify_after FROM ath_payments LIMIT 1');
    } catch (error) {
        if (error.code === 'ER_BAD_FIELD_ERROR') throw new Error('Run migrations/002_order_notices.sql first', { cause: error });
        console.error('Could not check the database:', error.message); // the site can start without it
    }
}

// Picks up payments that were in progress when the server stopped.
export async function resumePendingPayments() {
    if (!athMovil.isConfigured()) return;
    if (!orderEmail.isConfigured()) {
        console.error('EMAILJS_PRIVATE_KEY is missing: paid orders will not be emailed');
    }
    try {
        const [rows] = await db.execute(
            "SELECT id FROM ath_payments WHERE status IN ('OPEN', 'AUTHORIZING')"
        );
        rows.forEach(({ id }) => track(id));
    } catch (error) {
        reportProblem('Could not resume ATH Móvil payments', error);
    }
}

// Deletes who ordered and where from old payments. The amount, reference, dates,
// and what was ordered stay, for the business records.
export async function deleteOldPersonalData() {
    try {
        const [{ affectedRows }] = await db.execute(
            // updated_at would change by itself, and it says when the order was paid
            `UPDATE ath_payments
             SET order_data = JSON_OBJECT(
                     'qty', order_data->'$.qty', 'type', order_data->'$.type', 'priority', order_data->'$.priority'),
                 updated_at = updated_at
             WHERE created_at < NOW() - INTERVAL ${KEEP_PERSONAL_DATA_DAYS} DAY
               AND status NOT IN ('OPEN', 'AUTHORIZING')
               AND JSON_CONTAINS_PATH(order_data, 'one', '$.name')`
        );
        if (affectedRows) console.log('Deleted the personal data of %d old payments', affectedRows);
    } catch (error) {
        reportProblem('Could not delete old personal data', error);
    }
}

export async function create({ order, athPhone, total, items }) {
    const { ecommerceId, auth_token: authToken } = await athMovil.createPayment({
        total,
        phoneNumber: athPhone,
        metadata: `${order.qty} ${order.type}`,
        items,
    });

    const id = crypto.randomUUID();
    try {
        await db.execute(
            `INSERT INTO ath_payments (id, ecommerce_id, auth_token, total, order_data)
             VALUES (?, ?, ?, ?, ?)`,
            [id, ecommerceId, authToken, total, JSON.stringify(order)]
        );
    } catch (error) {
        // Nobody would follow it, so the customer must not be asked to confirm
        await athMovil.cancelPayment(ecommerceId).catch(() => {});
        throw error;
    }
    track(id);
    return id;
}

// Only works before we start collecting. Marking it first guarantees that a
// confirmation arriving at the same moment is not charged.
export async function cancel(id) {
    if (!(await transition(id, ['OPEN'], 'CANCELLED'))) return;
    const { ecommerce_id: ecommerceId } = await getPayment(id);
    try {
        await athMovil.cancelPayment(ecommerceId);
    } catch (error) {
        console.error('ATH Móvil cancel error (%s):', id, error.message);
    }
}
