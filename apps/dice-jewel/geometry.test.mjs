import test from 'node:test'
import assert from 'node:assert/strict'
import { build, count, dice, dot, sub, insert } from './geometry.js'
import { starter, randomize, valid } from './stone.js'
function key(p) {
  return p.map((x) => Math.round(x * 1e6)).join(',')
}
for (const [index, name] of dice.entries())
  test(name + ' is closed and keeps all labels for every cut', () => {
    for (let style = 0; style < 4; style++)
      for (const height of [65, 100, 155])
        for (const trim of [0, 1, 42, 100]) {
          const faces = build(index, { style, height, trim })
          const edges = new Map()
          const labels = faces.filter((f) => !f.cap).map((f) => f.label)
          const expected = Array.from({ length: count(index) }, (_, j) =>
            index === 4 ? j + '0' : String(index === 3 ? j : j + 1),
          )
          assert.deepEqual(labels.sort(), expected.sort())
          for (const face of faces) {
            assert.ok(Number.isFinite(face.r) && face.r > 0)
            assert.ok(Math.abs(dot(face.u, face.v)) < 1e-6)
            for (const [j, p] of face.vertices.entries()) {
              assert.ok(Math.abs(dot(face.dir, sub(p, face.center))) < 1e-6)
              const edge = [key(p), key(face.vertices[(j + 1) % face.vertices.length])].sort().join('/')
              edges.set(edge, (edges.get(edge) || 0) + 1)
            }
            if (!face.cap)
              for (const shape of [1, 2]) {
                const mount = insert(face, shape)
                assert.ok(mount.xy.every((p) => Math.hypot(...p) <= face.r + 1e-8))
              }
          }
          assert.ok(
            [...edges.values()].every((v) => v === 2),
            name + ' ' + [style, height, trim],
          )
        }
  })
test('random sets always change the silhouette and stone', () => {
  let prev = starter
  for (let i = 0; i < 512; i++) {
    const d = randomize(prev)
    assert.ok(valid(d))
    assert.notEqual(d.style, prev.style)
    assert.notEqual(d.stone, prev.stone)
    prev = d
  }
  for (const bad of [
    null,
    {},
    { ...starter, seed: -1 },
    { ...starter, stone: 8 },
    { ...starter, style: NaN },
  ]) {
    assert.equal(valid(bad), false)
  }
})
