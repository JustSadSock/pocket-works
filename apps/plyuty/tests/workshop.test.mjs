import test from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../game.js'
import {recipes,groups,freshKit,validKit,give} from '../crafting.js'
import {fieldbook} from '../fieldbook.js'
import {roles} from '../enemies.js'

function field(){
 const g=new Game()
 g.land()
 const p=g.s.p
 const get=id=>give(g,g.loot.find(b=>b.id===id))
 const bench=id=>fieldbook(g,'work',id,'',false)
 return {g,p,get,bench}
}

test('Two yards contain recoverable parts. The roadside kit alone cannot produce a gun',()=>{
 const {g,p,get,bench}=field()
 for(const id of ['repairBag','repairTin','repairWood'])get(id)
 assert.equal(p.ammoBox,1)
 assert.match(g.reason('shotgun'),/Детали/)
 assert.match(bench('shotgun'),/Оружейный кофр|Охотничий кофр/)
 assert.equal(g.craft('shotgun'),false)
 assert.deepEqual([p.shells,p.loaded,p.shotgun],[0,0,false])
 get('supply_mill');get('supply_mill')
 assert.deepEqual([p.parts,p.shells],[1,2])
 assert.ok(g.craft('shotgun'))
 assert.deepEqual([p.parts,p.shells,p.loaded,p.shotgun,p.weapon],[0,0,2,true,'shotgun'])
 const saved=g.save()
 assert.ok(!g.craft('shotgun'))
 assert.equal(saved,g.save())
 const restored=new Game(undefined,saved)
 assert.equal(restored.s.p.loaded,2)
 assert.equal(restored.s.p.shotgun,true)
 give(restored,restored.loot.find(b=>b.id==='supply_mill'))
 assert.equal(restored.s.p.parts,0)
 give(restored,restored.loot.find(b=>b.id==='supply_shed'))
 assert.equal(restored.s.p.parts,1)
})
test('Salvaging the equipped double barrel recovers only its remaining shells and consumes materials on every rebuild',()=>{
 const {g,p}=field()
 Object.assign(p,{parts:1,planks:4,cloth:3,scrap:6,shells:5})
 assert.ok(g.craft('shotgun'))
 assert.deepEqual([p.loaded,p.shells],[2,3])
 p.loaded--
 g.hand.reload=.4
 assert.ok(!g.craft('stripGun'))
 assert.equal(p.loaded,1)
 g.hand.reload=0
 assert.ok(g.craft('stripGun'))
 assert.deepEqual([p.weapon,p.shotgun,p.loaded,p.shells,p.parts],['gun',false,0,4,1])
 assert.ok(validKit(p))
 assert.ok(!g.craft('stripGun'))
 assert.ok(g.craft('shotgun'))
 assert.deepEqual([p.loaded,p.shells,p.planks,p.scrap,p.cloth],[2,2,1,3,1])
})
test('Each damaged box yields exactly one choice, and does not silently reload a chamber',()=>{
 for(const id of ['buckshot','pistolAmmo']){
  const {g,p,get}=field()
  get('repairBag')
  assert.ok(g.craft(id))
  assert.equal(p.ammoBox,0)
  assert.equal(p.ammo,4);assert.equal(p.loaded,0)
  assert.equal(p.reserve,id==='pistolAmmo'?4:0)
  assert.equal(p.shells,id==='buckshot'?2:0)
  assert.ok(!g.craft('pistolAmmo'));assert.ok(!g.craft('buckshot'))
  get('repairBag')
  assert.equal(p.ammoBox,0)
 }
})
test('Repair checks distinguish missing, broken, serviceable and sound gear',()=>{
 const {g,p}=field()
 Object.assign(p,{scrap:30,cloth:20,planks:10})
 for(const [item,repair,key,damaged,sound] of [
  ['armor','patch','armor',1,3],['club','rebind','clubWear',.72,0],['pry','straighten','pryUses',2,14]
 ]){
  assert.ok(!g.craft(repair))
  assert.ok(g.craft(item))
  const unused=g.save()
  assert.ok(!g.craft(repair));assert.ok(!g.craft(item))
  assert.equal(g.save(),unused)
  p[key]=damaged
  assert.ok(g.craft(repair));assert.equal(p[key],sound)
  assert.ok(!g.craft(repair))
 }
 p.armor=0
 assert.ok(!g.craft('patch'));assert.ok(g.craft('armor'))
 assert.equal(p.armor,3)
})
test('Disassembly recovers only listed materials, removes held gear, and cannot be repeated',()=>{
 const {g,p}=field()
 Object.assign(p,{scrap:24,cloth:24,planks:14,parts:1})
 for(const id of ['wrap','pry','stock','club','decoy'])assert.ok(g.craft(id))
 assert.equal(p.weapon,'club')
 for(const id of ['stripPry','stripClub','stripStock','stripDecoy','stripParts']){
  const before={...p}
  assert.ok(g.craft(id))
  const recipe=recipes.find(r=>r.id===id)
  for(const [k,n] of Object.entries(recipe.gain))assert.equal(p[k],before[k]+n)
  const saved=g.save()
  assert.ok(!g.craft(id))
  assert.equal(g.save(),saved)
 }
 assert.deepEqual([p.weapon,p.pry,p.pryUses,p.club,p.stock,p.decoys,p.parts,p.wrap],['gun',false,0,false,false,0,0,true])
})
test('No extra decoys, duplicate upgrades, or material loss on a rejected action',()=>{
 const {g,p}=field()
 Object.assign(p,{scrap:20,cloth:20,planks:20})
 for(let i=0;i<6;i++)assert.ok(g.craft('decoy'))
 assert.equal(p.decoys,6)
 for(const id of ['wrap','stock'])assert.ok(g.craft(id))
 const saved=g.save()
 for(const id of ['decoy','unknown','stock','wrap'])assert.ok(!g.craft(id))
 g.hand.attack=.2
 assert.ok(!g.craft('bandage'))
 assert.equal(saved,g.save())
})
test('Workshop save validation and migration preserve old saves, refuse invalid weapon states',()=>{
 assert.ok(validKit(freshKit()))
 for(const patch of [{parts:1.25},{parts:NaN},{shells:-1},{loaded:1},{loaded:3,shotgun:true},
   {shotgun:1},{stock:0},{armor:4},{wrap:'no'},{decoys:7},{ammoBox:-2},{weapon:'shotgun'}]){
  assert.ok(!validKit({...freshKit(),...patch}))
 }
 const {g}=field(),v2=JSON.parse(g.save())
 v2.v=2
 for(const k of Object.keys(freshKit()))delete v2.state.p[k]
 const restored=new Game(undefined,JSON.stringify(v2))
 for(const [k,n] of Object.entries(freshKit()))assert.equal(restored.s.p[k],n)
})
test('Every category and recipe has a unique selection, a sketch and an honest availability indicator',()=>{
 const {g,p,bench}=field()
 Object.assign(p,{cloth:4,scrap:2,planks:3,ammoBox:1})
 const saved=g.save()
 assert.equal(new Set(recipes.map(r=>r.id)).size,recipes.length)
 for(const recipe of recipes){
  const page=bench(recipe.id)
  const actions=[...page.matchAll(/data-action="([^"]+)"/g)].map(m=>m[1])
  assert.equal(new Set(actions).size,actions.length)
  assert.ok(actions.includes('select-'+recipe.id))
  for(const group of Object.values(groups))assert.ok(page.includes(group))
  assert.ok(page.includes(recipe.name));assert.ok(page.includes(recipe.description))
  assert.match(page,/<svg /);assert.doesNotMatch(page,/undefined|NaN/)
  assert.equal(page.includes('data-action="make" disabled'),!!g.reason(recipe.id))
 }
 assert.equal(g.save(),saved)
})
test('Field notes cover all active infected archetypes and their actual counterplay',()=>{
 const {g}=field(),book=fieldbook(g,'threats','pry','',true)
 assert.equal([...book.matchAll(/<article>/g)].length,Object.keys(roles).length)
 for(const t of Object.values(roles))for(const value of [t.name,t.tell,t.counter])assert.ok(book.includes(value))
 assert.doesNotMatch(book,/undefined|NaN/)
})
test('The notebook warns about competing uses, confirms salvage and does not consume goods during a shove',()=>{
 const {g,p,bench}=field()
 Object.assign(p,{scrap:2,planks:1,cloth:1,agua:1})
 assert.match(bench('pry'),/Придётся отложить «Окованная дубинка»/)
 assert.ok(g.craft('pry'))
 assert.match(bench('club'),/«Разбор» → «Разобрать ломик»/)
 assert.match(bench('stripPry'),/Подтвердить/)
 g.hand.shove=.5
 const before=g.save()
 assert.match(fieldbook(g,'pack','pry','',false),/data-action="drink" disabled/)
 assert.match(bench('stripPry'),/Руки заняты/)
 assert.ok(!g.craft('stripPry'))
 assert.equal(before,g.save())
})
