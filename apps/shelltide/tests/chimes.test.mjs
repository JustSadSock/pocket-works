import test from 'node:test'
import assert from 'node:assert/strict'
import {chimes} from '../chimes.js'
import {steerChimes} from './chimes.mjs'

function input(game,commands,dt=1/15,quiet=true){
  for(const held of [true,false]){
    commands.forEach((list,i)=>list.forEach(key=>game.press(i,key,held)))
    if(held)game.tick(dt,1.77,quiet)
  }
}
function advance(game,predicate,max=640){
  for(let i=0;i<max;i++){
    const s=game.snapshot()
    if(predicate(s))return s
    input(game,steerChimes(s))
  }
  assert.fail('No matching game state')
}

test('organ | four circuits, linked hubs, bells and all nine calls survive reloads',()=>{
  const events=[]
  let complete=0,reloads=0
  const start=save=>chimes(54,(...args)=>events.push(args),()=>complete++,save)
  let run=start()
  const stages=new Set(),answers=[],seen=new Set(),toll=[]
  let meshCount=0
  for(let frame=0;frame<760&&!complete;frame++){
    let s=run.snapshot()
    if(s.locked){
      assert.deepEqual(s.leaks,[0,0])
      assert.deepEqual(s.lit,s.bells.map(i=>i>=0))
    }
    stages.add(s.stage)
    const beat=s.stage+'-'+s.call
    if(s.beat===2&&!seen.has(beat)){
      answers.push(s.answer);seen.add(beat)
    }
    if(frame%62===31||s.beat===1&&s.clock<.065||s.phrase>.8||s.finished&&s.closing===0){
      const saved=JSON.parse(JSON.stringify(run.save()))
      run.dispose()
      run=start(saved)
      assert.deepEqual(run.snapshot(),s)
      reloads++
    }
    const commands=steerChimes(s)
    input(run,commands,1/15,frame%7===1)
    const q=run.snapshot()
    for(const [i,p] of q.tiles.entries()){
      if(q.stage!==s.stage||p.link===-1||p.mask===s.tiles[i].mask)continue
      assert.notEqual(s.masks[p.link],q.masks[p.link])
    }
    if(!(frame%75)){
      run.scene.updateMatrixWorld()
      run.scene.traverse(o=>{
        assert.ok(o.matrixWorld.elements.every(Number.isFinite))
        if(o.isMesh)meshCount++
      })
    }
  }
  run.tick(1,1,false);run.tick(1,1,false)
  assert.equal(complete,1)
  assert.ok(meshCount>120&&reloads>=9)
  assert.deepEqual([...stages],[0,1,2,3])
  assert.deepEqual(answers,[3,1,2,2,3,3,1,2,3])
  assert.ok(run.snapshot().turns>=30)
  assert.equal(run.snapshot().misses,0)
  for(const [type,k] of events)if(type==='toll')toll.push(k)
  assert.deepEqual(toll,Array.from({length:9},()=>[0,1,2]).flat())
  assert.equal(events.filter(([name])=>name==='win').length,1)
  run.dispose()
})
test('organ | one player cannot bypass a partner, a missed third strike keeps the route',()=>{
  const run=chimes(54,()=>{},()=>{})
  for(let i=0;i<65;i++)input(run,[steerChimes(run.snapshot())[0],[]])
  const one=run.snapshot()
  assert.ok(!one.locked&&!one.finished&&!one.lit[3]&&one.turns>0)
  for(const tile of one.tiles)if(tile.owner===1)assert.equal(tile.mask,[9,3][tile.id===8?0:1])
  const solved=advance(run,s=>s.beat===2)
  assert.equal(solved.answer,3)
  input(run,[['act'],[]])
  for(let i=0;i<12;i++)input(run,[[],[]])
  const retry=run.snapshot()
  assert.equal(retry.misses,1)
  assert.equal(retry.call,0)
  assert.deepEqual(retry.masks,solved.masks)
  assert.equal(advance(run,s=>s.stage===1).misses,1)
  run.dispose()
})
test('organ | invalid rotor masks and malformed state cannot strand a saved pair',()=>{
  const run=chimes(54,()=>{},()=>{})
  const clean=run.save()
  const mid=advance(run,s=>s.stage===2&&s.turns>=22)
  run.dispose()
  for(const changed of [{players:null},{beat:3},{stage:10},{masks:mid.masks.map((x,i)=>i===3?(x===11?7:11):x)}]){
    const restarted=chimes(54,()=>{},()=>{},{...mid,...changed})
    assert.deepEqual(restarted.save(),clean)
    restarted.dispose()
  }
})
