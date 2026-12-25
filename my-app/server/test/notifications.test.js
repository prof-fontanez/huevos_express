// Never sends texts: orderSms.send is mocked.
import { after, before, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';

let server, url, sms;

before(async () => {
    process.env.TELNYX_API_KEY = 'unused';
    const { orderSms } = await import('../utils/orderSms.js');
    sms = mock.method(orderSms, 'send', async () => [{ to: '+17875550100', status: 'error', error: 'secret' }]);
    const { default: router } = await import('../routes/notifications.js');
    const app = express();
    app.set('trust proxy', 1); // lets each request choose its own IP
    app.use(express.json());
    app.use('/api/notify-order', router);
    server = http.createServer(app);
    await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
    url = `http://127.0.0.1:${server.address().port}/api/notify-order`;
});

after(() => {
    server.closeAllConnections();
    server.close();
});

const notify = (ip, body = {}) => fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip },
    body: JSON.stringify(body),
});

test('texts a fixed message and does not reveal who gets it', async () => {
    const res = await notify('10.0.0.1', { customerName: 'visita http://malo.example' });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    assert.deepEqual(sms.mock.calls[0].arguments, ['Nueva orden. Verifica el correo electrónico.']);
});

test('limits the texts from one address', async () => {
    const before = sms.mock.callCount();
    const codes = [];
    for (let i = 0; i < 7; i += 1) codes.push((await notify('10.0.0.2')).status);
    assert.deepEqual(codes, [200, 200, 200, 200, 200, 429, 429]);
    assert.equal(sms.mock.callCount() - before, 5);
});

test('limits the total from many addresses', async () => {
    for (let i = 0; i < 40; i += 1) await notify(`10.0.1.${i}`);
    assert.equal(sms.mock.callCount(), 30);
    assert.equal((await notify('10.0.2.1')).status, 429);
});
