// Remembers a payment in progress, in case the phone reloads the page while the
// customer is in the ATH Móvil app.
const PAYMENT_KEY = 'athMovilPayment';

export const loadPayment = () => {
    try {
        return JSON.parse(sessionStorage.getItem(PAYMENT_KEY));
    } catch {
        return null;
    }
};

export const storePayment = (payment) => {
    try {
        if (payment) sessionStorage.setItem(PAYMENT_KEY, JSON.stringify(payment));
        else sessionStorage.removeItem(PAYMENT_KEY);
    } catch {
        // Storage is blocked: only the reload case is lost
    }
};
