import {sampleFlight,flightFrame} from './tide-traces.mjs'
import {flow} from './confluence.mjs'
import {present} from './tide-ui.mjs'
import {castPortraits} from './tide-art.mjs'
import {create,step as rehearse} from './scenes.mjs'
import {makeFork} from './fork.mjs'
import {sound,unlock,beginSound,emitSounds,flush,silence} from './tide-sound.mjs'
const canvas=document.querySelector('#tide-view'),root=document.querySelector('#tide'),context=canvas.getContext('2d',{alpha:false})
let u=null,previous=0,debt=0,exit,net,lastSend=0,selection='',moveId=-1,keys=new Set(),tap=-1,frameID,seq=0
const slotFor=(i,n)=>[0,2,4].includes(n)?0:i
let soundPrefs
export function setTideAudio(prefs){soundPrefs=prefs}
function stop(){moveId=-1;keys.clear();tap=-1;if(u){u.move={x:0,y:0};u.held=null}}
function play(k,x){if(u.sound)sound(k,x)}
function leave(){
 if(document.fullscreenElement===root)document.exitFullscreen();stop();beginSound(null);cancelAnimationFrame(frameID);cancelQuit();u=null;root.hidden=true;net?.leave();net=null;exit()
}
function select(i){
 u.slot=i;u.choices=flow.offers(u.w,u.me,i);u.previews=u.choices.map(it=>{
  let m=flow.fresh(1);m.phase='fight';m.preview=true
  m.actors.forEach(a=>{a.x=180;a.spells=[a.id?flow.def(1):it.sp];a.cool=[0]})
  if(it.sp.trait==='feed')m.actors[1].spells=[flow.evolve(flow.def(it.sp.k===1?0:1),'feed')]
  return m
 })
}
function preview(w){
 if(w.ticks>=238){
  const spells=w.actors.map(a=>a.spells)
  Object.assign(w,flow.fresh(1),{phase:'fight',preview:true})
  w.actors.forEach((a,i)=>{a.x=180;a.spells=spells[i];a.cool=[0]})
 }
 const sp=w.actors[0].spells[0],arc=sp.k===2&&sp.f===0
 if(sp.trait){
  const t=w.ticks,jet=sp.trait==='feed'
  flow.tick(w,[
   {slot:t>=8&&t<(jet?179:sp.trait==='bind'?148:12)?0:-1,x:0,y:jet&&t>76&&t<128?-.6:0},
   {slot:t>=(jet?20:9)&&t<162?0:-1,x:0,y:0}
  ])
  sampleFlight(w);return
 }
 const water=arc&&w.ticks===5
 // Lay a real conducting trail. The other mage has to walk out of a returning bolt.
 if(water){w.actors[1].spells=[flow.def(0)];flow.emit(w,1,0,Math.PI/2)}
 if(w.ticks===(arc?46:8)||w.ticks===127&&[0,6,7].includes(sp.f))flow.emit(w,0,0,-Math.PI/2)
 if([1,2,3,4].includes(sp.f)&&w.ticks%58===19)flow.emit(w,1,0,Math.PI/2)
 const dodge=sp.m.includes('return')&&w.ticks>17&&w.ticks<49
 flow.tick(w,[undefined,{x:dodge?1:0,y:0,slot:-1}])
 sampleFlight(w)
}
// Late Pocket ID responses may replace a portrait at a choice, never during a volley.
export function refreshTideLooks(own,rival){
 if(!u)return
 u.nextLooks=[own,u.online?rival:undefined]
 if(u.w.phase==='pick')applyLooks()
}
function applyLooks(){
 if(!u.nextLooks)return
 castPortraits(u.mages,u.me,...u.nextLooks)
 u.nextLooks=null
}
function syncMode(){
 const w=u.w,stamp=w.phase+':'+w.stage
 if(stamp===selection)return
 selection=stamp;stop();u.pending=-1;u.since=u.clock
 if(w.phase==='pick'){
  applyLooks()
  select(slotFor(w.stage%Math.max(1,w.actors[u.me].spells.length),w.stage))
 }else if(w.phase==='result'){
  u.paused=false;cancelQuit()
  try{localStorage.setItem('perekos:tide:last',JSON.stringify({seed:w.seed,spells:w.actors[u.me].spells,score:w.score}))}catch{}
 }
}
function choose(j){
 if(u.training?.fork){
  u.training.auto=false;u.training.fork.choose(j);play(0);return
 }
 if(u.pending!==-1||!u.choices[j]||u.w.picked[u.me])return
 u.pending=j;u.at=u.clock;play(0)
 if(net)net.send({type:'tide-pick',slot:u.slot,index:j,stage:u.w.stage})
}
function boot(w,me,online,mages){
 stop();cancelQuit();beginSound(w.seed);debt=0;previous=0;lastSend=0;selection=''
 let audio=soundPrefs?.get()??true
 u={w,me,online,mages,clock:0,paused:false,sound:audio,low:false,held:null,move:{x:0,y:0},slot:0,previews:[],stress:0}
 syncMode();root.hidden=false;cancelAnimationFrame(frameID);frameID=requestAnimationFrame(loop)
}
export function openTide(back,mage='kindle',look){
 const mages=[mage,mage==='wire'?'cinder':'wire']
 castPortraits(mages,0,look)
 exit=back;net=null;unlock();boot(flow.fresh(Date.now()),0,false,mages)
}
function practice(index,auto,mages){
 const fork=index===4?makeFork():null
 boot(fork?.w||create(index),0,false,mages)
 u.training={index,auto,fork}
}
export function openPractice(back,mage,look,index,auto){
 const mages=[mage,mage==='wire'?'cinder':'wire']
 castPortraits(mages,0,look)
 exit=back;net=null;unlock();practice(index,auto,mages)
}
export function receiveTide(view,client,back,look,rival){
 net=client;exit=back
 if(!u||!u.online||u.w.seed!==view.match.seed){
  seq=0
  castPortraits(view.mages,view.me,look,rival)
  boot(view.match,view.me,true,view.mages)
 }
 if(view.phase==='fight')sampleFlight(view.match,u.w)
 u.syncTime=u.clock
 u.w=view.match;u.deadline=view.tideDeadline;u.stale=!view.opponentConnected
 u.abandoned=view.seats.filter(Boolean).length!==2
 u.rematch=!u.abandoned&&view.host===view.seats[view.me]
 seq=Math.max(seq,view.nextSeq-1);syncMode()
}
export function tideActive(){return !!u}
export function lostTide(){if(u?.online)leave()}
function bot(w){
 let [p,b]=w.actors,t=w.ticks/60
 let x=183+120*Math.sin(t*1.2)+21*Math.sin(t*4.7),y=178+55*Math.sin(t*.93)
 for(let o of w.shots)if(o.id===0&&flowDistance(o,b)<69)x+=b.x>o.x?36:-36
 const arc=w.lab?.arcs[1],jet=w.lab?.jets[1]
 let slot=b.spells.findLastIndex((_,i)=>!b.cool[i])
 if(arc)slot=arc.stock.length>=2||arc.age>=103?-1:arc.slot
 else if(jet&&!jet.off)slot=jet.age>=150?-1:jet.slot
 return {x:Math.max(-1,Math.min(1,(x-b.x)/47)),y:Math.max(-1,Math.min(1,(y-b.y)/42)),slot,aim:null}
}
function flowDistance(a,b){return Math.hypot(a.x-b.x,a.y-b.y)}
function input(){
 let key=(...v)=>+v.some(k=>keys.has(k))
 return {x:moveId>=0?u.move.x:key('KeyD','ArrowRight')-key('KeyA','ArrowLeft'),y:moveId>=0?u.move.y:key('KeyS','ArrowDown')-key('KeyW','ArrowUp'),slot:tap>=0?tap:u.held?.slot??(key('Space','Digit1')?0:key('Digit2')?1:key('Digit3')?2:-1),aim:u.held?.aim??null}
}
function step(){
 let w=u.w
 if(u.paused&&!net)return
 u.clock+=1/60
 if(u.paused)return
 if(u.training){
  if(w.phase!=='result'){
   const {auto,fork}=u.training,control=auto?null:input()
   u.used=fork?fork.tick(auto,control):rehearse(w,control)[0]
   if(fork)u.w=fork.w
   tap=-1
   if(u.w.phase==='fight')sampleFlight(u.w)
   if(w.phase!==u.w.phase||u.w.phase!=='fight')stop()
  }
 }else if(w.phase==='pick'){
  u.previews.forEach(preview)
  if(net&&u.pending>=0&&!w.picked[u.me]&&u.clock-u.at>1){u.at=u.clock;net.send({type:'tide-pick',slot:u.slot,index:u.pending,stage:w.stage})}
  if(!net&&u.pending>=0&&u.clock-u.at>.32){
   let slot=slotFor((w.stage+1)%Math.max(1,w.actors[1].spells.length),w.stage)
   flow.pick(w,1,slot,w.stage===1?0:(w.seed%3+w.stage)%3);flow.pick(w,0,u.slot,u.pending)
  }
 }else if(!net&&w.phase==='fight'){
  flow.tick(w,[input(),bot(w)]);sampleFlight(w);tap=-1
 }
 if(!u.training)syncMode()
 if(u.sound)emitSounds(u.w)
}
function paint(blend=1){
 u.left=Math.max(0,Math.ceil((u.deadline-Date.now())/1000))
 const alpha=net?Math.min(1,(u.clock-u.syncTime)*10):u.paused?1:blend
 const w=u.w.phase==='fight'?flightFrame(u.w,alpha):u.w
 const previews=w.phase==='pick'?u.previews.map(p=>flightFrame(p,u.paused?1:blend)):u.previews
 const display=u.training?.auto&&u.used?{move:u.used,held:u.used}:{}
 present(context,{...u,w,previews,disconnected:net&&!net.connected,...display,...u.training?.fork?.draft})
}
function loop(now){
 if(!u)return
 frameID=requestAnimationFrame(loop)
 let elapsed=previous?Math.min(110,now-previous):0;previous=now
 if(document.hidden||u.paused&&!net)return
 if(net&&now-lastSend>(u.w.phase==='pick'?670:108)&&u.w.phase!=='result'){
  lastSend=now
  net.send({type:'tide',seq:++seq,stage:u.w.stage,...input()});tap=-1
 }
 debt+=elapsed
 while(debt>=1000/60){debt-=1000/60;step()}
 flush()
 let t=performance.now();paint(debt*.06)
 u.stress=Math.max(0,Math.min(48,u.stress+(performance.now()-t>14?4:-1)))
 if(u.stress>26)u.low=true
 if(!u.stress)u.low=false
}

const $=id=>document.getElementById(id)
let quitToLauncher=false
function pause(){
 if(!u||u.w.phase==='result')return
 stop();u.paused=!u.paused;previous=0
 if(u.paused)silence()
 else if(u.sound)unlock()
 paint()
 if(!u.paused&&u.w.phase==='fight')canvas.focus({preventScroll:true})
}
function cancelQuit(){
 $('confirm').hidden=true;root.inert=false
}
function quit(toLauncher=false){
 if(!u)return
 if(u.training||u.w.phase==='result'||!u.online&&!u.w.stage){
  leave()
  if(toLauncher)location.assign('../../')
  return
 }
 quitToLauncher=toLauncher
 $('warning').textContent=net?'Победа достанется другу.':'Текущая партия закончится.'
 root.inert=true;$('confirm').hidden=false;$('quit-no').focus()
}
$('quit-yes').onclick=()=>{
 leave()
 if(quitToLauncher)location.assign('../../')
}
$('quit-no').onclick=()=>{cancelQuit();$('resume').focus()}
$('to-menu').onclick=()=>quit()
$('pause').querySelector('a').onclick=e=>{e.preventDefault();quit(true)}
for(const name of ['resume','pause-btn','draft-pause'])$(name).onclick=pause
$('pause-audio').onclick=()=>{
 unlock();u.sound=!u.sound;soundPrefs.set(u.sound);if(!u.sound)silence();play(0);paint()
}
$('replay').onclick=()=>{
 if(u.training)practice(u.training.index,false,u.mages)
 else if(net)net.send({type:'rematch',gameMode:'confluence'})
 else{applyLooks();boot(flow.fresh(Date.now()),0,false,u.mages)}
}
$('choices').onclick=e=>{
 const key=e.target.closest('button')
 if(key&&!u.paused){unlock();choose(+key.dataset.index)}
}
$('target').onclick=e=>{
 const key=e.target.closest('button')
 if(key&&!u.training&&u.pending<0&&!u.paused){
  const index=+key.dataset.index
  select(index);play(9);paint()
  $('target').querySelector('[aria-pressed=true]')?.focus({preventScroll:true})
 }
}
// Track each thumb separately. All distances here are local CSS pixels.
function bind(surface,move){
 const update=event=>{
  if(!u)return
  const {pointerId:id,clientX:x,clientY:y}=event
  if(move&&moveId===id){
   const r=surface.getBoundingClientRect(),dx=x-r.x-r.width/2,dy=y-r.y-r.height/2
   const d=Math.max(r.width*.29,Math.hypot(dx,dy))
   u.move={x:dx/d,y:dy/d}
  }else if(!move&&u.held?.id===id){
   const dx=x-u.held.x,dy=y-u.held.y
   u.held.aim=Math.hypot(dx,dy)>10?Math.atan2(dy,dx):null
  }
 }
 surface.addEventListener('pointerdown',e=>{
  if(!u||u.w.phase!=='fight'||u.paused||e.button!==0)return
  if(move){
   if(moveId>=0)return
   moveId=e.pointerId
  }else{
   const key=e.target.closest('button')
   if(!key||key.disabled||u.held)return
   tap=+key.dataset.index
   u.held={id:e.pointerId,slot:tap,x:e.clientX,y:e.clientY,aim:null}
  }
  if(u.training)u.training.auto=false
  if(e.isTrusted)surface.setPointerCapture(e.pointerId)
  unlock();update(e)
 })
 surface.addEventListener('pointermove',update)
 for(const name of ['pointercancel','pointerup','lostpointercapture'])surface.addEventListener(name,e=>{
  if(!u)return
  if(moveId===e.pointerId){moveId=-1;u.move={x:0,y:0}}
  if(u.held?.id===e.pointerId){
   if(name==='pointercancel')tap=-1
   u.held=null
  }
 })
}
bind($('stick'),true);bind($('spells'),false)
$('spells').addEventListener('click',e=>{
 const key=e.target.closest('button')
 if(!e.detail&&key&&!key.disabled&&u&&!u.paused){
  if(u.training)u.training.auto=false
  tap=+key.dataset.index
 }
})
let lastBounds=''
new ResizeObserver(([entry])=>{
 const {width,height}=entry.contentRect
 const bounds=width+'x'+height
 if(u&&lastBounds!==bounds&&lastBounds!=='0x0')stop()
 lastBounds=bounds
}).observe(root)
window.addEventListener('blur',stop)
window.addEventListener('keydown',e=>{
 if(!u||e.repeat||document.querySelector('.workshop-mode.is-open'))return
 if(!$('confirm').hidden){
  if(e.code==='Escape')$('quit-no').click()
  return
 }
 if(e.code==='KeyF'){if(document.fullscreenElement)document.exitFullscreen();else root.requestFullscreen?.().catch(()=>{})}
 if(e.code==='Escape'||e.code==='KeyP'){
  if(u.w.phase==='result')leave()
  else pause()
  return
 }
 if(u.paused||u.w.phase==='result'||e.code==='Tab')return
 if(u.w.phase==='pick'&&u.pending<0){
  if(/^Digit[123]$/.test(e.code))choose(+e.code.at(-1)-1)
  if(!u.training&&/^Arrow(Left|Right)$/.test(e.code)&&![0,2,4].includes(u.w.stage)){
   const n=u.w.actors[u.me].spells.length
   select((u.slot+n+(e.code==='ArrowRight'?1:-1))%n)
  }
 }else if(u.w.phase==='fight'){
  if(e.code==='Space'&&e.target.closest('#battle button:focus-visible'))return
  if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault()
  if(u.training&&/^(Space|Digit[123]|Arrow.+|Key[ASDW])$/.test(e.code))u.training.auto=false
  keys.add(e.code)
 }
})
window.addEventListener('keyup',e=>keys.delete(e.code))
document.addEventListener('visibilitychange',()=>{
 if(u&&document.hidden){stop();if(!net&&!u.paused&&u.w.phase!=='result')pause()}
})
window.render_game_to_text=()=>JSON.stringify(u?{coordinates:'360 wide, visible y=62..502, origin top left',...u.w,paused:u.paused,choices:u.training?.fork?.draft.choices||u.choices,slot:u.slot,me:u.me,move:u.move,held:u.held}:{
 phase:document.querySelector('#app').dataset.screen
})
window.advanceTime=ms=>{if(!u||net)return;for(let j=0;j<Math.round(ms*.06);j++)step();flush();paint()}
