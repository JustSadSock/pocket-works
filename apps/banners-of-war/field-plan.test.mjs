import test from 'node:test';
import assert from 'node:assert/strict';
import {E} from './engine.js';
import {createCustom,PRESETS} from './custom-battle.js';
import {reviewCommand} from './command-review.js';
import {makeFieldPlan} from './field-plan.js';
import {perceive,analyze,personality,objectivePressure} from './commander.js';

const army=()=>({roster:['spear','spear','sword','pike','archer','crossbow','knight','lightHorse'],size:1,quality:'regular'});
function setup(){
 const s=createCustom({seed:'atlas1-eb5qxs5srirq3',landscape:'ridge',armies:[army(),army()],
  style:'adaptive',difficulty:'commander',front:'field',rules:'coordinated',objective:'battle',
  observer:true,campaign:false,fog:false,seconds:1800});
 s.aiTacticsBySide={1:'field-v1'};
 return s;
}
const report=(s,side=1)=>{const o=E.forState(s).command(s,side);return {orders:o,intent:o.intent}};
test('Field orders are reproducible, side-specific and leave unmarked saves unchanged',()=>{
 const s=setup(),legacy=structuredClone(s);delete legacy.aiTacticsBySide;
 const snapshot=structuredClone(s),one=report(s);
 assert.deepEqual(one,report(structuredClone(s)));
 assert.deepEqual(s,snapshot);
 assert.ok(one.intent.field);
 assert.deepEqual(report(s,0),report(legacy,0));
 assert.equal(report(legacy).intent.field,undefined);
 assert.equal(one.intent.reserve,102);
 assert.equal(one.intent.roles[102],'reserve');
 assert.notDeepEqual(one.orders[102].path.at(-1),one.orders[108].path.at(-1));
});
test('Fog hides undiscovered troops, their orders and readiness from every assignment',()=>{
 const s=setup();s.fog=true;s.vision=[[],[]];s.known=[{},{}];
 const before=report(s);
 for(const u of s.units.filter(u=>!u.side))Object.assign(u,{x:750,y:350,morale:5,fatigue:80,order:{kind:'attack',target:101}});
 assert.deepEqual(report(s),before);
 assert.equal(before.intent.observed,0);
 for(const o of Object.values(before.orders))assert.equal(o.target,undefined);
});
test('A visible enemy does not pull the keeper off a controlled objective',()=>{
 const s=setup(),u=s.units.find(u=>u.id===101);
 s.objective={kind:'zones',seconds:360,zones:[{x:u.x,y:u.y,r:120,weight:1}]};
 const {intent,orders}=report(s);
 assert.equal(intent.field.keeper,u.id);
 assert.equal(orders[u.id].kind,'brace');
 assert.equal(intent.roles[u.id],'objective');
 s.objective.zones[0].activeAt=180;
 assert.equal(report(s).intent.field.keeper,null);
});
test('Under pressure the reserve covers a separate frontage and ordinary troops keep their orders',()=>{
 const s=setup(),u=s.units.find(u=>u.id===100);
 u.contact=true;u.cohesion=47;
 for(const [i,v] of s.units.filter(v=>v.side===0).entries())Object.assign(v,{x:u.x-37,y:u.y+i*5});
 const {orders,intent}=report(s);
 assert.equal(intent.reservePurpose,'relief');assert.ok(intent.committed);
 assert.equal(orders[intent.reserve].nav,true);
 assert.ok(Math.abs(orders[intent.reserve].path.at(-1).y-u.y)>20);
 assert.equal(intent.field.crisis,100);
});
test('Cavalry avoids fresh pikes and attacks the same unit from behind on clear ground',()=>{
 const s=setup(),u=s.units.find(u=>u.id===106),v=s.units.find(u=>u.id===3);
 Object.assign(v,{x:u.x-48,y:u.y,a:0,cohesion:95});
 const F={...E.forState(s),sample:()=>({move:1,h:0,water:false,wood:false})};
 const decide=()=>{
  const p=perceive(F,s,1),b=analyze(F,p);
  return makeFieldPlan(F,p,b,{posture:'assault',objective:objectivePressure(p,b),wing:0},personality('adaptive','test')).assignments.get(u.id);
 };
 assert.notEqual(decide().kind,'charge');
 v.a=Math.PI;assert.equal(decide().kind,'charge');
 F.sample=()=>({move:1,h:0,water:false,wood:true});
 assert.notEqual(decide().kind,'charge');
});
test('A blocked centre changes the approach corridor and stalled orders reconsider it',()=>{
 const s=setup(),F={...E.forState(s),sample:(_t,x,y)=>({move:1,h:0,wood:false,water:x<765&&Math.abs(y-450)<40})};
 const p=perceive(F,s,1),b=analyze(F,p);
 const choose=()=>makeFieldPlan(F,p,b,{posture:'assault',objective:objectivePressure(p,b),wing:0},personality('adaptive','test')).memory;
 const last=choose();assert.notEqual(last.wing,0);
 p.memory={round:p.round,field:{...last,stalled:1}};p.round++;
 const next=choose();assert.equal(next.stalled,2);assert.notEqual(next.wing,last.wing);
});
test('An isolated depleted wing returns behind infantry instead of pursuing',()=>{
 const s=setup(),u=s.units.find(u=>u.id===106);
 u.x=640;u.n=Math.round(u.initial*.72);u.cohesion=75;
 const F={...E.forState(s),sample:()=>({move:1,h:0,wood:false,water:false})};
 const p=perceive(F,s,1),b=analyze(F,p);
 const task=makeFieldPlan(F,p,b,{posture:'maneuver',objective:objectivePressure(p,b),wing:1},personality('adaptive','test')).assignments.get(u.id);
 assert.equal(task.kind,'move');assert.ok(task.dest.x>u.x);
 assert.equal(task.reason,'regain infantry support');
});
test('A cohesion pause is short and does not abandon an imminent objective',()=>{
 const s=setup(),u=s.units.find(u=>u.id===100);
 u.cohesion=39;
 const first=report(s);
 assert.equal(first.orders[u.id].kind,'rally');
 assert.ok(first.intent.field.paused.includes(u.id));
 s.aiIntent={1:first.intent};s.round++;s.time+=30;
 const second=report(s);
 assert.ok(!second.intent.field.paused.includes(u.id));
 delete s.aiIntent;
 s.objective={kind:'zones',seconds:180,zones:[{x:590,y:470,r:110,weight:1}]};
 assert.ok(!report(s).intent.field.paused.includes(u.id));
});
test('Saving and restoring a plan keeps the second turn reproducible',()=>{
 const s=setup(),F=E.forState(s);
 F.planRound(s,{},true);
 s.round++;s.time+=30;
 assert.deepEqual(report(JSON.parse(JSON.stringify(s))),report(s));
});
test('A commander with no infantry still gives finite orders',()=>{
 const s=setup(),F=E.forState(s);
 s.units=s.units.filter(u=>u.side!==1||F.spec(u).horse||F.spec(u).range);
 const {orders,intent}=report(s);
 assert.equal(intent.reserve,null);
 for(const u of s.units.filter(u=>u.side===1)){
  const o=orders[u.id];assert.ok(o);
  for(const q of o.path)assert.ok(Number.isFinite(q.x)&&Number.isFinite(q.y));
 }
});
test('Territory posts extend coverage and exclude scouts, command and reserves',()=>{
 const s=setup(),F=E.forState(s);
 s.fog=true;s.vision=[[],[]];s.known=[{},{}];s.objective={kind:'territory',seconds:360};
 const {intent,orders}=report(s);
 const posts=intent.field.posts;
 assert.ok(Object.keys(posts).length>=2);
 const held=F.control(s).tiles[1];
 for(const u of s.units.filter(u=>u.side===1)){
  if(intent.roles[u.id]!=='sector'){assert.equal(posts[u.id],undefined);continue}
  assert.notEqual(u.id,intent.reserve);assert.notEqual(u.type,'guard');
  const q=posts[u.id];assert.ok(q);
  if(orders[u.id].kind==='move'){
   assert.equal(!!F.sample(s.terrain,q.x,q.y).water,false);
   assert.ok(orders[u.id].path.length);
  }
  Object.assign(u,q);
 }
 assert.ok(F.control(s).tiles[1]>held);
});
test('Territory planning uses only reported information and preserves combat assignments',()=>{
 const s=setup();s.fog=true;s.vision=[[],[]];s.known=[{},{}];
 s.objective={kind:'territory',seconds:360};
 const own=s.units.find(u=>u.id===100);own.contact=true;
 const initial=report(s);
 assert.equal(initial.intent.field.posts[100],undefined);
 for(const u of s.units.filter(u=>!u.side))Object.assign(u,{x:800,y:400,n:4,cohesion:15});
 assert.deepEqual(report(s),initial);
 s.time=359;assert.deepEqual(report(s).intent.field.posts,{});
});
test('No territory assignment can override an imminent cavalry threat',()=>{
 const s=setup(),u=s.units.find(u=>u.id===100),v=s.units.find(u=>u.id===6);
 s.objective={kind:'territory',seconds:360};
 Object.assign(v,{x:u.x-46,y:u.y});
 const {orders,intent}=report(s);
 assert.equal(orders[u.id].kind,'brace');
 assert.equal(intent.field.posts[u.id],undefined);
 assert.equal(intent.roles[u.id],'screen');
});


test('a field commander keeps a flank against a stationary line but drops it when the line moves',()=>{
 const s=createCustom({armies:[PRESETS.compact,PRESETS.balanced].map(roster=>({roster,size:1,quality:'regular'})),
  seed:'Alder',rules:'coordinated',front:'field',landscape:'dry-plain',difficulty:'commander',
  style:'aggressive',fog:false,objective:'time',seconds:360});
 s.aiTactics='field-v1';
 const turn=()=>{const {intent}=report(s);s.aiIntent={1:intent};s.time+=30;s.round++;return intent};
 assert.equal(turn().field.stationary,0);
 const next=turn();
 assert.equal(next.field.stationary,5);
 assert.ok(next.field.flankWing);
 assert.ok(Object.values(next.roles).includes('flank'));
 assert.match(reviewCommand('1',next),/Обойти край неподвижной линии/);
 assert.equal(turn().field.flankWing,next.field.flankWing);
 for(const u of s.units)if(!u.side)u.x+=40;
 const moving=turn();
 assert.equal(moving.field.flankWing,0);
 assert.equal(moving.field.stationary,0);
 s.difficulty='recruit';
 assert.equal(turn().field,undefined);
});
function crossingRace(){
 const armies=[0,1].map(()=>({roster:['spear','sword','pike','archer','knight'],size:.75,quality:'regular'}));
 const s=createCustom({seed:'atlas1-f6qyrmtaju23i',landscape:'plain',objective:'crossing',armies,
  style:'adaptive',difficulty:'grandmaster',rules:'coordinated',front:'close',fog:false,seconds:360,observer:true,campaign:false});
 s.aiTactics='field-v1';
 return s;
}
test('Objective reinforcement uses a separate approach and requires observed pressure',()=>{
 const s=crossingRace(),{intent,orders}=report(s,0);
 assert.equal(intent.reservePurpose,'objective');
 assert.ok(intent.committed);
 assert.match(reviewCommand('0',intent),/направлен к цели/);
 const support=orders[intent.reserve].path.at(-1),goal=orders[intent.field.keeper].path.at(-1);
 assert.ok(Math.hypot(support.x-goal.x,support.y-goal.y)>40);
 assert.equal(report({...s,difficulty:'captain'},0).intent.reservePurpose,'held');
 s.fog=true;s.vision=[[],[]];s.known=[{},{}];
 assert.equal(report(s,0).intent.reservePurpose,'held');
});
test('Fast wing covers an open ford but avoids an observed pike screen',()=>{
 const s=crossingRace(),z=s.objective.zones[0];
 const task=()=>report(s,0).intent.reasons[4];
 assert.equal(task(),'screen threatened objective');
 Object.assign(s.units.find(u=>u.id===102),{x:z.x+10,y:z.y,a:Math.PI,cohesion:95});
 assert.notEqual(task(),'screen threatened objective');
});

test('Grandmaster screens exposed bowmen only against visible riders',()=>{
 const s=crossingRace();
 s.objective={kind:'power',seconds:360};
 const archer=s.units.find(u=>u.id===3),horse=s.units.find(u=>u.id===104);
 Object.assign(archer,{x:290,y:400});
 Object.assign(horse,{x:290,y:535});
 const {intent}=report(s,0);
 assert.equal(intent.reservePurpose,'screen');
 assert.match(reviewCommand('0',intent),/Прикрыть стрелков от конницы/);
 s.fog=true;s.vision=[[],[]];s.known=[{},{}];
 assert.notEqual(report(s,0).intent.reservePurpose,'screen');
});
