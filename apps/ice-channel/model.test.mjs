import {test} from 'node:test';
import assert from 'node:assert/strict';
import {levels,spec,drift,solve,valid,DIR} from './model.mjs';
test('all charts solvable at exact par, no action after arrival changes the boat',()=>{
 for(const l of levels){
  const path=solve(l);assert.equal(path.length,l.par,l.name);
  let p=l.start;for(const k of path){p=drift(l,p,k);assert.ok(valid(l,p));}
  assert.equal(p[0],l.goal);for(const k of Object.keys(DIR)) assert.equal(drift(l,p,k)[0],l.goal);
 }
});
test('priority, rock, wall and berth are resolved without overlaps',()=>{
 const l=spec('test',['BI..G.','....#.','......','......','......','......'],0);
 assert.deepEqual(drift(l,l.start,'E'),[4,5]);assert.deepEqual(drift(l,[8,9],'E'),[8,9]);
 assert.deepEqual(drift(l,[0,1],'W'),[0,1]);assert.deepEqual(drift(l,[5,0],'E'),[5,4]);
});
test('exhaustively validate all reachable transitions from five starts, no mutation',()=>{
 for(const l of levels){
  const q=[l.start],seen=new Set([l.start.join()]);
  for(let i=0;i<q.length;i++){
   const p=q[i],before=p.slice();
   for(const k of Object.keys(DIR)){
    const n=drift(l,p,k);assert.ok(valid(l,n));assert.deepEqual(p,before);
    const s=n.join();if(!seen.has(s)){seen.add(s);q.push(n);}
   }
  }
 }
});
