import test from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../game.js'
import {box} from '../physics.js'
import {freshKit} from '../crafting.js'
import {height,dryLand} from '../terrain.js'

function lane(weapon='gun'){
 const sound=[]
 const g=new Game((type,d)=>{if(type==='sound')sound.push(d.name)})
 const {p,infected}=g.s,h=g.hand
 Object.assign(p,{x:0,z:5,yaw:0,pitch:0,weapon,shotgun:true,loaded:2,shells:3})
 g.s.infected=[]
 function add(x,d){
  const e=infected[g.s.infected.length]
  Object.assign(e,{x,z:p.z-d,scan:2,cooldown:3,home:{x,z:p.z-d}})
  g.s.infected.push(e);return e
 }
 function frames(n,aim=false){for(let i=0;i<n;i++)g.tick(1/60,{aim})}
 return {g,p,h,add,frames,sound}
}
test('Hit height changes damage, interruption, locomotion and lethality',()=>{
 for(const [y,loss] of [[1.62,3],[1.1,1.04],[.4,.72]]){
  const {g,p,add}=lane()
  const e=add(0,7)
  e.rushing=1
  p.pitch=Math.atan2(y+height(e.x,e.z)-height(p.x,p.z)-p.eye,7)
  g.command('attack')
  assert.ok(Math.abs(1.65-loss-e.hp)<.0001)
  assert.equal(e.rushing,0);assert.equal(!!e.limp,y<.78)
 }
})
test('A pane lets a weakened hit through but a second solid layer stops it',()=>{
 for(const solid of [true,false]){
  const {g,add,p}=lane(),e=add(0,5)
  const glass=g.layout.space.add(box(0,p.z-2,2,.03,0,{kind:'glass',hp:12}))
  if(solid)g.layout.space.add(box(0,p.z-3,2,.12,0,{kind:'wood',hp:100}))
  p.pitch=-.1
  g.command('attack')
  assert.ok(glass.broken)
  if(solid)assert.equal(e.hp,1.65)
  else assert.ok(e.hp>.61&&e.hp<1.65)
 }
})
test('A blast splits across two victims. Reload transfers only available shells once',()=>{
 const {g,p,frames,add,sound}=lane('shotgun')
 p.pitch=-.063
 const a=add(.36,8),b=add(-.36,8)
 g.command('attack');g.command('attack')
 assert.ok(a.hp<1.65&&b.hp<1.65)
 assert.equal(p.loaded,1)
 frames(43);g.command('attack');frames(42)
 assert.equal(p.loaded,0)
 assert.equal(sound.filter(s=>s==='shotgun').length,2)
 p.shells=1;g.command('reload');frames(119);g.command('gun');g.command('shove')
 assert.equal(p.loaded,0);assert.equal(p.weapon,'shotgun')
 frames(14)
 assert.deepEqual([p.loaded,p.shells,p.ammo,p.reserve],[1,0,7,5])
})
test('Pistol support reduces kick and recovery returns the sights to the target',()=>{
 const {g,p,frames}=lane()
 g.command('attack')
 const kick=p.pitch
 frames(45);assert.ok(Math.abs(p.pitch)<.01)
 p.stock=true;g.command('attack')
 assert.ok(p.pitch<.75*kick&&p.pitch>0)
})
test('A closed gate off the centre line stops an axe and a thrust',()=>{
 const {g,add,frames}=lane('axe'),e=add(.94,1.32)
 g.layout.space.add(box(.6,4.29,.72,.11,0,{kind:'gate',hp:100}))
 g.strike(false);assert.equal(e.hp,1.65);assert.equal(e.hit,0)
 g.command('shove');frames(12)
 assert.equal(e.stun,0)
})
test('Shove has a windup, checks facing, interrupts multiple attackers and costs stamina',()=>{
 const {g,add,frames,p}=lane()
 const a=add(-.47,1.18),b=add(.47,1.18),c=add(0,-1.21)
 g.command('shove');g.command('attack');frames(8)
 assert.equal(p.ammo,7);assert.equal(a.stun,0)
 frames(5)
 assert.ok(a.stun&&b.stun&&!c.stun)
 assert.ok(p.stamina<.88)
})
test('Timed guard opens a lethal riposte, holding only reduces frontal damage',()=>{
 for(const [n,d] of [[7,1.3],[28,1.3],[8,-1.3]]){
  const {g,p,h,frames,add}=lane('axe')
  const e=add(0,d)
  frames(n,true);g.hurt(.25,e)
  if(n===7){
   assert.ok(h.riposte>1&&p.health===1&&e.stun>1)
   g.command('attack');frames(17)
   assert.ok(e.hp<=0)
  }else if(d<0)assert.equal(p.health,.75)
  else assert.ok(p.health>.75&&p.health<1&&!p.bleed&&!h.riposte)
 }
})
test('Armour absorbs one injury before breaking, leaving the next bite exposed',()=>{
 const {g,p,frames}=lane()
 p.armor=1;g.hurt(.31)
 assert.ok(p.health>.92&&!p.bleed&&!p.armor)
 frames(40);g.hurt(.31)
 assert.ok(p.health<.69&&p.bleed)
})
test('Decoy takes precedence, continues rattling after save, expires and never duplicates',()=>{
 const g=new Game(),p=g.s.p
 Object.assign(p,{x:0,z:5,yaw:0,pitch:-.1,bottle:true,decoys:1})
 g.command('throw')
 for(let i=0;i<100;i++)g.tick(1/60,{})
 assert.ok(p.bottle&&!p.decoys&&g.s.rattle)
 const next=new Game(undefined,g.save())
 assert.deepEqual(g.s.rattle,next.s.rattle)
 for(let i=0;i<460;i++)next.tick(1/60,{})
 assert.ok(!next.s.rattle&&!next.s.p.decoys)
})
test('Legacy saves retain their casualties and looted kits. New populations persist',()=>{
 const old=JSON.parse(new Game().save())
 old.v=2;old.state.infected.length=13;old.state.infected[3].hp=-1
 for(const k of Object.keys(freshKit()))delete old.state.p[k]
 old.state.taken.repairBag=true
 const g=new Game(undefined,JSON.stringify(old))
 assert.equal(g.s.infected.length,60)
 assert.ok(g.s.infected[3].hp<0&&g.s.taken.repairBag)
 g.s.infected[35].hp=0
 assert.equal(new Game(undefined,g.save()).s.infected[35].hp,0)
})
test('All 23 secondary encounters and their caches sit on clear dry walkable ground',()=>{
 const g=new Game(),sp=g.layout.space
 const supplies=g.loot.filter(b=>b.id.startsWith('districtBox'))
 assert.equal(supplies.length,23)
 for(const {x,z,id} of [...g.s.infected.slice(13),...supplies]){
  sp.surround(x,z)
  assert.ok(dryLand(x,z)&&!sp.move({x,z},0,0,.32),String(id))
 }
})

test('A damaged wall beyond 300 metres retains damage in regional saves',()=>{
 const g=new Game()
 Object.assign(g.s.p,{x:154.87,z:-360.19,yaw:.45,planks:10,scrap:10})
 assert.ok(g.craft('wall'))
 g.command('use')
 const wall=g.built[0]
 assert.ok(wall)
 g.damage(wall,5,wall)
 const loaded=new Game(undefined,g.save()).built[0]
 assert.equal(loaded.hp,loaded.max-5)
 assert.equal(loaded.hits.length,1)
})

test('Invalid shot or lure state cannot enter the simulation from a save',()=>{
 const broken=JSON.parse(new Game().save())
 broken.state.p.fired='bad'
 assert.throws(()=>new Game(undefined,JSON.stringify(broken)),/save/)
 broken.state.p.fired=2;broken.state.rattle={beats:2}
 assert.throws(()=>new Game(undefined,JSON.stringify(broken)),/save/)
})
