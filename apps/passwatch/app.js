import {
  installMobileRuntime
} from '../../shared/mobile-runtime.js';
import { createVersionedStore } from '../../shared/capabilities/storage.js';
import { createWorkshopMode } from '../../shared/workshop-mode.js';
import { watchConnectivity } from '../../shared/pwa-utils.js';

// serviceWorker.register('./sw.js') is owned by shared/update-manager.js.
installMobileRuntime();

const storage = createVersionedStore({
  namespace: 'pocket-works:passwatch',
  version: 1,
  defaults: {}
});
const cells = [];
for(let r=-4;r<=4;r++) for(let q=-4;q<=4;q++){
  const d=Math.max(Math.abs(q),Math.abs(r),Math.abs(r+q));
  if(d<=4) cells.push({q,r,d,x:44*q+22*r,y:38*r});
}
const ids=cells.map((_,i)=>i);
const near=cells.map(a=>ids.filter(i=>{
  const q=cells[i].q-a.q,r=cells[i].r-a.r;
  return Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r))===1;
}));
function route(pos,blocks){
  const seen=new Set([...blocks,pos]), queue=[[pos]];
  for(const path of queue){
    const last=path.at(-1);
    if(cells[last].d===4) return path;
    for(const i of near[last]) if(!seen.has(i)){
      seen.add(i);
      queue.push([...path,i]);
    }
  }
  return [];
}
const maps=[
[1,2,3,4,6,7,10,11,14,15,17,18,22,24,25,29,31,32,33,34,35,37,38,40,42,43,48,50,51,54,56,57,59,60],
[0,1,2,3,4,5,10,12,13,18,22,26,27,28,32,34,35,36,37,38,40,42,43,46,48,49,51,52,56,57,58,59,60],
[0,2,3,4,5,7,10,11,12,17,19,25,26,32,37,40,42,43,44,48,49,50,51,55,56,57,58],
[1,2,3,4,5,11,17,18,24,34,35,36,40,41,42,43,44,45,46,49,55,57,58,60],
[1,2,3,5,10,18,19,25,26,31,34,36,37,42,43,49,50,53,54,55,57,58,59,60]
];
const $=id=>document.getElementById(id);
let {level,moves,best}=storage.get('game',{level:0,moves:[],best:[]});
let sound=storage.get('sound',true),audio;
function ping(freq){
 if(!sound||!window.AudioContext)return;
 audio??=new AudioContext();
 const o=audio.createOscillator(),g=audio.createGain();
 o.frequency.value=freq;
 o.connect(g).connect(audio.destination);
 g.gain.value=.075;
 g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.2);
 o.start();o.stop(audio.currentTime+.21);
}
function draw(){
 const walls=maps[level],blocks=[...walls];
 let pos=30,path=route(pos,blocks);
 for(const move of moves){
   blocks.push(move);
   path=route(pos,blocks);
   if(path.length){pos=path[1];path.shift()}
 }
 const win=!path.length,lost=path.length===1,done=win||lost;
 if(win)best[level]=Math.min(best[level]||Infinity,moves.length);
 storage.set('game',{level,moves,best});
 $('level').textContent=['Седловина','Северный тракт','Три сосны','Волчий зуб','Врата зимы'][level]+' · '+(level+1)+'/5';
 $('note').textContent=win?(level===4?'Все пять перевалов под контролем!':'Гонец в ловушке. Перевал твой!'):lost?'Гонец ушёл через флаг. Отмени ход или начни заново.':'Ставь заслоны на светлых клетках. За ход конь делает шаг к любому флагу.';
 $('stats').textContent='Ходы · '+moves.length+(best[level]?' / ★ '+best[level]:'');
 $('undo').disabled=!moves.length;
 $('action').textContent=win?(level===4?'Ещё круг':'Дальше →'):'Заново';
 $('action').disabled=!moves.length;
 $('sound').textContent=sound?'Звук вкл':'Звук выкл';
 $('action').onclick=()=>{
   if(!done&&!confirm('Начать этот перевал заново?'))return;
   if(win)level=(level+1)%5;
   moves=[];draw();
 };
 $('map').innerHTML=cells.map(({x,y,d},i)=>{
   const rock=walls.includes(i),bar=moves.includes(i),open=!done&&!rock&&!bar&&d<4&&i!==pos;
   const art=rock?'<path fill="#28564d" d="M-18 10L-9-5L-5 0L3-15L18 10Z"/><path fill="#739285" d="M3-15L18 10H3Z"/><path fill="#fff6df" d="M-3-4L3-15L9-4L3-7L1-4Z"/>':
    bar?'<path class="stamp" stroke="#fff1c7" stroke-width="5" d="M-9-9L9 9M9-9L-9 9"/>':
    i===pos?'<image class="stamp" href="./icons/icon.svg" x="-19" y="-19" width="38" height="38"/>':
    d===4?'<path stroke="#25493c" stroke-width="3" d="M-7 13V-13"/><path fill="#ad321f" d="M-6-13L13-6L-6 0Z"/>':'';
   return `<g transform="translate(${x} ${y})" ${open?`role="button" tabindex="0" data-i="${i}" aria-label="Заслон ${i}"`:''}><polygon points="0,-24 21,-12 21,12 0,24 -21,12 -21,-12" stroke="#bcae8a" fill="${rock?'#a8bdab':bar?'#23483f':d===4?'#f4c572':'#fff8df'}"/>${art}</g>`;
 }).join('')+`<polyline points="${path.map(i=>cells[i].x+','+cells[i].y).join(' ')}" fill="none" pointer-events="none" stroke="#cf482c" stroke-width="4" stroke-linecap="round" stroke-dasharray="1 9"/>`;
}
function place(e){
 const target=e.target.closest('[data-i]');
 if(!target)return;
 moves.push(Number(target.dataset.i));draw();
 ping($('action').textContent==='Заново'?285:680);
}
$('map').onclick=place;
$('map').onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();place(e)}};
$('undo').onclick=()=>{moves.pop();draw();ping(190)};
$('sound').onclick=()=>{sound=!sound;storage.set('sound',sound);draw();ping(420)};
draw();
createWorkshopMode({
  appName: 'Перехват',
  version: '0.1.0',
  cachePrefix: 'passwatch-',
  storageNamespace: 'pocket-works:passwatch',
  onReset() {
    storage.reset();
    location.reload();
    window.dispatchEvent(new CustomEvent('appdatareset'));
  }
});

watchConnectivity((online) => {
  document.documentElement.dataset.network = online ? 'online' : 'offline';
});
