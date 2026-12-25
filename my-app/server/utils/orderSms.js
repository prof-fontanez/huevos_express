// server/utils/orderSms.js
import Telnyx from 'telnyx';

const telnyx = Telnyx(process.env.TELNYX_API_KEY);

// ORDER_SMS_RECIPIENTS="+17875550100,+17875550101" -> ['+17875550100', '+17875550101']
export const getRecipients = () => (process.env.ORDER_SMS_RECIPIENTS ?? '')
  .split(',')
  .map((phone) => phone.trim())
  .filter(Boolean);

// Texts the business. Never throws: returns one result per recipient.
async function send(text) {
  const results = [];
  const recipients = getRecipients();
  if (!recipients.length) console.error('ORDER_SMS_RECIPIENTS is missing: orders will not be texted');

  for (const to of recipients) {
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
