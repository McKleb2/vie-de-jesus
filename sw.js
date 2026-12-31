/* Copie de l'application sur l'appareil, pour lire sans connexion.
   Changez le numéro à chaque mise à jour du site. */
const V = 'vie-jesus-6';
const F = ['./', 'index.html', 'app.js', 'livre.js', 'paysages.js', 'logo-adventiste.svg', 'logo-unevoix27.png', 'plan.json', 'chapitres.json', 'evangiles.json', 'manifest.json', 'icone-180.png', 'icone-192.png', 'icone-512.png', 'lib/pdf.min.js', 'lib/pdf.worker.min.js', 'fonts/figtree-latin-wght-normal.woff2', 'fonts/literata-latin-wght-normal.woff2', 'fonts/literata-latin-wght-italic.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(F)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('vie-jesus-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
