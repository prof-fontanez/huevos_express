// routes/notifications.js
// Texts the business about a pay-on-delivery order. The order form calls this
// without a login, so anyone can: the text is fixed, the number of texts is
// limited, and the answer says nothing about who gets them.
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { orderSms } from '../utils/orderSms.js';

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
  await orderSms.send('Nueva orden. Verifica el correo electrónico.');
  res.json({ ok: true });
});

export default router;
