// routes/notifications.js
import express from 'express';
import { orderSms } from '../utils/orderSms.js';

const router = express.Router();

router.post('/', async (req, res) => {
  const { customerName } = req.body;
  const results = await orderSms.send(`Nueva orden de ${customerName}. Verifica el correo electrónico.`);
  res.json({ results });
});

export default router;
