/* Offline support: cache the app shell + data so the guide opens without a connection.
   Bump CACHE when you change any file so phones pick up the new version. */
var CACHE = 'oot100-v11';
var ASSETS = [
  './',
  'index.html',
  'styles.css',
  'app.js',
  'data.json',
  'manifest.webmanifest',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png',
  'apple-touch-icon.png',
  'firebase-config.js',
  'sync.js',
  'vendor/firebase-app-compat.js',
  'vendor/firebase-auth-compat.js',
  'vendor/firebase-database-compat.js'
];

// no-cache: always check with the server (a cheap 304 when nothing changed), so the browser's
// own HTTP cache can't hand back an older app.js next to a newer data.json.
function fresh(path) { return new Request(path, { cache: 'no-cache' }); }

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) { return cache.addAll(ASSETS.map(fresh)); }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      // Other guides on this site share the cache list: only remove old OoT caches.
      return Promise.all(keys.filter(function (k) { return k.indexOf('oot100-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

// Same-origin GETs only. Two strategies:
// - The page, data.json and the app's own code: network first, so an update shows on the
//   next launch and app.js and data.json always come from the same release. Falls back to
//   the saved copy when offline, or when the network takes over 3 seconds.
// - vendor/ and images (they never change): saved copy first, network if missing.
var NETWORK_WAIT_MS = 3000;
self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // let source links etc. go straight to the network
  var staticFile = /\/vendor\/|\.png$/.test(url.pathname);

  event.respondWith(caches.open(CACHE).then(function (cache) {
    function fromCache() {
      return cache.match(req, { ignoreSearch: true }).then(function (hit) {
        if (hit) return hit;
        if (req.mode === 'navigate') return cache.match('index.html'); // offline navigation fallback
        return undefined;
      });
    }
    function fromNetwork() {
      return fetch(req.mode === 'navigate' ? req.url : req, { cache: staticFile ? 'default' : 'no-cache' }).then(function (res) {
        if (res && res.ok) cache.put(req, res.clone());
        return res;
      });
    }
    if (staticFile) {
      return fromCache().then(function (hit) { return hit || fromNetwork(); });
    }
    return new Promise(function (resolve, reject) {
      var settled = false;
      function useCache() {
        if (settled) return;
        fromCache().then(function (hit) {
          if (settled) return;
          if (hit) { settled = true; resolve(hit); }
        });
      }
      var timer = setTimeout(useCache, NETWORK_WAIT_MS);
      fromNetwork().then(function (res) {
        clearTimeout(timer);
        if (!settled) { settled = true; resolve(res); }
      }, function (err) {
        clearTimeout(timer);
        fromCache().then(function (hit) {
          if (settled) return;
          settled = true;
          if (hit) resolve(hit); else reject(err);
        });
      });
    });
  }));
});
