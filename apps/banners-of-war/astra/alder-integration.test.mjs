import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {E} from '../engine.js';
import {ALDER_SEED,applyApprovedAlder} from '../approved-alder.js';
import {createPhysicalQuery} from '../battlefield-physical.mjs';
import {createAlderAdmission,ALDER_ENGINE_PROFILE} from './alder-integration.js';
import {createTerrainPhysics} from './terrain-physics.js';
import {integratedAstraProfile} from './integration-profile.js';
import {muster,standing} from './state.js';
import {repairAuthoredDeployment} from './alder-deployment.js';
import {resolveAstra} from './resolve.js';
const F=E.forMap(1200,900);
const prepare=createAlderAdmission({load:async u=>JSON.parse(await readFile(u,'utf8'))});
function setup(type='sword'){
 const state=F.create(ALDER_SEED,[type],['sword'],'adaptive','valley');
 assert.ok(applyApprovedAlder(state,{campaign:false}));
 state.units=state.units.filter(u=>u.id===0||u.id===100);
 state.astra=true;
 return state;
}
test('V75 rejects unadmitted copies, wrong terrain, and forged geometry at solver entry',async()=>{
 const s=setup(),snap=await prepare(s,F);
 assert.deepEqual(snap.counts,{trees:5226,houses:14,external:14});
 assert.equal(snap.objects.length,5240);
 assert.ok(Object.isFrozen(snap.objects)&&snap.objects.every(Object.isFrozen));
 assert.throws(()=>createTerrainPhysics(s,F,'individualPassage',structuredClone(snap)),/not admitted/);
 const bad=structuredClone(snap);bad.objects[0].x+=1;
 await assert.rejects(prepare(s,F,bad),/contour mismatch/);
 const altered=structuredClone(s);altered.terrain.canopy[0]+=.01;
 assert.equal(await prepare(altered,F),null);
 assert.throws(()=>createTerrainPhysics(altered,F,'individualPassage',snap),/not admitted/);
 s.terrain.canopy[0]+=.01;
 assert.throws(()=>createTerrainPhysics(s,F,'individualPassage',snap),/not admitted/);
 assert.equal(await prepare(s,F),null);
});
test('V75 actual circle gap, escape and no canopy authority',async()=>{
 const s=setup(),snap=await prepare(s,F),q=createTerrainPhysics(s,F,'individualPassage',snap);
 const a={x:10.172026698367535,y:659.8543758819868},b={x:16.060097373459072,y:665.270151332015};
 assert.equal(q.bodyBlocked(a,b,.47),false);
 assert.equal(q.bodyBlocked(a,b,1.04),true);
 const query=createPhysicalQuery(snap);
 const o=snap.objects.find(o=>o.kind==='tree'&&o.x>50&&o.x<1150&&o.y>50&&o.y<850&&
   !query.segment({x:o.x,y:o.y},{x:o.x,y:o.y},2).some(h=>h.id!==o.id));
 assert.ok(o);
 const start={x:o.x+.2,y:o.y},out={x:o.x+1.2,y:o.y},through={x:o.x-1.2,y:o.y},r=.47;
 assert.equal(q.bodyBlocked(start,out,r),false);
 assert.equal(q.bodyBlocked(start,through,r),true);
 assert.equal(q.bodyBlocked({x:o.x-1.2,y:o.y},out,r),true);
 assert.equal(q.bodyBlocked({x:o.x-1,y:o.y+1.2},{x:o.x+1,y:o.y+1.2},r),false);
});
for(const [name,a,goal,r] of [
 ['dense forest',{x:1030,y:340},{x:1070,y:340},.47],
 ['second forest',{x:320,y:410},{x:360,y:410},.47],
 ['village infantry',{x:229,y:310},{x:287,y:310},.47],
 ['village mounted',{x:229,y:310},{x:287,y:310},1.04]
])test('V75 actual '+name+' individual traversal',async()=>{
 const s=setup(),snap=await prepare(s,F),q=createTerrainPhysics(s,F,'individualPassage',snap);
 const query=createPhysicalQuery(snap);
 assert.ok(query.segment(a,goal,r).length>=2);
 assert.equal(query.segment(a,a,r).length,0);assert.equal(query.segment(goal,goal,r).length,0);
 let p={...a},k=0;const started=performance.now();
 for(;k<700;k++){
  const dx=goal.x-p.x,dy=goal.y-p.y,d=Math.hypot(dx,dy);if(d<.35)break;
  const tx=dx/d*2,ty=dy/d*2,v=q.steer(p.x,p.y,tx,ty,r,2,r>1,goal)??{x:tx,y:ty};
  const next={x:p.x+v.x*.1,y:p.y+v.y*.1};
  if(q.bodyBlocked(p,next,r))continue;
  assert.equal(query.segment(p,next,r).length,0,'swept contour crossing');
  p=next;
 }
 console.log(JSON.stringify({name,steps:k,ms:performance.now()-started,clusterRoutes:q.stats.clusterRoutes,misses:q.stats.clusterMisses,stops:q.stats.stops}));
 assert.ok(Math.hypot(goal.x-p.x,goal.y-p.y)<.35);
 assert.ok(q.stats.clusterRoutes>0);
});
test('V75 moving regiment on actual forest terrain, real solver and two checkpoints',async()=>{
 let s=setup();const u=s.units[0],v=s.units[1];
 Object.assign(u,{x:1020,y:340,a:0,n:24,initial:24,cols:4,form:'column',morale:100,cohesion:100,fatigue:0});
 Object.assign(v,{x:600,y:450,n:1,initial:1,cols:1});
 const snap=await prepare(s,F),query=createPhysicalQuery(snap),b=muster(s,F);
 for(let i=0;i<24;i++){const p={x:b.x[i],y:b.y[i]};assert.equal(query.segment(p,p,.47).length,0);}
 const orders={0:{kind:'move',path:[{x:1070,y:340}]},100:{kind:'hold',path:[]}};
 let passed=0;
 for(let round=0;round<2;round++){
  const admitted=await prepare(s,F),profile={...integratedAstraProfile(admitted),measureTicks:true},started=performance.now();
  const result=resolveAstra(s,orders,false,profile);
  const {data,actors}=result.trace,n=actors.length,stride=n*5;
  let penetrations=0;passed=0;
  for(let frame=0;frame<data.length;frame+=stride)for(let i=0;i<n;i++)if(actors[i].id===0){
   const j=frame+i*5,p={x:data[j]/20,y:data[j+1]/20};
   // Trace coordinates are quantized to 5 cm. Do not mistake rounding
   // for a physical penetration: retain a conservative 3.6 cm allowance.
   if(query.segment(p,p,.47-.036).length)penetrations++;
   if(frame===data.length-stride&&p.x>1050)passed++;
  }
  console.log(JSON.stringify({round,passed,penetrations,ms:performance.now()-started,stats:profile.terrainPhysicsSummary}));
  assert.equal(penetrations,0);assert.equal(profile.terrainPhysicsSummary.supplied,true);
  s=JSON.parse(JSON.stringify(result.state));
 }
 assert.ok(passed>=18,'at least 75% of the regiment should cross the forest segment');
});

test('V75 indexed physical hits match independent geometric reference',async()=>{
 const s=setup(),snapshot=await prepare(s,F),q=createPhysicalQuery(snapshot);
 let seed=3256,hits=0;
 const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 function intersects(a,b,o,p){
  const dx=b.x-a.x,dy=b.y-a.y;
  if(o.shape==='circle'){
   const t=Math.max(0,Math.min(1,((o.x-a.x)*dx+(o.y-a.y)*dy)/(dx*dx+dy*dy||1)));
   return Math.hypot(a.x+t*dx-o.x,a.y+t*dy-o.y)<=o.radius+p;
  }
  const c=Math.cos(o.angle),sn=Math.sin(o.angle),local=z=>[(z.x-o.x)*c+(z.y-o.y)*sn,-(z.x-o.x)*sn+(z.y-o.y)*c];
  const [ax,ay]=local(a),[bx,by]=local(b),w=o.length/2+p,h=o.width/2+p;
  if((Math.abs(ax)<=w&&Math.abs(ay)<=h)||(Math.abs(bx)<=w&&Math.abs(by)<=h))return true;
  for(const x of [-w,w])if(ax!==bx){const t=(x-ax)/(bx-ax);if(t>=0&&t<=1&&Math.abs(ay+t*(by-ay))<=h)return true;}
  for(const y of [-h,h])if(ay!==by){const t=(y-ay)/(by-ay);if(t>=0&&t<=1&&Math.abs(ax+t*(bx-ax))<=w)return true;}
  return false;
 }
 const houses=snapshot.objects.filter(o=>o.kind==='house');
 for(let i=0;i<1600;i++){
  const list=i%7? snapshot.objects:houses,o=list[Math.floor(rnd()*list.length)];
  const a={x:o.x+(rnd()-.5)*22,y:o.y+(rnd()-.5)*22},b=i%13?{x:a.x+(rnd()-.5)*40,y:a.y+(rnd()-.5)*40}:a,r=[0,.2,.47,1.04][i%4];
  const reference=snapshot.objects.filter(o=>intersects(a,b,o,r)).map(o=>o.id).sort();
  const actual=q.segment(a,b,r);assert.equal(q.blocked(a,b,r),reference.length>0);assert.deepEqual(actual.map(h=>h.id).sort(),reference);
  assert.ok(actual.every((h,j)=>h.t>=0&&h.t<=1&&(!j||actual[j-1].t<=h.t)));
  hits+=actual.length;
 }
 console.log(JSON.stringify({queries:1600,hits,misses:0}));
});
for(const moving of [{type:'sword',count:100,x:220,y:310,cols:6,r:.47,goal:305,cross:280,rounds:4},{type:'knight',count:60,x:175,y:310,cols:4,r:1.04,goal:315,cross:280,rounds:4}])test('V75 full '+moving.type+' regiment through authored village',async()=>{
 let s=setup(moving.type);const u=s.units[0],v=s.units[1];
 Object.assign(u,{x:moving.x,y:moving.y,a:0,n:moving.count,initial:moving.count,cols:moving.cols,form:'column',morale:100,cohesion:100,fatigue:0});
 Object.assign(v,{x:600,y:450,n:1,initial:1,cols:1});
 const snap=await prepare(s,F),query=createPhysicalQuery(snap),b=muster(s,F);
 for(let i=0;i<moving.count;i++){const p={x:b.x[i],y:b.y[i]};assert.equal(query.segment(p,p,moving.r).length,0);}
 // The entire ideal final formation must actually clear the village.
 // A centroid at 287m would leave 20 of 60 mounted slots behind 280m.
 const end=structuredClone(s);end.units[0].x=moving.goal;const ideal=muster(end,F);
 for(let i=0;i<moving.count;i++){
  const p={x:ideal.x[i],y:ideal.y[i]};
  assert.ok(p.x>moving.cross,'Invalid final formation for traversal gate');
  assert.equal(query.segment(p,p,moving.r).length,0,'Invalid ideal destination');
 }
 const orders={0:{kind:'move',path:[{x:moving.goal,y:moving.y}]},100:{kind:'hold',path:[]}};
 let passed=0;
 for(let round=0;round<moving.rounds;round++){
  const profile={...integratedAstraProfile(await prepare(s,F)),measureTicks:true},start=performance.now();
  const result=resolveAstra(s,orders,false,profile),{data,actors}=result.trace,n=actors.length,stride=n*5;
  let penetrating=0;passed=0;
  for(let frame=0;frame<data.length;frame+=stride)for(let i=0;i<n;i++)if(actors[i].id===0){
   const j=frame+i*5,p={x:data[j]/20,y:data[j+1]/20};
   if(query.segment(p,p,moving.r-.036).length)penetrating++;
   if(frame===data.length-stride&&p.x>moving.cross)passed++;
  }
  console.log(JSON.stringify({type:moving.type,round,passed,penetrating,ms:performance.now()-start,stops:profile.terrainPhysicsSummary.stops,misses:profile.terrainPhysicsSummary.clusterMisses}));
  assert.equal(penetrating,0);
  s=JSON.parse(JSON.stringify(result.state));
 }
 assert.ok(passed>=Math.ceil(moving.count*.75),'full regiment throughput below 75%');
});

test('V75 structured-cloned Worker dispatch is opt-in and revalidates the asset',async()=>{
 const state=setup();
 for(const [i,u] of state.units.entries())Object.assign(u,{n:1,initial:1,cols:1,x:600+i*50,y:450});
 const snapshot=await prepare(state,F),orders={0:{kind:'hold',path:[]},100:{kind:'hold',path:[]}};
 const originalFetch=globalThis.fetch,originalSelf=globalThis.self;
 let reply;
 try{
  globalThis.fetch=async url=>({ok:true,json:async()=>JSON.parse(await readFile(url,'utf8'))});
  globalThis.self={postMessage:data=>{reply=data}};
  await import('./worker.js');
  await self.onmessage({data:{id:1,before:structuredClone(state),orders,observer:false}});
  assert.equal(reply.id,1);assert.ok(reply.result);assert.equal(reply.profile.terrainPhysicsSummary,undefined);
  const opted={...state,astraEngineProfile:ALDER_ENGINE_PROFILE};
  await self.onmessage({data:{id:2,before:structuredClone(opted),orders,observer:false,physicalSnapshot:structuredClone(snapshot)}});
  assert.equal(reply.id,2);assert.ok(reply.result,reply.error);
  assert.equal(reply.profile.terrainPhysicsSummary.objects,5240);assert.equal(reply.profile.physicalSnapshot,undefined);
  const changed=structuredClone(snapshot);changed.objects[0].radius+=.01;
  await self.onmessage({data:{id:3,before:structuredClone(opted),orders,observer:false,physicalSnapshot:changed}});
  assert.match(reply.error,/contour mismatch/);
  await self.onmessage({data:{id:4,before:structuredClone(opted),orders,observer:false}});
  assert.match(reply.error,/profile and physical snapshot disagree/);
  await self.onmessage({data:{id:5,before:structuredClone(state),orders,observer:false,physicalSnapshot:structuredClone(snapshot)}});
  assert.match(reply.error,/profile and physical snapshot disagree/);
 }finally{globalThis.fetch=originalFetch;if(originalSelf===undefined)delete globalThis.self;else globalThis.self=originalSelf;}
});

test('V75 actual 816-body initial deployment is collision-free and preview matches repaired slots',async()=>{
 const s=F.create(ALDER_SEED,['sword','spear','archer','knight'],['sword','spear','archer','knight'],'adaptive','valley');
 assert.ok(applyApprovedAlder(s,{campaign:false}));s.astra=true;s.astraEngineProfile=ALDER_ENGINE_PROFILE;
 const snapshot=await prepare(s,F),q=createPhysicalQuery(snapshot),b=muster(s,F),raw=muster(s,F),inside=[];
 for(let i=0;i<b.count;i++)if(b.hp[i]&&q.segment({x:b.x[i],y:b.y[i]},{x:b.x[i],y:b.y[i]},b.group[i].r).length)inside.push(i);
 assert.ok(inside.length>0,'fixture must actually require deployment repair');
 const r=repairAuthoredDeployment(b,F,snapshot),preview=standing(s,F,snapshot);
 assert.equal(r.moved,inside.length);
 for(let i=0;i<b.count;i++){
  if(!b.hp[i])continue;
  assert.equal(q.segment({x:b.x[i],y:b.y[i]},{x:b.x[i],y:b.y[i]},b.group[i].r).length,0);
  assert.equal(preview.data[i*5],Math.round(b.x[i]*20));assert.equal(preview.data[i*5+1],Math.round(b.y[i]*20));
  if(!inside.includes(i)){assert.equal(b.x[i],raw.x[i]);assert.equal(b.y[i],raw.y[i])}
  else for(let j=0;j<b.count;j++)if(i!==j&&b.hp[j])assert.ok(Math.hypot(b.x[i]-b.x[j],b.y[i]-b.y[j])>=b.group[i].r+b.group[j].r,'repair introduced body overlap');
 }
 console.log(JSON.stringify({actors:b.count,initiallyBlocked:inside.length,...r}));
});

test('V75 immutable shared visibility edges preserve uncached route decisions',async()=>{
 const {createClusterRouter}=await import('./cluster-navigation.js');
 const {contourNeighbourhood}=await import('./contours.js');
 const snapshot=await prepare(setup(),F),query=createPhysicalQuery(snapshot);
 const contours=snapshot.objects.map(o=>o.shape==='circle'?o:({...o,c:Math.cos(o.angle),s:Math.sin(o.angle)}));
 const byId=new Map(contours.map(o=>[o.id,o])),nearby=contourNeighbourhood(contours);
 const stats=()=>({clusterCacheHits:0,clusterBuilds:0,clusterEdges:0,clusterQueries:0,clusterRoutes:0,clusterMisses:0,exitCacheHits:0,exitBuilds:0});
 const oldStats=stats(),newStats=stats();
 const old=createClusterRouter(contours,query,F,oldStats,nearby,false),optimized=createClusterRouter(contours,query,F,newStats,nearby,true);
 let comparisons=0;
 for(const center of [{x:1050,y:340},{x:340,y:410},{x:250,y:310}]){
  for(let j=0;j<18;j++)for(const r of [.47,1.04]){
   const a={x:center.x-9+j*.8,y:center.y+(j%5-2)*.7},goal={x:a.x+7,y:a.y},hit=query.segment(a,goal,r+.12)[0];
   if(!hit)continue;
   const args=[a,1,0,7,2,r,byId.get(hit.id),j%3===0?goal:null];
   assert.deepEqual(optimized(...args),old(...args));comparisons++;
  }
 }
 // Exercise moving exits from all headings, alternating clearance,
 // including tangencies, repeated graphs and blocked starting points.
 for(let i=0;i<360;i++){
  const first=contours[i*103%contours.length];
  const angle=i*2.399963229728653,ux=Math.cos(angle),uy=Math.sin(angle);
  const r=Math.fround(i%2?.47:1.04),side=(i%13-6)*.18;
  const a={x:first.x-ux*4-uy*side,y:first.y-uy*4+ux*side};
  const goal={x:a.x+ux*10,y:a.y+uy*10},hit=query.segment(a,goal,r+.12)[0];
  if(!hit)continue;
  const args=[a,ux,uy,10,3,r,byId.get(hit.id),i%5===0?goal:null];
  assert.deepEqual(optimized(...args),old(...args));comparisons++;
 }
 assert.ok(comparisons>200);assert.ok(newStats.prunedVertices>0);assert.ok(newStats.staticEdgeHits>0);assert.ok(newStats.staticEdgePeak<=300000);
 assert.equal(newStats.clusterRoutes,oldStats.clusterRoutes);assert.equal(newStats.clusterMisses,oldStats.clusterMisses);
 console.log(JSON.stringify({comparisons,cachedEdgeHits:newStats.staticEdgeHits,edgePeak:newStats.staticEdgePeak}));
});
