import test from 'node:test';
import assert from 'node:assert/strict';
import {autoBudget,describeStop,watchQuietRound} from './quiet-round.js';

const field={DT:.25,STEPS:120,alive:u=>u.n>=1,dist:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),spec:()=>({speed:2})};
const own={id:0,side:0,x:0,y:0,n:60,cohesion:90,fatigue:0,ammo:0,order:{kind:'move',path:[{x:100,y:0}]}};
const unseen=new Proxy({side:1},{get(target,key){assert.equal(key,'side');return target[key]}});
const snapshot=(changes={},world={})=>({fog:true,vision:[[0],[]],units:[{...own,...changes},unseen],...world});

test('requires every full native tick and ignores hidden enemy condition and fire',()=>{
 const w=watchQuietRound(snapshot(),field);
 for(let i=1;i<120;i++)w.observe(snapshot({x:i*.5},{shots:[{id:101}]}),.25);
 assert.equal(w.result(),'unknown');
 w.observe(snapshot({x:60}),.25);
 assert.equal(w.result(),'quiet');
});

test('latches significant events even when a later tick looks quiet',()=>{
 for(const [change,world,reason] of [
  [{contact:1},{},'contact'],[{n:59.99},{},'loss'],[{cohesion:34.99},{},'formation'],
  [{rout:true},{},'formation'],[{order:{kind:'move',path:[]}},{},'order'],
  [{},{vision:[[0,101],[]]},'sighting'],[{},{result:'win'},'result'],
  [{},{shots:[{id:0}]},'contact']
 ]){
  const w=watchQuietRound(snapshot(),field);
  w.observe(snapshot(change,world),.25);w.observe(snapshot({x:1}),.25);
  assert.equal(w.result(),reason);
 }
});

test('fails closed without visibility or with unsupported orders',()=>{
 const w=watchQuietRound(snapshot({},{vision:null}),field);
 assert.equal(w.result(),'unknown');
 const unsupported=watchQuietRound(snapshot({order:{kind:'move',nav:true,path:[{x:100,y:0}]}}),field);
 assert.equal(unsupported.result(),'unknown');
});

test('a marked delay or persistently slow route progress blocks the next round',()=>{
 const marked=watchQuietRound(snapshot(),field);
 for(let i=1;i<=8;i++)marked.observe(snapshot({x:i*.2,delay:'terrain'}),.25);
 assert.equal(marked.result(),'delay');
 const stalled=watchQuietRound(snapshot(),field);
 for(let i=1;i<=24;i++)stalled.observe(snapshot(),.25);
 assert.equal(stalled.result(),'delay');
});

test('Astra completes a quiet round in 300 tenths of a second',()=>{
 const s=snapshot({order:{kind:'hold',path:[]}});
 const w=watchQuietRound(s,field);
 for(let i=1;i<300;i++)w.observe(s,.1);
 assert.equal(w.result(),'unknown');
 w.observe(s,.1);
 assert.equal(w.result(),'quiet');
});

test('Auto follows the remaining battle time, stopping at the last minute',()=>{
 const s=snapshot({order:{kind:'brace',path:[]}},{time:30,objective:{seconds:360}});
 assert.equal(autoBudget(s),11);
 const w=watchQuietRound(s,field);
 s.time=300;w.observe(s,.25);
 assert.equal(w.result(),'deadline');
 assert.equal(autoBudget({...s,time:360}),0);
});

test('Intermediate bends are not stops, but a new stage or the last point is',()=>{
 const order={kind:'advance',group:'a',path:[{x:10,y:0},{x:100,y:0}]};
 const s=snapshot({order,stageIndex:0,program:[{kind:'attack',target:101}]});
 const w=watchQuietRound(s,field);
 order.path.shift();
 w.observe(s,.25);
 assert.equal(w.event(),null);
 s.units[0].stageIndex++;w.observe(s,.25);
 assert.deepEqual(w.event(),{reason:'stage',unit:0,seconds:.5});
 assert.match(describeStop(w.event()),/полк №1/);
 const end=watchQuietRound(s,field);
 order.path.shift();end.observe(s,.25);
 assert.equal(end.result(),'order');
});

test('Only observed approaching enemies trigger a warning',()=>{
 const f={...field,visible:(s,side,v)=>s.vision[side].includes(v.id)};
 const s=snapshot({order:{kind:'hold',path:[]}},{vision:[[0,102],[]]});
 s.units[1]={side:1,id:101,n:5,x:20,y:0};
 s.units.push({side:1,id:102,n:50,x:121,y:0});
 const w=watchQuietRound(s,f);
 w.observe(s,.25);assert.equal(w.event(),null);
 s.units[2].x=120;w.observe(s,.25);
 assert.equal(w.result(),'approach');
});

test('Capture changes, exhaustion and morale thresholds latch even if brief',()=>{
 for(const [held,nextHeld,changes,reason] of [
  [0,.1,{},'capture'],[12,0,{},'reset'],[0,0,{fatigue:75},'fatigue'],[0,0,{morale:39},'morale']
 ]){
  const s=snapshot({morale:70},{missionProgress:{held}});
  const w=watchQuietRound(s,field);
  s.missionProgress.held=nextHeld;Object.assign(s.units[0],changes);
  w.observe(s,.1);w.observe({...s,result:'loss'},.1);
  assert.equal(w.result(),reason);
 }
});

test('Completed movements remain quiet and transient yields do not interrupt a march',()=>{
 for(const rest of [true,false]){
  const order={kind:'move',path:rest?[]:[{x:200,y:0}]};
  const s=snapshot({order});
  const w=watchQuietRound(s,field);
  for(let i=1;i<=120;i++){
   Object.assign(s.units[0],{delay:i<=20?'yield':'',x:rest?0:Math.max(0,i-20)*.5});
   w.observe(s,.25);
  }
  assert.equal(w.result(),'quiet');
 }
});

test('Astra observes ten consecutive rounds without changing orders or battle state',async()=>{
 const {createCustom,PRESETS}=await import('./custom-battle.js');
 const {resolveAstra}=await import('./astra/resolve.js');
 const armies=[PRESETS.compact,PRESETS.balanced].map(roster=>({roster,size:1,quality:'regular'}));
 let s=createCustom({armies,seed:'alder-season-15',style:'adaptive',landscape:'valley',front:'field',
  rules:'coordinated',difficulty:'commander',fog:false,objective:'time',seconds:360,campaign:false,observer:false,retinue:true});
 s.astra=true;s.aiTactics='field-v1';s.marchAssist=1;
 for(let turn=1;turn<=10;turn++){
  const auto=resolveAstra(s,{},false,{},true,true);
  if(turn===1||turn===10){
   const normal=resolveAstra(s,{},false,{},false,true);
   assert.deepEqual(auto.state,normal.state);
   assert.deepEqual(auto.orders,normal.orders);
  }
  assert.equal(auto.quietRound,turn===10?'deadline':'quiet');
  s=auto.state;
 }
 assert.equal(s.time,300);
});

test('Steady progress at woodland speed is quiet while a real terrain stall interrupts',()=>{
 const woods={...field,sample:()=>({move:.5})};
 const w=watchQuietRound(snapshot(),woods);
 for(let i=1;i<=120;i++)w.observe(snapshot({x:i*.25,delay:'terrain'}),.25);
 assert.equal(w.result(),'quiet');
 const jam=watchQuietRound(snapshot(),woods);
 for(let i=1;i<=8;i++)jam.observe(snapshot({delay:'terrain'}),.25);
 assert.equal(jam.result(),'delay');
});
