import {drawBridge} from './bridge-art.js';
import {mapPresets} from './map-library.js';
const $=id=>document.getElementById(id);
export function mountHomeV6(){
 if($('home-v6-native'))return;
 const link=document.createElement('link');link.rel='stylesheet';link.href='./home-v6.css';
 link.addEventListener('load',()=>mount(),{once:true});document.head.append(link);
}
function mount(){
 const setup=$('setup'),preparation=$('setup-preparation'),template=$('home-v6-template'),root=document.createElement('section');
 root.className='home-v6';root.id='home-v6-native';root.append(template.content.cloneNode(true));
 template.after(root);setup.classList.add('home-v6-active');
// Terrain snapshots share the native map preset keys; no separate seed list.
const fields=mapPresets;
const canvas=root.querySelector('canvas'),ctx=canvas.getContext('2d');
const frames=[];
function frameAt(i){
 const field=fields[i];
 return frames[i]??=Object.assign(new Image(),{
  onload:mark,
  onerror:()=>{if(i===fieldIndex)canvas.setAttribute('aria-label','Предпросмотр недоступен: '+field.name);},
  src:new URL('./assets/home-v6/'+field.key+'.webp',import.meta.url).href
 });
}
let fieldIndex=0;
let k=1,x=622,y=245,w=0,h=0,scale=1,dpr=1,wait=false;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function mark(){if(!wait){wait=true;requestAnimationFrame(draw)}}
function draw(){
 wait=false; const base=frameAt(fieldIndex);
 if(!w)return;
 if(!base.complete||!base.naturalWidth){
  if(canvas.dataset.field!==fields[fieldIndex].key){ctx.resetTransform();ctx.clearRect(0,0,canvas.width,canvas.height);delete canvas.dataset.field;}
  return;
 }
 scale=Math.max(w/1200,h/900)*(fieldIndex===0?1.27:1.05)*k;
 const a=w/(2*scale),b=h/(2*scale);
 x=clamp(x,a,1200-a);y=clamp(y,b,900-b);
 canvas.dataset.camera=[x.toFixed(2),y.toFixed(2),k.toFixed(3)].join('/');
 ctx.setTransform(dpr*scale,0,0,dpr*scale,dpr*(w/2-x*scale),dpr*(h/2-y*scale));
 ctx.drawImage(base,0,0,1200,900);
 canvas.dataset.field=fields[fieldIndex].key;
 if(fieldIndex!==0)return;
 const clip={sx:x-a,sy:y-b,ex:x+a,ey:y+b};
 for(const [a,b] of [[567,607],[638,682]]){
   const g=ctx.createLinearGradient(a,220,b,220);
   g.addColorStop(0,a<600?'#a17b4900':'#a17b4994');
   g.addColorStop(1,a<600?'#a17b4994':'#a17b4900');
   ctx.save();ctx.strokeStyle=g;ctx.lineWidth=3.25;ctx.lineCap='round';ctx.beginPath();
   ctx.moveTo(a,220.05);ctx.lineTo(b,220.05);ctx.stroke();ctx.restore();
 }
 drawBridge(ctx,{kind:'bridge',x:622.4,y:220.05},Math.max(2.5,scale),clip);

}
function zoom(next,px=w/2,py=h/2){
 const old=k;k=clamp(next,.79,6);if(old===k)return;const delta=(1-old/k)/scale;
 x+=(px-w/2)*delta;y+=(py-h/2)*delta;mark();
}
const p=new Map;
function xy(e){const b=canvas.getBoundingClientRect();return [e.clientX-b.x,e.clientY-b.y]}
canvas.addEventListener('pointerdown',e=>{if(e.button!==0)return;canvas.setPointerCapture(e.pointerId);p.set(e.pointerId,xy(e))});
canvas.addEventListener('pointermove',e=>{
 const old=p.get(e.pointerId);if(!old)return;const now=xy(e),other=[...p].find(([key])=>key!==e.pointerId)?.[1];p.set(e.pointerId,now);
 if(other){const a=Math.hypot(old[0]-other[0],old[1]-other[1]),b=Math.hypot(now[0]-other[0],now[1]-other[1]);if(a>6)zoom(k*b/a,(now[0]+other[0])/2,(now[1]+other[1])/2)}
 else {x-=(now[0]-old[0])/scale;y-=(now[1]-old[1])/scale;mark()}
});
for(const evt of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(evt,e=>p.delete(e.pointerId));
canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(k*Math.exp(-e.deltaY*.0014),...xy(e))},{passive:false});
function reset(){const f=fields[fieldIndex];k=1;x=f.key==='alder'?622:600;y=f.key==='alder'?245:450;mark()}
let selectedByArrows=false,fieldKnown=true;
function showField(index){fieldKnown=true;canvas.style.visibility='';fieldIndex=index;const f=fields[fieldIndex];$('menu-v6-field').textContent=f.name;canvas.setAttribute('aria-label','Карта: '+f.name);reset()}
function selectField(delta){selectedByArrows=true;showField((fieldIndex+delta+fields.length)%fields.length)}
$('menu-v6-prev').onclick=()=>selectField(-1);
$('menu-v6-next').onclick=()=>selectField(1);
canvas.addEventListener('keydown',e=>{const m={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(m){x+=m[0]*36/scale;y+=m[1]*36/scale;mark()}else if(e.key==='+'||e.key==='=')zoom(k*1.32);else if(e.key==='-')zoom(k/1.32);else if(e.key==='Home')reset();else return;e.preventDefault()});
new ResizeObserver(()=>{w=canvas.clientWidth;h=canvas.clientHeight;dpr=Math.min(2,window.devicePixelRatio||1);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);mark()}).observe(canvas);

const preset=$('map-preset'),status=root.querySelector('.home-v6-status'),find=key=>root.querySelector('[data-page="'+key+'"]');
const openNative=id=>$(id).click();
function syncNativeField(){
 if(selectedByArrows||!preset.options.length)return;
 const index=fields.findIndex(f=>f.key===preset.value);
 if(index===-1){fieldKnown=false;canvas.style.visibility='hidden';$('menu-v6-field').textContent=preset.selectedOptions[0]?.textContent||'Своё поле';}
 else if(!fieldKnown||index!==fieldIndex)showField(index);
}
preset.addEventListener('input',syncNativeField);
syncNativeField();
function applyNavigationField(){
 if(!selectedByArrows)return true;
 const key=fields[fieldIndex].key,option=[...preset.options].find(o=>o.value===key);
 if(!option||option.disabled){status.textContent='Это поле недоступно с текущими условиями. Выберите другое поле или измените условия.';return false;}
 selectedByArrows=false; // A carousel selection is a one-time instruction, not a preference over native prep.
 preset.value=key;preset.dispatchEvent(new Event('change',{bubbles:true}));status.textContent='';
 return true;
}
find('Быстрая битва').onclick=()=>{if(applyNavigationField())openNative('start');};
find('Настроить битву').onclick=()=>{
 applyNavigationField();selectedByArrows=false;syncNativeField();preparation.open=true;
 const heading=preparation.querySelector('h1');heading.tabIndex=-1;heading.focus({preventScroll:true});
};
for(const [key,id] of [['Исторические сражения','chronicles'],['Редактор','laboratory'],['Обучение','first-command'],['Настройки','menu'],['Продолжить','resume'],['Классическое сохранение','resume-classic'],['Штурм переправы','ford-assault'],['Штурм хребта','ridge-assault']])
 find(key).onclick=()=>openNative(id);
const syncResume=()=>{find('Продолжить').hidden=$('resume').hidden;find('Продолжить').querySelector('.home-v6-resume-label').textContent=$('resume-label').textContent;find('Классическое сохранение').hidden=$('resume-classic').hidden;find('Быстрая битва').disabled=$('start').disabled};
const resumeObserver=new MutationObserver(syncResume);resumeObserver.observe($('resume'),{attributes:true,attributeFilter:['hidden','data-engine']});resumeObserver.observe($('resume-classic'),{attributes:true,attributeFilter:['hidden']});
new MutationObserver(syncResume).observe($('start'),{attributes:true,attributeFilter:['disabled']});syncResume();
find('Диагностика').onclick=()=>document.querySelector('#shell > header [data-workshop-trigger]').click();
preparation.querySelector('.setup-return').addEventListener('click',()=>queueMicrotask(()=>find('Настроить битву').focus({preventScroll:true})));
const validation=$('army-validation');
new MutationObserver(()=>{status.textContent=validation.hasAttribute('data-setup-ready')?'':validation.textContent;}).observe(validation,{childList:true,characterData:true,subtree:true,attributes:true,attributeFilter:['data-setup-ready']});
preparation.addEventListener('toggle',()=>{if(!preparation.open&&!setup.hidden&&document.activeElement===preparation.querySelector('summary'))find('Настроить битву').focus({preventScroll:true});});
}
