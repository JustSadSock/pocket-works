import test from 'node:test';import assert from 'node:assert/strict';
import {NaturalSampleBank,riverCandidate} from './atlas-human-natural-bank.mjs';
test('exact samples survive permission changes but denied cache hits never return data',()=>{
 const bank=new NaturalSampleBank(2),map={},g={};let allowed=true,n=0;const permit=()=>allowed,sample=(x,y)=>({x,y,n:++n});
 bank.scope(map,g,'1');const a=bank.get(1,2,permit,sample);
 allowed=false;assert.equal(bank.get(1,2,permit,sample),null);
 allowed=true;assert.equal(bank.get(1,2,permit,sample),a);
 assert.notEqual(bank.get(1.00001,2,permit,sample),a);bank.get(2,3,permit,sample);assert.equal(bank.report().entries,2);
 bank.scope(map,g,'2');assert.equal(bank.report().entries,0);assert.notEqual(bank.get(1,2,permit,sample),a);
 assert.equal(bank.report().denied,1);assert.equal(bank.report().hits,1);
});
test('candidate prefilter equals original river flow eligibility',()=>{
 const g={down:[-1,3,4,5,6],flow:[1000,99,100,200,100],land:[1,1,1,0,1]};
 assert.deepEqual(g.down.map((q,i)=>riverCandidate(g,i,2)),[false,false,true,false,true]);
});
