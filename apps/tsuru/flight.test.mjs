import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Flight,route,SEA} from './flight.js';

function run(index,control,day=20261213){
  const events=[];
  const g=new Flight(index,day,name=>events.push(name));
  for(let i=0;i<120*70&&!g.done;i++){
    const b=g.bells[g.next];
    if(b&&i%3===0)g.press(control(g,b,b.x-g.x));
    g.step(1/120);
    assert.ok(g.y>=.161&&g.y<=SEA);
  }
  assert.ok(g.done);
  assert.equal(events.filter(n=>n==='breach').length,+g.won);
  assert.equal(events.at(-1),g.won?'finish':'loss');
  return g;
}
const follow=(g,b,dx)=>b.y>.56?dx<1.03:b.y<=.33?dx>(b.y<.23?.89:.72)&&dx<1.9:false;

test('Following the first chime audibly gives enough time to reach the second',()=>{
  for(const lag of [0,.1,.25,.4,.55,.7]){
    let release;
    const g=run(0,f=>{
      if(f.next===1)release??=f.time+lag;
      return f.time>=1.8&&(!release||f.time<release);
    });
    assert.equal(g.bells[0].hit,1);assert.equal(g.bells[1].hit,1);
  }
});
for(const i of [0,1,2,3]){
  test('Route '+i+' requires decisions and can be finished by holding and releasing',()=>{
    for(const always of [true,false])assert.equal(run(i,()=>always).won,false);
    const g=run(i,follow);
    assert.ok(g.won,'caught '+g.count+' / '+g.level.goal);
    assert.ok(g.skims>0);
    assert.equal(g.bells.filter(b=>b.bonus).length,3);
    assert.equal(g.count,g.bells.filter(b=>!b.bonus&&b.hit===1).length);
  });
}
test('Daily route is stable and changes each UTC day',()=>{
  assert.deepEqual(route(3,10),route(3,10));
  assert.notDeepEqual(route(3,10),route(3,11));
});
test('Divided gates only award one note. Choosing height changes the reward',()=>{
  function cross(y){
    const g=new Flight(1,1);g.next=g.bells.findIndex(b=>b.fork);
    const b=g.bells[g.next];g.x=b.x;g.y=y;
    for(let i=0;i<40;i++)g.step(1/120);
    assert.equal(g.count,1);return g.points;
  }
  assert.equal(cross(.62),100);assert.equal(cross(.19),200);
});
