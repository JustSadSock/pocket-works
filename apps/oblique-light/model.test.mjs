import {test} from 'node:test';
import assert from 'node:assert/strict';
import {plates,trace} from './model.mjs';
test('every plate starts unsolved and has a fully illuminated route',()=>{
 for(const p of plates){assert(!trace(p,p.initial).won);assert(trace(p,p.nodes.map(x=>x.aim)).won);}
});
test('all mirror masks terminate, and a hit cannot skip a marked aperture',()=>{

 for(const p of plates)for(let m=0;m<2**p.nodes.length;m++){
  const r=trace(p,p.nodes.map((_,i)=>(m>>i)&1));
  assert(r.path.length<=148);
  if(r.goal&&r.lit.size<p.marks.length)assert(!r.won);
 }
 const bare=plates[0], angles=bare.nodes.map(n=>n.aim);
 const blocked=trace({...bare,marks:[[0,0]]},angles);
 assert(blocked.goal&&!blocked.won);
});
