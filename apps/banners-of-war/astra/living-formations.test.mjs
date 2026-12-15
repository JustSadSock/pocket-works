// Astra V / V1. Run: node --test apps/banners-of-war/astra/living-formations.test.mjs
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './scenarios.mjs';
import {resolveAstra} from './resolve.js';
import {E} from '../engine.js';
import {muster,checkpoint} from './state.js';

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
 const p=structuredClone(packet),profile={livingFormations:mode,measureTicks:true};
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
