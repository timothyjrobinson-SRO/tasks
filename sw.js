/* Task hopper service worker: opens the app with no signal.
   Online, the newest version is always fetched first; offline, the saved copy is used.
   Your tasks and photos are not handled here (the app keeps those itself). */
const CACHE = 'task-hopper-v2';
const SHELL = ['./', './manifest.webmanifest?v=2', './icon-192.png?v=2', './icon-512.png?v=2', './apple-touch-icon.png?v=2'];
const FONTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('task-hopper-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function pageFirst(req) {
  const cache = await caches.open(CACHE);
  const net = fetch(req.url, { cache: 'no-cache' }).then(r => { if (r.ok) cache.put('./', r.clone()); return r; });
  net.catch(() => {});
  const slow = new Promise(r => setTimeout(r, 2500));
  const quick = await Promise.race([net.catch(() => null), slow]);
  if (quick && quick.ok) return quick;
  return (await cache.match('./')) || net;
}

async function savedFirst(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req, { ignoreSearch: false });
  if (hit) return hit;
  const r = await fetch(req);
  if (r.ok || r.type === 'opaque') cache.put(req, r.clone());
  return r;
}

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (req.mode === 'navigate') e.respondWith(pageFirst(req));
  else if (url.origin === location.origin || FONTS.includes(url.hostname)) e.respondWith(savedFirst(req));
});
