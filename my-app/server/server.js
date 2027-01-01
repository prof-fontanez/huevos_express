// server.js
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import productRoutes from './routes/products.js';
import authRouter from './routes/auth.js';
import businessRoute from './routes/business.js';
import announcementsRouter from './routes/announcements.js';
import notifyRouter from './routes/notifications.js';
import eventsRouter from './routes/events.js';
import ordersRouter from './routes/orders.js';
import healthRouter from './routes/health.js';
import paymentsRouter from './routes/payments.js';
import { reportProblem } from './utils/reportProblem.js';
import { checkDatabase, deleteOldPersonalData, resumePendingPayments } from './utils/athPayments.js';
import { sendPendingNotices, stop } from './utils/orderNotices.js';

// ✅ Load environment variables early (only in development)
if (process.env.NODE_ENV !== 'production') {
  const dotenv = await import('dotenv');
  const envFile = '.env.development';
  dotenv.config({ path: envFile });

  console.log('NODE_ENV:', process.env.NODE_ENV);
  console.log('Loaded env file:', envFile);
}

// An unexpected error stops the server, as it would without this. Render starts it again.
process.on('uncaughtException', async (error) => {
  console.error(error);
  await reportProblem('The server stopped and has to start again', error);
  process.exit(1);
});

const app = express();
const PORT = process.env.PORT || 5000;

app.set('trust proxy', 2);
app.use(helmet()); // standard security headers
app.use(cors({
    origin: [
        'https://www.huevosexpresspr.com',
        'https://my-app-client-delta.vercel.app',
        'http://localhost:3000',
        'http://127.0.0.1:3000',
    ],
}));
app.use(express.json());

// ✅ Register routes
app.use('/api/announcements', announcementsRouter);
app.use('/api/events', eventsRouter);
app.use('/business', businessRoute);
app.use('/api/products', productRoutes);
app.use('/api/auth', authRouter);
app.use('/api/notify-order', notifyRouter);
app.use('/api/payments', paymentsRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/health', healthRouter);

// Requests that cannot be read, and anything a route did not expect
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  const status = error.status ?? 500;
  if (status >= 500) reportProblem('Unexpected error in a request', error);
  res.status(status).json({ message: status >= 500 ? 'Server error' : 'Invalid request' });
});

// ✅ Simple test route
app.get('/', (req, res) => {
  res.send('Backend is working!');
});

await checkDatabase();

// ✅ Start server
const server = app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
  resumePendingPayments();
  deleteOldPersonalData();
  setInterval(deleteOldPersonalData, 24 * 60 * 60 * 1000);
  sendPendingNotices();
  setInterval(sendPendingNotices, 60 * 1000);
});

// Render sends this on every deploy, and waits 30 seconds. Orders being processed
// finish first; the next server picks up the rest.
process.on('SIGTERM', async () => {
  server.close();
  await Promise.race([stop(), new Promise((resolve) => setTimeout(resolve, 25 * 1000))]);
  process.exit(0);
});
