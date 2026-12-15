import test from 'node:test';import assert from 'node:assert/strict';
import {WoodlandBank,planWoodlandCell} from './atlas-human-woodland-bank.mjs';
import {createPermissionTracker} from './atlas-human-regional-bake.mjs';
import {woodlandPoint} from './atlas-cultural-landscape.mjs';
test('woodland candidates preserve lattice order and exact permissions; dynamic obstacles remain outside cache',()=>{
 const width=8,n=64,known=new Uint8Array(n).fill(1),fresh=known.slice(),infra=known.slice(),opts={known:i=>known[i],fresh:i=>fresh[i],infrastructureFresh:i=>infra[i]};
 const bank=new WoodlandBank(4),map={},geography={},cell=27;
 const scope=()=>bank.scope({map,geography,identity:'faction',count:n,...opts});
 let t=createPermissionTracker(opts);
 const env=()=>({width,cell:(x,y)=>Math.floor(y)*width+Math.floor(x),permitted:(x,y)=>t.known(Math.floor(y)*width+Math.floor(x))&&t.fresh(cell)&&t.known(cell-1),forestAt:()=>1,dry:()=>true});
 const build=()=>planWoodlandCell(cell,env());
 scope();const a=bank.get(cell,build,t);assert.ok(a.plan.length>0);assert.equal(a.hit,false);
 const expected=[];for(let iy=Math.floor(3/.255);iy<=Math.ceil(4/.255);iy++)for(let ix=Math.floor(3/.255);ix<=Math.ceil(4/.255);ix++){const q=woodlandPoint(ix,iy);if(Math.floor(q.x)===3&&Math.floor(q.y)===3)expected.push(q);}
 assert.deepEqual(a.plan,expected);
 known[63]=0;infra[cell]=0;scope();t=createPermissionTracker(opts);
 const b=bank.get(cell,()=>{throw Error('false miss');},t);assert.equal(b.hit,true);assert.deepEqual(b.plan,expected);assert.ok(t.cells.has(cell-1));
 const blocked=b.plan.filter(q=>q.x>3.5);assert.ok(blocked.length<b.plan.length);assert.deepEqual(b.plan,expected);
 known[cell-1]=0;scope();assert.deepEqual(bank.get(cell,build,t).plan,[]);
 known[cell-1]=1;scope();assert.deepEqual(bank.get(cell,build,t).plan,expected);
 fresh[cell]=0;scope();assert.deepEqual(bank.get(cell,build,t).plan,[]);
 for(let i=0;i<10;i++)bank.get(i,()=>[],t);assert.ok(bank.report().entries<=4);
});
