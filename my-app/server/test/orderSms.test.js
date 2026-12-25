// Never sends texts: there are no recipients whenever `send` is called.
import { mock, test } from 'node:test';
import assert from 'node:assert/strict';

process.env.TELNYX_API_KEY = 'unused';
const { getRecipients, orderSms } = await import('../utils/orderSms.js');

test('reads the phones from ORDER_SMS_RECIPIENTS', () => {
    process.env.ORDER_SMS_RECIPIENTS = ' +17875550100, +17875550101 ,';
    assert.deepEqual(getRecipients(), ['+17875550100', '+17875550101']);
});

test('without phones, logs it and sends nothing', async () => {
    delete process.env.ORDER_SMS_RECIPIENTS;
    const log = mock.method(console, 'error', () => {});
    assert.deepEqual(await orderSms.send('hola'), []);
    assert.match(log.mock.calls[0].arguments[0], /ORDER_SMS_RECIPIENTS/);
    log.mock.restore();
});
