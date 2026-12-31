// server/utils/orderAlert.js
// Tells the business about orders on Telegram. Customer data is only included
// when someone has to contact the customer.
import { isConfigured, sendMessage } from './telegram.js';
import { reportProblem } from './reportProblem.js';

const REPEAT_MS = 30 * 60 * 1000;
const lastFailure = new Map(); // phone, or email without one -> time

// Customers write these, so nothing in them can become a link
export const contactInfo = ({ name, phone, email }) => [
    `Nombre: ${name.replace(/[^\p{L}\p{M}'-]+/gu, ' ').trim().slice(0, 80)}`,
    `Teléfono: ${phone.replace(/[^\d+() -]/g, '').slice(0, 20)}`,
    `Correo: ${email.replace(/\s/g, '').slice(0, 100)}`,
].join('\n');

// Never throws: the order does not depend on the alert.
async function send(text) {
    const chatIds = process.env.TELEGRAM_CHAT_IDS;
    if (!isConfigured(chatIds)) {
        console.error('TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_IDS is missing: no order alerts are sent');
    } else if (!(await sendMessage(chatIds, text))) {
        await reportProblem('An order alert did not reach everyone on Telegram');
    }
}

// Customers often try again right away, so each one is reported once
async function sendFailed(customer, reason) {
    const now = Date.now();
    lastFailure.forEach((time, key) => { if (now - time > REPEAT_MS) lastFailure.delete(key); });
    const customerKey = customer.phone.replace(/\D/g, '') || customer.email;
    if (lastFailure.has(customerKey)) return;
    lastFailure.set(customerKey, now);
    await orderAlert.send(`Orden FALLIDA. ${reason}\n`
        + `Si no llega otra orden de este cliente, contáctenlo:\n${contactInfo(customer)}`);
}

export const orderAlert = { send, sendFailed };
