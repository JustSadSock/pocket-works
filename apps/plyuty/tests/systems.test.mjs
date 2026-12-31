import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, goal } from '../game.js'
import { engine, items } from '../layout.js'
import { dist } from '../physics.js'
import { height } from '../terrain.js'

// Small, isolated fixtures complement the walking route in journey.test.mjs.
// Positioning and elapsed time are explicit. All actions use the real simulation.
function fixture(snapshot) {
  const events = []
  const game = new Game((type, data) => events.push({ type, data }), snapshot)
  const find = id => [...items, ...game.layout.parts].find(b => b.id === id)
  function step(frames, input = {}) {
    for (let i = 0; i < frames; i++) game.tick(1 / 60, input)
  }
  function face(id, x, z) {
    const b = find(id)
    const p = game.s.p
    Object.assign(p, { x, z, yaw: Math.atan2(x - b.x, z - b.z), vx: 0, vz: 0 })
    const y = b.y ?? (b.movable ? .7 : 1.35)
    p.pitch = Math.atan2(y - height(x,z) - p.eye, dist(b,p))
    assert.equal(game.focus()?.id, id, 'focus on ' + id)
  }
  return { game, events, step, face, find }
}

test('The tape, fuel and power change the objective. The broadcast can be cut short.', () => {
  const { game, events, face, step } = fixture()
  const s = game.s
  assert.equal(game.focus().id, 'radio')
  const first = goal(s)
  game.command('use')
  assert.equal(s.tape, true)
  assert.notEqual(first, goal(s))
  assert.ok(events.some(e => e.type === 'read' && e.data === 'radio'))
  step(30)

  face('engine', engine.x + 1.22, -65.93)
  game.command('use')
  assert.equal(s.power, false)
  assert.equal(events.at(-1).type, 'notice')
  step(30)

  face('can', -2.24, 38.84)
  game.command('use')
  assert.equal(s.taken.can, true)
  assert.notEqual(game.focus()?.id, 'can')
  step(30)

  face('engine', engine.x + 1.22, -65.93)
  game.command('use')
  assert.equal(s.power, true)
  assert.equal(s.broadcast, false)
  step(30)

  face('radio', 14.45, -1.05)
  game.command('use')
  assert.equal(s.broadcast, true)
  const countdown = s.left
  step(45)
  assert.ok(s.left < countdown)
  game.command('use')
  step(90)
  assert.equal(s.end, 'cut')
  assert.deepEqual(events.filter(e => e.type === 'end').map(e => e.data), ['cut'])
})

test('A resumed transmission finishes once. Death at the same instant takes precedence.', () => {
  const { game } = fixture()
  Object.assign(game.s, { power: true, tape: true, broadcast: true, left: .05 })
  const snapshot = game.save()
  for (const expected of ['full','dead']) {
    const f = fixture(snapshot)
    if (expected === 'dead') {
      f.game.s.p.health = .05
      f.game.hurt(.3)
    }
    f.step(10)
    const frozen = f.game.s.time
    f.step(120)
    assert.equal(f.game.s.end, expected)
    assert.equal(f.game.s.time, frozen)
    assert.deepEqual(f.events.filter(e => e.type === 'end').map(e => e.data), [expected])
  }
})

test('Board damage, a broken pane, a moved chair and consumed loot persist independently', () => {
  const { game, face, step, find } = fixture()
  face('nails', 14.28, 3.11)
  game.command('use')
  assert.equal(game.s.p.planks, 4)
  assert.notEqual(game.focus()?.id, 'nails')
  step(30)

  face('entry', 13.1, 0)
  const entry = find('entry')
  game.command('brace')
  assert.equal(entry.boards, 1)
  assert.equal(game.s.p.planks, 3)
  game.damage(entry, 31, entry)
  assert.equal(entry.hp, entry.max)
  assert.equal(entry.boards, 1)
  const glass = game.layout.parts.find(b => b.kind === 'glass')
  game.damage(glass, 1, glass)
  assert.ok(glass.broken)
  step(30)

  const chair = game.layout.parts.find(b => b.movable)
  const oldZ = chair.z
  face(chair.id, 13.81, -2.19)
  game.command('use')
  assert.ok(chair.z < oldZ)

  const restored = fixture(game.save())
  assert.equal(restored.find(chair.id).z, chair.z)
  assert.equal(restored.find(glass.id).broken, true)
  assert.equal(restored.game.s.taken.nails, true)
  const damaged = restored.find('entry')
  assert.equal(damaged.boardDamage, 31)
  restored.game.damage(damaged, 19, damaged)
  assert.equal(damaged.boards, 0)
  assert.equal(damaged.hp, entry.max)
  assert.equal(entry.boards, 1)
})

test('An open door cannot take boards. Closing and removing a board restores the resource.', () => {
  const { game, face, step, find } = fixture()
  game.s.p.planks = 1
  face('entry', 13.03, 0)
  const door = find('entry')
  game.command('use')
  step(60)
  assert.equal(door.open, true)
  assert.ok(Math.abs(door.yaw - door.angle) > 1.5)
  game.brace(door)
  assert.equal(door.boards, 0)
  assert.equal(game.s.p.planks, 1)
  const restored = fixture(game.save())
  assert.equal(restored.find('entry').open, true)
  assert.ok(Math.abs(restored.find('entry').yaw - door.yaw) < .01)
  face('entry', 12.66, 0)
  game.command('use')
  step(60)
  assert.equal(door.open, false)
  face('entry', 13.03, 0)
  game.command('brace')
  step(30)
  game.command('use')
  assert.equal(door.open, false)
  assert.equal(door.boards, 0)
  assert.equal(game.s.p.planks, 1)
})

test('A shot respects the nearest solid cover and a deliberate head hit is lethal', () => {
  const { game, step, find } = fixture()
  const p = game.s.p
  const enemy = game.s.infected[0]
  Object.assign(p, { x:13.12,z:0,yaw:Math.PI/2,pitch:0 })
  Object.assign(enemy, { x:10.22,z:0 })
  const health = enemy.hp
  const ammo = p.ammo
  game.command('gun')
  game.command('attack')
  assert.equal(game.hand.next,'attack')
  step(20)
  assert.equal(enemy.hp, health)
  assert.ok(find('entry').hp < find('entry').max)
  assert.equal(p.ammo, ammo-1)
  assert.ok(game.s.infected.some(e => e.mode === 'investigate'))
  step(25)
  Object.assign(p, { x:9,z:0,yaw:Math.PI/2,pitch:0 })
  Object.assign(enemy, { x:7.5,z:0 })
  game.command('attack')
  assert.ok(enemy.hp <= 0)
  step(5)
  assert.equal(enemy.mode, 'dead')
})

test('Reload is delayed, blocks attacks and never creates rounds', () => {
  const { game, events, step } = fixture()
  const p = game.s.p
  p.ammo = 0
  p.reserve = 3
  game.command('gun')
  game.command('attack')
  assert.equal(game.hand.next,'attack')
  step(20)
  assert.ok(events.some(e => e.type === 'sound' && e.data.name === 'empty'))
  game.command('reload')
  step(60)
  assert.equal(p.ammo, 0)
  game.command('attack')
  assert.equal(game.hand.attack, 0)
  step(50)
  assert.equal(p.ammo, 3)
  assert.equal(p.reserve, 0)
  game.command('reload')
  assert.equal(game.hand.reload, 0)
})

test('The axe reaches on contact rather than wind-up and consumes stamina and durability', () => {
  const { game, step } = fixture()
  const p = game.s.p
  const enemy = game.s.infected[0]
  Object.assign(p, {x:15,z:2,yaw:0,pitch:0})
  Object.assign(enemy, {x:15,z:.66})
  const hp = enemy.hp
  game.command('attack')
  assert.ok(p.stamina < 1)
  step(15)
  assert.equal(enemy.hp, hp)
  step(12)
  assert.ok(enemy.hp > 0 && enemy.hp < hp)
  assert.ok(p.wear > 0)
  const after = enemy.hp
  step(28)
  assert.equal(enemy.hp, after)
})

test('A bottle restores water once, then breaks at impact and creates a noise target', () => {
  const { game, step, events, face } = fixture()
  const p = game.s.p
  p.water = .17
  face('water', 13.5, -2.63)
  game.command('use')
  assert.equal(p.water, 1)
  assert.equal(p.bottle, true)
  step(30)
  Object.assign(p, { x:0,z:0,yaw:0,pitch:-.1 })
  game.command('throw')
  assert.equal(p.bottle, false)
  assert.ok(game.s.bottle)
  step(90)
  assert.equal(game.s.bottle, null)
  assert.ok(events.some(e => e.type === 'chips' && e.data.mat === 'glass'))
  assert.ok(game.s.infected.some(e => e.mode === 'investigate' && e.target.z < -5))
  game.command('throw')
  assert.equal(game.s.bottle, null)
})

test('A bandage costs one unit and stops further bleeding. Healthy players retain supplies.', () => {
  const { game, step } = fixture()
  const p = game.s.p
  game.command('heal')
  assert.equal(p.meds, 1)
  game.hurt(.31)
  assert.ok(p.bleed > 0)
  step(12)
  assert.ok(p.health < .69)
  game.command('heal')
  assert.equal(p.bleed, 0)
  assert.equal(p.meds, 0)
  const healed = p.health
  step(60)
  assert.equal(p.health, healed)
})

test('Invalid or terminal saves are rejected without contaminating the next new game', () => {
  const { game } = fixture()
  const valid = game.save()
  for (const mutate of [
    save => { save.v = -1 },
    save => { save.state.p.x = 500 },
    save => { save.state.p.health = 0 },
    save => { save.state.p.weapon = '?' },
    save => { save.state.p.yaw = null },
    save => { save.state.infected.pop() },
    save => { save.state.infected[0].id = -1 },
    save => { save.state.end = 'full' }
  ]) {
    const data = JSON.parse(valid)
    mutate(data)
    assert.throws(() => fixture(JSON.stringify(data)))
  }
  assert.throws(() => fixture('{'))
  assert.equal(fixture().game.save(), valid)
})

test('Daylight walk keeps the road clear over the whole mapped stretch', async () => {
  const {roadX} = await import('../terrain.js')
  const {overlap} = await import('../physics.js')
  const walk = new Game(undefined,null,true)
  assert.equal(walk.s.infected.length,0)
  assert.equal(walk.focus().id, 'entry')
  walk.command('use')
  walk.command('attack')
  for (let i=0; i<90; ++i) walk.tick(1/60,{})
  assert.equal(walk.s.rain,0)
  assert.equal(walk.hand.attack,0)
  assert.equal(walk.layout.parts[0].open,true)
  for (let z=-127; z<=114; z+=.2) {
    const x=roadX(z)
    assert.ok(!walk.layout.space.near(x,z,.34).some(b=>overlap(b,x,z,.32)), 'road at '+z)
  }
})

test('An infected listener can attack the displaced gate', () => {
  const {game,find,step}=fixture()
  const b=find('gate')
  const e=game.s.infected[0]
  game.s.infected=[e]
  e.x=1
  e.z=b.z
  game.s.broadcast=true
  step(60*9)
  assert.ok(b.hp<b.max)
})

test('Loot cannot be taken through the rear door from the flank', () => {
  const {game}=fixture()
  Object.assign(game.s.p,{x:-1.32,z:37.23,yaw:1.91,pitch:-.64})
  game.command('use')
  assert.equal(game.s.taken.can,undefined)
  assert.equal(game.s.taken.pack,undefined)
})
