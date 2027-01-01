const CACHE_PREFIX = 'shio-go-';
const CACHE_NAME = 'shio-go-v2.29.3';
const APP_VERSION = '2.29.3';
const RELEASE_DATE = '2027-01-01';
const CACHE_PROTOCOL = 2;
const RELEASE_NOTES = ['Новая иконка Go с тремя камнями на деревянной доске для каталога Pocket Works и домашнего экрана.'];
const APP_SHELL = [
  './',
  './index.html',
  './app.config.json',
  './styles.css','./papers.css',
  './match.js', './app.js', './studio.js','./live.js','./opening.js','./instrument.js','./ledger.js','./keys.js','./scoreboard.js','./folio.js','./desk.js','./furniture.js','./mechanics.js','./album.js','./moments.js','./assets/page.wav','./candles.js', './three.min.js',
  './study.js','./journal.js','./assets/maple.webp','./assets/jade.webp','./assets/basalt.webp',
  './school.js', './school-table.js', './school-turn.js',
  './vault.js',
  './assets/harbor.mp3',
  './assets/rain.mp3',
  './assets/snow.mp3',
  './ruling.js', './board.js','./bowls.js','./pile.js','./table.js',
  './sculpt.js',
  './sound.js', './paper.js', './carriage.js', './assets/kit.wav',
  './assets/gate.mp3','./assets/cadence.mp3',
  './assets/mist.mp3',
  './assets/hall.mp3',
  './bot.js',
  './kata-worker.js',
  './go-engine.js',
  './dead-groups.js',
  './katago.js',
  './assets/stones.wav',
  './assets/contacts.wav',
  './assets/tower.wav',
  './assets/crystal.wav',
  './assets/bell.wav',
  './assets/ash.webp',
  './assets/slate.webp',
  './assets/walnut.webp',
  './assets/marble.webp',
  './assets/ebony.webp',
  './assets/cherry.webp',
  './assets/cloth.webp',
  './assets/kata/eval.wasm',
  './assets/kata/scalar.wasm',
  './assets/kata/g170.bin',
  '../../shared/capabilities/net.js',
  './manifest.webmanifest',
  './icons/icon.svg', './icons/touch-180.png', './icons/board-192.png', './icons/board-512.png',
  '../../shared/mobile-runtime.css',
  '../../shared/mobile-runtime.js',
  '../../shared/pwa-utils.js',
  '../../shared/update-manager.css',
  '../../shared/update-manager.js',
  '../../shared/workshop-mode.css',
  '../../shared/workshop-mode.js',
  '../../shared/capabilities/motion.js',
  '../../shared/capabilities/storage.js',
  '../../shared/capabilities/transfer.js',
  '../../shared/capabilities/audio.js',
  '../../shared/capabilities/device.js',
  '../../shared/capabilities/diagnostics.js',
];

const SCOPE_URL = new URL('./', self.registration.scope);
const BUILD_TOKEN = `${APP_VERSION}-p${CACHE_PROTOCOL}`;
const SHELL_KEYS = new Map(
  APP_SHELL.map((entry) => {
    const url = new URL(entry, SCOPE_URL);
    return [url.pathname, url.href];
  }),
);

function buildNetworkUrl(input) {
  const url = new URL(input instanceof Request ? input.url : input, SCOPE_URL);
  url.searchParams.set('__pw_build', BUILD_TOKEN);
  return url;
}

async function fetchFresh(input) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), input instanceof Request ? 1800 : 45000);
  const response = await fetch(buildNetworkUrl(input), {
    signal: controller.signal,
    cache: 'no-store',
    credentials: 'same-origin',
    redirect: 'follow',
  }).finally(() => clearTimeout(timeout));

  if (buildNetworkUrl(input).pathname.endsWith('/g170.bin') && response.ok) {
    // Consume the network stream once. Cloning before reading a large body
    // caused WebKit to close the client during cache recovery.
    const data = await response.arrayBuffer();
    if (data.byteLength !== 4113804)
      throw Error('Incomplete engine download');
    return new Response(data, { headers: { 'content-type': 'application/octet-stream' } });
  }
  if (!response || !response.ok) {
    throw new Error(`Fresh application request failed: ${response?.status || 'network'}`);
  }

  return response;
}

async function precacheFreshShell() {
  const cache = await caches.open(CACHE_NAME);
  await Promise.all(
    [...new Set(SHELL_KEYS.values())].map(async (canonicalUrl) => {
      const response = await fetchFresh(canonicalUrl);
      await cache.put(canonicalUrl, response);
    }),
  );
}

async function networkFirstFresh(request, canonicalUrl, fallbackUrl = canonicalUrl) {
  try {
    const response = await fetchFresh(request);
    const cache = await caches.open(CACHE_NAME);
    await cache.put(canonicalUrl, response.clone());
    return response;
  } catch {
    const cache = await caches.open(CACHE_NAME);
    return (await cache.match(canonicalUrl)) || cache.match(fallbackUrl);
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(precacheFreshShell());
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'GET_UPDATE_INFO') {
    event.ports?.[0]?.postMessage({
      version: APP_VERSION,
      releaseDate: RELEASE_DATE,
      releaseNotes: RELEASE_NOTES,
      cacheProtocol: CACHE_PROTOCOL,
      cacheName: CACHE_NAME,
    });
  }

  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const requestUrl = new URL(event.request.url);
  if (requestUrl.origin !== self.location.origin) return;

  if (event.request.mode === 'navigate') {
    event.respondWith(networkFirstFresh(event.request, SCOPE_URL.href, SCOPE_URL.href));
    return;
  }

  const canonicalUrl = SHELL_KEYS.get(requestUrl.pathname);
  if (!canonicalUrl) return;

  // A second attempt must not keep returning a broken cached engine.
  if (requestUrl.searchParams.has('repair') &&
      (requestUrl.pathname.includes('/assets/kata/') || requestUrl.pathname.endsWith('/kata-worker.js'))) {
    event.respondWith(networkFirstFresh(requestUrl.href, canonicalUrl));
    return;
  }
  // Workers import both modules before acknowledging their first position.
  if (requestUrl.pathname.includes('/assets/') ||
      ['/kata-worker.js', '/katago.js', '/go-engine.js'].some((file) => requestUrl.pathname.endsWith(file))) {
    event.respondWith(
      caches
        .open(CACHE_NAME)
        .then(
          async (cache) =>
            (await cache.match(canonicalUrl)) || networkFirstFresh(event.request, canonicalUrl),
        ),
    );
    return;
  }
  event.respondWith(networkFirstFresh(event.request, canonicalUrl));
});
