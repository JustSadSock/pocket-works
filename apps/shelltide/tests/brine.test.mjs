import test from 'node:test'
import assert from 'node:assert/strict'
import {freedom} from '../freedom.js'
import {guideFreedom} from './pilot.mjs'
import {brineView} from '../brineview.js'
import {Scene} from '../three.js'

function pier(enemy,index=2,z=0){
  return {index,chapter:Math.floor(index/12),land:[
    {kind:'start',x:0,y:0,z:0,w:10,d:9},
    {kind:'finish',x:0,y:0,z:-17,w:9,d:6}],
    things:[{kind:'enemy',who:-1,link:1,x:0,y:0,z,enemy}]}
}
const claw={act:true},dash={dash:true,x:1},leap={jump:true}
function ticks(s,n,...inputs){
  const events=[]
  for(let j=0;j<n;j++)events.push(...s.tick(1/60,inputs))
  return events.map(e=>e.type)
}

test('brine | solo attacks and a direct dash leave every gate closed',()=>{
  for(const kind of ['urchin','gull','eel']){
    const s=freedom(pier(kind))
    ticks(s,11,dash)
    for(let j=0;j<6;j++){
      ticks(s,1,claw)
      ticks(s,25)
      ticks(s,58,leap)
    }
    assert.equal(s.things[0].done,false)
    assert.ok(!s.links[1])
  }
})

test('brine | the urchin needs opposite flanks and a live anchor',()=>{
  const s=freedom(pier('urchin',2,-1.8))
  ticks(s,1,claw,claw)
  assert.ok(!s.links[1])
  ticks(s,25,{z:-1},{z:-1})
  assert.ok(ticks(s,1,null,claw).includes('fight'))
  assert.ok(s.links[1])
  const escaped=freedom(pier('urchin'))
  ticks(escaped,1,claw)
  ticks(escaped,30,{x:-1})
  ticks(escaped,1,null,claw)
  assert.ok(!escaped.links[1])
})

test('brine | ground the eel while the other crab lands on its head',()=>{
  const s=freedom(pier('eel'))
  ticks(s,5,claw,claw)
  assert.ok(!s.links[1])
  ticks(s,4,claw,{x:-1,jump:true})
  const events=ticks(s,58,claw)
  assert.ok(events.includes('bounce')&&events.includes('fight'))
  assert.ok(s.links[1])
  for(const last of [0,17,29,36]){
    const miss=freedom(pier('eel'))
    ticks(miss,1,claw)
    ticks(miss,4,claw,{x:-1,jump:true})
    ticks(miss,last,claw)
    ticks(miss,60)
    assert.ok(!miss.links[1])
  }
})

test('brine | walking out of the dive does not jam the beak, a dodge does',()=>{
  for(const step of [{x:1},dash]){
    const s=freedom(pier('gull'))
    ticks(s,16,claw)
    ticks(s,18,step)
    ticks(s,53)
    const v=s.things[0]
    if(!step.dash){
      assert.equal(v.window,0)
      ticks(s,1,null,claw)
      assert.ok(!s.links[1])
    }else{
      assert.equal(v.marked,0)
      ticks(s,1,claw)
      assert.ok(!s.links[1])
      assert.ok(ticks(s,1,null,claw).includes('fight'))
      assert.ok(s.links[1])
    }
  }
})

test('brine | reversing roles and pausing during the move preserve all three outcomes',()=>{
  for(const kind of ['urchin','eel','gull'])for(const anchor of [0,1]){
    const map=pier(kind),s=freedom(map)
    const first=anchor?[null,claw]:[claw,null]
    ticks(s,16,...first)
    const resumed=freedom(map,s.save())
    const run=sim=>{
      const pair=(a,b)=>anchor?[b,a]:[a,b]
      if(kind==='gull'){
        ticks(sim,1,...pair({x:anchor?-1:1,dash:true},null))
        ticks(sim,69)
      }else if(kind==='eel'){
        ticks(sim,4,...pair(claw,{x:anchor?1:-1,jump:true}))
        ticks(sim,52,...pair(claw,null))
      }
      ticks(sim,1,...pair(null,claw))
      assert.ok(sim.links[1],kind+' '+anchor)
    }
    run(s);run(resumed)
    assert.deepEqual(s.save(),resumed.save())
  }
})

test('brine | telegraphs stay finite and disappear as each gate opens',()=>{
  const scene=new Scene(),signals=brineView(scene)
  const [mesh]=scene.children
  for(const kind of ['urchin','gull','eel']){
    const s=freedom(pier(kind))
    for(let i=0;i<180;i++){
      ticks(s,1)
      signals.update(s,s.time,false)
      const geo=mesh.geometry
      assert.ok(mesh.visible&&geo.drawRange.count>0&&geo.drawRange.count<=geo.attributes.position.count)
    }
    assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite))
    const goal=[{land:0,thing:0},{land:0,thing:0}]
    for(let i=0;i<600&&!s.links[1];i++){
      ticks(s,1,...guideFreedom(s,goal).inputs)
      signals.update(s,s.time,false)
    }
    assert.ok(!mesh.visible&&s.links[1],kind)
  }
  signals.dispose()
  assert.equal(scene.children.length,0)
})

test('brine | after the ice the rope must actually be stretched beyond the brass band',()=>{
  const s=freedom(pier('urchin',45))
  ticks(s,24,claw,claw)
  assert.ok(!s.links[1])
  ticks(s,12,{x:-1},claw)
  assert.ok(!s.links[1])
  ticks(s,4,{x:-1},claw)
  assert.ok(s.links[1])
})

test('brine | an early dash in the tracking phase leaves the gull free',()=>{
  const s=freedom(pier('gull',42))
  ticks(s,2,claw)
  ticks(s,16,dash)
  ticks(s,68)
  assert.ok(!s.things[0].window&&!s.things[0].dodged)
  ticks(s,1,null,claw)
  assert.ok(!s.links[1])
})

test('brine | a jump late enough to miss the live crest no longer grounds the eel',()=>{
  const s=freedom(pier('eel',43))
  ticks(s,42,claw)
  ticks(s,9,claw,{x:-1,jump:true})
  ticks(s,44,claw)
  assert.ok(!s.links[1])
})

test('brine | all six defences at varied rates with a save during the response',()=>{
  for(const hz of [20,30,60,120])for(const index of [2,45]){
    for(const kind of ['urchin','gull','eel']){
      const map=pier(kind,index)
      let s=freedom(map),saved=false
      const goal=[{land:0,thing:0},{land:0,thing:0}]
      for(let j=0;j<hz*8&&!s.links[1];j++){
        const {inputs}=guideFreedom(s,goal)
        s.tick(1/hz,inputs)
        const o=s.things[0]
        if(!saved&&(o.dodged||o.window&&o.marked>=0)){
          saved=true
          const copy=freedom(map,s.save())
          assert.deepEqual(copy.things,s.things)
          s=copy
        }
      }
      assert.ok(saved&&s.links[1],kind+' at '+hz+'Hz, '+index+' · '+s.goal)
    }
  }
})
