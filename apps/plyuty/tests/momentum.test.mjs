import test from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../game.js'
import {impulse,stepImpulse} from '../momentum.js'
import {headY} from '../enemies.js'
import {box} from '../physics.js'

function scenario(){
 const g=new Game()
 const {p,infected}=g.s
 Object.assign(p,{x:0,z:4,pitch:0,yaw:0})
 const step=(n,i={})=>{for(let k=0;k<n;k++)g.tick(1/60,i)}
 return {g,p,e:infected[0],h:g.hand,step}
}
test('A hip check unwinds over several frames, ending at the same spot at 30, 60 and 120 Hz',()=>{
 for(const fps of [30,60,120]){
  const {g,e}=scenario()
  Object.assign(e,{x:0,z:3})
  impulse(e,.6,-.8,.29)
  stepImpulse(g,e,1/fps,.277)
  assert.ok(e.x>0&&e.x<.065)
  for(let j=0;j<fps;j++)stepImpulse(g,e,1/fps,.277)
  assert.ok(!e.impulse&&Math.abs(e.x-.6)<1e-6&&Math.abs(e.z-2.2)<1e-6)
 }
})
test('A shove interrupts immediately at contact, then pushes into the wall without tunnelling',()=>{
 const {g,p,e,h,step}=scenario()
 Object.assign(e,{x:0,z:p.z-1.2,attack:.01,swing:-1})
 g.s.infected=[e]
 g.layout.space.add(box(0,e.z-.62,2,.05))
 g.command('shove')
 step(10)
 const start=e.z
 step(1)
 assert.equal(e.attack,0)
 assert.equal(e.impactZone,'push')
 assert.ok(e.impulse&&e.z<start&&e.z>start-.065)
 step(7)
 assert.ok(h.shove&&e.z>=2.48&&e.stun>.8&&!e.impulse)
})
test('Fatal shots carry momentum into collapse. A mid-fall save resumes the remaining travel only',()=>{
 const {g,p,e,h,step}=scenario()
 Object.assign(e,{x:0,z:1})
 p.weapon='gun'
 g.command('attack')
 assert.equal(e.impactZone,'head')
 assert.ok(e.hp<=0&&e.impulse&&h.kickLag>0)
 assert.equal(e.z,1)
 step(4)
 const copy=new Game(undefined,g.save())
 step(15)
 for(let i=0;i<15;i++)copy.tick(1/60,{})
 assert.ok(e.z<.9&&e.dead>0&&!e.impulse)
 assert.equal(copy.s.infected[0].z,e.z)
})
test('An early repeat is ignored, a late tap fires once, never before recovery',()=>{
 const {g,p,h,step}=scenario()
 p.weapon='gun'
 g.command('attack');g.command('attack')
 step(13)
 assert.equal(p.ammo,6)
 g.command('attack');g.command('shove')
 assert.equal(h.next,'attack')
 step(5);assert.equal(p.ammo,6)
 step(35)
 assert.equal(p.ammo,5)
 assert.ok(!h.next&&!h.shove)
})
test('Starting treatment clears a shot buffered during a draw',()=>{
 const {g,p,h,step}=scenario()
 p.health=.54
 g.command('gun');g.command('attack')
 step(16)
 assert.equal(h.next,'attack')
 g.command('heal')
 assert.equal(h.contact.kind,'heal')
 assert.ok(!h.next)
 step(72)
 assert.ok(p.ammo===7&&p.health>.98)
})
test('Release the watch, then fire once without needing a second tap',()=>{
 const {g,p,h,step}=scenario()
 p.weapon='gun'
 step(22,{inspect:true})
 g.command('attack')
 assert.ok(h.inspect>.8&&p.ammo===7)
 step(12,{inspect:true})
 assert.ok(h.inspect<.12&&p.ammo===6&&!h.next)
})
test('An invalid impulse cannot push an actor outside the map during a restore',()=>{
 const {g}=scenario()
 const data=JSON.parse(g.save())
 data.state.infected[2].impulse={x:15,z:0,duration:.22,age:0}
 assert.throws(()=>new Game(undefined,JSON.stringify(data)),/save/)
})
test('The head target follows the knee dip, then comes back up',()=>{
 const {e}=scenario()
 Object.assign(e,{hit:1,stun:.5,impactZone:'leg'})
 const height=headY(e)
 e.hit=.46
 assert.ok(headY(e)<height-.14)
 e.hit=0
 assert.equal(headY(e),height)
})
