import test from 'node:test';import assert from 'node:assert/strict';
import {urbanPlanKey,planUrbanTown} from './atlas-urban-layout.mjs';
import {SemanticTownBank} from './atlas-human-town-bank.mjs';
const city={id:2,i:155,capital:true,pop:3012,fort:1,port:0,build:[0,0,1,1],orders:[],communities:[{culture:'a',pop:3012}],developed:3,infra:1,f:0,name:'A'};
const env={width:16,dry:()=>true,water:()=>false,road:()=>false,eligible:()=>true,grade:()=>0};
const opts={candidate:'organic',refinedLandscape:true};
test('unchanged actual planner inputs share plan even as economic metadata changes',()=>{const b={...city,pop:3037,name:'B',f:1,infra:8,developed:3.2,communities:[{culture:'b',pop:3037}],orders:[{kind:'foo'}]};assert.equal(urbanPlanKey(city,opts),urbanPlanKey(b,opts));assert.deepEqual(planUrbanTown(city,env,opts),planUrbanTown(b,env,opts));});
test('changes in planner inputs separate plans',()=>{for(const b of [{...city,pop:800},{...city,port:1},{...city,fort:2},{...city,capital:false},{...city,build:[0,0,3,1]},{...city,developed:2}])assert.notEqual(urbanPlanKey(city,opts),urbanPlanKey(b,opts));assert.notEqual(urbanPlanKey(city,opts),urbanPlanKey(city,{...opts,approaches:[true,false,false,false]}));});
test('scope invalidates on authorized freshness and chart changes even if key matches',()=>{const b=new SemanticTownBank(2),g={},m={},k=[true,true,false],f=[true,false,false],o={map:m,geography:g,identity:'a',count:3,known:i=>k[i],fresh:i=>f[i]};b.scope(o);assert.equal(b.get('p',()=>1).hit,false);b.scope(o);assert.deepEqual(b.get('p',()=>2),{plan:1,hit:true});f[1]=true;b.scope(o);assert.equal(b.get('p',()=>2).plan,2);k[1]=false;b.scope(o);assert.equal(b.report().entries,0);b.get('p',()=>3);b.scope({...o,identity:'b'});assert.equal(b.report().entries,0);b.get('p',()=>3);b.scope({...o,geography:{}});assert.equal(b.report().entries,0);b.get('a',()=>1);b.get('b',()=>2);b.get('c',()=>3);assert.equal(b.report().entries,2);});

import {createPermissionTracker} from './atlas-human-regional-bake.mjs';
test('local town entries validate their own dependencies, replay hits and fail closed on local changes',()=>{
 const b=new SemanticTownBank(4),map={},geography={},known=new Uint8Array(64).fill(1),fresh=known.slice(),infra=known.slice(),opts={known:i=>known[i],fresh:i=>fresh[i],infrastructureFresh:i=>infra[i]};
 const scope=(extra={})=>b.scope({map,geography,identity:'local faction',count:64,...opts,local:true,...extra});
 let t=createPermissionTracker(opts);scope();
 assert.equal(b.get('A',()=>{t.known(1);t.fresh(2);t.infrastructureFresh(3);return 'A';},t).hit,false);
 assert.equal(b.get('B',()=>{t.known(15);return 'B';},t).hit,false);
 known[63]=0;scope();t=createPermissionTracker(opts);
 assert.equal(b.get('A',()=>{throw Error('remote edit');},t).plan,'A');assert.deepEqual([...t.cells],[1,2,3]);
 fresh[2]=0;scope();t=createPermissionTracker(opts);
 assert.equal(b.get('A',()=>{t.fresh(2);t.known(4);return 'A2';},t).hit,false);
 assert.equal(b.get('B',()=>{throw Error('unrelated city');},t).hit,true);
 known[4]=0;scope();assert.equal(b.get('A',()=>{t.known(4);return 'A3';},t).hit,false);
 scope({identity:'another faction'});assert.equal(b.report().entries,0);
 assert.throws(()=>b.get('C',()=>3),/tracking required/);
});

test('unread permission flags cannot invalidate a plan; observed flags still invalidate immediately',()=>{
 const bank=new SemanticTownBank(),map={},geography={},k=new Uint8Array(64).fill(1),f=k.slice(),infra=k.slice(),opts={known:i=>k[i],fresh:i=>f[i],infrastructureFresh:i=>infra[i]};
 const scope=()=>bank.scope({map,geography,identity:'exact',count:64,...opts,local:true});
 let t=createPermissionTracker(opts);scope();
 const build=()=>{t.known(1);t.known(1);t.fresh(2);t.infrastructureFresh(3);t.known(4);t.fresh(4);return 'plan';};
 assert.equal(bank.get('A',build,t).hit,false);
 f[1]=0;infra[1]=0;k[2]=0;infra[2]=0;k[3]=0;f[3]=0;infra[4]=0;scope();t=createPermissionTracker(opts);
 assert.equal(bank.get('A',()=>{throw Error('unread flags caused miss');},t).hit,true);
 assert.deepEqual([...t.cells],[1,2,3,4]);
 const nested=t.capture(()=>bank.get('A',()=>{throw Error('nested miss');},t).plan);
 assert.deepEqual([...nested.readFlags],[1,2,4,3]);
 f[4]=0;scope();assert.equal(bank.get('A',build,t).hit,false);
 assert.deepEqual(bank.report().permissionMissFlags,[0,1,0]);
 infra[3]=0;scope();assert.equal(bank.get('A',build,t).hit,false);
 assert.deepEqual(bank.report().permissionMissFlags,[0,1,1]);
});
