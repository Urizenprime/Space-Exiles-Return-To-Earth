// Offline support for Space Exiles. Version changes whenever any game file changes.
const CACHE = 'space-exiles-7cdfd211e107';
const FILES = ["./", "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-192.png", "icons/icon-maskable-512.png", "index.html", "js/art.js", "js/core.js", "js/dungeon.js", "js/dungeon3d.js", "js/gfx3d.js", "js/main.js", "js/music.js", "js/space.js", "js/story.js", "lib/addons/environments/RoomEnvironment.js", "lib/addons/geometries/RoundedBoxGeometry.js", "lib/addons/loaders/GLTFLoader.js", "lib/addons/utils/BufferGeometryUtils.js", "lib/three-LICENSE.txt", "lib/three.module.min.js", "manifest.webmanifest", "models/alienKit.js", "models/artemis-holo.png", "models/artemis-solid.png", "models/artemis3d.js", "models/artemisCard.js", "models/blastdoor.jpg", "models/blastdoor.js", "models/cargolift.js", "models/cockpit.js", "models/cog.js", "models/cogface.jpg", "models/colossus.js", "models/duster.js", "models/glb/artemis.glb", "models/glb/ash_hands.glb", "models/glb/blaster.glb", "models/glb/cargo_lift.glb", "models/glb/ceiling_lamp.glb", "models/glb/colossus.glb", "models/glb/duster.glb", "models/glb/grainwraith.glb", "models/glb/grainwraith_v1.glb", "models/glb/grainwraith_v2.glb", "models/glb/grainwraith_v3.glb", "models/glb/grainwraith_v4.glb", "models/glb/mechanic_f.glb", "models/glb/mechanic_m.glb", "models/glb/medkit.glb", "models/glb/parts_crate.glb", "models/grainwraith.js", "models/keycard.jpg", "models/mechanic.js", "models/props.js", "models/redcomet.js", "models/split.js", "models/steamship.js", "music/artemis.ogg", "music/ghost-unleashed.ogg", "music/grainwraith-tunnels.ogg", "music/moon-base-assault.ogg", "music/return-to-earth.ogg", "music/ship-repaired.ogg"];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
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
