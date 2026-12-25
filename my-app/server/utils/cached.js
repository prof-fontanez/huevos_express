// server/utils/cached.js
// Wraps an async function so that it runs at most once every `ms`. Callers that
// arrive while it runs share the same result. If it fails, they get the last
// good result, or the error when there is none.
export const cached = (ms, load) => {
    let last; // { value, expires }
    let pending;

    return async () => {
        if (last && Date.now() < last.expires) return last.value;
        pending ??= load()
            .then((value) => {
                last = { value, expires: Date.now() + ms };
                return value;
            })
            .finally(() => { pending = undefined; });
        try {
            return await pending;
        } catch (error) {
            if (!last) throw error;
            console.error('Using the last saved result:', error.message);
            return last.value;
        }
    };
};
