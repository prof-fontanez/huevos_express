// Never contacts Telegram: fetch is mocked.
import { afterEach, beforeEach, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { getChatIds, orderAlert } from '../utils/orderAlert.js';

let log;
const answer = (body) => ({ json: async () => body });

beforeEach(() => {
    process.env.TELEGRAM_BOT_TOKEN = 'secret-token';
    process.env.TELEGRAM_CHAT_IDS = ' 111, 222 ,';
    log = mock.method(console, 'error', () => {});
});
afterEach(() => mock.restoreAll());

test('reads the chats from TELEGRAM_CHAT_IDS', () => {
    assert.deepEqual(getChatIds(), ['111', '222']);
});

test('sends the alert to every chat', async () => {
    const fetchMock = mock.method(globalThis, 'fetch', async () => answer({ ok: true, result: {} }));
    await orderAlert.send('hola');
    assert.equal(fetchMock.mock.calls[0].arguments[0], 'https://api.telegram.org/botsecret-token/sendMessage');
    assert.deepEqual(fetchMock.mock.calls.map(({ arguments: [, { body }] }) => JSON.parse(body)),
        [{ chat_id: '111', text: 'hola' }, { chat_id: '222', text: 'hola' }]);
    assert.equal(log.mock.callCount(), 0);
});

test('one chat that fails does not stop the other, and the token is not logged', async () => {
    const fetchMock = mock.method(globalThis, 'fetch', async (url, { body }) => {
        if (JSON.parse(body).chat_id === '111') return answer({ ok: false, description: 'Forbidden: bot was blocked by the user' });
        throw new TypeError('fetch failed');
    });
    await orderAlert.send('hola');
    assert.equal(fetchMock.mock.callCount(), 2);
    assert.equal(log.mock.callCount(), 2);
    assert.doesNotMatch(JSON.stringify(log.mock.calls.map((call) => call.arguments)), /secret-token/);
});

test('without a token or chats, logs it and sends nothing', async () => {
    const fetchMock = mock.method(globalThis, 'fetch', async () => {});
    delete process.env.TELEGRAM_CHAT_IDS;
    await orderAlert.send('hola');
    assert.equal(fetchMock.mock.callCount(), 0);
    assert.match(log.mock.calls[0].arguments[0], /TELEGRAM_CHAT_IDS/);
});
