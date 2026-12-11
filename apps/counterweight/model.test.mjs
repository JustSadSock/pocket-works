import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh,next,put,load,puzzle,moment,solved} from './model.mjs';
function search(prefix=[]){if(prefix.length===4)return [prefix];return Array.from({length:7},(_,i)=>i).filter(i=>!i||!prefix.includes(i)).flatMap(i=>search([...prefix,i]));}
test('500 reproducible puzzles have a solution with exactly the required number of weights',()=>{
 const legal=search();
 for(let id=1;id<=500;id++){const {target,count}=puzzle(id);assert.ok(legal.some(p=>p.filter(Boolean).length===count&&moment(p)===target));assert.deepEqual(puzzle(id),puzzle(id));}
});
test('place, exchange with a full rack, remove, solve and advance without losing the ledger',()=>{
 let s=fresh(); s=put(s,0,1);assert.equal(moment(s.pins),1);s=put(s,1,1);assert.deepEqual(s.pins,[0,1,0,0]);assert.strictEqual(put(s,0,3),s);s=put(s,1,0);s=put(s,0,4);assert.ok(solved(s));assert.equal(s.best,1);assert.equal(next(s).id,2);assert.strictEqual(put(s,0,0),s);
});
test('unsafe and corrupt saves are rejected',()=>{
 assert.deepEqual(load({id:'x',best:0,pins:[0,1,2,3]}),fresh());
 assert.deepEqual(load({id:2,best:1,pins:[2,2,0,0]}),fresh());
 assert.deepEqual(load({id:2,best:1,pins:[2,0,0,0]}),{id:2,best:1,pins:[2,0,0,0]});
});
