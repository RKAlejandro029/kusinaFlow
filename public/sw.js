const OFFLINE_CACHE = 'kusinaflow-offline-v3';
const OFFLINE_PAGE = '/offline.html';

self.addEventListener('install', event => {
  event.waitUntil(caches.open(OFFLINE_CACHE).then(cache => cache.addAll([OFFLINE_PAGE, '/theme.js'])));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => (key.startsWith('kusinaflow-offline-') || key.startsWith('scanserve-offline-')) && key !== OFFLINE_CACHE)
      .map(key => caches.delete(key))
  )));
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === '/theme.js') {
    event.respondWith(fetch(event.request).catch(async () => await caches.match('/theme.js', { cacheName: OFFLINE_CACHE }) || Response.error()));
    return;
  }
  if (event.request.mode !== 'navigate') return;
  event.respondWith(fetch(event.request).catch(async () => {
    return await caches.match(OFFLINE_PAGE, { cacheName: OFFLINE_CACHE })
      || new Response('KusinaFlow is offline. Reconnect and reload.', { status: 503 });
  }));
});
