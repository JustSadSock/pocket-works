import test from 'node:test'
import assert from 'node:assert/strict'
import { freedom } from '../freedom.js'
import { voyage } from '../voyages.js'
import { guideFreedom } from './pilot.mjs'

// Get to each shortcut with real twin-stick inputs. No skipped waypoints
// on approach, teleports, pre-activated links or writes to player state.
function approach(index,condition){
  const map=voyage(index),s=freedom(map)
  let n=0
  for(let frame=0;frame<7800;frame++){
    const plan=guideFreedom(s,map.route[n])
    if(plan.arrived&&n+1<map.route.length){n++;continue}
    s.tick(1/60,plan.inputs)
    if(condition(s,map))return {s,map,n}
  }
  assert.fail('Failed approach '+index)
}
function travel(s,targets){
  for(let i=0;i<600;i++){
    const plan=guideFreedom(s,targets)
    if(plan.arrived)return
    s.tick(1/60,plan.inputs)
  }
  assert.fail('Failed to reach '+JSON.stringify(targets))
}
function step(s,n,a={},b={}){
  const events=[]
  for(let k=0;k<n;k++)events.push(...s.tick(1/60,[a,b]))
  return events.map(e=>e.type)
}

test('sluice | neither a tandem sail nor an air dash can substitute for the two loaded spans',()=>{
  const {s,map}=approach(10,(s,m)=>s.players.every(p=>p.ground===m.annex.first))
  const a=s.land[map.annex.first],parts=s.things.filter(t=>t.lock==='sluice')
  const [feed,bank,catcher]=parts
  travel(s,[catcher,bank].map(t=>({land:a.id,x:t.x,z:a.z-a.d/2+.55})))
  const run={z:-1},leap={z:-1,jump:true},surge={...leap,dash:true}
  const events=[...step(s,4,run,run),...step(s,5,leap,leap),
    ...step(s,5,surge,surge),...step(s,70,leap,leap)]
  assert.equal(events.filter(e=>e==='dash').length,2)
  assert.ok(events.includes('sail'))
  const gates=s.crossings.filter(c=>c.kind==='sluice')
  assert.equal(gates.length,2)
  const edge=Math.max(...gates.map(c=>c.edge))
  assert.ok(s.players.every(p=>p.z>edge))
  // Try to reach both finish flags without ever returning to the controls.
  for(const target of map.route.slice(-2)){
    for(let frame=0;frame<100&&!s.won;frame++){
      const plan=guideFreedom(s,target)
      if(plan.arrived)break
      s.tick(1/60,plan.inputs)
      assert.ok(s.players.every(p=>p.z>edge))
    }
  }
  assert.ok(gates.every(c=>!c.open))
  assert.ok(parts.every(t=>!t.done&&!t.notes))
  assert.ok(!s.links[feed.link]&&!s.won)
})

test('sluice | losing pressure in the last leap voids transit even if the operator immediately returns',()=>{
  const {s,map,n}=approach(10,s=>s.things.some(t=>t.lock==='sluice'&&t.step===1&&
    t.marked===t.who&&!s.players[t.who].grounded))
  const [feed,bank]=s.things.filter(t=>t.lock==='sluice')
  const span=s.land[feed.span]
  for(let frame=0;frame<78;frame++){
    const plan=guideFreedom(s,map.route[n])
    s.tick(1/60,[{jump:frame===0},plan.inputs[1]])
    if(!frame){
      assert.ok(!feed.active&&span.active)
      assert.equal(bank.marked,-1)
    }
  }
  assert.ok(feed.active&&span.active)
  assert.ok(!feed.done&&!bank.done&&!s.links[feed.link])
})

test('winch | running straight from the pressure pad to the wheel cannot lift an empty deck',()=>{
  const {s}=approach(32,s=>s.land.some(a=>a.hoist&&a.active))
  const deck=s.land.find(a=>a.hoist)
  const feed=s.things[deck.pressure],bank=s.things[deck.pressure+1]
  assert.ok(feed.active&&s.players.every(p=>p.ground===feed.base))
  step(s,52,{},{x:-1})
  step(s,65)
  assert.ok(Math.abs(s.players[feed.who].x-deck.x)<.5)
  assert.ok(!deck.armed&&!deck.crank&&!deck.active)
  assert.ok(!feed.done&&!s.links[feed.link]&&bank.marked===-1)
})

test('winch | jumping off the moving platform cannot wind an empty cable or prime the upper plate',()=>{
  const {s,map,n}=approach(32,s=>s.land.some(a=>a.armed&&a.crank>.06))
  const deck=s.land.find(a=>a.armed),feed=s.things[deck.pressure],bank=s.things[deck.pressure+1]
  const lever=map.route[n]
  assert.equal(lever[1].turn,deck.id)
  const crank=deck.crank
  for(let frame=0;frame<41;frame++){
    s.tick(1/60,[{jump:frame===0},guideFreedom(s,lever).inputs[1]])
    assert.ok(!s.players[0].grounded)
    assert.equal(bank.marked,-1)
  }
  assert.ok(s.players[1].x<0&&deck.crank<crank+.02)
  assert.ok(!feed.done&&!s.links[feed.link])
  // A genuine re-boarding and ascent must still recover the lock.
  travel(s,lever)
  assert.equal(s.players[0].ground,deck.id)
  assert.equal(bank.marked,0)
  travel(s,map.route[n+1])
  assert.ok(feed.done&&!bank.done)
})

function postOffice(exchanged){
  const {s,map}=approach(19,s=>s.players.every((p,i)=>p.cargo?.who===(exchanged?1-i:i)))
  const chutes=s.things.filter(t=>t.kind==='socket'&&t.twin!=null)
  if(!exchanged){
    const swap=map.route.findIndex(pair=>pair[0]?.exchange!=null)
    travel(s,map.route[swap-1])
  }
  travel(s,chutes.map(t=>({land:t.base,x:t.x,z:t.z})))
  step(s,14)
  assert.ok(chutes.every(t=>s.players[t.who].ground===t.base))
  return {s,chutes}
}

test('postal counter | reaching both chutes carrying the original letters cannot open them',()=>{
  const {s,chutes}=postOffice(false)
  const action={act:true},events=step(s,15,action,action)
  assert.ok(!events.includes('drop')&&!events.includes('latch'))
  assert.ok(chutes.every(t=>!t.done&&!t.window&&!s.links[t.link]))
  assert.ok(s.players.every((p,i)=>p.cargo?.who===i))
})

test('postal counter | a signature expires when the first courier jumps as the second signs',()=>{
  const {s,chutes}=postOffice(true)
  const action={act:true}
  step(s,1,action)
  assert.ok(chutes[0].window&&!chutes[1].window)
  const events=step(s,4,{jump:true},action)
  assert.ok(events.includes('unwind')&&!events.includes('drop'))
  assert.ok(!chutes[0].window&&chutes[1].window)
  step(s,54)
  assert.ok(chutes.every(t=>!t.done&&!s.links[t.link]))
  assert.ok(s.players.every((p,i)=>p.cargo?.who===1-i))
  assert.equal(step(s,3,action).filter(e=>e==='drop').length,2)
  assert.ok(chutes.every(t=>t.done&&s.links[t.link]))
})

test('printing press | a jump interrupts a partial impression, landing must start it over',()=>{
  const {s}=approach(49,s=>s.things.some(t=>t.lock==='press'&&t.charge>.67))
  const parts=s.things.filter(t=>t.lock==='press')
  step(s,23,{jump:true})
  assert.ok(parts.every(t=>!t.charge&&!t.notes))
  step(s,40)
  assert.ok(parts.every(t=>t.charge>0&&t.charge<1&&!t.notes))
  assert.equal(step(s,20).filter(e=>e==='signal').length,2)
  assert.ok(parts.every(t=>t.notes===1&&!t.done&&!s.links[t.link]))
})
