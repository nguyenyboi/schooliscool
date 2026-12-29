// Network first, falling back to the cache, so the site updates normally and still opens offline.
// Model parts are skipped here: js/ai.js caches those itself.
const CACHE = 'sic-site-v6';
const CORE = ['./', 'css/style.css', 'js/main.js', 'js/prefs.js', 'js/settings.js', 'js/util.js', 'js/background.js', 'js/games.js', 'js/arcade.js', 'js/tools.js', 'js/proxies.js', 'js/links.js', 'js/ai.js', 'js/chat.js', 'js/brain.js', 'vendor/wllama.js', 'fonts/figtree.woff2', 'fonts/cabin-sketch.woff2', 'img/nebula.jpg'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE))); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !e.request.url.startsWith(self.registration.scope) || u.pathname.includes('/model/')) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(e.request);
      if (res.status === 200) e.waitUntil(cache.put(e.request, res.clone()).catch(() => {}));
      return res;
    } catch (err) { return await cache.match(e.request, { ignoreSearch: true }) || Promise.reject(err); }
  })());
});
