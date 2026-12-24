// server/utils/athMovil.js
// Client for the ATH Móvil Payment Button API.
// Docs: https://github.com/evertec/ATHM-Payment-Button-API
// There is no sandbox: every call with real tokens is a real payment.

const BASE_URL = process.env.ATHM_BASE_URL
    || 'https://payments.athmovil.com/api/business-transaction/ecommerce';

// How long the customer has to confirm in the app (the API allows 120-600).
const PAYMENT_TIMEOUT_SECONDS = 600;

// Communication and internal errors: the request may still have gone through.
const UNCERTAIN_CODES = ['BTRA_9998', 'BTRA_9999', 'BTRA_0015', 'BTRA_0016'];

export class AthMovilError extends Error {
    constructor(message, code) {
        super(message);
        this.name = 'AthMovilError';
        this.code = code;
        // True only when ATH Móvil clearly refused the request.
        this.rejected = Boolean(code) && !UNCERTAIN_CODES.includes(code);
    }
}

async function post(path, body, authToken) {
    let json;
    try {
        const response = await fetch(BASE_URL + path, {
            method: 'POST',
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
                ...(authToken && { Authorization: `Bearer ${authToken}` }),
            },
            body: body && JSON.stringify(body),
            signal: AbortSignal.timeout(15000),
        });
        json = await response.json();
    } catch (error) {
        throw new AthMovilError(`${path}: ${error.message}`);
    }

    if (json?.status !== 'success') {
        throw new AthMovilError(`${path}: ${json?.message}`, json?.errorcode);
    }
    return json.data;
}

export const isConfigured = () => Boolean(process.env.ATHM_PUBLIC_TOKEN);

export const createPayment = ({ total, phoneNumber, metadata, items }) =>
    post('/payment', {
        env: 'production',
        publicToken: process.env.ATHM_PUBLIC_TOKEN,
        timeout: PAYMENT_TIMEOUT_SECONDS,
        total,
        subtotal: total,
        tax: 0,
        metadata1: 'Huevos Express PR',
        metadata2: metadata.slice(0, 40),
        items: items.map((item) => ({ ...item, tax: null, metadata: null })),
        phoneNumber,
    });

export const findPayment = (ecommerceId) =>
    post('/business/findPayment', { ecommerceId, publicToken: process.env.ATHM_PUBLIC_TOKEN });

// Moves the money. Call it once per payment.
export const authorizePayment = (authToken) => post('/authorization', undefined, authToken);

export const cancelPayment = (ecommerceId) =>
    post('/business/cancel', { ecommerceId, publicToken: process.env.ATHM_PUBLIC_TOKEN });
