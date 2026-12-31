import test from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../game.js'
import {headY} from '../enemies.js'
import {height} from '../terrain.js'
import {box,dist} from '../physics.js'
import {handsBusy} from '../crafting.js'
import {advanceFight} from '../combat.js'

const step=(game,n,i={})=>{for(let j=0;j<n;j++)game.tick(1/60,i)}
function lane(d=1,weapon='gun'){
 const g=new Game(),{p,infected}=g.s,e=infected[0]
 Object.assign(p,{x:0,z:4.5,yaw:0,pitch:0,weapon,club:true})
 Object.assign(e,{x:0,z:p.z-d,angle:0,mode:'hunt',alert:12,target:{x:0,z:p.z},scan:2})
 const aim=y=>{p.pitch=Math.atan2(y+height(e.x,e.z)-height(p.x,p.z)-p.eye,dist(p,e))}
 const seize=()=>{Object.assign(e,{attack:.499,swing:-1});step(g,1)}
 return {g,p,e,aim,seize}
}
test('Grapple survives a save. Escape costs effort, never ammunition, and opens a counter',()=>{
 const {g,p,seize}=lane()
 seize();assert.equal(g.s.grapple.id,0)
 assert.ok(handsBusy(g))
 g.command('axe');g.command('reload');g.command('attack');g.command('attack')
 assert.equal(p.weapon,'gun');assert.equal(p.ammo,7)
 assert.equal(g.s.grapple.progress,.36)
 const next=new Game(undefined,g.save())
 assert.equal(next.hand.grab,1)
 step(next,18);next.command('use');step(next,18)
 assert.ok(next.s.grapple)
 next.command('shove')
 assert.ok(next.hand.riposte&&next.s.holdOff&&!next.s.grapple)
 assert.equal(next.s.p.health,1)
 const e=next.s.infected[0]
 step(next,24)
 assert.ok(dist(e,next.s.p)>1.45&&e.stun)
})
test('Guard prevents a grapple. Inaction takes one bite. A new panel interrupts the hold',()=>{
 for(const result of ['guard','bite','panel']){
  const {g,p,e,seize}=lane(1,'axe')
  if(result==='guard'){g.hand.guard=1;g.hand.parry=.25}
  seize()
  if(result==='guard'){
   assert.ok(!g.s.grapple&&g.hand.riposte&&p.health===1)
   continue
  }
  if(result==='panel')g.layout.space.add(box(p.x,p.z-.5,1,.08))
  step(g,145)
  assert.ok(!g.s.grapple&&g.s.holdOff>0)
  assert.ok(result==='panel'?p.health===1:Math.abs(p.health-.735)<.001)
  assert.ok(e.cooldown>0||result==='panel')
 }
})
test('Sprinting into a hold cannot carry the player through the attacker, even looking away',()=>{
 const {g,p,e,seize}=lane(.7)
 p.vz=-5;seize();p.yaw=3;p.pitch=1
 for(let j=0;j<68;j++){
  step(g,1,{z:1,run:true})
  assert.ok(dist(p,e)>.6)
 }
 assert.ok(g.s.grapple&&Math.abs(p.yaw)<.1&&Math.abs(p.pitch)<.4&&Math.cos(e.angle)>.96)
 const save=JSON.parse(g.save());save.state.grapple.id=785
 assert.throws(()=>new Game(undefined,JSON.stringify(save)),/save/)
})
test('A leg wound braces against a nearby panel, then recovers or becomes a crawl',()=>{
 for(const repeat of [false,true]){
  const {g,e,aim}=lane(5)
  const wall=g.layout.space.add(box(.48,e.z,.045,3))
  aim(.25);g.command('attack');step(g,37)
  assert.ok(e.kneel>.93&&headY(e)<1.17&&e.braceSide===1)
  assert.ok(Math.abs(e.bracePoint.x-.4575)<.01)
  wall.broken=true
  step(g,1)
  assert.ok(!e.bracePoint)
  if(repeat){aim(.22);g.command('attack')}
  step(g,104)
  assert.ok(e.hp>0&&e.kneel<.1)
  if(repeat){
   const hp=e.hp
   assert.ok(e.crawl>.95&&headY(e)<.6&&e.speed<.8)
   aim(1.55);g.command('attack');assert.equal(e.hp,hp)
   assert.ok(new Game(undefined,g.save()).s.infected[0].crawl>.95)
  }else assert.ok(headY(e)>1.47&&e.limp)
 }
})
test('Outer arm shot prevents a grab and halves the following strike',()=>{
 const {g,p,e,aim,seize}=lane(1.02)
 e.x=.25;aim(1.13);g.command('attack')
 assert.ok(e.armSide===-1&&e.armHurt>9)
 step(g,21)
 e.x=0;e.z=p.z-1;e.stun=e.hit=0;seize()
 assert.ok(!g.s.grapple&&p.health>.9&&p.health<1)
})
test('Axe, club and pistol all reach the protruding head of a crawler',()=>{
 for(const weapon of ['gun','club','axe'])for(const d of [.8,1,1.2,1.4,1.6,1.8,2]){
  const {g,p,e}=lane(d,weapon)
  e.crawl=1;e.legWounds=2
  p.pitch=Math.atan2(headY(e)+height(e.x,e.z)-p.eye-height(p.x,p.z),d-.5)
  g.strike(weapon==='gun')
  assert.equal(e.impactZone,'head',weapon+' @ '+d)
 }
})
test('A heavy arc sweeps right to left at all frame rates and a post stops the blade',()=>{
 for(const fps of [30,60,120])for(const blocked of [false,true]){
  const {g,p,e}=lane(1.48,'club'),other=g.s.infected[1]
  e.x=.53;other.x=-.48;other.z=e.z
  if(blocked)g.layout.space.add(box(.32,p.z-.79,.22,.105,0,{kind:'gate',hp:97}))
  g.hand.guard=1;g.command('attack')
  let left=0,right=0
  for(let i=1;i<=fps;i++){
   advanceFight(g,1/fps,{})
   if(e.hit&&!right)right=i
   if(other.hit&&!left)left=i
  }
  if(blocked)assert.ok(!left&&!right)
  else assert.ok(right>0&&right<left)
  assert.equal(p.clubWear,.046)
 }
})
test('A crawler cannot extend its head through a closed panel',()=>{
 const {g,e}=lane(2)
 e.crawl=1;e.legWounds=2
 const z=e.z+.32
 g.layout.space.add(box(0,z,3,.04))
 step(g,28)
 assert.ok(e.z+.64<z)
 const save=JSON.parse(g.save())
 save.state.infected[0].kneel='invalid'
 assert.throws(()=>new Game(undefined,JSON.stringify(save)),/save/)
})
