/* Trip book: offline copy of the app (used on GitHub Pages only; the page does not register this inside Claude).

   How it behaves:
   - Online: files come from the network, so a new version shows up on the next open. Each fetched file also
     refreshes the saved copy.
   - Slow or no connection: if the network hasn't answered within 3 seconds, or fails, the saved copy opens.
   - Fonts (Google Fonts) are saved the first time they load, so the look survives offline.
   Your trips are not stored here; they are in the browser's localStorage and work offline either way.

   When you add a file the page needs, add it to CORE and change CACHE so everyone gets it saved. */
const CACHE = 'tripbook-v1';
const CORE = [
  './',
  'index.html',
  'logic.js',
  'app.js',
  'manifest.webmanifest',
  'icon.svg',
  'icon-192.png',
  'icon-512.png',
  'apple-touch-icon.png',
];
const WAIT_MS = 3000;
const SKIP_WAIT_MS = 30000; // after one timeout, the next files don't wait again
let slowUntil = 0;
const FAILED = Symbol('failed'), TIMED_OUT = Symbol('timed out');

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('tripbook-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// One saved copy per file: the address without ?query and #hash.
const keyOf = url => new Request(url.origin + url.pathname);

async function appFile(e) {
  const req = e.request, key = keyOf(new URL(req.url));
  const cache = await caches.open(CACHE);
  const saved = await cache.match(key);
  const net = fetch(req).then(res => {
    if (!res.ok) throw new Error('bad status ' + res.status);
    slowUntil = 0;
    e.waitUntil(cache.put(key, res.clone()));
    return res;
  });
  if (!saved) return fetch(req); // nothing saved yet: just the network
  net.catch(() => {}); // a late failure after the saved copy was served is fine
  if (Date.now() < slowUntil) return saved; // the network just timed out: don't make every file wait again
  // Only a timeout (a connection that hangs) turns on the skip. A quick failure just means offline right now.
  const out = await Promise.race([net.catch(() => FAILED), new Promise(done => setTimeout(done, WAIT_MS, TIMED_OUT))]);
  if (out === TIMED_OUT) slowUntil = Date.now() + SKIP_WAIT_MS;
  return out === TIMED_OUT || out === FAILED ? saved : out;
}

async function fontFile(e) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(e.request);
  const net = fetch(e.request).then(res => {
    if (res.ok || res.type === 'opaque') e.waitUntil(cache.put(e.request, res.clone()));
    return res;
  });
  if (saved) { net.catch(() => {}); return saved; }
  return net.catch(() => Response.error());
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) e.respondWith(appFile(e));
  else if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') e.respondWith(fontFile(e));
});
