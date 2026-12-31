import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../three.mjs'
import { createArms, makeArms, capacity } from '../arms.mjs'
import { presence } from '../presence.mjs'

function rig(t, index, { mods = [], steel = false, floor = 'bath', target } = {}) {
  const arms = makeArms()
  arms.index = index
  arms.mods = mods
  arms.mag[index] = capacity(arms)
  const p = { arms, x: 0, z: 0, pitch: 0, yaw: 0, aim: 0, shove: 0, stamina: 100 }
  const camera = new T.PerspectiveCamera(64, 1.78, 0.03, 40)
  camera.position.y = 1.54
  camera.updateMatrixWorld()
  const light = { x: 0, y: 2.3, z: 0, window: new T.Vector4(), shade: new T.Vector3() }
  const room = { x: 0, z: 0, type: 'bath', items: [], b: { light } }
  const has = (id) => steel && id === 'steel'
  const events = []
  const gun = createArms({
    camera,
    scene: new T.Scene(),
    p,
    has,
    motion: presence(p, has, { walk: 0, pace: 0, land: 0, breath: 0 }, {}),
    room: () => room,
    // The player may have left the room before their brass lands.
    roomAt: (x, z) => ({ type: floor, x, z, w: 6, d: 4 }),
    sound: (id, pos, volume) => events.push({ id, volume, fraction: 1 - arms.loading / arms.loadTotal }),
    ray: (pos, dir) => target && { distance: 1, point: pos.clone().add(dir), ...target },
    damage: () => false,
    breakItem: () => events.push({ id: 'glass' }),
  })
  t.after(gun.dispose)
  function wait(seconds) {
    for (let left = seconds; left > 0; left -= 1 / 60) gun.tick(Math.min(1 / 60, left), false)
  }
  const fire = () => gun.tick(1 / 60, true)
  return { gun, arms, events, fire, wait }
}

test('mechanism cues cross the animated feed, breech and bolt stops at both reload speeds', (t) => {
  const shots = [
    [0, ['reload', 'mag', 'rack'], [0.19, 0.746, 0.832]],
    [1, ['cylinder', 'eject', 'mag', 'snap'], [0.2, 0.42, 0.712, 0.91]],
    [2, ['breakOpen', 'eject', 'mag', 'snap'], [0.19, 0.435, 0.725, 0.91]],
    [3, ['reload', 'mag', 'rack'], [0.19, 0.746, 0.832]],
    [5, ['pulp', 'pulp'], [0.19, 0.746]],
  ]
  for (const [index, cues, marks] of shots) {
    for (const speed of [{ steel: true }, { mods: ['drum'] }]) {
      const { gun, arms, fire, wait, events } = rig(t, index, speed)
      fire()
      wait(1.1)
      if (index === 1 || index === 2) assert.ok(!events.some((e) => e.id === 'brass'))
      events.length = 0
      assert.ok(gun.reload())
      wait(arms.loadTotal + 0.05)
      const sequence = events.filter((e) => e.id !== 'brass')
      assert.deepEqual(
        sequence.map((e) => e.id),
        cues,
      )
      sequence.forEach((event, i) => {
        assert.ok(Math.abs(event.fraction - marks[i]) * arms.loadTotal <= 1 / 60 + 1e-6)
      })
      assert.equal(arms.mag[index], capacity(arms))
    }
  }
})

test('switching away mid-load cancels later sounds and never ejects the same spent shell twice', (t) => {
  const { gun, arms, fire, wait, events } = rig(t, 2)
  arms.owned.push(2)
  fire()
  gun.reload()
  wait(arms.loadTotal * 0.5)
  assert.ok(gun.equip(0))
  wait(1.5)
  assert.ok(!events.some((e) => e.id === 'mag' || e.id === 'snap'))
  assert.ok(gun.equip(2))
  gun.reload()
  wait(2)
  for (const id of ['eject', 'mag', 'snap']) assert.equal(events.filter((e) => e.id === id).length, 1)
})

test('carpet absorbs casings and flame, stamina or biological fire produces none', (t) => {
  for (const [index, mods, floor, impact] of [
    [0, [], 'living', 'fabric'],
    [3, [], 'bath', 'brass'],
    [3, ['circuit'], 'bath', null],
    [0, ['torch'], 'bath', null],
    [5, [], 'bath', null],
  ]) {
    const { fire, wait, events } = rig(t, index, { mods, floor })
    fire()
    wait(1.2)
    const landings = events.filter((e) => e.id === 'brass' || e.id === 'fabric')
    assert.equal(landings[0]?.id ?? null, impact)
    if (impact === 'fabric') assert.equal(landings.length, 1)
  }
})

test('two quick hits both sound, while a pellet cluster and a bottle break each sound only once', (t) => {
  const hit = { enemy: { type: 0 } }
  const double = rig(t, 0, { target: hit, mods: ['twin'] })
  double.fire()
  double.wait(0.1)
  assert.equal(double.events.filter((e) => e.id === 'hit').length, 2)
  const shot = rig(t, 2, { target: hit })
  shot.fire()
  assert.equal(shot.events.filter((e) => e.id === 'hit').length, 1)
  const bottle = rig(t, 0, { target: { item: {}, material: 'glass' } })
  bottle.fire()
  assert.deepEqual(
    bottle.events.map((e) => e.id),
    ['pistol', 'glass'],
  )
  for (const material of ['wood', 'ceramic', 'fabric', 'masonry', 'ricochet']) {
    const blast = rig(t, 2, { target: { material, normal: new T.Vector3(0, 0, 1) } })
    blast.fire()
    assert.deepEqual(
      blast.events.map((e) => e.id),
      ['shotgun', material],
    )
  }
})
