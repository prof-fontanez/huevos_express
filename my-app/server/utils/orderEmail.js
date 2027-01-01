// server/utils/orderEmail.js
// Emails orders to the business, with a copy to the customer.
const API_URL = process.env.EMAILJS_URL || 'https://api.emailjs.com/api/v1.0/email/send';
const RETRY_MS = Number(process.env.EMAILJS_RETRY_MS) || 5000;
const ATTEMPTS = 3;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const isConfigured = () => Boolean(process.env.EMAILJS_PRIVATE_KEY);

// Never throws. Returns whether it was sent.
export async function sendOrderEmail(order, total, paymentText) {
    const fullAddress = `${order.address}, ${order.city}, PR ${order.zip}`;
    const body = JSON.stringify({
        service_id: 'service_ftvabkw',
        template_id: 'template_0wvhq0f',
        user_id: 'Zvmp-FaoqlRvuxVVp', // public key
        accessToken: process.env.EMAILJS_PRIVATE_KEY,
        template_params: {
            ...order,
            business: order.business || 'N/A',
            message: [order.message, total && `Total: $${total}`, `Pago: ${paymentText}`].filter(Boolean).join('\n'),
            // For the customer's copy, whose template does not show the message
            total: total ? `$${total}` : 'Por confirmar',
            payment: paymentText,
            googleMapsLink: `https://www.google.com/maps?q=${encodeURIComponent(fullAddress)}`,
        },
    });

    for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
        try {
            const response = await fetch(API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body,
                signal: AbortSignal.timeout(15000),
            });
            if (response.ok) return true;
            throw new Error(`${response.status} ${await response.text()}`);
        } catch (error) {
            console.error('Order email attempt %d of %d failed:', attempt, ATTEMPTS, error.message);
        }
        if (attempt < ATTEMPTS) await sleep(RETRY_MS);
    }
    return false;
}
