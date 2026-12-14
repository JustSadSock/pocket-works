import test from 'node:test';import assert from 'node:assert/strict';
import {ParcelBank,resolvedParcelAdjacency} from './atlas-human-parcel-bank.mjs';
import {createPermissionTracker} from './atlas-human-regional-bake.mjs';
import {culturalParcels,organicGround} from './atlas-cultural-landscape.mjs';
test('separate parcel plans: development changes strips, not ground; actual plan identity and permissions invalidate',()=>{
 const b=new ParcelBank(8),map={},geography={},known=new Uint8Array(64).fill(1),fresh=known.slice(),infra=known.slice(),opts={known:i=>known[i],fresh:i=>fresh[i],infrastructureFresh:i=>infra[i]};
 const scope=()=>b.scope({map,geography,identity:'faction',count:64,...opts});scope();
 const town={},k={candidate:'organic',cell:27,dev:.425,resource:0,adjacent:[false,false,false,false],occupancy:b.occupancy([town])};let t=createPermissionTracker(opts);
 const env=()=>({width:8,eligible:(x,y)=>t.known(Math.floor(y)*8+Math.floor(x)),dry:()=>true,grade:()=>0,occupied:()=>false});
 const field=()=>culturalParcels(27,env(),k.dev,0),ground=()=>organicGround(27,env());
 const a=b.get({...k,part:'fields'},field,t),g=b.get({...k,part:'ground'},ground,t);assert.ok(a.plan.length>0&&g.plan.patches.length>0);
 t=createPermissionTracker(opts);assert.equal(b.get({...k,part:'fields'},()=>{throw Error('miss');},t).hit,true);
 assert.ok(t.cells.has(27));assert.deepEqual(b.get({...k,part:'ground',dev:.475},()=>{throw Error('ground depends on dev');},t).plan,g.plan);
 k.dev=.475;const changed=b.get({...k,part:'fields'},field,t);assert.equal(changed.hit,false);assert.deepEqual(changed.plan,field());
 known[63]=0;fresh[27]=0;scope();assert.equal(b.get({...k,part:'fields'},field,t).hit,true);
 known[27]=0;scope();const hidden=b.get({...k,part:'fields'},field,t);assert.equal(hidden.hit,false);assert.deepEqual(hidden.plan,[]);
 known[27]=1;scope();assert.equal(b.get({...k,part:'ground'},ground,t).hit,true);
 assert.equal(b.get({...k,part:'fields',occupancy:b.occupancy([{}])},field,t).hit,false);
 assert.equal(b.get({...k,part:'ground',adjacent:[true,false,false,false]},ground,t).hit,false);
 assert.ok(b.report().entries<=8);
});

test('effective neighbor membership is the complete input: raw infrastructure changes alone cannot invalidate',()=>{
 const n=64,known=new Uint8Array(n).fill(1),fresh=known.slice(),infra=known.slice(),district=new Uint8Array(n),resource=new Uint8Array(n),dev=new Float64Array(n).fill(.5);
 const opts={known:i=>known[i],fresh:i=>fresh[i],infrastructureFresh:i=>infra[i]},map={},geography={},bank=new ParcelBank();
 const scope=()=>bank.scope({map,geography,identity:'faction',count:n,...opts});
 const x=3,y=3,cell=y*8+x;district[cell+1]=2;
 function check(part,expectedHit){
  scope();const t=createPermissionTracker(opts);
  const adjacent=(X,Y)=>{const i=Y*8+X;return !!(t.known(i)&&t.fresh(i)&&t.infrastructureFresh(i)&&district[i]===2&&dev[i]>.15&&resource[i]===0);};
  const {flags,read}=resolvedParcelAdjacency(x,y,adjacent);
  const env={width:8,eligible:(X,Y)=>t.known(Math.floor(Y)*8+Math.floor(X)),dry:()=>true,grade:()=>0,occupied:()=>false};
  const input={part,candidate:'organic',cell,dev:.425,resource:0,adjacent:flags,occupancy:[]};
  const compute=adj=>part==='fields'?culturalParcels(cell,env,input.dev,0,{adjacent:adj}):organicGround(cell,env,{adjacent:adj});
  const actual=bank.get(input,()=>compute(read),t);
  assert.equal(actual.hit,expectedHit);
  assert.deepEqual(actual.plan,compute(adjacent),'Cached plan must match uncached original adjacency');
  assert.ok(t.cells.has(cell-1)&&t.cells.has(cell+1)&&t.cells.has(cell+8)&&t.cells.has(cell-8));
 }
 for(const p of ['fields','ground'])check(p,false);
 // The west cell is not cultivated; changes of raw permissions cannot alter the answer.
 infra[cell-1]=0;fresh[cell-8]=0;
 for(const p of ['fields','ground'])check(p,true);
 // An actual loss of authorization changes the east membership immediately.
 infra[cell+1]=0;
 for(const p of ['fields','ground'])check(p,false);
 infra[cell+1]=1;
 for(const p of ['fields','ground'])check(p,true);
 // A real permission change in the physical planner still invalidates geometry.
 known[cell]=0;
 for(const p of ['fields','ground'])check(p,false);
 assert.throws(()=>resolvedParcelAdjacency(x,y,()=>false).read(x+2,y),/Unexpected/);
});
