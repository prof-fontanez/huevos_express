// Builds a database with only the files in migrations/, creates an admin with
// the script, and uses the login and product routes on it.
//
//   TEST_DB_USER=root TEST_DB_PASSWORD=... npm test
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import express from 'express';
import jwt from 'jsonwebtoken';
import mysql from 'mysql2/promise';

const DB = 'huevos_express_database_test';
const { TEST_DB_HOST: host = '127.0.0.1', TEST_DB_USER: user = 'root', TEST_DB_PASSWORD: password = '' } = process.env;
const MIGRATIONS = new URL('../migrations/', import.meta.url);

let root, db, server, url;

const migrate = async (file) => root.query(await fs.readFile(new URL(file, MIGRATIONS), 'utf8'));

const createAdmin = (username, answer) => new Promise((resolve) => {
    const child = spawn(process.execPath, [fileURLToPath(new URL('../scripts/createAdmin.js', import.meta.url)), username]);
    let output = '';
    child.stdout.on('data', (data) => { output += data; });
    child.stderr.on('data', (data) => { output += data; });
    child.on('close', (code) => resolve({ code, output }));
    child.stdin.end(`${answer}\n`);
});

before(async () => {
    const key = crypto.randomBytes(32);
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);
    Object.assign(process.env, {
        DB_HOST: host, DB_USER: user, DB_NAME: DB, JWT_SECRET: 'test',
        ENCRYPTION_KEY: key.toString('hex'),
        DB_PASSWORD: `${iv.toString('hex')}:${cipher.update(password, 'utf8', 'hex') + cipher.final('hex')}`,
    });
    root = await mysql.createConnection({ host, user, password, multipleStatements: true });
    await root.query(`DROP DATABASE IF EXISTS ${DB}; CREATE DATABASE ${DB}; USE ${DB};`);
    for (const file of (await fs.readdir(MIGRATIONS)).sort()) await migrate(file);

    db = (await import('../db.js')).default;
    const app = express();
    app.use(express.json());
    app.use('/api/auth', (await import('../routes/auth.js')).default);
    app.use('/api/products', (await import('../routes/products.js')).default);
    server = http.createServer(app);
    await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
    url = `http://127.0.0.1:${server.address().port}/api`;
});

after(async () => {
    await db.end();
    await root.query(`DROP DATABASE ${DB}`);
    await root.end();
    server.closeAllConnections();
    server.close();
});

const request = async (method, path, body, token) => {
    const res = await fetch(url + path, {
        method,
        headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
        body: body && JSON.stringify(body),
    });
    return { code: res.status, body: await res.json() };
};

const PRODUCT = { title: 'Cartón', description: 'x', price: '$13', image_url: 'a.jpg', has_tooltip: true, tooltip_msg: 'y' };

test('the script creates an admin who can log in', async () => {
    assert.match((await createAdmin('hector', 'short')).output, /at least 12/);
    assert.equal((await createAdmin('hector', 'a long password')).code, 0);
    assert.match((await createAdmin('hector', 'a long password')).output, /already exists/);

    const good = await request('POST', '/auth/login', { username: 'hector', password: 'a long password' });
    assert.equal(good.code, 200);
    assert.equal(good.body.is_admin, true);
    assert.equal(good.body.password_hash, undefined);
    assert.equal((await request('POST', '/auth/login', { username: 'hector', password: 'wrong' })).code, 401);
    assert.equal((await request('POST', '/auth/login', { username: 'nobody', password: 'wrong' })).code, 401);
});

test('only admins can change products', async () => {
    const visitor = jwt.sign({ userId: 9, username: 'v', is_admin: 0 }, 'test');
    const forged = jwt.sign({ userId: 1, username: 'hector', is_admin: 1 }, 'another secret');
    assert.equal((await request('POST', '/products', PRODUCT)).code, 401);
    assert.equal((await request('POST', '/products', PRODUCT, visitor)).code, 403);
    assert.equal((await request('POST', '/products', PRODUCT, forged)).code, 403);
    assert.equal((await request('DELETE', '/products/1', undefined, visitor)).code, 403);
    assert.deepEqual((await request('GET', '/products')).body, []);
});

test('an admin can create, change and delete a product', async () => {
    const admin = jwt.sign({ userId: 1, username: 'hector', is_admin: 1 }, 'test');
    const { code, body } = await request('POST', '/products', PRODUCT, admin);
    assert.equal(code, 201);
    await request('PUT', `/products/${body.insertId}`, { ...PRODUCT, price: '$14' }, admin);
    const [saved] = (await request('GET', '/products/products-with-price')).body;
    assert.deepEqual([saved.title, saved.price, saved.has_tooltip], ['Cartón', '$14', 1]);

    // Running the first file again keeps what is there
    await migrate('000_products_and_users.sql');
    assert.equal((await request('GET', '/products')).body.length, 1);

    await request('DELETE', `/products/${body.insertId}`, undefined, admin);
    assert.deepEqual((await request('GET', '/products')).body, []);
});
