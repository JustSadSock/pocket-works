import test from 'node:test'
import assert from 'node:assert/strict'
import {guideFreedom} from './pilot.mjs'
import {voyage} from '../voyages.js'
import {freedom,landingSpot,disembark} from '../freedom.js'
import {arrived,farLine} from '../passage.js'

const forward={z:-1},both=[forward,forward]
const walk=(s,n,keys=both)=>{
  const events=[]
  for(let k=0;k<n;k++)events.push(...s.tick(1/60,keys))
  return events
}

// Reach the open bridge with ordinary controls, then stop one player on
// the approach. A visible garden formerly let the other jump through it.
function stagger(first){
  const map=voyage(0),s=freedom(map)
  let way=0
  for(let k=0;k<1200;k++){
    const {inputs,arrived}=guideFreedom(s,map.route[way])
    if(arrived){way++;continue}
    s.tick(1/60,inputs)
    if(s.things.every(t=>t.done))break
  }
  walk(s,66)
  const solo=[{},{}]
  solo[first]=forward
  walk(s,70,solo)
  assert.equal(s.players[first].ground,s.land.length-1)
  assert.equal(s.players[1-first].ground,s.land.length-2)
  return s
}

for(const i of [0,1]){
  test('shared pier | courier '+i+' cannot dash through a preview, even after reloading mid-jump',()=>{
    let s=stagger(i)
    const solo=[{},{}]
    solo[i]={z:-1,jump:true}
    walk(s,12,solo)
    solo[i].dash=true
    const hits=walk(s,1,solo)
    assert(hits.some(e=>e.type==='dash'))
    assert.equal(landingSpot(s,s.players[i]).id,s.land.length-1)
    s=freedom(voyage(0),s.save())
    const end=s.land.at(-1)
    let bumps=0
    for(let k=0;k<180;k++){
      const events=walk(s,1,solo)
      assert.ok(!s.won&&!s.players[i].fallen)
      assert.ok(s.players[i].z>=farLine(end)-1e-6)
      bumps+=events.filter(e=>e.type==='bump').length
    }
    assert.equal(bumps,1)
    assert.equal(s.players[i].ground,end.id)
    assert.equal(s.players[i].safe.ground,end.id)
    walk(s,90)
    assert(s.won)
    const next=freedom(voyage(1))
    disembark(next,s.players,voyage(0).length)
    const run=walk(next,130)
    assert.ok(!run.some(e=>e.type==='fall'))
    assert.ok(next.players.every(p=>p.ground===0))
  })

  test('shared pier | courier '+i+' keeps a running jump as their partner lands',()=>{
    const s=stagger(i)
    walk(s,32)
    const keys=[forward,forward]
    keys[i]={z:-1,jump:true}
    const events=walk(s,30,keys)
    assert.equal(events.filter(e=>e.type==='win').length,1)
    assert.ok(s.won&&s.players[i].ground===-1&&s.players[i].y>1)
    const next=freedom(voyage(1))
    const shift=voyage(0).length
    disembark(next,s.players,shift)
    for(const [id,p] of next.players.entries()){
      const old=s.players[id]
      for(const field of ['x','y','vx','vy','vz','grounded','facing'])assert.equal(p[field],old[field])
      assert.equal(p.z,old.z+shift)
      assert.equal(p.safe.ground,0)
    }
    const restored=freedom(voyage(1),next.save())
    assert.deepEqual(restored.players,next.players)
    const held=walk(restored,100,keys)
    assert.ok(!held.some(e=>['fall','jump'].includes(e.type)))
    assert.ok(restored.players.every(p=>p.ground===0))
    walk(restored,2)
    walk(restored,15,[{...forward,jump:true},{...forward,jump:true}])
    walk(restored,40)
    assert.ok(restored.players.every(p=>p.ground===1))
  })
}

test('shared pier | no credit for flying past a finish, jumping back or recalling a rescue',()=>{
  const a={x:0,y:0,z:-20,w:9,d:6,id:8}
  const p={x:0,y:1,z:-19,grounded:false,ground:-1,safe:{ground:7}}
  assert.equal(arrived(p,a),false)
  p.safe.ground=8
  assert.equal(arrived(p,a),true)
  for(const change of [{z:-16.8},{x:5},{fallen:1},{reel:.1},{y:-.14}])
    assert.equal(arrived({...p,...change},a),false)
})

test('shared pier | all consecutive landings use one physical footprint',()=>{
  for(let i=0;i<95;i++){
    const m=voyage(i),deck=m.land.at(-1),start=voyage(i+1).land[0]
    assert.equal(deck.kind,'finish')
    for(const field of ['x','y','w','d'])assert.equal(deck[field],start[field],'voyage '+i+' '+field)
    assert.equal(deck.z+m.length,start.z)
    assert.ok(farLine(deck)>deck.z-deck.d/2)
  }
})
