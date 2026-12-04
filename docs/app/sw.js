// tabtango service worker. Its scope is the app folder only (it is served from app/sw.js).
// It keeps the app shell available offline: the page, its scripts and styles, the icons and the
// two libraries from the CDN. Pages are fetched from the network first, so an update shows up on
// the next load; the cache is the fallback. Rooms themselves always need the network.

// VERSION is the asset version stamped by scripts/sync-core.mjs. The pages ask for scripts and
// styles with ?v=VERSION, so the cache name and the precached URLs change with them.
const VERSION = 'ab6bcb87d9';
const CACHE = `tabtango-app-${VERSION}`;
const SHELL = [
  './',
  'index.html',
  'app.css',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'js/main.js',
  'js/i18n.js',
  'js/i18n-es.js',
  'js/i18n-ja.js',
  'js/stage.js',
  'js/media.js',
  'js/host.js',
  'js/guest.js',
  'js/ext.js',
  'js/scan.js',
  'js/chat.js',
  'js/tiles.js',
  'js/voice.js',
  'js/menu.js',
  'js/controls.js',
  'js/denoise-worklet.js',
  'core/bytes.js',
  'core/call.js',
  'core/dsp.js',
  'core/cursor.js',
  'core/emitter.js',
  'core/follow.js',
  'core/ice.js',
  'core/link.js',
  'core/mqtt.js',
  'core/pairing.js',
  'core/qr.js',
  'core/relay.js',
  'core/rendezvous.js',
  'core/room.js',
  'core/sha256.js',
  'core/wordlist.js',
  'core/words.js',
  '../assets/brand/mark.svg',
  '../assets/brand/parakeets.svg',
  '../assets/brand/parakeets-head.svg',
  'https://cdn.jsdelivr.net/npm/monsooncss@0.2.0/dist/monsoon.min.css',
  'https://cdn.jsdelivr.net/npm/voodoojs@1.0.0/dist/voodoo.full.min.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => Promise.allSettled(SHELL.map((u) => c.add(new Request(/^(js|core)\/|^app\.css$/.test(u) ? `${u}?v=${VERSION}` : u, { cache: 'reload' })))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('tabtango-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const ours = url.origin === location.origin;
  const cdn = url.hostname === 'cdn.jsdelivr.net';
  if (!ours && !cdn) return;
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok && (ours || cdn)) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || (req.mode === 'navigate' ? caches.match('index.html') : Response.error()))),
  );
});
