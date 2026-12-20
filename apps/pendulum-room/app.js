import {installMobileRuntime} from '../../shared/mobile-runtime.js';
import {createWorkshopMode} from '../../shared/workshop-mode.js';
import {curve,engraving,inks,path,presets,settings} from './model.mjs';
installMobileRuntime();
const key='pocket-works:pendulum-room', $=id=>document.getElementById(id), reduce=matchMedia('(prefers-reduced-motion: reduce)');
let memo={};try {memo=JSON.parse(localStorage.getItem(key))||{};} catch {}
let cfg=settings(memo.cfg), complete=memo.complete===true, drawing=false, raf=0, pts=[], count=0, elapsed=0;
const controls=['x','y','phase','decay'];
const hv=(t,a)=>220+t*Math.cos(a), vv=(t,a)=>220+t*Math.sin(a);
for(let i=0;i<72;i++){const a=i*Math.PI/36, tick=document.createElementNS('http://www.w3.org/2000/svg','line'), len=i%6===0?199:202;
 for(const [k,v] of Object.entries({x1:hv(len,a),y1:vv(len,a),x2:hv(206,a),y2:vv(206,a),stroke:i%6===0?'#c9d4b6':'#5b7368','stroke-width':i%6===0?1.8:1}))tick.setAttribute(k,v);
 $('ticks').append(tick);
}
const sampleButtons=presets.map((p,i)=>{const el=document.createElement('button');el.type='button';el.dataset.nativePress='';el.id='preset-'+i;el.textContent=p.name;el.addEventListener('click',()=>{cfg=settings(p);clear(); $('status').textContent='Выбран рисунок «'+p.name+'».';});$('samples').append(el);return el;});
function persist(){try{localStorage.setItem(key,JSON.stringify({cfg,complete}));}catch{}}
function signal(){
 window.__AI_TEST_STATE__={app:'pendulum-room',screen:drawing?'drawing':complete?'finished':'studio',settings:{...cfg},pointCount:count,complete};
}
function labels(){
 for(const k of controls){$(k).value=cfg[k];$(k+'-value').textContent=cfg[k]+(k==='phase'?'°':k==='decay'?'%':'');}
 for(const [i,b] of sampleButtons.entries())b.setAttribute('aria-pressed',String(controls.every(k=>cfg[k]===presets[i][k])));
 document.documentElement.style.setProperty('--ink',inks[cfg.ink]); $('save').disabled=!complete;
 $('draw').textContent=drawing?'Остановить':complete?'Повторить':'Опустить перо';
}
function render(){
 $('ghost').setAttribute('stroke',inks[cfg.ink]);
 $('line').setAttribute('stroke',inks[cfg.ink]); $('line').setAttribute('d',path(pts,count));
 const [x,y]=pts[Math.max(0,count-1)]??[220,220];
 $('head').setAttribute('cx',x);$('head').setAttribute('cy',y);
 $('head').setAttribute('visibility',drawing?'visible':'hidden'); signal();
}
function rebuild(){pts=curve(cfg);$('ghost').setAttribute('d',path(pts));count=complete?pts.length:0;labels();render();}
function clear(){cancelAnimationFrame(raf);drawing=false;complete=false;elapsed=0;rebuild();persist();$('status').textContent='Опусти перо, чтобы вывести новый рисунок.';}
function settle(){drawing=false;complete=true;count=pts.length;render();labels();persist();$('status').textContent='Отпечаток готов. Его можно сохранить в SVG.';}
let last=0;
function frame(now){
 if(!drawing||document.hidden)return;
 if(last)elapsed+=Math.min(70,now-last);
 last=now; const portion=Math.min(1,elapsed/3050);
 count=Math.min(pts.length,Math.max(2,Math.round(pts.length*portion)));
 if(portion>=1){settle();return;}render();raf=requestAnimationFrame(frame);
}
$('draw').addEventListener('click',()=>{
 if(drawing){clear();$('status').textContent='Перо поднято.';return;}
 cancelAnimationFrame(raf);drawing=true;complete=false;elapsed=0;last=0;count=2;labels();render();persist();
 $('status').textContent='Перо чертит новую линию.';
 if(reduce.matches)settle();else raf=requestAnimationFrame(frame);
});
document.addEventListener('visibilitychange',()=>{if(!drawing)return;cancelAnimationFrame(raf);last=0;if(!document.hidden)raf=requestAnimationFrame(frame);});
reduce.addEventListener('change',()=>{if(drawing&&reduce.matches){cancelAnimationFrame(raf);settle();}});
for(const k of controls)$(k).addEventListener('input',()=>{cfg=settings({...cfg,[k]:Number($(k).value)});clear();});
$('ink').addEventListener('click',()=>{cfg.ink=(cfg.ink+1)%inks.length;labels();render();persist();});
$('save').addEventListener('click',()=>{if(!complete)return;const url=URL.createObjectURL(new Blob([engraving(cfg)],{type:'image/svg+xml'})); const a=document.createElement('a');a.href=url;a.download='pendulum-engraving.svg';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);});
rebuild();if(complete)$('status').textContent='Последний отпечаток восстановлен.';
createWorkshopMode({appId:'pendulum-room',appName:'Чернильный маятник',storageNamespace: 'pocket-works:pendulum-room',cachePrefix: 'pendulum-room-',getState:()=>window.__AI_TEST_STATE__});

