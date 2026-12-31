// Rooms are composed on four wall-local coordinate frames, all measured in metres.
// Static parts share one indexed mesh. Only objects that move get separate batches.
import { partition, screenWall, recess, casing } from './joinery.mjs'
import { upholstery, curtains } from './fabric.mjs'
import { keepsakes } from './keepsakes.mjs'
import * as T from './three.mjs'
import { interiorAtlas } from './interior-atlas.mjs'

import { roomFinish, contactPrints } from './lamplight.mjs'
let luminous
const tones = new Map()
const PI = Math.PI,
  TAU = PI * 2
const wood = 0xa16a4c,
  oak = 0x784733,
  dark = 0x301e1a,
  ink = 0x181514,
  gold = 0xe4b364,
  steel = 0xa7aca9,
  ivory = 0xe4dcc4,
  white = 0xffffff,
  crimson = 0xa42a21,
  green = 0x597468
const palette = [0x5b2825, 0x8c3627, 0xa38451, 0x335149, 0x333537, 0xb39f7c, 0x3a2623]
const batch = () => ({ xyz: [], uv: [], rgb: [], gloss: [], indices: [] })
const unit = [0, 0, 1, 1]

export function buildRoom({ w, d, exits, type, seed, layout = 1 }) {
  if (!luminous) luminous = new T.MeshBasicMaterial({ vertexColors: true, map: interiorAtlas() })
  const finishSet = roomFinish(luminous.map)
  const finish = finishSet.mat
  const group = new T.Group(),
    boxes = [],
    items = [],
    animations = []
  const roomSeed = seed
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const pick = (a) => a[Math.floor(rand() * a.length)]
  const start = seed === 1717 && type === 'living'
  const wet = type === 'wc' || type === 'bath',
    cooking = type === 'kitchen'
  const tileHeight = wet ? 1.912 : cooking ? 1.442 : 0
  const outside = type === 'balcony',
    passage = type === 'hall' || type === 'entry'
  const warm = start || (!wet && !outside && rand() < 0.79)
  const light = {
    window: finishSet.window,
    shade: finishSet.shade,
    x: (rand() - 0.5) * 0.28,
    y: 2.24,
    z: (rand() - 0.5) * 0.26,
    color: warm ? 0xffbc72 : 0x9fd7e1,
    intensity: warm ? 9 : 6.2,
  }
  const wallpaper = start ? 0xe3d799 : pick([0xbfbd95, 0x92a992, 0xb89577, 0xe7d397, 0xc5b49f])
  const tile = pick([0x93b4b3, 0x79b8a2, 0x9ba5aa, 0xe2d6a3])
  const walls = [],
    staticParts = batch(),
    glow = batch(),
    fixture = batch()
  let powered = true
  let b = staticParts,
    ox = 0,
    oz = 0,
    C = 1,
    S = 0
  const orient = (x = 0, z = 0, angle = 0) => {
    ox = x
    oz = z
    C = Math.cos(angle)
    S = Math.sin(angle)
  }
  const X = (x, z) => ox + C * x + S * z,
    Z = (x, z) => oz - S * x + C * z
  const contacts = contactPrints(X, Z)
  const shadow = contacts.print
  function mesh(parts, mat = finish) {
    if (!parts.xyz.length) return
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(parts.xyz, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(parts.uv, 2))
    geo.setAttribute('color', new T.Float32BufferAttribute(parts.rgb, 3))
    geo.setAttribute('gloss', new T.Float32BufferAttribute(parts.gloss, 1))
    geo.setIndex(parts.indices)
    geo.computeVertexNormals()
    // Callbacks survive for the room's lifetime. Do not retain a copy of the mesh on the JS heap.
    parts.xyz = parts.uv = parts.rgb = parts.gloss = parts.indices = null
    const m = new T.Mesh(geo, mat)
    group.add(m)
    return m
  }
  function quad(p, q, r, s, color, t = 0, uv = unit, shade = 1) {
    let k = tones.get(color)
    if (!k) {
      k = new T.Color(color)
      tones.set(color, k)
    }
    const i = b.xyz.length / 3
    const gloss =
      color === 0x495557 || color === 0x536d6a
        ? 0.94
        : t === 12
          ? 0.69
          : t === 5
            ? 0.48
            : t === 3
              ? 0.34
              : t === 1
                ? 0.16
                : t === 6
                  ? 0.11
                  : color === gold || color === steel
                    ? 0.54
                    : 0
    b.gloss.push(gloss, gloss, gloss, gloss)
    b.indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
    const u = ((t % 4) + 0.006) * 0.25,
      v = 1 - ((t >> 2) + 0.994) * 0.25
    const x0 = u + uv[0] * 0.247,
      y0 = v + uv[1] * 0.247,
      x1 = u + uv[2] * 0.247,
      y1 = v + uv[3] * 0.247
    b.uv.push(x0, y0, x1, y0, x1, y1, x0, y1)
    for (const pt of [p, q, r, s]) {
      const a = shade * (pt[3] ?? 1)
      b.xyz.push(X(pt[0], pt[2]), pt[1], Z(pt[0], pt[2]))
      b.rgb.push(k.r * a, k.g * a, k.b * a)
    }
  }
  function face(x, y, z, W, H, col, t = 0, shade = 1) {
    const l = x - W / 2,
      h = y - H / 2,
      R = x + W / 2,
      T = y + H / 2
    quad([l, h, z], [R, h, z], [R, T, z], [l, T, z], col, t, unit, shade)
  }
  function top(x, y, z, W, D, col, t = 0, shade = 1) {
    const l = x - W / 2,
      h = z - D / 2,
      R = x + W / 2,
      T = z + D / 2
    quad([l, y, T], [R, y, T], [R, y, h], [l, y, h], col, t, unit, shade)
  }
  function block(x, y, z, W, H, D, col, t = 0) {
    const l = x - W / 2,
      h = y - H / 2,
      R = x + W / 2,
      T = y + H / 2,
      f = z + D / 2,
      a = z - D / 2
    face(x, y, f, W, H, col, t)
    face(x, y, a, -W, H, col, t, 0.82)
    top(x, T, z, W, D, col, t)
    top(x, h, z, -W, D, col, t, 0.55)
    quad([R, h, f], [R, h, a], [R, T, a], [R, T, f], col, t, unit, 0.88)
    quad([l, h, a], [l, h, f], [l, T, f], [l, T, a], col, t, unit, 0.88)
  }
  // Profile of a solid of revolution. Paired radii can be fluted or flattened.
  function lathe(x, y, z, profile, col, N = 10, aspect = 1, t = 0, flute = 1) {
    for (let j = 0; j < N; j++) {
      const a = (j * TAU) / N,
        n = ((j + 1) * TAU) / N
      const f = j % 2 === 0 ? 1 : flute,
        g = j % 2 === 0 ? flute : 1
      const p = (i) => [
        x + Math.sin(a) * profile[i + 1] * f,
        y + profile[i],
        z + Math.cos(a) * profile[i + 1] * f * aspect,
      ]
      const q = (i) => [
        x + Math.sin(n) * profile[i + 1] * g,
        y + profile[i],
        z + Math.cos(n) * profile[i + 1] * g * aspect,
      ]
      for (let i = 0; i + 3 < profile.length; i += 2) quad(p(i), q(i), q(i + 2), p(i + 2), col, t)
    }
  }
  function tube(x, y, z, h, r, col, N = 10) {
    lathe(x, y - h / 2, z, [0, 0, 0, r, h, r, h, 0], col, N)
  }
  function moving(draw, mat) {
    const prev = b
    b = batch()
    draw()
    const part = mesh(b, mat)
    b = prev
    return part
  }
  function pivot(m, px, pz, a) {
    m.rotation.y = a
    m.position.set(px * (1 - Math.cos(a)) - pz * Math.sin(a), 0, pz * (1 - Math.cos(a)) + px * Math.sin(a))
  }
  // Keep selection centres stable, but let the free hand track the moving handle.
  function live(kind, x, y, z, draw, motion, lit = false, initial = false, grip = [x, y, z]) {
    const m = moving(draw, lit ? luminous : finish)
    const anchor =
      typeof grip === 'function' ? null : new T.Vector3(X(grip[0], grip[2]), grip[1], Z(grip[0], grip[2]))
    let goal = +initial,
      value = goal,
      speed = 0,
      lead = 0
    const [spring, damping] =
      kind === 'drawer'
        ? [236, 21]
        : kind === 'cabinet'
          ? [167, 18]
          : kind === 'phone'
            ? [164, 19]
            : [590, 36]
    motion(m, value)
    animations.push((dt) => {
      if (value === goal && !speed) return
      if (lead > 0) {
        const wait = Math.min(dt, lead)
        lead -= wait
        dt -= wait
      }
      for (let left = dt; left > 0; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120)
        speed += (spring * (goal - value) - damping * speed) * h
        value += speed * h
        if (value < 0 || value > 1) {
          value = Math.max(0, Math.min(1, value))
          speed *= -0.31
        }
        if (Math.abs(value - goal) < 0.001 && Math.abs(speed) < 0.06) {
          speed = 0
          value = goal
          break
        }
      }
      motion(m, value)
    })
    items.push({
      x: X(x, z),
      y,
      z: Z(x, z),
      kind,
      contact() {
        if (typeof grip === 'function') return grip()
        m.updateMatrix()
        return anchor.clone().applyMatrix4(m.matrix)
      },
      set(on, restore = false) {
        // State changes immediately. The wrist reaches the handle a moment later.
        // Reversals take effect in flight, without replaying the approach.
        if (value === goal && !speed)
          lead = kind === 'phone' ? 0.116 : kind === 'drawer' || kind === 'cabinet' ? 0.102 : 0.085
        goal = +!!on
        if (kind === 'switch') powered = !!on
        if (restore || lit || kind === 'glass') {
          speed = lead = 0
          value = goal
          motion(m, value, restore)
        }
      },
    })
    return m
  }
  const show = (m, v) => (m.visible = !!v)
  const hide = (m, v) => (m.visible = !v)

  function bookRow(x, y, z, n) {
    for (let i = 0; i < n; i++) {
      const H = 0.17 + rand() * 0.089,
        W = 0.023 + rand() * 0.027,
        f = z + rand() * 0.033
      block(x + W / 2, y + H / 2, f, W - 0.002, H, 0.16, pick(palette))
      if (i % 3 !== 1) {
        face(x + W / 2, y + H * 0.74, f + 0.081, W * 0.9, 0.006, gold)
        face(x + W / 2, y + H * 0.21, f + 0.081, W * 0.9, 0.008, gold)
      }
      x += W
    }
  }
  function jar(x, y, z) {
    lathe(
      x,
      y,
      z,
      [0, 0.058, 0.012, 0.07, 0.133, 0.07, 0.155, 0.049, 0.176, 0.049],
      pick([0x719779, 0x6f762f, 0xabab7b, 0x996337]),
      9,
    )
    tube(x, y + 0.178, z, 0.024, 0.056, pick([ivory, crimson, gold]))
    face(x, y + 0.079, z + 0.071, 0.076, 0.05, ivory)
  }
  function glass(x, y, z) {
    live(
      'glass',
      x,
      y + 0.109,
      z,
      () => {
        lathe(
          x,
          y,
          z,
          [
            0, 0.042, 0.012, 0.035, 0.019, 0.009, 0.088, 0.009, 0.102, 0.044, 0.19, 0.058, 0.19, 0.054, 0.13,
            0.045,
          ],
          0xadc3c7,
          12,
          1,
          0,
          0.84,
        )
        tube(x, y + 0.19, z, 0.006, 0.059, white, 12)
      },
      hide,
    )
  }
  function drawer(x, y, z, W, H) {
    const dx = S * 0.27,
      dz = C * 0.27
    live(
      'drawer',
      x,
      y,
      z + 0.046,
      () => {
        block(x, y, z, W, H, 0.03, wood, 1)
        face(x, y, z + 0.016, W - 0.035, H - 0.03, oak, 1)
        for (const sign of [-1, 1]) {
          block(x + sign * W * 0.123, y, z + 0.036, 0.022, 0.028, 0.041, gold)
          block(x + sign * W * 0.123, y, z + 0.026, 0.033, 0.047, 0.009, dark)
        }
        block(x, y, z + 0.057, W * 0.274, 0.018, 0.019, gold)
        block(x, y - 0.003, z + 0.067, W * 0.193, 0.007, 0.003, oak)
        block(x, y - H * 0.39, z - 0.173, W - 0.05, 0.02, 0.32, dark)
        for (const s of [-1, 1]) block(x + s * (W / 2 - 0.03), y, z - 0.173, 0.015, H * 0.85, 0.32, wood, 1)
        top(x + 0.056, y - 0.026, z - 0.105, W * 0.55, 0.158, ivory, 13)
      },
      (m, v) => {
        m.position.set(dx * v, -0.006 * v - 0.005 * Math.sin(PI * v), dz * v)
      },
      false,
      false,
      [x, y, z + 0.061],
    )
  }
  function cabinet(x, y, z, W, H, col = wood) {
    const px = X(x - W / 2, z),
      pz = Z(x - W / 2, z)
    live(
      'cabinet',
      x + W * 0.23,
      y,
      z + 0.042,
      () => {
        block(x, y, z, W, H, 0.033, col, 1)
        face(x, y, z + 0.018, W - 0.036, H - 0.048, col, 1, 0.76)
        block(x + W * 0.33, y, z + 0.055, 0.018, 0.148, 0.019, gold)
        for (const sign of [-1, 1]) {
          block(x + W * 0.33, y + sign * 0.06, z + 0.034, 0.027, 0.019, 0.041, gold)
          tube(x - W * 0.5, y + sign * H * 0.314, z + 0.014, 0.077, 0.013, gold)
        }
      },
      (m, v) => {
        pivot(m, px, pz, -v * 1.66)
      },
      false,
      false,
      [x + W * 0.33, y, z + 0.056],
    )
  }
  function consoleTable(W) {
    for (const s of [-1, 1]) {
      block(s * (W / 2 - 0.032), 0.297, 0.281, 0.055, 0.49, 0.443, oak, 1)
      for (const t of [0.117, 0.431]) tube(s * (W / 2 - 0.051), 0.061, t, 0.122, 0.024, dark, 7)
    }
    block(0, 0.337, 0.101, W - 0.06, 0.422, 0.102, dark, 1)
    for (const y of [0.132, 0.343, 0.548]) block(0, y, 0.281, W, 0.036, 0.45, oak, 1)
    drawer(0, 0.442, 0.514, W - 0.105, 0.163)
    bookRow(-W / 2 + 0.08, 0.152, 0.33, Math.floor(W * 7))
  }
  function tv() {
    consoleTable(1.05)
    for (const s of [-1, 1]) block(s * 0.31, 0.588, 0.304, 0.07, 0.055, 0.31, dark)
    block(0, 0.893, 0.293, 0.89, 0.558, 0.444, wood, 1)
    block(0, 0.89, 0.516, 0.863, 0.526, 0.025, ink)
    block(-0.073, 0.89, 0.538, 0.678, 0.502, 0.045, steel)
    block(-0.073, 0.89, 0.565, 0.663, 0.487, 0.026, ink)
    function phosphor(col, t, z) {
      function point(i, j) {
        const u = i / 6 - 1,
          v = j / 5 - 1
        return [
          -0.073 + 0.308 * u * (1 - 0.065 * v * v),
          0.89 + 0.215 * v * (1 - 0.09 * u * u),
          z - 0.027 * (u * u + v * v),
        ]
      }
      for (let i = 0; i < 12; i++)
        for (let j = 0; j < 10; j++) {
          quad(point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1), col, t, [
            i / 12,
            j / 10,
            (i + 1) / 12,
            (j + 1) / 10,
          ])
        }
    }
    phosphor(0x495557, 0, 0.633)
    for (let i = 0; i < 2; i++) {
      const z = 0.627 - i * 0.003
      quad(
        [-0.291, 0.997, z],
        [-0.199, 0.997, z + 0.004],
        [-0.176, 1.02, z + 0.001],
        [-0.27, 1.02, z],
        0x9da7a0,
      )
    }
    // A Bakelite latching button, inset while the cathode ray tube is live.
    const button = moving(() => {
      block(0.34, 0.968, 0.564, 0.062, 0.031, 0.048, crimson)
      face(0.34, 0.971, 0.589, 0.029, 0.004, ivory)
    })
    const pressX = S,
      pressZ = C
    let press = 1
    const screen = live(
      'tv',
      -0.074,
      0.893,
      0.633,
      () => phosphor(0xacc7ce, 11, 0.641),
      (m, on, restore) => {
        show(m, on)
        if (restore) {
          button.position.set(-pressX * 0.012 * on, 0, -pressZ * 0.012 * on)
        } else if (restore !== undefined) press = 0
      },
      true,
      false,
      [0.34, 0.968, 0.579],
    )
    animations.push((dt) => {
      if (press >= 1) return
      press = Math.min(1, press + dt * 4.2)
      const depth = 0.022 * Math.sin(press * PI) ** 4 + 0.012 * (screen.visible ? press : 1 - press)
      button.position.set(-pressX * depth, 0, -pressZ * depth)
    })
    // Four phases of rolling interference from the same texture.
    let t = 0,
      phase = 0
    const tex = screen.geometry.attributes.uv,
      uv = tex.array.slice()
    animations.push((dt) => {
      if (!screen.visible) return
      t += dt
      if (t < 0.071) return
      t = 0
      phase = (phase + 1) % 7
      for (let i = 1; i < tex.array.length; i += 2) {
        const row = Math.floor(i / 96)
        tex.array[i] = 0.253 + ((uv[i] - 0.253) * 0.81 + 0.012 * ((row + phase) % 4))
      }
      tex.needsUpdate = true
    })
    face(0.34, 0.795, 0.537, 0.121, 0.261, white, 14)
    for (let i = 0; i < 14; i++) face(0.34, 0.675 + i * 0.017, 0.539, 0.119, 0.006, oak)
    for (let j = 1; j < 3; j++) block(0.34, 0.968 + j * 0.047, 0.561, 0.06, 0.025, 0.036, ivory)
    for (const s of [-1, 1])
      quad(
        [s * 0.034 - 0.006, 1.175, 0.24],
        [s * 0.034 + 0.006, 1.175, 0.24],
        [s * 0.249 + 0.004, 1.487, 0.24],
        [s * 0.249 - 0.004, 1.487, 0.24],
        steel,
      )
    top(0.155, 1.175, 0.262, 0.32, 0.267, ivory, 13)
  }
  function radio(x, y, z) {
    block(x, y + 0.122, z, 0.409, 0.248, 0.177, wood, 1)
    face(x, y + 0.123, z + 0.091, 0.384, 0.229, ivory, 14)
    block(x, y + 0.178, z + 0.095, 0.365, 0.05, 0.011, ink)
    for (let i = 0; i < 30; i++)
      face(x - 0.146 + i * 0.01, y + 0.18, z + 0.102, 0.002, i % 5 ? 0.01 : 0.027, ivory)
    block(x - 0.13, y + 0.06, z + 0.103, 0.034, 0.035, 0.026, ivory)
    const knob = moving(() => {
      block(x + 0.13, y + 0.06, z + 0.11, 0.049, 0.049, 0.027, ivory)
      face(x + 0.13, y + 0.076, z + 0.124, 0.005, 0.016, ink)
    })
    const axis = new T.Vector3(S, 0, C)
    knob.position.set(X(x + 0.13, z + 0.11), y + 0.06, Z(x + 0.13, z + 0.11))
    knob.geometry.translate(-knob.position.x, -knob.position.y, -knob.position.z)
    let dial = 0,
      target = 0
    animations.push((dt) => {
      if (dial === target) return
      dial += Math.sign(target - dial) * Math.min(Math.abs(target - dial), dt * 6)
      knob.quaternion.setFromAxisAngle(axis, -1.45 * dial)
    })
    live(
      'radio',
      x,
      y + 0.16,
      z + 0.115,
      () => face(x, y + 0.175, z + 0.104, 0.268, 0.013, 0xff9008),
      (m, on, restore) => {
        show(m, on)
        target = on
        if (restore) {
          dial = on
          knob.quaternion.setFromAxisAngle(axis, -1.45 * dial)
        }
      },
      true,
      false,
      [x + 0.13, y + 0.06, z + 0.124],
    )
  }

  function shelf(W, food = false) {
    const L = W / 2 - 0.031
    block(0, 1.075, 0.1, W, 2.12, 0.111, dark, 1)
    for (const s of [-1, 1]) block(s * L, 1.075, 0.256, 0.053, 2.12, 0.42, oak, 1)
    for (let i = 0; i <= 6; i++) block(0, 0.1 + i * 0.34, 0.275, W, 0.041, 0.45, wood, 1)
    for (let j = 0; j < 6; j++) {
      const y = 0.121 + j * 0.34
      if (food && j !== 3) {
        for (let i = 0; i < Math.min(6, Math.floor((W - 0.15) / 0.16)); i++)
          jar(-L + 0.125 + i * 0.161, y, 0.35)
      } else if (j === 3) {
        radio(0.002, y, 0.333)
      } else if (j === 4) {
        for (let i = 0; i < Math.min(6, Math.floor((W - 0.08) / 0.117)); i++) {
          lathe(
            -L + 0.112 + i * 0.116,
            y,
            0.34,
            [0, 0.053, 0.04, 0.049, 0.15, 0.042, 0.18, 0.055, 0.19, 0.055],
            i % 2 ? ivory : 0xa1b5b5,
            10,
            1,
            0,
            0.72,
          )
        }
      } else bookRow(-L + 0.034, y, 0.335, Math.floor((W - 0.15) / 0.05))
    }
    cabinet(-W / 4 + 0.02, 0.44, 0.51, W / 2 - 0.032, 0.678)
    block(W / 4 - 0.01, 0.44, 0.51, W / 2 - 0.02, 0.68, 0.033, oak, 1)
    block(W / 4 - 0.01, 0.44, 0.535, 0.024, 0.12, 0.031, gold)
    for (let j = 0; j < 3; j++) top(0.08, 2.168 + j * 0.004, 0.32, 0.34, 0.27, ivory, 13)
    glass(W / 2 - 0.16, 2.17, 0.417)
  }
  const details = { quad, block, tube, lathe, face, top, seed: roomSeed, type, start }
  function windowBay(W) {
    const H = 1.43,
      F = W * 0.5
    block(0, 1.53, 0.078, W, H, 0.103, dark)
    b = glow
    face(0, 1.53, 0.133, W - 0.1, H - 0.096, 0xbbeaff, 10)
    b = staticParts
    for (const x of [-F + 0.03, W * 0.074, W * 0.127, F - 0.03]) block(x, 1.53, 0.156, 0.058, H, 0.086, ivory)
    for (const y of [0.824, 1.849, 2.229]) block(0, y, 0.146, W, 0.052, 0.092, ivory)
    block(0, 0.779, 0.177, W + 0.064, 0.066, 0.26, ivory)
    curtains(details, W, [0.31 + rand() * 0.17, 0.31 + rand() * 0.17])
    for (let j = 0; j < 10; j++)
      lathe(
        (j - 4.5) * 0.089,
        0.142,
        0.209,
        [0, 0.032, 0.029, 0.042, 0.087, 0.027, 0.394, 0.027, 0.451, 0.042, 0.493, 0.031, 0.492, 0],
        0xada997,
        8,
        1.61,
      )
    for (const y of [0.177, 0.591]) block(0, y, 0.212, 1.11, 0.045, 0.045, steel)
    tube(-0.515, 0.37, 0.217, 0.48, 0.018, ivory)
    const p = W * 0.125
    lathe(-p, 0.818, 0.22, [0, 0.081, 0.14, 0.11, 0.15, 0.123, 0.16, 0.122, 0.156, 0], 0xaf5c35)
    for (let i = 0; i < 12; i++) {
      const a = (TAU * i) / 12,
        t = 0.13 + rand() * 0.2
      // Fold each blade along a midrib and let the heavy tips droop.
      const c = Math.cos(a),
        s = Math.sin(a),
        reach = 0.113 + 0.012 * (i % 5)
      const v = (f, side) => {
        const length = reach * f,
          w = side * (0.001 + 0.032 * Math.sin(PI * f))
        return [
          -p + c * length - s * w,
          0.971 + (t + 0.093) * Math.sin(f * (1.87 + 0.24 * (i % 4))) - Math.abs(w) * 0.32,
          0.227 + s * length + c * w,
          (0.49 + 0.51 * f) * (side === 1 ? 0.64 : 1),
        ]
      }
      const color = i % 2 ? 0x456239 : 0x869642
      for (let j = 0; j < 5; j++)
        for (const side of [-1, 1]) {
          const l = j / 5,
            r = (j + 1) / 5
          const A = v(l, 0),
            B = v(l, side),
            C = v(r, side),
            D = v(r, 0)
          quad(A, B, C, D, color)
          quad(D, C, B, A, color)
        }
    }
    shadow(-p, 0.814, 0.219, 0.183, 0.14, 0.046, 0.79)
    lathe(-p, 0.817, 0.22, [0, 0.086, 0.023, 0.091, 0.025, 0.094], 0x713629, 15)
  }
  function textile(W, H, h) {
    block(0, h, 0.069, W, H, 0.033, dark)
    face(0, h, 0.088, W - 0.013, H - 0.01, white, 4)
    for (let i = 0; i < 45; i++)
      face(((i - 22) * W) / 45, h - H / 2 - 0.014, 0.082, 0.018, 0.035 + rand() * 0.026, ivory)
  }
  function couch(W, bed = false) {
    if (!bed) textile(W * 0.982, 1.284, 1.583)
    const color = pick([0x855037, 0x9a6544, 0x8d4536, 0x718075])
    upholstery(details, W, bed, color)
  }
  let lightShade
  function lamp() {
    const pullX = X(0.144, 0.416),
      pullZ = Z(0.144, 0.416)
    const pull = moving(() => {
      tube(0.144, 1.106, 0.416, 0.23, 0.003, gold, 6)
      lathe(0.144, 0.954, 0.416, [0, 0.005, 0.008, 0.016, 0.032, 0.013, 0.046, 0.006], gold, 8)
    })
    let tug = 1
    animations.push((dt) => {
      if (tug >= 1) return
      tug = Math.min(1, tug + dt * 3.4)
      pull.position.y = -0.058 * Math.sin(tug * PI) ** 2
    })
    lathe(0, 0, 0.305, [0, 0.172, 0.034, 0.174, 0.077, 0.058, 0.125, 0.021, 1.326, 0.015], 0x84632f, 14)
    live(
      'lamp',
      0,
      1.33,
      0.49,
      () => {
        lathe(0, 1.206, 0.305, [0, 0.263, 0.023, 0.264, 0.359, 0.147, 0.368, 0.143], 0xffc667, 36, 1, 0, 0.87)
      },
      (m, v, restore) => {
        m.material = v ? luminous : finish
        lightShade?.(v)
        if (lightShade && !restore) tug = 0
      },
      true,
      true,
      () => ({ x: pullX, y: 0.968 + pull.position.y, z: pullZ }),
    )
    for (let j = 0; j < 24; j++) {
      const a = (j * PI) / 12
      face(Math.sin(a) * 0.247, 1.17, 0.305 + Math.cos(a) * 0.247, 0.012, 0.079, gold)
    }
    tube(0, 1.217, 0.305, 0.014, 0.267, oak, 24)
    tube(0, 1.583, 0.305, 0.024, 0.146, gold, 24)
  }
  function table(W, stove = false) {
    for (const sign of [-1, 1]) {
      for (const z of [0.153, 0.566]) tube(sign * (W / 2 - 0.064), 0.415, z, 0.813, 0.023, dark, 7)
      if (stove) block(sign * W * 0.475, 0.46, 0.361, 0.043, 0.731, 0.572, ivory)
    }
    block(0, 0.832, 0.354, W, 0.06, 0.623, ivory, stove ? 0 : 15)
    if (stove) {
      block(0, 0.445, 0.368, W - 0.04, 0.725, 0.525, ivory)
      face(0, 0.435, 0.638, W - 0.142, 0.393, ink)
      block(0, 0.671, 0.671, W * 0.8, 0.039, 0.064, steel)
      for (let j = -1.5; j <= 1.5; j++) block(j * 0.154, 0.756, 0.647, 0.056, 0.052, 0.043, ink)
      for (const x of [-0.185, 0.185]) for (const z of [0.237, 0.512]) tube(x, 0.869, z, 0.026, 0.104, ink)
      lathe(
        0.185,
        0.892,
        0.512,
        [0, 0.092, 0.027, 0.116, 0.146, 0.12, 0.163, 0.136, 0.17, 0.011, 0.203, 0.019],
        0xa4281e,
        12,
      )
      block(0.185, 1.006, 0.514, 0.331, 0.03, 0.039, ink)
      tube(0.185, 1.069, 0.512, 0.021, 0.133, steel)
    } else {
      if (cooking) {
        // A second seat tucked just inside the collision footprint of the table.
        const x = roomSeed & 32 ? 0.106 : -0.109
        for (const sign of [-1, 1]) {
          for (const z of [0.342, 0.615]) block(x + sign * 0.142, 0.208, z, 0.037, 0.416, 0.037, wood, 1)
          block(x + sign * 0.142, 0.181, 0.478, 0.032, 0.033, 0.286, oak, 1)
        }
        block(x, 0.435, 0.479, 0.38, 0.046, 0.372, oak, 1)
        block(x, 0.458, 0.479, 0.377, 0.028, 0.37, green, 15)
      }
      top(0, 0.864, 0.36, 0.424, 0.321, white, 13)
      jar(-W * 0.309, 0.862, 0.232)
      glass(W * 0.221, 0.862, 0.492)
      radio(W * 0.133, 0.862, 0.183)
    }
  }
  function fridge() {
    block(0, 0.897, 0.347, 0.69, 1.712, 0.542, 0xe0e2c8)
    block(0, 0.718, 0.626, 0.67, 1.293, 0.038, 0xa2b39d)
    for (const y of [0.23, 0.55, 0.82, 1.15]) {
      block(0, y, 0.633, 0.591, 0.024, 0.137, ivory)
      jar(-0.15, y + 0.014, 0.643)
    }
    cabinet(0, 0.71, 0.735, 0.685, 1.288, white)
    block(0, 1.562, 0.686, 0.679, 0.354, 0.138, ivory)
    face(0.157, 1.606, 0.763, 0.166, 0.062, steel)
    block(-0.19, 1.449, 0.783, 0.204, 0.042, 0.046, steel)
    jar(0.18, 1.754, 0.349)
  }
  function basin(W, bath = false) {
    const H = bath ? 0.579 : 0.843
    if (bath) block(0, 0.271, 0.421, W, 0.531, 0.729, ivory)
    else {
      lathe(
        0,
        0,
        0.29,
        [0, 0.148, 0.042, 0.133, 0.109, 0.087, 0.62, 0.112, 0.681, 0.229, 0.729, 0.267, 0.81, 0.325],
        ivory,
        16,
        0.81,
      )
      block(0, 1.51, 0.086, 0.629, 0.791, 0.059, steel)
      face(0, 1.51, 0.118, 0.577, 0.721, 0x536d6a, 7)
      for (const sign of [-1, 1]) block(sign * 0.298, 1.51, 0.124, 0.022, 0.757, 0.016, ivory)
      for (const k of [0, 0.031, 0.139]) {
        const x = 0.117 + k
        quad(
          [x - 0.394, 1.181, 0.121],
          [x - 0.38, 1.181, 0.121],
          [x, 1.847, 0.121],
          [x - 0.014, 1.847, 0.121],
          0x899e96,
        )
      }
      block(0, 1.1, 0.158, 0.684, 0.039, 0.228, ivory)
      glass(-0.19, 1.121, 0.159)
    }
    const D = bath ? 0.742 : 0.51
    // The water sits below a rolled lip. A dark meniscus catches the falling stream.
    const waterY = H - (bath ? 0.037 : 0.045)
    block(0, H - 0.074, D / 2 + 0.046, W, 0.036, D, ivory)
    for (const sign of [-1, 1]) {
      block(sign * (W / 2 - 0.031), H - 0.033, D / 2 + 0.046, 0.062, 0.066, D, ivory)
      block(0, H - 0.033, D / 2 + 0.046 + sign * (D / 2 - 0.029), W - 0.124, 0.066, 0.058, ivory)
    }
    top(0, waterY, D / 2 + 0.046, W - 0.123, D - 0.115, 0x485655)
    top(0, waterY + 0.002, D / 2 + 0.046, W - 0.151, D - 0.138, 0x779794)
    tube(0.081, waterY + 0.004, 0.31, 0.004, 0.038, steel, 12)
    tube(0.081, waterY + 0.007, 0.31, 0.004, 0.028, 0x313a39, 10)
    const valve = (x, color) => {
      tube(x, H + 0.094, 0.122, 0.017, 0.023, steel, 10)
      block(x, H + 0.105, 0.122, 0.099, 0.016, 0.023, steel)
      block(x, H + 0.105, 0.122, 0.022, 0.017, 0.087, steel)
      tube(x, H + 0.117, 0.122, 0.008, 0.016, color)
    }
    for (const sign of [-1, 1]) {
      tube(0.107 * sign, H + 0.022, 0.122, 0.049, 0.028, steel)
      tube(0.107 * sign, H + 0.064, 0.122, 0.046, 0.014, steel)
    }
    valve(-0.107, 0x285373)
    lathe(0, H, 0.094, [0, 0.038, 0.024, 0.033, 0.04, 0.019, 0.135, 0.017], steel)
    block(0, H + 0.138, 0.178, 0.032, 0.029, 0.238, steel)
    tube(0, H + 0.122, 0.278, 0.036, 0.022, steel, 12)
    tube(0, H + 0.102, 0.278, 0.008, 0.021, dark, 12)
    const px = X(0.107, 0.122),
      pz = Z(0.107, 0.122)
    const centreX = X(0, 0.278),
      centreZ = Z(0, 0.278)
    let flow = 0,
      phase = 0
    const stream = moving(() => {
      const h = H + 0.099 - waterY
      lathe(0, waterY, 0.278, [0, 0.012, h * 0.63, 0.008, h, 0.012], 0x89b3bc, 9)
      tube(0.004, waterY + h * 0.5, 0.284, h, 0.002, 0xdefafa, 5)
    }, luminous)
    const ripple = moving(() => {
      lathe(0, 0, 0.278, [0, 0.068, 0.002, 0.064, 0, 0.059], 0xc8ded6, 15)
      for (let i = 0; i < 8; i++)
        tube(0.025 * Math.sin(2.4 * i), 0.007, 0.278 + 0.025 * Math.cos(2.4 * i), 0.015, 0.006, 0xb9dfde, 5)
    }, luminous)
    function running(v) {
      flow = Math.max(0, Math.min(1, (v - 0.22) * 1.7))
      stream.visible = ripple.visible = flow > 0
      const h = 0.34 + 0.66 * flow
      stream.scale.set(h, 1, h)
      stream.position.set(centreX * (1 - h), 0, centreZ * (1 - h))
      ripple.position.set(0, waterY + 0.006, 0)
      ripple.scale.set(1, 1, 1)
    }
    animations.push((dt) => {
      if (!flow) return
      phase = (phase + dt * 2.84) % 1
      const s = 0.32 + phase * 0.93
      ripple.scale.set(s, 0.55 + 0.51 * Math.sin(phase * TAU), s)
      ripple.position.set(centreX * (1 - s), waterY + 0.006 - phase ** 3 * 0.007, centreZ * (1 - s))
    })
    live(
      'tap',
      0,
      H + 0.14,
      0.29,
      () => valve(0.107, crimson),
      (m, v) => {
        pivot(m, px, pz, -2.13 * v)
        running(v)
      },
      false,
      false,
      [0.129, H + 0.111, 0.122],
    )
  }
  function toilet() {
    block(0, 0.635, 0.193, 0.422, 0.38, 0.246, ivory)
    block(0, 0.837, 0.193, 0.442, 0.043, 0.27, ivory)
    tube(0.111, 0.875, 0.19, 0.042, 0.029, steel)
    lathe(
      0,
      0,
      0.489,
      [0, 0.16, 0.052, 0.143, 0.094, 0.092, 0.186, 0.119, 0.349, 0.208, 0.391, 0.212, 0.417, 0.19],
      ivory,
      16,
      1.26,
    )
    lathe(
      0,
      0.404,
      0.489,
      [0, 0.204, 0.039, 0.219, 0.049, 0.151, 0.031, 0.149, -0.038, 0.114, -0.038, 0],
      dark,
      16,
      1.22,
    )
    tube(-0.279, 1.34, 0.083, 2.671, 0.021, steel)
  }
  function parcel(W) {
    for (let i = 0; i < 3; i++) {
      const D = 0.584 - i * 0.046,
        x = ((i % 2) - 0.5) * 0.121
      block(x, 0.2 + 0.399 * i, 0.351, W - 0.131, 0.397, D, 0xbb8760, 1)
      block(x, 0.2 + 0.399 * i, 0.351, W * 0.127, 0.401, D + 0.005, 0xcaa881)
      face(x - 0.125, 0.218 + 0.399 * i, 0.355 + D * 0.5, 0.15, 0.097, ivory, 13)
    }
    jar(0.048, 1.198, 0.36)
  }
  function coat() {
    block(0, 1.862, 0.094, 0.917, 0.156, 0.082, oak, 1)
    for (let i = -1; i <= 1; i++) {
      const x = i * 0.285
      block(x, 1.874, 0.176, 0.036, 0.026, 0.107, steel)
      if (i < 1) {
        const c = i ? 0x413c32 : 0x5e4733
        lathe(
          x,
          0.419,
          0.196,
          [0, 0.186, 0.782, 0.123, 1.207, 0.179, 1.326, 0.165, 1.399, 0.07, 1.453, 0.057],
          c,
          16,
          0.635,
          15,
          0.87,
        )
        for (const sign of [-1, 1]) tube(x + sign * 0.131, 1.358, 0.209, 0.768, 0.055, c)
      }
    }
    block(0, 0.112, 0.241, 0.937, 0.049, 0.382, oak, 1)
    for (let j = -2; j < 3; j++)
      lathe(
        j * 0.134,
        0.136,
        0.263,
        [0, 0.063, 0.071, 0.065, 0.104, 0.051, 0.196, 0.05],
        j === 1 ? oak : dark,
        8,
        1.75,
      )
  }
  function stool() {
    for (const s of [-1, 1])
      for (const t of [-1, 1]) {
        block(0.145 * s, 0.218, 0.254 + 0.145 * t, 0.037, 0.434, 0.037, wood, 1)
        block(0, 0.19 + (s + 1) * 0.034, 0.254 + 0.145 * t, 0.311, 0.026, 0.021, oak, 1)
      }
    block(0, 0.446, 0.254, 0.369, 0.042, 0.369, wood, 1)
    top(0, 0.469, 0.254, 0.263, 0.289, white, 13)
  }
  function linens() {
    const W = 0.419
    block(0, 1.723, 0.116, W + 0.082, 0.024, 0.037, steel)
    for (let i = 0; i < 16; i++) {
      function p(j, y) {
        return [
          ((j - 8) * W) / 16,
          y + 0.009 * Math.sin(j),
          0.117 + 0.023 * Math.cos(j * 1.84),
          0.62 + 0.36 * Math.cos(j * 1.835),
        ]
      }
      quad(p(i, 1.02), p(i + 1, 1.02), p(i + 1, 1.746), p(i, 1.746), 0xaccac1, 15, [
        i / 16,
        0,
        (i + 1) / 16,
        1,
      ])
    }
    tube(-0.23, 1.32, 0.104, 2.64, 0.017, ivory)
  }
  function phone() {
    consoleTable(0.754)
    lathe(0, 0.566, 0.348, [0, 0.148, 0.037, 0.152, 0.097, 0.137, 0.126, 0.096], 0x472720, 16, 0.83)
    tube(0, 0.694, 0.348, 0.011, 0.092, ivory, 16)
    for (let n = 0; n < 10; n++)
      tube(
        Math.cos((n * TAU) / 10) * 0.068,
        0.702,
        0.348 + Math.sin((n * TAU) / 10) * 0.068,
        0.012,
        0.011,
        ink,
        6,
      )
    // The Bakelite handset finishes resting on the table next to the dial.
    // A coiled lead follows its left bell, dipping until it touches the veneer.
    const cx = X(0, 0.213),
      cz = Z(0, 0.213)
    const leadBaseX = X(-0.121, 0.342),
      leadBaseZ = Z(-0.121, 0.342)
    const perpX = C,
      perpZ = -S,
      frontX = S,
      frontZ = C
    const coils = 82
    const cord = moving(() => {
      for (let j = 0; j < coils; j++) {
        const x = -0.121 - j * 0.002
        face(x, 0.594, 0.342, 0.002, 0.008, ink)
        top(x, 0.598, 0.342, 0.002, 0.008, dark)
      }
    })
    cord.frustumCulled = false
    const strand = cord.geometry.attributes.position
    function wind(x, y, z) {
      let bx = leadBaseX,
        by = 0.621,
        bz = leadBaseZ
      for (let j = 1; j <= coils; j++) {
        const t = j / coils,
          slack = Math.sin(PI * t),
          twist = t * TAU * 14
        const offset = -0.104 * slack + 0.011 * Math.sin(twist)
        const px = leadBaseX + (x - leadBaseX) * t + perpX * offset
        const py = Math.max(0.582, 0.621 + (y - 0.621) * t - 0.104 * slack) + 0.011 * Math.cos(twist)
        const pz = leadBaseZ + (z - leadBaseZ) * t + perpZ * offset
        const k = (j - 1) * 8
        strand.setXYZ(k, bx, by - 0.005, bz)
        strand.setXYZ(k + 1, px, py - 0.005, pz)
        strand.setXYZ(k + 2, px, py + 0.005, pz)
        strand.setXYZ(k + 3, bx, by + 0.005, bz)
        strand.setXYZ(k + 4, bx - perpX * 0.005, by, bz - perpZ * 0.005)
        strand.setXYZ(k + 5, bx + perpX * 0.005, by, bz + perpZ * 0.005)
        strand.setXYZ(k + 6, px + perpX * 0.005, py, pz + perpZ * 0.005)
        strand.setXYZ(k + 7, px - perpX * 0.005, py, pz - perpZ * 0.005)
        bx = px
        by = py
        bz = pz
      }
      strand.needsUpdate = true
    }
    for (const sign of [-1, 1]) {
      block(0.079 * sign, 0.691, 0.217, 0.027, 0.066, 0.042, ink)
      block(0.079 * sign, 0.721, 0.216, 0.038, 0.023, 0.055, 0x412721)
    }
    live(
      'phone',
      0,
      0.705,
      0.348,
      () => {
        block(0, 0.742, 0.213, 0.342, 0.045, 0.042, dark)
        block(0, 0.76, 0.213, 0.239, 0.021, 0.047, 0x51312c)
        for (const sign of [-1, 1]) {
          tube(sign * 0.147, 0.675, 0.213, 0.024, 0.068, 0x3d2927, 14)
          tube(sign * 0.147, 0.69, 0.213, 0.006, 0.061, 0x795142, 14)
        }
        for (const s of [-1, 1])
          lathe(
            0.147 * s,
            0.655,
            0.213,
            [0, 0.065, 0.017, 0.064, 0.057, 0.044, 0.089, 0.038, 0.117, 0.022, 0.124, 0],
            ink,
            10,
          )
      },
      (m, v) => {
        const u = v * v * (3 - 2 * v),
          lift = 0.243 * Math.sin(v * PI)
        const a = -u * 1.49
        pivot(m, cx, cz, a)
        const dx = (-0.252 * perpX + 0.057 * frontX) * u
        const dz = (-0.252 * perpZ + 0.057 * frontZ) * u
        m.position.x += dx
        m.position.y = lift - 0.089 * u
        m.position.z += dz
        const c = Math.cos(a),
          s = Math.sin(a)
        wind(
          cx + dx - 0.196 * (c * perpX + s * perpZ),
          0.695 + m.position.y,
          cz + dz - 0.196 * (c * perpZ - s * perpX),
        )
      },
      false,
      false,
      [0, 0.76, 0.213],
    )
  }
  const marks = []
  for (let s = 0; s < 4; s++) {
    const end = (s % 2 ? d : w) / 2,
      depth = (s % 2 ? w : d) / 2
    const exit = exits.find((e) => e.side === s)
    const off = exit && exit.offset * (s < 2 ? 1 : -1)
    const spans = exit
      ? [
          [-end + 0.18, off - 0.827],
          [off + 0.827, end - 0.18],
        ]
      : [[-end + 0.18, end - 0.18]]
    walls.push({ s, end, depth, exit, off, spans })
    // The canonical door swings into the preceding cell on Z and next on X.
    if (exit && s === 2) marks.push({ x: exit.offset, z: d / 2 - 0.56, w: 1.18, d: 1.13 })
    if (exit && s === 3) marks.push({ x: -w / 2 + 0.56, z: exit.offset, w: 1.13, d: 1.18 })
  }
  function frame({ s, depth }, x = 0) {
    orient(0, 0, (-s * PI) / 2)
    const px = X(x, -depth),
      pz = Z(x, -depth)
    orient(px, pz, (-s * PI) / 2)
  }
  // Fit the portal before furniture and keep the middle clear.
  const split = layout && !start && partition(w, d, exits, type, roomSeed)
  if (split) {
    orient(split.side ? -split.at : 0, split.side ? 0 : split.at, (-split.side * PI) / 2)
    screenWall(details, split)
    for (const p of split.panels) {
      marks.push(p.box)
      boxes.push(p.box)
    }
    boxes.push({
      x: split.side ? -split.at : split.center,
      z: split.side ? split.center : split.at,
      w: split.side ? 0.19 : split.gap,
      d: split.side ? split.gap : 0.19,
      h: 0.58,
      y: 2.1,
      id: 'lintel',
    })
  }
  const furnishing = {
    couch: [1.93, 0.85, 0.86, couch],
    bed: [2.04, 1, 0.848, (W) => couch(W, true)],
    window: [1.663, 0.337, 0.822, windowBay],
    lamp: [0.546, 0.574, 1.592, lamp],
    tv: [1.066, 0.648, 1.178, tv],
    shelf: [1.141, 0.56, 2.17, shelf],
    food: [0.878, 0.56, 2.17, (W) => shelf(W, true)],
    stove: [0.754, 0.677, 0.872, (W) => table(W, true)],
    table: [0.991, 0.683, 0.865, table],
    fridge: [0.703, 0.788, 1.759, fridge],
    tub: [1.681, 0.816, 0.594, (W) => basin(W, true)],
    sink: [0.639, 0.575, 0.866, basin],
    toilet: [0.628, 0.758, 0.442, toilet],
    box: [0.729, 0.664, 1.203, parcel],
    coat: [0.956, 0.444, 0.139, coat],
    nightstand: [
      0.668,
      0.563,
      0.573,
      (W) => {
        consoleTable(W)
        radio(0, 0.565, 0.32)
        glass(0.241, 0.566, 0.366)
      },
    ],
    stool: [0.392, 0.451, 0.473, stool],
    phone: [0.771, 0.557, 0.756, phone],
    towel: [0.507, 0.171, 0, linens],
    clock: [
      0.334,
      0.135,
      0,
      () => {
        block(0, 1.948, 0.091, 0.329, 0.329, 0.081, oak, 1)
        face(0, 1.948, 0.134, 0.308, 0.308, white, 9)
      },
    ],
    date: [
      0.302,
      0.071,
      0,
      () => {
        block(0, 1.598, 0.067, 0.293, 0.383, 0.031, ivory)
        face(0, 1.598, 0.084, 0.287, 0.373, white, 8)
      },
    ],
    portrait: [
      0.445,
      0.109,
      0,
      () => {
        block(0, 1.681, 0.078, 0.44, 0.517, 0.054, oak, 1)
        face(0, 1.681, 0.107, 0.393, 0.468, ivory, 12)
      },
    ],
  }
  function place(id, exactSide, exactX) {
    const [W, D, H, draw] = furnishing[id]
    const start = exactSide ?? Math.floor(rand() * 4)
    for (let i = 0; i < (exactSide == null ? 4 : 1); i++) {
      const wall = walls[(start + i) % 4]
      const { s, depth } = wall
      if (depth - D < 0.627 && H > 0) continue
      for (const span of wall.spans) {
        const [l, r] = span,
          slack = r - l - W
        if (slack < 0) continue
        const step = 0.123
        const n = Math.max(1, Math.ceil(slack / step))
        const offset = Math.floor(rand() * (n + 1))
        for (let j = 0; j <= (exactX == null ? n : 0); j++) {
          const x = exactX ?? l + W / 2 + (slack * ((offset + j) % (n + 1))) / n
          if (x - W / 2 < l - 0.001 || x + W / 2 > r + 0.001) continue
          frame(wall, x)
          const box = { x: X(0, D / 2), z: Z(0, D / 2), w: s % 2 ? D : W, d: s % 2 ? W : D, h: H }
          if (
            marks.some(
              (m) =>
                Math.abs(box.x - m.x) < (box.w + m.w) / 2 + 0.035 &&
                Math.abs(box.z - m.z) < (box.d + m.d) / 2 + 0.035,
            )
          )
            continue
          if (H > 0) boxes.push({ ...box, id })
          marks.push({ ...box, id })
          if (id === 'window') {
            light.sky = box
            light.window.set(box.x, box.z, S, C)
          }
          if (id === 'lamp') light.shade.set(box.x, 1, box.z)
          if (H > 0 && id !== 'window') {
            if (id === 'lamp') shadow(0, 0.012, 0.305, 0.32, 0.32, 0.091, 0.64)
            else shadow(0, 0.012, D * 0.55, W * 0.97, D * 0.9, 0.16, 0.5)
          }
          if (id === 'couch') shadow(0.027, 1.54, 0.044, W, 1.32, 0.084, 0.64, true)
          if (id === 'clock' || id === 'portrait' || id === 'date') {
            const y = id === 'clock' ? 1.948 : id === 'date' ? 1.598 : 1.681
            shadow(0.026, y - 0.048, 0.044, W, W * 1.13, 0.06, 0.6, true)
          }
          draw(W)
          keepsakes(details, id, W)
          const remain = [
            [l, x - W / 2 - 0.045],
            [x + W / 2 + 0.045, r],
          ]
          wall.spans.splice(wall.spans.indexOf(span), 1, ...remain)
          return true
        }
      }
    }
    return false
  }
  if (start) {
    place('tv', 0, -1.591)
    place('couch', 0, 1.84)
    place('lamp', 0, -2.526)
    place('window', 3, 0.144)
    place('shelf', 1, -0.991)
    place('nightstand', 2, -1.13)
    place('portrait', 2, 0.284)
    place('phone', 2, 1.65)
    place('date', 3, -1.229)
    frame(walls[0], -1.564)
    shadow(0.028, 1.9, 0.044, 0.34, 0.343, 0.065, 0.63, true)
    furnishing.clock[3]()
  } else {
    const plan = {
      living: 'couch tv window shelf lamp phone portrait clock',
      kitchen: 'stove fridge table food window stool clock date',
      bed: 'bed nightstand shelf window lamp phone portrait date',
      hall: 'coat nightstand portrait clock phone',
      wc: 'toilet sink towel date',
      bath: 'tub sink toilet towel stool date',
      store: 'food box shelf box date',
      balcony: 'window window box nightstand',
      junk: 'table box shelf box lamp portrait',
      entry: 'coat phone shelf box clock',
    }[type]
    for (const id of plan.split(' ')) place(id)
  }
  // Fit recesses into leftover wall spans without displacing working furniture.
  if (layout && !start && !outside && (passage || wet || type === 'store' || roomSeed % 3 === 0)) {
    const depth = wet ? 0.32 : 0.365
    const extent = Math.max(
      0.806,
      Math.min(1.22, Math.max(...walls.flatMap((v) => v.spans.map(([a, b]) => b - a))) - 0.03),
    )
    furnishing.recess = [extent, depth, 2.654, (W) => recess(details, W, depth)]
    place('recess')
  }
  // Small four-way vestibules have no usable wall length. Use ceiling-mounted services.
  if (!boxes.length) {
    for (const wall of walls) {
      frame(wall)
      block(0, 2.368, 0.108, wall.end * 2 - 0.114, 0.138, 0.119, 0x7b634b, 1)
      for (let n = -1; n <= 1; n++) block(n * 0.878, 2.368, 0.168, 0.062, 0.176, 0.026, steel)
    }
  }
  // Bedroom/living textiles and uncollected print.
  orient()
  if (['living', 'bed', 'entry'].includes(type)) {
    const W = Math.min(w * 0.57, 3.02),
      D = Math.min(d * 0.467, 2.126)
    top(0, 0.006, 0, W, D, white, 4)
    for (const side of [-1, 1])
      for (let j = 0; j < 37; j++)
        top(W * 0.505 * side, 0.005, (D * (j - 18)) / 37, 0.067, 0.031 + rand() * 0.013, ivory)
  }
  for (let i = 0; i < (type === 'junk' ? 7 : wet || passage || cooking ? 0 : start ? 1 : roomSeed % 3); i++) {
    orient((rand() - 0.5) * w * 0.774, (rand() - 0.5) * d * 0.746, rand() * PI)
    top(0, 0.009 + i * 0.001, 0, 0.304, 0.337, ivory, 13)
  }
  // Local occlusion and light bleed are sampled only when a room is rebuilt.
  function occlusion(x, y, z, wall = false) {
    const px = X(x, z),
      pz = Z(x, z)
    const dist = wall
      ? Math.min(y, 2.68 - y, w / 2 - Math.abs(px) < 0.06 ? d / 2 - Math.abs(pz) : w / 2 - Math.abs(px))
      : Math.min(w / 2 - Math.abs(px), d / 2 - Math.abs(pz))
    let value = 0.19 + 0.81 * Math.min(Math.max(0, dist) * 2.67, 1)
    for (const q of marks) {
      if (q.h == null || q.id === 'lamp' || q.id === 'window') continue
      if (!q.h) {
        if (wall) {
          const dy = y - (q.id === 'date' ? 1.58 : q.id === 'portrait' ? 1.66 : 1.92)
          value *= Math.min(1, 0.24 + 7.1 * ((px - q.x) ** 2 + (pz - q.z) ** 2 + dy * dy))
        }
        continue
      }
      const dx = Math.max(0, Math.abs(px - q.x) - q.w / 2),
        dz = Math.max(0, Math.abs(pz - q.z) - q.d / 2)
      const dy = Math.max(0, y - q.h),
        s = dx * dx + dz * dz + dy * dy
      if (s < 0.271) value *= 0.113 + 0.887 * Math.min(1, s * 8)
    }
    return value
  }
  function paving(y, t, color, scale, reverse = false) {
    const N = Math.ceil(w / scale),
      M = Math.ceil(d / scale)
    for (let i = 0; i < N; i++)
      for (let j = 0; j < M; j++) {
        const H = reverse ? 1 : 5,
          nx = w / N,
          nz = d / M
        function p(u, v) {
          const x = -w / 2 + (i + u) * nx,
            z = d / 2 - (j + v) * nz
          return [x, y, z, occlusion(x, y, z)]
        }
        for (let a = 0; a < H; a++)
          for (let h = 0; h < H; h++) {
            const l = a / H,
              r = (a + 1) / H,
              f = h / H,
              k = (h + 1) / H
            const u = reverse ? r : l,
              v = reverse ? l : r
            quad(p(u, f), p(v, f), p(v, k), p(u, k), color, t, [l, f, r, k])
          }
      }
  }
  orient()
  paving(
    0,
    wet || outside ? 5 : passage || cooking ? 6 : 3,
    wet ? tile : outside ? steel : white,
    wet ? 1.58 : 1.94,
  )
  paving(2.68, 7, ivory, 1.61, true)
  let toggle
  for (const wall of walls) {
    const { s, end, off, exit } = wall
    frame(wall)
    function wallPaper(x0, x1, y0, y1, col, t) {
      const n = Math.ceil((x1 - x0) / (t === 2 ? 1.221 : 1.568)),
        m = Math.ceil((y1 - y0) / 1.62)
      const dx = (x1 - x0) / n,
        dy = (y1 - y0) / m
      for (let i = 0; i < n; i++)
        for (let j = 0; j < m; j++) {
          const N = Math.ceil(dx / 0.257),
            M = Math.ceil(dy / 0.275)
          function p(u, v) {
            const x = x0 + (i + u) * dx,
              y = y0 + (j + v) * dy
            return [x, y, 0.04, occlusion(x, y, 0.04, true)]
          }
          for (let a = 0; a < N; a++)
            for (let h = 0; h < M; h++) {
              const l = a / N,
                r = (a + 1) / N,
                f = h / M,
                k = (h + 1) / M
              const crop = t === 2 && y0 > 2 ? dy / (cooking ? 1.238 : 1.34) : 1
              quad(p(l, f), p(r, f), p(r, k), p(l, k), col, t, [l, 1 - (1 - f) * crop, r, 1 - (1 - k) * crop])
            }
        }
    }
    for (const [a, z] of exit
      ? [
          [-end, off - 0.56],
          [off + 0.56, end],
        ]
      : [[-end, end]]) {
      const W = z - a,
        c = (z + a) / 2
      const h = passage ? 1.242 : tileHeight
      if (h) {
        wallPaper(a, z, 0, h, passage ? green : tile, passage ? 7 : 5)
        block(c, h, 0.053, W, 0.036, 0.021, passage ? oak : ivory)
      }
      wallPaper(
        a,
        z,
        h,
        2.68,
        outside || wet || cooking ? ivory : wallpaper,
        wet || outside || passage ? 7 : 2,
      )
      block(c, 0.052, 0.058, W, 0.104, 0.053, wet ? steel : oak, 1)
      block(c, 0.114, 0.052, W, 0.023, 0.032, wet ? ivory : wood, 1)
    }
    if (exit) {
      wallPaper(
        off - 0.56,
        off + 0.56,
        2.13,
        2.68,
        wet || outside || cooking ? ivory : wallpaper,
        wet || outside || passage ? 7 : 2,
      )
      shadow(off, 2.18, 0.044, 1.4, 0.14, 0.1, 0.48, true)
      for (const sign of [-1, 1]) shadow(off + 0.633 * sign, 1.12, 0.044, 0.129, 2.16, 0.098, 0.59, true)
      casing(details, off, wet)
      // Thickness at the opening, frame supplied by the common door system.
      for (const sign of [-1, 1]) block(off + sign * 0.565, 1.065, 0, 0.011, 2.13, 0.079, oak)
      block(off, 2.14, 0, 1.12, 0.02, 0.079, oak)
      if (!toggle) {
        const x = off + 0.749
        shadow(x + 0.011, 1.296, 0.044, 0.136, 0.172, 0.051, 0.6, true)
        for (let y = 1.524; y < 2.53; y += 0.316) block(x, y, 0.062, 0.036, 0.009, 0.016, steel)
        block(x, 1.321, 0.075, 0.116, 0.152, 0.06, ink)
        block(x, 1.321, 0.109, 0.094, 0.129, 0.021, ivory)
        toggle = live(
          'switch',
          x,
          1.321,
          0.136,
          () => block(x, 1.344, 0.131, 0.066, 0.071, 0.027, white),
          (m, v) => {
            m.position.y = (v - 1) * 0.047
          },
          false,
          true,
          [x, 1.344, 0.14],
        )
        block(x, 2.036, 0.051, 0.015, 1.272, 0.019, dark)
      }
    }
    block(0, 2.591, 0.062, 2 * end, 0.107, 0.055, ivory)
    block(0, 2.645, 0.076, 2 * end, 0.057, 0.105, ivory)
    if (passage || wet || outside) tube(-end + 0.114, 1.34, 0.142, 2.679, 0.033, steel)
  }
  lightShade = (on) => {
    light.shade.y = Number(on)
  }
  finishSet.bulb.set(light.x, light.y, light.z, 1)
  orient(light.x, light.z)
  if (wet || outside || (cooking && roomSeed % 2 === 0)) {
    block(0, 2.625, 0, 1.029, 0.107, 0.235, steel)
    for (const x of [-0.486, 0.486]) block(x, 2.546, 0, 0.059, 0.093, 0.233, ivory)
    b = fixture
    for (const z of [-0.048, 0.048]) block(0, 2.535, z, 0.924, 0.05, 0.052, 0xcde6e6)
    light.y = 2.42
    finishSet.bulb.y = light.y
  } else {
    lathe(0, 2.574, 0, [0, 0.027, 0.043, 0.037, 0.092, 0.104, 0.105, 0.101], oak, 16)
    tube(0, 2.48, 0, 0.224, 0.01, dark)
    lathe(0, 2.324, 0, [0, 0.096, 0.014, 0.096, 0.019, 0.064, 0.064, 0.019, 0.107, 0.017], gold, 16)
    const pendant = !passage && roomSeed % 3 !== 0
    if (pendant) {
      lathe(0, 2.114, 0, [0, 0.014, 0.044, 0.027, 0.058, 0.072, 0.066, 0.072], gold, 16)
      lathe(0, 2.248, 0, [0, 0.257, 0.014, 0.263, 0.024, 0.252], oak, 32)
      for (let a = 0; a < 16; a++) {
        const t = (a * TAU) / 16
        lathe(
          Math.cos(t) * 0.245,
          2.158,
          Math.sin(t) * 0.245,
          [0, 0.002, 0.045, 0.017, 0.097, 0.006],
          a % 2 === 0 ? gold : ivory,
          5,
        )
      }
    }
    b = fixture
    lathe(
      0,
      2.169,
      0,
      [0, 0, 0.008, 0.091, 0.077, 0.25, 0.139, 0.244, 0.183, 0.071, 0.21, 0.027],
      warm ? 0xffdf9b : 0xb6e4eb,
      32,
      1,
      0,
      pendant ? 0.79 : 0.928,
    )
  }
  b = staticParts
  mesh(staticParts)
  mesh(glow, luminous)
  const lampMesh = mesh(fixture, luminous)
  // Preserve the original fixture indices used by 3.0 saves.
  const extra = (o) => Number(['phone', 'tap', 'lamp'].includes(o.kind))
  items.sort((a, b) => extra(a) - extra(b))
  contacts.add(group)
  const owned = group.children.map((m) => m.geometry)
  function dispose() {
    for (const geometry of owned) geometry.dispose()
    group.clear()
    finish.dispose()
  }
  return {
    group,
    boxes,
    tileHeight,
    items,
    light,
    dispose,
    tick(dt, brightness = 1) {
      finishSet.bulb.w = powered ? brightness : 0
      lampMesh.material = powered && brightness > 0.12 ? luminous : finish
      for (const animate of animations) animate(dt)
    },
  }
}
