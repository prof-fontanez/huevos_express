// server/utils/orderNotices.js
// Tells the business about orders, by email and Telegram. What is pending is in
// the database (`notify_after`), so a restart does not lose it.
import db from '../db.js';
import * as orderEmail from './orderEmail.js';
import { contactInfo, orderAlert } from './orderAlert.js';
import { reportProblem } from './reportProblem.js';

const getOrder = ({ order_data: data }) => (typeof data === 'string' ? JSON.parse(data) : data);
const summary = ({ qty, type }, { total }) => [`${qty} ${type}`, total && `$${total}`].filter(Boolean).join(', ');

// Emails the order, and then alerts the business. The alert has the customer's
// contact information only if someone needs to call. Returns whether they know.
async function sendOrder(payment, { emailText, alertText, contact = false }) {
    const order = getOrder(payment);
    const emailed = await orderEmail.sendOrderEmail(order, payment.total, emailText);
    if (!emailed) reportProblem('An order could not be emailed');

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

// What the business is told about each status that needs it. Cancelled payments are not
// reported: many customers just change their mind.
export const NOTIFY = {
    ON_DELIVERY: (payment) => sendOrder(payment, {
        emailText: 'al recibir',
        alertText: 'Nueva orden para pagar al recibir',
    }),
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
export async function notifyBusiness(id) {
    const [[payment]] = await db.execute('SELECT * FROM ath_payments WHERE id = ?', [id]);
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
export const isStopping = () => stopping;

const inProgress = new Set();
export function finishBeforeStopping(work) {
    inProgress.add(work);
    return work.finally(() => inProgress.delete(work));
}

export async function stop() {
    stopping = true;
    await Promise.allSettled(inProgress);
}
