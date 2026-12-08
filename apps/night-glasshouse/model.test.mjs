import test from 'node:test';
import assert from 'node:assert/strict';
import {start,sim,weather,restore,score,VALVES,HOURS} from './model.mjs';
test('repeatable forecast; meaningful variation and bounds',()=>{
 assert.deepEqual(weather(673),weather(673));
 assert.notDeepEqual(weather(673),weather(674));
 for(let seed=0;seed<256;seed++)for(const [t,wind,fog] of weather(seed)){
  assert.ok(t>=2&&t<=10); assert.ok([0,1].includes(wind)&&[0,1].includes(fog));
 }
});
test('vent trades warmth for less dew, without touching past state',()=>{
 let s=start(); for(let i=0;i<3;i++)s=sim(s,'rest');
 const quiet=sim(s,'rest'), aired=sim(s,'vent');
 assert.equal(aired.temps[0],quiet.temps[0]-2);assert.ok(aired.dew<quiet.dew);
 assert.equal(s.history.length,3);assert.equal(aired.coal,s.coal);
});
test('fuel is bounded and preserves directional heat',()=>{
 let s=start(); assert.ok(sim(s,'east').temps[1]>sim(s,'west').temps[1]);
 for(let i=0;i<4;i++)s=sim(s,'both');
 assert.equal(s.coal,1);assert.equal(sim(s,'both'),null);assert.ok(sim(s,'rest'));
});
test('restore replays legitimate input and refuses bad or impossible history',()=>{
 const s=sim(sim(start(17),'east'),'vent');
 assert.deepEqual(restore({seed:17,history:['east','vent'],coal:999}),s);
 for(const invalid of [null,{seed:-1,history:[]},{seed:1,history:['broken']},{seed:1,history:Array(5).fill('both')},{seed:1,history:Array(9).fill('rest')}])assert.equal(restore(invalid),null);
});
function best(s,memo=new Map()){
 if(s.step===HOURS)return score(s);
 const key=[s.step,s.coal,s.dew,...s.temps,...s.stress].join(':');
 if(memo.has(key))return memo.get(key);
 const x=Math.max(...VALVES.map(v=>sim(s,v.id)).filter(Boolean).map(n=>best(n,memo)));
 memo.set(key,x);return x;
}
test('first and sample generated nights can be saved, neglect cannot',()=>{
 for(const seed of [1,12,17,73,201,0,0xffffffff])assert.ok(best(start(seed))>=72,'seed '+seed);
 let s=start();for(let i=0;i<HOURS;i++)s=sim(s,'rest');
 assert.ok(score(s)<72);assert.equal(sim(s,'rest'),null);
});
