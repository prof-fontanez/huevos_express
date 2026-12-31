// server/utils/orderAlert.js
// Tells the business about an order on Telegram. Messages carry no customer data.
const token = () => process.env.TELEGRAM_BOT_TOKEN?.trim();

// TELEGRAM_CHAT_IDS="111, 222" -> ['111', '222']
export const getChatIds = () => (process.env.TELEGRAM_CHAT_IDS ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);

// The address has the token in it, so it must never be logged.
export async function callTelegram(method, params) {
    const response = await fetch(`https://api.telegram.org/bot${token()}/${method}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
        signal: AbortSignal.timeout(10000),
    });
    const { ok, result, description } = await response.json();
    if (!ok) throw new Error(description);
    return result;
}

// Never throws: the order is already in.
async function send(text) {
    const chatIds = getChatIds();
    if (!token() || !chatIds.length) {
        console.error('TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_IDS is missing: no order alerts are sent');
        return;
    }
    await Promise.all(chatIds.map(async (id) => {
        try {
            await callTelegram('sendMessage', { chat_id: id, text });
        } catch (error) {
            console.error('Telegram alert to %s failed:', id, error.message);
        }
    }));
}

export const orderAlert = { send };
