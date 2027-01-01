// server/routes/health.js
// For the uptime monitor. The other routes can hide that the database is down,
// because they answer with the last data they read.
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import db from '../db.js';

const router = express.Router();

const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 60,
    standardHeaders: true,
    legacyHeaders: false,
});

// GET /api/health
router.get('/', limiter, async (req, res) => {
    try {
        await db.execute('SELECT 1');
        res.json({ ok: true });
    } catch (error) {
        console.error('The database does not answer:', error.code ?? '', error.message);
        res.status(503).json({ ok: false });
    }
});

export default router;
