// Removes the PWA service worker that the site installed in April 2026, which
// keeps showing an old copy of the site to anyone who still has it.
// Browsers that have it check this file for updates. New visitors never load it.
// Keep this file: deleting it does not uninstall anything.
self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
    event.waitUntil((async () => {
        const keys = await caches.keys();
        await Promise.all(
            keys.filter((key) => key.startsWith('huevos-express-')).map((key) => caches.delete(key))
        );
        await self.registration.unregister();

        // Reload open pages so that they show the current site
        const pages = await self.clients.matchAll({ type: 'window' });
        pages.forEach((page) => page.navigate(page.url));
    })());
});
