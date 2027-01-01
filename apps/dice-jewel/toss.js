import R from './vendor/rapier.mjs'
import { mesh } from './render.js'
import { apply, compose, turn, pose, dice } from './geometry.js'

export const LIMIT = 20
export const STEP = 1 / 120
let init
export function prepare() {
  return (init ??= R.init().catch((error) => {
    init = null
    throw error
  }))
}

export function rotation({ x, y, z, w }) {
  return [
    [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
    [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
    [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
  ]
}
function orientation(random) {
  const a = random(),
    b = random() * Math.PI * 2,
    c = random() * Math.PI * 2
  return {
    x: Math.sqrt(1 - a) * Math.sin(b),
    y: Math.sqrt(1 - a) * Math.cos(b),
    z: Math.sqrt(a) * Math.sin(c),
    w: Math.sqrt(a) * Math.cos(c),
  }
}
const norm = (v) => Math.hypot(v.x, v.y, v.z)
const size = [0.89, 0.93, 0.97, 0.96, 0.96, 1, 1.075]
export function describe(i, d) {
  const faces = mesh(i, d)
  const unique = new Map()
  for (const f of faces)
    for (const p of f.vertices) unique.set(p.map((x) => Math.round(x * 1e6)).join(','), p)
  const radius = size[i]
  return { i, d, radius, faces, points: [...unique.values()].map((p) => p.map((n) => n * radius)) }
}

// The index list is ordered so the receipt and the bodies have identical ids.
export function pool(set, counts) {
  return counts.flatMap((amount, i) => {
    if (!amount) return []
    const model = describe(i, set[i])
    return Array.from({ length: amount }, () => model)
  })
}

export function tray(n, aspect) {
  const ratio = Math.max(0.52, Math.min(2.25, aspect))
  const side = Math.max(8.1, Math.sqrt(n) * 3.45)
  return { width: side * Math.max(1, ratio), height: side * Math.max(1, 1 / ratio) }
}

export function lineup(models, area) {
  const count = models.length
  const cols = Math.min(count, Math.ceil(Math.sqrt((count * area.width) / area.height)))
  const rows = Math.ceil(count / cols)
  const spread = Math.min((area.width - 1) / cols, (area.height - 1) / rows, 3.05)
  return models.map((model, j) => {
    const x = ((j % cols) - (Math.min(cols, count - Math.floor(j / cols) * cols) - 1) / 2) * spread
    const y = ((rows - 1) * 0.5 - Math.floor(j / cols)) * spread
    const matrix = compose(
      turn(model.i === 0 ? 0.54 : 0.17, 0.14 * Math.sin(j * 3.5), Math.sin(j * 42) * 0.32),
      pose(model.i, model.d.style),
    )
    const z = -Math.min(...model.points.map((p) => apply(matrix, p)[2]))
    return { model, matrix, x, y, z }
  })
}

// Non-numbered trims never win. A tetrahedron is read by its resting face.
export function readFace({ model, matrix }) {
  const { i, d, faces } = model
  const bottom = i === 0 && d.style !== 2
  let best,
    score = -Infinity
  for (const f of faces) {
    if (f.cap) continue
    const elevation = apply(matrix, f.dir)[2] * (bottom ? -1 : 1)
    if (elevation > score) {
      best = f
      score = elevation
    }
  }
  return { i, label: best.label, value: i === 3 && best.label === '0' ? 10 : Number(best.label), bottom }
}
export function receipt(bodies, percentile = false) {
  const rolls = bodies.map(readFace)
  const pair =
    percentile && rolls.length === 2 && rolls.some((r) => r.i === 3) && rolls.some((r) => r.i === 4)
  const total = pair
    ? rolls.reduce((s, r) => s + Number(r.label), 0) || 100
    : rolls.reduce((s, r) => s + r.value, 0)
  return { rolls, total, pair }
}

function launches(count, area, aim, rnd) {
  const { width: w, height: h } = area
  // Multiple release heights keep the handful compact without overlapping.
  const slots = []
  const nx = Math.floor((w - 0.16) / 2.3),
    ny = Math.floor((h - 0.16) / 2.3)
  const [dx, dy] = aim
  const len = Math.hypot(dx, dy)
  const ux = dx / len,
    uy = dy / len
  for (let layer = 0; layer < 2; layer++)
    for (let ix = 0; ix < nx; ix++)
      for (let iy = 0; iy < ny; iy++) {
        const x = (ix - (nx - 1) / 2) * 2.3,
          y = (iy - (ny - 1) / 2) * 2.3
        const angle = x * ux + y * uy,
          across = x * uy - y * ux
        slots.push({
          x,
          y,
          z: 2.65 + layer * 2.4 + rnd() * 0.19,
          rank: angle + 0.32 * Math.abs(across) + layer * 1.55 + rnd() * 0.58,
        })
      }
  return slots
    .sort((a, b) => a.rank - b.rank)
    .slice(0, count)
    .map(({ x, y, z }) => {
      const speed = (0.73 + rnd() * 0.49) * len,
        drift = (rnd() - 0.5) * 15
      return {
        x,
        y,
        z,
        velocity: {
          x: ux * speed - uy * drift - x * 1.12,
          y: uy * speed + ux * drift - y * 1.12,
          z: 2.3 + rnd() * 6,
        },
      }
    })
}

export function throwDice(models, area, aim = null, rnd = Math.random) {
  if (!models.length || models.length > LIMIT) throw Error('Некорректное количество костей')
  const world = new R.World({ x: 0, y: 0, z: -84 })
  const queue = new R.EventQueue(true)
  world.timestep = STEP
  world.numSolverIterations = 6
  const { width: w, height: h } = area
  const info = new Map(),
    lastHit = new Map(),
    hulls = new Map()
  const bodies = []
  let elapsed = 0,
    still = 0,
    ended = false,
    released = false
  const release = () => {
    if (released) return
    released = true
    queue.free()
    world.free()
  }
  function fixed(x, y, z, a, b, c, kind) {
    const collider = world.createCollider(
      R.ColliderDesc.cuboid(a, b, c)
        .setTranslation(x, y, z)
        .setFriction(kind === 'bed' ? 0.6 : 0.32)
        .setRestitution(kind === 'bed' ? 0 : 0.5),
    )
    info.set(collider.handle, { kind, id: info.size })
  }
  try {
    fixed(0, 0, -1, w / 2 + 1, h / 2 + 1, 1, 'bed')
    for (const sign of [-1, 1]) {
      fixed(sign * (w / 2 + 0.5), 0, 7, 0.5, h / 2 + 1, 8, 'rail')
      fixed(0, sign * (h / 2 + 0.5), 7, w / 2 + 1, 0.5, 8, 'rail')
    }
    const direction = aim && Math.hypot(...aim) > 1 ? aim : [(rnd() - 0.5) * 24, 13 + rnd() * 9]
    const starts = launches(models.length, area, direction, rnd)
    models.forEach((model, index) => {
      const { x, y, z, velocity: v } = starts[index]
      const spin = () => (rnd() - 0.5) * 50
      const body = world.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(x, y, z)
          .setRotation(orientation(rnd))
          .setLinvel(v.x, v.y, v.z)
          .setAngvel({ x: spin(), y: spin(), z: spin() })
          .setCcdEnabled(true)
          .setAngularDamping(0.62)
          .setLinearDamping(0.31),
      )
      if (!hulls.has(model)) {
        const points = new Float32Array(model.points.flat())
        const hull = R.ColliderDesc.convexHull(points)
        if (!hull) throw Error('Не удалось построить оболочку кости')
        hulls.set(
          model,
          hull
            .setContactSkin(0.004)
            .setFriction(0.48)
            .setRestitution(0.72)
            .setMass(model.radius ** 3)
            .setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS)
            .setContactForceEventThreshold(140),
        )
      }
      const collider = world.createCollider(hulls.get(model), body)
      const item = {
        model,
        x,
        y,
        z,
        matrix: rotation(body.rotation()),
        body,
        collider,
        id: info.size,
        kind: 'die',
      }
      info.set(collider.handle, item)
      bodies.push(item)
    })
  } catch (error) {
    release()
    throw error
  }

  function step(impact) {
    if (ended || released) return ended
    world.step(queue)
    elapsed += STEP
    queue.drainContactForceEvents((e) => {
      if (!impact) return
      const a = info.get(e.collider1()),
        b = info.get(e.collider2())
      if (!a || !b) return
      const item = a.model ? a : b
      const other = item === a ? b : a
      const speed = (e.totalForceMagnitude() * STEP) / item.body.mass()
      const pair = Math.min(a.id, b.id) * 32 + Math.max(a.id, b.id)
      if (speed < (elapsed > 2 ? 3.4 : 1.36) || elapsed - (lastHit.get(pair) ?? -1) < 0.042) return
      lastHit.set(pair, elapsed)
      impact({ type: other.kind, speed, pan: (item.x * 2) / w, size: item.model.radius, at: elapsed })
    })
    let quiet = true
    for (const item of bodies) {
      const b = item.body,
        p = b.translation()
      const v = norm(b.linvel()),
        spin = norm(b.angvel())
      if (!Number.isFinite(v + spin + p.x + p.y + p.z)) throw Error('Не удалось рассчитать бросок')
      item.x = p.x
      item.y = p.y
      item.z = p.z
      item.matrix = rotation(b.rotation())
      // Detect drift over several frames as well as speed. Bodies wedged in
      // a group can have small solver oscillations while resting in place.
      const anchor = item.anchor
      const q = b.rotation()
      const moved =
        !anchor ||
        Math.hypot(anchor.x - p.x, anchor.y - p.y, anchor.z - p.z) > 0.009 ||
        Math.abs(q.x * anchor.q.x + q.y * anchor.q.y + q.z * anchor.q.z + q.w * anchor.q.w) < 0.99992
      if (moved || v > 1.4 || spin > 2.5) {
        quiet = false
        item.anchor = { x: p.x, y: p.y, z: p.z, q }
      }
      // Rolling resistance, primarily at low speeds near the cloth.
      if (!b.isSleeping()) {
        const low = (p.z < 1.16 && v < 3) || elapsed > 3.2
        const drag = elapsed > 3.2 ? 2 : low ? 1 : 0
        if (item.drag === drag) continue
        item.drag = drag
        item.collider.setRestitution(low ? 0.02 : 0.72)
        b.setAngularDamping(low ? (elapsed > 3.2 ? 12 : 2.7) : 0.62)
        b.setLinearDamping(elapsed > 3.2 ? 6 : low ? 1.35 : 0.31)
      }
    }
    still = quiet ? still + STEP : 0
    if (still > 0.15 || elapsed >= 6) {
      ended = true
      for (const item of bodies) {
        delete item.body
        delete item.collider
        delete item.anchor
        delete item.drag
      }
      release()
    }
    return ended
  }
  return {
    bodies,
    step,
    release,
    get time() {
      return elapsed
    },
    get done() {
      return ended
    },
  }
}
export function notation(counts, paired) {
  return paired
    ? 'D100'
    : counts
        .map((n, i) => (n ? (n > 1 ? n : '') + dice[i] : ''))
        .filter(Boolean)
        .join(' + ')
}
