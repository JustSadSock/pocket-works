import test from 'node:test'
import assert from 'node:assert/strict'
import { starter, random } from './stone.js'
import { dice } from './geometry.js'
import { LIMIT, prepare, pool, tray, throwDice, describe, readFace, receipt, notation } from './toss.js'

function facing(i, label, style = 0) {
  const model = describe(i, { ...starter, style })
  const face = model.faces.find((f) => f.label === label)
  const sign = i === 0 && style !== 2 ? -1 : 1
  return { model, matrix: [face.u.map((n) => n * sign), face.v, face.dir.map((n) => n * sign)] }
}

test('face readings follow world orientation for every marking, excluding caps', () => {
  for (const style of [0, 1, 2, 3]) {
    for (const i of dice.keys()) {
      const model = describe(i, { ...starter, style })
      for (const face of model.faces.filter((f) => !f.cap)) {
        const r = readFace(facing(i, face.label, style))
        assert.equal(r.label, face.label)
        assert.equal(r.bottom, i === 0 && style !== 2)
      }
    }
  }
})
test('D10 and D100 interpret zero according to the selected mode', () => {
  const ones = facing(3, '0'),
    tens = facing(4, '00')
  assert.equal(receipt([ones]).total, 10)
  assert.equal(receipt([ones, tens]).total, 10)
  assert.equal(receipt([ones, tens], true).total, 100)
  assert.equal(receipt([ones, facing(4, '30')], true).total, 30)
  assert.equal(receipt([facing(3, '7'), tens], true).total, 7)
  assert.equal(notation([0, 2, 0, 0, 0, 0, 1], false), '2D6 + D20')
})
test('handfuls of custom hulls interact with each other, the felt and the rails', async () => {
  await prepare()
  const hits = new Set()
  const rnd = random(2027)
  for (const style of [0, 1, 2, 3]) {
    const set = dice.map((_, i) => ({ ...starter, style, height: i % 2 ? 155 : 65, trim: i % 2 ? 100 : 0 }))
    for (const n of [1, 7, LIMIT]) {
      const counts = dice.map((_, i) => Math.floor(n / 7) + Number(i < n % 7))
      const models = pool(set, counts)
      if (n === LIMIT) assert.equal(models[0], models[1])
      const area = tray(n, style % 2 ? 1.85 : 0.65)
      const sim = throwDice(models, area, [21, 13], rnd)
      for (let tick = 0; tick < 730 && !sim.done; tick++)
        sim.step((hit) => {
          assert.ok(hit.speed > 0 && Math.abs(hit.pan) <= 1)
          hits.add(hit.type)
        })
      assert.equal(sim.done, true)
      assert.ok(sim.time > 0.3 && sim.time < 6.02)
      for (const { x, y, z } of sim.bodies) {
        assert.ok(Math.abs(x) < area.width / 2 && Math.abs(y) < area.height / 2)
        assert.ok(z > 0 && z < 3.5)
      }
      const result = receipt(sim.bodies)
      assert.equal(result.rolls.length, n)
      assert.ok(result.total >= 1 && result.total <= n * 90)
      sim.release()
    }
  }
  assert.deepEqual(hits, new Set(['bed', 'rail', 'die']))
  assert.throws(() => throwDice([], tray(1, 1)))
  assert.throws(() => throwDice(Array(LIMIT + 1), tray(LIMIT + 1, 1)))
})
