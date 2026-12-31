import test from 'node:test'
import assert from 'node:assert/strict'
import {guideFreedom} from './pilot.mjs'
import {voyage} from '../voyages.js'
import {freedom,landingSpot,disembark} from '../freedom.js'

function run(s,ticks,jump=false){
  const events=[]
  for(let t=0;t<ticks;t++) events.push(...s.tick(1/60,[{z:-1,jump},{z:-1,jump}]))
  return events.map(e=>e.type)
}

function reachPads(s){
  const {route}=voyage(0)
  let n=0
  for(let j=0;j<900;j++){
    const {inputs,arrived}=guideFreedom(s,route[n])
    if(arrived){n++;continue}
    s.tick(1/60,inputs)
    if(s.things.every(t=>t.done))return
  }
  assert.fail('Pilot missed the paired pressure plates')
}

test('An early paired glide catches the first roof, including the 58 frame takeoff',()=>{
  for(const takeoff of [57,58,59,60,61]){
    const s=freedom(voyage(0))
    run(s,takeoff)
    const events=run(s,133,true)
    assert(events.includes('sail')&&!events.includes('fall'))
    assert.deepEqual(s.players.map(p=>p.ground),[2,2])
  }
})

test('Both couriers can walk from their pad to the flags without a jump',()=>{
  const s=freedom(voyage(0))
  reachPads(s)
  s.tick(1/60)
  const state=s.save()
  const legacy=state.land[6]
  Object.assign(legacy,{d:8,oy:.3})
  const resumed=freedom(voyage(0),state)
  assert.equal(resumed.players[0].ground,4)
  assert.equal(resumed.land[6].d,9.2)
  for(const game of [s,resumed]){
    const events=run(game,165)
    assert(!events.includes('fall'))
    assert(game.won)
  }
})

test('Landing projection follows the jump and leaves both players untouched',()=>{
  const s=freedom(voyage(0))
  assert.equal(landingSpot(s,s.players[0]),undefined)
  run(s,66)
  run(s,33,true)
  assert(s.sailing)
  const before=s.save()
  const points=s.players.map(p=>landingSpot(s,p))
  assert.deepEqual(before,s.save())
  assert.deepEqual(points.map(p=>p.id),[2,2])
  for(let n=0;n<132&&!s.players[0].grounded;n++)run(s,1,true)
  for(const [i,p] of s.players.entries()){
    assert.equal(p.ground,points[i].id)
    assert.ok(Math.abs(p.z-points[i].z)<.12)
  }
})

test('Running through both flags never walks a player off the next shore',()=>{
  const level=voyage(0),s=freedom(level)
  reachPads(s)
  run(s,165)
  assert(s.won)
  const next=freedom(voyage(1))
  disembark(next,s.players,level.length)
  run(next,150)
  assert(next.players.every(p=>p.grounded&&p.ground===0&&p.z< -2.6))
  const resumed=freedom(voyage(1),next.save())
  for(const game of [next,resumed]){
    run(game,15,true)
    run(game,38)
    assert.deepEqual(game.players.map(p=>p.ground),[1,1])
  }
})
