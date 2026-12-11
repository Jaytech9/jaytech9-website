// JayTech9 CRM service worker: makes the CRM installable as an app and opens it fast.
// Only the app itself (screens, styles, icons) is kept on the device. Business data is never stored here:
// every /api/ request goes straight to the server, so what you see is always the live database.
// Bump VERSION when you want every installed copy to drop its old files at once.
const VERSION = 'jt9-crm-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const keep = (res) => res && res.ok && res.type === 'basic' && !res.redirected;

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  // Live data, sign-in (Cloudflare Access) and uploaded files always come from the network.
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/cdn-cgi/')) return;

  // Screens: network first, so a new CRM version shows at once; the saved copy is only for when offline.
  // A sign-in redirect is passed through untouched and never saved.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (keep(res)) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put('/', copy)); }
          return res;
        })
        .catch(() => caches.match('/').then((hit) => hit || Response.error())),
    );
    return;
  }

  // Built files have a fingerprint in their name, so a saved copy is always right.
  if (url.pathname.startsWith('/assets/') || /\.(png|svg|woff2?)$/.test(url.pathname)) {
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (keep(res)) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
        return res;
      })),
    );
  }
});
