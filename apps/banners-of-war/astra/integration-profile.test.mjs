import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './scenarios.mjs';
import {E} from '../engine.js';
import {resolveAstra} from './resolve.js';
import {integratedAstraProfile,ASTRA_VII_PROFILE} from './integration-profile.js';
import {object,adaptNativeRegistry} from '../battlefield-components.mjs';
import {physicalSnapshot,createPhysicalQuery} from '../battlefield-physical.mjs';
import {snapshotFromTerrain} from './terrain-physics.js';
import {distanceRect} from '../croft-layout.js';

function setup(){
 const p=fixture('redirect',0),F=E.forState(p.before);
 const homes=[{x:497,y:448,l:8,w:7,a:.12},{x:509,y:453,l:9,w:7,a:-.18},{x:514,y:442,l:7,w:5,a:.28}].map(h=>({...h,c:Math.cos(h.a),s:Math.sin(h.a)}));
 p.before.terrain.crofts={homes,plots:[]};
 const u=p.before.units.find(u=>u.id===0),enemy=p.before.units.find(u=>u.side===1);
 Object.assign(u,{x:468,y:450,a:0,form:'column',cols:6,morale:100,cohesion:100,fatigue:0});
 Object.assign(enemy,{x:800,y:750,a:Math.PI});
 p.orders[u.id]={kind:'move',path:[{x:540,y:450}]};p.orders[enemy.id]={kind:'hold',path:[]};
 const native={source:'native-atlas',seed:p.before.seed,bounds:{width:F.W,height:F.H},
 trees:[{id:'tree:integration-canopy',x:483,y:450,canopyRadius:8,art:'forest-v1',variant:0,paint:[483,450,8,0,0,0]}],
 houses:homes.map((h,i)=>({id:'house:croft:'+i,x:h.x,y:h.y,length:h.l,width:h.w,angle:h.a,art:'croft-v1'})),stakes:[]};
 const registry=adaptNativeRegistry(native);
 return {p,F,homes,registry,snapshot:physicalSnapshot(registry)};
}
test('integration profile accepts only explicit physical snapshots; defaults immutable',()=>{
 assert.throws(()=>integratedAstraProfile());assert.throws(()=>integratedAstraProfile({schema:2}));
 const {snapshot}=setup(),p=integratedAstraProfile(snapshot);
 assert.equal(p.terrainPhysics,'individualPassage');assert.equal(p.physiology,'reserveRelief');
 p.terrainPhysics='audit';assert.equal(ASTRA_VII_PROFILE.terrainPhysics,'individualPassage');
});
test('map-provided geometry and native extraction match through two real Astra rounds',()=>{
 const {p,F,homes,registry,snapshot}=setup();
 assert.deepEqual(snapshot,snapshotFromTerrain(p.before,F));
 assert.equal(registry.objects.find(o=>o.kind==='tree').components.physical,undefined);
 assert.equal(createPhysicalQuery(snapshot).segment({x:475,y:450},{x:490,y:450},.47).length,0);
 const before=JSON.stringify(snapshot);let state=p.before;
 for(let k=0;k<2;k++){
  const a=integratedAstraProfile(snapshot),b={...ASTRA_VII_PROFILE};
  const q=resolveAstra(structuredClone(state),structuredClone(p.orders),false,a);
  const r=resolveAstra(structuredClone(state),structuredClone(p.orders),false,b);
  assert.deepEqual(q.trace,r.trace);assert.deepEqual(q.state,r.state);
  assert.equal(a.terrainPhysicsSummary.supplied,true);
  const {actors,data}=q.trace,stride=actors.length*5;
  for(let j=0;j<data.length;j+=stride)for(let i=0;i<actors.length;i++)if(actors[i].id===0)
   for(const h of homes)assert.ok(distanceRect({x:data[j+i*5]/20,y:data[j+i*5+1]/20},h)>=.47-Math.SQRT2*.025-1e-6);
  state=JSON.parse(JSON.stringify(q.state));
 }
 assert.equal(JSON.stringify(snapshot),before);
});
test('supplied mismatched authoritative contour is rejected at actual solver entry',()=>{
 const {p,snapshot}=setup(),bad=structuredClone(snapshot);bad.objects[0].x+=1;
 assert.throws(()=>resolveAstra(structuredClone(p.before),structuredClone(p.orders),false,integratedAstraProfile(bad)),/contour mismatch/);
});
