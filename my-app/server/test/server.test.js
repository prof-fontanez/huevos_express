// Starts the whole server, without a database or real keys.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PORT = 5055;
const url = `http://127.0.0.1:${PORT}`;
let child;

before(async () => {
    child = spawn(process.execPath, [fileURLToPath(new URL('../server.js', import.meta.url))], {
        env: {
            PATH: process.env.PATH, SystemRoot: process.env.SystemRoot,
            NODE_ENV: 'production', PORT, JWT_SECRET: 'test', GOOGLE_CREDENTIALS_JSON: 'not JSON',
            ENCRYPTION_KEY: '00'.repeat(32), DB_PASSWORD: `${'00'.repeat(16)}:36446e44fc71357b37fcf756956a4b2b`,
        },
    });
    let output = '';
    await new Promise((resolve, reject) => {
        child.stdout.on('data', (data) => { output += data; if (output.includes('listening')) resolve(); });
        child.stderr.on('data', (data) => { output += data; });
        child.on('exit', () => reject(new Error(output)));
    });
});

after(() => child.kill());

test('sends security headers and does not say what it runs on', async () => {
    const { headers } = await fetch(url);
    assert.equal(headers.get('x-content-type-options'), 'nosniff');
    assert.match(headers.get('strict-transport-security'), /max-age=\d+/);
    assert.ok(headers.get('content-security-policy'));
    assert.equal(headers.get('x-powered-by'), null);
});

test('only answers browsers on our own sites', async () => {
    const allowed = async (origin) => (await fetch(url, { headers: { Origin: origin } })).headers.get('access-control-allow-origin');
    assert.equal(await allowed('https://www.huevosexpresspr.com'), 'https://www.huevosexpresspr.com');
    assert.equal(await allowed('https://otro.example'), null);
});

test('wrong Google credentials only affect the calendar', async () => {
    const res = await fetch(`${url}/api/events`);
    assert.equal(res.status, 500);
    assert.deepEqual(await res.json(), { events: [] });
});

test('answers a request it cannot read in JSON, without details', async () => {
    const res = await fetch(`${url}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{bad' });
    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), { message: 'Invalid request' });
});
