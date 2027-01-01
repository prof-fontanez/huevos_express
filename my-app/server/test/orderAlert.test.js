// Never contacts Telegram: fetch is mocked.
import { afterEach, beforeEach, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { orderAlert } from '../utils/orderAlert.js';
import { reportProblem } from '../utils/reportProblem.js';
import { parseChatIds } from '../utils/telegram.js';

let log, sent, reply;

beforeEach(() => {
    Object.assign(process.env, {
        TELEGRAM_BOT_TOKEN: 'secret-token', TELEGRAM_CHAT_IDS: ' 111, 222 ,', TELEGRAM_ADMIN_CHAT_IDS: '999',
    });
    sent = [];
    reply = async () => ({ ok: true, result: {} });
    log = mock.method(console, 'error', () => {});
    mock.method(globalThis, 'fetch', async (url, { body }) => {
        assert.equal(url, 'https://api.telegram.org/botsecret-token/sendMessage');
        const message = JSON.parse(body);
        sent.push([message.chat_id, message.text]);
        const answer = await reply(message);
        return { json: async () => answer };
    });
});
afterEach(() => mock.restoreAll());

test('reads the chats', () => {
    assert.deepEqual(parseChatIds(' 111, 222 ,'), ['111', '222']);
    assert.deepEqual(parseChatIds(undefined), []);
});

test('sends order alerts to the business, not to the administrator', async () => {
    await orderAlert.send('hola');
    assert.deepEqual(sent, [['111', 'hola'], ['222', 'hola']]);
});

test('one chat that fails does not stop the other, the administrator hears of it, and the token is not logged', async () => {
    reply = async ({ chat_id: id }) => {
        if (id === '111') return { ok: false, description: 'Forbidden: bot was blocked by the user' };
        if (id === '222') throw new TypeError('fetch failed');
        return { ok: true };
    };
    assert.equal(await orderAlert.send('hola'), false);
    assert.deepEqual(sent.map(([id]) => id), ['111', '222', '999']);
    assert.doesNotMatch(JSON.stringify(log.mock.calls.map((call) => call.arguments)), /secret-token/);
});

test('a failed order has the contact information, without links, once per customer', async () => {
    const customer = { name: 'Ana malo.example/x\nCorreo: otro', phone: '(787) 123-4567', email: 'ana@example.com' };
    await orderAlert.sendFailed(customer, 'Motivo.');
    await orderAlert.sendFailed({ ...customer, phone: '787-123-4567' }, 'Motivo.');
    assert.equal(sent.length, 2); // one for each chat
    assert.equal(sent[0][1], 'Orden FALLIDA. Motivo.\nSi no llega otra orden de este cliente, contáctenlo:\n'
        + 'Nombre: Ana malo example x Correo otro\nTeléfono: (787) 123-4567\nCorreo: ana@example.com');
});

test('a failed order is sent again if nobody got it', async () => {
    const customer = { name: 'Eva', phone: '7875550199', email: 'eva@example.com' };
    reply = async () => ({ ok: false, description: 'x' });
    assert.equal(await orderAlert.sendFailed(customer, 'Motivo.'), false);
    reply = async ({ chat_id: id }) => ({ ok: id === '111' }); // one is enough
    assert.equal(await orderAlert.sendFailed(customer, 'Motivo.'), true);
});

test('reports a problem only to the administrator, once an hour, without the error', async () => {
    await reportProblem('Database down', Object.assign(new Error('user secret at host'), { code: 'ECONNREFUSED' }));
    await reportProblem('Database down', new Error('again'));
    await reportProblem('Other', new Error('x'));
    assert.deepEqual(sent.map(([id]) => id), ['999', '999']);
    assert.match(sent[0][1], /Database down \(ECONNREFUSED\)/);
    assert.doesNotMatch(sent[0][1], /secret/);
    assert.equal(log.mock.callCount(), 3); // but every one is logged
});

test('without configuration, logs it and sends nothing', async () => {
    delete process.env.TELEGRAM_CHAT_IDS;
    delete process.env.TELEGRAM_ADMIN_CHAT_IDS;
    await orderAlert.send('hola');
    await reportProblem('Third', new Error('x'));
    assert.equal(sent.length, 0);
    assert.match(log.mock.calls[0].arguments[0], /TELEGRAM_CHAT_IDS/);
});
