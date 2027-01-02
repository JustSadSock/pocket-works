const CACHE_PREFIX = 'piko-';
const CACHE_NAME = 'piko-v1.17.0';
const APP_VERSION = '1.17.0';
const RELEASE_DATE = '2027-01-02';
const CACHE_PROTOCOL = 2;
const RELEASE_NOTES = [
  'После паса можно развернуться к пруду, закинуть удочку и поймать рыбку, монету, жемчужину или карту. На старте появился личный аквариум. В казино монеты можно бросать в автомат, а приз забирать из лотка.',
];
const APP_SHELL = [
  './',
  './index.html',
  './app.config.json',
  './styles.css',
  './app.js',
  './online.js',
  '../../shared/capabilities/net.js',
  './table.js',
  './effects.js',
  './profile.js',
  './looks.js',
  './actors.js',
  './paper.js',
  './hands.js',
  '../../shared/capabilities/identity.js',
  '../../shared/capabilities/maskot.js',
  '../../shared/capabilities/zamazka-achievements.js',
  '../../shared/capabilities/cantica-achievements.js',
  '../../shared/capabilities/blockies-achievements.js',
  './studio.js',
  './reels.js',
  './lagoon.js',
  './wharf.js',
  './materials.js',
  './rules.js',
  './collection.js',
  './layout.js',
  './notebook.js',
  './art.js',
  './print.js',
  './sound.js',
  './assets/cyr.woff2',
  './assets/lat.woff2',
  './assets/table.min.js',
  './assets/pieces.wav',
  './assets/lagoon.wav',
  './assets/bell.wav',
  './motion.js',
  './assets/patio.mp3',
  './manifest.webmanifest',
  './icons/icon.svg',
  '../../shared/mobile-runtime.css',
  '../../shared/mobile-runtime.js',
  '../../shared/pwa-utils.js',
  '../../shared/update-manager.css',
  '../../shared/update-manager.js',
  '../../shared/release-guard.js',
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
  })
);

function buildNetworkUrl(input) {
  const url = new URL(input instanceof Request ? input.url : input, SCOPE_URL);
  url.searchParams.set('__pw_build', BUILD_TOKEN);
  return url;
}

async function fetchFresh(input) {
  const abort = new AbortController();
  const timeout = setTimeout(() => abort.abort(), input instanceof Request ? 1500 : 45000);
  const response = await fetch(buildNetworkUrl(input), {
    cache: 'no-store',
    credentials: 'same-origin',
    redirect: 'follow',
    signal: abort.signal,
  }).finally(() => clearTimeout(timeout));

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
    })
  );
}

// A dead network can still report "online". After the first timeout, do not
// make every module in the dependency graph wait for another failed connection.
let offlineUntil = 0;
async function networkFirstFresh(request, canonicalUrl) {
  const cache = await caches.open(CACHE_NAME);
  if (!navigator.onLine || (request.mode !== 'navigate' && Date.now() < offlineUntil)) {
    const hit = await cache.match(canonicalUrl);
    if (hit) return hit;
  }
  try {
    const response = await fetchFresh(request);
    await cache.put(canonicalUrl, response.clone());
    offlineUntil = 0;
    return response;
  } catch (error) {
    offlineUntil = Date.now() + 12000;
    const hit = await cache.match(canonicalUrl);
    if (hit) return hit;
    throw error;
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
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const requestUrl = new URL(event.request.url);
  if (requestUrl.origin !== self.location.origin) return;

  if (event.request.mode === 'navigate') {
    event.respondWith(networkFirstFresh(event.request, SCOPE_URL.href));
    return;
  }

  // Always contact the platform for update probes. A previously observed
  // release is usable only if that network request actually failed.
  const releaseUrl = new URL('./release.json', SCOPE_URL);
  if (requestUrl.pathname === releaseUrl.pathname && requestUrl.searchParams.has('__pw_probe')) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        try {
          const response = await fetch(event.request);
          if (response.ok) await cache.put(releaseUrl.href, response.clone());
          return response;
        } catch (error) {
          const previous = await cache.match(releaseUrl.href);
          if (previous) return previous;
          throw error;
        }
      })()
    );
    return;
  }
  const canonicalUrl = SHELL_KEYS.get(requestUrl.pathname);
  if (!canonicalUrl) return;

  event.respondWith(networkFirstFresh(event.request, canonicalUrl));
});
