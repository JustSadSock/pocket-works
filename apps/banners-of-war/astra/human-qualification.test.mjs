import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './scenarios.mjs';
import {resolveAstra} from './resolve.js';
import {friendlyPriority} from './contact.js';
import {createPhysiology,fatigueStep,personalFatigue,savePhysiology,restorePhysiology,exhaustionLoad,fatigueVulnerability} from './physiology.js';
import {createRotation,reliefScore,saveRotation,restoreRotation,corridorYield,readyReliefScore,reserveVelocity,saveReserve,restoreReserve} from './rotation.js';
import {createHuman,beginHumanTick,updateHumanNerve,isFleeing,susceptibility,saveHuman,restoreHuman,defensiveWithdrawal} from './human-factor.js';
import {crossingGeometry} from './friendly-traffic.js';
import {createReorganization,reassignIfBetter,updateReorganization,saveReorganization,restoreReorganization,extractionDirection} from './reorganization.js';
import {E} from '../engine.js';
import {distanceRect} from '../croft-layout.js';
import {muster,checkpoint,reformLayout,reverseSlots} from './state.js';
import {balanceDose,createBalance,updateBalance,saveBalance,restoreBalance} from './balance.js';

const pct=(v,p)=>{const a=[...v].sort((x,y)=>x-y);return a[Math.min(a.length-1,Math.floor(p*(a.length-1)))]??0};
const round=x=>Math.round(x*1000)/1000;
function measure({result,profile}){
 const {trace,state}=result,{actors,data,hz}=trace,n=actors.length,stride=n*5;
 let overlaps=0,peak=0,deep=0,maxStep=0,connected=0,groups=0,meanLinks=0,linkSamples=0;
 for(let base=0;base<data.length;base+=stride){
  const buckets=new Map(),parent=new Int32Array(n).fill(-1),sizes=new Int32Array(n),alive=new Map();
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}return i};
  let frameOverlap=0;
  for(let i=0;i<n;i++){
   const p=base+5*i,x=data[p],y=data[p+1],pose=data[p+3];
   if(pose===6||pose===11)continue;
   assert.ok(pose<=16);
   if(base>0)maxStep=Math.max(maxStep,Math.hypot(x-data[p-stride],y-data[p+1-stride])/20);
   parent[i]=i;sizes[i]=1;
   const id=actors[i].id;
   alive.set(id,(alive.get(id)||0)+1);
   const cx=Math.floor(x/50),cy=Math.floor(y/50);
   for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
    for(const j of buckets.get((cx+dx)+16384*(cy+dy))??[]){
     const q=base+5*j,d2=(x-data[q])**2+(y-data[q+1])**2;
     if(d2<64)deep++;
     if(d2<(0.94*15)**2)frameOverlap++;
     if(actors[j].id!==id||d2>2500)continue;
     meanLinks+=2;
     const a=root(i),b=root(j);if(a!==b){parent[b]=a;sizes[a]+=sizes[b]}
    }
   }
   linkSamples++;
   const key=cx+16384*cy;
   if(!buckets.has(key))buckets.set(key,[]);
   buckets.get(key).push(i);
  }
  overlaps+=frameOverlap;peak=Math.max(peak,frameOverlap);
  const largest=new Map();
  for(let i=0;i<n;i++)if(parent[i]===i)largest.set(actors[i].id,Math.max(largest.get(actors[i].id)||0,sizes[i]));
  for(const [id,count] of alive){connected+=(largest.get(id)||0)/count;groups++}
 }
 const {tickMs,physics,perception,motion,formation}=profile;
 return {n,hz,seconds:state.time-trace.start,overlaps,peak,deep,maxStep:round(maxStep),
  connected:round(connected/Math.max(1,groups)),meanLinks:round(meanLinks/Math.max(1,linkSamples)),
  survivors:state.units.map(u=>({id:u.id,n:u.n,cohesion:round(u.cohesion),rout:!!u.rout})),
  tickP50:round(pct(tickMs,.5)),tickP95:round(pct(tickMs,.95)),tickP99:round(pct(tickMs,.99)),
  longTicks:tickMs.filter(t=>t>50).length,physics:round(physics),perception:round(perception),motion:round(motion),formation};
}

function safety(m){
 assert.equal(m.deep,0,'Serious overlap');
 assert.ok(m.peak<m.n*.01,'Body stacking');
 assert.ok(m.maxStep<1.6,'Excessive displacement');
}

function qualificationPacket(seed,regiments){
 const p=fixture('mass',seed);p.observer=false;
 const sides=[0,1].map(side=>p.before.units.filter(u=>u.side===side&&u.type==='militia').slice(0,regiments));
 assert.equal(sides[0].length,regiments);assert.equal(sides[1].length,regiments);
 p.before.units=sides.flat();
 for(let side=0;side<2;side++)for(let k=0;k<regiments;k++){
  const u=sides[side][k];
  Object.assign(u,{x:500+(side?12:-12),y:180+k*42,a:side?Math.PI:0,form:'shield',cols:12});
  p.orders[u.id]={kind:'attack',target:sides[1-side][k].id,path:[]};
 }
 return p;
}

function qualificationSummary(p,q){
 const {result,profile:v}=q,state=result.state;
 return {seconds:round(state.time-p.before.time),n:p.before.units.reduce((s,u)=>s+u.initial,0),
  live:state.units.reduce((s,u)=>s+u.n,0),meleeHits:v.meleeHits,
  combatSeconds:round(state.units.reduce((s,u)=>s+(u.combatSeconds||0),0)),
  physics:round(v.physics),perception:round(v.perception),navigation:round(v.navigation),motion:round(v.motion),summary:round(v.summary),
  p50:round(pct(v.tickMs,.5)),p95:round(pct(v.tickMs,.95)),p99:round(pct(v.tickMs,.99)),
  long50:v.tickMs.filter(t=>t>50).length,long100:v.tickMs.filter(t=>t>100).length,
  packedChars:state.astra.packed.length,balanceChars:state.astra.balanceV1?.packed?.length??0,
  reorganizationChars:state.astra.reorganizationV1?JSON.stringify(state.astra.reorganizationV1).length:0,
  restoredBalance:v.restoredBalance,formation:v.formation,pressure:v.pressure,balance:v.balance,
  flow:v.friendlyFlow,reorganization:v.reorganization,stats:result.stats};
}

function fatigueAudit(q){
 const b=muster(q.result.state,E.forState(q.result.state));
 b.physiology=createPhysiology(b);assert.ok(restorePhysiology(b,q.result.state.astra.physiologyV1));
 for(const g of b.groups){
  let n=0,sum=0;
  for(let i=g.start;i<g.end;i++)if(b.hp[i]){n++;sum+=b.physiology.fatigue[i]}
  if(n&&!g.u.escaped)assert.ok(Math.abs(sum/n-g.u.fatigue)<1e-5,'Group fatigue not an aggregate of survivors');
 }
 return b;
}

function fearTimeline(q,id){
 const rows=q.profile.humanTimeline.filter(r=>r.id===id);
 let peak=0,maxFraction=0,first=null,last=null,groupRout=null;
 for(let i=0;i<rows.length;i++){
  const r=rows[i],prev=rows[i-1]?.effective??0;
  peak=Math.max(peak,r.effective);
  maxFraction=Math.max(maxFraction,(r.effective-prev)/Math.max(1,r.n));
  if(r.effective>0&&first===null)first=r.tick;
  if(r.rout&&groupRout===null)groupRout=r.tick;
  if(r.effective>0)last=r.tick;
 }
 return {peak,maxFraction:round(maxFraction),first,last,groupRout,final:rows.at(-1),samples:rows.filter((r,i)=>i%10===0).map(r=>[r.tick,r.n,r.personal,r.effective,r.rout])};
}

function regroupPlay(p,enabled){
 const packet=structuredClone(p),profile={livingFormations:'extraction',humanFactor:'defensivePanic',physiology:'reserveRelief',adaptiveTurn:true,exhaustion:true,regrouping:enabled,measureTicks:true,measureMelee:true,measureHumanTimeline:true};
 return {result:resolveAstra(packet.before,packet.orders,packet.observer,profile),profile};
}

function regroupFixture(seed){
 const p=turnFixture(seed,Math.PI,true);
 const u=p.before.units.find(q=>q.id===0);
 u.morale=24;u.cohesion=28;u.fatigue=50;
 const b=muster(p.before,E.forState(p.before)),g=b.groups.find(q=>q.u.id===0);
 // Preserve initial nonpenetration. Expand both axes before perturbing
 // positions; an unconstrained sinusoidal displacement had seeded
 // exactly 10/8 deep overlaps into the first replay sample.
 for(let i=g.start;i<g.end;i++){
  const x=b.x[i]-u.x,y=b.y[i]-u.y;
  b.x[i]=u.x+1.65*x+.25*y+.20*Math.sin(i*2.39996323);
  b.y[i]=u.y+1.55*y+.20*Math.cos(i*1.61803399);
  b.nerve[i]=24;b.panic[i]=i%5===0?2.6:0;
 }
 // Independently assert the geometry of every live actor in the initial
 // checkpoint, including both reserves. Do not skip the first frame.
 let min=Infinity;
 for(let i=0;i<b.count;i++)if(b.hp[i])for(let k=0;k<i;k++)if(b.hp[k])
  min=Math.min(min,Math.hypot(b.x[i]-b.x[k],b.y[i]-b.y[k]));
 assert.ok(min>=.94,'Fixture begins with intersecting actors: '+min);
 p.before.astra=checkpoint(b,93212+seed,[]);
 return p;
}

function turnFixture(seed,angle,routed=false){
 const p=fixture('redirect',seed);delete p.before.terrain.crofts;
 const u=p.before.units.find(u=>u.side===0),v=p.before.units.find(u=>u.side===1);
 Object.assign(u,{x:400,y:450,a:0,form:'block',cols:10,morale:90,cohesion:100,fatigue:0});
 Object.assign(v,{x:800,y:750,a:Math.PI});
 p.orders[u.id]={kind:'move',path:[{x:u.x+80*Math.cos(angle),y:u.y+80*Math.sin(angle)}]};
 p.orders[v.id]={kind:'hold',path:[]};
 if(routed){
  u.rout=true;u.routedAt=p.before.time;u.morale=15;u.cohesion=42;
  // A distant intact reserve prevents automatic victory at 5s.
  const reserve=structuredClone(fixture('rout',seed).before.units.find(q=>q.id===1));
  Object.assign(reserve,{x:200,y:200,a:0,morale:100,cohesion:100});
  p.before.units.push(reserve);p.orders[reserve.id]={kind:'hold',path:[]};
 }
 return p;
}

function turnMotion(q,id,axis=0,from=0){
 const {trace}=q.result,{actors,data,hz}=trace,n=actors.length,stride=n*5;
 let lateral=0,forward=0,net=0,path=0,samples=0;
 const ca=Math.cos(axis),sa=Math.sin(axis),first=Math.min(data.length/stride-1,Math.round(from*hz));
 for(let i=0;i<n;i++)if(actors[i].id===id){
  const p0=first*stride+i*5;
  if([6,11].includes(data[p0+3]))continue;
  let last=p0;
  for(let p=p0+stride;p<data.length;p+=stride){
   if([6,11].includes(data[p+3]))break;
   const dx=(data[p]-data[last])/20,dy=(data[p+1]-data[last+1])/20;
   lateral+=Math.abs(-dx*sa+dy*ca);forward+=dx*ca+dy*sa;path+=Math.hypot(dx,dy);last=p;
  }
  net+=Math.hypot(data[last]-data[p0],data[last+1]-data[p0+1])/20;samples++;
 }
 return {lateral:lateral/Math.max(1,samples),forward:forward/Math.max(1,samples),path:path/Math.max(1,samples),net:net/Math.max(1,samples),samples};
}
function full(packet,mode,headless=false){
 const p=structuredClone(packet),profile={livingFormations:'extraction',measureTicks:true,measureMelee:true,...(mode==='VI'?{humanFactor:'defensivePanic',physiology:'reserveRelief',adaptiveTurn:true,exhaustion:true,regrouping:true,measureHumanTimeline:true}:{})};
 return {result:resolveAstra(p.before,p.orders,p.observer,profile,false,headless),profile};
}
function finite(q){
 assert.ok(q.result.state.units.every(u=>[u.x,u.y,u.n,u.morale,u.cohesion,u.fatigue].every(Number.isFinite)));
 assert.ok(q.profile.tickMs.every(Number.isFinite));
}
function audit(p,q){
 finite(q);const m=measure(q);safety(m);fatigueAudit(q);
 assert.ok(m.tickP95<100,'Physics p95 exceeds native 100ms tick budget');
 return m;
}
function summary(p,q){
 const v=qualificationSummary(p,q);
 return {...v,human:q.profile.human,rotation:q.profile.rotation,turning:q.profile.turning,exhaustion:q.profile.exhaustionSummary,regrouping:q.profile.regroupingSummary,
 checkpointChars:JSON.stringify(q.result.state.astra).length};
}
for(const [seed,count] of [[14,6],[15,12]])test('VI qualification paired full stack mass '+count*2+' regiments',()=>{
 const p=qualificationPacket(seed,count),runs=[],repeat=new Map();
 for(const mode of (count===6?['V','VI','VI','V']:['VI','V','V','VI'])){
  global.gc?.();const mem=process.memoryUsage(),q=full(p,mode,true),after=process.memoryUsage(),v=summary(p,q);
  console.log(JSON.stringify({experiment:'VIQ-mass-run',seed,count,mode,...v}));
  finite(q);assert.ok(v.meleeHits>0&&v.combatSeconds>0,'Mass fixture never fought');
  if(mode==='VI'){fatigueAudit(q);assert.ok(v.p95<100);assert.ok(v.human&&v.rotation&&v.regrouping)}
  if(repeat.has(mode))assert.deepEqual(q.result.state,repeat.get(mode));else repeat.set(mode,q.result.state);
  runs.push({mode,...v,heapDelta:after.heapUsed-mem.heapUsed,arrayBufferDelta:after.arrayBuffers-mem.arrayBuffers});
 }
 console.log(JSON.stringify({experiment:'VIQ-mass',seed,count,runs}));
});
for(const [seed,count,roundCount] of [[16,6,3],[17,12,2]])test('VI qualification long mass with native physical replay '+count*2+' regiments',()=>{
 const p=qualificationPacket(seed,count),runs={};
 for(const mode of ['V','VI']){
  let packet=structuredClone(p);const rounds=[];
  for(let k=0;k<roundCount;k++){
   const q=full(packet,mode),m=measure(q),v=summary(packet,q);
   const row={...v,overlaps:m.overlaps,deep:m.deep,peak:m.peak,maxStep:m.maxStep,connected:m.connected};
   console.log(JSON.stringify({experiment:'VIQ-long-round',seed,count,mode,round:k,...row}));
   finite(q);
   if(mode==='VI'){
    safety(m);fatigueAudit(q);assert.ok(m.tickP95<100);
    if(k===1&&count===6){const again=full(packet,mode);assert.deepEqual(q.result.state,again.result.state);assert.deepEqual(q.result.trace,again.result.trace)}
   }
   if(k===0)assert.ok(v.meleeHits>0);
   rounds.push(row);
   if(q.result.state.result)break;
   packet={before:JSON.parse(JSON.stringify(q.result.state)),orders:structuredClone(p.orders),observer:false};
  }
  runs[mode]=rounds;
 }
 console.log(JSON.stringify({experiment:'VIQ-long',seed,count,runs}));
 assert.ok(runs.VI.length>=2,'Battle ended before checkpoint exercise');
});
for(const [name,seed] of [['archers',18],['infantry',19],['pikes',18],['combined',19],['rout',18],['swords',19]])test('VI qualification independent native arms '+name,()=>{
 const p=fixture(name,seed),runs={};
 for(const mode of (seed%2?['VI','V']:['V','VI'])){
  const q=full(p,mode),m=measure(q),v=summary(p,q);
  runs[mode]={...v,overlaps:m.overlaps,deep:m.deep,peak:m.peak,maxStep:m.maxStep,survivors:m.survivors,...(mode==='VI'&&name==='rout'?{fear:fearTimeline(q,0)}:{})};
  console.log(JSON.stringify({experiment:'VIQ-arms-run',name,seed,mode,...runs[mode]}));
  finite(q);
  if(mode==='VI'){
   safety(m);fatigueAudit(q);
   assert.ok(v.meleeHits>0||v.stats.impacts>0,'No combat contact');
   if(name==='rout')assert.ok(fearTimeline(q,0).maxFraction<.15,'Panic propagation regression');
  }
 }
 console.log(JSON.stringify({experiment:'VIQ-arms',name,seed,runs}));
});
for(const seed of [18,19])test('VI qualification independent regroup and persistent assembly '+seed,()=>{
 const p=regroupFixture(seed);
 let packet=structuredClone(p),completed=0;
 for(let k=0;k<4;k++){
  const q=full(packet,'VI'),m=measure(q),u=q.result.state.units.find(u=>u.id===0);
  console.log(JSON.stringify({experiment:'VIQ-rally',seed,round:k,time:q.result.state.time,rout:u.rout,cohesion:u.cohesion,morale:u.morale,regroup:q.profile.regroupingSummary,overlaps:m.overlaps,deep:m.deep}));
  safety(m);fatigueAudit(q);finite(q);
  completed+=q.profile.regroupingSummary.completed;
  if(k===1){assert.ok(q.profile.regroupingSummary.restored>0);const again=full(packet,'VI');assert.deepEqual(q.result.state,again.result.state);assert.deepEqual(q.result.trace,again.result.trace)}
  if(!u.rout){assert.ok(completed>0);assert.ok(u.cohesion>38&&u.morale>39);break}
  packet={before:JSON.parse(JSON.stringify(q.result.state)),orders:structuredClone(p.orders),observer:false};
 }
 assert.equal(completed,1);
});
