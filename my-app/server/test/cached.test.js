import { mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { cached } from '../utils/cached.js';

mock.method(console, 'error', () => {});
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test('gives up on a source that does not answer, and tries again later', async () => {
    let answer = () => new Promise(() => {});
    const read = cached(1000, () => answer(), { timeout: 20 });
    await assert.rejects(read(), /No answer/);
    answer = async () => 'ok';
    assert.equal(await read(), 'ok');
});

test('keeps the last result while the source fails, without asking every time', async () => {
    let calls = 0;
    const read = cached(50, async () => {
        calls += 1;
        if (calls > 1) throw new Error('down');
        return 'old';
    });
    assert.equal(await read(), 'old');
    await wait(60);
    assert.deepEqual([await read(), await read(), await read()], ['old', 'old', 'old']);
    assert.equal(calls, 2);
});

test('clear() reads again, even if a read was already on its way', async () => {
    const answers = [];
    const read = cached(1000, () => new Promise((resolve) => { answers.push(resolve); }));
    const first = read();
    read.clear(); // an admin saved a change
    const second = read();
    answers[1]('new');
    assert.equal(await second, 'new');
    answers[0]('old');
    await first;
    const third = read();
    answers[2]?.('new');
    assert.equal(await third, 'new');
});
