import { lazy } from 'react';

const KEY = 'reloadedForNewVersion';

// Like lazy(). Each new version of the site removes the files of the old one, so
// a page that was left open may not find them: reloading gets the new version.
// Only once a minute, in case the problem is another.
export const lazyWithReload = (load) => lazy(async () => {
    try {
        return await load();
    } catch (error) {
        if (navigator.onLine && Date.now() - Number(sessionStorage.getItem(KEY)) > 60 * 1000) {
            sessionStorage.setItem(KEY, Date.now());
            window.location.reload();
            return new Promise(() => {}); // nothing to show until it reloads
        }
        throw error; // ErrorBoundary shows it
    }
});
