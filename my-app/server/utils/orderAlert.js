// server/utils/orderAlert.js
// Tells the business about orders on Telegram. Customer data is only included
// when someone has to contact the customer.
import { isConfigured, parseChatIds, sendMessage } from './telegram.js';
import { reportProblem } from './reportProblem.js';

const REPEAT_MS = 30 * 60 * 1000;
const lastFailure = new Map(); // phone, or email without one -> time

// Customers write these, so nothing in them can become a link
export const contactInfo = ({ name, phone, email }) => [
    `Nombre: ${name.replace(/[^\p{L}\p{M}'-]+/gu, ' ').trim().slice(0, 80)}`,
    `Teléfono: ${phone.replace(/[^\d+() -]/g, '').slice(0, 20)}`,
    `Correo: ${email.replace(/\s/g, '').slice(0, 100)}`,
].join('\n');

// Never throws: the order does not depend on the alert. Returns whether someone got it.
async function send(text) {
    const chatIds = process.env.TELEGRAM_CHAT_IDS;
    if (!isConfigured(chatIds)) {
        console.error('TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_IDS is missing: no order alerts are sent');
        return false;
    }
    const reached = await sendMessage(chatIds, text);
    if (reached < parseChatIds(chatIds).length) {
        await reportProblem('An order alert did not reach everyone on Telegram');
    }
    return reached > 0;
}

// Customers often try again right away, so each one is reported once
async function sendFailed(customer, reason) {
    const now = Date.now();
    lastFailure.forEach((time, key) => { if (now - time > REPEAT_MS) lastFailure.delete(key); });
    const customerKey = customer.phone.replace(/\D/g, '') || customer.email;
    if (lastFailure.has(customerKey)) return true;
    lastFailure.set(customerKey, now);
    const sent = await orderAlert.send(`Orden FALLIDA. ${reason}\n`
        + `Si no llega otra orden de este cliente, contáctenlo:\n${contactInfo(customer)}`);
    if (!sent) lastFailure.delete(customerKey);
    return sent;
}

export const orderAlert = { send, sendFailed };
