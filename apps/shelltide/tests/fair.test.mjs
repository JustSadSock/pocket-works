import {test} from 'node:test'
import assert from 'node:assert/strict'
import {voyage} from '../voyages.js'
import {freedom} from '../freedom.js'
import {isFair} from '../fair.js'
import {guideFreedom} from './pilot.mjs'

function pair(index){
  const m=voyage(index)
  let s=freedom(m),point=0
  function drive(until,filter=inputs=>inputs,limit=3600){
    for(let t=0;t<limit;t++){
      const deck=s.land.find(isFair)
      if(until(deck,s))return deck
      const {arrived,inputs}=guideFreedom(s,m.route[point])
      if(arrived&&point<m.route.length-1){point++;continue}
      s.tick(1/60,filter(inputs,m.route[point]))
    }
    if(until(s.land.find(isFair),s))return s.land.find(isFair)
    assert.fail('No progress at '+index+'/'+point+' '+s.goal)
  }
  const board=drive((deck,s)=>s.players.every(p=>p.ground===deck.id))
  return {get sim(){return s},board,drive,reload(data){s=freedom(voyage(index,data),data)}}
}

test('fair | a single active runner cannot roll the pearl',()=>{
  const {sim,board:a,drive}=pair(36)
  const ball={...a.ball}
  drive((_,s)=>s.time>7,(inputs,route)=>route[0]?.fair?[inputs[0],{}]:inputs)
  assert.equal(a.lit[0],true)
  assert.equal(a.lit[1],false)
  assert.deepEqual(a.ball,ball)
  assert.equal(sim.crossings.some(c=>c.open),false)
  drive((_,s)=>s.won)
})

test('fair | running underneath the arc misses, a jump on the rebound works',()=>{
  const {board,drive}=pair(38)
  drive(a=>a.retry&&a.flight>.55,inputs=>inputs.map(p=>({...p,jump:false})))
  assert.equal(board.beat,0)
  drive((_,s)=>s.won)
})

test('fair | after a buoy the next gate requires changing ends, no idle progress',()=>{
  const {sim,board:a,drive}=pair(43)
  const helm=a.rudder
  drive(a=>a.beat===1)
  assert.equal(a.rudder,1-helm)
  for(let t=0;t<300;t++)sim.tick(1/60,[{},{}])
  assert.equal(a.beat,1)
  assert.equal(sim.links[a.link],undefined)
  drive((_,s)=>s.won)
  assert.equal(a.rudder,1-helm)
})

test('fair | no jump or dash past an unopened deck',()=>{
  for(const i of [6,9,5]){
    const {sim,board}=pair(i)
    for(let t=0;t<460;t++){
      const push={z:-1,jump:t%52<36,dash:t%19===2}
      sim.tick(1/60,[push,push])
    }
    assert.equal(board.beat,0)
    assert.equal(sim.won,false)
    assert.equal(sim.crossings.some(c=>c.open),false)
  }
})

test('fair | reload each mechanism in flight, then finish it with actual inputs',()=>{
  let tested=0
  for(let i=0;i<96;i++){
    if(!voyage(i).land.some(isFair))continue
    const p=pair(i)
    p.drive(a=>a.beat===1&&a.flash<.14)
    const data=JSON.parse(JSON.stringify(p.sim.save()))
    p.reload(data)
    assert.equal(p.sim.time,data.time)
    assert.deepEqual(p.sim.land.find(isFair),data.land.find(isFair))
    p.drive((_,s)=>s.won)
    tested++
  }
  assert.equal(tested,20)
})

test('fair | malformed course cannot unlock a crossing or crash a restore',()=>{
  const p=pair(41),data=p.sim.save()
  data.land.find(isFair).course=[]
  p.reload(data)
  assert.equal(p.sim.time,0)
  assert.equal(p.sim.land.find(isFair).beat,0)
})

test('fair | keep a pre-update street and switch on the next section',()=>{
  const map=voyage(36,{version:1}),s=freedom(map)
  for(let t=0;t<24;t++)s.tick(1/60,[{z:-1},{z:-1}])
  const save=s.save()
  delete save.edition
  const r=freedom(voyage(36,save),save)
  assert.equal(r.time,s.time)
  assert.deepEqual(r.players,s.players)
  assert.equal(r.land.some(isFair),false)
  assert.equal(voyage(37).edition,3)
})
