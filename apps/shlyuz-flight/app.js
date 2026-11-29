import {installMobileRuntime} from '../../shared/mobile-runtime.js';
import {createWorkshopMode} from '../../shared/workshop-mode.js';
import {watchConnectivity} from '../../shared/pwa-utils.js';
import {LEVELS,initial,height,complete,direction,moveReason,legal,apply,replay,solve,decode} from './core.mjs';
installMobileRuntime();
const $=id=>document.getElementById(id),key='pocket-works:shlyuz-flight:game';
let saved;try{saved=decode(localStorage.getItem(key))}catch{saved=decode(null)}
let {level,log,best}=saved,storageError=false,hinted='',l=LEVELS[level],s=replay(l,log);
const names=(p)=>p===0?'Низ':p===2*l.n?'Верх':p%2?'Шлюз '+((p+1)/2):'Бьеф';
function save(){try{localStorage.setItem(key,JSON.stringify({level,log,best}));storageError=false}catch{storageError=true}}
function say(msg){$('status').textContent=msg+(storageError?' · Локальное сохранение недоступно.':'')}
function optionLabels(){for(let i=0;i<LEVELS.length;i++)$('contract').options[i].textContent=(best[LEVELS[i].id]?'✓ ':'')+(i+1)+'. '+LEVELS[i].name}
for(const [i,c] of LEVELS.entries()){let o=document.createElement('option');o.value=i;o.textContent=c.name;$('contract').append(o)}$('contract').value=level;
const W=600,H=276,ns='http://www.w3.org/2000/svg';
let positions=[],waters=[],ships=[],gateLines=[];
function setup(){
 const n=2*l.n+1,w=560/n,base=20;
 const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 600 276');svg.setAttribute('role','img');svg.setAttribute('aria-label','Схема шлюзов и судов');
 svg.innerHTML='<defs><pattern id="stone" width="25" height="12" patternUnits="userSpaceOnUse"><rect width="25" height="12" fill="#a49f88"/><path d="M0 0H25M0 6H25M12 0V6M5 6V12" stroke="#777a6b" stroke-width=".7"/></pattern><pattern id="waves" width="28" height="14" patternUnits="userSpaceOnUse"><rect width="28" height="14" fill="#6fa8ad"/><path d="M2 4h9m5 7h10" stroke="#d7e6db" opacity=".65" stroke-width="1.2"/></pattern></defs><rect x="0" y="0" width="600" height="276" fill="#e5e8db"/>';
 const group=(markup)=>svg.insertAdjacentHTML('beforeend',markup);
 positions=[];waters=[];ships=[];gateLines=[];
 for(let p=0;p<n;p++){
 const x=base+p*w,c=x+w/2,low=Math.floor(p/2),floor=235-low*56,clip='zone'+p;positions.push({x,c,w,floor});
 group('<defs><clipPath id="'+clip+'"><rect x="'+(x+2)+'" y="36" width="'+(w-4)+'" height="'+(floor-36)+'"/></clipPath></defs>');
 group('<rect x="'+x+'" y="'+floor+'" width="'+w+'" height="'+(H-floor)+'" fill="url(#stone)"/><path d="M'+x+' '+floor+'h'+w+'" stroke="#565e51" stroke-width="2"/>');
 group('<g clip-path="url(#'+clip+')"><g id="water-'+p+'" class="level-water"><rect x="'+(x+2)+'" y="0" width="'+(w-4)+'" height="270" fill="url(#waves)"/><path d="M'+(x+2)+' 0h'+(w-4)+'" stroke="#326f79" stroke-width="3"/></g></g>');
 group('<g id="boat-'+p+'" class="ship"><path d="M-29 -10H29L20 4H-20Z" fill="#b66434" stroke="#273b3b" stroke-width="1.8"/><rect x="-12" y="-22" width="24" height="12" fill="#f4ead2" stroke="#273b3b" stroke-width="1.5"/><path d="M-4 -22v-8h8" stroke="#273b3b" stroke-width="2" fill="none"/><text class="boat-arrow" x="0" y="-34" text-anchor="middle" font-size="22" font-weight="bold" fill="#273b3b"></text></g>');
 group('<text x="'+c+'" y="18" text-anchor="middle" fill="#384c48" font-size="'+(n===5?17:21)+'" font-family="Georgia">'+names(p)+'</text><text id="level-'+p+'" x="'+c+'" y="39" font-size="16" text-anchor="middle" fill="#5b6b61"></text>');
 }
 for(let p=1;p<n;p++){const x=base+p*w;const y=235-Math.floor(p/2)*56;group('<line id="gate-'+p+'" class="gate" x1="'+x+'" x2="'+x+'" y1="'+(y-105)+'" y2="'+y+'"/><path d="M'+(x-7)+' '+(y-105)+'h14" stroke="#98613f" stroke-width="5"/>')}
 $('diagram').replaceChildren(svg);
 for(let p=0;p<n;p++){waters.push(svg.querySelector('#water-'+p));ships.push(svg.querySelector('#boat-'+p));if(p)gateLines.push(svg.querySelector('#gate-'+p));}
 $('actions').style.setProperty('--columns',n);$('actions').replaceChildren();
 for(let p=0;p<n;p++){const col=document.createElement('div');col.className='station';const title=document.createElement('small');title.textContent=names(p);col.append(title);if(p%2){const b=document.createElement('button');b.id='lock-'+((p-1)/2);b.className='valve';b.onclick=()=>act(b.id);col.append(b)}else{const gap=document.createElement('div');gap.className='space';gap.setAttribute('aria-hidden','true');col.append(gap)}const b=document.createElement('button');b.id='move-'+p;b.className='route';b.onclick=()=>act(b.id);col.append(b);$('actions').append(col)}
}
function render(){
 const allowed=legal(l,s),end=complete(l,s),n=2*l.n+1;
 $('brief').textContent=l.brief;$('delivered').textContent=(s.up+s.down)+'/'+(l.left+l.right);$('water').textContent=(l.budget-s.spent)+'/'+l.budget;$('turn').textContent=s.turn;optionLabels();$('next').hidden=!end||level===LEVELS.length-1;$('undo').disabled=!log.length;$('hint').disabled=end;$('restart').disabled=!log.length;
 for(let p=0;p<n;p++){
 const h=height(s,p),y=202-h*56,d=direction(l,s,p),{c}=positions[p];waters[p].style.transform='translateY('+y+'px)';ships[p].style.transform='translate('+c+'px,'+y+'px)';ships[p].style.visibility=d?'visible':'hidden';ships[p].querySelector('path').setAttribute('fill',d>0?'#b66434':'#4b626a');ships[p].querySelector('.boat-arrow').textContent=d>0?'→':'←';
 $('level-'+p).textContent='Ур. '+h+(p===0?' · '+s.left:p===n-1?' · '+s.right:'');
 const b=$('move-'+p);b.textContent=d?(d>0?'Вперёд →':'← Вперёд'):'Нет судна';b.disabled=!allowed.includes(b.id);b.title=moveReason(l,s,p)||'Перевести судно';b.classList.toggle('hinted',hinted===b.id);
 if(p%2){const i=(p-1)/2,v=$('lock-'+i);v.textContent=s.levels[i]?'Спустить':'Наполнить';v.disabled=!allowed.includes(v.id);v.classList.toggle('hinted',hinted===v.id);}
 if(p)gateLines[p-1].setAttribute('stroke-dasharray',height(s,p)===height(s,p-1)?'5 4':'none');
 }
 window.__AI_TEST_STATE__={app:'shlyuz-flight',level,turn:s.turn,spent:s.spent,delivered:s.up+s.down,complete:end,legal:allowed,log:log.slice()};
}
function select(i){if(!LEVELS[i])return;level=i;l=LEVELS[i];log=[];s=initial(l);hinted='';$('contract').value=i;save();setup();render();say('Выбери доступное действие.');}
function act(a){const t=apply(l,s,a);if(!t)return;const before=s;log.push(a);s=t;hinted='';if(complete(l,s)){const old=best[l.id];best[l.id]=old?Math.min(old,s.turn):s.turn;save();render();say('Контракт выполнен! Доставлено '+(s.up+s.down)+' судн. Лучший результат: '+best[l.id]+' операций.');return}save();render();if(!solve(l,s))say('Тупик: оставшийся запас или встречное судно мешают завершению. Отмени ход.');else if(a.startsWith('lock'))say(s.spent>before.spent?'Камера наполнена. Потрачена 1 единица воды.':'Камера опущена. Вода не расходуется.');else say('Судно перешло в соседнюю зону.');}
$('contract').onchange=()=>select(Number($('contract').value));$('next').onclick=()=>select(level+1);$('restart').onclick=()=>select(level);$('undo').onclick=()=>{if(!log.length)return;log.pop();s=replay(l,log);hinted='';save();render();say('Последняя операция отменена.');};$('hint').onclick=()=>{const path=solve(l,s);if(!path?.length){say(path?'Контракт уже выполнен.':'Из этой позиции решения нет. Отмени одну или несколько операций.');return}hinted=path[0];render();const [k,p]=hinted.split('-');say(k==='lock'?'Подсказка: '+$('lock-'+p).textContent.toLowerCase()+' шлюз '+(Number(p)+1)+'.':'Подсказка: перевести судно из зоны «'+names(Number(p))+'».');};
createWorkshopMode({appName:'ШЛЮЗ',version:'1.0.0',cachePrefix: 'shlyuz-flight-',storageNamespace: 'pocket-works:shlyuz-flight',onReset(){best={};select(0)}});
watchConnectivity(online=>document.documentElement.dataset.network=online?'online':'offline');setup();render();say(complete(l,s)?'Контракт выполнен. Выбери следующий или начни заново.':'Выбери доступное действие.');
