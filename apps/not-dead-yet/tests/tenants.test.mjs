import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../three.mjs'
import { createNightmares, types } from '../nightmare.mjs'
import { castBody } from '../body-hit.mjs'
import { takes } from '../pulse.mjs'
import { cues } from '../foley.mjs'

function room() {
  const p = { x: 0, z: 2, seed: 51 }
  const foes = createNightmares({
    p,
    scene: new T.Scene(),
    has: () => false,
    move(e, x, z) {
      e.x += x
      e.z += z
    },
    seen: () => false,
    path: (x, z) => ({ x, z }),
    hurt() {},
    killed() {},
    sound() {},
    clear: () => true,
  })
  return { p, foes }
}

test('a sample bag cycles every take and avoids repeating across bag boundaries', () => {
  const next = takes(() => 0.254)
  for (const [key, list] of Object.entries(cues)) {
    const n = list.length / 2
    let prev
    for (let pass = 0; pass < 5; pass++) {
      const hits = new Set()
      for (let i = 0; i < n; i++) {
        const [offset, len] = next(key)
        assert.ok(offset >= 0 && len > 0.035)
        if (n > 1) assert.notEqual(prev, offset, key)
        prev = offset
        hits.add(offset)
      }
      assert.equal(hits.size, n)
    }
  }
})
test('all thirty rigs present a moving target and obey the range of the wall ray', () => {
  const dir = new T.Vector3(0, 0, -1)
  for (let t = 0; t < types.length; t++) {
    const { foes } = room()
    try {
      for (let variant = 0; variant < 3; variant++) {
        const e = foes.spawn(t, 0, 0, false, variant)
        const from = new T.Vector3(0, (e.y + e.h) * 0.5, 3)
        let hit
        for (let y = from.y; y < e.h && !hit; y += 0.045) {
          from.y = y
          hit = castBody(e, from, dir, 6)
        }
        assert.ok(hit?.distance > 1.25 && Number.isFinite(hit.local.y), t + ' ' + variant)
        assert.equal(castBody(e, from, dir, hit.distance - 0.05), undefined)
        assert.ok(!e.poseDirty)
        foes.tick(1 / 60)
        assert.ok(e.poseDirty)
        foes.hit(e, 1, dir, { anatomy: hit })
        assert.equal(e.wound?.zone, t === 8 ? undefined : hit.zone)
      }
    } finally {
      foes.dispose()
    }
  }
})

test('a chair stays dormant then commits to a sound a player can evade', () => {
  const { foes, p } = room()
  try {
    const e = foes.spawn(4, 0, 0)
    foes.noise(p, 0.6)
    for (let i = 0; i < 90; i++) foes.tick(1 / 60)
    assert.equal(e.awake, false)
    foes.noise(p, 4)
    p.x = 2
    p.z = 0
    for (let i = 0; i < 47; i++) foes.tick(1 / 60)
    assert.equal(e.phase, 'rush')
    assert.ok(e.z > 0.32 && Math.abs(e.x) < 0.01)
  } finally {
    foes.dispose()
  }
})

test('shooting a real shin slows pursuit, clipping a wing cancels the dive', () => {
  for (const t of [0, 6]) {
    const { foes } = room()
    try {
      const e = foes.spawn(t, 0, 0)
      const which = t ? 'wing' : 'leg'
      let part
      const dir = new T.Vector3(0, 0, -1)
      for (let x = -0.68; x < 0.69 && !part; x += 0.035)
        for (let y = t ? 1.03 : 0.12; y < (t ? 1.75 : 0.6); y += 0.05) {
          const hit = castBody(e, new T.Vector3(x, y, 2), dir, 3)
          if (hit?.zone === which) {
            part = hit
            break
          }
        }
      assert.ok(part, which)
      if (t) e.phase = 'rush'
      foes.hit(e, 5, dir, { anatomy: part })
      assert.ok(e.limp > 0.9)
      if (t) assert.equal(e.phase, 'recover')
      for (let i = 0; i < 72; i++) foes.tick(1 / 60)
      assert.equal(e.limp, 0)
    } finally {
      foes.dispose()
    }
  }
})
