import { createWorkshopMode } from '../../shared/workshop-mode.js';
import { installMobileRuntime } from '../../shared/mobile-runtime.js';
installMobileRuntime();
const chapter=new URLSearchParams(location.search).has('chapter');
if(chapter){
 document.title='NOT DEAD YET — Квартира №17';
 const progress=document.querySelector('.top-progress span:last-child');
 if(progress)progress.textContent='ВОСПОМИНАНИЯ';
 const inventory=document.getElementById('pack');
 if(inventory)inventory.firstChild.textContent='Вещи ';
 const title=document.querySelector('#menu .eyebrow');
 if(title)title.textContent='ГЛАВА I / КВАРТИРА №17';
 const intro=document.querySelector('#menu .intro');
 if(intro)intro.textContent='Найди четыре знакомые вещи и открой входную дверь.';
 const play=document.getElementById('start');
 if(play)play.firstChild.textContent='Начать сюжетную главу ';
 const old=document.querySelector('.chapter-link');
 if(old){old.textContent='Вернуться к бесконечному режиму';old.href='./'}
}
const archive=chapter||new URLSearchParams(location.search).has('classic');
import(archive?(chapter?'./app.mjs':'./rogue-app.mjs'):'./wake.mjs').catch(error => {
  console.error('NOT DEAD YET failed to initialize', error);
  const fatal = document.getElementById('fatal');
  if (fatal) fatal.hidden = false;
  document.body.classList.remove('loading');
});

createWorkshopMode({appName:"NOT DEAD YET",version:"3.1.0",cachePrefix: 'not-dead-yet-',storageNamespace: 'pocket-works:not-dead-yet',onReset(){location.reload();}});
