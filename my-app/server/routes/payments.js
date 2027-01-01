// server/routes/payments.js
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { isConfigured } from '../utils/athMovil.js';
import { orderAlert } from '../utils/orderAlert.js';
import { cached } from '../utils/cached.js';
import { reportProblem } from '../utils/reportProblem.js';
import { cancel, create, getPayment, getPrices, track } from '../utils/athPayments.js';

const router = express.Router();

// Creating a payment sends a push notification to a phone, so keep this strict.
const createLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: 'Demasiados intentos. Espere unos minutos e intente de nuevo.' },
});

// The order form checks the status every 3 seconds while the customer pays.
const readLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 600,
    standardHeaders: true,
    legacyHeaders: false,
});

// Same limits as the order form
const QTY_LIMITS = { Platos: [3, 11], Caja: [1, 3] };
const PRIORITIES = ['baja', 'normal', 'alta'];
const REQUIRED_FIELDS = ['name', 'address', 'city', 'zip', 'phone', 'email'];

// Returns a clean copy of the order, or null if it is not valid.
function parseOrder(input) {
    const order = {};
    for (const field of REQUIRED_FIELDS) {
        const value = input?.[field];
        if (typeof value !== 'string' || !value.trim() || value.length > 200) return null;
        order[field] = value.trim();
    }

    // Optional: people also order for their homes
    const business = input.business ?? '';
    if (typeof business !== 'string' || business.length > 200) return null;
    order.business = business.trim();

    const { type, priority, message } = input;
    const qty = Number(input.qty);
    if (!Object.hasOwn(QTY_LIMITS, type) || !PRIORITIES.includes(priority)) return null;
    const [min, max] = QTY_LIMITS[type];
    if (!Number.isInteger(qty) || qty < min || qty > max) return null;

    return { ...order, type, qty, priority, message: String(message ?? '').slice(0, 1000) };
}

// "(787) 123-4567" or "+1 787 123 4567" -> "7871234567"
function parsePhone(phone) {
    const digits = String(phone ?? '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
    return /^\d{10}$/.test(digits) ? digits : null;
}

// The lines the customer pays for, or null if something has no price
function getItems(order, prices) {
    if (!prices[order.type]) return null;
    const items = [
        { name: order.type, description: 'Huevos', quantity: order.qty, price: prices[order.type] },
    ];
    if (order.priority === 'alta') {
        if (!prices.alta) return null;
        items.push({ name: 'Prioridad alta', description: 'Cargo adicional', quantity: 1, price: prices.alta });
    }
    return items;
}

// Only to show them. Charges always read the current prices.
const getShownPrices = cached(30 * 1000, getPrices, { problem: 'Could not read the order prices' });

// GET /api/payments/prices — Order form prices, and whether ATH Móvil is available
router.get('/prices', readLimiter, async (req, res) => {
    try {
        res.json({ prices: await getShownPrices(), athMovil: isConfigured() });
    } catch (error) {
        reportProblem('Could not read the order prices', error);
        res.status(500).json({ message: 'Database error' });
    }
});

// POST /api/payments/ath-movil — Start a payment for an order
router.post('/ath-movil', createLimiter, async (req, res) => {
    if (!isConfigured()) {
        return res.status(503).json({ message: 'ATH Móvil no está disponible en este momento.' });
    }

    const order = parseOrder(req.body?.order);
    const athPhone = parsePhone(req.body?.athPhone);
    if (!order) return res.status(400).json({ message: 'La orden no es válida.' });
    if (!athPhone) return res.status(400).json({ message: 'El teléfono de ATH Móvil no es válido.' });

    try {
        const items = getItems(order, await getPrices());
        if (!items) {
            return res.status(400).json({ message: 'Esta orden no se puede pagar en línea.' });
        }

        // The price comes from the database. The browser's total is only used to
        // make sure the customer saw the amount we are about to charge.
        const cents = items.reduce((sum, item) => sum + Math.round(item.price * 100) * item.quantity, 0);
        const total = cents / 100;
        if (Number(req.body.expectedTotal) !== total) {
            getShownPrices.clear();
            return res.status(409).json({
                message: 'El precio cambió. Revise el nuevo total e intente de nuevo.',
            });
        }

        const id = await create({ order, athPhone, total, items });
        res.status(201).json({ id, total });
    } catch (error) {
        if (error.rejected) {
            // Usually a phone without ATH Móvil, which the customer can correct
            console.error('ATH Móvil refused to start a payment:', error.code, error.message);
        } else {
            reportProblem('ATH Móvil payments cannot be started', error);
            orderAlert.sendFailed(order, 'No se pudo iniciar el pago con ATH Móvil y no se cobró.');
        }
        res.status(502).json({
            message: 'No se pudo iniciar el pago. Verifique que el teléfono esté registrado en ATH Móvil.',
        });
    }
});

const sendStatus = async (res, id) => {
    const payment = await getPayment(id);
    if (!payment) return res.status(404).json({ message: 'Payment not found' });
    if (['OPEN', 'AUTHORIZING'].includes(payment.status)) track(id);
    res.json({
        status: payment.status,
        total: Number(payment.total),
        referenceNumber: payment.reference_number,
    });
};

// GET /api/payments/ath-movil/:id — Payment status
router.get('/ath-movil/:id', readLimiter, async (req, res) => {
    try {
        await sendStatus(res, req.params.id);
    } catch (error) {
        reportProblem('Could not read a payment', error);
        res.status(500).json({ message: 'Database error' });
    }
});

// POST /api/payments/ath-movil/:id/cancel — Returns the resulting status, which
// is not CANCELLED if the payment had already gone through
router.post('/ath-movil/:id/cancel', readLimiter, async (req, res) => {
    try {
        await cancel(req.params.id);
        await sendStatus(res, req.params.id);
    } catch (error) {
        reportProblem('Could not cancel a payment', error);
        res.status(500).json({ message: 'Database error' });
    }
});

export default router;
