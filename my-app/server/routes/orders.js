// server/routes/orders.js
// Orders to be paid on delivery. The ones paid with ATH Móvil are in payments.js.
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import db from '../db.js';
import { NOTIFY, finishBeforeStopping, notifyBusiness } from '../utils/orderNotices.js';
import { getItems, getPrices, getShownPrices, getTotal, parseOrder } from '../utils/orders.js';
import { reportProblem } from '../utils/reportProblem.js';

const router = express.Router();

const TOO_MANY = { message: 'Demasiados intentos. Espere unos minutos o llámenos.' };

const perCustomerLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: TOO_MANY,
});

// Each order sends an email and an alert, and nobody has to log in. Every order
// counts together, in case someone uses many addresses.
const totalLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 30,
    keyGenerator: () => 'all',
    standardHeaders: false,
    legacyHeaders: false,
    handler: (req, res) => {
        reportProblem('Too many orders in an hour: new ones are being refused');
        res.status(429).json(TOO_MANY);
    },
});

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// POST /api/orders — The browser chooses the id, and repeats it if it tries the
// same order again, so an order whose answer got lost is not taken twice.
router.post('/', perCustomerLimiter, totalLimiter, async (req, res) => {
    const order = parseOrder(req.body?.order);
    const { id, expectedTotal = null } = req.body ?? {};
    if (!order || !UUID.test(id)) return res.status(400).json({ message: 'La orden no es válida.' });

    // Without prices we still take the order: nothing is charged now
    let total = null;
    try {
        const items = getItems(order, await getPrices());
        if (items) total = getTotal(items);
    } catch (error) {
        reportProblem('Could not read the order prices', error);
    }
    if (total !== null && expectedTotal !== null && Number(expectedTotal) !== total) {
        getShownPrices.clear();
        return res.status(409).json({ message: 'El precio cambió. Revise el nuevo total e intente de nuevo.' });
    }

    const text = total?.toFixed(2) ?? null;
    try {
        await db.execute(
            `INSERT INTO ath_payments (id, status, total, order_data, notify_after)
             VALUES (?, 'ON_DELIVERY', ?, ?, NOW() + INTERVAL 2 MINUTE)`,
            [id, text, JSON.stringify(order)]
        );
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') return res.json({ id });

        // Without the database, the email is the only copy: make sure it goes out
        reportProblem('A pay-on-delivery order could not be saved', error);
        const told = await finishBeforeStopping(NOTIFY.ON_DELIVERY({ id, total: text, order_data: order }));
        return told
            ? res.status(201).json({ id })
            : res.status(502).json({ message: 'No se pudo enviar la orden. Intente de nuevo o llámenos.' });
    }

    res.status(201).json({ id });
    finishBeforeStopping(notifyBusiness(id))
        .catch((error) => reportProblem('Could not send an order notice yet', error)); // it stays pending
});

export default router;
