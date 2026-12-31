// Lists who wrote to the Telegram bot in the last 24 hours, to fill in
// TELEGRAM_CHAT_IDS and TELEGRAM_ADMIN_CHAT_IDS. Usage: npm run telegram:chats
import dotenv from 'dotenv';
import { callTelegram } from '../utils/telegram.js';

dotenv.config({ path: '.env.development', quiet: true });

if (!process.env.TELEGRAM_BOT_TOKEN) {
    console.error('Add TELEGRAM_BOT_TOKEN to .env.development first.');
    process.exit(1);
}

try {
    const updates = await callTelegram('getUpdates', {});
    const chats = new Map(updates.filter(({ message }) => message)
        .map(({ message: { chat } }) => [chat.id, chat.title ?? [chat.first_name, chat.last_name].filter(Boolean).join(' ')]));

    if (!chats.size) console.log('Nobody yet. Open the bot in Telegram, press Start, and run this again.');
    chats.forEach((name, id) => console.log(`${id}  ${name}`));
} catch (error) {
    console.error('Telegram did not answer as expected:', error.message);
    process.exitCode = 1;
}
