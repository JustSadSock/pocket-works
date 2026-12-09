import test from 'node:test';
import assert from 'node:assert/strict';
import {puzzle,fresh,recover,masks,hint,step,undo,solved,next} from './model.mjs';
test('tutorial exactly two pulls and undo',()=>{
 const s=fresh();assert.equal(hint(0,puzzle(0)).left,2);const a=step(s,1),b=step(a,7);
 assert.equal(b.grid,masks[1]^masks[7]);assert.ok(solved(b));assert.equal(undo(b).grid,a.grid);
 assert.equal(next(b).id,1);assert.equal(next(b).earned,1);assert.equal(step(b,0),b);
});
test('all representative seeds have repeatable provably shortest solutions',()=>{
 for(let id=0;id<600;id++){
  const target=puzzle(id);let s=fresh(id),h=hint(s.grid,target),n=h.left;
  assert.equal(puzzle(id),target);
  for(let i=0;i<n;i++){assert.equal(h.left,n-i);s=step(s,h.index);h=hint(s.grid,target);}
  assert.equal(h,null);assert.ok(solved(s));assert.ok(n<=7);
 }
});
test('stored data is normalized from a bounded valid history',()=>{
 const raw={id:2,grid:123,history:[1,3],earned:1,assisted:true};
 assert.equal(recover(raw).grid,masks[1]^masks[3]);
 for(const o of [{id:-1,history:[]},{id:0,history:[13]},{id:0,history:Array(513).fill(1)},null])assert.deepEqual(recover(o),fresh());
 assert.equal(step(fresh(),-1).grid,0);assert.throws(()=>puzzle(1000000),RangeError);
});
