import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../three.mjs'
import { presence } from '../presence.mjs'
import { createViewmodel } from '../arms-model.mjs'
import { makeArms } from '../arms.mjs'
const point = () => ({ x: 0, y: 1.14, z: -1.5 })
function setup() {
  const p = { x: 0, z: 0, yaw: 0, pitch: 0, shove: 0, aim: 0, arms: makeArms() }
  const has = () => false,
    options = { calm: false },
    gait = { land: 0, pace: 1.63, walk: 1, breath: 0 }
  const motion = presence(p, has, gait, options)
  return { p, has, options, gait, motion }
}

test('arm inertia follows changes of direction without feeding lag into the aim ray', () => {
  const { p, options, motion } = setup()
  p.yaw = 0.13
  p.pitch = 0.1
  motion.tick(1 / 60, 0, 0, false, 3, false)
  assert.ok(motion.x > 0 && motion.y < 0)
  assert.equal(p.yaw, 0.13)
  assert.equal(p.pitch, 0.1)
  for (let i = 0; i < 120; i++) motion.tick(1 / 60, 0, 0, false, 3, false)
  assert.ok(Math.abs(motion.x) + Math.abs(motion.y) < 0.0001)
  for (const aim of [0, 1]) {
    p.aim = aim
    options.calm = !aim
    p.yaw += 2
    motion.bump(1)
    motion.tick(1 / 30, 2, 3, true, 0.26, false)
    assert.ok([motion.roll, motion.x, motion.y, motion.z].every((x) => x === 0))
  }
})

test('bracing requires a sprint, actual approach and clearance before another catch', () => {
  const { motion } = setup()
  assert.equal(motion.brace(true, false, 0.54, point), false)
  for (let i = 0; i < 20; i++) motion.tick(0.016, 0, 3.8, true, 0.75, false)
  assert.equal(motion.brace(true, true, 0.5, point), false)
  assert.ok(motion.brace(true, false, 0.5, point))
  motion.tick(0.14, 0, 3, true, 0.26, false)
  assert.equal(motion.gesture.kind, 'brace')
  assert.ok(motion.reach > 0.99)
  motion.interrupt()
  assert.equal(motion.brace(true, false, 0.54, point), false)
  motion.brace(true, false, 2, point)
  assert.ok(motion.brace(true, false, 0.54, point))
})

test('objects follow the world anchor and release immediately for the next shot or reload', () => {
  const { p, motion } = setup()
  for (let kind of ['drawer', 'cabinet', 'switch', 'phone', 'door', 'tap', 'lamp', 'radio', 'tv', 'glass']) {
    let pos = point()
    motion.begin(kind, () => pos)
    motion.tick(0.115, 0, 0, false, 1, false)
    assert.ok(motion.reach > 0.9, kind)
    pos.x += 0.23
    assert.equal(motion.gesture.point().x, 0.23)
    motion.tick(0.01, 0, 0, false, 1, true)
    assert.equal(motion.gesture, null)
    assert.equal(motion.reach, 0)
  }
  motion.begin('door', point)
  p.arms.loading = 1
  motion.tick(0.01, 0, 0, false, 1, false)
  assert.equal(motion.gesture, null)
  assert.equal(motion.begin('door', point), false)
})

test('projected bores converge at the crosshair during a turn, a run and a wall approach', () => {
  const ctx = setup(),
    { p, motion } = ctx
  const light = { x: 0, y: 2.2, z: 0, window: new T.Vector4(), shade: new T.Vector3() }
  const camera = (ctx.camera = new T.PerspectiveCamera(64, 1.78, 0.03, 40))
  ctx.room = () => ({ x: 0, z: 0, b: { light }, items: [] })
  const view = createViewmodel(ctx)
  let checks = 0
  try {
    for (let gun of [0, 1, 2, 3, 5]) {
      p.arms.index = gun
      for (let aspect of [1366 / 768, 844 / 390, 1240 / 860]) {
        camera.aspect = aspect
        for (let aim of [0, 1]) {
          p.aim = aim
          camera.fov = 64 - 14 * aim
          camera.updateProjectionMatrix()
          for (let d of [0.37, 2.94, 13]) {
            p.yaw += 0.052
            motion.tick(0.016, 1, 2, true, d, false)
            view.pose(0, 1, 1, 0, 0, 0, 0, 0, 0, false, d)
            view.render({
              clearDepth() {},
              render(scene, lens) {
                const root = scene.children[0]
                const tip = root.children.find((m) => m.type === 'Object3D')
                const v = tip.getWorldPosition(new T.Vector3())
                const axis = new T.Vector3(0, 0, -1).applyQuaternion(root.quaternion)
                const depth = Math.max(
                  2.15,
                  (d * Math.tan((camera.fov * Math.PI) / 360)) / Math.tan((lens.fov * Math.PI) / 360),
                )
                const centre = v.addScaledVector(axis, (-depth - v.z) / axis.z).project(lens)
                assert.ok(Math.hypot(centre.x, centre.y) < 1e-5, gun + ' ' + aspect + ' ' + d)
                checks++
              },
            })
          }
        }
      }
    }
  } finally {
    view.dispose()
  }
  assert.equal(checks, 90)
})
