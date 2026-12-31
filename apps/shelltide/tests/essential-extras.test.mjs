// Regression runs for the six shortcuts found in the secondary encounters.
// Exercise real chapter factories with public buttons. Only offscreen texture
// draws and image loading need a stand-in under Node.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {crossing} from '../crossing.js'
import {duet} from '../duet.js'
import {postflight} from '../postflight.js'
import {steerCrossing} from './crossings.mjs'
import {steerDuet} from './duets.mjs'
import {steerPostflight} from './postflight.mjs'

function encounter(t,factory,id){
  const canvas=new Proxy({}, {get:(target,key)=>target[key]??(()=>canvas)})
  const previous=globalThis.document
  globalThis.document={
    createElement:()=>({getContext:()=>canvas}),
    createElementNS:()=>({addEventListener(){}}),
    getElementById:()=>null
  }
  let game
  try{
    game=factory(id,()=>{},()=>{})
  }finally{
    if(previous===undefined)delete globalThis.document
    else globalThis.document=previous
  }
  t.after(()=>game.dispose())
  // Keep a key down across frames until it is explicitly released. This
  // matters for both a held assist and a response that must be a fresh tap.
  return (input,frames=300)=>{
    for(let n=0;n<frames;n++){
      const s=game.snapshot()
      if(s.finished)break
      const keys=input(s,n)
      for(let i=0;i<2;i++)for(const k of ['left','right','up','down','act','alt']){
        game.press(i,k,keys[i].includes(k))
      }
      game.tick(1/15,1.7,true)
    }
    return game.snapshot()
  }
}
const rest=()=>[[],[]]
const repeat=k=>(s,n)=>n%2?rest():[[k],[k]]

test('scale | braking on a single raised arm cannot collect the opening ring',t=>{
  const play=encounter(t,duet,35)
  // Run out to +x, brake and lift the right arm. On the old arc the
  // returning marble scored as it crossed the centre with the left arm idle.
  const s=play((s,n)=>{
    const moves=[]
    const delta=(n<17 ? .18 : 1.23)-s.ends[1]
    if(Math.abs(delta)>.042)moves.push(delta>0?'up':'down')
    if(n>4&&n<12||n>17)moves.push('act')
    return [[],moves]
  },42)
  assert.equal(s.stage,0)
  assert.equal(play(steerDuet).finished,true)
})

for(const seat of [0,1])test('ice | boat '+seat+' cannot sign both seals by bouncing off its idle partner',t=>{
  const play=encounter(t,crossing,3)
  const solo=({boats,objects:{jar},time})=>{
    const boat=boats[seat],row=[]
    if(Math.hypot(jar.x-boat.x,jar.z-boat.z)<1.39&&Math.floor(time*6)%2===0)row.push('act')
    else{
      const dx=jar.x-boat.x-boat.vx*.18,dz=jar.z-boat.z-boat.vz*.18
      if(Math.abs(dx)>.18)row.push(dx>0?'right':'left')
      if(Math.abs(dz)>.18)row.push(dz>0?'down':'up')
    }
    return seat?[[],row]:[row,[]]
  }
  assert.match(play(solo).goal,/0\/3$/)
  assert.equal(play(steerCrossing,750).finished,true)
  if(seat===0){
    // A timely brake still signs one seal, even with the boat at rest.
    // Keeping the same key down for subsequent serves shouldn't sign again.
    const brace=encounter(t,crossing,3)
    const s=brace((s,n)=>[solo(s)[0],n<7?[]:['alt']])
    assert.match(s.goal,/1\/3$/)
  }
})

test('echo | mashing both drums or striking together on every solo cue stalls only the current beat',t=>{
  const play=encounter(t,crossing,4)
  assert.match(play(repeat('act'),180).goal,/0\/12$/)
  const s=play(s=>steerCrossing(s).some(row=>row.length)?[['act'],['act']]:rest(),60)
  assert.match(s.goal,/0\/12$/)
  assert.equal(play(steerCrossing).finished,true)
})

test('capstan | opposed keys and twin assists stall, a partner can still catch a real pull',t=>{
  const play=encounter(t,crossing,7),all=['left','right','up','down']
  assert.match(play(()=>[all,all],190).goal,/0\/12$/)
  assert.match(play(repeat('alt'),190).goal,/0\/12$/)
  const helped=play((s,n)=>[steerCrossing(s)[0],n%2?[]:['alt']])
  assert.equal(helped.finished,true)
})

test('third beat | knocking through the count cannot open a lock or disturb the aligned gears',t=>{
  const play=encounter(t,duet,94)
  const s=play((s,n)=>n%2?rest():steerDuet(s).map(row=>[...row,'act']),110)
  assert.deepEqual(s.gears,s.target)
  assert.equal(s.stage,0)
  assert.equal(play((s,n)=>n%2?rest():steerDuet(s)).finished,true)
})

test('postflight | a permanently held knock cannot answer the other wing in the call-and-response',t=>{
  const play=encounter(t,postflight,95)
  const s=play(s=>{
    const pair=steerPostflight(s)
    pair[0].push('act')
    return pair
  },240)
  assert.equal(s.stage,3)
  assert.equal(s.pair[1].latched,true)
  assert.equal(s.pair[0].latched,false)
  play(rest,1)
  assert.equal(play(steerPostflight,600).finished,true)
})
