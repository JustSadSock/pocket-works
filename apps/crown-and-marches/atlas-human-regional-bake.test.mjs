import test from 'node:test';import assert from 'node:assert/strict';
import {signalHumanVisualMutation,humanVisualEpoch,regionalVisualSnapshot,sameVisualSnapshot,classifyVisualSnapshot,fieldBakeDecision,FIELD_BAKE_MAX_AGE_MS,rasterPlacement,paddedVisible} from './atlas-human-regional-bake.mjs';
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
