// Service worker: app shell works offline; API calls always go to the network.
const CACHE = 'sa-v5';
const SHELL = [
  '/', '/app', '/robot', '/css/base.css', '/css/app.css', '/css/landing.css', '/css/robot.css',
  '/js/app.js', '/js/core.js', '/js/i18n.js', '/js/icons.js', '/js/mascot.js', '/js/data.js', '/js/records.js', '/js/ui.js',
  '/js/charts.js', '/js/md.js', '/js/student.js', '/js/staff.js', '/js/shared.js', '/js/aipage.js', '/js/landing.js', '/js/robot.js',
  '/js/voice.js', '/icons/icon.svg', '/manifest.webmanifest',
];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.pathname.startsWith('/api/') || url.origin !== location.origin) return;
  // network first (fresh code while developing), cache as fallback offline
  e.respondWith(fetch(e.request).then((res) => {
    // cache only good responses, and one copy per page (/robot?code=A and ?code=B share it)
    if (res.ok && !url.search) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('/app'))));
});
