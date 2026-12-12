import test from 'node:test';
import assert from 'node:assert/strict';
import {fold,equal,holes,moves,challenge,rebuild} from './model.mjs';
test('light passes only when paired holes align; unoverlapped edges remain',()=>{
 const b=[[1,1,1,0,1],[0,0,1,1,0]];
 assert.deepEqual(fold(b,{axis:'x',at:2}),[[1,0,1],[0,0,0]]);
 assert.deepEqual(fold(b,{axis:'x',at:3}),[[1,1,0],[0,0,1]]);
 assert.deepEqual(fold([[1,0,1],[1,1,0]],{axis:'y',at:1}),[[1,0,0]]);
});
test('400 deterministic orders have minimal viable solutions with light left',()=>{
 for(let i=0;i<400;i++){
  const m=challenge(i);assert.deepEqual(challenge(i),m);
  let b=m.board;for(const crease of m.path)b=fold(b,crease);
  assert.ok(equal(b,m.target)&&holes(b)>0);assert.equal(m.path.length,m.limit);
  assert.ok(![...moves(m.board,m.limit-1).values()].some(t=>equal(t.board,m.target)));
  assert.deepEqual(rebuild(i,m.path).board,m.target);
 }
});
test('invalid saves and impossible creases rejected, board not mutated',()=>{
 const b=challenge(0).board,s=JSON.stringify(b);fold(b,{axis:'x',at:2});assert.equal(s,JSON.stringify(b));
 assert.throws(()=>rebuild(0,[{axis:'z',at:1}]));assert.throws(()=>rebuild(0,[{axis:'x',at:0}]));assert.throws(()=>challenge(-1));
});
