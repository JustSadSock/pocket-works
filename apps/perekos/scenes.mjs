// Recorded control scores: only start state, sticks and keys. No animation keyframes or forced outcomes.
import {flow} from './confluence.mjs'
const {tick:advance,evolve}=flow,seed=(k,m=[])=>flow.def(k,0,m)
export const titles=['Встречные потоки','Перехват','Каменная гряда','Последние секунды','Одна искра']
export const frames=[450,456,480,972,330]
const jet=k=>evolve(seed(k),'feed'),ward=k=>evolve(seed(k),'bind'),wall=k=>evolve(seed(k),'link')
const bolt=(k,...m)=>seed(k,m)
export function create(i){
 const w=flow.fresh(4129+i)
 w.stage=11;w.phase='fight';w.ticks=flow.duration-frames[i]
 const layouts=[
 [[116,419,jet(0),ward(0),bolt(0,'fan')],[236,157,jet(1),bolt(1,'giant'),ward(1)]],
 [[141,407,bolt(0,'fan'),ward(0),jet(0)],[194,151,bolt(1,'giant'),bolt(3,'giant'),jet(1)]],
 [[174,433,bolt(4,'fan'),wall(4),jet(0)],[174,151,bolt(1,'giant'),jet(1),bolt(3,'giant')]],
 [[125,412,jet(0),ward(0),wall(4)],[222,154,jet(1),bolt(1,'fan','giant','echo'),wall(4)]],
 [[163,424,bolt(1),bolt(2),bolt(3)],[189,150,jet(0),bolt(3),bolt(0,'fan')]]
 ]
 for(const [id,[x,y,...spells]] of layouts[i].entries()){
  Object.assign(w.actors[id],{x,y,spells,cool:[0,0,0]})
 }
 w.lab.scene=i
 return w
}
const stick=(slot=-1,x=0,y=0,aim=null)=>({slot,x,y,aim})
export function commands(w){
 const {scene,t}=w.lab,[a,b]=w.actors
 const run=(s,e)=>t>=s&&t<e
 switch(scene){
 case 0:
  return [
   stick(run(23,343)?0:run(378,393)?2:-1,run(0,22)?.68:run(90,161)?.24:run(175,214)?-.38:run(349,394)?.82:0,run(146,202)?-.38:run(218,270)?-.60:0),
   stick(run(19,287)?0:run(346,370)?1:-1,run(0,19)?-.6:run(78,145)?-.33:run(199,247)?.44:run(329,374)?-.76:0,run(70,130)?.42:run(184,216)?.21:run(250,296)?-.21:0)]
 case 1:
  return [
   stick(run(26,247)?1:run(335,409)?0:-1,run(0,24)?.36:run(85,149)?-.23:run(158,209)?.28:run(339,395)?-.48:0),
   stick(run(5,10)||run(92,99)?0:run(49,56)||run(134,140)?1:run(331,391)?2:-1,run(8,34)?.75:run(57,103)?-.91:run(108,134)?-.4:run(204,246)?.96:run(350,396)?-.52:0)]
 case 2:
  return [
   stick(run(10,15)?1:run(286,388)?2:-1,run(163,184)?.28:run(202,223)?-.28:run(252,276)?.89:run(389,430)?.58:0),
   stick(run(11,18)||run(83,91)||run(155,163)?0:run(228,335)?1:-1,run(339,377)?-.65:0)]
 case 4:{
  const trait=a.spells[0].trait
  const release=trait==='bind'?259:trait==='link'?106:319
  const evade=trait==='link'&&run(178,213)
  return [
   stick(run(8,16)||run(96,release)?0:trait==='link'&&run(225,232)?1:-1,
    evade?.93:run(28,52)?.3:0,
    trait==='feed'&&run(172,241)?-.51:0),
   stick(run(12,19)?1:run(99,260)?0:-1,run(132,176)?.25:run(202,237)?-.41:0,run(127,166)?.34:0)]
 }
 default:
  return [
   stick(run(9,12)?2:run(120,351)?1:run(374,668)?0:run(712,717)?2:run(799,950)?0:-1,
    run(0,9)?.58:run(114,159)?-.43:run(222,273)?.62:run(300,347)?.57:run(380,439)?-.41:run(572,634)?.52:run(694,737)?-.74:run(792,852)?-.3:0,
    run(175,216)?-.25:run(457,500)?-.38:run(558,602)?-.36:run(676,733)?.51:run(850,910)?-.29:0),
   stick(run(5,112)?0:run(132,227)?1:run(337,340)?2:run(407,611)?0:run(642,763)?1:run(776,919)?0:-1,
    run(41,87)?-.61:run(159,214)?.9:run(243,307)?-.72:run(419,466)?.51:run(586,634)?-.43:run(709,743)?.89:run(812,868)?-.66:0,
    run(102,166)?.17:run(411,463)?.32:run(528,571)?.23:run(645,714)?-.4:run(789,840)?.26:0)]
 }
}
export function step(w,control=null){
 const keys=commands(w)
 if(control)keys[0]=control
 advance(w,keys)
 return keys
}
