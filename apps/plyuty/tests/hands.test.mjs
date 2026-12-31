import test from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../game.js'
import {sightWeight} from '../actors.js'

function setup(){
 const g=new Game()
 g.land()
 Object.assign(g.s.p,{meds:1,health:.43,reserve:6})
 return {g,p:g.s.p,h:g.hand,advance:(n,aim=false)=>{for(let i=0;i<n;i++)g.tick(1/60,{aim})}}
}

test('Reload and wound dressing cannot spend each other’s supplies',()=>{
 const {g,p,h,advance}=setup()
 g.command('reload')
 advance(14)
 g.command('heal')
 assert.equal(p.meds,1)
 assert.equal(h.contact,null)
 advance(86)
 assert.equal(p.ammo,8)
 assert.equal(p.reserve,2)
 g.command('heal')
 assert.equal(h.contact.kind,'heal')
 p.ammo=5
 g.command('reload')
 assert.equal(h.reload,0)
 advance(60)
 assert.equal(h.contact,null)
 assert.equal(p.meds,0)
 assert.equal(p.bandaged,true)
 assert.equal(new Game(undefined,g.save()).s.p.bandaged,true)
})
test('Zoom backs out during the reload and recovers on the same clock as the sights',()=>{
 const {g,p,h,advance}=setup()
 advance(42,true)
 assert.ok(sightWeight(h,p.weapon)>.995)
 g.command('reload')
 advance(43,true)
 assert.equal(sightWeight(h,p.weapon),0)
 advance(60,true)
 assert.ok(sightWeight(h,p.weapon)>.995)
 assert.equal(sightWeight(h,'axe'),0)
})
test('Key turn leads the hinge and temporary contact clears on load',()=>{
 const {g,p,h,advance}=setup()
 p.keys.push('home')
 const gate=g.layout.parts.find(b=>b.key==='home')
 g.focus=()=>gate
 const angle=gate.yaw
 g.command('use')
 assert.equal(h.contact.id,gate.id)
 assert.equal(h.contact.hasKey,true)
 assert.ok(Number.isFinite(h.contact.x)&&Number.isFinite(h.contact.y))
 advance(6)
 assert.equal(gate.yaw,angle)
 advance(18)
 assert.ok(Math.abs(gate.yaw-angle)>.6)
 const restored=new Game(undefined,g.save())
 assert.equal(restored.hand.contact,null)
 assert.equal(restored.layout.parts.find(b=>b.key==='home').locked,false)
})

test('A walker aimed at the lit gatepost stops before the projecting lantern',()=>{
 const g=new Game()
 const lamp=g.layout.barriers.flatMap(b=>b.posts||[]).find(b=>b.lantern&&Math.abs(b.z-8.19)<.4)
 assert.ok(lamp)
 const p={x:lamp.x-1.35,z:lamp.z}
 for(let n=0;n<80;n++)g.layout.space.move(p,.04,0)
 assert.ok(p.x<lamp.x-.65)
})
