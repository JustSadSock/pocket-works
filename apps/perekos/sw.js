const APP_VERSION="0.33.0";const VERSION=APP_VERSION;
const RELEASE_DATE="2026-12-31";
const RELEASE_NOTES=["Напор, Перехват и Гряда меняют ход дуэли. Продави поток соперника, верни залп или пробей брешь в стене.","Удары оставляют следы на арене. Прорыв защиты виден по реакции мага и слышен даже сквозь шум потока.","Обновлены меню и управление на двух экранах iPhone Duo. В разделе «Как играть» появились пять тренировок."];
const PREFIX='perekos-';const CACHE='perekos-v0.33.0';
const FILES=[
 "./tide-play.mjs",
 "./tide-art.mjs",
 "./tide-materials.mjs",
 "./tide-traces.mjs",
 "./tide-sound.mjs",
 "./soundfield.mjs",
 "./atlas.mjs",
 "./living-art.mjs",
 "./scenes.mjs",
 "./fork.mjs",
 "./confluence.mjs",
 "./assets/maple-court.png",
 "../../shared/capabilities/motion.js",
 "../../shared/capabilities/storage.js",
 "../../shared/capabilities/transfer.js",
 "../../shared/capabilities/audio.js",
 "../../shared/capabilities/device.js",
 "../../shared/capabilities/diagnostics.js",
 "../../shared/workshop-mode.js",
 "../../shared/workshop-mode.css",
 "../../shared/pwa-utils.js",
 "./workshop.js",
 "./",
 "./index.html",
 "./app.config.json",
 "./app.js",
 "./avatar-profile.mjs",
 "./mage-pixel.mjs",
 "./mage-costume.mjs",
 "./forge-spells.mjs",
 "./assets/spell-frames.png",
 "./assets/mages.png",
 "./mage-facing.mjs",
 "./net-client.mjs",
 "../../shared/capabilities/net.js",
 "./styles.css",
 "./manifest.webmanifest",
 "./icons/icon.svg",
 "../../shared/mobile-runtime.css",
 "../../shared/mobile-runtime.js",
 "../../shared/update-manager.js",
 "../../shared/update-manager.css",
 "../../shared/capabilities/identity.js",
 "../../shared/capabilities/maskot.js",
 "../../shared/capabilities/zamazka-achievements.js",
 "../../shared/capabilities/cantica-achievements.js",
 "../../shared/capabilities/blockies-achievements.js",
 "./valley.mjs",
 "./tide-ui.mjs"
];
const ROOT=new URL('./',self.registration.scope);const KEYS=new Map(FILES.map(p=>{const u=new URL(p,ROOT);return[u.pathname,u.href]}));
async function live(request){const url=new URL(request instanceof Request?request.url:request,ROOT);url.searchParams.set('__pw_build',VERSION);const r=await fetch(url,{cache:'no-store',credentials:'same-origin'});if(!r.ok)throw Error('HTTP '+r.status);return r}
self.addEventListener('install',event=>event.waitUntil((async()=>{const cache=await caches.open(CACHE);await Promise.all([...new Set(KEYS.values())].map(async url=>cache.put(url,await live(url))))})()));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('message',event=>{if(event.data?.type==='GET_UPDATE_INFO')event.ports?.[0]?.postMessage({version:VERSION,appVersion:VERSION,releaseDate:RELEASE_DATE,releaseNotes:RELEASE_NOTES,cacheProtocol:1,cacheName:CACHE});if(event.data?.type==='SKIP_WAITING')self.skipWaiting()});
self.addEventListener('fetch',event=>{if(event.request.method!=='GET')return;const url=new URL(event.request.url);if(url.origin!==location.origin)return;const key=event.request.mode==='navigate'?ROOT.href:KEYS.get(url.pathname);if(!key)return;event.respondWith((async()=>{try{const response=await live(event.request);const cache=await caches.open(CACHE);await cache.put(key,response.clone());return response}catch{return(await caches.match(key))||(await caches.match(ROOT.href))||Response.error()}})())});
