const CACHE_PREFIX = 'plyuty-';
const CACHE_NAME = 'plyuty-v1.7.0';
const APP_VERSION = '1.7.0';
const RELEASE_DATE = '2026-12-31';
const CACHE_PROTOCOL = 2;
const RELEASE_NOTES = ["Присядьте у калитки и нажмите E, чтобы приоткрыть её. Выгляните с помощью Z или X. Толчок V распахнёт створку и может сбить заражённого с ног. Улучшены движения, падения и свет фонаря. Во дворах появились новые следы жизни."];
const APP_SHELL = [
  './',
  './index.html',
  './app.config.json',
  './styles.css',
  './app.js',
  './manifest.webmanifest',
  './icons/icon.svg',
  './GEOGRAPHY.txt',
  './workshop.css',
  './hinges.js',
  './cover.js',
  './yard-detail.js',
  './sounds/wicket.mp3',
  './contact.js',
  './ragdoll.js',
  './footprints.js',
  './momentum.js',
  './combat.js',
  './patrols.js',
  './scattergun.js',
  './sounds/combat.mp3',
  './actors.js',
  './rig.js',
  './weapons.js',
  './infected.js',
  './props.js',
  './descent.js',
  './gear.js',
  './banks.js',
  './fieldbook.js',
  './crafting.js',
  './yards.js',
  './sounds/sortie.mp3',
  './architecture.js',
  './audio.js',
  './dawn.webp',
  './enemies.js',
  './forest.js',
  './frontage.js',
  './game.js',
  './ibm-plex-mono-cyrillic.woff2',
  './ibm-plex-mono-latin.woff2',
  './interior.js',
  './layout.js',
  './map.js',
  './materials.js',
  './oswald-cyrillic.woff2',
  './oswald-latin.woff2',
  './physics.js',
  './street.js',
  './terrain.js',
  './village-data.js',
  './landforms.js',
  './village.js',
  './groves.js',
  './homesteads.js',
  './district.js',
  './perimeter.js',
  './wickets.js',
  './places.js',
  './atlas.js',
  './land/atlas-relief.webp',
  './three.js',
  './van.js',
  './view.js',
  './world.js',
  './land/bark_platanus-Diffuse.webp',
  './land/bark_platanus-nor_gl.webp',
  './land/branches.webp',
  './land/brick_wall_006-Diffuse.webp',
  './land/brick_wall_006-nor_gl.webp',
  './land/clay_roof_tiles_02-Diffuse.webp',
  './land/clay_roof_tiles_02-nor_gl.webp',
  './land/concrete_pavers_02-Diffuse.webp',
  './land/concrete_pavers_02-nor_gl.webp',
  './land/dark_wood-Diffuse.webp',
  './land/dark_wood-nor_gl.webp',
  './land/forest_ground_04-Diffuse.webp',
  './land/forest_ground_04-nor_gl.webp',
  './land/green_metal_rust-Diffuse.webp',
  './land/green_metal_rust-nor_gl.webp',
  './land/green_metal_rust-Rough.webp',
  './land/pine_bark-Diffuse.webp',
  './land/pine_bark-nor_gl.webp',
  './land/rough_wood-Diffuse.webp',
  './land/rough_wood-nor_gl.webp',
  './land/rustic_stone_wall-Diffuse.webp',
  './land/rustic_stone_wall-nor_gl.webp',
  './land/rusty_corrugated_iron-Diffuse.webp',
  './land/rusty_corrugated_iron-nor_gl.webp',
  './land/sparse_grass-Diffuse.webp',
  './land/sparse_grass-nor_gl.webp',
  './land/wood_floor_worn-Diffuse.webp',
  './land/wood_floor_worn-nor_gl.webp',
  './land/wood_floor_worn-Rough.webp',
  './land/worn_asphalt-Diffuse.webp',
  './land/worn_asphalt-nor_gl.webp',
  './land/worn_asphalt-Rough.webp',
  './land/worn_plaster_wall-Diffuse.webp',
  './land/worn_plaster_wall-nor_gl.webp',
  './sounds/foley.mp3',
  './sounds/idle.mp3',
  './sounds/pines.mp3',
  './sounds/rain.mp3',
  './sounds/side-a.mp3',
  './sounds/side-b.mp3',
  './sounds/still.mp3',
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
  '../../shared/capabilities/diagnostics.js'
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
  const response = await fetch(buildNetworkUrl(input), {
    cache: 'no-store',
    credentials: 'same-origin',
    redirect: 'follow'
  });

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

async function networkFirstFresh(request, canonicalUrl, fallbackUrl = canonicalUrl) {
  try {
    const response = await fetchFresh(request);
    const cache = await caches.open(CACHE_NAME);
    await cache.put(canonicalUrl, response.clone());
    return response;
  } catch {
    return caches.match(canonicalUrl).then((cached) => cached || caches.match(fallbackUrl));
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
      cacheName: CACHE_NAME
    });
  }

  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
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

  event.respondWith(networkFirstFresh(event.request, canonicalUrl, SCOPE_URL.href));
});
