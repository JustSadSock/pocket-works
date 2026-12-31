import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {flow as F,confluenceRules} from '../confluence.mjs'
import server from '../server/module.ts'
import {sampleFlight,flightFrame} from '../tide-traces.mjs'

function battle(...spells){
 const w=F.fresh(31)
 w.phase='fight';w.stage=1
 w.actors.forEach((a,i)=>{a.x=180;a.spells=[spells[i]||F.def(1)];a.cool=[0]})
 return w
}
function step(w,n){while(n-->0)F.tick(w)}
test('every material and form emerges from the staff; no teleport during aim reversal',()=>{
 const a=-Math.PI/2
 const signatures=new Set()
 for(let k=0;k<7;k++)for(let f=0;f<8;f++){
  const w=battle(F.def(k,f)),trace=[]
  F.emit(w,0,0,a)
  let o=w.shots[0]
  assert.deepEqual([o.x,o.y,o.r],[189,409,1.2])
  for(let tick=0;tick<72&&!o.dead;tick++){
   const {x,y,z}=o
   F.tick(w,[{slot:0,x:0,y:0,aim:tick<24?a:-a}])
   const gap=Math.hypot(x-o.x,y-o.y,z-o.z)
   assert.ok(gap<11,`gap ${gap}, ${k}/${f}/${tick}`)
   if(f===0&&tick<21)trace.push([o.v,o.r,o.z])
  }
  if(f===0)signatures.add(JSON.stringify(trace))
 }
 assert.equal(signatures.size,7)
})
test('comet passes above ground objects and returns to the selected point on the ground',()=>{
 const w=battle(F.def(4,5),F.def(1))
 F.emit(w,0,0,-Math.PI/2)
 const rock=w.shots[0]
 step(w,32)
 assert.ok(rock.z>80)
 F.emit(w,1,0,Math.PI/2)
 const ember=w.shots[1]
 ember.x=rock.x;ember.y=rock.y
 step(w,1)
 assert.ok(w.shots.includes(rock)&&w.shots.includes(ember))
 step(w,34)
 assert.equal(rock.z,0)
 assert.equal(rock.x,rock.q.x);assert.equal(rock.y,rock.q.y)
 assert.ok(w.fx.some(e=>e.type==='blast'&&e.uid===rock.uid))
})
test('a visual trace follows only recorded samples, persists after impact and never enters a replay',()=>{
 const w=battle(F.def(1)),angle=-Math.PI/2
 F.emit(w,0,0,angle)
 const o=w.shots[0]
 for(let i=0;i<22;i++){F.tick(w);sampleFlight(w)}
 const state=JSON.stringify(w)
 const at=f=>flightFrame(w,f).shots[0]
 assert.ok(Math.abs((at(0).y+at(1).y)/2-at(.5).y)<1e-6)
 const path=at(1).tail
 assert.equal(path.length,17)
 assert.equal(path.at(-1).t,w.ticks-1)
 for(let i=0;i<30;i++)at(i/30)
 assert.deepEqual(at(1).tail,path)
 assert.equal(JSON.stringify(w),state);assert.equal('tail' in o,false)
 for(let i=0;i<120&&!o.dead;i++){F.tick(w);sampleFlight(w)}
 assert.ok(flightFrame(w).wakes.some(p=>p.uid===o.uid))
 for(let i=0;i<13;i++){F.tick(w);sampleFlight(w)}
 assert.equal(flightFrame(w).wakes.length,0)
})
test('PocketNet embeds the browser rules verbatim',()=>{
 const src=readFileSync(new URL('../server/module.ts',import.meta.url),'utf8')
 assert.ok(src.includes(confluenceRules.toString()))
})
test('eleven picks, three complete distinct offers each, three independent slots',()=>{
 for(let seed=1;seed<=500;seed++){
  const w=F.fresh(seed)
  for(let n=0;n<F.stages.length;n++){
   w.phase='pick'
   for(let i of [0,1]){
    const count=w.actors[i].spells.length
    const slot=[0,2,4].includes(n)?0:i?count-1:seed%count
    let choices=F.offers(w,i,slot)
    assert.equal(new Set(choices.map(x=>JSON.stringify(x.sp))).size,3)
    assert.ok(choices.every(({sp})=>sp.m.length===new Set(sp.m).size))
    assert.ok(F.pick(w,i,slot,(n+seed+i)%3))
    assert.ok(!F.pick(w,i,slot,0))
   }
  }
  assert.equal(w.actors[0].spells.length,3)
 }
})
test('incoming bolt absorbed by ward, shield released at expiry',()=>{
 const w=battle(F.def(4,2),F.def(2))
 F.emit(w,0,0,-Math.PI/2);F.emit(w,1,0,Math.PI/2)
 const lock=[{x:0,y:0,slot:0,aim:-Math.PI/2}]
 w.actors[0].cool[0]=200
 for(let j=0;j<155;j++)F.tick(w,lock)
 assert.equal(w.actors[0].hp,100)
 assert.ok(w.actors[0].shield>0)
})
test('decoy draws aim and can imprint a second spell without recursive inheritance',()=>{
 const w=battle(F.def(4,3))
 F.emit(w,0,0,-Math.PI/2)
 assert.equal(F.target(w,1,w.actors[1]).f,3)
 w.actors[0].spells.push(F.def(0))
 F.emit(w,0,1,-Math.PI/2)
 step(w,4)
 assert.equal(w.shots.find(o=>o.slot===1).charge,4)
 step(w,60)
 assert.ok(w.shots.some(o=>o.slot===-1&&o.k===4&&o.m.length===0))
})
test('conductivity stops at a gap, water freezes, ice melts, fire becomes vapour',()=>{
 function run(gap){
  const w=battle(F.def(2))
  for(let y=149;y<410;y+=10)if(!gap||y<260||y>300)F.deposit(w,{x:180,y},0,1,0)
  F.emit(w,0,0,-Math.PI/2);step(w,8)
  return w
 }
 const w=run(false);assert.ok(w.actors[1].hp<100);assert.equal(run(true).actors[1].hp,100)
 for(let [k,r] of [[3,3],[1,0],[1,7]]){
  F.deposit(w,{x:180,y:150},k,0,0)
  assert.equal(w.tiles[558][0],r)
 }
})
test('an electric leader touching the moving edge conducts only over unbroken water',()=>{
 for(const broken of [false,true]){
  const w=battle(F.def(2),F.def(0))
  F.emit(w,1,0,Math.PI/2)
  step(w,41)
  if(broken)for(const id in w.tiles){
   const y=F.center(+id).y
   if(y>245&&y<290)delete w.tiles[id]
  }
  F.emit(w,0,0,-Math.PI/2)
  step(w,17)
  assert.ok(w.fx.some(e=>e.type==='arc'))
  assert.equal(w.actors[1].hp<100,!broken)
  assert.equal(w.hits,broken?0:1)
 }
})
test('mine remains armed at rest and detonates on approach',()=>{
 const w=battle(F.def(4,1,['burst','shards']))
 F.emit(w,0,0,-Math.PI/2);step(w,60)
 const mine=w.shots[0];assert.equal(mine.v,0)
 w.actors[1].y=mine.y-30;F.tick(w)
 assert.ok(w.actors[1].hp<100&&w.shots.some(o=>o.slot===-1))
})
test('bounded reactions, replay after serialization, timed ending',()=>{
 const w=battle(...[0,1].map(i=>F.def(i,6,['fan','echo','split','burst','shards','trail'])))
 for(let j=0;j<129;j++){
  F.emit(w,j%2,0,j%2?1.57:-1.57)
  F.tick(w)
  assert.ok(w.shots.length<=72&&w.spawned<=24&&w.fx.length<=64&&w.casts.length<=12)
 }
 let clone=JSON.parse(JSON.stringify(w));step(w,80);step(clone,80)
 assert.deepEqual(JSON.parse(JSON.stringify(w)),JSON.parse(JSON.stringify(clone)))
 let game=F.fresh(12)
 while(game.phase!=='result'){
  if(game.phase==='pick')for(let i=0;i<2;i++)F.pick(game,i,0,0)
  F.tick(game)
 }
 assert.equal(game.ticks,F.duration);assert.equal(game.champion,null)
})
test('v24 validates seat, stage, sequence and intent, resolves timeout, replays same ticks and awards forfeit',()=>{
 const players=[{id:'p'},{id:'q'}],player=players[0]
 const state=server.createRoom({player}).state
 server.onJoin({state,players,player:players[1]})
 const send=(i,payload)=>server.onMessage({state,players,player:players[i]||{id:'outsider'},payload})
 send(0,{type:'start',gameMode:'confluence'})
 assert.equal(state.phase,'pick')
 const pick={type:'tide-pick',stage:0,slot:0,index:1}
 send(2,pick);send(0,{...pick,index:99});assert.equal(state.match.picked[0],false)
 send(0,pick);state.tideDeadline=0;send(1,{type:'sync'})
 assert.equal(state.phase,'fight')
 const input={type:'tide',seq:1,x:.7,y:0,slot:0,aim:null,stage:1,hp:999}
 for(let bad of [{x:2},{slot:5},{seq:-1},{aim:NaN},{stage:0}])send(0,{...input,...bad})
 assert.equal(state.seq[0],-1)
 send(0,input)
 const local=structuredClone(state.match)
 state.at-=130;send(1,{type:'sync'})
 assert.ok(state.match.ticks>local.ticks)
 while(local.ticks<state.match.ticks)F.tick(local,[input])
 assert.deepEqual(local,state.match)
 send(0,{...input,x:-1});assert.equal(state.inputs[0].x,.7)
 server.onLeave({state,player})
 assert.equal(state.match.champion,1);assert.equal(state.match.score[0],0)
})
