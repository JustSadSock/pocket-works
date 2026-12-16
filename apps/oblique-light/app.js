import { installMobileRuntime } from '../../shared/mobile-runtime.js';
import { createWorkshopMode } from '../../shared/workshop-mode.js';
import { plates,trace } from './model.mjs';
installMobileRuntime();
const storageNamespace = 'pocket-works:oblique-light';

createWorkshopMode({appId:'oblique-light',appName:'Косой луч',storageNamespace: 'pocket-works:oblique-light',cachePrefix: 'oblique-light-',getState:()=>window.__AI_TEST_STATE__});
const $=q=>document.querySelector(q);
let data={index:0, layouts:{}};
try{const old=JSON.parse(localStorage.getItem(storageNamespace)); if(Number.isInteger(old?.index)&&plates[old.index])data={index:old.index,layouts:old.layouts&&typeof old.layouts==='object'?old.layouts:{}}}catch{}
let plate,angles;
const xy=(x,y)=>[52+x*56,28+y*56];
function load(index){
 data.index=index;plate=plates[index];
 const saved=data.layouts[index];
 angles=Array.isArray(saved)&&saved.length===plate.nodes.length&&saved.every(x=>x===0||x===1)?[...saved]:[...plate.initial];
 const focus=document.activeElement;
 $('#switches').replaceChildren(...plate.nodes.map(({x,y},i)=>{
  const b=document.createElement('button'); const [cx,cy]=xy(x,y);
  b.id='mirror-'+i;b.type='button';b.dataset.nativePress='';b.style.left=cx/384*100+'%';b.style.top=cy/336*100+'%';
  b.addEventListener('click',()=>{angles[i]^=1;render();});return b;
 }));
 render();if(focus?.closest('#switches'))$('#mirror-0').focus();
}
function render(){
 const out=trace(plate,angles);
 data.layouts[data.index]=[...angles];
 try{localStorage.setItem(storageNamespace,JSON.stringify(data));}catch{}
 const grid=Array.from({length:36},(_,k)=>{const [x,y]=xy(k%6,k/6|0);return '<path d="M'+(x-3)+' '+y+'h6m-3 -3v6"/>';}).join('');
 const beam=out.path.map(([x,y],i)=>{const [a,b]=xy(x,y);return (i?'L':'M')+Math.max(14,Math.min(370,a))+' '+Math.max(5,Math.min(331,b));}).join('');
 const sy=xy(0,plate.source)[1],ty=xy(0,plate.exit)[1];
 const lens=(x,y,on)=>'<g transform="translate('+x+' '+y+')"><circle r="14" fill="#22362d" stroke="#a6b19e"/><circle r="9" fill="'+(on?'#e9ffa5':'#466148')+'" stroke="#d5e2b8"/><circle r="4" fill="none" stroke="#d5e2b8"/></g>';
 const rings=plate.marks.map(([x,y],i)=>{const [a,b]=xy(x,y);return '<g transform="translate('+a+' '+b+')" fill="none" stroke="'+(out.lit.has(i)?'#ecffa1':'#a79270')+'"><path d="M0 -12 12 0 0 12 -12 0Z"/><circle r="5"/></g>';}).join('');
 const mirrors=plate.nodes.map(({x,y},i)=>{const [a,b]=xy(x,y);
 $('#mirror-'+i).setAttribute('aria-label','Зеркало '+(i+1)+', столбец '+(x+1)+', ряд '+(y+1)+': '+(angles[i]?'наклон вправо':'наклон влево')+'. Повернуть');
 return '<g transform="translate('+a+' '+b+')"><circle r="18" fill="none" stroke="#80967b"/><path d="M-19 0h4m30 0h4M0 -19v4m0 30v4" stroke="#a2ad8b"/><g transform="rotate('+(angles[i]?45:-45)+')"><rect x="-15" y="-4" width="30" height="8" rx="2" fill="#526d58" stroke="#bacab2"/><path d="M-12 -2h24" stroke="#eef4d8"/></g></g>';}).join('');
 $('#glass').innerHTML='<defs><pattern id="grain" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 1h4" stroke="#c5e5aa" stroke-opacity=".047"/></pattern></defs><rect width="384" height="336" fill="url(#grain)"/><path d="M24 10h336v316H24z" stroke="#596f58" fill="none" stroke-dasharray="1 3"/><g stroke="#667c65">'+grid+'</g>'+rings+'<g class="beam" fill="none" stroke-linejoin="round" stroke-linecap="round"><path d="'+beam+'" stroke="#badf62" stroke-opacity=".23" stroke-width="13"/><path d="'+beam+'" stroke="#cde871" stroke-width="4"/><path d="'+beam+'" stroke="#fbffd4" stroke-width="1.2"/></g>'+mirrors+lens(15,sy,true)+lens(369,ty,out.won);
 $('#folio').textContent='ПЛАСТИНА '+String(data.index+1).padStart(2,'0')+' / 06';
 $('#caption').textContent=plate.title;
 $('#state').textContent=out.won?(data.index===plates.length-1?'Последний приёмник зажжён.':'Приёмник зажжён.'):out.goal?'Луч дошёл, но пропустил диафрагму.':plate.marks.length?'Освети ромбы и правую линзу. '+out.lit.size+'/'+plate.marks.length:'Поверни зеркала, чтобы зажечь правую линзу.';
 $('#next').hidden=!out.won||data.index===plates.length-1;
 [...$('#pages').children].forEach((b,i)=>b.setAttribute('aria-current',String(i===data.index)));
 window.__AI_TEST_STATE__={ready:true,plate:data.index,angles:[...angles],lit:out.lit.size,goal:out.goal,won:out.won};
}
plates.forEach(({title},i)=>{const b=document.createElement('button');b.textContent='0'+(i+1);b.setAttribute('aria-label','Пластина '+(i+1)+': '+title);b.addEventListener('click',()=>load(i));$('#pages').append(b);});
$('#next').addEventListener('click',()=>{if(data.index+1<plates.length){load(data.index+1);$('#mirror-0').focus();}});
$('#reset').addEventListener('click',()=>{angles=[...plate.initial];render();});
load(data.index);
