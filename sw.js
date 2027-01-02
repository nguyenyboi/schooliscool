// Network first, falling back to the cache, so the site updates normally and still opens offline.
// Model parts are skipped here: js/ai.js caches those itself.
const CACHE = 'sic-site-v67';
const CORE = ['./', 'css/style.css', 'css/os.css', 'js/main.js', 'js/prefs.js', 'js/settings.js', 'js/util.js', 'js/background.js', 'js/season.js', 'js/scenery.js', 'js/ice.js', 'js/logos.js', 'js/games.js', 'js/games2.js', 'js/games3.js', 'js/bubble.js', 'js/human.js', 'js/disco.js', 'js/motion.js', 'js/looks.js', 'js/arcade.js', 'js/sandbox.js', 'js/elements.js', 'js/battle.js', 'js/tools.js', 'js/tools2.js', 'js/graph.js', 'js/level.js', 'js/search.js', 'manifest.webmanifest', 'img/icon-192.png', 'js/proxies.js', 'js/links.js', 'js/ai.js', 'js/safety.js', 'js/chat.js', 'js/people.js', 'js/global.js', 'js/chat-server.js', 'js/account.js', 'js/gate.js', 'js/powers.js', 'js/notice.js', 'js/names.js', 'js/os.js', 'js/osapps.js', 'js/osdisk.js', 'js/osfiles.js', 'js/osexe.js', 'js/osterm.js', 'js/oscmds.js', 'js/osmemz.js', 'js/world.js', 'js/worldmap.js', 'js/worldart.js', 'js/music.js', 'js/brain.js', 'js/math.js', 'js/lines.js', 'vendor/wllama.js', 'fonts/figtree.woff2', 'fonts/cabin-sketch.woff2', 'img/nebula.jpg'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' }))))); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('sic-site-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !e.request.url.startsWith(self.registration.scope) || u.pathname.includes('/model/')) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(e.request, { cache: 'no-cache' }); // ask the server each time, so old and new files never mix
      if (res.status === 200) e.waitUntil(cache.put(e.request, res.clone()).catch(() => {}));
      return res;
    } catch (err) { return await cache.match(e.request, { ignoreSearch: true }) || (e.request.mode === 'navigate' && await cache.match('./')) || Promise.reject(err); }
  })());
});
