import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh,distance,aligned,loadState,clamp,designs} from './model.mjs';
test('six distinct presets, solvable in exact L1 distance',()=>{const all=new Set();for(let n=0;n<designs.length;n++){const s=fresh(n);assert(!aligned(s.values));all.add(JSON.stringify(s.values));let count=0;for(const v of s.values)for(let i=0;i<3;i++)while(v[i]){v[i]=clamp(v[i]-Math.sign(v[i]));count++}assert(aligned(s.values));assert.equal(count,distance(fresh(n).values));}assert.equal(all.size,6);});
test('progress restores and bogus proofs are not accepted',()=>{const a=fresh(2);a.proof=true;a.finished=true;const p=loadState(JSON.stringify(a));assert(!p.proof);assert(!p.finished);assert.equal(loadState('{"n":5,"values":[[7,0,0]],"moves":0}'),null);assert.equal(loadState(null),null);assert.equal(clamp(6),3);});
