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
// A courier sprints on every fourth turn in the highlands.
function advance(path,turn,sprint){
 return path.slice(Math.min(path.length-1,sprint && turn%4===0?2:1));
}
function generate(seed,tier){
 let state=seed;
 function random(){
   state=(Math.imul(state,1664525)+1013904223)>>>0;
   return state/4294967296;
 }
 const sprint=tier>=2;
 // Search only the current route. This proves a win, not global optimality.
 function solve(path,blocks,depth,limit){
   if(depth>=limit)return null;
   for(const tile of path.slice(1,-1)){
     const nextBlocks=[...blocks,tile];
     const next=route(path[0],nextBlocks);
     if(!next.length)return [tile];
     const tail=solve(advance(next,depth+1,sprint),nextBlocks,depth+1,limit);
     if(tail)return [tile,...tail];
   }
   return null;
 }
 for(let attempt=0;attempt<400;attempt++){
   const walls=ids.filter(i=>i!==30 && random()<(cells[i].d===4?.68:.26));
   const path=route(30,walls);
   if(path.length!==5)continue;
   const target=[6,8,6,8][tier]-(attempt>180?1:0);
   if(solve(path,walls,0,target-1))continue;
   const solution=solve(path,walls,0,11);
   if(solution)return {walls,solution,sprint,attempt};
 }
 if(sprint)return {"walls":[2,3,4,5,6,8,10,11,17,18,19,22,25,26,27,42,48,49,50,55,57,58,60],"solution":[13,14,36,37,45,53,54,33,52],"sprint":true,"attempt":7};
 return {walls:maps[4],solution:[6,12,9,16,24,28,51],sprint:false};
}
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
const ranges=['Предгорья','Медные скалы','Долина туманов','Белый хребет','Край ветров'];
const names=['Седловина','Северный тракт','Три сосны','Волчий зуб','Врата зимы',
 'Красный камень','Крутой склон','Медный ключ','Сухое русло','Лисья тропа',
 'Облачный лес','Старая застава','Тихий брод','Чёрные ели','Теснина',
 'Первая метель','Ледник','Снежный карниз','Северный пик','Лавина',
 'Гнездо орла','Белый шторм','Пустая башня','Зубцы','Последний рубеж'];
const saved=storage.get('routes',{});
const endless=storage.get('endless',25);
let frontier=Math.max(25,endless,level),loaded=-1,board;
function select(index){
 saved[level]=moves;
 level=index;
 moves=saved[level]||[];
 $('atlas').close();
 draw();
}
$('choose').onclick=()=>{
 $('list').replaceChildren();
 for(let n=0;n<=25;n++){
   const i=n===25?frontier:n;
   if(n%5===0){
     const title=document.createElement('h3');
     title.textContent=ranges[n/5]||'Свободная экспедиция';
     $('list').append(title);
   }
   const b=document.createElement('button');
   b.textContent=n===25?'∞  Перевал '+(i-24):(n+1)+'  '+names[n]+(best[i]?'   ★ '+best[i]:'');
   b.classList.toggle('current',i===level);
   b.onclick=()=>select(i);
   $('list').append(b);
 }
 $('atlas').showModal();
 $('list').querySelector('.current')?.scrollIntoView({block:'center'});
};
$('close').onclick=()=>$('atlas').close();
function draw(){
 if(loaded!==level){
   board=level<5?{walls:maps[level],sprint:false}:generate(Math.imul(level+1,2654435761),Math.min(3,Math.floor(level/5)-1));
   loaded=level;
 }
 const {walls,sprint}=board,blocks=[...walls];
 let pos=30,path=route(pos,blocks);
 moves.forEach((move,k)=>{
   blocks.push(move);
   path=route(pos,blocks);
   if(path.length){path=advance(path,k+1,sprint);pos=path[0]}
 });
 const win=!path.length,lost=path.length===1,done=win||lost;
 if(win)best[level]=Math.min(best[level]||Infinity,moves.length);
 saved[level]=moves;
 storage.set('routes',saved);
 storage.set('endless',frontier);
 storage.set('game',{level,moves,best});
 document.body.dataset.zone=Math.min(4,Math.floor(level/5));
 $('level').textContent=level<25?ranges[Math.floor(level/5)]+'  /  '+(level+1)+' из 25':'Экспедиция  /  '+(level-24);
 $('title').textContent=level===0?'Перехват':names[level]||'За облаками';
 const rush=sprint&&moves.length%4===3;
 $('note').classList.toggle('alert',!done&&rush);
 $('note').textContent=win?(level===24?'Рубеж взят! Впереди бесконечная экспедиция.':'Гонец в ловушке. Перевал твой!'):lost?'Гонец ушёл. Отмени ход или начни заново.':rush?'Рывок! Сейчас гонец пройдёт две клетки.':sprint?'Каждый 4-й ход — рывок на две клетки. До рывка · '+(4-moves.length%4):'Закрой путь ко всем флагам. Один заслон на светлой клетке — один шаг гонца.';
 $('stats').textContent='Ходы  '+moves.length+(best[level]?'  ★ '+best[level]:'');
 $('undo').disabled=!moves.length;
 $('action').textContent=win?'Дальше →':'Заново';
 $('action').disabled=!moves.length;
 $('sound').textContent=sound?'Звук вкл':'Звук выкл';
 $('action').onclick=()=>{
   if(!done&&!confirm('Начать этот перевал заново?'))return;
   if(win){
     if(level>=25){delete saved[level];delete best[level];frontier=level+1}
     else saved[level]=[];
     level++;
     moves=saved[level]||[];draw();return;
   }
   moves=[];draw();
 };
 const hex='0,-24 21,-12 21,12 0,24 -21,12 -21,-12';
 const point=i=>cells[i].x+','+cells[i].y;
 const routeLine=path.length>1?`<polyline points="${path.map(point).join(' ')}" fill="none" stroke="#b43920" stroke-width="4" stroke-linecap="round" stroke-dasharray="1 8"/>`:'';
 const ground=[],marks=[];
 cells.forEach(({x,y,d},i)=>{
   const rock=walls.includes(i),bar=moves.includes(i),open=!done&&!rock&&!bar&&d<4&&i!==pos;
   const translate='translate('+x+' '+y+')';
   const fill=rock?'var(--rock)':bar?'#214940':d===4?'#fac66b':i%3?'#fff3cc':'#fae9bd';
   ground.push(`<g transform="${translate}" ${open?`role="button" tabindex="0" data-i="${i}" aria-label="Заслон ${i}"`:''}><polygon points="${hex}" fill="${fill}" stroke="#6d654b" stroke-width=".65"/></g>`);
   const mark=i===pos?'<circle r="19" fill="#fff2be" stroke="#8b301b" stroke-width="2"/><image href="./icons/icon.svg" x="-16" y="-16" width="32" height="32"/>':
    rock?'<use href="#'+((i+level)%4?'peak':'wood')+'"/>':
    bar?'<use href="#gate"/>':d===4?'<use href="#flag"/>':'';
   if(mark)marks.push(`<g transform="${translate}"><g class="${i===moves.at(-1)||i===pos?'stamp':''}">${mark}</g></g>`);
 });
 $('tiles').innerHTML=ground.join('')+'<g pointer-events="none">'+routeLine+marks.join('')+'</g>';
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
  version: '0.2.0',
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
