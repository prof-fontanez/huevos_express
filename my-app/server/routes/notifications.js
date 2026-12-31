// routes/notifications.js
// Alerts the business about pay-on-delivery orders, which the browser emails. The
// order form calls this without a login, so anyone can: customers only choose
// their contact information, the number of alerts is limited, and the answer says
// nothing about who gets them.
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { reportProblem } from '../utils/reportProblem.js';
import { orderAlert } from '../utils/orderAlert.js';

const router = express.Router();

const perCustomerLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { ok: false },
});

// Every request counts together, in case someone uses many addresses
const totalLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  keyGenerator: () => 'all',
  standardHeaders: false,
  legacyHeaders: false,
  message: { ok: false },
});

router.post('/', perCustomerLimiter, totalLimiter, async (req, res) => {
  await orderAlert.send('Nueva orden para pagar al recibir. Revisen el correo para ver los detalles.');
  res.json({ ok: true });
});

// The browser could not email the order, so this is all that is left of it
router.post('/failed', perCustomerLimiter, totalLimiter, async (req, res) => {
  const { name, phone, email } = req.body ?? {};
  const isValid = [name, phone, email].every((value) => typeof value === 'string' && value.trim() && value.length <= 200)
    && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  if (!isValid) return res.status(400).json({ ok: false });

  reportProblem('A pay-on-delivery order could not be emailed');
  await orderAlert.sendFailed({ name, phone, email }, 'Era para pagar al recibir y el correo no se pudo enviar.');
  res.json({ ok: true });
});

export default router;
