import {flow} from './confluence.mjs'
import {render,pads,castPortraits} from './tide-art.mjs'
import {sound,unlock} from './tide-sound.mjs'
const canvas=document.querySelector('#tide-view'),root=document.querySelector('#tide'),context=canvas.getContext('2d',{alpha:false})
let u=null,previous=0,debt=0,exit,net,lastSend=0,selection='',moveId=-1,keys=new Set(),tap=-1,lastFx=0,tails=new Map(),frameID,seq=0
const slotFor=(i,n)=>[0,2,4].includes(n)?0:i
let soundPrefs
export function setTideAudio(prefs){soundPrefs=prefs}
function stop(){moveId=-1;keys.clear();tap=-1;if(u){u.move={x:0,y:0};u.held=null}}
function play(k,x){if(u.sound)sound(k,x)}
function leave(){
 if(document.fullscreenElement===root)document.exitFullscreen();stop();cancelAnimationFrame(frameID);u=null;root.hidden=true;net?.leave();net=null;exit()
}
function select(i){
 u.slot=i;u.choices=flow.offers(u.w,u.me,i);u.previews=u.choices.map(it=>{
  let m=flow.fresh(1);m.phase='fight';m.preview=true
  m.actors.forEach(a=>{a.x=180;a.spells=[a.id?flow.def(1):it.sp];a.cool=[0]})
  return m
 })
}
function preview(w){
 if(w.ticks>=216){Object.assign(w,flow.fresh(1),{phase:'fight',preview:true,actors:w.actors});for(let a of w.actors){a.cool=[0];a.cd=0;a.x=180;a.y=a.id?149:421}}
 let sp=w.actors[0].spells[0]
 if(w.ticks===8||w.ticks===117&&[0,6,7].includes(sp.f)){
  flow.emit(w,0,0,-Math.PI/2);w.actors[0].cast=16
 }
 if([1,2,3,4].includes(sp.f)&&w.ticks%47===19)flow.emit(w,1,0,Math.PI/2)
 if(sp.m.includes('return')&&w.ticks===18)w.actors[1].x+=66
 if(sp.k===2&&w.ticks===2)for(let y=158;y<312;y+=10)flow.deposit(w,{x:180,y},0,1,0)
 flow.tick(w)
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
  play(7)
 }else if(w.phase==='result'){
  play(8)
  try{localStorage.setItem('perekos:tide:last',JSON.stringify({seed:w.seed,spells:w.actors[u.me].spells,score:w.score}))}catch{}
 }
}
function choose(j){
 if(u.pending!==-1||!u.choices[j]||u.w.picked[u.me])return
 u.pending=j;u.at=u.clock;play(0)
 if(net)net.send({type:'tide-pick',slot:u.slot,index:j,stage:u.w.stage})
}
function boot(w,me,online,mages){
 stop();tails.clear();lastFx=0;debt=0;previous=0;lastSend=0;selection=''
 let audio=soundPrefs?.get()??true
 u={w,me,online,mages,clock:0,paused:false,sound:audio,low:false,held:null,move:{x:0,y:0},slot:0,previews:[],motion:new Map(),impacts:new Map(),stress:0}
 syncMode();root.hidden=false;canvas.focus({preventScroll:true});cancelAnimationFrame(frameID);frameID=requestAnimationFrame(loop)
}
export function openTide(back,mage='kindle',look){
 const mages=[mage,mage==='wire'?'cinder':'wire']
 castPortraits(mages,0,look)
 exit=back;net=null;unlock();boot(flow.fresh(Date.now()),0,false,mages)
}
export function receiveTide(view,client,back,look,rival){
 net=client;exit=back
 if(!u||!u.online||u.w.seed!==view.match.seed){
  castPortraits(view.mages,view.me,look,rival)
  boot(view.match,view.me,true,view.mages)
 }
 if(u.w.phase==='fight'&&view.phase==='fight'){
  const old=new Map([...u.w.actors,...u.w.shots].map(o=>[o.uid??-1-o.id,o]))
  for(let o of [...view.match.actors,...view.match.shots]){
   const p=old.get(o.uid??-1-o.id)
   if(p&&flowDistance(p,o)<80){o.fromX=p.displayX??p.x;o.fromY=p.displayY??p.y}
  }
 }
 u.syncTime=u.clock
 u.w=view.match;u.deadline=view.tideDeadline;u.stale=!view.opponentConnected
 seq=Math.max(seq,view.nextSeq-1);syncMode()
}
export function tideActive(){return !!u}
export function lostTide(){if(u?.online)leave()}
function bot(w){
 let [p,b]=w.actors,t=w.ticks/60
 let x=183+120*Math.sin(t*1.2)+21*Math.sin(t*4.7),y=178+55*Math.sin(t*.93)
 for(let o of w.shots)if(o.id===0&&flowDistance(o,b)<69)x+=b.x>o.x?36:-36
 return {x:Math.max(-1,Math.min(1,(x-b.x)/47)),y:Math.max(-1,Math.min(1,(y-b.y)/42)),slot:b.spells.findLastIndex((_,i)=>!b.cool[i]),aim:null}
}
function flowDistance(a,b){return Math.hypot(a.x-b.x,a.y-b.y)}
function input(){
 let key=(...v)=>+v.some(k=>keys.has(k))
 return {x:moveId>=0?u.move.x:key('KeyD','ArrowRight')-key('KeyA','ArrowLeft'),y:moveId>=0?u.move.y:key('KeyS','ArrowDown')-key('KeyW','ArrowUp'),slot:tap>=0?tap:u.held?.slot??(key('Space','Digit1')?0:key('Digit2')?1:key('Digit3')?2:-1),aim:u.held?.aim??null}
}
function step(){
 let w=u.w;u.clock+=1/60
 if(u.paused)return
 if(w.phase==='pick'){
  u.previews.forEach(preview)
  if(net&&u.pending>=0&&!w.picked[u.me]&&u.clock-u.at>1){u.at=u.clock;net.send({type:'tide-pick',slot:u.slot,index:u.pending,stage:w.stage})}
  if(!net&&u.pending>=0&&u.clock-u.at>.32){
   let slot=slotFor((w.stage+1)%Math.max(1,w.actors[1].spells.length),w.stage)
   flow.pick(w,1,slot,(w.seed%3+w.stage)%3);flow.pick(w,0,u.slot,u.pending)
  }
 }else if(!net&&w.phase==='fight'){
  flow.tick(w,[input(),bot(w)]);tap=-1
 }
 syncMode()
}
function paint(){
 let ids=new Set(),live=new Map()
 if(net){
  const t=Math.min(1,(u.clock-u.syncTime)*10)
  for(let o of [...u.w.actors,...u.w.shots])if(o.fromX!=null){
   o.displayX=o.fromX+(o.x-o.fromX)*t;o.displayY=o.fromY+(o.y-o.fromY)*t
  }
 }
 for(let o of u.w.shots){
  ids.add(o.uid)
  let tail=tails.get(o.uid)||[]
  const x=o.displayX??o.x,y=o.displayY??o.y
  if(!tail.length||flowDistance(tail.at(-1),{x,y})>2.5){
   tail.push({x,y,t:u.w.ticks})
   while(tail.length>16||tail[0].t<u.w.ticks-17)tail.shift()
  }
  live.set(o.uid,{x,y,k:o.k,th:o.f===5?Math.PI/2:o.th,r:o.r,mass:o.mass,v:o.v})
  tails.set(o.uid,tail);o.tail=tail
 }
 for(let id of tails.keys())if(!ids.has(id))tails.delete(id)
 for(let e of u.w.fx)if(e.id>lastFx){
  lastFx=e.id
  // Match confirmed impacts with the nearest approach on the preceding frame.
  if(['blast','hit','hurt','block','absorb'].includes(e.type)){
   let closest=42,source
   for(let body of u.motion.values()){
    let distance=flowDistance(body,e)+(body.k===e.k?0:14)
    if(distance<closest){closest=distance;source=body}
   }
   if(source)u.impacts.set(e.id,source)
  }
  if(e.type!=='steam')play(e.type==='cast'?[1,2,3,0,5,4,7][e.k]:e.type==='arc'?3:e.type==='block'?0:e.type==='hurt'||e.type==='blast'?6:9,e.x)
 }
 u.motion=live
 const first=u.w.fx[0]?.id??Infinity
 for(let id of u.impacts.keys())if(id<first)u.impacts.delete(id)
 u.left=Math.max(0,Math.ceil((u.deadline-Date.now())/1000))
 if(net){
  const display=o=>o.displayX==null?o:{...o,x:o.displayX,y:o.displayY}
  render(context,{...u,w:{...u.w,actors:u.w.actors.map(display),shots:u.w.shots.map(display)}})
 }else render(context,u)
}
function loop(now){
 if(!u)return
 frameID=requestAnimationFrame(loop)
 let elapsed=previous?Math.min(110,now-previous):0;previous=now
 if(document.hidden)return
 if(net&&now-lastSend>(u.w.phase==='pick'?670:108)&&u.w.phase!=='result'){
  lastSend=now
  net.send({type:'tide',seq:++seq,stage:u.w.stage,...input()});tap=-1
 }
 debt+=elapsed
 while(debt>=1000/60){debt-=1000/60;step()}
 let t=performance.now();paint()
 u.stress=Math.max(0,Math.min(48,u.stress+(performance.now()-t>14?4:-1)))
 if(u.stress>26)u.low=true
 if(!u.stress)u.low=false
}
function pause(){stop();u.paused=!u.paused}
function act(type,id,x,y){
 if(!u)return
 if(type==='up'){
  if(moveId===id){moveId=-1;u.move={x:0,y:0}}
  if(u.held?.id===id)u.held=null
  return
 }
 if(type==='down'){
  unlock();u.press={x,y,t:u.clock}
  if(u.w.phase==='result'||u.paused){
   if(y>532&&y<591&&Math.abs(x-180)<95){leave();return}
   if(u.paused){
    if(Math.abs(y-303)<32&&Math.abs(x-180)<113)pause()
    if(Math.abs(y-451)<26&&Math.abs(x-180)<95){u.sound=!u.sound;play(0);soundPrefs?.set(u.sound)}
   }else if(!net&&Math.abs(y-494)<27&&Math.abs(x-180)<113){applyLooks();boot(flow.fresh(Date.now()),0,false,u.mages)}
   return
  }
  if(u.w.phase==='pick'){
   if(y<69&&x>285){pause();return}
   if(u.pending>=0)return
   if(y>=159&&y<458&&x>=9&&x<351)choose(Math.floor((x-9)/114))
   if(y>=490&&y<595&&![0,2,4].includes(u.w.stage)){
    const count=u.w.actors[u.me].spells.length,j=Math.round((x-180)/76+(count-1)/2)
    if(j>=0&&j<count){select(j);play(9)}
   }
   return
  }
  if(y<69&&Math.abs(x-180)<27){pause();return}
  if(x<118&&y>482)moveId=id
  else{
   let slot=pads.findIndex((p,i)=>Math.hypot(x-p.x,y-p.y)<(i?35:39))
   if(u.w.actors[u.me].spells[slot]){tap=slot;u.held={id,slot,aim:null}}
  }
 }
 if(moveId===id){
  let m=Math.max(30,Math.hypot(x-62,y-560));u.move={x:(x-62)/m,y:(y-560)/m}
 }else if(u.held?.id===id){
  let p=pads[u.held.slot];u.held.aim=Math.hypot(x-p.x,y-p.y)>15?Math.atan2(y-p.y,x-p.x):null
 }
}
for(let event of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{
 if(event==='pointerdown'&&e.isTrusted)canvas.setPointerCapture(e.pointerId)
 let r=canvas.getBoundingClientRect()
 act(event==='pointerdown'?'down':event==='pointermove'?'move':'up',e.pointerId,(e.clientX-r.left)*360/r.width,(e.clientY-r.top)*640/r.height)
})
window.addEventListener('keydown',e=>{
 if(!u)return
 e.stopPropagation();if(e.code==='Tab')return
 if(e.repeat)return
 keys.add(e.code)
 if(e.code==='KeyF'){if(document.fullscreenElement)document.exitFullscreen();else root.requestFullscreen?.().catch(()=>{})}
 if(e.code==='Escape'||e.code==='KeyP'){
  if(u.paused||u.w.phase==='result')leave();else pause()
 }else if(u.paused&&e.code==='Enter')pause()
 else if(u.w.phase==='pick'&&!u.paused&&u.pending<0){
  if(/^Digit[123]$/.test(e.code))choose(+e.code.at(-1)-1)
  if(/^Arrow(Left|Right)$/.test(e.code)&&![0,2,4].includes(u.w.stage)){
   let n=u.w.actors[u.me].spells.length;select((u.slot+n+(e.code==='ArrowRight'?1:-1))%n)
  }
 }
},true)
window.addEventListener('keyup',e=>keys.delete(e.code))
document.addEventListener('visibilitychange',()=>{if(u&&document.hidden){stop();if(!net&&u.w.phase!=='result')u.paused=true}})
window.render_game_to_text=()=>JSON.stringify(u?{coordinates:'360×640, origin top left',...u.w,paused:u.paused,choices:u.choices}:null)
window.advanceTime=ms=>{if(!u||net)return;for(let j=0;j<Math.round(ms*.06);j++)step();paint()}
