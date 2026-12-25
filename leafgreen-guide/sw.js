/* Offline support: keeps the guide's files so it opens without a connection.
   Change VERSION whenever any file changes, so phones fetch the new release.
   Caches are shared by every guide on this site, so this worker only ever touches
   caches whose name starts with PREFIX. */
var PREFIX = 'leafgreen100-';
var VERSION = 'v1';
var CACHE = PREFIX + VERSION;
var FILES = [
  './',
  'index.html',
  'styles.css',
  'app.js',
  'sync.js',
  'data.json',
  'manifest.webmanifest',
  'favicon.svg',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png',
  'apple-touch-icon.png',
  'firebase-config.js',
  'vendor/firebase-app-compat.js',
  'vendor/firebase-auth-compat.js',
  'vendor/firebase-database-compat.js'
];
var WAIT_MS = 3000; // after this long, answer from the cache instead of waiting on a slow network
function fresh() { return FILES.map(function (f) { return new Request(f, { cache: 'no-cache' }); }); }

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(fresh()); }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (names) {
      return Promise.all(names.filter(function (n) { return n.indexOf(PREFIX) === 0 && n !== CACHE; })
        .map(function (n) { return caches.delete(n); }));
    }).then(function () { return self.clients.claim(); })
  );
});

// Another guide's worker on this site may delete caches it doesn't own. If ours went
// missing, refill it the next time the guide opens online.
function refill() {
  return caches.open(CACHE).then(function (c) {
    return c.match('data.json').then(function (hit) {
      if (!hit) return c.addAll(fresh());
    });
  }).catch(function (e) { console.warn('LeafGreen offline cache: refill failed', e); });
}

// Same-origin GETs only.
// - Images, the icon and vendor/ never change: cache first.
// - The page, data.json and the guide's own code: network first, so app.js and data.json
//   always come from the same release; the cached copy answers when offline or slow.
self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  var fixed = /\/vendor\/|\.(png|svg)$/.test(url.pathname);
  if (req.mode === 'navigate') event.waitUntil(refill());

  event.respondWith(caches.open(CACHE).then(function (c) {
    function cached() {
      return c.match(req, { ignoreSearch: true }).then(function (hit) {
        if (hit) return hit;
        if (req.mode === 'navigate') return c.match('index.html');
        return undefined;
      });
    }
    // no-cache: ask the server every time (a cheap 304 when unchanged), so the browser's
    // own HTTP cache can't hand back an older app.js next to a newer data.json.
    function network() {
      return fetch(req.mode === 'navigate' ? req.url : req, { cache: fixed ? 'default' : 'no-cache' }).then(function (res) {
        if (res && res.ok) c.put(req, res.clone());
        return res;
      });
    }
    if (fixed) return cached().then(function (hit) { return hit || network(); });

    return new Promise(function (resolve, reject) {
      var done = false;
      var timer = setTimeout(function () {
        cached().then(function (hit) { if (!done && hit) { done = true; resolve(hit); } });
      }, WAIT_MS);
      network().then(function (res) {
        clearTimeout(timer);
        if (!done) { done = true; resolve(res); }
      }, function (err) {
        clearTimeout(timer);
        cached().then(function (hit) {
          if (done) return;
          done = true;
          if (hit) resolve(hit); else reject(err);
        });
      });
    });
  }));
});
