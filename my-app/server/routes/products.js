// server/routes/products.js
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import db from '../db.js';
import { authenticateToken } from '../middleware/authMiddleware.js';
import { cached } from '../utils/cached.js';
import { reportProblem } from '../utils/reportProblem.js';
import requireAdmin from '../middleware/requireAdmin.js';

const router = express.Router();

// Reads: generous limit, since the product page and admin screens fetch often
const readLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 200,
    standardHeaders: true,
    legacyHeaders: false,
});

// Writes (create/update/delete): much stricter
const writeLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: true,
    legacyHeaders: false,
});

// If the database is down, visitors still see the last products we read
const getProducts = cached(30 * 1000, async () => {
    const [rows] = await db.execute('SELECT * FROM products');
    return rows;
}, { problem: 'Could not read the products' });

// ✅ GET /api/products — Fetch all products (including tooltip fields)
router.get('/', readLimiter, async (req, res) => {
    try {
        res.json(await getProducts());
    } catch (error) {
        reportProblem('Could not read the products', error);
        res.status(500).json({ success: false, message: 'Database error' });
    }
});

// GET /api/products/test-connection — Admin-only DB health check
router.get('/test-connection', readLimiter, authenticateToken, requireAdmin, async (req, res) => {
    try {
        const [rows] = await db.execute('SELECT 1 + 1 AS result');
        res.json({ success: true, result: rows[0].result });
    } catch (error) {
        console.error('Database connection test failed:', error);
        res.status(500).json({ success: false, message: 'DB connection error' });
    }
});

// ✅ GET /api/products/products-with-price — Fetch products with prices
router.get('/products-with-price', readLimiter, async (req, res) => {
    try {
        res.json((await getProducts()).filter(({ price }) => price.trim()));
    } catch (error) {
        reportProblem('Could not read the products', error);
        res.status(500).json({ success: false, message: 'Database error' });
    }
});

// PUT /api/products/:id — Update a product (including tooltip fields)
router.put('/:id', writeLimiter, authenticateToken, requireAdmin, async (req, res) => {
    const { id } = req.params;
    let {
        title,
        description,
        price,
        image_url,
        has_tooltip,
        tooltip_msg
    } = req.body;

    // Defensive coding: default to null or fallback types
    if (title === undefined || description === undefined || price === undefined) {
        return res.status(400).json({ success: false, message: 'Missing required fields' });
    }

    // Ensure optional fields have safe values
    image_url = image_url ?? null;
    has_tooltip = typeof has_tooltip === 'boolean' ? has_tooltip : false;
    tooltip_msg = tooltip_msg ?? null;

    try {
        const [result] = await db.execute(
            `UPDATE products SET title = ?, description = ?, price = ?, image_url = ?, has_tooltip = ?, tooltip_msg = ? WHERE id = ?`,
            [title, description, price, image_url, has_tooltip, tooltip_msg, id]
        );
        getProducts.clear();
        res.json({ success: true, affectedRows: result.affectedRows });
    } catch (error) {
        reportProblem('Could not save a product', error);
        res.status(500).json({ success: false, message: 'Database error' });
    }
});

// POST /api/products — Create a new product (including tooltip fields)
router.post('/', writeLimiter, authenticateToken, requireAdmin, async (req, res) => {
    const { title, description, price, image_url, has_tooltip, tooltip_msg } = req.body;

    if (!title || !description || !price) {
        return res.status(400).json({ success: false, message: 'Missing required fields' });
    }

    try {
        const [result] = await db.execute(
            `INSERT INTO products (title, description, price, image_url, has_tooltip, tooltip_msg) VALUES (?, ?, ?, ?, ?, ?)`,
            [title, description, price, image_url, has_tooltip || false, tooltip_msg || null]
        );
        getProducts.clear();
        res.status(201).json({ success: true, insertId: result.insertId });
    } catch (error) {
        reportProblem('Could not save a product', error);
        res.status(500).json({ success: false, message: 'Database error' });
    }
});

// DELETE /api/products/:id — Remove a product
router.delete('/:id', writeLimiter, authenticateToken, requireAdmin, async (req, res) => {
    const { id } = req.params;

    try {
        const [result] = await db.execute(
            'DELETE FROM products WHERE id = ?',
            [id]
        );
        getProducts.clear();
        res.json({ success: true, affectedRows: result.affectedRows });
    } catch (error) {
        reportProblem('Could not delete a product', error);
        res.status(500).json({ success: false, message: 'Database error' });
    }
});

export default router;
