import {installMobileRuntime} from '../../shared/mobile-runtime.js';
import {createWorkshopMode} from '../../shared/workshop-mode.js';
import {mod,rings,trace,hint,makeCase} from './model.mjs';
installMobileRuntime();
const storageNamespace = 'pocket-works:isobar-dial';
const cachePrefix = 'isobar-dial-';
const $=s=>document.querySelector(s), colors=['#17695f','#a43d2b'];
const names=['Внутреннее','Среднее','Внешнее'], stations=['С','СВ','В','ЮВ','Ю','ЮЗ','З','СЗ'];
let read;
try{read=JSON.parse(localStorage.getItem(storageNamespace+':state'))}catch{}
let ix=Number.isInteger(read?.ix)&&read.ix>=0&&read.ix<100000?read.ix:0;
let c=makeCase(ix),r=Array.isArray(read?.r)&&read.r.length===3&&read.r.every(x=>Number.isInteger(x)&&x>=0&&x<8)?read.r:c.start.slice();
let hist=[],move=Number.isInteger(read?.move)&&read.move>=0&&read.move<100000?read.move:0,selected=-1,help=null;
const store=()=>{try{localStorage.setItem(storageNamespace+':state',JSON.stringify({ix,r,move}));}catch{}};
const pt=(rad,i)=>{const a=(i/8-.25)*Math.PI*2;return [205+rad*Math.cos(a),205+rad*Math.sin(a)].map(v=>v.toFixed(2));};
const xy=(rad,i)=>pt(rad,i).join(' ');
const circ=(rad,i,r,attrs='')=>{const [x,y]=pt(rad,i);return '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" '+attrs+'/>';};
const title=(rad,i,v,attrs='')=>{const [x,y]=pt(rad,i);return '<text x="'+x+'" y="'+y+'" text-anchor="middle" dominant-baseline="central" '+attrs+'>'+v+'</text>';};
function pipe(a,b,lo,hi){
 const delta=mod(b-a+4)-4,mid=(lo+hi)/2;
 return 'M'+xy(lo,a)+' L'+xy(mid,a)+(delta?' A'+mid+' '+mid+' 0 0 '+(delta>0?1:0)+' '+xy(mid,b):'')+' L'+xy(hi,b);
}
const radii=[40,80,120,161];
$('#base').innerHTML='<circle cx="205" cy="205" r="187" fill="#b5c4b3" stroke="#465c50" stroke-width="1.2"/><circle cx="205" cy="205" r="176" fill="#e3e9dc" stroke="#6a8276"/><circle cx="205" cy="205" r="160" fill="#d5dfcd"/>'+[38,80,120,160,176].map(v=>'<circle cx="205" cy="205" r="'+v+'" fill="none" stroke="#728679" stroke-width="1"/>').join('')+'<circle cx="205" cy="205" r="24" fill="url(#engrave)" stroke="#9dae9d"/>'+Array.from({length:64},(_,i)=>'<path d="M'+xy(177,i/8)+' L'+xy(i%8===0?185:181,i/8)+'" stroke="#64776c" stroke-width="'+(i%8===0?1.6:.75)+'"/>').join('')+stations.map((x,i)=>title(196,i,x,'fill="#2d4b42" font-size="11" font-weight="650"')).join('')+'<path d="M205 197l7 9 -7 9 -7-9z" fill="#516961"/>';
$('#selectors').innerHTML=names.map((n,i)=>'<div class="row" data-ring="'+i+'"><button id="r'+i+'-minus" aria-label="'+n+' кольцо против часовой" data-native-press>↶</button><label>'+['I','II','III'][i]+' · '+n+' <small id="n'+i+'"></small></label><button id="r'+i+'-plus" aria-label="'+n+' кольцо по часовой" data-native-press>↷</button></div>').join('');
function render(){
 const paths=c.src.map(s=>trace(s,r)), matches=paths.map((p,j)=>p[3]===c.target[j]), done=matches.every(Boolean);
 $('#rotors').innerHTML=r.map((angle,i)=>
   '<g data-rotor="'+i+'">'+rings[i].map((b,a)=>{
    const aa=mod(a+angle),bb=mod(b+angle);
    const d=pipe(aa,bb,radii[i],radii[i+1]);
    return '<path d="'+d+'" fill="none" stroke="#a2b2a5" stroke-width="2"/>'+circ(radii[i+1]-7,bb,1.9,'fill="#7e9589"');
   }).join('')+circ((radii[i]+radii[i+1])/2,angle,3.4,'fill="#687f72" stroke="#e7ebdc" stroke-width="1"')+'</g>'
 ).join('');
 if(selected>=0&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  const rotor=$('[data-rotor="'+selected+'"]');const s=lastStep;
  rotor.animate?.([{transform:'rotate('+(-45*s)+'deg)',opacity:.45},{transform:'rotate(0)',opacity:1}],{duration:190,easing:'cubic-bezier(.15,.55,.24,1)'});
  rotor.style.transformOrigin='205px 205px';
 }
 $('#flow').innerHTML=paths.map((p,j)=>p.slice(0,3).map((a,i)=>{
  const d=pipe(a,p[i+1],radii[i],radii[i+1]);
  return '<path d="'+d+'" fill="none" stroke="#e9ebdd" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><path d="'+d+'" fill="none" stroke="'+colors[j]+'" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>'+circ(radii[i],a,4.1,'fill="'+colors[j]+'"');
 }).join('')+circ(159,p[3],5,'fill="'+colors[j]+'" stroke="#e9ebdd" stroke-width="1.8"')).join('');
 $('#stations').innerHTML=c.target.map((t,j)=>{
  const d=matches[j];
  return circ(169,t,9,'stroke="'+colors[j]+'" stroke-width="2" fill="'+(d?colors[j]:'#dce5d3')+'"')+
   title(169,t,d?'✓':String(j+1),'font-weight="bold" font-size="11" fill="'+(d?'#fff':colors[j])+'"');
 }).join('');
 $('#chapter').textContent='ЛИСТ '+String(ix+1).padStart(2,'0');
 $('#meters').innerHTML=c.target.map((t,j)=>'<span class="meter'+(matches[j]?' met':'')+'" style="--dot:'+colors[j]+'"><i></i> '+(j?'Тёплый':'Прохладный')+' · '+stations[t]+(matches[j]?' ✓':'')+'</span>').join('');
 $('#note').textContent=done?'Обе цепи на месте'.replace('Обе цепи',c.src.length===1?'Станция': 'Обе цепи'):move+' '+(move===1?'ход':move>1&&move<5?'хода':'ходов');
 if(done)$('#note').textContent=c.src.length===1?'Станция подключена':'Станции подключены';
 for(let i=0;i<3;i++){
  $('#n'+i).textContent='· '+stations[r[i]];
  $('[data-ring="'+i+'"]').setAttribute('aria-current',selected===i?'true':'false');
  for(const s of [-1,1]){
   const b=$('#r'+i+(s===1?'-plus':'-minus'));
   b.toggleAttribute('data-suggest',help?.a===i&&help.s===s);b.disabled=done;
  }
 }
 $('#instructions').textContent=help?('Подсказка: '+names[help.a].toLowerCase()+' кольцо '+(help.s===1?'вправо.':'влево.')):'Поверни кольца, чтобы направить потоки к станциям своего цвета.';
 $('#undo').disabled=!hist.length; $('#hint').hidden=done; $('#next').hidden=!done;
 window.__AI_TEST_STATE__={phase:$('#pad').open?'pause':done?'complete':'play',case:ix+1,turns:move,rotations:r.slice(),outputs:paths.map(p=>p[3]),targets:c.target.slice()};
}
let lastStep=0;
function turn(i,s){hist.push({r:r.slice(),move});r[i]=mod(r[i]+s);selected=i;lastStep=s;move++;help=null;store();render();}
for(let i=0;i<3;i++)for(const s of [-1,1])$('#r'+i+(s===1?'-plus':'-minus')).addEventListener('click',()=>turn(i,s));
$('#undo').addEventListener('click',()=>{const h=hist.pop();if(h){r=h.r;move=h.move;selected=-1;help=null;store();render();}});
$('#hint').addEventListener('click',()=>{help=hint(c,r);selected=-1;render()});
$('#next').addEventListener('click',()=>{ix=(ix+1)%100000;c=makeCase(ix);r=c.start.slice();move=0;hist=[];selected=-1;help=null;store();render();$('#r0-plus').focus({preventScroll:true});});
$('#pause').addEventListener('click',()=>{$('#pad').showModal();selected=-1;render();});
$('#resume').addEventListener('click',()=>$('#pad').close());
$('#pad').addEventListener('close',render);
render();
createWorkshopMode({appId:'isobar-dial',appName:'Изобара',cachePrefix: 'isobar-dial-', storageNamespace: 'pocket-works:isobar-dial',getState:()=>window.__AI_TEST_STATE__});
