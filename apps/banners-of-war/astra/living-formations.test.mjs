// Astra V / V1. Run: node --test apps/banners-of-war/astra/living-formations.test.mjs
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './scenarios.mjs';
import {resolveAstra} from './resolve.js';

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
