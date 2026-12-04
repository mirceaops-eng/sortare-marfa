/* Mod offline: păstrează aplicația și bibliotecile în telefon.
   Pagina: întâi internetul (ca să vină versiunile noi), apoi copia salvată.
   Bibliotecile de pe CDN au versiune fixă, deci se iau direct din copia salvată. */
const VERSION = 'sortare-v2';
const LOCAL = ['./', 'index.html', 'manifest.json', 'icon-192.png', 'icon-512.png'];
const CDN = [
  'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js',
  'https://cdn.jsdelivr.net/npm/zxing-wasm@3.1.8/dist/iife/reader/index.js',
];
const CDN_HOSTS = ['cdn.jsdelivr.net', 'tessdata.projectnaptha.com'];

self.addEventListener('install', ev => {
  ev.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await cache.addAll(LOCAL);
    // bibliotecile: fiecare separat, ca o eroare de rețea să nu oprească instalarea
    await Promise.all(CDN.map(u => fetch(u, { mode: 'no-cors' }).then(r => cache.put(u, r)).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', ev => {
  ev.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
    await self.clients.claim();
  })());
});

function usable(r) { return r && (r.ok || r.type === 'opaque'); }

self.addEventListener('fetch', ev => {
  const req = ev.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    ev.respondWith((async () => {
      const cache = await caches.open(VERSION);
      try {
        const r = await fetch(req);
        if (r.ok) cache.put(req, r.clone());
        return r;
      } catch (e) {
        const hit = await cache.match(req, { ignoreSearch: true }) ||
          (req.mode === 'navigate' ? await cache.match('index.html') : null);
        if (hit) return hit;
        throw e;
      }
    })());
    return;
  }

  if (CDN_HOSTS.includes(url.hostname)) {
    ev.respondWith((async () => {
      const cache = await caches.open(VERSION);
      const hit = await cache.match(req);
      if (hit) return hit;
      const r = await fetch(req);
      if (usable(r)) cache.put(req, r.clone());
      return r;
    })());
  }
});
