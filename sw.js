// Offline support for Space Exiles. Version changes whenever any game file changes.
const CACHE = 'space-exiles-7fcaa077441b';
const FILES = ["./", "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-192.png", "icons/icon-maskable-512.png", "index.html", "js/art.js", "js/core.js", "js/dungeon.js", "js/main.js", "js/space.js", "js/story.js", "manifest.webmanifest"];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(k => k.startsWith('space-exiles-') && k !== CACHE).map(k => caches.delete(k))
  )).then(() => self.clients.claim()));
});
// Play from the saved copy straight away (works offline); a new version
// downloads in the background and is used the next time the game opens.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  const key = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith(caches.open(CACHE).then(c => c.match(key, { ignoreSearch: true }).then(hit =>
    hit || fetch(e.request).then(r => { if (r.ok) c.put(key, r.clone()); return r; })
  )));
});
