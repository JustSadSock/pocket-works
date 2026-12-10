import {installMobileRuntime} from '../../shared/mobile-runtime.js';
import {createWorkshopMode} from '../../shared/workshop-mode.js';
import {points,xy,coord,ink,puzzle,fresh,load,scan,pin,confirm,clean,best,advance,distance} from './model.mjs';
installMobileRuntime();
const storageNamespace = 'pocket-works:third-bearing';
const $=s=>document.querySelector(s), svg=$('#terrain'),NS='http://www.w3.org/2000/svg';
const node=(name,props={},target=svg)=>{const a=document.createElementNS(NS,name);for(const [k,v] of Object.entries(props))a.setAttribute(k,v);target.append(a);return a;};
const plots=$('#points'),entries=$('#records');let state=fresh(),volatile=false,base=null,signals=null;
try{state=load(JSON.parse(localStorage.getItem(storageNamespace)||'null'));}catch{}
function save(){try{localStorage.setItem(storageNamespace,JSON.stringify(state));}catch{volatile=true;}}
function focal(x,y,r,s,axis=.7){return Array.from({length:49},(_,i)=>{const a=i*Math.PI/24,v=r*(1+.115*Math.cos(3*a+s)+.085*Math.sin(5*a-s)+.045*Math.cos(7*a+s));return (i?' L':'M')+(x+v*Math.cos(a)).toFixed(1)+' '+(y+v*Math.sin(a)*axis).toFixed(1);}).join('')+'Z';}
function setCase(p){
 svg.replaceChildren();base=node('g');signals=node('g');const angle=(p.id%7)/6;
 node('rect',{width:600,height:600,fill:'#e2dbb8'},base);
 const relief=[[105+angle*76,78,216,.65,1.12],[505,387-angle*95,205,.46,.87],[135,544,136,1.43,.67],[605,2,145,2.6,.8]];
 for(const [x,y,r,s,axis] of relief){
  for(let n=0;n<10;n++){
   const clr=['#cdcda5','#e3dcb7','#d8d3a8','#e2d9ae','#d9cca0'];
   node('path',{d:focal(x,y,r*(1-.084*n),s,axis),fill:n%2===0?clr[n/2]:'none','fill-opacity':.5,stroke:'#8a7549','stroke-opacity':n%4===0?.57:.32,'stroke-width':n%4===0?2.2:1.5},base);
  }
 }
 const river='M -20 323 C 117 297, 164 224, 275 273 S 380 461, 466 490 S 536 508, 627 569';
 node('path',{d:river,fill:'none',stroke:'#769285','stroke-width':16,'stroke-opacity':.5},base);
 node('path',{d:river,fill:'none',stroke:'#567f7b','stroke-width':4,'stroke-opacity':.86},base);
 for(let n=1;n<6;n++){node('path',{d:'M0 '+100*n+' H600 M'+100*n+' 0 V600',fill:'none',stroke:'#65705a','stroke-opacity':.34,'stroke-width':1.5},base);}
 for(let n=0;n<6;n++){const label=node('text',{x:12,y:52+100*n,fill:'#4f5541','font-size':15,'font-family':'monospace'},base);label.textContent=n+1;}
 plots.replaceChildren();entries.replaceChildren();
 for(const i of points){
  const j=p.stations.indexOf(i),b=document.createElement('button');b.type='button';b.id=j<0?'point-'+coord(i):'beacon-'+(j+1);
  b.setAttribute('data-native-press','');b.dataset.cell=String(i);b.dataset.beacon=String(j);
  b.setAttribute('aria-label',j<0?'Точка '+coord(i):'Радиостанция '+(j+1)+', '+coord(i));
  if(j>=0){b.className='beacon';b.style.setProperty('--pigment',ink[j]);b.innerHTML='<span class="mark"><b>'+(j+1)+'</b></span>';}
  else b.innerHTML='<span class="mark"></span>';
  plots.append(b);
 }
 for(const j of [0,1,2,3]){const a=document.createElement('span');a.className='measure';a.style.setProperty('--pigment',ink[j]);entries.append(a);}
}
function rings(p,recent){
 signals.replaceChildren();
 for(const j of state.signals){
  const {x,y}=xy(p.stations[j]),cx=x*100+50,cy=y*100+50,r=distance(p,j)*100,ss=recent===j?' new':'';
  node('circle',{class:'ring band'+ss,cx,cy,r,fill:'none',stroke:ink[j],'stroke-width':100},signals);
  node('circle',{class:'ring line'+ss,cx,cy,r,fill:'none',stroke:ink[j],'stroke-width':4,pathLength:1},signals);
 }
}
function render(message,ringChange=false,recent=null){
 const p=puzzle(state.id),solved=state.solved;
 if(!plots.children.length||plots.dataset.case!==String(p.id)){setCase(p);plots.dataset.case=String(p.id);ringChange=true;}
 if(ringChange)rings(p,recent);
 for(const b of plots.children){
  const i=Number(b.dataset.cell),j=Number(b.dataset.beacon),hit=state.misses.includes(i),selected=state.pin===i;
  b.classList.toggle('miss',hit);b.classList.toggle('pin',selected&&!solved);b.classList.toggle('found',selected&&solved);
  if(j<0)b.firstElementChild.textContent=hit?'×':selected&&solved?'✓':'';
  b.setAttribute('aria-pressed',String(j>=0?state.signals.includes(j):selected));
  b.disabled=solved||hit;
 }
 [...entries.children].forEach((el,j)=>{
  const on=state.signals.includes(j);el.textContent=(j+1)+' · '+(on?distance(p,j):'—');el.classList.toggle('empty',!on);
  el.setAttribute('aria-label','Станция '+(j+1)+(on?': дальность '+distance(p,j):': нет измерения'));
 });
 $('#case').textContent='ПОИСК '+String(p.id+1).padStart(2,'0');$('#name').textContent=p.name;
 $('#check').disabled=state.pin===null||state.signals.length===0;$('#check').hidden=solved;$('#next').hidden=!solved;
 const status=solved?('Зонд найден: '+coord(p.answer)+'. '+(clean(state)?'Чистый поиск.':'Минимум измерений: '+best(p)+'.')):message??(state.pin!==null?'Выбрана точка '+coord(state.pin)+'.':state.signals.length?'Выбери точку внутри всех цветных полос.':'Нажми радиостанцию на карте.');
 $('#signal').textContent=status+(volatile?' Сохранение недоступно.':'');
 $('#ledger').textContent='Чисто: '+(state.clean+Number(clean(state)))+' / '+(state.total+Number(solved));
 window.__AI_TEST_STATE__={case:p.id,signals:[...state.signals],pin:state.pin,misses:state.misses.length,mode:solved?'complete':'playing'};
}
plots.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 const j=Number(b.dataset.beacon),i=Number(b.dataset.cell);
 if(j>=0){const n=scan(state,j),changed=n!==state;state=n;save();render('Дальность №'+(j+1)+': '+distance(puzzle(state.id),j)+' кл. Цветная полоса — разброс.',changed,j);}
 else if(!state.signals.length){render('Сначала нажми одну из пронумерованных станций.');}
 else{state=pin(state,i);save();render();}
});
$('#check').addEventListener('click',()=>{if(state.pin===null)return;const at=coord(state.pin);state=confirm(state);save();render(at+' — зонда нет. Попробуй соседнюю точку или ещё одну станцию.');if(state.solved)$('#next').focus();else plots.querySelector('button:not([disabled])')?.focus();});
$('#next').addEventListener('click',()=>{state=advance(state);save();render();$('#beacon-1').focus();});
const help=$('#help');$('#help-open').addEventListener('click',()=>help.showModal());$('#help-close').addEventListener('click',()=>help.close());$('[data-workshop-trigger]').addEventListener('click',()=>help.close());
window.addEventListener('pagehide',save);
createWorkshopMode({appName:'Третий сигнал',version:'0.1.0',storageNamespace: 'pocket-works:third-bearing',cachePrefix: 'third-bearing-',onReset:()=>{state=fresh();plots.replaceChildren();render();}});
render();
