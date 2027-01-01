// server/utils/telegram.js
// Sends messages through the Telegram bot.
const token = () => process.env.TELEGRAM_BOT_TOKEN?.trim();

// "111, 222" -> ['111', '222']
export const parseChatIds = (value) => (value ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);

export const isConfigured = (chatIds) => Boolean(token() && parseChatIds(chatIds).length);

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

// Never throws. Returns how many chats got the message.
export async function sendMessage(chatIds, text) {
    const results = await Promise.all(parseChatIds(chatIds).map(async (id) => {
        try {
            await callTelegram('sendMessage', { chat_id: id, text, link_preview_options: { is_disabled: true } });
            return true;
        } catch (error) {
            console.error('Telegram message to %s failed:', id, error.message);
            return false;
        }
    }));
    return results.filter(Boolean).length;
}
