import assert from 'node:assert/strict'
import test from 'node:test'
import {Game} from '../game.js'
import {Descent} from '../descent.js'
import {height,bridgeFloor,crossingZ,roadX} from '../terrain.js'
import {width} from '../street.js'
import {fieldbook} from '../fieldbook.js'
import {recipes} from '../crafting.js'

test('Manual jump, automatic deployment and steering finish on the road before the mission advances',()=>{
 for(const x of [-1,0,1])for(const z of [-1,0,1]){
  const game=new Game(),s=game.s
  game.land()
  const audio={play(){},sortie(){}},d=new Descent(game,audio),seen=new Set()
  for(let i=0;i<60*45&&d.active;i++){
   seen.add(d.phase)
   if(x===0&&d.label)d.act()
   d.tick(1/60,{x,z})
  }
  assert.deepEqual([...seen],['cabin','fall','glide','impact'])
  assert.equal(d.phase,'ground')
  assert.equal(s.time,0)
  assert.ok(Math.abs(s.p.x-roadX(s.p.z))<width(s.p.z)*.5)
  assert.equal(s.p.ammo,4)
  assert.equal(s.p.reserve,0)
  const restored=new Game(undefined,game.save())
  assert.equal(restored.s.landed,true)
  assert.equal(restored.layout.parts.find(b=>b.key==='home').locked,true)
  assert.ok(!restored.drop)
  d.after(.85)
  assert.ok(d.caption)
 }
})
test('Skipping is idempotent and opening the notebook never spends supplies',()=>{
 const g=new Game()
 g.land()
 const d=new Descent(g,{play(){},sortie(){}})
 d.tick(.016);d.skip();d.skip()
 const original=g.save()
 assert.equal(d.phase,'ground')
 for(const recipe of recipes){
  const page=fieldbook(g,'work',recipe.id,'',false)
  assert.ok(page.includes(recipe.name))
  assert.ok(page.includes('disabled'))
 }
 assert.equal(g.save(),original)
})
test('The bridge carries a walker across the wet channel in both directions',()=>{
 const g=new Game(undefined,null,true),p=g.s.p
 for(const side of [1,-1]){
  const x=side===1?74:114
  Object.assign(p,{x,z:crossingZ(x),yaw:-side*Math.PI/2-Math.atan(.082),vx:0,vz:0})
  for(let i=0;i<800;i++)g.tick(1/60,{z:1})
  assert.ok(side*(p.x-x)>39)
 }
 assert.ok(bridgeFloor(94,crossingZ(94))>height(94,crossingZ(94)))
 assert.equal(bridgeFloor(94,50),null)
})
test('The road descends from the pine to the low stretch without a spurious dip at the white wall',()=>{
 let last=Infinity
 for(let z=-90;z<32;z++){
  const y=height(roadX(z),z)
  assert.ok(y<=last+.002)
  last=y
 }
})
test('Metal panels and metal locks both wear out the club, boards absorb hits first',()=>{
 for(const part of [{kind:'metal'},{kind:'gate',material:'metal'},{kind:'metal',boards:1}]){
  const g=new Game(),p=g.s.p
  g.s.infected=[]
  g.layout.space.ray=()=>({b:part,t:1})
  g.damage=()=>{}
  Object.assign(p,{weapon:'club',club:true,clubWear:0})
  for(let n=0;n<9;n++)g.strike(false)
  assert.equal(p.club,!!part.boards)
  p.weapon='axe';p.wear=0
  g.strike(false)
  assert.equal(p.wear,part.boards?.022:.06)
 }
})
