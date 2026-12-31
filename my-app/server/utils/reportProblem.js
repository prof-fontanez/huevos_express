// server/utils/reportProblem.js
// Logs a technical problem and tells the administrator on Telegram, at most once
// an hour for each kind. The message has no error details: those stay in the logs.
import { isConfigured, sendMessage } from './telegram.js';

const QUIET_MS = 60 * 60 * 1000;
const lastSent = new Map();

export async function reportProblem(problem, error) {
    console.error(`${problem}:`, error?.code ?? '', error?.message ?? error ?? '');

    const admins = process.env.TELEGRAM_ADMIN_CHAT_IDS;
    if (!isConfigured(admins) || Date.now() - (lastSent.get(problem) ?? -Infinity) < QUIET_MS) return;
    lastSent.set(problem, Date.now());
    await sendMessage(admins, `Huevos Express, technical problem: ${problem}${error?.code ? ` (${error.code})` : ''}.\n`
        + 'Details are in the Render logs. No more messages about this one for an hour.');
}
