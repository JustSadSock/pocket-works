import test from 'node:test';import assert from 'node:assert/strict';
import {YardBank,planDomesticYards} from './atlas-human-yard-bank.mjs';
import {createPermissionTracker} from './atlas-human-regional-bake.mjs';
test('ordered yard plans are reusable; geometry and observed permissions remain authoritative',()=>{
 const town={buildings:[{type:'house',x:3.5,y:3.5,r:.1,angle:0},{type:'shop',x:3.7,y:3.5,r:.1,angle:0},{type:'tower',x:4,y:4,r:.1,angle:0}]};
 const known=new Uint8Array(64).fill(1),fresh=known.slice(),infra=known.slice(),opts={known:i=>known[i],fresh:i=>fresh[i],infrastructureFresh:i=>infra[i]},map={},geography={},bank=new YardBank(4);
 const scope=()=>bank.scope({map,geography,identity:'faction',count:64,...opts});
 const obstacles={buildingNear:()=>false,streetNear:()=>false,wallNear:()=>false};
 let t=createPermissionTracker(opts);
 const build=()=>planDomesticYards([town],{eligible:(x,y)=>t.known(Math.floor(y)*8+Math.floor(x)),dry:()=>true,grade:()=>0},obstacles);
 scope();const a=bank.get([town],build,t);assert.equal(a.hit,false);assert.equal(a.plan.length,2);assert.ok(a.plan[1].shop);
 known[63]=0;infra[27]=0;scope();t=createPermissionTracker(opts);const b=bank.get([town],()=>{throw Error('unrelated change');},t);assert.equal(b.hit,true);assert.deepEqual(b.plan,build());assert.ok(t.cells.has(27));
 known[27]=0;scope();const c=bank.get([town],build,t);assert.equal(c.hit,false);assert.deepEqual(c.plan,[]);
 known[27]=1;scope();assert.equal(bank.get([town],build,t).hit,false);
 assert.equal(bank.get([{...town}],build,t).hit,false);
 const other={buildings:[]};assert.equal(bank.get([town,other],build,t).hit,false);assert.equal(bank.get([other,town],build,t).hit,false);assert.ok(bank.report().entries<=4);
});
