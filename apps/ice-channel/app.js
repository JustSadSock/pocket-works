import {installMobileRuntime} from '../../shared/mobile-runtime.js';
import {createWorkshopMode} from '../../shared/workshop-mode.js';
import {levels,drift,solve,valid} from './model.mjs';
installMobileRuntime();
const storageNamespace='pocket-works:ice-channel';
createWorkshopMode({appId:'ice-channel',appName:'Ледовый створ',storageNamespace: 'pocket-works:ice-channel',cachePrefix: 'ice-channel-',getState:()=>window.__AI_TEST_STATE__});
const $=id=>document.getElementById(id);
const arrows={N:'↑',E:'→',S:'↓',W:'←'}, controls=[...document.querySelectorAll('[data-dir]')];
const xy=n=>[12+(n%6)*56,12+Math.floor(n/6)*56];
const help='Выбери течение: катер и льдины плывут до преграды. Доставь катер к пунктиру.';
let saved={index:0,boards:{},best:{}};
try{
 const s=JSON.parse(localStorage.getItem(storageNamespace));
 if(s&&Number.isInteger(s.index)&&levels[s.index])saved={index:s.index,boards:s.boards&&typeof s.boards==='object'?s.boards:{},best:s.best&&typeof s.best==='object'?s.best:{}};
}catch{}
let level,positions,turns,undo=[],nodes=[],message=help,hint=null;
const svg=(tag,props)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(props))n.setAttribute(k,v);return n;};
function load(i,focus=false){
 saved.index=i;level=levels[i];const b=saved.boards[i];
 positions=valid(level,b?.p)?b.p.slice():level.start.slice();
 turns=Number.isSafeInteger(b?.t)&&b.t>=0?b.t:0; undo=[];hint=null;message=help;
 const [gx,gy]=xy(level.goal);
 const dock=svg('g',{transform:'translate('+gx+' '+gy+')'});
 dock.append(svg('rect',{x:4,y:4,width:48,height:48,rx:2,fill:'#203d35',stroke:'#ffd076','stroke-width':2.5,'stroke-dasharray':'5 4',class:'dock-signal'}));
 dock.append(svg('path',{d:'M18 42V15h20v27M18 28h20',fill:'none',stroke:'#ffe1a2','stroke-width':2.7}));
 $('fixed').replaceChildren(dock,...level.rocks.map((n,j)=>{
  const [x,y]=xy(n),g=svg('g',{transform:'translate('+x+' '+y+')'});
  const d=j%2?'M0 12l15-9 20 5 14-4 7 16-4 29-19 7-21-7L0 52Z':'M3 13 23 2l21 8 9 16-7 22-19 7-23-8Z';
  g.append(svg('path',{d,fill:'#827963',stroke:'#dac59a','stroke-width':1.3}),svg('path',{d,fill:'url(#stone)'}),svg('path',{d:'M12 18l17 9 10 12M27 27l7-10',stroke:'#f1d9a3',opacity:.56,fill:'none'}));return g;
 }));
 nodes=positions.map((_,i)=>{const g=svg('g',{class:'piece still'});g.append(svg('use',{href:i?'#floe-shape':'#boat-shape'}));return g;});
 $('traces').replaceChildren();$('pieces').replaceChildren(...nodes.slice(1),nodes[0]);
 render();
 if(focus)$('north').focus();
}
function render(previous=null,key=null){
 const won=positions[0]===level.goal;
 nodes.forEach((g,i)=>{
  const [x,y]=xy(positions[i]);
  const distance=previous?Math.abs(x-xy(previous[i])[0])+Math.abs(y-xy(previous[i])[1]):0;
  g.classList.toggle('still',!previous);g.style.setProperty('--travel',Math.round(155+Math.min(distance,280)*.78)+'ms');
  g.style.transform='translate('+x+'px, '+y+'px)';
  if(i===0&&key)g.firstChild.setAttribute('transform','rotate('+({N:0,E:90,S:180,W:-90}[key])+' 28 28)');
 });
 $('traces').replaceChildren(...(previous?positions.flatMap((p,i)=>{
  if(p===previous[i])return [];const [a,b]=xy(previous[i]),[x,y]=xy(p);
  return [svg('path',{d:'M'+(a+28)+' '+(b+28)+'L'+(x+28)+' '+(y+28),stroke:i?'#b8e6db':'#ffd297','stroke-width':i?3:5,'stroke-linecap':'round','stroke-dasharray':i?'4 7':'1 10',class:'wake'})];
 }):[]));
 if(won&&turns>0&&(!saved.best[saved.index]||turns<saved.best[saved.index]))saved.best[saved.index]=turns;
 $('sea').classList.toggle('won',won);
 $('sea-title').textContent='Карта: катер в ряду '+(Math.floor(positions[0]/6)+1)+', столбец '+(positions[0]%6+1)+'. Причал в ряду '+(Math.floor(level.goal/6)+1)+', столбец '+(level.goal%6+1)+'.';
 $('scenario').textContent=(saved.index+1)+' / '+levels.length+' · '+level.name;
 $('count').firstElementChild.textContent=turns;
 $('message').textContent=won?'Катер у причала. '+(turns===level.par?'Кратчайший путь.':'Ходы: '+turns+'; минимум: '+level.par+'.'):message;
 controls.forEach(b=>{b.disabled=won;b.toggleAttribute('data-hint',hint===b.dataset.dir);});
 $('next').hidden=!won||saved.index===levels.length-1;
 $('undo').disabled=!undo.length;
 [...$('stages').children].forEach((b,i)=>{
  b.setAttribute('aria-current',i===saved.index?'step':'false');
  b.setAttribute('aria-label','Залив '+(i+1)+': '+levels[i].name+(saved.best[i]?' (пройден)':''));
  b.textContent=saved.best[i]?'✓ '+(i+1):String(i+1);
 });
 saved.boards[saved.index]={p:positions.slice(),t:turns};
 try{localStorage.setItem(storageNamespace,JSON.stringify(saved));}catch{}
 window.__AI_TEST_STATE__={ready:true,index:saved.index,pieces:positions.slice(),turns,won,par:level.par};
}
function move(k){
 if(positions[0]===level.goal)return;
 const before=positions, next=drift(level,before,k);hint=null;
 if(next.every((p,i)=>p===before[i])){message='Течение упёрлось в преграду. Ход не потрачен.';render();return;}
 undo.push({p:before,t:turns});turns++;positions=next;
 message='Течение '+arrows[k]+'. '+(turns===1?'Теперь проверь, куда катер может повернуть.':'Выбери следующее направление.');
 render(before,k);
}
controls.forEach(b=>b.addEventListener('click',()=>move(b.dataset.dir)));
document.addEventListener('keydown',e=>{
 const k={ArrowUp:'N',ArrowRight:'E',ArrowDown:'S',ArrowLeft:'W'}[e.key];
 if(k&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.shiftKey&&!e.target.closest?.('dialog,input,textarea,select,[contenteditable]')){e.preventDefault();move(k);}
});
$('undo').onclick=()=>{if(!undo.length)return;const before=positions,b=undo.pop();positions=b.p;turns=b.t;message='Ход отменён.';hint=null;render(before);};
$('reset').onclick=()=>{delete saved.boards[saved.index];load(saved.index,true);};
$('hint').onclick=()=>{
 if(positions[0]===level.goal)return;
 const s=solve(level,positions);hint=s?.[0]??null;
 message=hint?'На кратчайшем пути отсюда: '+arrows[hint]+'.':'Отсюда не выйти. Отмени ход или начни заново.';
 render();
};
$('next').onclick=()=>{if(saved.index+1<levels.length&&positions[0]===level.goal)load(saved.index+1,true);};
levels.forEach((_,i)=>{const b=document.createElement('button');b.type='button';b.dataset.nativePress='';b.onclick=()=>load(i,true);$('stages').append(b);});
load(saved.index);
