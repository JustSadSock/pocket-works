import * as T from './three.mjs'

// Save solid parts of the model at construction time. Test a bullet in their
// rest space so a raised elbow, a wing or a moving shin occupies its own volume.
// Cords, straps and tiny ornamentation never count as a projectile shield.
const point = new T.Vector3()
const ray = new T.Ray()
const centre = new T.Vector3()

export function hitPart(joint, path, positions, first) {
  if (!path.some((p) => Math.max(p[3], p[4] || 0) >= 0.034)) return
  const box = new T.Box3()
  for (let i = first * 3; i < positions.length; i += 3) box.expandByPoint(point.fromArray(positions, i))
  box.expandByScalar(0.013)
  ;(joint.parts ??= []).push(box)
}

export function bindings(joints) {
  return joints.flatMap(({ name, parts }, i) =>
    parts
      ? [
          {
            i,
            name,
            parts,
            bounds: parts.reduce((sum, b) => sum.union(b), new T.Box3()),
            forward: new T.Matrix4(),
            inverse: new T.Matrix4(),
          },
        ]
      : [],
  )
}

export function castBody(e, origin, dir, max) {
  centre.set(e.x, (e.y + e.h) * 0.5, e.z)
  ray.set(origin, dir)
  const reach = 1.48
  if (ray.distanceSqToPoint(centre) > reach * reach || origin.distanceToSquared(centre) > (max + reach) ** 2)
    return
  const { bones, boneInverses } = e.skin.skeleton
  if (e.poseDirty) {
    e.skin.updateMatrixWorld(true)
    for (const part of e.regions) {
      part.forward.multiplyMatrices(bones[part.i].matrixWorld, boneInverses[part.i])
      part.inverse.copy(part.forward).invert()
    }
    e.poseDirty = false
  }
  let best = max,
    joint,
    rest
  for (const part of e.regions) {
    ray.set(origin, dir).applyMatrix4(part.inverse)
    if (!ray.intersectsBox(part.bounds)) continue
    for (const box of part.parts) {
      if (!ray.intersectBox(box, point)) continue
      const d = box.containsPoint(ray.origin) ? 0.001 : point.applyMatrix4(part.forward).distanceTo(origin)
      if (d >= best) continue
      best = d
      joint = part.name
      rest = part.inverse
    }
  }
  if (!joint) return
  const local = new T.Vector3().copy(origin).addScaledVector(dir, best).applyMatrix4(rest)
  const head =
    joint === 'head' || joint === 'twin' || joint === 'pupil' || joint === 'dial' || joint === 'aperture'
  const zone = head
    ? 'head'
    : /^(shin|foot|thigh|pin|knee)/.test(joint)
      ? 'leg'
      : /^(wing|tail)/.test(joint)
        ? 'wing'
        : /^(arm|elbow|palm|reach|fist)/.test(joint)
          ? 'arm'
          : 'core'
  return { distance: best, head: head && e.type !== 8, zone, joint, local }
}

// Stagger is an impulse on the joint that took the hit. All rotations are
// rebuilt by pose() each frame. A wounded knee also changes the next step.
export function recoilPose(e) {
  if (!e.wound || e.dead || e.frozen) return
  const { zone, side } = e.wound
  const b = e.map
  const pull = e.flinch
  if (zone === 'leg' && b['shin' + side]) {
    const ankle = e.limp * (0.4 + 0.6 * Math.cos(e.cycle) ** 2)
    b['thigh' + side].rotation.x -= 0.33 * ankle
    b['shin' + side].rotation.x += 0.51 * ankle
    b.spine.rotation.z += side * 0.103 * ankle
  } else if (zone === 'arm' && b['arm' + side]) {
    b['arm' + side].rotation.z += side * 0.64 * pull
    b['elbow' + side].rotation.x -= 0.52 * pull
    b['palm' + side].rotation.y += 0.57 * pull
  } else if (zone === 'wing' && b['wing' + side]) {
    b['wing' + side].rotation.y -= side * (pull * 0.71 + 0.25 * e.limp)
  } else if (zone === 'head' && b.head) {
    b.head.rotation.y += side * 0.54 * pull
  } else b.spine.rotation.y += 0.19 * pull * side
}
