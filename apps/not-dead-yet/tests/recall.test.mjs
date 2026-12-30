import test from 'node:test'
import assert from 'node:assert/strict'
import { floorPlan, shell, push, solid, cast, dirs } from '../floor.mjs'
import { weapons, mods, capacity, makeArms } from '../arms.mjs'
import { slots, grafts } from '../grafts.mjs'
import { objective } from '../night.mjs'

test('seams, heights and guaranteed onward exits remain paired across negative and positive axes', () => {
  for (let seed = 0; seed < 17; seed++) {
    const plan = floorPlan(seed)
    for (let i = -12; i <= 12; i++)
      for (let j = -12; j <= 12; j++) {
        let r = plan.room(i, j, seed)
        assert.ok(r.exits.some((e) => e.side <= 1 && !e.optional))
        for (let e of r.exits) {
          const other = plan.room(e.ni, e.nj, seed + 1)
          const s = other.exits.find((a) => a.id === e.id)
          assert.equal(s.side, (e.side + 2) % 4)
          assert.equal(s.offset, e.offset)
          const [dx, dz] = dirs[e.side]
          const x = r.x + (dx * r.w) / 2 + Math.abs(dz) * e.offset,
            z = r.z + (dz * r.d) / 2 + Math.abs(dx) * e.offset
          assert.ok(Math.abs(x - other.x + (dx * other.w) / 2 - Math.abs(dz) * s.offset) < 1e-6)
          assert.ok(Math.abs(z - other.z + (dz * other.d) / 2 - Math.abs(dx) * s.offset) < 1e-6)
          assert.ok(shell(r).every((b) => b.y > 1.7 || !push(b, x, z, 0.24)))
        }
      }
  }
})
test('occlusion, parallax and collision use the same oriented bounds', () => {
  let leaf = solid(0, 0, 1.08, 0.09, 2.13, 0, Math.PI / 4)
  assert.ok(cast(leaf, 0, 1.5, 1, 0, 0, -1, 3) < 1)
  assert.equal(cast(leaf, 0, 2.2, 1, 0, 0, -1, 3), Infinity)
  assert.ok(push(leaf, 0.3, 0.3, 0.2))
  assert.equal(push(leaf, 0.3, -0.3, 0.2), null)
})
test('combat alone cannot skip memory objectives', () => {
  assert.ok(objective({ kills: 200, rooms: 1, shifts: 0, bosses: 0 }))
  assert.ok(objective({ kills: 200, rooms: 9, shifts: 2, bosses: 1 }))
  assert.equal(objective({ kills: 11, rooms: 9, shifts: 3, bosses: 1 }), '')
})
test('all slots have alternatives and all guns have serializable magazines', () => {
  assert.equal(new Set([...mods, ...grafts].map((o) => o.id)).size, 45)
  for (let i = 0; i < slots.length; i++) assert.equal(grafts.filter((g) => g.slot === i).length, 2)
  assert.equal(new Set(mods.map((m) => m.slot)).size, 7)
  let a = JSON.parse(JSON.stringify(makeArms()))
  a.mods.push('drum')
  weapons.forEach((w, i) => assert.equal(capacity(a, i), 2 * w.rounds))
})
