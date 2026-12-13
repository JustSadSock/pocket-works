import assert from 'node:assert/strict';
import {test} from 'node:test';
import {trace,makeCase,mod,rings,hint} from './model.mjs';
test('every isolated ring is bijective at each rotation',()=>{
 for(const rot of rings)assert.equal(new Set(rot).size,8);
 for(let a=0;a<8;a++)for(let b=0;b<8;b++)for(let c=0;c<8;c++){
  const outs=Array.from({length:8},(_,s)=>trace(s,[a,b,c])[3]);
  assert.equal(new Set(outs).size,8);
 }
});
test('authored + 250 generated cases are reproducible and support shortest progression',()=>{
 for(let i=0;i<255;i++){const c=makeCase(i),copy=makeCase(i),r=c.start.slice();
  assert.deepEqual(c.start,copy.start);assert.deepEqual(c.target,copy.target);
  assert.equal(c.lookup(r),c.par);assert.ok(c.par>=1&&c.par<=6);
  for(let remain=c.par;remain>0;remain--){const h=hint(c,r);assert.ok(h);r[h.a]=mod(r[h.a]+h.s);assert.equal(c.lookup(r),remain-1);}
  assert.deepEqual(c.src.map(s=>trace(s,r)[3]),c.target);assert.equal(hint(c,r),null);
 }
});
test('first input teaches direct ring turn',()=>{
 const c=makeCase(0),r=c.start.slice();r[0]=mod(r[0]+1);assert.equal(c.lookup(r),0);
});
