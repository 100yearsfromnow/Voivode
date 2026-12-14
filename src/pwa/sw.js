// Service worker: a small helper the browser runs in the background.
// It saves the game's files on the phone so Voivode works with no internet.
// The build step (vite.config.js) fills in the version number and the file list below.

const CACHE = 'voivode-__VERSION__';
const FILES = __FILES__;

// 1. Install: download and store every game file.
//    cache: 'reload' skips the browser's own short-term copy of each file, so an update
//    stores the new pictures and icons, not ones the browser fetched minutes ago.
self.addEventListener('install', (event) =>
{
    const fresh = FILES.map((file) => new Request(file, { cache: 'reload' }));
    event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(fresh)));
    self.skipWaiting();
});

// 2. Activate: delete files from older versions of the game.
self.addEventListener('activate', (event) =>
{
    event.waitUntil(
        caches.keys().then((keys) => Promise.all(
            keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))
        ))
    );
    self.clients.claim();
});

// 3. Fetch: try the internet first (so you always get the newest version),
//    and fall back to the saved copy when offline.
self.addEventListener('fetch', (event) =>
{
    if (event.request.method !== 'GET') return;

    event.respondWith(
        fetch(event.request)
            .then((response) =>
            {
                const copy = response.clone();
                caches.open(CACHE).then((cache) => cache.put(event.request, copy));
                return response;
            })
            .catch(() => caches.match(event.request, { ignoreSearch: true }))
    );
});
