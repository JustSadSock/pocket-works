import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../three.mjs'
import { lowerBody } from '../lower-body.mjs'
import { footing } from '../footing.mjs'

function run(mods = [], type = 'living') {
  const room = { type, x: -5, z: 4, w: 6, d: 5.2 }
  const p = { x: room.x, z: room.z, yaw: 0, aim: 0, stamina: 100, dash: 0 }
  const options = { calm: false }
  const events = []
  let time = 0
  const sound = (id, pos, volume) => events.push({ id, time, volume })
  const gait = footing(p, (id) => mods.includes(id), sound, options)
  function move(seconds, speed, hz = 60, run = false) {
    for (let n = Math.round(seconds * hz); n > 0; n--) {
      const dz = -speed / hz
      p.z += dz
      time += 1 / hz
      gait.tick(1 / hz, 0, dz, room, run)
    }
  }
  return { room, p, options, gait, move, events }
}

test('footsteps sample the actual rug edges and the floor below each sole', () => {
  for (const [room, inside, outside] of [
    ['living', 'carpet', 'step'],
    ['bed', 'carpet', 'step'],
    ['entry', 'carpet', 'vinyl'],
    ['kitchen', 'vinyl', 'vinyl'],
    ['hall', 'vinyl', 'vinyl'],
    ['balcony', 'tile', 'tile'],
    ['wc', 'tile', 'tile'],
    ['bath', 'tile', 'tile'],
    ['junk', 'step', 'step'],
  ]) {
    const { p, move, events } = run([], room)
    p.x += 1.51
    p.z += 0.78
    move(0.6, 2.31)
    assert.deepEqual(
      events.map((e) => e.id),
      [inside, outside],
      room,
    )
  }
})

test('colliding with a wall settles the walk and cannot queue phantom steps', () => {
  const { gait, events, move } = run()
  move(1, 2.31)
  assert.ok(gait.walk > 0.99)
  const pace = gait.pace,
    count = events.length
  move(2, 0)
  assert.equal(gait.pace, pace)
  assert.equal(events.length, count)
  assert.ok(gait.walk < 1e-6 && gait.land < 1e-6 && Math.abs(gait.sway) < 1e-6)
  assert.ok(Math.abs(gait.height) < 0.003)
})

test('alternating limp and prosthetic cadence are stable across refresh rates', () => {
  function walk(hz, mods) {
    const { gait, events, move } = run(mods)
    move(10, 2.31, hz)
    const hits = events.filter((e) => e.id !== 'servo')
    return { hits, motors: events.length - hits.length, pace: gait.pace }
  }
  const a = walk(30, []),
    b = walk(120, []),
    c = walk(120, ['stride'])
  assert.equal(a.hits.length, b.hits.length)
  assert.ok(Math.abs(a.pace - b.pace) < 0.03)
  const delta = ({ hits }) => hits[1].time * 2 - hits[0].time - hits[2].time
  assert.ok(delta(b) > 0.06)
  assert.ok(Math.abs(delta(c)) < 0.016)
  assert.equal(c.motors, Math.floor(c.hits.length / 2))
  const soft = walk(120, ['tread'])
  assert.ok(soft.hits[0].volume < b.hits[0].volume / 2)
})

test('one dash gives a single landing only after actual travel', () => {
  for (const speed of [0, 10]) {
    const { p, move, events, gait } = run(['dash'])
    p.dash = 0.16
    move(0.15, speed)
    assert.equal(events.length, 0)
    p.dash = 0
    move(0.05, 0)
    assert.equal(events.length, speed ? 1 : 0)
    assert.equal(gait.land > 0.85, !!speed)
  }
})

test('aim fixes the eye and reduced motion preserves footfall and breath cues', () => {
  const { gait, p, options, events, move } = run()
  p.aim = 1
  move(0.3, 1.4)
  assert.equal(Math.abs(gait.sway) + Math.abs(gait.roll) + Math.abs(gait.height), 0)
  options.calm = true
  p.aim = 0
  p.stamina = 3
  move(10, 3.9, 60, true)
  for (const k of ['height', 'sway', 'roll', 'breath', 'land']) assert.equal(Math.abs(gait[k]), 0, k)
  assert.ok(events.some((e) => e.id === 'carpet'))
  const breaths = events.filter((e) => e.id === 'breath')
  assert.ok(breaths.length >= 4)
  assert.ok(breaths.slice(1).every((e, i) => e.time - breaths[i].time >= 1.98))
})
test('legs are built only on looking down and release their geometry across implant swaps', () => {
  const scene = new T.Scene()
  const { gait, p, options } = run()
  let mod = null
  const feet = lowerBody(scene, p, (id) => id === mod, options)
  p.pitch = -0.08
  feet.tick(1 / 60, gait)
  const root = scene.children[0]
  assert.ok(!root.visible && !root.children.length)
  p.pitch = -1.32
  feet.tick(1 / 60, gait)
  const size = root.children.length
  assert.ok(root.visible && size > 0)
  const watched = new Set()
  for (mod of ['stride', 'tread', 'kick', 'dash', null]) {
    for (const mesh of root.children) {
      const geo = mesh.geometry
      if (!watched.has(geo)) {
        watched.add(geo)
        geo.addEventListener('dispose', () => watched.delete(geo))
        assert.ok(geo.attributes.position.array.every(Number.isFinite))
      }
      assert.ok(mesh.material.depthTest)
    }
    feet.tick(1 / 60, gait)
    assert.ok(watched.size < size)
    assert.equal(root.children.length, size)
  }
  feet.dispose()
  assert.equal(watched.size, 0)
  assert.equal(scene.children.length, 0)
})
