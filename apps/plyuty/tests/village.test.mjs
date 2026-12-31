import {roads,village,homes} from '../village-data.js'
import {inBounds,landing,contains,habitat,shoreline} from '../district.js'
import {height,dryLand} from '../terrain.js'
import {plan} from '../layout.js'
import {overlap} from '../physics.js'
import {Game} from '../game.js'
import assert from 'node:assert/strict'
import test from 'node:test'

const {space}=plan(true)
function free(x,z){
 space.surround(x,z)
 return !space.near(x,z,.34).some(b=>!b.pass&&overlap(b,x,z,.34))
}
function survey(){
 const faults=[]
 let n=0,distance=0,peak=0
 for(const r of roads){
  for(let j=1;j<r.path.length;j++){
   const [a,b]=r.path[j-1],[c,d]=r.path[j],length=Math.hypot(c-a,d-b)
   const steps=Math.ceil(length*2)
   let y=height(a,b)
   for(let i=1;i<=steps;i++){
    const x=a+(c-a)*i/steps,z=b+(d-b)*i/steps,h=height(x,z)
    if(contains(village,x,z))distance+=length/steps
    if(inBounds(x,z)){
     n++
     peak=Math.max(peak,Math.abs(y-h)*steps/length)
     if(!Number.isFinite(h)||!dryLand(x,z)||!free(x,z))faults.push([r.id,+x.toFixed(2),+z.toFixed(2)])
    }
    y=h
   }
  }
 }
 return {faults,n,distance,peak}
}

test('Mapped routes stay on dry ground and clear the player footprint every half metre',()=>{
 const {faults,distance,n,peak}=survey()
 assert.deepEqual(faults,[])
 assert.ok(distance>8000&&distance<8100&&n>17000)
 assert.ok(peak<.19)
})

test('Water, road landings and outlying homes use the same metric frame',()=>{
 assert.ok(shoreline(97,47).d<0)
 assert.ok(dryLand(97,47.7))
 assert.ok(!dryLand(97,54))
 assert.equal(inBounds(1200,0),false)
 for(const [x,z] of [[-106,484],[-204,-668],[286,-507],[81,-819],[0,-53]]){
  const p=landing(x,z,free)
  assert.ok(p&&Math.hypot(p.x-x,p.z-z)<20)
  assert.ok(dryLand(p.x,p.z)&&habitat(p.x,p.z).roadside<0)
 }
 assert.ok(homes.filter(h=>h.lot.length).length>180)
})

test('Remote gates keep their collision, forced latch and damage after saving',()=>{
 const g=new Game()
 g.land()
 const gates=g.layout.parts.filter(b=>b.regional)
 assert.ok(gates.length>170&&gates.filter(b=>b.locked).length>100)
 const b=gates.find(b=>b.locked&&b.z< -580&&inBounds(b.x,b.z))
 assert.ok(b)
 const p=landing(b.x,b.z,free)
 Object.assign(g.s.p,p)
 g.damage(b,22,b)
 const remain=b.hp
 g.latch(b,100)
 const next=new Game(undefined,g.save())
 const current=next.layout.parts.find(a=>a.id===b.id)
 assert.equal(current.hp,remain)
 assert.ok(current.open&&!current.locked)
 assert.ok(next.layout.space.near(current.x,current.z,.5).includes(current))
 assert.equal(next.s.p.z,p.z)
 next.damage(current,500,current)
 const restored=new Game(undefined,next.save())
 assert.ok(restored.layout.parts.find(a=>a.id===b.id).broken)
 assert.ok(!restored.layout.space.near(current.x,current.z,2).some(a=>a.id===b.id))
})
