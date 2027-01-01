import {test} from 'node:test'
import assert from 'node:assert/strict'
import {voyage} from '../voyages.js'
import {ports} from '../charts.js'
import {freedom} from '../freedom.js'
import {guideFreedom} from './pilot.mjs'
import {workPort} from '../port.js'

function until(s,route,stop=()=>false,filter=a=>a,limit=6000){
  let far=0,n=0
  for(let t=0;t<limit&&!s.won;t++){
    const [p,q]=s.players
    far=Math.max(far,Math.hypot(p.x-q.x,p.z-q.z))
    if(stop(s,n))break
    const {arrived,inputs}=guideFreedom(s,route[n])
    if(arrived&&n<route.length-1){
      n++
      const data=s.save()
      const restored=freedom(voyage(s.index,data),data)
      assert.equal(restored.time,s.time)
      assert.deepEqual(restored.bay,s.bay)
      s=restored
      continue
    }
    s.tick(1/60,filter(inputs,n))
  }
  return {s,far,n}
}

test('districts | swap wings and roles, reload at each stop, then reach both flags',()=>{
  for(const i of ports){
    const m=voyage(i)
    const route=m.route.map((r,k)=>k?[...r].reverse():r)
    const {s,far,n}=until(freedom(m),route)
    assert.ok(s.won,i+' waypoint '+n)
    assert.ok(far>25,'explore separate wings '+i)
    assert.ok(s.links[1]&&s.bay.nodes.at(-1).done)
    assert.ok(s.bay.rings.every(r=>r.done))
  }
})

test('districts | running and dashing north cannot skip the locks',()=>{
  for(const i of ports){
    const s=freedom(voyage(i))
    for(let t=0;t<1200;t++){
      const run={z:-1,jump:t%57<43,dash:t%57===14}
      s.tick(1/60,[run,run])
    }
    assert.equal(s.won,false)
    assert.equal(s.land.at(-2).active,false)
    assert.ok(s.players.every(p=>p.ground!==s.land.length-1))
  }
})

test('districts | idle pad and bell, no remote strike',()=>{
  const m=voyage(18)
  const {s}=until(freedom(m),m.route,()=>false,inputs=>[{},inputs[1]],430)
  assert.equal(s.bay.nodes.find(n=>n.kind==='bell').done,false)
  assert.equal(s.land.at(-2).active,false)
})

test('districts | correct bearings cannot replace the two lookout visits',()=>{
  const m=voyage(37)
  const {s}=until(freedom(m),[m.route[0],m.route[1],m.route[4],m.route[5]],(s,n)=>n===3&&s.bay.nodes.filter(o=>o.kind==='dial').every(o=>o.on&&o.dir===s.bay.nodes[o.clue].dir))
  const dials=s.bay.nodes.filter(n=>n.kind==='dial')
  assert.ok(dials.every(n=>n.on&&n.dir===s.bay.nodes[n.clue].dir&&!n.done))
  assert.equal(!!s.links[1],false)
})

test('districts | an empty lift cannot move, and a passenger cannot turn the capstan alone',()=>{
  const m=voyage(40)
  for(const seat of [0,1]){
    const {s}=until(freedom(m),m.route,()=>false,inputs=>inputs.map((a,j)=>j===seat?{}:a),710)
    assert.equal(s.bay.nodes.find(n=>n.kind==='wheel').progress,0)
    assert.equal(s.land.find(d=>d.motor!=null).phase,0)
  }
})

test('districts | aligning one hoop cannot open the observatory after a reload',()=>{
  const m=voyage(62)
  const {s}=until(freedom(m),m.route,s=>s.bay.rings[0].done)
  assert.ok(s.bay.rings[0].done&&!s.bay.rings[1].done)
  const restored=freedom(m,s.save())
  assert.equal(restored.time,s.time)
  assert.equal(!!restored.links[1],false)
  assert.equal(restored.land.at(-2).active,false)
})

test('districts | teeth telegraph an impact, a jump clears it',()=>{
  const s=freedom(voyage(37)),trap=s.bay.nodes.find(n=>n.kind==='snare')
  const events=[]
  const emit=type=>events.push(type)
  Object.assign(s.players[0],{x:trap.x,y:trap.y,z:trap.z,ground:trap.land})
  s.time=2.14-trap.offset
  workPort(s,1/120,emit)
  assert.ok(trap.warning>0&&!trap.hot)
  s.time=2.56-trap.offset
  s.players[0].ground=-1
  workPort(s,1/120,emit)
  assert.ok(trap.hot&&!events.includes('hit'))
  s.players[0].ground=trap.land
  workPort(s,1/120,emit)
  assert.ok(events.includes('hit')&&s.players[0].vy>0)
})

test('districts | keep 1.4 and 1.5 saves on their original terrain',()=>{
  for(const i of ports)for(const edition of [1,2]){
    const old=voyage(i,{edition,version:1})
    const s=freedom(old)
    for(let t=0;t<60;t++)s.tick(1/60,[{x:.1},{x:-.1}])
    const snapshot=s.save()
    const r=freedom(voyage(i,snapshot),snapshot)
    assert.ok(!r.bay)
    assert.deepEqual(r.players,s.players)
    assert.equal(r.time,s.time)
    assert.ok(voyage(i).bay)
  }
})
