import test from 'node:test';import assert from 'node:assert/strict';
import {signalHumanVisualMutation,humanVisualEpoch,createPermissionTracker,regionalVisualSnapshot,sameVisualSnapshot,classifyVisualSnapshot,fieldBakeDecision,FIELD_BAKE_MAX_AGE_MS,rasterPlacement,paddedVisible} from './atlas-human-regional-bake.mjs';
const state={map:{land:new Uint8Array(16),resource:new Uint8Array(16)},road:new Uint8Array(16),bridge:new Uint8Array(16),district:new Uint8Array(16),development:new Float32Array(16),playerFaction:0,discovery:{chartRevision:[1]}};
test('camera alone has no epoch; changes compare visual parameters and permission',()=>{const known=new Uint8Array(16).fill(1),fresh=new Uint8Array(16).fill(1),opts={known:i=>known[i],fresh:i=>fresh[i],infrastructureFresh:()=>true,cities:[],fog:true};const snap=()=>regionalVisualSnapshot(state,opts,[5],4);const a=snap();assert.equal(humanVisualEpoch(state),0);signalHumanVisualMutation(state);assert.equal(humanVisualEpoch(state),1);assert.ok(sameVisualSnapshot(a,snap()));state.road[5]=1;const b=snap();assert.ok(!sameVisualSnapshot(a,b));fresh[5]=0;assert.ok(!sameVisualSnapshot(b,snap()));known[5]=0;assert.ok(!sameVisualSnapshot(b,snap()));});
test('placement translates and zooms projected pixels; rejects uncovered image',()=>{const s={a:2,d:2,e:0,f:0,origin:[0,0],pad:20,width:140,height:140};assert.deepEqual(rasterPlacement(s,{a:2,d:2,e:0,f:0,origin:[0,0]},100,100),{x:-20,y:-20,w:140,h:140,scale:1});assert.deepEqual(rasterPlacement(s,{a:3,d:3,e:-25,f:-25,origin:[0,1]},100,100),{x:-55,y:-52,w:210,h:210,scale:1.5});assert.equal(rasterPlacement(s,{a:2,d:2,e:30,f:0,origin:[0,0]},100,100),null);assert.deepEqual(paddedVisible([5],4,4,[1,1,3,3],2),[5,6,9,10]);});

test('only already-active field styling can be coalesced, with cell and tile receipts',()=>{
 const s={map:{land:new Uint8Array(64),resource:new Uint8Array(64)},road:new Uint8Array(64),bridge:new Uint8Array(64),district:new Uint8Array(64),development:new Float64Array(64),playerFaction:0,discovery:{chartRevision:[1]}};
 const known=new Uint8Array(64).fill(1),fresh=new Uint8Array(64).fill(1),opts={known:i=>known[i],fresh:i=>fresh[i],infrastructureFresh:()=>true,cities:[],fog:true};
 const snap=()=>regionalVisualSnapshot(s,opts,[9,45],8);
 s.district[9]=s.district[45]=2;s.development[9]=s.development[45]=.22;const a=snap();
 s.development[9]=.28;s.development[45]=.31;const b=snap(),delta=classifyVisualSnapshot(a,b,8);
 assert.deepEqual(delta,{kind:'fields',cells:[9,45],tiles:['0:0','1:1']});
 assert.deepEqual(fieldBakeDecision(delta,{at:100,preview:true,coalesce:true}),{rebuild:false,pendingSince:100,age:0});
 assert.equal(fieldBakeDecision(delta,{at:849,pendingSince:100,preview:true,coalesce:true}).rebuild,false);
 assert.equal(fieldBakeDecision(delta,{at:100+FIELD_BAKE_MAX_AGE_MS,pendingSince:100,preview:true,coalesce:true}).rebuild,true);
 assert.equal(fieldBakeDecision(delta,{at:101,pendingSince:100,preview:false,coalesce:true}).rebuild,true);
 assert.equal(fieldBakeDecision(delta,{at:101,preview:true,coalesce:false}).rebuild,true);
 s.road[9]=1;assert.equal(classifyVisualSnapshot(b,snap(),8).kind,'structural');s.road[9]=0;
 s.development[9]=.1;assert.equal(classifyVisualSnapshot(b,snap(),8).kind,'structural');s.development[9]=.28;
 s.map.resource[9]=1;assert.equal(classifyVisualSnapshot(b,snap(),8).kind,'structural');s.map.resource[9]=0;
 known[9]=0;const lost=classifyVisualSnapshot(b,snap(),8);assert.equal(lost.kind,'scope');assert.equal(fieldBakeDecision(lost,{at:101,preview:true,coalesce:true}).rebuild,true);
 known[9]=1;s.development[9]=s.development[45]=.22;assert.equal(classifyVisualSnapshot(a,snap(),8).kind,'unchanged');assert.equal(fieldBakeDecision({kind:'unchanged'},{at:200,pendingSince:100,preview:true,coalesce:true}).pendingSince,null);
});

import {SemanticTownBank} from './atlas-human-town-bank.mjs';
test('local permission snapshots ignore remote permission changes but never ignore consulted cells',()=>{
 const n=256,w=16,s={map:{land:new Uint8Array(n),resource:new Uint8Array(n)},road:new Uint8Array(n),bridge:new Uint8Array(n),district:new Uint8Array(n),development:new Float64Array(n),playerFaction:0,discovery:{chartRevision:[1]}};
 const known=new Uint8Array(n).fill(1),fresh=new Uint8Array(n).fill(1),infra=new Uint8Array(n).fill(1),opts={known:i=>known[i],fresh:i=>fresh[i],infrastructureFresh:i=>infra[i],cities:[],fog:true};
 const t=createPermissionTracker(opts),bank=new SemanticTownBank();let builds=0;
 bank.get('city',()=>{builds++;t.known(21);t.fresh(22);t.infrastructureFresh(23);return {id:1};},t);
 const t2=createPermissionTracker(opts);assert.equal(bank.get('city',()=>{throw Error('expected hit');},t2).hit,true);assert.deepEqual([...t2.cells],[21,22,23]);assert.equal(builds,1);
 const snap=(deps=t2.cells)=>regionalVisualSnapshot(s,opts,[17],w,deps),a=snap(),global=regionalVisualSnapshot(s,opts,[17],w);
 assert.ok(a.mask.length<n);assert.ok(a.scopeCells.includes(18));assert.ok(a.scopeCells.includes(23));
 known[200]=0;fresh[201]=0;infra[202]=0;s.discovery.chartRevision[0]++;
 assert.equal(classifyVisualSnapshot(a,snap(a.scopeCells),w).kind,'unchanged');
 assert.equal(classifyVisualSnapshot(global,regionalVisualSnapshot(s,opts,[17],w),w).kind,'scope');
 for(const [mask,i] of [[known,21],[fresh,22],[infra,23],[known,18],[fresh,17]]){mask[i]=0;const d=classifyVisualSnapshot(a,snap(a.scopeCells),w);assert.equal(d.kind,'scope');assert.equal(fieldBakeDecision(d,{at:1,preview:true,coalesce:true}).rebuild,true);mask[i]=1;}
 s.road[17]=1;assert.equal(classifyVisualSnapshot(a,snap(a.scopeCells),w).kind,'structural');
});

test('local snapshot does not query unrelated permissions and detects newly authorized candidate cells',()=>{
 const n=64,w=8,s={map:{land:new Uint8Array(n),resource:new Uint8Array(n)},road:new Uint8Array(n),bridge:new Uint8Array(n),district:new Uint8Array(n),development:new Float64Array(n)};
 const known=new Uint8Array(n).fill(1),calls=new Set(),opts={known:i=>{calls.add(i);return known[i];},fresh:()=>true,infrastructureFresh:()=>true,cities:[],fog:true};
 known[9]=0;const a=regionalVisualSnapshot(s,opts,[9],w,new Set([27]));assert.equal(calls.has(63),false);assert.deepEqual([...calls].sort((a,b)=>a-b),a.scopeCells);
 calls.clear();known[9]=1;const b=regionalVisualSnapshot(s,opts,[9],w,a.scopeCells);assert.equal(classifyVisualSnapshot(a,b,w).kind,'scope');assert.equal(calls.has(63),false);
});

test('precise raster mask retains candidate eligibility and exact cached predicate dependencies',()=>{
 const n=64,w=8,s={map:{land:new Uint8Array(n),resource:new Uint8Array(n)},road:new Uint8Array(n),bridge:new Uint8Array(n),district:new Uint8Array(n),development:new Float64Array(n)};
 const known=new Uint8Array(n).fill(1),fresh=known.slice(),infra=known.slice(),opts={known:i=>known[i],fresh:i=>fresh[i],infrastructureFresh:i=>infra[i],cities:[],fog:true};
 const bank=new SemanticTownBank(),a=createPermissionTracker(opts);
 bank.get('p',()=>{a.known(27);a.infrastructureFresh(28);a.fresh(29);return 1;},a);
 const b=createPermissionTracker(opts);bank.get('p',()=>{throw Error('miss');},b);
 assert.deepEqual([...b.reads],[[27,1],[28,4],[29,2]]);
 known[9]=0;
 const before=regionalVisualSnapshot(s,opts,[9],w,b.cells,b.reads);
 const snap=()=>regionalVisualSnapshot(s,opts,[9],w,before.scopeCells,new Map(before.scopeCells.map((i,k)=>[i,before.scopeFlags[k]])));
 infra[8]=0;infra[27]=0;fresh[27]=0;known[28]=0;infra[29]=0;
 assert.equal(classifyVisualSnapshot(before,snap(),w).kind,'unchanged');
 known[9]=1;assert.equal(classifyVisualSnapshot(before,snap(),w).kind,'scope');known[9]=0;
 infra[28]=0;assert.equal(classifyVisualSnapshot(before,snap(),w).kind,'scope');infra[28]=1;
 fresh[29]=0;assert.equal(classifyVisualSnapshot(before,snap(),w).kind,'scope');fresh[29]=1;
 known[27]=0;assert.equal(classifyVisualSnapshot(before,snap(),w).kind,'scope');known[27]=1;
 s.road[8]=1;assert.equal(classifyVisualSnapshot(before,snap(),w).kind,'structural');
});
