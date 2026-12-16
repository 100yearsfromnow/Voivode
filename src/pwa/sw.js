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
    // Cache the matching HTML AND hashed JS chunks before activating the update.
    const fresh=[...new Set(['./','index.html',...FILES.filter(file=>/\.js$/.test(file))])].map(file=>new Request(file,{cache:'reload'}));
    event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(fresh)).then(()=>self.skipWaiting()));
});

// The first full session asks for all remaining files in small batches. Avoid competing
// with title downloads, and skip files that were already cached while playing.
self.addEventListener('message',event=>{
    if(event.data?.type!=='CACHE_FULL_GAME')return;
    event.waitUntil((async()=>{
        const cache=await caches.open(CACHE);
        for(let i=0;i<FILES.length;i+=3){
            await Promise.all(FILES.slice(i,i+3).map(async file=>{
                try{if(!await cache.match(file))await cache.add(file);}catch(error){console.warn('Offline cache retry needed',file,error);}
            }));
        }
    })());
});

// 2. Activate: delete files from older versions of the game.
self.addEventListener('activate', (event) =>
{
    event.waitUntil((async()=>{
        const old=(await caches.keys()).filter(key=>key.startsWith('voivode-')&&key!==CACHE).sort().reverse();
        // Keep one previous version for an already-open tab's lazy chunks.
        await Promise.all(old.slice(1).map(key=>caches.delete(key)));
        await self.clients.claim();
    })());
});

// 3. Fetch: try the internet first (so you always get the newest version),
//    and fall back to the saved copy when offline.
self.addEventListener('fetch', (event) =>
{
    if (event.request.method !== 'GET') return;
    const requestURL=new URL(event.request.url);
    if(requestURL.origin!==self.location.origin||!requestURL.href.startsWith(self.registration.scope))return;
    if(/\/assets\/[^/]+-[\w-]+\.js$/.test(requestURL.pathname)){
        event.respondWith((async()=>{
            const cached=await caches.match(event.request);if(cached)return cached;
            return fetch(event.request);
        })());return;
    }
    if(event.request.mode==='navigate'){
        event.respondWith((async()=>{
            try{const response=await fetch(event.request,{cache:'no-cache'});if(response.ok)return response;}catch{}
            return (await (await caches.open(CACHE)).match('./'))??Response.error();
        })());return;
    }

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
            .catch(async () => (await (await caches.open(CACHE)).match(event.request, { ignoreSearch: true })) ?? (await caches.match(event.request, { ignoreSearch: true })) ?? Response.error())
    );
});
