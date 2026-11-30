// Offline-Unterstützung: erst Netzwerk (damit Updates ankommen). Antwortet das Netz
// nicht innerhalb von 3 Sekunden oder gar nicht, wird die Version aus dem Cache genutzt.
const CACHE = 'haushalt-v3';
const TIMEOUT = 3000;
const ASSETS = ['./', './index.html', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;

  const fromCache = () => caches.match(req, { ignoreSearch: true })
    .then((r) => r || (req.mode === 'navigate' ? caches.match('./index.html') : undefined));

  const network = fetch(req).then((res) => {
    if (res.ok) {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy));
    }
    return res;
  });
  e.waitUntil(network.catch(() => {})); // Cache auch dann aktualisieren, wenn schon aus dem Cache geantwortet wurde

  e.respondWith(new Promise((resolve) => {
    let settled = false;
    const finish = (r) => { if (!settled && r) { settled = true; resolve(r); } };
    // Nach 3 s: Cache verwenden, falls vorhanden – sonst weiter aufs Netz warten
    const timer = setTimeout(() => fromCache().then(finish), TIMEOUT);
    network
      .then((res) => { clearTimeout(timer); finish(res); })
      .catch(() => { clearTimeout(timer); fromCache().then((r) => finish(r || Response.error())); });
  }));
});
