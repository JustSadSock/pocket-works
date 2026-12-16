import {test} from 'node:test';
import assert from 'node:assert/strict';
import {E} from '../engine.js';
import {chronicles,createHistorical} from '../chronicles.js';
import {mapPresets,boardCheck} from '../map-library.js';
import {prepareFreshTerrain} from '../fresh-terrain.js';
import {applyApprovedAlder} from '../approved-alder.js';
import {getBattlefieldRegistry} from '../battlefield-registry.mjs';
import {atlasSnapshot,ATLAS_PROFILE,createPhysicalQuery} from '../battlefield-physical.mjs';
import {resolveAstra} from './resolve.js';
import {standing} from './state.js';
import {buildState,makeProject} from '../laboratory.js';
function native(seed,kind,width=1200){
 const F=E.forMap(width,900),s=F.create(seed,['sword','knight'],['spear','archer'],'adaptive',kind);
 if(!applyApprovedAlder(s,{campaign:false}))prepareFreshTerrain(s,F,{landscape:kind,seed},boardCheck);
 return s;
}
function verify(s){
 const F=E.forState(s),r=getBattlefieldRegistry(s,F);
 if(s.terrain.approvedAlder){assert.throws(()=>atlasSnapshot(s,F));return}
 s.astra=true;s.astraEngineProfile=ATLAS_PROFILE;
 const p=atlasSnapshot(s,F),query=createPhysicalQuery(p);
 assert.equal(p.objects.length,r.trees.length+r.houses.length);
 assert.throws(()=>createPhysicalQuery(structuredClone(p)));
 for(const t of [r.trees[0],r.houses[0]].filter(Boolean))assert(query.segment(t,t).some(o=>o.id===t.id));
 assert(standing(s,F,p).actors.length);
}
for(const p of mapPresets)test('preset '+p.seed,()=>verify(native(p.seed,p.kind)));
for(const k of ['plain','valley','ridge','marsh','dry-plain','dry-ridge','forest'])for(const w of [1000,1200,1400])test(k+w,()=>verify(native(k+w,k,w)));
for(const d of chronicles)for(const scale of ['compact','historical','expanded'])test(d.id+' '+scale,()=>verify(createHistorical(E,d.id,{scale})));
test('editor',()=>verify(buildState(makeProject())));
test('replay uses the same geometry and VII solver',()=>{
 const s=native('atlas-round','forest');verify(s);
 const a={},b={},result=resolveAstra(s,{},true,a,false,true);
 assert.equal(a.terrainPhysicsSummary.mode,'individualPassage');
 assert(a.terrainPhysicsSummary.objects>0);
 assert.equal(result.state.astraEngineProfile,ATLAS_PROFILE);
 assert.deepEqual(resolveAstra(JSON.parse(JSON.stringify(s)),{},true,b,false,true).state,result.state);
});
import {createFordAssault} from '../custom-battle.js';
import {createRidgeAssault} from '../ridge-assault.mjs';
for(const build of [createFordAssault,createRidgeAssault])test(build.name+' physical round',()=>{
 const s=build(),metrics={};verify(s);
 resolveAstra(s,{},true,metrics,false,true);
 assert.equal(metrics.terrainPhysicsSummary.mode,'individualPassage');
 assert(metrics.terrainPhysicsSummary.objects>0);
});

test('prepared worker keeps geometry only, replays exactly and rejects changed terrain for reuse',async()=>{
 const previous=globalThis.self;
 let reply;
 try{
  globalThis.self={postMessage:m=>{reply=m}};
  await import('./worker.js');
  const s=native('atlas-worker','forest',1000);verify(s);
  const packet={before:s,id:1,observer:true,orders:{}};
  await self.onmessage({data:structuredClone(packet)});
  assert.ok(reply.result,reply.error);const baseline=reply.result;
  const {terrain,bounds,seed,astraEngineProfile}=s;
  await self.onmessage({data:{prepareField:structuredClone({terrain,bounds,seed,astraEngineProfile})}});
  for(const id of [2,3]){
   await self.onmessage({data:structuredClone({...packet,id})});
   assert.equal(reply.profile?.reusedTerrain,true);assert.deepEqual(reply.result,baseline);
   assert.ok(reply.profile.spatialIndex>=0&&reply.profile.sensing>=0);
   const stats=reply.profile.terrainPhysicsSummary;
   if(id===3&&stats.staticEdgeHits)assert.equal(stats.staticEdgeBuilds??0,0);
  }
  const changed=structuredClone(packet);changed.before.terrain.height[0]+=1;
  await self.onmessage({data:changed});
  assert.ok(reply.result,reply.error);assert.equal(reply.profile.reusedTerrain,undefined);
 }finally{if(previous===undefined)delete globalThis.self;else globalThis.self=previous}
});

test('dense native clearance agrees with ordered hits at map edges and across cell boundaries',()=>{
 const s=native('atlas-boundary','forest'),F=E.forState(s);
 const snapshot=atlasSnapshot(s,F),q=createPhysicalQuery(snapshot);
 assert(snapshot.objects.length>50);
 const check=(a,b,pad)=>assert.equal(q.blocked(a,b,pad),q.segment(a,b,pad).length>0);
 for(const o of snapshot.objects.slice(0,300)){
  const edge=Math.round(o.x/8)*8;
  for(const pad of [0,.47,1.25]){
   check({x:edge-8,y:o.y},{x:edge+8,y:o.y},pad);
   check({x:edge,y:o.y},{x:edge,y:o.y},pad);
   check({x:o.x-13,y:o.y+2},{x:o.x+7,y:o.y-3},pad);
  }
 }
 check({x:-1e6,y:0},{x:1e6,y:900},.3);
 check({x:-10,y:-10},{x:-9,y:-5},.5);
 assert.throws(()=>q.blocked({x:0,y:0},{x:NaN,y:1}));
});

import {visibilityMasks} from './cluster-navigation.js';
import {rememberVisibility,prepareTerrainIndex} from './terrain-physics.js';
test('prepared corner masks preserve every replay frame and checkpoint',()=>{
 const before=native('atlas-worker','forest',1000);verify(before);
 const copy=structuredClone(before);
 const cold=resolveAstra(copy,{},true,{},false);
 const snapshot=atlasSnapshot(before,E.forState(before));
 for(const r of [Math.fround(1.04),Math.fround(.47)]){
  rememberVisibility(snapshot,r,visibilityMasks(snapshot,prepareTerrainIndex(snapshot),r));
 }
 const profile={};
 const warm=resolveAstra(before,{},true,profile,false);
 assert.deepEqual(warm,cold);
 assert.ok(profile.terrainPhysicsSummary.preparedContours>0);
});
import {resolveParallel} from './resolve.js';
import {createTerrainPhysics} from './terrain-physics.js';

test('parallel detours preserve replay and checkpoints even on a helper failure',async()=>{
 const before=native('astra8-ridge','ridge');verify(before);
 const expected=resolveAstra(structuredClone(before),{},true);
 for(const failure of ['none','reject','invalid','second']){
  const state=structuredClone(before),F=E.forState(state),profile={};
  const helper=createTerrainPhysics(state,F,'individualPassage',atlasSnapshot(state,F));
  let calls=0;
  const dispatch=async rows=>{
   if(++calls===3){
    if(failure==='reject')throw Error('Lost worker');
    if(failure==='invalid')return {routes:rows.map(()=>({x:NaN,y:0})),stats:{}};
   }
   const routes=rows.map(args=>helper.steer(...args));
   return {routes,stats:{}};
  };
  let lost=0;
  const lanes=failure==='second'?[dispatch,()=>{lost++;throw Error('Second worker lost')}]:dispatch;
  const actual=await resolveParallel(lanes,state,{},true,profile);
  assert.ok(profile.parallel.remote>0);
  assert.equal(profile.parallel.fallbacks,failure==='none'?0:1);
  if(failure==='second')assert.equal(lost,1);
  else if(failure!=='none')assert.equal(calls,3);
  assert.deepEqual(actual,expected);
 }
});
