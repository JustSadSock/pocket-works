import test from 'node:test'
import assert from 'node:assert/strict'
import { floorPlan, shell, push, solid, cast, dirs } from '../floor.mjs'
import { partition } from '../joinery.mjs'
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

test('apartment partitions leave the centre, exits and swinging door leaves clear', () => {
  let splits = 0
  for (let n = 0; n < 4096; n++) {
    const r = floorPlan(2789 * n).room((n % 23) - 11, Math.floor(n / 23) - 14, n % 4)
    const p = partition(r.w, r.d, r.exits, r.type, r.seed)
    if (!p) continue
    splits++
    assert.ok(p.gap >= 1.59 && p.gap / 2 - Math.abs(p.center) > 0.5)
    for (const { box: b } of p.panels) {
      const panel = solid(b.x, b.z, b.w, b.d)
      assert.equal(push(panel, 0, 0, 0.24), null)
      for (const e of r.exits) {
        const [i, j] = dirs[e.side]
        const x = i ? (i * r.w) / 2 : e.offset,
          z = j ? (j * r.d) / 2 : e.offset
        for (let depth = 0; depth <= 1.1; depth += 0.1) {
          for (const offset of [-0.55, 0, 0.55]) {
            const dx = x - depth * i + j * offset,
              dz = z - depth * j + i * offset
            assert.equal(push(panel, dx, dz, 0.07), null)
          }
        }
      }
    }
  }
  assert.ok(splits > 1000)
})
