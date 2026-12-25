// Never contacts Google: the requests are mocked.
import { after, before, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import axios from 'axios';
import express from 'express';
import { cached } from '../utils/cached.js';

let server, url;

before(async () => {
    Object.assign(process.env, { PLACE_ID: 'id', GOOGLE_API_KEY: 'key' });
    const { default: router } = await import('../routes/business.js');
    const app = express();
    app.use('/business', router);
    server = http.createServer(app);
    await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
    url = `http://127.0.0.1:${server.address().port}/business`;
});

after(() => {
    server.closeAllConnections();
    server.close();
});

test('cached: loads once, shares it, and loads again when it expires', async () => {
    mock.timers.enable({ apis: ['Date'] });
    let calls = 0;
    const get = cached(1000, async () => { calls += 1; return calls; });
    assert.deepEqual(await Promise.all([get(), get(), get()]), [1, 1, 1]);
    mock.timers.tick(999);
    assert.equal(await get(), 1);
    mock.timers.tick(1);
    assert.equal(await get(), 2);
    mock.timers.reset();
});

test('cached: keeps the last result when loading fails, and recovers', async () => {
    const log = mock.method(console, 'error', () => {});
    let fail = true;
    const get = cached(0, async () => { if (fail) throw new Error('x'); return 'ok'; });
    await assert.rejects(get(), /x/);
    fail = false;
    assert.equal(await get(), 'ok');
    fail = true;
    assert.equal(await get(), 'ok');
    log.mock.restore();
});

test('limits the paid calls to Google Places', async () => {
    const google = mock.method(axios, 'get', async () => ({ data: { result: {
        name: 'x', opening_hours: { weekday_text: ['lunes: Cerrado'] }, geometry: { location: { lat: 1, lng: 2 } },
    } } }));
    const codes = [];
    for (let i = 0; i < 32; i += 1) codes.push((await fetch(url)).status);
    assert.equal(codes.filter((code) => code === 200).length, 30);
    assert.deepEqual(codes.slice(30), [429, 429]);
    assert.equal(google.mock.callCount(), 30);
    google.mock.restore();
});
