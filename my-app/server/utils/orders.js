// server/utils/orders.js
// What every order has in common, however it is paid.
import db from '../db.js';
import { cached } from './cached.js';

// e.g. { Platos: 18, Caja: 200, alta: 20 }
export async function getPrices() {
    const [rows] = await db.execute('SELECT item, price FROM order_prices WHERE price > 0');
    return Object.fromEntries(rows.map(({ item, price }) => [item, Number(price)]));
}

// Only to show them. Orders always read the current prices.
export const getShownPrices = cached(30 * 1000, getPrices, { problem: 'Could not read the order prices' });

// Same limits as the order form
const QTY_LIMITS = { Platos: [3, 11], Caja: [1, 3] };
const PRIORITIES = ['baja', 'normal', 'alta'];
const REQUIRED_FIELDS = ['name', 'address', 'city', 'zip', 'phone', 'email'];

// Returns a clean copy of the order, or null if it is not valid.
export function parseOrder(input) {
    const order = {};
    for (const field of REQUIRED_FIELDS) {
        const value = input?.[field];
        if (typeof value !== 'string' || !value.trim() || value.length > 200) return null;
        order[field] = value.trim();
    }
    if (!/^[^\s@]+@[^\s@]+$/.test(order.email)) return null;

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

// The lines the customer pays for, or null if something has no price
export function getItems(order, prices) {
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

// In cents, to avoid rounding errors
export const getTotal = (items) =>
    items.reduce((sum, item) => sum + Math.round(item.price * 100) * item.quantity, 0) / 100;
