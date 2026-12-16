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
