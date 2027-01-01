// server/utils/cached.js
import { reportProblem } from './reportProblem.js';

const LOAD_TIMEOUT_MS = 10 * 1000;

// Rejects if the promise takes too long, so that nobody waits forever
const withTimeout = (promise, ms) => {
    let timer;
    return Promise.race([
        promise,
        new Promise((_, reject) => { timer = setTimeout(reject, ms, new Error(`No answer in ${ms / 1000} seconds`)); }),
    ]).finally(() => clearTimeout(timer));
};

// Wraps an async function so that it runs at most once every `ms`. Callers that
// arrive while it runs share the same result. If it fails, they get the last
// good result, or the error when there is none. `problem` tells the
// administrator about failures that the last good result would hide.
// `clear()` makes the next call read again.
export const cached = (ms, load, { problem, timeout = LOAD_TIMEOUT_MS } = {}) => {
    let last; // { value, expires }
    let pending;

    const read = async () => {
        if (last && Date.now() < last.expires) return last.value;
        if (!pending) {
            const current = withTimeout(load(), timeout)
                .then((value) => {
                    // clear() may have been called meanwhile: then this is already old
                    last = { value, expires: pending === current ? Date.now() + ms : 0 };
                    return value;
                })
                .finally(() => { if (pending === current) pending = undefined; });
            pending = current;
        }
        try {
            return await pending;
        } catch (error) {
            if (!last) throw error;
            last.expires = Date.now() + ms; // do not make everyone wait for the next failure
            if (problem) reportProblem(problem, error);
            else console.error('Using the last saved result:', error.message);
            return last.value;
        }
    };

    read.clear = () => {
        pending = undefined;
        if (last) last.expires = 0;
    };
    return read;
};
