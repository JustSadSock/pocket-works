import {createCustom,PRESETS} from './custom-battle.js';
import {E} from './engine.js';
import {mapPresets} from './map-library.js';
import {ALDER_SEED} from './approved-alder.js';
import {paintAtlasLandscape} from './landscape-atlas-painter.js';

const $=id=>document.getElementById(id), prep=$('setup-preparation'), map=$('prep-map');
const text=(id)=>$(id).selectedOptions[0]?.textContent??'';
const validation=$('setup-preparation-validation');
const sideButtons=[...document.querySelectorAll('[data-prep-side]')];
let timer=0,generation=0,lastKey='',lastFrame=null;
const alder=new Image();
alder.src='./assets/alder-procedural/alder-balanced-overview.webp';
const info=(error)=>{const o=$('prep-map-unavailable');o.textContent=error;o.hidden=!error;};
function syncArmy(){
 const selected=$('army-side').value;
 const infos=$('army-summary').textContent.split(' · ');
 for(const b of sideButtons){
   const i=b.dataset.prepSide,s=(infos[i]||'').replace(/^(Свои|Противник): /,'');
   b.setAttribute('aria-pressed',String(i===selected));b.querySelector('small').textContent=s;
 }
}
for(const b of sideButtons)b.onclick=()=>{
 $('army-side').value=b.dataset.prepSide;
 $('army-side').dispatchEvent(new Event('change',{bubbles:true}));
 syncArmy();
};
new MutationObserver(syncArmy).observe($('army-summary'),{childList:true,characterData:true,subtree:true});
prep.querySelector('.setup-return').addEventListener('click',e=>{
 e.preventDefault();prep.open=false;prep.querySelector('summary').focus({preventScroll:true});
});
prep.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||e.defaultPrevented||e.target.closest('.prep-window[open]')||document.getElementById('prep-landscape').matches(':popover-open')||document.querySelector('.fa-trigger[aria-expanded=true]'))return;
 if(e.target.closest('details:not(#setup-preparation)[open]')){
  const d=e.target.closest('details:not(#setup-preparation)[open]');d.open=false;d.querySelector('summary').focus();return;
 }
 prep.open=false;prep.querySelector('summary').focus({preventScroll:true});
});
const inputs=['seed','landscape','front','campaign','objective','duration','visibility','map-preset'];
for(const id of inputs)for(const name of ['input','change'])$(id).addEventListener(name,schedule);
prep.addEventListener('toggle',()=>{
 if(!prep.open){++generation;clearTimeout(timer);return;}
 $('setup').scrollTop=0;prep.querySelector('.prep-scroll').scrollTop=0;syncArmy();schedule();
});
const summary=$('setup-map-name');
new MutationObserver(schedule).observe(summary,{childList:true,subtree:true,characterData:true});
function schedule(){
 if(!prep.open)return;
 clearTimeout(timer);const stamp=++generation;
 const q={seed:$('seed').value.trim()||'Greyford',landscape:$('landscape').value,front:$('front').value,campaign:$('campaign').checked};
 const preset=!q.campaign&&q.front==='field'?mapPresets.find(m=>m.seed===q.seed&&m.kind===q.landscape):null;
 const label=preset?.name??text('landscape');
 $('setup-field-heading').textContent=label;
 const width={close:1000,field:1200,wide:1400}[q.front]??1400;
 $('prep-map-metrics').textContent=width+' × 900 м';
 map.setAttribute('aria-label',label+' · '+width+' × 900 м');
 const invalid=$('objective').value==='crossing'&&!['plain','valley','ridge','marsh'].includes(q.landscape);
 const rules=$('prep-rules');
 rules.textContent=invalid?'Для цели «Удержать переправу» выбери поле с рекой.':'';
 rules.hidden=!invalid;
 if(!invalid&&!$('start-prepared').disabled&&validation.textContent==='Для переправы необходима река')
 validation.textContent='Обе армии готовы.';
 const key=JSON.stringify(q);
 if(key===lastKey&&lastFrame){info('');return;}
 info('Подготавливается предпросмотр…');
 timer=setTimeout(async()=>{
  try{
   // Geometry comes from the actual launch constructor without mutating saves or the chosen army.
   // An admissible stock army and objective are used only so invalid live setup can still preview its terrain.
   const testArmies=[0,1].map(()=>({roster:[...PRESETS.compact],size:1,quality:'regular',overrides:[]}));
   const actual=createCustom({...q,armies:testArmies,style:'adaptive',objective:'battle',seconds:1800});
   const F=E.forState(actual);
   let image;
   if(!q.campaign&&q.front==='field'&&q.seed===ALDER_SEED&&q.landscape==='valley'){
    await alder.decode();image=alder;
   }else{
    if(stamp!==generation)return;
    image=paintAtlasLandscape(actual,{width:F.W,height:F.H,sample:F.sample,riverX:F.riverX,ratio:.85});
   }
   if(stamp!==generation)return;
   map.width=image.naturalWidth??image.width;map.height=image.naturalHeight??image.height;
   map.getContext('2d').drawImage(image,0,0);map.dataset.previewKey=key;map.dataset.field=preset?.key??'custom';info('');lastKey=key;lastFrame=image;
  }catch(e){if(stamp===generation)info('Предпросмотр недоступен: '+e.message);}
 },125);
}

const fieldFly=$('prep-landscape'),fieldButton=$('prep-landscape-toggle'),landscape=$('landscape');
const fieldOptions=fieldFly.querySelector('.prep-field-fly-options');
const syncField=()=>{for(const b of fieldOptions.children)b.setAttribute('aria-pressed',String(b.dataset.terrain===landscape.value));};
for(const opt of landscape.options){
 const b=document.createElement('button');b.type='button';b.dataset.terrain=opt.value;b.textContent=opt.text;
 b.addEventListener('click',()=>{
  if(landscape.value!==b.dataset.terrain){
   landscape.value=b.dataset.terrain;
   landscape.dispatchEvent(new Event('change',{bubbles:true}));
  }
  fieldFly.hidePopover();fieldButton.focus({preventScroll:true});
 });
 fieldOptions.append(b);
}
function locateField(){
 const r=fieldButton.getBoundingClientRect(),v=window.visualViewport;
 const w=v?.width??innerWidth, y=v?.offsetTop??0,x=v?.offsetLeft??0;
 if(r.bottom<y||r.top>y+(v?.height??innerHeight)){if(fieldFly.matches(':popover-open'))fieldFly.hidePopover();return;}
 const width=Math.min(r.width,w-20);
 fieldFly.style.setProperty('--field-left',Math.max(x+10,Math.min(r.left,x+w-width-10))+'px');
 fieldFly.style.setProperty('--field-bottom',innerHeight-r.top+'px');
 fieldFly.style.setProperty('--field-width',width+'px');
 fieldFly.style.setProperty('--field-room',Math.max(80,r.top-y-10)+'px');
}
fieldFly.addEventListener('beforetoggle',e=>{
 fieldButton.setAttribute('aria-expanded',String(e.newState==='open'));
 if(e.newState==='open'){locateField();syncField();}
});
fieldFly.addEventListener('toggle',e=>{
 if(e.newState==='open')fieldFly.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
});
const closeField=()=>{if(fieldFly.matches(':popover-open'))fieldFly.hidePopover();};
let previousFieldSeed='';
$('map-random').addEventListener('click',()=>{previousFieldSeed=$('seed').value;},true);
$('map-random').addEventListener('click',()=>{if($('seed').value!==previousFieldSeed){closeField();fieldButton.focus({preventScroll:true});}});
landscape.addEventListener('change',syncField);
prep.querySelector('.prep-scroll').addEventListener('scroll',()=>{if(fieldFly.matches(':popover-open'))locateField();},{passive:true});
window.addEventListener('resize',()=>{if(fieldFly.matches(':popover-open'))locateField();},{passive:true});
prep.addEventListener('toggle',()=>{if(!prep.open)closeField();});
$('start-prepared').addEventListener('click',closeField);
const showStatus=()=>validation.dataset.ready=String(validation.textContent.trim()==='Обе армии готовы.');
new MutationObserver(showStatus).observe(validation,{childList:true,subtree:true,characterData:true});
showStatus();

// Short selections keep the atlas leaf treatment. Groups of settings live in
// named, focused panels so they never unfold the preparation page vertically.
const prepDialogs=Array.from(prep.querySelectorAll('dialog.prep-window'));
for(const d of prepDialogs){
 const button=prep.querySelector('[data-prep-dialog="'+d.id+'"]');
 button.addEventListener('click',()=>{closeField();d.showModal();});
 d.querySelector('.prep-window-close').addEventListener('click',()=>d.close());
 d.addEventListener('close',()=>{if(prep.open)button.focus({preventScroll:true});});
 d.addEventListener('click',e=>{if(e.target===d)d.close();});
}
prep.addEventListener('toggle',()=>{if(!prep.open)for(const d of prepDialogs)if(d.open)d.close();});
