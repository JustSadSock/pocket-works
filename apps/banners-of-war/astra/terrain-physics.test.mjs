import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './scenarios.mjs';
import {E} from '../engine.js';
import {resolveAstra} from './resolve.js';
import {createTerrainPhysics,snapshotFromTerrain} from './terrain-physics.js';
import {object,adaptNativeRegistry} from '../battlefield-components.mjs';
import {physicalSnapshot,createPhysicalQuery} from '../battlefield-physical.mjs';
import {croftBlocked,distanceRect} from '../croft-layout.js';

function field(seed=0){
 const p=fixture('redirect',seed),u=p.before.units.find(u=>u.id===0),v=p.before.units.find(u=>u.side===1);
 const F=E.forState(p.before);
 // Place a rotated, authoritative croft on a native open battlefield.
 const a=.37+seed*.19,h={x:500,y:450,l:9,w:6,a,c:Math.cos(a),s:Math.sin(a)};
 p.before.terrain.crofts={homes:[h],plots:[]};
 Object.assign(u,{x:480,y:450,a:0,form:'column',cols:6});
 Object.assign(v,{x:800,y:750,a:Math.PI});
 p.orders[u.id]={kind:'move',path:[{x:525,y:450}]};
 p.orders[v.id]={kind:'hold',path:[]};
 return {p,F,h};
}
function run(p,mode,snapshot){
 const packet=structuredClone(p),profile={livingFormations:'extraction',humanFactor:'defensivePanic',physiology:'reserveRelief',adaptiveTurn:true,exhaustion:true,regrouping:true,measureTicks:true,...(mode?{terrainPhysics:mode}:{}),...(snapshot?{physicalSnapshot:snapshot}:{})};
 return {result:resolveAstra(packet.before,packet.orders,packet.observer,profile),profile};
}
test('VII1 native component registry and simulation compatibility extraction agree',()=>{
 const {p,F,h}=field();
 const native={source:'native-atlas',seed:p.before.seed,bounds:{width:F.W,height:F.H},trees:[{id:'tree:1',x:100,y:100,canopyRadius:8,art:'forest-v1',variant:0,paint:[100,100,8,0,0,0]}],houses:[{id:'house:croft:0',x:h.x,y:h.y,length:h.l,width:h.w,angle:h.a,art:'croft-v1'}],stakes:[]};
 const snapshot=physicalSnapshot(adaptNativeRegistry(native));
 assert.deepEqual(snapshot,snapshotFromTerrain(p.before,F));
 assert.equal(snapshot.objects.length,1);
 const q=createPhysicalQuery(snapshot);
 assert.deepEqual(q.segment({x:90,y:100},{x:110,y:100}),[]);
 assert.equal(q.segment({x:480,y:450},{x:520,y:450})[0].id,'house:croft:0');
});
test('VII1 audited rotated geometry exact legacy decisions across 4096 local segments',()=>{
 const {p,F,h}=field(3),q=createTerrainPhysics(p.before,F,'audit');
 let seed=91731;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
 for(let i=0;i<4096;i++){
  const a={x:h.x+(rand()-.5)*28,y:h.y+(rand()-.5)*28};
  const b={x:a.x+(rand()-.5)*3,y:a.y+(rand()-.5)*3};
  assert.equal(q.blocked(a,b),croftBlocked(p.before.terrain,a,b));
 }
 assert.equal(q.stats.legacyMismatches,0);assert.ok(q.stats.hits>0);
 console.log(JSON.stringify({experiment:'VII1-query',...q.stats}));
});
test('VII1 reject mismatched or decorative authority',()=>{
 const {p,F}=field(),s=snapshotFromTerrain(p.before,F);
 for(const mutate of [q=>q.seed='other',q=>q.objects[0].x+=1,q=>q.objects[0].authority='visual-only',q=>q.objects.push({id:'tree',kind:'tree',shape:'circle',radius:1,authority:'art'})]){
  const q=structuredClone(s);mutate(q);assert.throws(()=>createTerrainPhysics(p.before,F,'registry',q));
 }
});
test('VII1 obstacle-free full VI exact parity',()=>{
 const {p}=field();delete p.before.terrain.crofts;
 const a=run(p),b=run(p,'registry');
 assert.equal(b.profile.terrainPhysicsSummary.objects,0);
 assert.equal(b.profile.terrainPhysicsSummary.checks,0);
 assert.deepEqual(a.result.trace,b.result.trace);assert.deepEqual(a.result.state,b.result.state);
});
for(const seed of [0,1,4,5])test('VII1 native motion parity with shared physical snapshot '+seed,()=>{
 const {p,F,h}=field(seed),snapshot=snapshotFromTerrain(p.before,F);
 const a=run(p),audit=run(p,'audit',snapshot),b=run(p,'registry',snapshot);
 const stats=b.profile.terrainPhysicsSummary;
 console.log(JSON.stringify({experiment:'VII1-motion',seed,stats,audit:audit.profile.terrainPhysicsSummary,legacyPhysics:a.profile.physics,registryPhysics:b.profile.physics,x:b.result.state.units.find(u=>u.id===0).x}));
 assert.ok(stats.checks>0);assert.equal(audit.profile.terrainPhysicsSummary.legacyMismatches,0);
 assert.deepEqual(a.result.trace,audit.result.trace);assert.deepEqual(a.result.state,audit.result.state);
 assert.deepEqual(a.result.trace,b.result.trace);assert.deepEqual(a.result.state,b.result.state);
 const {actors,data}=b.result.trace,stride=actors.length*5;
 for(let base=0;base<data.length;base+=stride)for(let i=0;i<actors.length;i++)if(actors[i].id===0)
  assert.ok(distanceRect({x:data[base+i*5]/20,y:data[base+i*5+1]/20},h)>0,'Actor inside contour');
});
