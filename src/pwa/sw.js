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

    const range = event.request.headers.get('Range');
    if (range && /\/audio\/score\/[^/]+\.mp3$/i.test(new URL(event.request.url).pathname))
    {
        event.respondWith((async () => {
            const cached = await caches.match(event.request.url);
            const match = /^bytes=(\d+)-(\d*)$/.exec(range);
            if (!cached || !match) return fetch(event.request);
            const bytes = await cached.arrayBuffer();
            const start = Number(match[1]), end = Math.min(bytes.byteLength - 1, match[2] ? Number(match[2]) : bytes.byteLength - 1);
            if (start > end) return new Response(null, {status:416,headers:{'Content-Range':`bytes */${bytes.byteLength}`}});
            return new Response(bytes.slice(start,end+1),{status:206,headers:{'Content-Type':'audio/mpeg','Content-Range':`bytes ${start}-${end}/${bytes.byteLength}`,'Content-Length':String(end-start+1),'Accept-Ranges':'bytes'}});
        })());
        return;
    }
    event.respondWith(
        fetch(event.request)
            .then((response) =>
            {
                if (response.status === 200)
                {
                    const copy = response.clone();
                    caches.open(CACHE).then((cache) => cache.put(event.request, copy)).catch(() => {});
                }
                return response;
            })
            .catch(() => caches.match(event.request, { ignoreSearch: true }))
    );
});
