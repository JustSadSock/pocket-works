import {test} from 'node:test'
import assert from 'node:assert/strict'
import {create,frames,commands} from '../scenes.mjs'
import {flow} from '../confluence.mjs'
import {makeFork,forkLength} from '../fork.mjs'
import {SoundField} from '../soundfield.mjs'
import {atlas} from '../atlas.mjs'
const advance=flow.tick
function run(i,adapt=()=>{}){
 const w=create(i),log=[],front=[]
 for(let n=0;n<frames[i];n++){
  const keys=commands(w)
  adapt(keys[0],n)
  advance(w,keys)
  for(const e of w.lab.events)log.push([e.kind,n,e.k])
  if(w.lab.front)front.push(w.lab.front.portion)
 }
 return {log,front,hp:w.actors.map(a=>a.hp),w}
}
test('replay is deterministic, rupture hits the body and a timely step can change the outcome',()=>{
 for(let i=0;i<4;i++)assert.deepEqual(run(i),run(i))
 const pressure=run(0),still=run(0,u=>u.x=u.y=0)
 assert.equal(pressure.log.filter(e=>e[0]==='clash').length,2)
 assert(pressure.front.length>160&&Math.min(...pressure.front)<.25&&Math.max(...pressure.front)>.68)
 const ruptures=pressure.log.filter(e=>e[0]==='rupture'),slams=pressure.log.filter(e=>e[0]==='slam')
 assert.deepEqual(slams.map(e=>e[2]),[1,0])
 assert.equal(ruptures.length,2)
 for(let j=0;j<2;j++)assert(slams[j][1]-ruptures[j][1]<=3&&slams[j][1]>=ruptures[j][1])
 const brace=run(0,(u,t)=>{if(t>90&&t<142)u.y=-.41})
 assert.equal(brace.hp[0],100)
 for(const x of [-1,1]){
  const evade=run(0,(u,t)=>{if(t>=149&&t<194){u.x=x;u.y=0}})
  assert(evade.hp[0]>pressure.hp[0]+4)
 }
 assert.notDeepEqual(pressure.hp,still.hp)
})
test('shield capacity, wall damage and choice of evolution change the fight',()=>{
 const arc=run(1),early=run(1,(u,t)=>{if(t>111&&t<247)u.slot=-1})
 const count=(r,k)=>r.log.filter(([type])=>type===k).length
 assert.equal(count(arc,'catch'),4);assert.equal(count(arc,'fire'),4)
 assert.equal(count(early,'catch'),2);assert.notDeepEqual(arc.hp,early.hp)
 const wall=run(2),open=run(2,u=>{if(u.slot===1)u.slot=-1})
 const first=(r,k)=>r.log.find(([kind])=>k===kind)[1]
 assert(first(wall,'crack')<first(wall,'break')&&first(wall,'break')<first(wall,'tap'))
 assert(first(open,'tap')<first(wall,'crack')+40)
 const fork=makeFork(),result=[]
 for(let t=0;t<forkLength;t++){fork.tick(true);if(fork.w.lab.t===329)result.push([fork.w.actors[0].spells[0].trait,...fork.w.actors.map(a=>a.hp)])}
 assert.equal(result.length,3)
 assert.deepEqual(result.map(r=>r[0]),['feed','bind','link'])
 assert.equal(new Set(result.map(r=>r[1])).size,3)
})

test('repeated snapshots never play the same impact twice, skipped ticks retain it',()=>{
 const m=new SoundField(8),w=create(0),seen=[]
 assert.equal(Object.keys(atlas).length,41)
 const effects=m.effects.bind(m)
 m.effects=l=>{seen.push(...l.events);effects(l)}
 for(let t=1;t<=300;t++){
  advance(w,commands(w))
  if(t%6===0){
   const frame=JSON.parse(JSON.stringify(w))
   assert.ok(m.tick(frame).every(Number.isFinite))
   m.tick(frame)
  }
 }
 assert.deepEqual(seen.filter(e=>e.kind==='slam').map(e=>e.k),[1,0])
 assert.ok(m.list.length<=22)
 delete w.lab
 assert.ok(m.tick(w).every(Number.isFinite))
})
