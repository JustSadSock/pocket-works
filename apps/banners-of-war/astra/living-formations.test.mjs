// Astra V / V1. Run: node --test apps/banners-of-war/astra/living-formations.test.mjs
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
function play(name,seed,enabled){
 const packet=fixture(name,seed),profile={livingFormations:enabled,measureTicks:true};
 const result=resolveAstra(packet.before,packet.orders,packet.observer,profile);
 return {result,profile};
}
// Replay coordinates are quantized to 5 cm. The 2.5 m adjacency radius
// is a diagnostic, not a definition of combat readiness. Report both
// physical overlap and connectedness rather than declaring a winner.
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

test('V1 is exactly inert on uncontested marching and redirection',()=>{
 const a=play('redirect',0,false),b=play('redirect',0,true);
 assert.equal(b.profile.formation.active,0);
 assert.deepEqual(b.result.trace,a.result.trace);
 assert.deepEqual(b.result.state,a.result.state);
 console.log(JSON.stringify({experiment:'V1-march',baseline:measure(a),candidate:measure(b)}));
});

for(const name of ['swords','spears'])for(const seed of [0,1,2,3]){
 test('V1 paired contact '+name+' / '+seed,()=>{
  // Alternate execution order to reduce systematic JIT bias; timings
  // remain diagnostic until repeated in a controlled benchmark.
  const candidateFirst=seed%2===1;
  const first=play(name,seed,candidateFirst),second=play(name,seed,!candidateFirst);
  const a=candidateFirst?second:first,b=candidateFirst?first:second;
  const baseline=measure(a),candidate=measure(b);
  console.log(JSON.stringify({experiment:'V1-contact',name,seed,baseline,candidate}));
  assert.ok(b.profile.formation.active>0,'No local anchor activation');
  assert.ok(b.profile.formation.supported>0,'No local neighbours');
  assert.equal(candidate.deep,0,'Serious overlap');
  assert.ok(candidate.peak<candidate.n*.01,'Body stacking');
  assert.ok(candidate.maxStep<1.6,'Excessive displacement');
  assert.notDeepEqual(b.result.trace.data,a.result.trace.data,'No change in actual movement');
  if(seed===0){
   const repeat=play(name,seed,true);
   assert.deepEqual(repeat.result.trace,b.result.trace);
   assert.deepEqual(repeat.result.state,b.result.state);
  }
 });
}

// V2: dynamic local rows, with a deliberate missing file and a separate
// scale probe. Do not infer better behaviour solely from connectedness.
function runPacket(packet,mode,headless=false){
 const p=structuredClone(packet),profile={livingFormations:mode,measureTicks:true,measureMelee:true};
 const result=resolveAstra(p.before,p.orders,p.observer,profile,false,headless);
 return {result,profile};
}
function gapFixture(seed){
 const p=fixture('swords',seed),blue=p.before.units.find(u=>u.id===0);
 for(const u of p.before.units){
  u.form='block';u.cols=seed%2?13:11;
  u.x=500+(u.side?8:-8);u.y=450+(u.side&&seed%2?1:0);
  u.a=u.side?Math.PI:0;
 }
 const F=E.forState(p.before),b=muster(p.before,F),g=b.groups.find(g=>g.u.id===blue.id);
 const lane=(blue.cols-1)/2;
 let removed=0;
 for(let i=g.start;i<g.end;i++)if((i-g.start)%blue.cols===lane&&b.hp[i]){
  b.hp[i]=0;b.pose[i]=6;removed++;
 }
 blue.n-=removed;
 p.before.astra=checkpoint(b,12345+seed,[]);
 return p;
}
// Measure the largest gap in the central 60% of the forward band, as
// well as occupancy of the original missing lane. Restrict the window
// to equal absolute simulation time, rather than comparing end states.
function gapMeasure(result){
 const {trace}=result,{data,actors,hz}=trace,n=actors.length,stride=n*5;
 let total=0,frames=0,occupied=0,initial=null,min=Infinity;
 for(let base=0;base<data.length&&base/stride/hz<=12;base+=stride){
  const own=[];
  for(let i=0;i<n;i++){
   if(actors[i].id!==0)continue;
   const p=base+i*5;if(data[p+3]===6||data[p+3]===11)continue;
   own.push([data[p]/20,data[p+1]/20]);
  }
  if(own.length<5)continue;
  const depth=own.map(p=>p[0]).sort((a,b)=>a-b),front=pct(depth,.85);
  const lateral=own.map(p=>p[1]).sort((a,b)=>a-b);
  const lo=pct(lateral,.2),hi=pct(lateral,.8);
  const ys=own.filter(p=>p[0]>=front-1.3&&p[1]>=lo&&p[1]<=hi).map(p=>p[1]).sort((a,b)=>a-b);
  const gaps=[lo,...ys,hi];let max=0;
  for(let i=1;i<gaps.length;i++)max=Math.max(max,gaps[i]-gaps[i-1]);
  if(initial===null)initial=max;
  if(base/stride/hz<2)continue;
  min=Math.min(min,max);total+=max;frames++;
  if(ys.some(y=>Math.abs(y-450)<.5))occupied++;
 }
 return {initialGap:round(initial??0),meanGap:round(total/Math.max(1,frames)),minGap:round(Number.isFinite(min)?min:0),occupiedFraction:round(occupied/Math.max(1,frames)),frames};
}
function safety(m){
 assert.equal(m.deep,0,'Serious overlap');
 assert.ok(m.peak<m.n*.01,'Body stacking');
 assert.ok(m.maxStep<1.6,'Excessive displacement');
}
test('V2 preserves uncontested orders and poses',()=>{
 const a=play('redirect',0,false),b=play('redirect',0,'dynamic');
 assert.equal(b.profile.formation.active,0);
 assert.deepEqual(b.result.trace,a.result.trace);assert.deepEqual(b.result.state,a.result.state);
});
for(const seed of [0,1,2,3]){
 test('V2 three-way missing file '+seed,()=>{
  const p=gapFixture(seed),modes=[false,true,'dynamic'];
  // Rotate execution order, use identical starting checkpoints.
  const runs={};
  for(let i=0;i<3;i++){
   const k=(i+seed)%3,q=runPacket(p,modes[k]),m=measure(q);
   safety(m);
   runs[k]={...m,gap:gapMeasure(q.result)};
   if(k===2){
    assert.ok(q.profile.formation.active>0,'Dynamic neighbours not exercised');
    assert.ok(q.profile.formation.gapSteps>0,'Missing file not detected');
    if(seed===0){
     const again=runPacket(p,'dynamic');
     assert.deepEqual(q.result.trace,again.result.trace);
     assert.deepEqual(q.result.state,again.result.state);
    }
   }
  }
  console.log(JSON.stringify({experiment:'V2-gap',seed,baseline:runs[0],v1:runs[1],candidate:runs[2]}));
 });
}
for(const name of ['swords','spears'])for(const seed of [0,1,2,3]){
 test('V2 paired intact contact '+name+' / '+seed,()=>{
  const modes=[false,true,'dynamic'],runs={};
  for(let i=0;i<3;i++){
   const k=(i+seed)%3,q=play(name,seed,modes[k]);
   runs[k]=measure(q);safety(runs[k]);
   if(k===2)assert.ok(q.profile.formation.active>0);
  }
  console.log(JSON.stringify({experiment:'V2-intact',name,seed,baseline:runs[0],v1:runs[1],candidate:runs[2]}));
 });
}
test('V2 scale probe, native mass fixture, headless',()=>{
 const p=fixture('mass',0),modes=[false,true,'dynamic'];
 // Use the native observer deployment unchanged; report how much contact
 // actually occurs, rather than implying that every soldier is engaged.
 const runs=[];
 for(const mode of modes){
  global.gc?.();
  const mem=process.memoryUsage(),q=runPacket(p,mode,true),after=process.memoryUsage(),v=q.profile;
  const n=p.before.units.reduce((n,u)=>n+u.initial,0);
  runs.push({mode,n,seconds:q.result.state.time-p.before.time,physics:round(v.physics),
   tickP50:round(pct(v.tickMs,.5)),tickP95:round(pct(v.tickMs,.95)),tickP99:round(pct(v.tickMs,.99)),
   longTicks:v.tickMs.filter(t=>t>50).length,perception:round(v.perception),
   arrayBufferDelta:after.arrayBuffers-mem.arrayBuffers,heapDelta:after.heapUsed-mem.heapUsed,formation:v.formation});
  assert.ok(q.result.state.units.every(u=>[u.x,u.y,u.n,u.cohesion].every(Number.isFinite)));
 }
 console.log(JSON.stringify({experiment:'V2-scale',runs}));
});

// V3: re-form in quiet conditions from actual ranks; leave physical
// coordinates and actor identity untouched. The same checkpoint goes
// through the complete native round solver in all three modes.
function quietGap(seed){
 const p=fixture('swords',seed),blue=p.before.units.find(u=>u.id===0);
 for(const u of p.before.units){
  u.form='block';u.cols=seed%2?13:11;
  u.x=u.side?700:390;u.y=450;u.a=u.side?Math.PI:0;
  p.orders[u.id]=u.side?{kind:'hold',path:[]}:{kind:'move',path:[{x:425,y:450}]};
 }
 const F=E.forState(p.before),b=muster(p.before,F),g=b.groups.find(g=>g.u.id===blue.id);
 const lane=(blue.cols-1)/2;
 for(let i=g.start;i<g.end;i++)if((i-g.start)%blue.cols===lane&&b.hp[i]){
  b.hp[i]=0;b.pose[i]=6;blue.n--;
 }
 p.before.astra=checkpoint(b,91234+seed,[]);
 return p;
}
test('V3 reform offsets are unique, centred and never change physical state',()=>{
 const p=quietGap(0),b=muster(p.before,E.forState(p.before)),g=b.groups[0];
 const original=new Uint8Array(b.buffer).slice();
 assert.ok(reformLayout(g,b));
 const slots=new Set();let sf=0,sl=0,n=0;
 for(let i=g.start;i<g.end;i++)if(b.hp[i]){
  slots.add(b.forward[i]+','+b.lateral[i]);sf+=b.forward[i];sl+=b.lateral[i];n++;
 }
 assert.equal(slots.size,n);
 assert.ok(Math.abs(sf)<.001&&Math.abs(sl)<.001,'Non-centred offsets');
 assert.deepEqual(new Uint8Array(b.buffer),original);
 const offsets=[b.forward.slice(),b.lateral.slice()];
 assert.ok(reformLayout(g,b));
 assert.deepEqual([b.forward,b.lateral],offsets);
});
for(const seed of [0,1,2,3]){
 test('V3 reformation after a missing file / '+seed,()=>{
  const p=quietGap(seed),modes=[false,'dynamic','reform'],runs={};
  for(let i=0;i<3;i++){
   const k=(seed+i)%3,q=runPacket(p,modes[k]),m=measure(q);
   safety(m);
   runs[k]={...m,gap:gapMeasure(q.result)};
   if(k===2){
    assert.ok(q.profile.formation.reforms>0,'Reassignment not exercised');
    if(seed===0){
     const repeat=runPacket(p,'reform');
     assert.deepEqual(repeat.result.trace,q.result.trace);
     assert.deepEqual(repeat.result.state,q.result.state);
    }
   }
  }
  console.log(JSON.stringify({experiment:'V3-reform',seed,baseline:runs[0],v2:runs[1],candidate:runs[2]}));
 });
}
test('V3 fresh uncontested movement is unchanged',()=>{
 const a=play('redirect',0,false),b=play('redirect',0,'reform');
 assert.equal(b.profile.formation.reforms,0);
 assert.deepEqual(b.result.trace,a.result.trace);
 assert.deepEqual(b.result.state,a.result.state);
});
test('V3 mass contact: compare IV and dynamic rows with active melee',()=>{
 const p=fixture('mass',0);
 p.observer=false;p.before.units=p.before.units.filter(u=>u.type==='militia');
 const sides=[0,1].map(side=>p.before.units.filter(u=>u.side===side));
 assert.ok(sides[0].length===sides[1].length&&sides[0].length>1);
 for(let side=0;side<2;side++)for(let k=0;k<sides[side].length;k++){
  const u=sides[side][k],opponent=sides[1-side][k];
  Object.assign(u,{x:500+(side?15:-15),y:180+k*42,a:side?Math.PI:0,form:'block',cols:12});
  p.orders[u.id]={kind:'attack',target:opponent.id,path:[]};
 }
 const n=p.before.units.reduce((s,u)=>s+u.initial,0),runs=[];
 for(const mode of [false,'dynamic','reform','adaptive']){
  const q=runPacket(p,mode,true),v=q.profile;
  const hits=v.meleeHits;
  const combatSeconds=q.result.state.units.reduce((s,u)=>s+(u.combatSeconds||0),0);
  runs.push({mode,n,seconds:q.result.state.time-p.before.time,meleeHits:hits,combatSeconds,
   lost:n-q.result.state.units.reduce((s,u)=>s+u.n,0),
   physics:round(v.physics),perception:round(v.perception),tickP50:round(pct(v.tickMs,.5)),
   tickP95:round(pct(v.tickMs,.95)),tickP99:round(pct(v.tickMs,.99)),
   longTicks:v.tickMs.filter(t=>t>50).length,formation:v.formation,topology:v.topology});
  assert.ok(hits>0&&combatSeconds>0,'Mass probe did not produce melee');
  if(mode)assert.ok(v.formation.active>n,'Insufficient active contact');
  assert.ok(q.result.state.units.every(u=>[u.x,u.y,u.n,u.cohesion].every(Number.isFinite)));
 }
 console.log(JSON.stringify({experiment:'V3-mass-contact',runs}));
});

// V4: a split checkpoint represents the result of an earlier obstruction.
// No artificial displacement after the start. Both fragments still receive
// the same native movement order. Track exact re-union at the replay level.
function splitFixture(seed){
 const p=quietGap(seed),blue=p.before.units.find(u=>u.id===0);
 // Restore a full roster and divide actual positions, not nominal slots.
 blue.n=blue.initial;p.before.astra=true;
 const b=muster(p.before,E.forState(p.before)),g=b.groups.find(g=>g.u.id===0);
 for(let i=g.start;i<g.end;i++){
  const lane=(i-g.start)%blue.cols;
  b.y[i]+=(lane<blue.cols/2?-1:1)*5;
 }
 p.before.astra=checkpoint(b,83723+seed,[]);
 return p;
}
function reunion(result){
 const {trace}=result,{actors,data,hz}=trace,n=actors.length,stride=n*5;
 const ids=actors.map((a,i)=>a.id===0?i:-1).filter(i=>i>=0);
 let first=null,last=0,initial=0,mean=0,frames=0,stable=0,minimum=1,splitAt=null,rejoinedAfterSplit=null,afterStable=0;
 for(let base=0;base<data.length;base+=stride){
  const own=ids.filter(i=>data[base+i*5+3]!==6&&data[base+i*5+3]!==11),seen=new Set();
  let largest=0;
  for(const i of own){
   if(seen.has(i))continue;
   const queue=[i];seen.add(i);
   for(let k=0;k<queue.length;k++){
    const p=base+queue[k]*5;
    for(const j of own)if(!seen.has(j)){
     const q=base+j*5,dx=data[p]-data[q],dy=data[p+1]-data[q+1];
     if(dx*dx+dy*dy<=(2.5*20)**2){seen.add(j);queue.push(j)}
    }
   }
   largest=Math.max(largest,queue.length);
  }
  last=largest/Math.max(1,own.length);
  if(base===0)initial=last;
  if(last>=.95){stable++;if(stable>=10&&first===null)first=round((base/stride-9)/hz)}
  else stable=0;
  minimum=Math.min(minimum,last);
  if(last<.8){if(splitAt===null)splitAt=base/stride/hz;afterStable=0}
  else if(splitAt!==null&&last>=.95){afterStable++;if(afterStable>=10&&rejoinedAfterSplit===null)rejoinedAfterSplit=round((base/stride-9)/hz)}
  else afterStable=0;
  mean+=last;frames++;
 }
 return {initial:round(initial),last:round(last),mean:round(mean/frames),reunionSeconds:first,minimum:round(minimum),splitAt,rejoinedAfterSplit};
}
for(const seed of [0,1,2,3]){
 test('V4 detached fragment re-union '+seed,()=>{
  const p=splitFixture(seed),runs={};
  for(const mode of [false,'reform','topology']){
   const q=runPacket(p,mode),m=measure(q),join=reunion(q.result);
   safety(m);assert.ok(join.initial<.8,'Fixture was not split');
   runs[String(mode)]={...m,reunion:join,topology:q.profile.topology};
   if(mode==='topology'){
    assert.ok(q.profile.topology.splitSamples>0&&q.profile.topology.active>0);
    assert.ok(join.last>=.95,'Detached fragment never rejoined');
    if(seed===0){const again=runPacket(p,mode);assert.deepEqual(again.result.trace,q.result.trace);assert.deepEqual(again.result.state,q.result.state)}
   }
  }
  console.log(JSON.stringify({experiment:'V4-split',seed,runs}));
 });
}
test('V4 ordinary march remains exactly identical',()=>{
 const a=play('redirect',0,false),b=play('redirect',0,'topology');
 assert.equal(b.profile.topology.active,0);
 assert.deepEqual(a.result.trace,b.result.trace);assert.deepEqual(a.result.state,b.result.state);
});
test('V4 passage around native dry-field house',()=>{
 const p=fixture('redirect'),home=p.before.terrain.crofts.homes[0],u=p.before.units.find(u=>u.id===0);
 u.x=home.x-19;u.y=home.y;p.orders[0]={kind:'move',path:[{x:home.x+20,y:home.y}]};
 const runs={};
 for(const mode of [false,'topology']){
  const q=runPacket(p,mode),{trace,state}=q.result,{data,actors}=trace,stride=actors.length*5;
  let inside=0;
  for(let base=0;base<data.length;base+=stride)for(let i=0;i<actors.length;i++)if(actors[i].id===0){
   const j=base+i*5;if(distanceRect({x:data[j]/20,y:data[j+1]/20},home)<=0)inside++;
  }
  assert.equal(inside,0,'Body inside house');const end=state.units.find(u=>u.id===0);
  assert.ok(end.x>home.x+5,'Formation did not pass obstacle');
  const m=measure(q);safety(m);
  runs[String(mode)]={...m,advance:round(end.x-u.x),reunion:reunion(q.result),topology:q.profile.topology};
 }
 console.log(JSON.stringify({experiment:'V4-obstacle',runs}));
});

// V5: unobstructed fragments must not lose the native reunion force.
// Removing the optional croft overlay here is a controlled no-wall input,
// not a modification of any renderer or production map.
for(const seed of [0,1,2,3]){
 test('V5 unobstructed fragment exact parity '+seed,()=>{
  const p=splitFixture(seed);delete p.before.terrain.crofts;
  const a=runPacket(p,'reform'),b=runPacket(p,'adaptive');
  const baseline=reunion(a.result),candidate=reunion(b.result);
  assert.ok(baseline.initial<.8&&baseline.last>=.95);
  assert.equal(b.profile.topology.active,0);
  assert.ok(b.profile.topology.skippedGroups>0);
  assert.deepEqual(a.result.trace,b.result.trace);
  assert.deepEqual(a.result.state,b.result.state);
  console.log(JSON.stringify({experiment:'V5-open',seed,baseline,candidate,topology:b.profile.topology}));
 });
}
test('V5 actual obstruction and subsequent round recovery',()=>{
 const p=fixture('redirect'),home=p.before.terrain.crofts.homes[0],u=p.before.units.find(u=>u.id===0);
 u.x=home.x-19;u.y=home.y;p.orders[0]={kind:'move',path:[{x:home.x+20,y:home.y}]};
 const runs={};
 for(const mode of [false,'topology','adaptive']){
  let packet=structuredClone(p);const rounds=[];
  for(let roundIndex=0;roundIndex<2;roundIndex++){
   const q=runPacket(packet,mode),{trace,state}=q.result,{actors,data}=trace,stride=actors.length*5;
   let inside=0;
   for(let base=0;base<data.length;base+=stride)for(let i=0;i<actors.length;i++)if(actors[i].id===0){
    const j=base+i*5;if(distanceRect({x:data[j]/20,y:data[j+1]/20},home)<=0)inside++;
   }
   assert.equal(inside,0,'Body inside house');
   const end=state.units.find(u=>u.id===0),m=measure(q);
   safety(m);
   if(roundIndex===0)assert.ok(end.x>home.x+5,'Formation did not pass obstacle');
   if(mode==='adaptive'&&roundIndex===0){
    assert.ok(q.profile.topology.blockedSamples>0,'Actual obstruction gate not exercised');
    assert.ok(q.profile.topology.active>0,'No component correction applied');
   }
   rounds.push({advance:round(end.x-u.x),cohesion:round(end.cohesion),reunion:reunion(q.result),topology:q.profile.topology,
    physics:round(q.profile.physics),tickP95:m.tickP95,tickP99:m.tickP99,deep:m.deep});
   // Continue toward the same waypoint on the next native checkpoint.
   // Keep the opponent on hold so the test measures reformation.
   packet={before:state,orders:structuredClone(p.orders),observer:false};
  }
  runs[String(mode)]=rounds;
 }
 console.log(JSON.stringify({experiment:'V5-obstacle-recovery',runs}));
});
test('V5 unobstructed healthy march exact parity',()=>{
 const p=fixture('redirect',0);delete p.before.terrain.crofts;
 const a=runPacket(p,false),b=runPacket(p,'adaptive');
 assert.equal(b.profile.topology.active,0);
 assert.deepEqual(a.result.trace,b.result.trace);assert.deepEqual(a.result.state,b.result.state);
});

// V6: compare actual collision compression in identical dense melee
// scenarios. Both variants collect the same measurement; only pressure
// applies the feedback. Keep adaptive house topology out of this
// counterfactual because it was not qualified as a performance win.
function pressurePlay(p,mode,headless=false){
 const packet=structuredClone(p),profile={livingFormations:mode,measureTicks:true,measureMelee:true,measurePressure:true};
 const result=resolveAstra(packet.before,packet.orders,packet.observer,profile,false,headless);
 return {result,profile};
}
function pressureFixture(seed){
 const p=fixture('swords',seed);
 for(const u of p.before.units){
  u.form='shield';u.cols=seed%2?9:11;
  u.x=500+(u.side?8:-8);u.y=450+(u.side&&seed%2?1:0);
  u.a=u.side?Math.PI:0;
  p.orders[u.id]={kind:'attack',target:u.side?0:100,path:[]};
 }
 return p;
}
for(const seed of [0,1,2,3,4,5]){
 test('V6 collision pressure paired combat '+seed,()=>{
  const p=pressureFixture(seed),modes=seed%2?['pressure','reform']:['reform','pressure'],runs={};
  for(const mode of modes){
   const q=pressurePlay(p,mode),m=measure(q),v=q.profile;
   safety(m);assert.ok(v.meleeHits>0,'No successful melee');
   assert.ok(v.pressure.contacts>0,'No measured physical compression');
   if(mode==='pressure'){
    assert.ok(v.pressure.active>0,'Pressure feedback inactive');
    if(seed===0){
     const repeat=pressurePlay(p,mode);
     assert.deepEqual(q.result.trace,repeat.result.trace);
     assert.deepEqual(q.result.state,repeat.result.state);
    }
   }
   runs[mode]={...m,meleeHits:v.meleeHits,pressure:v.pressure};
  }
  console.log(JSON.stringify({experiment:'V6-pressure',seed,runs}));
 });
}
test('V6 healthy uncontested march remains identical',()=>{
 const p=fixture('redirect',0),a=pressurePlay(p,'reform'),b=pressurePlay(p,'pressure');
 assert.equal(b.profile.pressure.active,0);
 assert.deepEqual(a.result.trace,b.result.trace);assert.deepEqual(a.result.state,b.result.state);
});
test('V6 cavalry impact survives pedestrian-only pressure feedback',()=>{
 const p=fixture('archers',0),a=pressurePlay(p,'reform'),b=pressurePlay(p,'pressure');
 // A cavalry charge may compress foot soldiers against each other.
 // Require native mounted physical invariants, not false full parity.
 for(const q of [a,b]){
  assert.ok(q.result.stats.impacts>0,'Cavalry impact not exercised');
  assert.ok(q.result.state.units.every(u=>[u.x,u.y,u.n,u.cohesion].every(Number.isFinite)));
 }
 console.log(JSON.stringify({experiment:'V6-cavalry',baseline:{stats:a.result.stats,pressure:a.profile.pressure},candidate:{stats:b.result.stats,pressure:b.profile.pressure}}));
});
test('V6 rotated repeat mass pressure cost',()=>{
 const p=fixture('mass',2);
 p.observer=false;p.before.units=p.before.units.filter(u=>u.type==='militia');
 const sides=[0,1].map(side=>p.before.units.filter(u=>u.side===side));
 // Six independent regiment clashes per side; ~2100 actors.
 p.before.units=sides.flatMap(side=>side.slice(0,6));
 for(let side=0;side<2;side++)for(let k=0;k<6;k++){
  const u=sides[side][k];Object.assign(u,{x:500+(side?12:-12),y:240+k*42,a:side?Math.PI:0,form:'shield',cols:12});
  p.orders[u.id]={kind:'attack',target:sides[1-side][k].id,path:[]};
 }
 const n=p.before.units.reduce((s,u)=>s+u.initial,0),runs=[];
 // ABBA order reduces a one-direction JIT / runner load bias.
 for(const mode of ['reform','pressure','pressure','reform']){
  const q=pressurePlay(p,mode,true),v=q.profile;
  assert.ok(v.meleeHits>0&&v.pressure.contacts>0);
  if(mode==='pressure')assert.ok(v.pressure.active>0);
  runs.push({mode,n,seconds:q.result.state.time-p.before.time,meleeHits:v.meleeHits,
   lost:n-q.result.state.units.reduce((s,u)=>s+u.n,0),pressure:v.pressure,
   physics:round(v.physics),perception:round(v.perception),motion:round(v.motion),
   tickP50:round(pct(v.tickMs,.5)),tickP95:round(pct(v.tickMs,.95)),tickP99:round(pct(v.tickMs,.99)),longTicks:v.tickMs.filter(t=>t>50).length});
 }
 console.log(JSON.stringify({experiment:'V6-mass-abba',runs}));
});

function balancePlay(p,mode,headless=false){
 const packet=structuredClone(p),profile={livingFormations:mode,measureTicks:true,measureMelee:true,measurePressure:true,measureBalance:true};
 const result=resolveAstra(packet.before,packet.orders,packet.observer,profile,false,headless);
 return {result,profile};
}
test('V7 opposed pressure cancels, unilateral pressure does not',()=>{
 assert.equal(balanceDose(0,0,.5,false),0);
 assert.ok(balanceDose(.5,0,.5,false)>.4);
 assert.ok(balanceDose(.5,0,.5,true)<balanceDose(.5,0,.5,false));
 assert.ok(Math.abs(balanceDose(.3,.4,.5,false)-balanceDose(.5,0,.5,false))<1e-8);
});
test('V7 sustained one-sided compression produces bounded recovery, then clears',()=>{
 const b={count:2,hp:new Float32Array([1,1]),group:[{u:{contact:1},t:{}},{u:{contact:1},t:{}}],braced:new Uint8Array(2),panic:new Float32Array(2),pressure:{next:new Float32Array([.3,.3])},balance:createBalance(2,true)};
 b.balance.x[0]=.3;
 let observedRecovery=false;
 for(let i=0;i<8;i++){updateBalance(b);observedRecovery||=b.balance.remaining[0]>0}
 assert.equal(b.balance.episodes,1);assert.ok(observedRecovery,'Recovery was never active');
 assert.equal(b.balance.latched[0],1);
 assert.equal(b.balance.remaining[1],0);
 b.balance.x.fill(0);b.pressure.next.fill(0);
 for(let i=0;i<60;i++)updateBalance(b);
 assert.equal(b.balance.remaining[0],0);assert.ok(b.balance.recovered>0);
 assert.ok(b.balance.debt[0]<.01);
});
for(const seed of [0,1,2,3,4,5]){
 test('V7 native directional pressure '+seed,()=>{
  const p=pressureFixture(seed),modes=seed%2?['balance','pressure']:['pressure','balance'],runs={};
  for(const mode of modes){
   const q=balancePlay(p,mode),m=measure(q),v=q.profile;
   safety(m);assert.ok(v.meleeHits>0&&v.pressure.contacts>0);
   assert.ok(v.balance.exposure>0,'No directional loading');
   console.log(JSON.stringify({experiment:'V8-case-detail',seed,mode,pressure:v.pressure,balance:v.balance,meleeHits:v.meleeHits}));
   if(mode==='balance'){
    assert.ok(v.balance.episodes>0&&v.balance.active>0,'No recovery response');
    if(seed===0){
     const repeat=balancePlay(p,mode);assert.deepEqual(repeat.result.trace,q.result.trace);assert.deepEqual(repeat.result.state,q.result.state);
    }
   }
   runs[mode]={...m,meleeHits:v.meleeHits,pressure:v.pressure,balance:v.balance};
  }
  console.log(JSON.stringify({experiment:'V7-balance',seed,runs}));
 });
}
test('V7 healthy march preserves exact V6 replay',()=>{
 const p=fixture('redirect',0),a=balancePlay(p,'pressure'),b=balancePlay(p,'balance');
 assert.equal(b.profile.balance.episodes,0);
 assert.deepEqual(a.result.trace,b.result.trace);
 // The opt-in physical sidecar is intentionally new; all other state
 // including the original packed buffer must remain identical.
 const physical=structuredClone(b.result.state);delete physical.astra.balanceV1;
 assert.deepEqual(a.result.state,physical);
});
test('V7 cavalry remains physically active',()=>{
 const p=fixture('archers',0),a=balancePlay(p,'pressure'),b=balancePlay(p,'balance');
 for(const q of [a,b]){
  assert.ok(q.result.stats.impacts>0);
  assert.ok(q.result.state.units.every(u=>[u.x,u.y,u.n,u.cohesion].every(Number.isFinite)));
 }
 console.log(JSON.stringify({experiment:'V7-cavalry',baseline:{stats:a.result.stats,balance:a.profile.balance},candidate:{stats:b.result.stats,balance:b.profile.balance}}));
});
test('V7 independent mass-contact pair with matched diagnostic cost',()=>{
 const p=fixture('mass',3);p.observer=false;
 const sides=[0,1].map(side=>p.before.units.filter(u=>u.side===side&&u.type==='militia').slice(0,6));
 p.before.units=sides.flat();
 for(let side=0;side<2;side++)for(let k=0;k<6;k++){
  const u=sides[side][k];Object.assign(u,{x:500+(side?12:-12),y:240+k*42,a:side?Math.PI:0,form:'shield',cols:12});
  p.orders[u.id]={kind:'attack',target:sides[1-side][k].id,path:[]};
 }
 const n=p.before.units.reduce((s,u)=>s+u.initial,0),runs=[];
 for(const mode of ['balance','pressure','pressure','balance']){
  const q=balancePlay(p,mode,true),v=q.profile;
  assert.ok(v.meleeHits>0&&v.pressure.contacts>0);
  console.log(JSON.stringify({experiment:'V8-mass-detail',mode,balance:v.balance,pressure:v.pressure,meleeHits:v.meleeHits}));
  if(mode==='balance')assert.ok(v.balance.episodes>0&&v.balance.active>0);
  runs.push({mode,n,seconds:q.result.state.time-p.before.time,meleeHits:v.meleeHits,
   lost:n-q.result.state.units.reduce((s,u)=>s+u.n,0),pressure:v.pressure,balance:v.balance,
   physics:round(v.physics),tickP50:round(pct(v.tickMs,.5)),tickP95:round(pct(v.tickMs,.95)),
   tickP99:round(pct(v.tickMs,.99)),longTicks:v.tickMs.filter(t=>t>50).length});
 }
 console.log(JSON.stringify({experiment:'V7-mass-abba',runs}));
});

test('V8 small sustained directional loading accumulates without opposed load false positive',()=>{
 const n=2,b={count:n,hp:new Float32Array([1,1]),group:[{u:{contact:1},t:{}},{u:{contact:1},t:{}}],braced:new Uint8Array(n),panic:new Float32Array(n),pressure:{next:new Float32Array([.12,.12]),load:new Float32Array(n)},balance:createBalance(n,true)};
 b.balance.x[0]=.09;
 let observedRecovery=false;
 for(let i=0;i<12;i++){updateBalance(b);observedRecovery||=b.balance.remaining[0]>0}
 assert.equal(b.balance.episodes,1);assert.ok(observedRecovery,'Recovery was never active');
 assert.equal(b.balance.latched[0],1);
 assert.equal(b.balance.remaining[1],0);
});
test('V8 experimental physical checkpoint exact round trip and strict validation',()=>{
 const n=3,a={count:n,pressure:{load:new Float32Array([.25,.75,0])},balance:createBalance(n,true)};
 a.balance.debt.set([.23,.8,0]);a.balance.remaining.set([.55,.14,0]);a.balance.latched.set([1,1,0]);
 const record=saveBalance(a),b={count:n,pressure:{load:new Float32Array(n)},balance:createBalance(n,true)};
 assert.ok(restoreBalance(b,JSON.parse(JSON.stringify(record))));
 for(const key of ['debt','remaining','latched'])assert.deepEqual(a.balance[key],b.balance[key]);
 assert.deepEqual(a.pressure.load,b.pressure.load);
 assert.deepEqual(saveBalance(b),record);
 assert.throws(()=>restoreBalance(b,{...record,count:n+1}));
 assert.throws(()=>restoreBalance(b,{...record,packed:'AA=='}));
 const oldPacked=btoa(atob(record.packed).slice(0,n*12));
 const legacy={version:1,count:n,packed:oldPacked};
 assert.ok(restoreBalance(b,legacy));
 assert.deepEqual(b.balance.latched,new Uint8Array([1,1,0]));
 const invalid=btoa(atob(record.packed).slice(0,-1)+String.fromCharCode(2));
 assert.throws(()=>restoreBalance(b,{...record,packed:invalid}));
 assert.equal(saveBalance({count:n,balance:createBalance(n,false)}),null);
});
test('V8 native next round restores experimental physical state deterministically',()=>{
 const p=pressureFixture(0),first=balancePlay(p,'balance');
 assert.ok(first.result.state.astra.balanceV1,'No experimental state saved');
 const packet={before:JSON.parse(JSON.stringify(first.result.state)),orders:p.orders,observer:false};
 const a=balancePlay(packet,'balance'),b=balancePlay(packet,'balance');
 assert.equal(a.profile.restoredBalance,true);
 assert.deepEqual(a.result.trace,b.result.trace);assert.deepEqual(a.result.state,b.result.state);
 safety(measure(a));
 const legacy=structuredClone(packet);delete legacy.before.astra.balanceV1;
 const c=balancePlay(legacy,'balance');
 assert.equal(c.profile.restoredBalance,false);
 safety(measure(c));
 console.log(JSON.stringify({experiment:'V8-round-boundary',restored:a.profile.balance,cold:c.profile.balance,restoredPressure:a.profile.pressure,coldPressure:c.profile.pressure}));
});

function sustainedBalance(contact){
 return {count:1,hp:new Float32Array([1]),group:[{u:{contact},t:{}}],braced:new Uint8Array(1),
  panic:new Float32Array(1),pressure:{next:new Float32Array([.3]),load:new Float32Array(1)},balance:createBalance(1,true)};
}
test('V9 one sustained physical load yields one episode, not repeated stumbles',()=>{
 const b=sustainedBalance(1);b.balance.x[0]=.3;
 for(let i=0;i<100;i++)updateBalance(b);
 assert.equal(b.balance.episodes,1);
 assert.equal(b.balance.remaining[0],0);
 assert.equal(b.balance.latched[0],1);
 assert.equal(b.balance.rearmed,0);
 b.balance.x[0]=0;b.pressure.next[0]=0;
 for(let i=0;i<40;i++)updateBalance(b);
 assert.equal(b.balance.latched[0],0);assert.equal(b.balance.rearmed,1);
 b.balance.x[0]=.3;b.pressure.next[0]=.3;
 for(let i=0;i<10;i++)updateBalance(b);
 assert.equal(b.balance.episodes,2);
});
test('V9 quiet compression measured but does not trigger combat instability',()=>{
 const b=sustainedBalance(0);b.balance.x[0]=.3;
 for(let i=0;i<100;i++)updateBalance(b);
 assert.equal(b.balance.episodes,0);assert.equal(b.balance.debt[0],0);
 assert.ok(b.balance.quietExposure>0);assert.equal(b.balance.qualifiedExposure,0);
});
test('V9 restored active latch does not retrigger on same physical load',()=>{
 const a=sustainedBalance(1);a.balance.x[0]=.3;
 for(let i=0;i<30;i++)updateBalance(a);
 assert.equal(a.balance.episodes,1);assert.equal(a.balance.latched[0],1);
 const b=sustainedBalance(1);
 assert.ok(restoreBalance(b,saveBalance(a)));b.balance.x[0]=.3;
 for(let i=0;i<30;i++)updateBalance(b);
 assert.equal(b.balance.episodes,0);assert.equal(b.balance.latched[0],1);
});

test('V10 direct strong impulse causes instability without false weak impulse response',()=>{
 const b=sustainedBalance(0);b.balance=createBalance(1,true,true);
 b.pressure.next[0]=0;b.balance.impulse[0]=1;
 updateBalance(b);assert.equal(b.balance.episodes,0);
 b.balance.impulse[0]=4;
 updateBalance(b);assert.equal(b.balance.episodes,1);
 assert.equal(b.balance.impactEpisodes,1);assert.ok(b.balance.remaining[0]>0);
 b.balance.impulse[0]=0;
 for(let i=0;i<40;i++)updateBalance(b);
 assert.equal(b.balance.latched[0],0);assert.equal(b.balance.remaining[0],0);
});
function poseCounts(result,side){
 const {trace}=result,{data,actors}=trace,stride=actors.length*5;
 let alive=0,stagger=0,attack=0;
 for(let base=0;base<data.length;base+=stride)for(let i=0;i<actors.length;i++){
  if(actors[i].side!==side||actors[i].seat!==undefined)continue;
  const pose=data[base+i*5+3];
  if(pose===6||pose===11)continue;
  alive++;if(pose===3)stagger++;if([2,14,15,5].includes(pose))attack++;
 }
 return {alive,stagger,attack};
}
for(const name of ['archers','infantry','pikes'])test('V10 direct cavalry impact '+name,()=>{
 const p=fixture(name,0),runs={};
 for(const mode of ['balance','impactBalance']){
  const q=balancePlay(p,mode),v=q.profile;
  assert.ok(q.result.stats.impacts>0,'No direct cavalry contact');
  assert.ok(q.result.state.units.every(u=>[u.x,u.y,u.n,u.cohesion].every(Number.isFinite)));
  if(mode==='impactBalance'){
   assert.ok(v.balance.impactContacts>0,'No direct impulse captured');
   if(name==='archers'){
    assert.ok(v.balance.impactEpisodes>0,'Direct impact never triggered');
    assert.ok(v.balance.visibleTicks>0,'No visible recovery pose');
    const repeat=balancePlay(p,mode);
    assert.deepEqual(repeat.result.trace,q.result.trace);assert.deepEqual(repeat.result.state,q.result.state);
   }
  }
  runs[mode]={stats:q.result.stats,balance:v.balance,poses:poseCounts(q.result,1),survivors:q.result.state.units.map(u=>({id:u.id,n:u.n,rout:u.rout})),p95:round(pct(v.tickMs,.95))};
 }
 console.log(JSON.stringify({experiment:'V10-impact',name,runs}));
});
for(const seed of [6,7,8,9])test('V10 independent infantry contact '+seed,()=>{
 const p=pressureFixture(seed),runs={};
 for(const mode of (seed%2?['impactBalance','balance']:['balance','impactBalance'])){
  const q=balancePlay(p,mode),m=measure(q),v=q.profile;
  safety(m);assert.ok(v.meleeHits>0);
  assert.equal(v.balance.impactContacts,0);
  if(mode==='impactBalance'){
   assert.ok(v.balance.episodes>0&&v.balance.active>0);
   assert.ok(v.balance.visibleTicks>0);
  }
  runs[mode]={...m,pressure:v.pressure,balance:v.balance,meleeHits:v.meleeHits,poses:poseCounts(q.result,0)};
 }
 console.log(JSON.stringify({experiment:'V10-independent',seed,runs}));
});
test('V10 quiet march stays exact and emits no stagger from balance',()=>{
 const p=fixture('redirect',0),a=balancePlay(p,'pressure'),b=balancePlay(p,'impactBalance');
 assert.equal(b.profile.balance.episodes,0);assert.equal(b.profile.balance.visibleTicks,0);
 assert.equal(b.profile.balance.heldStarts,0);
 assert.deepEqual(a.result.trace,b.result.trace);
 const state=structuredClone(b.result.state);delete state.astra.balanceV1;
 assert.deepEqual(a.result.state,state);
});

function flowPlay(p,mode,headless=false){
 const packet=structuredClone(p),profile={livingFormations:mode,measureTicks:true,measureMelee:true,measureFriendlyFlow:true};
 const result=resolveAstra(packet.before,packet.orders,packet.observer,profile,false,headless);
 return {result,profile};
}
function crossingFixture(seed,headOn=false){
 const p=fixture('dense',seed),a=p.before.units.find(u=>u.id===0),b=p.before.units.find(u=>u.id===1);
 for(const u of p.before.units){
  if(u.side){u.x=780;u.y=450+(u.id%100)*40;p.orders[u.id]={kind:'hold',path:[]};continue}
  u.form='block';u.cols=10;
 }
 Object.assign(a,{x:410,y:440,a:0});
 Object.assign(b,headOn?{x:454,y:440,a:Math.PI}:{x:432,y:418,a:Math.PI/2});
 const goals=[{x:466,y:440},headOn?{x:398,y:440}:{x:432,y:474}];
 p.orders[0]={kind:'move',path:[goals[0]]};p.orders[1]={kind:'move',path:[goals[1]]};
 delete p.before.terrain.crofts;
 return {p,goals};
}
function flowProgress(p,q,goals){
 return [0,1].map((id)=>{
  const initial=p.before.units.find(u=>u.id===id),end=q.result.state.units.find(u=>u.id===id),goal=goals[id];
  const distance=Math.hypot(goal.x-initial.x,goal.y-initial.y);
  return {id,progress:round(1-Math.hypot(goal.x-end.x,goal.y-end.y)/distance),distance:round(Math.hypot(goal.x-end.x,goal.y-end.y)),n:end.n,cohesion:round(end.cohesion)};
 });
}
for(const headOn of [false,true])for(const seed of [0,1,2,3])test('V11 friendly '+(headOn?'head-on':'crossing')+' '+seed,()=>{
 const {p,goals}=crossingFixture(seed,headOn),runs={};
 for(const mode of (seed%2?['friendlyFlow','impactBalance']:['impactBalance','friendlyFlow'])){
  const q=flowPlay(p,mode),m=measure(q),v=q.profile,progress=flowProgress(p,q,goals);
  safety(m);
  assert.ok(v.friendlyFlow.foreignTicks>0,'Friendly groups never met');
  assert.equal(v.meleeHits,0);
  assert.ok(progress.every(x=>x.n===p.before.units.find(u=>u.id===x.id).n),'Friendly movement caused casualties');
  if(mode==='friendlyFlow'){
   assert.ok(v.friendlyFlow.active>0,'Flow feedback did not activate');
   assert.ok(progress.every(x=>x.progress>.2),'Formation stopped in friendly traffic');
   if(seed===0){
    const repeat=flowPlay(p,mode);assert.deepEqual(repeat.result.trace,q.result.trace);assert.deepEqual(repeat.result.state,q.result.state);
   }
  }
  runs[mode]={...m,progress,flow:v.friendlyFlow};
 }
 console.log(JSON.stringify({experiment:'V11-crossing',headOn,seed,runs}));
});
test('V11 isolated march remains exact',()=>{
 const p=fixture('redirect',0),a=flowPlay(p,'impactBalance'),b=flowPlay(p,'friendlyFlow');
 assert.equal(b.profile.friendlyFlow.active,0);
 assert.deepEqual(a.result.trace,b.result.trace);assert.deepEqual(a.result.state,b.result.state);
});
test('V11 isolated melee remains exact',()=>{
 const p=pressureFixture(0),a=flowPlay(p,'impactBalance'),b=flowPlay(p,'friendlyFlow');
 assert.equal(b.profile.friendlyFlow.active,0);
 assert.deepEqual(a.result.trace,b.result.trace);assert.deepEqual(a.result.state,b.result.state);
});

test('V12 pairwise crossing priority is asymmetric and opposing lanes consistent',()=>{
 const g={u:{id:0},intent:{vx:1,vy:0}},h={u:{id:1},intent:{vx:0,vy:1}};
 assert.equal(friendlyPriority(g,h,1,0),1);
 assert.equal(friendlyPriority(h,g,0,1),-1);
 h.intent={vx:-1,vy:0};
 assert.equal(friendlyPriority(g,h,1,0),2);
 assert.equal(friendlyPriority(h,g,-1,0),2);
 h.intent.hold=true;assert.equal(friendlyPriority(g,h,1,0),0);
});
for(const headOn of [false,true])for(const seed of [0,1,4,5])test('V13 three-round friendly '+(headOn?'head-on':'crossing')+' '+seed,()=>{
 const {p,goals}=crossingFixture(seed,headOn),runs={};
 for(const mode of (seed%2?['reservationFlow','priorityFlow','friendlyFlow','impactBalance']:['impactBalance','friendlyFlow','priorityFlow','reservationFlow'])){
  let packet=structuredClone(p),crossCompression=0,overlaps=0,active=0,priorityPasses=0,yieldDecisions=0,headOnDecisions=0,rounds=[];
  for(let r=0;r<3;r++){
   const q=flowPlay(packet,mode),m=measure(q),v=q.profile,progress=flowProgress(p,q,goals);
   safety(m);assert.equal(v.meleeHits,0);
   assert.ok(progress.every(x=>x.n===p.before.units.find(u=>u.id===x.id).n),'Friendly movement caused casualties');
   crossCompression+=v.friendlyFlow.crossCompression;overlaps+=m.overlaps;active+=v.friendlyFlow.active;
   priorityPasses+=v.friendlyFlow.priorityPasses;yieldDecisions+=v.friendlyFlow.yieldDecisions;headOnDecisions+=v.friendlyFlow.headOnDecisions;
   rounds.push({progress,flow:v.friendlyFlow,overlaps:m.overlaps,p95:m.tickP95,seconds:m.seconds});
   // Reissue the same move only if its actual native goal was not reached.
   // No changes to positions, actor state or heading between rounds.
   const orders=structuredClone(p.orders);
   for(const x of progress)if(x.distance<=2.5)orders[x.id]={kind:'hold',path:[]};
   packet={before:q.result.state,orders,observer:false};
  }
  runs[mode]={crossCompression,overlaps,active,priorityPasses,yieldDecisions,headOnDecisions,rounds};
 }
 console.log(JSON.stringify({experiment:'V13-traffic',headOn,seed,runs}));
 // V12 is a measured rejected comparator; V13 must meet the same gate.
 const v=runs.reservationFlow;
 // Successful reservation can prevent all close local encounters.
 // Require real actuation of the appropriate mechanism, plus the
 // unchanged goal and physical safety gates.
 assert.ok(headOn?v.active>0&&v.headOnDecisions>0:v.rounds.some(r=>r.flow.reservedTicks>0),'Traffic coordination not exercised');
 assert.ok(v.rounds[2].progress.every(x=>x.progress>.7),'Formation failed to clear traffic in 90 seconds');
});
for(const name of ['redirect','swords'])test('V12 isolated '+name+' preserves V11 exactly',()=>{
 const p=fixture(name,0),a=flowPlay(p,'friendlyFlow'),b=flowPlay(p,'priorityFlow');
 assert.equal(b.profile.friendlyFlow.active,0);
 assert.deepEqual(a.result.trace,b.result.trace);assert.deepEqual(a.result.state,b.result.state);
});

test('V13 finite crossing geometry distinguishes parallel and expired paths',()=>{
 const a={x:0,y:0,dx:1,dy:0,length:50,front:5,rear:5},b={x:20,y:-20,dx:0,dy:1,length:50,front:5,rear:5};
 assert.deepEqual(crossingGeometry(a,b),{ta:20,tb:20});
 assert.equal(crossingGeometry(a,{...b,dx:1,dy:0}),null);
 assert.equal(crossingGeometry(a,{...b,length:10}),null);
 assert.equal(crossingGeometry({...a,x:40},b),null);
});
for(const name of ['redirect','swords'])test('V13 isolated '+name+' remains exact',()=>{
 const p=fixture(name,0),a=flowPlay(p,'priorityFlow'),b=flowPlay(p,'reservationFlow');
 assert.equal(b.profile.friendlyFlow.reservedTicks,0);
 assert.deepEqual(a.result.trace,b.result.trace);assert.deepEqual(a.result.state,b.result.state);
});

function mixedReorgFixture(seed){
 const {p}=crossingFixture(seed,false);
 const blue=p.before.units.filter(u=>!u.side);
 for(const u of blue){u.x=500;u.y=440;u.a=0}
 const F=E.forState(p.before),b=muster(p.before,F),g=b.groups.find(g=>g.u.id===0),h=b.groups.find(g=>g.u.id===1);
 // Interleave two intact rosters on alternating lanes, not overlapping
 // bodies. Deliberately reverse the slot identity order in each group.
 for(const [group,offset] of [[g,-.52],[h,.52]]){
  const n=group.end-group.start;
  for(let i=group.start;i<group.end;i++){
   const j=group.end-1-(i-group.start);
   b.x[i]=500+b.forward[j];b.y[i]=440+2*b.lateral[j]+offset;
  }
 }
 p.before.astra=checkpoint(b,7391+seed,[]);
 p.orders[0]={kind:'move',path:[{x:550,y:414}]};
 p.orders[1]={kind:'move',path:[{x:550,y:466}]};
 return p;
}
test('V14 spatial slot reassignment preserves physical actors and saves exact offsets',()=>{
 const p=mixedReorgFixture(0),F=E.forState(p.before),b=muster(p.before,F);
 b.reorganization=createReorganization(b);
 const g=b.groups.find(g=>g.u.id===0),physical=b.buffer.slice(0);
 const q=reassignIfBetter(b,g);
 assert.ok(q.accepted);assert.ok(q.after<q.before*.85);
 assert.deepEqual(new Uint8Array(b.buffer),new Uint8Array(physical));
 g.reorg.layout=true;g.reorg.pending=true;g.reorg.mix=5;
 const saved=saveReorganization(b),restored=muster(p.before,F);
 restored.reorganization=createReorganization(restored);
 restoreReorganization(restored,JSON.parse(JSON.stringify(saved)));
 assert.equal(restored.reorganization.restored,1);
 assert.deepEqual(b.forward,restored.forward);assert.deepEqual(b.lateral,restored.lateral);
 assert.equal(restored.groups[0].reorg.pending,true);
 assert.throws(()=>restoreReorganization(restored,{version:1,groups:[{...saved.groups[0],packed:'AA=='}]}));
});
test('V14 sustained friendly mixing triggers only after separation and no enemies',()=>{
 const p=mixedReorgFixture(0),b=muster(p.before,E.forState(p.before));b.reorganization=createReorganization(b);
 const g=b.groups[0];g.u.order={kind:'move'};g.u.contact=0;g.intent={};g.mixActors=20;g.enemyActors=0;
 for(let i=0;i<5;i++)updateReorganization(b);
 assert.equal(g.reorg.pending,true);assert.equal(b.reorganization.attempts,0);
 g.mixActors=0;g.enemyActors=1;
 for(let i=0;i<10;i++)updateReorganization(b);
 assert.equal(b.reorganization.attempts,0);
 g.enemyActors=0;updateReorganization(b);
 assert.equal(b.reorganization.attempts,1);assert.equal(b.reorganization.reforms,1);
 assert.equal(g.reorg.pending,false);
});
for(const seed of [0,1,4,5])test('V16 recovery from initially intermixed friendly regiments '+seed,()=>{
 const p=mixedReorgFixture(seed),runs={};
 for(const mode of (seed%2?['extraction','disentangle','reservationFlow']:['reservationFlow','disentangle','extraction'])){
  let packet=structuredClone(p),rounds=[],attempts=0,armed=0,reforms=0;
  for(let r=0;r<3;r++){
   const q=flowPlay(packet,mode),m=measure(q),v=q.profile;
   // This deliberately mixed starting geometry is physically distinct
   // from the old crossing fixture; still require zero deep overlaps.
   safety(m);assert.equal(v.meleeHits,0);
   assert.ok(q.result.state.units.every(u=>u.n===p.before.units.find(h=>h.id===u.id).n));
   attempts+=v.reorganization?.attempts??0;armed+=v.reorganization?.armed??0;reforms+=v.reorganization?.reforms??0;
   rounds.push({seconds:m.seconds,overlaps:m.overlaps,connected:m.connected,survivors:m.survivors,flow:v.friendlyFlow,reorg:v.reorganization,p95:m.tickP95,positions:q.result.state.units.map(u=>({id:u.id,x:u.x,y:u.y}))});
   packet={before:q.result.state,orders:p.orders,observer:false};
  }
  runs[mode]={attempts,armed,reforms,rounds};
 }
 console.log(JSON.stringify({experiment:'V16-mixed',seed,runs}));
 const v=runs.extraction;
 assert.ok(v.armed>0,'Initial mixing not detected');
 assert.ok(v.attempts>0,'No post-mixing reorganization attempted');
 assert.ok(v.reforms>0,'No beneficial physical slot reassignment');
 const remaining=run=>[0,1].reduce((sum,id)=>{const u=run.rounds[2].positions.find(u=>u.id===id),goal=p.orders[id].path[0];return sum+Math.hypot(u.x-goal.x,u.y-goal.y)},0);
 assert.ok(remaining(v)<=remaining(runs.reservationFlow)+1,'Separation caused a route regression');
 assert.ok(v.rounds.some(r=>r.reorg.extractTicks>0),'Extraction never actuated');
 assert.equal(v.rounds[2].reorg.pendingGroups,0,'Mixed formations did not fully clear');
 assert.ok(v.rounds.reduce((n,r)=>n+r.reorg.cleared,0)>=2,'Both mixing events must complete');
});
test('V14 healthy isolated march preserves V13 exactly',()=>{
 const p=fixture('redirect',0),a=flowPlay(p,'reservationFlow'),b=flowPlay(p,'reorganization');
 assert.equal(b.profile.reorganization.armed,0);assert.equal(b.profile.reorganization.reforms,0);
 assert.deepEqual(a.result.trace,b.result.trace);assert.deepEqual(a.result.state,b.result.state);
});

test('V15 early reassignment is once per mixing event, not per tick',()=>{
 const p=mixedReorgFixture(0),b=muster(p.before,E.forState(p.before));b.reorganization=createReorganization(b,true);
 const g=b.groups[0];g.u.order={kind:'move'};g.u.contact=0;g.intent={};g.mixActors=20;g.enemyActors=0;
 for(let i=0;i<30;i++)updateReorganization(b);
 assert.equal(b.reorganization.earlyAttempts,1);assert.equal(b.reorganization.earlyReforms,1);
 assert.equal(g.reorg.pending,true);assert.equal(g.reorg.earlyDone,true);
 const saved=saveReorganization(b),restored=muster(p.before,E.forState(p.before));restored.reorganization=createReorganization(restored,true);
 restoreReorganization(restored,JSON.parse(JSON.stringify(saved)));
 const h=restored.groups[0];h.u.order={kind:'move'};h.u.contact=0;h.intent={};h.mixActors=20;h.enemyActors=0;
 for(let i=0;i<30;i++)updateReorganization(restored);
 assert.equal(restored.reorganization.earlyAttempts,0);
 h.mixActors=0;
 for(let i=0;i<10;i++)updateReorganization(restored);
 assert.equal(h.reorg.pending,false);assert.equal(h.reorg.earlyDone,false);
 assert.equal(restored.reorganization.attempts,1);
});
test('V15 threat blocks early reassignment',()=>{
 const p=mixedReorgFixture(0),b=muster(p.before,E.forState(p.before));b.reorganization=createReorganization(b,true);
 const g=b.groups[0];g.u.order={kind:'move'};g.u.contact=0;g.intent={};g.mixActors=20;g.enemyActors=1;
 for(let i=0;i<30;i++)updateReorganization(b);
 assert.equal(g.reorg.pending,true);assert.equal(b.reorganization.attempts,0);
});
for(const name of ['redirect','swords'])test('V15 isolated '+name+' exact parity',()=>{
 const p=fixture(name,0),a=flowPlay(p,'reorganization'),b=flowPlay(p,'disentangle');
 assert.equal(b.profile.reorganization.earlyAttempts,0);
 assert.deepEqual(a.result.trace,b.result.trace);assert.deepEqual(a.result.state,b.result.state);
});

test('V16 separation direction is symmetric and refuses converging or parallel goals',()=>{
 const g={u:{x:0,y:-1,order:{path:[{x:50,y:-25}]}}},h={u:{x:0,y:1,order:{path:[{x:50,y:25}]}}};
 const a=extractionDirection(g,h),b=extractionDirection(h,g);
 assert.ok(a.x>0&&a.y<-.5);assert.ok(b.x>0&&b.y>.5);
 assert.ok(Math.abs(a.x-b.x)<1e-9&&Math.abs(a.y+b.y)<1e-9);
 h.u.order.path[0]={x:50,y:-23};assert.equal(extractionDirection(g,h),null);
 h.u.order.path[0]={x:50,y:-25};g.u.y=-10;h.u.y=10;assert.equal(extractionDirection(g,h),null);
});
for(const name of ['redirect','swords'])test('V16 isolated '+name+' exact parity',()=>{
 const p=fixture(name,0),a=flowPlay(p,'disentangle'),b=flowPlay(p,'extraction');
 assert.equal(b.profile.reorganization.extractTicks,0);
 assert.deepEqual(a.result.trace,b.result.trace);assert.deepEqual(a.result.state,b.result.state);
});

// V17: qualify the entire accumulated candidate, not isolated features.
// Baseline is actual IV, with no extra pressure/balance/traffic arrays.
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
for(const [seed,count] of [[10,6],[11,12]])test('V17 complete V vs uninstrumented IV mass contact '+count*2+' regiments',()=>{
 const p=qualificationPacket(seed,count),runs=[],repeat=new Map();
 for(const mode of (count===6?[false,'extraction','extraction',false]:['extraction',false,false,'extraction'])){
  global.gc?.();
  const mem=process.memoryUsage(),q=runPacket(p,mode,true),after=process.memoryUsage(),v=qualificationSummary(p,q);
  assert.ok(v.meleeHits>0&&v.combatSeconds>0,'Mass fixture never fought');
  assert.ok(q.result.state.units.every(u=>[u.x,u.y,u.n,u.cohesion,u.morale,u.fatigue].every(Number.isFinite)));
  if(mode){
   assert.ok(v.formation.active>v.n&&v.pressure.active>0&&v.balance.episodes>0);
   assert.ok(v.p95<100,'Physics p95 exceeds native 100ms tick budget');
  }
  if(repeat.has(mode)){assert.deepEqual(q.result.state,repeat.get(mode));}
  else repeat.set(mode,q.result.state);
  runs.push({mode,...v,arrayBufferDelta:after.arrayBuffers-mem.arrayBuffers,heapDelta:after.heapUsed-mem.heapUsed});
 }
 console.log(JSON.stringify({experiment:'V17-full-mass',seed,count,runs}));
});
test('V17 multi-round active mass checkpoint with physical replay',()=>{
 const p=qualificationPacket(12,6),runs={};
 for(const mode of [false,'extraction']){
  let packet=structuredClone(p),rounds=[];
  for(let r=0;r<3;r++){
   const q=runPacket(packet,mode),m=measure(q),v=qualificationSummary(packet,q);
   safety(m);
   assert.ok(q.result.state.units.every(u=>[u.x,u.y,u.n,u.cohesion,u.fatigue].every(Number.isFinite)));
   if(mode&&r>0&&packet.before.astra.balanceV1)assert.equal(q.profile.restoredBalance,true);
   if(r===0)assert.ok(v.meleeHits>0);
   rounds.push({...v,overlaps:m.overlaps,deep:m.deep,peak:m.peak,connected:m.connected,maxStep:m.maxStep});
   if(q.result.state.result)break;
   packet={before:q.result.state,orders:structuredClone(p.orders),observer:false};
  }
  runs[String(mode)]=rounds;
 }
 console.log(JSON.stringify({experiment:'V17-long-mass',runs}));
});
for(const seed of [6,7])for(const headOn of [false,true])test('V17 full stack independent friendly '+(headOn?'head-on':'crossing')+' '+seed,()=>{
 const {p,goals}=crossingFixture(seed,headOn),runs={};
 for(const mode of ['reservationFlow','extraction']){
  let packet=structuredClone(p),rounds=[];
  for(let r=0;r<3;r++){
   const q=flowPlay(packet,mode),m=measure(q),progress=flowProgress(p,q,goals);
   safety(m);assert.equal(q.profile.meleeHits,0);
   assert.ok(progress.every(x=>x.n===p.before.units.find(u=>u.id===x.id).n));
   rounds.push({progress,overlaps:m.overlaps,flow:q.profile.friendlyFlow,reorg:q.profile.reorganization,p95:m.tickP95});
   const orders=structuredClone(p.orders);for(const x of progress)if(x.distance<=2.5)orders[x.id]={kind:'hold',path:[]};
   packet={before:q.result.state,orders,observer:false};
  }
  runs[mode]=rounds;
 }
 console.log(JSON.stringify({experiment:'V17-full-traffic',seed,headOn,runs}));
 assert.ok(runs.extraction[2].progress.every(x=>x.progress>.7),'Full stack failed traffic progress gate');
});
for(const name of ['archers','infantry','pikes','combined'])test('V17 full stack '+name,()=>{
 const p=fixture(name,0),runs={};
 for(const mode of [false,'extraction']){
  const q=runPacket(p,mode),v=qualificationSummary(p,q),m=measure(q);
  assert.ok(v.stats.impacts>0||name==='combined'&&v.meleeHits>0,'Mounted or mixed contact absent');
  assert.ok(q.result.state.units.every(u=>[u.x,u.y,u.n,u.cohesion].every(Number.isFinite)));
  if(mode){safety(m);assert.ok(v.balance.impactContacts>0||name==='combined')}
  runs[String(mode)]={...v,deep:m.deep,peak:m.peak,overlaps:m.overlaps,maxStep:m.maxStep,connected:m.connected,survivors:m.survivors};
 }
 console.log(JSON.stringify({experiment:'V17-full-arms',name,runs}));
});
test('V17 full stack native obstacle passage and reunion',()=>{
 const p=fixture('redirect'),home=p.before.terrain.crofts.homes[0],u=p.before.units.find(u=>u.id===0);
 u.x=home.x-19;u.y=home.y;p.orders[0]={kind:'move',path:[{x:home.x+20,y:home.y}]};
 const runs={};
 for(const mode of [false,'extraction']){
  let packet=structuredClone(p),rounds=[];
  for(let r=0;r<2;r++){
   const q=runPacket(packet,mode),{trace,state}=q.result,{actors,data}=trace,stride=actors.length*5,m=measure(q);
   for(let base=0;base<data.length;base+=stride)for(let i=0;i<actors.length;i++)if(actors[i].id===0){
    const j=base+i*5;assert.ok(distanceRect({x:data[j]/20,y:data[j+1]/20},home)>0,'Body inside house');
   }
   safety(m);const end=state.units.find(u=>u.id===0);
   if(r===0)assert.ok(end.x>home.x+5,'Formation did not pass obstacle');
   rounds.push({advance:round(end.x-u.x),cohesion:round(end.cohesion),reunion:reunion(q.result),p95:m.tickP95});
   packet={before:state,orders:structuredClone(p.orders),observer:false};
  }
  runs[String(mode)]=rounds;
 }
 console.log(JSON.stringify({experiment:'V17-full-obstacle',runs}));
 assert.ok(runs.extraction[1].reunion.last>=.95,'Formation did not reunite after obstacle');
});

function fearFixture(n=8){
 const g={u:{morale:35,rout:false},t:{discipline:1}};
 const b={count:n,hp:new Float32Array(n).fill(1),panic:new Float32Array(n),nerve:new Float32Array(n).fill(10),groups:[g],group:Array(n).fill(g)};
 b.human=createHuman(b);return b;
}
test('VI1 local fear cannot jump across an unexposed chain in one tick',()=>{
 const a=fearFixture(),b=fearFixture();a.panic[0]=b.panic[0]=2.6;
 for(let tick=0;tick<25;tick++){
  for(const [q,reverse] of [[a,false],[b,true]]){
   beginHumanTick(q);
   for(let k=1;k<q.count;k++){
    const i=reverse?q.count-k:k;
    updateHumanNerve(q,i,0,q.human.previous[i-1],0,1);
   }
  }
  assert.deepEqual(a.panic,b.panic);assert.deepEqual(a.nerve,b.nerve);
  assert.deepEqual(a.human.exposure,b.human.exposure);
  if(tick<4)assert.equal(a.panic[2],0);
 }
 assert.ok(a.human.contagionStarts>0,'Fear failed to propagate');
 assert.equal(a.panic[7],0,'Distant actor panicked without exposure time');
});
test('VI1 low morale alone does not force an actor into panic',()=>{
 const b=fearFixture(3);b.group[0].u.morale=5;b.group[0].u.rout=true;
 for(let k=0;k<100;k++){beginHumanTick(b);for(let i=0;i<b.count;i++)updateHumanNerve(b,i,0,0,0,0)}
 assert.equal(b.human.starts,0);
 assert.ok(!isFleeing(b,0));
 b.panic[0]=2.6;assert.ok(isFleeing(b,0));
});
test('VI1 heterogeneous thresholds and exact personal exposure checkpoint',()=>{
 const b=fearFixture(8);assert.ok(new Set(Array.from({length:8},(_,i)=>susceptibility(i).threshold)).size===8);
 b.human.exposure.set([.1,.2,.3,.4,1,2,3,0]);
 const row=saveHuman(b),q=fearFixture(8);
 assert.ok(restoreHuman(q,JSON.parse(JSON.stringify(row))));
 assert.deepEqual(b.human.exposure,q.human.exposure);
 assert.deepEqual(saveHuman(q),row);
 assert.throws(()=>restoreHuman(q,{...row,count:9}));
 assert.throws(()=>restoreHuman(q,{...row,packed:'AA=='}));
});
function humanPlay(p,enabled,headless=false){
 const packet=structuredClone(p),profile={livingFormations:'extraction',humanFactor:enabled===true?'localPanic':enabled||undefined,measureTicks:true,measureMelee:true,measureHumanTimeline:true};
 const result=resolveAstra(packet.before,packet.orders,packet.observer,profile,false,headless);return {result,profile};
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
for(const seed of [0,1,2,3,4,5])test('VI2 native vulnerable regiment '+seed,()=>{
 const p=fixture('rout',seed),runs={};
 for(const enabled of (seed%2?['boundedPanic',true,false]:[false,true,'boundedPanic'])){
  const q=humanPlay(p,enabled),m=measure(q),v=q.profile, timeline=fearTimeline(q,0);
  // Old models are measured comparators, even if their own geometry
  // violates the physical gate. Log before asserting candidate safety.
  console.log(JSON.stringify({experiment:'VI2-rout-case',seed,mode:enabled,peak:m.peak,deep:m.deep,n:m.n,maxStep:m.maxStep,overlaps:m.overlaps,meleeHits:v.meleeHits,timeline,human:v.human,survivors:m.survivors}));
  assert.ok(v.meleeHits>0);
  if(enabled==='boundedPanic'){
   safety(m);
   assert.ok(v.human.starts>0,'No individual panic in vulnerable fixture');
   assert.equal(v.human.calmStarts,0);
   assert.ok(timeline.maxFraction<.2,'Single-tick mass panic remains');
   if(seed===0){const again=humanPlay(p,'boundedPanic');assert.deepEqual(q.result.trace,again.result.trace);assert.deepEqual(q.result.state,again.result.state)}
  }
  runs[String(enabled)]={timeline,human:v.human,seconds:m.seconds,overlaps:m.overlaps,deep:m.deep,meleeHits:v.meleeHits,survivors:m.survivors,p95:m.tickP95};
 }
 console.log(JSON.stringify({experiment:'VI2-rout',seed,runs}));
});
test('VI1 native recovery checkpoint preserves exposure and deterministic continuation',()=>{
 const p=fixture('rout',0),q=humanPlay(p,true);
 assert.ok(q.result.state.astra.humanV1);
 const next={before:JSON.parse(JSON.stringify(q.result.state)),orders:p.orders,observer:false};
 const a=humanPlay(next,true),b=humanPlay(next,true);
 assert.equal(a.profile.restoredHuman,true);
 assert.deepEqual(a.result.trace,b.result.trace);assert.deepEqual(a.result.state,b.result.state);
});
test('VI1 healthy isolated march stays exact',()=>{
 const p=fixture('redirect',0),a=humanPlay(p,false),b=humanPlay(p,true);
 assert.equal(b.profile.human.starts,0);
 assert.deepEqual(a.result.trace,b.result.trace);
 // No extra sidecar for actors with no sustained threat exposure.
 assert.equal(b.result.state.astra.humanV1,undefined);
 assert.deepEqual(a.result.state,b.result.state);
});

test('VI2 closed fear loop loses credibility and recovers without external danger',()=>{
 const b=fearFixture(8);b.human=createHuman(b,true);
 b.panic.fill(2.6);b.human.danger.fill(1);b.human.exposure.fill(1);
 for(let tick=0;tick<160;tick++){
  beginHumanTick(b);
  for(let i=0;i<b.count;i++){
   const j=(i+1)%b.count;
   updateHumanNerve(b,i,0,b.human.previous[j],0,1,b.human.previous[j]?b.human.previousDanger[j]:0);
  }
  for(let i=0;i<b.count;i++)b.panic[i]-=.1;
  if(tick===30)assert.ok(Math.max(...b.human.danger)<.3);
 }
 assert.ok(b.panic.every(x=>x<=0),'Fear loop never recovered');
 assert.ok(b.human.danger.every(x=>x<.001));
 assert.ok(b.human.exposure.every(x=>x===0));
});
test('VI2 credible local fear relays with delay and independent of sensing order',()=>{
 const a=fearFixture(),b=fearFixture();a.human=createHuman(a,true);b.human=createHuman(b,true);
 for(const q of [a,b]){q.panic[0]=2.6;q.human.danger[0]=1}
 for(let tick=0;tick<20;tick++){
  for(const [q,reverse] of [[a,false],[b,true]]){
   beginHumanTick(q);
   updateHumanNerve(q,0,3,0,1,0);
   for(let k=1;k<q.count;k++){
    const i=reverse?q.count-k:k,j=i-1;
    updateHumanNerve(q,i,0,q.human.previous[j],0,1,q.human.previous[j]?q.human.previousDanger[j]:0);
   }
   for(let i=0;i<q.count;i++)q.panic[i]-=.1;
  }
  assert.deepEqual(a.panic,b.panic);assert.deepEqual(a.nerve,b.nerve);assert.deepEqual(a.human.danger,b.human.danger);
  if(tick<4)assert.equal(a.human.danger[2],0);
 }
 assert.ok(a.human.contagionStarts>0,'No credible propagation');
 assert.ok(a.panic[7]<=0,'Distant actor panicked before exposure');
});
test('VI2 v2 threat memory checkpoint and legacy v1 import',()=>{
 const b=fearFixture(8);b.human=createHuman(b,true);b.human.danger.set([0,.2,.3,.4,.5,.6,.7,1]);b.human.exposure.fill(.8);
 const record=saveHuman(b),q=fearFixture(8);q.human=createHuman(q,true);
 assert.equal(record.version,2);assert.ok(restoreHuman(q,JSON.parse(JSON.stringify(record))));
 assert.deepEqual(b.human.danger,q.human.danger);assert.deepEqual(b.human.exposure,q.human.exposure);
 const legacy=fearFixture(8);legacy.human.exposure.fill(.5);
 assert.ok(restoreHuman(q,saveHuman(legacy)));assert.deepEqual(q.human.exposure,legacy.human.exposure);
 assert.throws(()=>restoreHuman(q,{...record,packed:'AA=='}));
});
test('VI2 quiet march exact and native checkpoint recovery',()=>{
 const p=fixture('redirect',0),a=humanPlay(p,false),b=humanPlay(p,'boundedPanic');
 assert.equal(b.profile.human.starts,0);assert.deepEqual(a.result.trace,b.result.trace);assert.deepEqual(a.result.state,b.result.state);
 const r=fixture('rout',0),first=humanPlay(r,'boundedPanic');
 assert.ok(first.result.state.astra.humanV1);
 const packet={before:JSON.parse(JSON.stringify(first.result.state)),orders:r.orders,observer:false};
 const x=humanPlay(packet,'boundedPanic'),y=humanPlay(packet,'boundedPanic');
 assert.equal(x.profile.restoredHuman,true);assert.deepEqual(x.result.trace,y.result.trace);assert.deepEqual(x.result.state,y.result.state);
 console.log(JSON.stringify({experiment:'VI2-round-recovery',first:fearTimeline(first,0),second:fearTimeline(x,0),human:x.profile.human}));
});

test('VI3 defensive withdrawal needs personal vulnerability and local threat',()=>{
 const vulnerable=defensiveWithdrawal(12,8,19,.6,3,1);
 assert.ok(vulnerable>.9);
 assert.equal(defensiveWithdrawal(80,8,19,.6,3,1),0);
 assert.equal(defensiveWithdrawal(12,80,19,.6,3,1),0);
 assert.equal(defensiveWithdrawal(12,8,19,0,3,1),0);
 assert.equal(defensiveWithdrawal(12,8,19,.6,0,1),0);
 assert.ok(defensiveWithdrawal(19,14,19,.3,3,.8)<vulnerable);
});
for(const seed of [0,1,2,3,4,5])test('VI3 vulnerable regiment defensive disengagement '+seed,()=>{
 const p=fixture('rout',seed),runs={};
 for(const mode of (seed%2?['defensivePanic','boundedPanic']:['boundedPanic','defensivePanic'])){
  const q=humanPlay(p,mode),m=measure(q),v=q.profile,timeline=fearTimeline(q,0);
  const unit=q.result.state.units.find(u=>u.id===0);
  runs[mode]={timeline,human:v.human,seconds:m.seconds,overlaps:m.overlaps,deep:m.deep,peak:m.peak,n:m.n,meleeHits:v.meleeHits,survivors:m.survivors,p95:m.tickP95,end:{x:unit.x,y:unit.y,morale:unit.morale,cohesion:unit.cohesion}};
  console.log(JSON.stringify({experiment:'VI3-defensive-case',seed,mode,...runs[mode]}));
  if(mode==='defensivePanic'){
   safety(m);assert.ok(v.meleeHits>0&&v.human.starts>0);
   assert.ok(v.human.defensiveTicks>0,'Local defensive movement not exercised');
   assert.equal(v.human.calmStarts,0);
   assert.ok(timeline.maxFraction<.2,'Single-tick mass panic remains');
   if(seed===0){const repeat=humanPlay(p,mode);assert.deepEqual(q.result.trace,repeat.result.trace);assert.deepEqual(q.result.state,repeat.result.state)}
  }
 }
 console.log(JSON.stringify({experiment:'VI3-defensive',seed,runs}));
 // Losses and escape progress are measured separately. A new retreat
 // behavior is not qualified solely because the panic curve looks good.
});
for(const [name,seed] of [['redirect',0],['swords',0],['spears',1]])test('VI3 control '+name+' '+seed,()=>{
 const p=fixture(name,seed),a=humanPlay(p,'boundedPanic'),b=humanPlay(p,'defensivePanic'),m=measure(b);
 console.log(JSON.stringify({experiment:'VI3-control',name,seed,baseline:{human:a.profile.human,survivors:measure(a).survivors},candidate:{human:b.profile.human,survivors:m.survivors,overlaps:m.overlaps,deep:m.deep,peak:m.peak}}));
 safety(m);
 if(name==='redirect'){
  assert.equal(b.profile.human.defensiveTicks,0);assert.deepEqual(a.result.trace,b.result.trace);assert.deepEqual(a.result.state,b.result.state);
 }
});
test('VI3 native checkpoint preserves personal fear across defensive motion',()=>{
 const p=fixture('rout',0),q=humanPlay(p,'defensivePanic');
 assert.ok(q.result.state.astra.humanV1);
 const next={before:JSON.parse(JSON.stringify(q.result.state)),orders:p.orders,observer:false};
 const a=humanPlay(next,'defensivePanic'),b=humanPlay(next,'defensivePanic');
 assert.equal(a.profile.restoredHuman,true);
 assert.deepEqual(a.result.trace,b.result.trace);assert.deepEqual(a.result.state,b.result.state);
});

test('VI4 work and rest have distinct bounded fatigue costs',()=>{
 const rest=fatigueStep(50,0,false,false,false,0,false);
 const march=fatigueStep(50,1,false,false,false,0,false);
 const melee=fatigueStep(50,.3,true,true,false,.4,false);
 const fleeing=fatigueStep(50,1.4,false,false,false,0,true);
 assert.ok(rest<50&&march>50&&melee>march&&fleeing>march);
 assert.equal(fatigueStep(0,0,false,false,false,0,false),0);
 assert.equal(fatigueStep(100,2,true,true,true,1,true),100);
 assert.ok(fatigueStep(50,.2,true,false,true,.8,false)>fatigueStep(50,.2,true,false,false,0,false));
});
test('VI4 individual fatigue exact checkpoint and old save initialization',()=>{
 const p=fixture('swords',0),F=E.forState(p.before),b=muster(p.before,F),q=muster(p.before,F);
 b.physiology=createPhysiology(b);q.physiology=createPhysiology(q);
 assert.equal(personalFatigue(b,0),Math.fround(b.groups[0].u.fatigue));
 b.physiology.fatigue.set([0,12.25,63.5,100]);
 const record=savePhysiology(b);assert.ok(restorePhysiology(q,JSON.parse(JSON.stringify(record))));
 assert.deepEqual(b.physiology.fatigue,q.physiology.fatigue);
 assert.deepEqual(savePhysiology(q),record);
 assert.throws(()=>restorePhysiology(q,{...record,count:b.count+1}));
 assert.throws(()=>restorePhysiology(q,{...record,packed:'AA=='}));
 b.physiology.fatigue[0]=NaN;assert.throws(()=>restorePhysiology(q,savePhysiology(b)));
});
function physPlay(p,enabled,headless=false){
 const packet=structuredClone(p),profile={livingFormations:'extraction',humanFactor:'defensivePanic',physiology:enabled===true?'individual':enabled||undefined,measureTicks:true,measureMelee:true};
 const result=resolveAstra(packet.before,packet.orders,packet.observer,profile,false,headless);
 return {result,profile};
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
for(const [name,seed] of [['swords',10],['spears',11],['rout',10],['rout',11],['archers',10],['combined',11]])test('VI4 native individual exertion '+name+' '+seed,()=>{
 const p=fixture(name,seed),runs={};
 for(const enabled of (seed%2?[true,false]:[false,true])){
  const q=physPlay(p,enabled),m=measure(q),v=q.profile;
  runs[String(enabled)]={seconds:m.seconds,overlaps:m.overlaps,peak:m.peak,deep:m.deep,n:m.n,meleeHits:v.meleeHits,survivors:m.survivors,p95:m.tickP95,physiology:v.physiologySummary,human:v.human,units:q.result.state.units.map(u=>({id:u.id,n:u.n,fatigue:u.fatigue,cohesion:u.cohesion,rout:u.rout}))};
  console.log(JSON.stringify({experiment:'VI4-case',name,seed,enabled,...runs[String(enabled)]}));
  if(enabled){
   safety(m);fatigueAudit(q);
   assert.ok(v.physiologySummary.contactTicks>0||q.result.stats.impacts>0);
   assert.ok(v.physiologySummary.attackStarts>0);
   assert.ok(v.physiologySummary.groups.some(g=>g.sd>.1),'No individual differentiation');
   if(name==='rout')assert.equal(v.human.calmStarts,0);
  }
 }
 console.log(JSON.stringify({experiment:'VI4-paired',name,seed,runs}));
});
test('VI4 native isolated rest reduces fatigue without drifting stationary bodies',()=>{
 const p=fixture('redirect',0);delete p.before.terrain.crofts;
 for(const u of p.before.units){u.fatigue=50;p.orders[u.id]={kind:'hold',path:[]}}
 const q=physPlay(p,true),b=fatigueAudit(q),m=measure(q);safety(m);
 assert.equal(q.profile.physiologySummary.attackStarts,0);
 assert.ok(q.profile.physiologySummary.restTicks>0);
 for(const g of b.groups)assert.ok(g.u.fatigue<50&&g.u.fatigue>35);
 assert.ok(q.result.state.units.every(u=>Math.hypot(u.x-p.before.units.find(v=>v.id===u.id).x,u.y-p.before.units.find(v=>v.id===u.id).y)<1));
});
test('VI4 native 90 second exertion and deterministic fatigue restore',()=>{
 const p=qualificationPacket(13,6),runs=[];
 let packet=structuredClone(p);
 for(let i=0;i<3;i++){
  const q=physPlay(packet,true),m=measure(q);
  safety(m);fatigueAudit(q);
  if(i===0)assert.ok(q.profile.meleeHits>0);
  if(i>0)assert.equal(q.profile.restoredPhysiology,true);
  if(i===1){const a=physPlay(packet,true);assert.deepEqual(q.result.trace,a.result.trace);assert.deepEqual(q.result.state,a.result.state)}
  runs.push({seconds:m.seconds,deep:m.deep,peak:m.peak,overlaps:m.overlaps,p95:m.tickP95,p99:m.tickP99,physiology:q.profile.physiologySummary,meleeHits:q.profile.meleeHits,live:q.result.state.units.reduce((n,u)=>n+u.n,0)});
  if(q.result.state.result)break;
  packet={before:JSON.parse(JSON.stringify(q.result.state)),orders:structuredClone(p.orders),observer:false};
 }
 console.log(JSON.stringify({experiment:'VI4-long',runs}));
});

test('VI5 local relief requires real fatigue difference and rear adjacent lane',()=>{
 assert.ok(Number.isFinite(reliefScore(28,5,-1,1,1)));
 for(const args of [[11,0,-1,1,1],[28,23,-1,1,1],[28,5,1,1,1],[28,5,-1,0,1],[28,5,-4,1,1]])assert.equal(reliefScore(...args),Infinity);
});
test('VI5 rotation checkpoint preserves pair and never changes physical state',()=>{
 const p=fixture('swords',0),F=E.forState(p.before),b=muster(p.before,F),q=muster(p.before,F);
 b.rotation=createRotation(b);q.rotation=createRotation(q);
 const old=new Uint8Array(b.buffer).slice();
 b.rotation.partner[0]=1;b.rotation.partner[1]=0;b.rotation.role[0]=-1;b.rotation.role[1]=1;b.rotation.age[0]=b.rotation.age[1]=1.25;b.rotation.cooldown[2]=4.5;
 const record=saveRotation(b);assert.ok(restoreRotation(q,JSON.parse(JSON.stringify(record))));
 assert.deepEqual(saveRotation(q),record);assert.deepEqual(new Uint8Array(b.buffer),old);
 assert.throws(()=>restoreRotation(q,{...record,rows:[[0,1,-1,1,0]]}));
});
function tiredFrontFixture(seed){
 const p=pressureFixture(seed);delete p.before.terrain.crofts;
 for(const u of p.before.units){u.fatigue=15;u.morale=100;u.cohesion=100;u.form='block'}
 const b=muster(p.before,E.forState(p.before));b.physiology=createPhysiology(b);
 for(const g of b.groups){
  const fs=b.forward.subarray(g.start,g.end),front=Math.max(...fs);
  for(let i=g.start;i<g.end;i++)b.physiology.fatigue[i]=b.forward[i]>=front-.1?38:4;
  let sum=0;for(let i=g.start;i<g.end;i++)sum+=b.physiology.fatigue[i];
  g.u.fatigue=sum/(g.end-g.start);
 }
 p.before.astra=checkpoint(b,87123+seed,[]);p.before.astra.physiologyV1=savePhysiology(b);
 return p;
}
for(const seed of [0,1,4,5])test('VI8 native exhausted front rank relief '+seed,()=>{
 const p=tiredFrontFixture(seed),runs={};
 for(const mode of (seed%2?['readyRelief','corridor','individual']:['individual','corridor','readyRelief'])){
  const q=physPlay(p,mode),m=measure(q),v=q.profile;
  runs[mode]={seconds:m.seconds,n:m.n,overlaps:m.overlaps,deep:m.deep,peak:m.peak,meleeHits:v.meleeHits,survivors:m.survivors,rotation:v.rotation,physiology:v.physiologySummary,p95:m.tickP95};
  console.log(JSON.stringify({experiment:'VI8-relief-case',seed,mode,...runs[mode]}));
  if(mode==='readyRelief'){
   safety(m);fatigueAudit(q);
   assert.ok(v.rotation.starts>0&&v.rotation.activeTicks>0,'No local relief movement');
   assert.ok(v.rotation.handoffs>0,'No covered handoff');
   assert.ok(v.rotation.yieldTicks>0,'No local yielding');
   assert.ok(v.rotation.completed>0,'No actual front rank passage');
   if(seed===0){const repeat=physPlay(p,mode);assert.deepEqual(q.result.trace,repeat.result.trace);assert.deepEqual(q.result.state,repeat.result.state)}
  }
 }
 console.log(JSON.stringify({experiment:'VI8-relief',seed,runs}));
});
test('VI5 unthreatened movement and rest preserve VI4 exactly',()=>{
 const p=fixture('redirect',0),a=physPlay(p,'individual'),b=physPlay(p,'rotation');
 assert.equal(b.profile.rotation.starts,0);assert.deepEqual(a.result.trace,b.result.trace);assert.deepEqual(a.result.state,b.result.state);
});
test('VI8 native three-round spontaneous relief in 2100 actor battle',()=>{
 const p=qualificationPacket(13,6),runs={};
 for(const mode of ['individual','corridor','readyRelief']){
  let packet=structuredClone(p),rounds=[];
  for(let i=0;i<3;i++){
   const q=physPlay(packet,mode),m=measure(q),v=q.profile;fatigueAudit(q);
   if(mode==='readyRelief')safety(m);
   if(i>0)assert.equal(v.restoredPhysiology,true);
   rounds.push({seconds:m.seconds,n:m.n,overlaps:m.overlaps,deep:m.deep,peak:m.peak,p95:m.tickP95,meleeHits:v.meleeHits,rotation:v.rotation,physiology:v.physiologySummary,live:q.result.state.units.reduce((n,u)=>n+u.n,0)});
   if(q.result.state.result)break;
   packet={before:JSON.parse(JSON.stringify(q.result.state)),orders:structuredClone(p.orders),observer:false};
  }
  runs[mode]=rounds;
 }
 console.log(JSON.stringify({experiment:'VI8-spontaneous',runs}));
 assert.ok(runs.readyRelief.reduce((n,r)=>n+r.rotation.starts,0)>0,'No spontaneous relief requests');
 assert.ok(runs.readyRelief.reduce((n,r)=>n+r.rotation.immediateHandoffs,0)>0,'No immediate covered replacement');
 assert.ok(runs.readyRelief.reduce((n,r)=>n+r.rotation.completed,0)>Math.max(3,runs.corridor.reduce((n,r)=>n+r.rotation.completed,0)),'No improvement over covered handoff and corridor');
});

test('VI6 handoff checkpoint preserves phase and fixed lanes, rejects incomplete pair',()=>{
 const p=fixture('swords',0),F=E.forState(p.before),b=muster(p.before,F),q=muster(p.before,F);
 b.rotation=createRotation(b,true);q.rotation=createRotation(q,true);
 const r=b.rotation;r.partner[0]=1;r.partner[1]=0;r.role[0]=-1;r.role[1]=1;
 r.age[0]=r.age[1]=2.5;r.phase[0]=r.phase[1]=2;r.axis[0]=r.axis[1]=.35;r.lane[0]=100;r.lane[1]=101.3;
 const record=saveRotation(b);assert.ok(restoreRotation(q,JSON.parse(JSON.stringify(record))));
 assert.deepEqual(saveRotation(q),record);
 assert.throws(()=>restoreRotation(q,{...record,rows:[record.rows[0]]}));
 assert.deepEqual(saveRotation(q),record);
});
test('VI6 healthy quiet movement exact parity',()=>{
 const p=fixture('redirect',0),a=physPlay(p,'individual'),b=physPlay(p,'handoff');
 assert.equal(b.profile.rotation.starts,0);assert.deepEqual(a.result.trace,b.result.trace);assert.deepEqual(a.result.state,b.result.state);
});

test('VI7 corridor yields only behind a withdrawing soldier and away from the lane',()=>{
 const l=corridorYield(-1,-.35,2),r=corridorYield(-1,.35,2);
 assert.ok(l.forward<0&&r.forward<0&&l.across<0&&r.across>0);
 assert.equal(l.forward,r.forward);assert.equal(l.across,-r.across);
 for(const args of [[1,0,2],[-4,0,2],[-1,1.5,2]])assert.equal(corridorYield(...args),null);
});
test('VI7 isolated march exact parity',()=>{
 const p=fixture('redirect',0),a=physPlay(p,'individual'),b=physPlay(p,'corridor');
 assert.equal(b.profile.rotation.starts,0);assert.equal(b.profile.rotation.yieldTicks,0);
 assert.deepEqual(a.result.trace,b.result.trace);assert.deepEqual(a.result.state,b.result.state);
});

test('VI8 near-front relief prefers short lateral coverage without relaxing fatigue requirements',()=>{
 const short=readyReliefScore(28,5,-.1,1,1),deep=readyReliefScore(28,5,-2,1,1);
 assert.ok(Number.isFinite(short)&&short<deep);
 for(const args of [[11,0,-.1,1,1],[28,23,-.1,1,1],[28,5,.8,1,1],[28,5,-.1,0,1],[28,5,-4,1,1]])assert.equal(readyReliefScore(...args),Infinity);
});
test('VI8 isolated march exact parity',()=>{
 const p=fixture('redirect',0),a=physPlay(p,'individual'),b=physPlay(p,'readyRelief');
 assert.equal(b.profile.rotation.starts,0);assert.equal(b.profile.rotation.yieldTicks,0);
 assert.deepEqual(a.result.trace,b.result.trace);assert.deepEqual(a.result.state,b.result.state);
});

test('VI9 reserve checkpoint and physical recovery target are independent of position',()=>{
 const packet=fixture('swords',0),F=E.forState(packet.before),b=muster(packet.before,F),q=muster(packet.before,F);
 b.rotation=createRotation(b,true,true,true,true);q.rotation=createRotation(q,true,true,true,true);
 b.rotation.rest[0]=6;b.rotation.restX[0]=b.x[0]-2;b.rotation.restY[0]=b.y[0];
 const initial=new Uint8Array(b.buffer).slice(),record=saveReserve(b),v=reserveVelocity(b,0);
 assert.ok(v.x<0&&Math.abs(v.y)<1e-5);assert.deepEqual(new Uint8Array(b.buffer),initial);
 assert.ok(restoreReserve(q,JSON.parse(JSON.stringify(record))));assert.deepEqual(saveReserve(q),record);
 assert.throws(()=>restoreReserve(q,{...record,rows:[record.rows[0],record.rows[0]]}));
 assert.deepEqual(saveReserve(q),record);
});
test('VI9 unthreatened movement unchanged',()=>{
 const p=fixture('redirect',0),a=physPlay(p,'readyRelief'),b=physPlay(p,'reserveRelief');
 assert.equal(b.profile.rotation.reserveEntries,0);assert.deepEqual(a.result.trace,b.result.trace);assert.deepEqual(a.result.state,b.result.state);
});
for(const seed of [0,1,4,5])test('VI9 actual recovery after relief '+seed,()=>{
 const p=tiredFrontFixture(seed),a=physPlay(p,'readyRelief'),b=physPlay(p,'reserveRelief'),m=measure(b);
 console.log(JSON.stringify({experiment:'VI9-rest',seed,baseline:a.profile.rotation,candidate:b.profile.rotation,overlaps:m.overlaps,deep:m.deep,peak:m.peak,survivors:m.survivors,physiology:b.profile.physiologySummary}));
 safety(m);fatigueAudit(b);assert.ok(b.profile.rotation.completed>0);
 assert.equal(b.profile.rotation.completed,b.profile.rotation.reserveEntries);
 assert.ok(b.profile.rotation.reserveTicks>0);
});
test('VI9 mass actual fatigue recovery and checkpoint replay',()=>{
 const p=qualificationPacket(13,6),runs=[];
 let packet=structuredClone(p);
 for(let i=0;i<3;i++){
  const q=physPlay(packet,'reserveRelief'),m=measure(q);safety(m);fatigueAudit(q);
  if(i>0&&packet.before.astra.reserveV1)assert.equal(q.profile.restoredReserve,true);
  if(i===1){const again=physPlay(packet,'reserveRelief');assert.deepEqual(q.result.trace,again.result.trace);assert.deepEqual(q.result.state,again.result.state)}
  runs.push({rotation:q.profile.rotation,seconds:m.seconds,overlaps:m.overlaps,deep:m.deep,peak:m.peak,p95:m.tickP95,live:q.result.state.units.reduce((n,u)=>n+u.n,0),physiology:q.profile.physiologySummary});
  if(q.result.state.result)break;
  packet={before:JSON.parse(JSON.stringify(q.result.state)),orders:structuredClone(p.orders),observer:false};
 }
 console.log(JSON.stringify({experiment:'VI9-mass-rest',runs}));
 assert.ok(runs.reduce((n,r)=>n+r.rotation.completed,0)>3,'Mass completion regression');
 assert.ok(runs.reduce((n,r)=>n+r.rotation.reserveRecoveredTicks,0)>0,'No actual recovery after rotation');
});

function turningPlay(p,enabled){
 const packet=structuredClone(p),profile={livingFormations:'extraction',humanFactor:'defensivePanic',physiology:'reserveRelief',adaptiveTurn:enabled,measureTicks:true,measureMelee:true,measureHumanTimeline:true};
 return {result:resolveAstra(packet.before,packet.orders,packet.observer,profile),profile};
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
test('VI10 half-turn preserves every physical actor and desired world slot',()=>{
 const p=turnFixture(0,Math.PI),b=muster(p.before,E.forState(p.before)),g=b.groups[0];
 const bytes=new Uint8Array(b.buffer).slice(),f=b.forward.slice(),l=b.lateral.slice();
 reverseSlots(g,b);
 for(let i=g.start;i<g.end;i++){assert.equal(b.forward[i],-f[i]);assert.equal(b.lateral[i],-l[i])}
 assert.deepEqual(new Uint8Array(b.buffer),bytes);
 reverseSlots(g,b);assert.deepEqual(b.forward,f);assert.deepEqual(b.lateral,l);
});
for(const seed of [0,1,4,5])test('VI10 native about-face without rank crossing '+seed,()=>{
 const p=turnFixture(seed,Math.PI),runs={};
 for(const enabled of (seed%2?[true,false]:[false,true])){
  const q=turningPlay(p,enabled),m=measure(q),motion=turnMotion(q,0,Math.PI);
  runs[enabled?'candidate':'baseline']={motion,overlaps:m.overlaps,deep:m.deep,peak:m.peak,turning:q.profile.turning,p95:m.tickP95};
  if(enabled){safety(m);assert.equal(q.profile.turning.aboutFaces,1);assert.ok(motion.forward>20,'No actual reverse march');
   assert.ok(q.result.state.astra.reorganizationV1?.groups.some(g=>g.id===0&&g.packed),'Reversed slots not persisted');
   const again=turningPlay(p,true);assert.deepEqual(q.result.trace,again.result.trace);assert.deepEqual(q.result.state,again.result.state);
  }
 }
 console.log(JSON.stringify({experiment:'VI10-about-face',seed,runs}));
 assert.ok(runs.candidate.motion.lateral<runs.baseline.motion.lateral*.4,'Excessive sideways traversal');
});
test('VI10 modest ordered turn retains native wheeling',()=>{
 const p=turnFixture(0,Math.PI/6),a=turningPlay(p,false),b=turningPlay(p,true);
 assert.equal(b.profile.turning.aboutFaces,0);
 assert.deepEqual(a.result.trace,b.result.trace);assert.deepEqual(a.result.state,b.result.state);
});
test('VI10 initial routed infantry move away without rotating slots',()=>{
 const p=turnFixture(0,Math.PI,true),a=turningPlay(p,false),b=turningPlay(p,true),m=measure(b);
 const baseline=turnMotion(a,0,Math.PI),candidate=turnMotion(b,0,Math.PI);
 console.log(JSON.stringify({experiment:'VI10-routed',baseline,candidate,turning:b.profile.turning,overlaps:m.overlaps,deep:m.deep,peak:m.peak}));
 safety(m);assert.ok(m.seconds>=29.9,'Rout fixture ended before observation window');assert.ok(b.profile.turning.routTicks>0);assert.equal(b.profile.turning.aboutFaces,0);
 assert.ok(candidate.forward>20);assert.ok(candidate.lateral<baseline.lateral*.4);
});
for(const seed of [0,1,4,5])test('VI10 spontaneous panic releases rank targets '+seed,()=>{
 const p=fixture('rout',seed),a=turningPlay(p,false),b=turningPlay(p,true),m=measure(b),fear=fearTimeline(b,0);
 const baseline=turnMotion(a,0,Math.PI),candidate=turnMotion(b,0,Math.PI);
 console.log(JSON.stringify({experiment:'VI10-panic',seed,baseline,candidate,turning:b.profile.turning,overlaps:m.overlaps,deep:m.deep,peak:m.peak,fear,survivors:m.survivors}));
 safety(m);assert.ok(b.profile.turning.panicTicks>0);assert.ok(fear.first!==null&&fear.maxFraction<.15,'Panic propagation regression');
});

function exhaustionPlay(p,enabled){
 const packet=structuredClone(p),profile={livingFormations:'extraction',humanFactor:'defensivePanic',physiology:'reserveRelief',adaptiveTurn:true,exhaustion:enabled,measureTicks:true,measureMelee:true,measureHumanTimeline:true};
 return {result:resolveAstra(packet.before,packet.orders,packet.observer,profile),profile};
}
test('VI11 bounded exhaustion susceptibility and physical defense',()=>{
 assert.equal(exhaustionLoad(0),0);assert.equal(exhaustionLoad(35),0);
 assert.equal(fatigueVulnerability(35),1);
 assert.ok(exhaustionLoad(75)>exhaustionLoad(50));
 assert.equal(exhaustionLoad(100),1);assert.equal(fatigueVulnerability(100),1.22);
});
test('VI11 identical personal state: exhausted actor breaks earlier under actual threat, never under calm',()=>{
 function onset(fatigue,enabled,threat){
  const p=fixture('swords',0),b=muster(p.before,E.forState(p.before)),i=0;
  b.physiology=createPhysiology(b);b.physiology.fatigue[i]=fatigue;
  b.human=createHuman(b,true,true);b.nerve[i]=28;b.group[i].u.morale=28;
  if(enabled)b.exhaustion={threatSamples:0,peakStrain:0};
  for(let tick=1;tick<=100;tick++){
   beginHumanTick(b);updateHumanNerve(b,i,threat?2:0,0,threat?3:0,3,0);
   if(b.panic[i]>0)return tick;
  }
  return Infinity;
 }
 const baseline=onset(90,false,true),candidate=onset(90,true,true);
 assert.ok(Number.isFinite(candidate)&&candidate<baseline,'Exhaustion did not change threat response');
 assert.equal(onset(90,true,false),Infinity);assert.equal(onset(20,true,true),onset(20,false,true));
 console.log(JSON.stringify({experiment:'VI11-onset',baseline,candidate}));
});
test('VI11 exhausted peaceful march remains exact',()=>{
 const p=turnFixture(0,Math.PI/6);p.before.units[0].fatigue=85;
 const a=exhaustionPlay(p,false),b=exhaustionPlay(p,true);
 assert.equal(b.profile.exhaustionSummary.threatSamples,0);
 assert.equal(b.profile.exhaustionSummary.defenseSamples,0);
 assert.deepEqual(a.result.trace,b.result.trace);assert.deepEqual(a.result.state,b.result.state);
});
for(const seed of [0,1,4,5])test('VI11 native tired line stress and defense '+seed,()=>{
 const p=pressureFixture(seed);delete p.before.terrain.crofts;
 for(const u of p.before.units){u.fatigue=u.side?10:80;u.morale=u.side?90:32;u.cohesion=95}
 const runs={};
 for(const enabled of (seed%2?[true,false]:[false,true])){
  const q=exhaustionPlay(p,enabled),m=measure(q);
  runs[enabled?'candidate':'baseline']={fear:fearTimeline(q,0),survivors:m.survivors,overlaps:m.overlaps,deep:m.deep,peak:m.peak,meleeHits:q.profile.meleeHits,exhaustion:q.profile.exhaustionSummary,p95:m.tickP95};
  if(enabled){
   safety(m);fatigueAudit(q);
   assert.ok(q.profile.exhaustionSummary.threatSamples>0);
   assert.ok(q.profile.exhaustionSummary.defenseSamples>0);
   assert.ok(fearTimeline(q,0).maxFraction<.15);
   if(seed===0){const again=exhaustionPlay(p,true);assert.deepEqual(q.result.trace,again.result.trace);assert.deepEqual(q.result.state,again.result.state)}
  }
 }
 console.log(JSON.stringify({experiment:'VI11-native',seed,runs}));
});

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
test('VI12 quiet march exact parity',()=>{
 const p=turnFixture(0,Math.PI/6),a=regroupPlay(p,false),b=regroupPlay(p,true);
 assert.equal(b.profile.regroupingSummary.starts,0);
 assert.deepEqual(a.result.trace,b.result.trace);assert.deepEqual(a.result.state,b.result.state);
});
for(const seed of [0,1,4,5])test('VI12 dispersed routed unit must gather before rally '+seed,()=>{
 const p=regroupFixture(seed),runs={};
 for(const enabled of [false,true]){
  let packet=structuredClone(p),rounds=[],rally=null,assembly=null;
  for(let k=0;k<4;k++){
   const q=regroupPlay(packet,enabled),m=measure(q),u=q.result.state.units.find(u=>u.id===0);
   const rows=q.profile.humanTimeline.filter(r=>r.id===0);
   const started=rows.find(r=>r.assembly);if(started&&assembly===null)assembly=started.tick;
   const recovered=rows.find(r=>!r.rout);if(recovered&&rally===null)rally=recovered.tick;
   rounds.push({time:q.result.state.time,x:u.x,y:u.y,morale:u.morale,cohesion:u.cohesion,n:u.n,rout:u.rout,overlaps:m.overlaps,deep:m.deep,peak:m.peak,p95:m.tickP95,regroup:q.profile.regroupingSummary});
   console.log(JSON.stringify({experiment:'VI12-round',seed,enabled,round:k,...rounds.at(-1),assembly,rally}));
   if(enabled){
    safety(m);fatigueAudit(q);
    if(k===1){const again=regroupPlay(packet,true);assert.deepEqual(q.result.trace,again.result.trace);assert.deepEqual(q.result.state,again.result.state)}
   }
   if(q.result.state.result||!u.rout)break;
   packet={before:JSON.parse(JSON.stringify(q.result.state)),orders:structuredClone(p.orders),observer:false};
  }
  runs[enabled?'candidate':'baseline']={rounds,assembly,rally};
 }
 console.log(JSON.stringify({experiment:'VI12-regroup',seed,runs}));
 assert.ok(runs.candidate.assembly!==null,'No assembly');
 assert.ok(runs.candidate.rally!==null&&runs.candidate.rally>runs.candidate.assembly&&runs.candidate.rally>600,'No qualified rally');
});
test('VI12 pursuing enemy interrupts assembly across checkpoints',()=>{
 const p=regroupFixture(0),a=regroupPlay(p,true);
 assert.ok(a.result.state.astra.regroupingV1?.groups.some(r=>r.phase===1),'No saved assembly');
 const packet={before:structuredClone(a.result.state),orders:structuredClone(p.orders),observer:false};
 const b=muster(packet.before,E.forState(packet.before)),u=packet.before.units.find(u=>u.id===0),g=b.groups.find(q=>q.u.side===1);
 const dx=u.x+25-g.u.x,dy=u.y-g.u.y;
 for(let i=g.start;i<g.end;i++){b.x[i]+=dx;b.y[i]+=dy}
 g.u.x+=dx;g.u.y+=dy;
 packet.before.astra.packed=checkpoint(b,packet.before.astra.random,packet.before.astra.air).packed;
 const q=regroupPlay(packet,true);
 assert.ok(q.profile.regroupingSummary.restored>0);
 assert.ok(q.profile.regroupingSummary.interruptions>0);
 assert.equal(q.profile.regroupingSummary.completed,0);
 const m=measure(q);safety(m);
 console.log(JSON.stringify({experiment:'VI12-interrupted',regroup:q.profile.regroupingSummary,survivors:m.survivors,overlaps:m.overlaps,deep:m.deep}));
});
