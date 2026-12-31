import test from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../game.js'
import {at,dist,box} from '../physics.js'
import {shoveLeaf} from '../combat.js'
import {canDrive} from '../hinges.js'
import {gaze} from '../cover.js'

function scene(){
 const sounds=[],g=new Game((type,data)=>{if(type==='sound')sounds.push(data.name)})
 const {p,infected:[e]}=g.s,b=g.layout.parts.find(b=>b.id==='gate')
 Object.assign(p,{x:b.x+1.15,z:b.z+.12,yaw:Math.PI/2,pitch:-.22,weapon:'gun'})
 return {g,b,p,e,sounds}
}
function run(g,n,input={},fps=60){for(let j=0;j<n;j++)g.tick(1/fps,input)}
test('Crouching opens a gap, saved and restored with its sightline and closed to pedestrians',()=>{
 const {g,b,p,sounds}=scene()
 assert.equal(g.focus(),b)
 const center=at(b,0,-.94),latch=at(b,-.09,-.94)
 const track=(x,y)=>g.layout.space.ray(x,(y.x-x.x)/dist(x,y),(y.z-x.z)/dist(x,y),dist(x,y),1.1)
 const peek=at(b,b.w/2+.11,.72)
 assert.equal(track(latch,peek)?.b,b)
 g.command('crouch');g.command('use')
 run(g,57)
 assert.ok(b.ajar&&!b.open&&!b.locked)
 assert.ok(sounds.includes('latch')&&sounds.includes('hinge'))
 assert.equal(track(latch,peek)?.b,undefined)
 assert.equal(track(center,at(b,0,.7))?.b,b)
 const copy=new Game(undefined,g.save()),panel=copy.layout.parts.find(o=>o.id===b.id)
 assert.ok(panel.ajar&&Math.abs(panel.yaw-b.yaw)<.001)
 const invalid=JSON.parse(g.save());invalid.panels.gate.locked=true
 assert.throws(()=>new Game(undefined,JSON.stringify(invalid)),/panel/)
 g.command('use');run(g,51)
 assert.ok(!b.ajar&&!b.open&&b.yaw===b.angle)
 g.command('use');run(g,60);g.command('crouch');g.command('use');run(g,65)
 assert.ok(!p.crouch&&b.open&&Math.abs(b.yaw-b.angle)>1.6)
})
test('An unlocked leaf can knock a target down only once on a fast shove',()=>{
 const result=[]
 for(const fps of [30,60,120]){
  const {g,p,b,e,sounds}=scene()
  Object.assign(e,{x:b.x-.81,z:b.z+.23,angle:Math.PI/2,mode:'hunt',scan:10,cooldown:12,alert:12,target:{x:p.x,z:p.z}})
  assert.ok(canDrive(b,p))
  g.command('shove');run(g,Math.floor(.15*fps),{},fps)
  assert.equal(b.yaw,b.angle)
  run(g,Math.round(.49*fps),{},fps)
  assert.ok(e.kneel>.86&&e.stun>0&&e.hitSerial===1)
  assert.ok(b.open&&!b.locked&&sounds.includes('hit'))
  result.push(e.x)
  run(g,2*fps,{},fps)
  assert.equal(e.hitSerial,1)
 }
 assert.ok(Math.max(...result)-Math.min(...result)<.12)
})
test('A lock, boards or a push into the stop prevents the leaf from opening',()=>{
 for(const reason of ['locked','boards','reverse']){
  const {g,b,p}=scene()
  if(reason==='reverse'){p.x=b.x-1.26;p.yaw=-Math.PI/2}
  else b[reason]=reason==='boards'?1:true
  assert.ok(!canDrive(b,p))
  g.command('shove');run(g,54)
  assert.ok(!b.open&&b.angle===b.yaw&&b.max===b.hp)
  if(reason==='locked'){g.command('crouch');g.command('use');run(g,60);assert.ok(b.locked&&!b.ajar)}
 }
})
test('The shoulder is stopped by posts, never tunnels, and returns after release',()=>{
 const {g,p}=scene()
 Object.assign(p,{x:0,z:4.5,yaw:0})
 const post=g.layout.space.add(box(.375,4.5,.064,.5))
 run(g,52,{lean:1})
 assert.ok(gaze(g).x>.17&&gaze(g).x<.25)
 post.broken=true;run(g,45,{lean:1})
 assert.ok(gaze(g).x>.396)
 run(g,48)
 assert.equal(gaze(g),p)
})
test('Sights, bullet path and enemy detection agree on the exposed side of cover',()=>{
 for(const lean of [0,1]){
  const {g,p,e}=scene()
  Object.assign(p,{x:0,z:4.5,yaw:0,pitch:-.03})
  Object.assign(e,{x:.405,z:-.5,scan:.61,angle:0})
  g.s.infected=[e]
  g.layout.space.add(box(-.88,3.75,2.17,.14,0,{wall:true}))
  run(g,44,{lean,aim:true})
  assert.equal(e.mode==='hunt',!!lean)
  g.command('attack')
  assert.equal(e.hp<1.65,!!lean)
 }
})

test('The touch action tracks the shove ray, not the nearest handle',()=>{
 const {g,b,p}=scene()
 assert.equal(shoveLeaf(g),b)
 p.yaw+=.52
 assert.equal(g.focus(),b)
 assert.equal(shoveLeaf(g),null)
 g.command('shove');run(g,50)
 assert.ok(!b.open)
})
test('Saving against an obstacle preserves actual hinge position and remains compatible',()=>{
 const {g,b,e}=scene()
 Object.assign(e,{x:4.08,z:6.91,stun:10})
 g.command('use');run(g,90)
 assert.ok(b.open&&Math.abs(b.yaw-b.angle)<1.5&&Math.abs(b.yaw-b.angle)>.2)
 const copy=new Game(undefined,g.save()),leaf=copy.layout.parts.find(o=>o.id===b.id)
 run(copy,24)
 assert.ok(Math.abs(leaf.yaw-b.yaw)<.001)
 const data=JSON.parse(g.save())
 data.panels.gate.progress=4
 assert.throws(()=>new Game(undefined,JSON.stringify(data)),/panel/)
 delete data.panels.gate.progress
 const legacy=new Game(undefined,JSON.stringify(data))
 assert.ok(Math.abs(legacy.layout.parts.find(o=>o.id===b.id).yaw-b.angle)>1.62)
})
