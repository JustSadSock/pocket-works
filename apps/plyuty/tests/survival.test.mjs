import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,goal} from '../game.js'
import {yards,engine,items} from '../layout.js'
import {height,roadX} from '../terrain.js'
import {at,dist,overlap,local} from '../physics.js'

function camp(snapshot){
 const events=[]
 const g=new Game((type,data)=>events.push([type,data]),snapshot)
 if(!snapshot)g.land()
 const p=g.s.p
 const find=id=>[...items,...g.loot,...g.layout.parts].find(b=>b.id===id)
 const step=(n,input={})=>{for(let k=0;k<n;k++)g.tick(1/60,input)}
 function look(point,from){
  if(from)Object.assign(p,from,{vx:0,vz:0})
  p.yaw=Math.atan2(p.x-point.x,p.z-point.z)
  p.pitch=Math.atan2((point.y??height(point.x,point.z)+1.15)-height(p.x,p.z)-p.eye,dist(point,p))
 }
 function face(id,x,z){
  const obj=find(id)
  look(obj,{x,z})
  assert.equal(g.focus()?.id,id,'targeting '+id)
 }
 return {g,p,events,find,step,look,face}
}

test('Six locks use different keys. Picking one up and unlocking survive separate reloads',()=>{
 const f=camp(),gate=f.find('gate')
 assert.equal(f.g.layout.parts.filter(b=>b.locked&&!b.regional).length,6)
 assert.ok(!f.p.axe&&f.p.weapon==='gun'&&f.p.ammo===4&&f.p.reserve===0)
 f.face('gate',gate.x-1.28,gate.z)
 f.g.command('use')
 assert.ok(!gate.open&&gate.locked)
 assert.match(f.events.at(-1)[1],/Заперто/)
 f.step(30)
 f.face('key_home',2.3,2.7)
 f.g.command('use')
 const second=camp(f.g.save())
 assert.deepEqual(second.p.keys,['home'])
 assert.ok(second.g.s.taken.key_home)
 const other=second.find('gate_mill')
 second.face('gate_mill',other.x+1.27,other.z)
 second.g.command('use')
 assert.ok(other.locked&&!other.open)
 second.step(30)
 second.face('gate',gate.x-1.2,gate.z)
 second.g.command('use')
 const last=camp(second.g.save())
 assert.equal(last.find('gate').locked,false)
 assert.equal(last.find('gate').hp,gate.max)
 assert.ok(last.find('gate').open)
 assert.match(goal(last.g.s),/Открой дверь/)
 assert.ok(last.find('gate_mill').locked)
})

test('Roadside salvage makes a pry tool or a club, with no duplication on load',()=>{
 const {g,p,face,step}=camp()
 assert.equal(g.craft('pry'),false)
 for(const [id,z] of [['repairTin',9.2],['repairWood',10.3],['repairBag',11.9]]){
  face(id,-1.25,z)
  g.command('use')
  step(30)
  assert.ok(g.s.taken[id])
  assert.notEqual(g.focus()?.id,id)
 }
 assert.ok(g.craft('pry'))
 assert.equal(g.craft('pry'),false)
 assert.ok(g.craft('club'))
 assert.equal(g.craft('club'),false)
 assert.deepEqual([p.planks,p.cloth,p.scrap],[2,0,0])
 assert.equal(p.weapon,'club')
 const last=camp(g.save())
 assert.equal(last.p.weapon,'club')
 assert.equal(last.p.pryUses,14)
 assert.equal(last.p.scrap,0)
 assert.ok(last.g.s.taken.repairTin)
 assert.ok(last.g.s.taken.repairBag)
})

test('All six gates protect their supplies and every key is within reach from the unlocked side',()=>{
 // Flood each approach at quarter-metre intervals using the same player
 // clearance as Space.move. Check the real targeting ray at the worktops.
 const {g,p,find,look,step}=camp()
 const obtainable=new Set()
 const guarded={mill:'home',pine:'mill',well:'garden'}
 function reachable(yard,targets){
  const sx=Math.round(roadX(yard.z)*4),sz=Math.round(yard.z*4)
  const queue=[[sx,sz]],visited=new Set(),found=new Set()
  for(let k=0;k<queue.length&&found.size<targets.length;k++){
   const [i,j]=queue[k],x=i/4,z=j/4,key=i+j*256
   if(visited.has(key)||Math.abs(i-sx)>88||Math.abs(j-sz)>44)continue
   visited.add(key)
   const blocked=g.layout.space.near(x,z,.5).some(b=>{
    const [u,v]=local(b,x,z)
    return !b.pass&&Math.abs(u)<b.w/2+.32&&Math.abs(v)<b.d/2+.32
   })
   if(blocked)continue
   for(const obj of targets){
    if(found.has(obj.id)||dist({x,z},obj)>1.65)continue
    look(obj,{x,z})
    if(g.focus()?.id===obj.id)found.add(obj.id)
   }
   queue.push([i+1,j],[i-1,j],[i,j+1],[i,j-1])
  }
  return found
 }
 for(const key of ['home','garden','shed']){
  const obj=find('key_'+key)
  assert.ok(reachable(obj,[obj]).size,key)
  obtainable.add(key)
 }
 for(const yard of Object.values(yards)){
  const {id,key}=yard
  const targets=g.loot.filter(o=>o.type==='key'?guarded[o.contents.key]===key:o.id.endsWith('_'+key))
  assert.equal(reachable(yard,targets).size,0,'closed '+key)
  assert.ok(obtainable.has(key))
  const door=find(id)
  p.keys.push(key)
  look(door,{x:door.x-yard.side*1.42,z:door.z})
  g.command('use')
  step(45)
  assert.ok(door.open,'open '+key)
  const found=reachable(yard,targets)
  for(const obj of targets){
   assert.ok(found.has(obj.id),obj.id)
   if(obj.type==='key')obtainable.add(obj.contents.key)
  }
 }
})

test('Prying keeps a damaged gate. Aiming for the lock can spare the leaf',()=>{
 const f=camp(),gate=f.find('gate_mill')
 Object.assign(f.p,{scrap:2,cloth:1})
 f.g.craft('pry')
 f.step(30)
 f.face('gate_mill',gate.x+1.34,gate.z)
 f.g.command('use')
 assert.ok(gate.locked&&gate.bolt&&gate.hp<gate.max&&gate.hits.length)
 const next=camp(f.g.save()),leaf=next.find(gate.id)
 assert.equal(leaf.bolt,gate.bolt)
 next.g.command('use')
 assert.equal(leaf.locked,true)
 next.step(30)
 next.g.command('use')
 assert.ok(leaf.open&&!leaf.locked&&!leaf.broken)
 assert.equal(next.p.pryUses,11)

 const {g,p,look,find,step}=camp(),b=find('gate')
 for(let i=0;i<2;i++){
  const point=at(b,b.w/2-.2,0)
  look({...point,y:b.ground+1.13},{x:b.x-1.2,z:b.z})
  g.command('attack')
  step(25)
 }
 assert.equal(p.ammo,2)
 assert.ok(b.open&&!b.broken&&!b.locked)
 assert.equal(b.hits.length,2)
})

test('A broken, noisy gate is a walkable hole. A hit to wood yields salvage once',()=>{
 const {g,p,events,look,find,step}=camp(),gate=find('gate')
 Object.assign(p,{axe:true,weapon:'axe'})
 look(gate,{x:gate.x-1.4,z:gate.z})
 for(let i=0;i<3;i++){
  g.command('attack')
  step(49)
 }
 assert.ok(gate.broken)
 assert.ok(g.s.infected.some(e=>e.mode==='investigate'))
 assert.ok(events.some(([e,d])=>e==='chips'&&d.count>=18))
 step(52,{z:1})
 assert.ok(p.x>gate.x+.42)
 const old=find('gate_shed')
 assert.equal(camp(g.save()).find(gate.id).broken,true)
 const fence=g.layout.parts.find(b=>b.style==='honey')
 const boards=p.planks
 for(let i=0;i<3;i++)g.damage(fence,90,fence,'axe')
 assert.equal(p.planks,boards+1)
 assert.ok(old.locked)
})

test('Placement costs nothing until confirmed. A deck supports a solid, repairable wall',()=>{
 const {g,p,find}=camp()
 Object.assign(p,{planks:6,scrap:1,yaw:0,pitch:0})
 assert.ok(g.craft('floor'))
 assert.equal(g.preview().yaw,0)
 g.command('rotate')
 assert.ok(g.preview().yaw>0)
 g.command('cancel')
 assert.equal(g.preview(),null)
 assert.equal(p.planks,6)
 g.craft('floor')
 assert.ok(g.command('use'))
 const floor=find('build0')
 assert.equal(g.floorY(floor.x,floor.z),floor.hi)
 assert.equal(g.floorY(floor.x+5,floor.z),null)
 assert.equal(p.planks,4)
 g.craft('floor')
 assert.ok(!g.preview().valid)
 assert.ok(!g.command('use'))
 g.command('cancel')
 assert.equal(p.planks,4)
 assert.ok(g.craft('wall'))
 const ghost=g.preview()
 assert.ok(ghost.valid)
 assert.equal(ghost.y,floor.hi)
 assert.ok(g.command('use'))
 const wall=find('build1')
 assert.equal(wall.support,floor.id)
 assert.equal(p.planks,1)
 assert.equal(p.scrap,0)
 assert.equal(g.layout.space.blocked(p,floor),wall)
 g.damage(wall,47,wall)
 const next=camp(g.save())
 const built=next.find('build1')
 assert.equal(built.hp,wall.hp)
 assert.equal(next.g.layout.space.blocked(next.p,floor),built)
 next.look({...built,y:built.y+.9})
 next.g.command('repair')
 assert.equal(next.p.planks,0)
 assert.equal(built.hp,built.max)
 const support=next.find('build0')
 next.g.damage(support,300,support)
 assert.ok(built.broken)
 assert.equal(next.g.floorY(support.x,support.z),null)
 assert.equal(next.g.layout.space.blocked(next.p,support),undefined)
 assert.ok(camp(next.g.save()).find('build1').broken)
})

test('Placement respects door swing, unclaimed supplies, living actors and clear lines of approach',()=>{
 const {p,g,find}=camp()
 Object.assign(p,{x:2.43,z:7.46,yaw:-Math.PI/2,pitch:0,planks:6,scrap:2})
 assert.ok(g.craft('wall'))
 assert.equal(g.preview().valid,false)
 const gate=find('gate')
 assert.ok(overlap(g.preview(),gate.x,gate.z,.18))
 Object.assign(p,{x:.18,z:10.3,yaw:Math.PI/2})
 assert.equal(g.preview().valid,false)
 Object.assign(p,{x:roadX(5.3),z:5.3,yaw:0})
 const point=g.preview()
 assert.ok(point.valid)
 Object.assign(g.s.infected[0],{x:point.x,z:point.z})
 assert.equal(g.command('use'),false)
 assert.equal(p.planks,6)
 assert.equal(p.scrap,2)
 assert.equal(g.built.length,0)
})

test('A barricade blocks pursuit until an infected breaks it and passes through',()=>{
 const {g,p,step}=camp()
 Object.assign(p,{planks:3,scrap:1,yaw:0,pitch:0})
 g.craft('wall')
 g.command('use')
 const wall=g.built[0],e=g.s.infected[0]
 Object.assign(e,{x:p.x,z:p.z-4,mode:'investigate',target:{x:p.x,z:p.z},alert:30})
 step(300)
 assert.ok(wall.hp<wall.max&&!wall.broken)
 assert.ok(p.health===1&&e.z<wall.z)
 step(1100)
 assert.ok(wall.broken)
 assert.ok(e.z>wall.z)
})

test('Every yard entrance is a viable breach route for a listener under sustained noise',()=>{
 for(const yard of Object.values(yards)){
  const {g,p,find,step}=camp()
  const listener=g.s.infected[1]
  for(const e of g.s.infected)if(e!==listener)e.hp=0
  Object.assign(listener,{x:roadX(yard.z),z:yard.z+1.4})
  Object.assign(p,{x:yard.x+yard.side*2,z:yard.z})
  const gate=find(yard.id)
  g.noise(p,45,22)
  step(120)
  assert.ok(!gate.broken&&p.health===1,'no early bite through '+yard.key)
  step(1200)
  assert.ok(gate.broken,yard.key)
  assert.ok((listener.x-yard.x)*yard.side>0,'passage through '+yard.key)
  assert.ok(p.health<1,'bite after breach at '+yard.key)
 }
})

test('Quiet landing leaves time to orient. A gunshot draws a response',()=>{
 const {g,p,step}=camp()
 for(const actor of g.s.infected){
  const shape=g.layout.space.move({...actor},0,0,.277)
  assert.equal(shape,null,'initial clearance for '+actor.id)
 }
 step(600)
 assert.equal(p.health,1)
 g.command('attack')
 assert.equal(p.ammo,3)
 assert.ok(g.s.infected.filter(e=>e.mode==='investigate').length>=3)
})

test('After cutting the tape the remaining fuel becomes an optional finite lure',()=>{
 const {g,face,step}=camp()
 Object.assign(g.s,{broadcast:true,power:true,tape:true})
 g.finish('cut')
 assert.ok(g.continueSurvival())
 face('engine',engine.x+1.22,-65.93)
 g.command('use')
 assert.equal(g.s.power,false)
 const fuel=g.s.fuelLeft
 step(30)
 assert.equal(g.s.fuelLeft,fuel)
 const next=camp(g.save())
 next.g.command('use')
 assert.equal(next.g.s.power,true)
 next.g.s.fuelLeft=.03
 next.step(40)
 assert.equal(next.g.s.power,false)
 assert.equal(next.g.s.fuelLeft,0)
 next.g.command('use')
 assert.equal(next.g.s.power,false)
 assert.equal(next.g.continueSurvival(),false)
})

test('Tools wear, bandages cost cloth, and food and water are consumed only when needed',()=>{
 const {g,p,step}=camp()
 Object.assign(p,{cloth:2,scrap:1,rations:1,agua:1,axe:true,wear:.88,water:1,food:1})
 assert.equal(g.craft('bandage'),true)
 assert.equal(g.craft('bandage'),false)
 assert.equal(p.meds,2)
 g.craft('sharpen')
 assert.equal(p.wear,0)
 assert.equal(p.scrap,0)
 step(33)
 g.command('drink')
 g.command('eat')
 assert.equal(p.agua+p.rations,2)
 p.water=p.food=.21
 g.command('drink')
 g.command('eat')
 assert.equal(p.rations,1)
 assert.equal(g.hand.contact.kind,'drink')
 step(58)
 g.command('eat')
 assert.ok(p.bottle&&p.food>.7&&p.water>.8)
 assert.equal(p.agua+p.rations,0)
})

test('Legacy chapters migrate in place and a malformed construction cannot enter the spatial index',()=>{
 const g=new Game()
 const save=JSON.parse(g.save())
 save.v=1
 delete save.buildings
 for(const k of ['axe','pry','club','pryUses','clubWear','agua','rations','scrap','keys','cloth'])delete save.state.p[k]
 const old=camp(JSON.stringify(save))
 assert.ok(old.p.axe&&old.p.x===g.s.p.x&&old.p.z===g.s.p.z)
 assert.deepEqual(old.p.keys,[])
 assert.ok(!old.find('gate').locked)
 assert.equal(old.p.scrap,0)
 const corrupt=JSON.parse(old.g.save())
 corrupt.buildings=[{x:42,z:-56,kind:'floor',y:null,yaw:0}]
 assert.throws(()=>camp(JSON.stringify(corrupt)))
})
