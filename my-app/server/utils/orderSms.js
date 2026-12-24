// server/utils/orderSms.js
import Telnyx from 'telnyx';

const telnyx = Telnyx(process.env.TELNYX_API_KEY);
const RECIPIENTS = ['+17879221754', '+19392859002'];

// Texts the business. Never throws: returns one result per recipient.
async function send(text) {
  const results = [];

  for (const to of RECIPIENTS) {
    try {
      const response = await telnyx.messages.create({
        from: process.env.TELNYX_PHONE_NUMBER,
        to,
        text,
      });
      results.push({ to, status: 'success', messageId: response.data.id });
    } catch (error) {
      console.error(`SMS sending error to ${to}:`, error?.raw?.errors || error.message);
      results.push({ to, status: 'error', error: error?.raw?.errors || error.message });
    }
  }

  return results;
}

export const orderSms = { send };
