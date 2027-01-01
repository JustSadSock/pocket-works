const CACHE_PREFIX = 'shelltide-';
const CACHE_NAME = 'shelltide-v1.6.0';
const APP_VERSION = '1.6.0';
const RELEASE_DATE = '2027-01-01';
const CACHE_PROTOCOL = 2;
const RELEASE_NOTES = ["Восемь районов с боковыми улицами, перепадами высоты и обратными путями. В обсерватории, на верфи и в канале можно расходиться по разным берегам.","Ищите флюгеры, поворачивайте связанные компасы, поднимайте друга лебёдкой и ловите луч нитью над водой. Следите за зубьями ловушек.","Карта района открывается кнопкой «?», клавишей H или L1 / LB. На ней отмечены оба героя и механизмы, которые они нашли."];
const APP_SHELL = [
  './charts.js',
  './districts.js',
  './harbourmap.js',
  './harbourworks.js',
  './kite.js',
  './port.js',
  './quayside.js',
  './fair.js',
  './fairground.js',
  './shortcuts.js',
  './brine.js',
  './brineview.js',
  './regalia.js',
  './surf.js',
  './assets/breakwater.svg',
  './stamps.js',
  './guidance.js',
  './postmarks.js',
  './lanterns.js',
  './postflight.js',
  './streamers.js',
  './mechanics.js',
  './motion.js',
  './docklife.js',
  './ripples.js',
  './chimes.js',
  './chimeworks.js',
  './locks.js',
  './sluices.js',
  './soundstage.js',
  './foley.js',
  './assets/foley.wav',
  './tideview.js',
  './letter.js',
  './lifeboat.js',
  './flock.js',
  './beacon.js',
  './dive.js',
  './flight.js',
  './atolls.js',
  './freedom.js',
  './passage.js',
  './voyages.js',
  './assets/horizon.webp',
  './assets/distance.webp',
  './cast.js',
  './direction.js',
  './duet.js',
  './assets/ice.mp3',
  './assets/bazaar.mp3',
  './assets/molt.mp3',
  './assets/lamps.mp3',
  './crossing.js',
  './game.js',
  './glaze.js',
  './harbour.js',
  './input.js',
  './levels.js',
  './sound.js',
  './story.js',
  './three.js',
  './world.js',
  './assets/commissioner-cyrillic.woff2',
  './assets/commissioner-latin.woff2',
  './assets/dawn.mp3',
  './assets/lora-cyrillic.woff2',
  './assets/lora-latin.woff2',
  './title.css',
  './quay.js',
  './evening.js',
  './assets/headland.svg',
  './assets/marquee.svg',
  './assets/ribbon.svg',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './assets/quay.mp3',
  './assets/sea.mp3',
  './assets/storm.mp3',
  './assets/under.mp3',
  './assets/voices/01b0.mp3',
  './assets/voices/01s0.mp3',
  './assets/voices/01s1.mp3',
  './assets/voices/01s2.mp3',
  './assets/voices/01s3.mp3',
  './assets/voices/02b0.mp3',
  './assets/voices/02s0.mp3',
  './assets/voices/02s1.mp3',
  './assets/voices/03b0.mp3',
  './assets/voices/03s0.mp3',
  './assets/voices/03s1.mp3',
  './assets/voices/03s2.mp3',
  './assets/voices/04b0.mp3',
  './assets/voices/04s0.mp3',
  './assets/voices/04s1.mp3',
  './assets/voices/04s2.mp3',
  './assets/voices/04s3.mp3',
  './assets/voices/05b0.mp3',
  './assets/voices/05s0.mp3',
  './assets/voices/05s1.mp3',
  './assets/voices/05s2.mp3',
  './assets/voices/06b0.mp3',
  './assets/voices/06s0.mp3',
  './assets/voices/06s1.mp3',
  './assets/voices/07b0.mp3',
  './assets/voices/07s0.mp3',
  './assets/voices/07s1.mp3',
  './assets/voices/07s2.mp3',
  './assets/voices/08b0.mp3',
  './assets/voices/08s0.mp3',
  './assets/voices/08s1.mp3',
  './assets/voices/08s2.mp3',
  './assets/voices/09s0.mp3',
  './assets/voices/09s1.mp3',
  './assets/voices/09s2.mp3',
  './assets/voices/09s3.mp3',
  './assets/voices/10b0.mp3',
  './assets/voices/10s0.mp3',
  './assets/voices/10s1.mp3',
  './assets/voices/11b0.mp3',
  './assets/voices/11s0.mp3',
  './assets/voices/11s1.mp3',
  './assets/voices/11s2.mp3',
  './assets/voices/12b0.mp3',
  './assets/voices/12s0.mp3',
  './assets/voices/12s1.mp3',
  './assets/voices/12s2.mp3',
  './assets/voices/13b0.mp3',
  './assets/voices/13s0.mp3',
  './assets/voices/13s1.mp3',
  './assets/voices/13s2.mp3',
  './assets/voices/14b0.mp3',
  './assets/voices/14s0.mp3',
  './assets/voices/14s1.mp3',
  './assets/voices/15b0.mp3',
  './assets/voices/15s0.mp3',
  './assets/voices/15s1.mp3',
  './assets/voices/15s2.mp3',
  './assets/voices/16s0.mp3',
  './assets/voices/16s1.mp3',
  './assets/voices/16s2.mp3',
  './assets/voices/17b0.mp3',
  './assets/voices/17s0.mp3',
  './assets/voices/17s1.mp3',
  './assets/voices/18b0.mp3',
  './assets/voices/18s0.mp3',
  './assets/voices/18s1.mp3',
  './assets/voices/18s2.mp3',
  './assets/voices/19s0.mp3',
  './assets/voices/19s1.mp3',
  './assets/voices/19s2.mp3',
  './assets/voices/20b0.mp3',
  './assets/voices/20s0.mp3',
  './assets/voices/20s1.mp3',
  './assets/voices/20s2.mp3',
  './assets/voices/20s3.mp3',
  './assets/voices/21s0.mp3',
  './assets/voices/21s1.mp3',
  './assets/voices/21s2.mp3',
  './assets/voices/22s0.mp3',
  './assets/voices/22s1.mp3',
  './assets/voices/22s2.mp3',
  './assets/voices/23b0.mp3',
  './assets/voices/23s0.mp3',
  './assets/voices/23s1.mp3',
  './assets/voices/23s2.mp3',
  './assets/voices/24b0.mp3',
  './assets/voices/24s0.mp3',
  './assets/voices/24s1.mp3',
  './assets/voices/24s2.mp3',
  './assets/voices/25b0.mp3',
  './assets/voices/25s0.mp3',
  './assets/voices/25s1.mp3',
  './assets/voices/25s2.mp3',
  './assets/voices/26b0.mp3',
  './assets/voices/26s0.mp3',
  './assets/voices/26s1.mp3',
  './assets/voices/26s2.mp3',
  './assets/voices/27s0.mp3',
  './assets/voices/27s1.mp3',
  './assets/voices/27s2.mp3',
  './assets/voices/28b0.mp3',
  './assets/voices/28s0.mp3',
  './assets/voices/28s1.mp3',
  './assets/voices/28s2.mp3',
  './assets/voices/29s0.mp3',
  './assets/voices/29s1.mp3',
  './assets/voices/29s2.mp3',
  './assets/voices/30s0.mp3',
  './assets/voices/30s1.mp3',
  './assets/voices/30s2.mp3',
  './assets/voices/31s0.mp3',
  './assets/voices/31s1.mp3',
  './assets/voices/31s2.mp3',
  './assets/voices/32b0.mp3',
  './assets/voices/32s0.mp3',
  './assets/voices/32s1.mp3',
  './assets/voices/32s2.mp3',
  './assets/voices/33s0.mp3',
  './assets/voices/33s1.mp3',
  './assets/voices/33s2.mp3',
  './assets/voices/34b0.mp3',
  './assets/voices/34s0.mp3',
  './assets/voices/34s1.mp3',
  './assets/voices/34s2.mp3',
  './assets/voices/35b0.mp3',
  './assets/voices/35s0.mp3',
  './assets/voices/35s1.mp3',
  './assets/voices/35s2.mp3',
  './assets/voices/36b0.mp3',
  './assets/voices/36s0.mp3',
  './assets/voices/36s1.mp3',
  './assets/voices/36s2.mp3',
  './assets/voices/37b0.mp3',
  './assets/voices/37s0.mp3',
  './assets/voices/37s1.mp3',
  './assets/voices/37s2.mp3',
  './assets/voices/38s0.mp3',
  './assets/voices/38s1.mp3',
  './assets/voices/38s2.mp3',
  './assets/voices/38s3.mp3',
  './assets/voices/39b0.mp3',
  './assets/voices/39s0.mp3',
  './assets/voices/39s1.mp3',
  './assets/voices/39s2.mp3',
  './assets/voices/40s0.mp3',
  './assets/voices/40s1.mp3',
  './assets/voices/40s2.mp3',
  './assets/voices/41b0.mp3',
  './assets/voices/41s0.mp3',
  './assets/voices/41s1.mp3',
  './assets/voices/42b0.mp3',
  './assets/voices/42s0.mp3',
  './assets/voices/42s1.mp3',
  './assets/voices/42s2.mp3',
  './assets/voices/43s0.mp3',
  './assets/voices/43s1.mp3',
  './assets/voices/43s2.mp3',
  './assets/voices/44b0.mp3',
  './assets/voices/44s0.mp3',
  './assets/voices/44s1.mp3',
  './assets/voices/44s2.mp3',
  './assets/voices/45s0.mp3',
  './assets/voices/45s1.mp3',
  './assets/voices/45s2.mp3',
  './assets/voices/46b0.mp3',
  './assets/voices/46s0.mp3',
  './assets/voices/46s1.mp3',
  './assets/voices/46s2.mp3',
  './assets/voices/47b0.mp3',
  './assets/voices/47s0.mp3',
  './assets/voices/47s1.mp3',
  './assets/voices/47s2.mp3',
  './assets/voices/48s0.mp3',
  './assets/voices/48s1.mp3',
  './assets/voices/48s2.mp3',
  './assets/voices/48s3.mp3',
  './assets/voices/49s0.mp3',
  './assets/voices/49s1.mp3',
  './assets/voices/49s2.mp3',
  './assets/voices/50s0.mp3',
  './assets/voices/50s1.mp3',
  './assets/voices/50s2.mp3',
  './assets/voices/50s3.mp3',
  './assets/voices/51b0.mp3',
  './assets/voices/51s0.mp3',
  './assets/voices/51s1.mp3',
  './assets/voices/51s2.mp3',
  './assets/voices/52s0.mp3',
  './assets/voices/52s1.mp3',
  './assets/voices/52s2.mp3',
  './assets/voices/53b0.mp3',
  './assets/voices/53s0.mp3',
  './assets/voices/53s1.mp3',
  './assets/voices/53s2.mp3',
  './assets/voices/54s0.mp3',
  './assets/voices/54s1.mp3',
  './assets/voices/54s2.mp3',
  './assets/voices/55b0.mp3',
  './assets/voices/55s0.mp3',
  './assets/voices/55s1.mp3',
  './assets/voices/55s2.mp3',
  './assets/voices/56s0.mp3',
  './assets/voices/56s1.mp3',
  './assets/voices/56s2.mp3',
  './assets/voices/57b0.mp3',
  './assets/voices/57s0.mp3',
  './assets/voices/57s1.mp3',
  './assets/voices/57s2.mp3',
  './assets/voices/58b0.mp3',
  './assets/voices/58s0.mp3',
  './assets/voices/58s1.mp3',
  './assets/voices/58s2.mp3',
  './assets/voices/59s0.mp3',
  './assets/voices/59s1.mp3',
  './assets/voices/59s2.mp3',
  './assets/voices/60b0.mp3',
  './assets/voices/60s0.mp3',
  './assets/voices/60s1.mp3',
  './assets/voices/60s2.mp3',
  './assets/voices/61b0.mp3',
  './assets/voices/61s0.mp3',
  './assets/voices/61s1.mp3',
  './assets/voices/61s2.mp3',
  './assets/voices/62s0.mp3',
  './assets/voices/62s1.mp3',
  './assets/voices/62s2.mp3',
  './assets/voices/63b0.mp3',
  './assets/voices/63s0.mp3',
  './assets/voices/63s1.mp3',
  './assets/voices/63s2.mp3',
  './assets/voices/64s0.mp3',
  './assets/voices/64s1.mp3',
  './assets/voices/64s2.mp3',
  './assets/voices/64s3.mp3',
  './assets/voices/65b0.mp3',
  './assets/voices/65s0.mp3',
  './assets/voices/65s1.mp3',
  './assets/voices/65s2.mp3',
  './assets/voices/66s0.mp3',
  './assets/voices/66s1.mp3',
  './assets/voices/66s2.mp3',
  './assets/voices/67b0.mp3',
  './assets/voices/67s0.mp3',
  './assets/voices/67s1.mp3',
  './assets/voices/67s2.mp3',
  './assets/voices/68s0.mp3',
  './assets/voices/68s1.mp3',
  './assets/voices/68s2.mp3',
  './assets/voices/68s3.mp3',
  './assets/voices/69b0.mp3',
  './assets/voices/69s0.mp3',
  './assets/voices/69s1.mp3',
  './assets/voices/69s2.mp3',
  './assets/voices/69s3.mp3',
  './assets/voices/70s0.mp3',
  './assets/voices/70s1.mp3',
  './assets/voices/70s2.mp3',
  './assets/voices/71b0.mp3',
  './assets/voices/71s0.mp3',
  './assets/voices/71s1.mp3',
  './assets/voices/71s2.mp3',
  './assets/voices/72b0.mp3',
  './assets/voices/72s0.mp3',
  './assets/voices/72s1.mp3',
  './assets/voices/72s2.mp3',
  './assets/voices/73b0.mp3',
  './assets/voices/73s0.mp3',
  './assets/voices/73s1.mp3',
  './assets/voices/73s2.mp3',
  './assets/voices/74b0.mp3',
  './assets/voices/74s0.mp3',
  './assets/voices/74s1.mp3',
  './assets/voices/75s0.mp3',
  './assets/voices/75s1.mp3',
  './assets/voices/75s2.mp3',
  './assets/voices/76b0.mp3',
  './assets/voices/76s0.mp3',
  './assets/voices/76s1.mp3',
  './assets/voices/76s2.mp3',
  './assets/voices/77s0.mp3',
  './assets/voices/77s1.mp3',
  './assets/voices/77s2.mp3',
  './assets/voices/78s0.mp3',
  './assets/voices/78s1.mp3',
  './assets/voices/78s2.mp3',
  './assets/voices/79b0.mp3',
  './assets/voices/79s0.mp3',
  './assets/voices/79s1.mp3',
  './assets/voices/79s2.mp3',
  './assets/voices/80b0.mp3',
  './assets/voices/80s0.mp3',
  './assets/voices/80s1.mp3',
  './assets/voices/80s2.mp3',
  './assets/voices/81s0.mp3',
  './assets/voices/81s1.mp3',
  './assets/voices/81s2.mp3',
  './assets/voices/82s0.mp3',
  './assets/voices/82s1.mp3',
  './assets/voices/82s2.mp3',
  './assets/voices/83b0.mp3',
  './assets/voices/83s0.mp3',
  './assets/voices/83s1.mp3',
  './assets/voices/83s2.mp3',
  './assets/voices/84b0.mp3',
  './assets/voices/84s0.mp3',
  './assets/voices/84s1.mp3',
  './assets/voices/84s2.mp3',
  './assets/voices/85s0.mp3',
  './assets/voices/85s1.mp3',
  './assets/voices/85s2.mp3',
  './assets/voices/86b0.mp3',
  './assets/voices/86s0.mp3',
  './assets/voices/86s1.mp3',
  './assets/voices/86s2.mp3',
  './assets/voices/87s0.mp3',
  './assets/voices/87s1.mp3',
  './assets/voices/87s2.mp3',
  './assets/voices/88b0.mp3',
  './assets/voices/88s0.mp3',
  './assets/voices/88s1.mp3',
  './assets/voices/88s2.mp3',
  './assets/voices/88s3.mp3',
  './assets/voices/89b0.mp3',
  './assets/voices/89s0.mp3',
  './assets/voices/89s1.mp3',
  './assets/voices/90s0.mp3',
  './assets/voices/90s1.mp3',
  './assets/voices/90s2.mp3',
  './assets/voices/91b0.mp3',
  './assets/voices/91s0.mp3',
  './assets/voices/91s1.mp3',
  './assets/voices/91s2.mp3',
  './assets/voices/92s0.mp3',
  './assets/voices/92s1.mp3',
  './assets/voices/92s2.mp3',
  './assets/voices/93b0.mp3',
  './assets/voices/93s0.mp3',
  './assets/voices/93s1.mp3',
  './assets/voices/93s2.mp3',
  './assets/voices/94b0.mp3',
  './assets/voices/94s0.mp3',
  './assets/voices/94s1.mp3',
  './assets/voices/94s2.mp3',
  './assets/voices/95b0.mp3',
  './assets/voices/95s0.mp3',
  './assets/voices/95s1.mp3',
  './assets/voices/95s2.mp3',
  './assets/voices/96b0.mp3',
  './assets/voices/96s0.mp3',
  './assets/voices/96s1.mp3',
  './assets/voices/96s2.mp3',
  './assets/voices/96s3.mp3',
  './assets/voices/97s0.mp3',
  './assets/voices/97s1.mp3',
  './assets/voices/97s10.mp3',
  './assets/voices/97s11.mp3',
  './assets/voices/97s12.mp3',
  './assets/voices/97s13.mp3',
  './assets/voices/97s14.mp3',
  './assets/voices/97s15.mp3',
  './assets/voices/97s16.mp3',
  './assets/voices/97s17.mp3',
  './assets/voices/97s18.mp3',
  './assets/voices/97s19.mp3',
  './assets/voices/97s2.mp3',
  './assets/voices/97s3.mp3',
  './assets/voices/97s4.mp3',
  './assets/voices/97s5.mp3',
  './assets/voices/97s6.mp3',
  './assets/voices/97s7.mp3',
  './assets/voices/97s8.mp3',
  './assets/voices/97s9.mp3',
  './',
  './index.html',
  './app.config.json',
  './styles.css',
  './app.js',
  './manifest.webmanifest',
  './icons/icon.svg',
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
  const queue = [...new Set(SHELL_KEYS.values())];
  await Promise.all(Array.from({length:8}, async () => {
    while(queue.length){
      const canonicalUrl=queue.shift();
      const response = await fetchFresh(canonicalUrl);
      await cache.put(canonicalUrl, response);
    }
  }));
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

  if (!requestUrl.pathname.endsWith('.mp3')) {
    event.respondWith(networkFirstFresh(event.request, canonicalUrl, SCOPE_URL.href));
    return;
  }
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const audio = await cache.match(canonicalUrl);
    if (!audio) return fetch(event.request);
    const range = /^bytes=(\d+)-(\d*)$/.exec(event.request.headers.get('range') || '');
    if (!range) return audio;
    const buffer = await audio.arrayBuffer();
    const from = Number(range[1]), size = buffer.byteLength;
    const to = range[2] ? Math.min(size-1,Number(range[2])) : size-1;
    if(from>to) return new Response(null,{status:416, headers:{'Content-Range':'bytes */'+size}});
    return new Response(buffer.slice(from,to+1),{status:206,headers:{
      'Content-Type':'audio/mpeg','Accept-Ranges':'bytes','Content-Length':String(to-from+1),
      'Content-Range':'bytes '+from+'-'+to+'/'+size
    }});
  })());
});
