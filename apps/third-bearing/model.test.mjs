import test from 'node:test';
import assert from 'node:assert/strict';
import {puzzle,best,matching,fresh,load,scan,pin,confirm,clean,advance} from './model.mjs';
test('300 maps are deterministic, have one answer, and never require guessing',()=>{
 for(let i=0;i<300;i++){const p=puzzle(i);assert.deepEqual(p,puzzle(i));assert.equal(new Set(p.stations).size,4);assert.deepEqual(matching(p,[0,1,2,3]),[p.answer]);assert.ok(best(p)>=2&&best(p)<=4);}
});
test('initial case is solved with two measurements and writes a clean search',()=>{
 let s=fresh();s=scan(s,0);assert.equal(scan(s,0),s);s=scan(s,2);assert.deepEqual(matching(puzzle(0),s.signals),[20]);
 assert.equal(confirm(s),s);s=confirm(pin(s,20));assert(s.solved);assert(clean(s));assert.deepEqual(load(s),s);assert.deepEqual(advance(s),fresh(1,1,1));
});
test('wrong pin, corrupt save and restoring an in-progress case',()=>{
 let s=scan(fresh(),1);assert.equal(pin(s,5),s);s=confirm(pin(s,21));assert.equal(s.pin,null);assert.deepEqual(s.misses,[21]);assert.equal(pin(s,21),s);assert.deepEqual(load(s),s);
 assert.deepEqual(load({id:Infinity}),fresh());assert.deepEqual(load({...s,solved:true,signals:[1,1],pin:35}),{...fresh(),misses:[21]}); 
});
