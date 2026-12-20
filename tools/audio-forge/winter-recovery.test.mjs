import test from 'node:test';import assert from 'node:assert/strict';
import {matchRms} from './winter-recovery.mjs';
test('RMS matching retains exact arithmetic and handles a native excerpt in linear work',{timeout:10000},()=>{
 const a=Int32Array.from({length:1512000},(_,i)=>i%4096-2048);
 const level=Math.sqrt(a.reduce((s,x)=>s+x*x,0)/a.length),target=level*.65;
 const b=matchRms(a,target);assert.equal(b.length,a.length);
 for(let i=0;i<a.length;i++)assert.equal(b[i],Math.round(a[i]*target/level));
 assert.throws(()=>matchRms(new Int32Array(16),1));
});
