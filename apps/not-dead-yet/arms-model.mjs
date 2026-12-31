// A one-off repair shop: blued steel and Bakelite, a threadbare cardigan, peeling insulation.
// All positions in millimetres. Each moving assembly is a single indexed surface.
import * as T from './three.mjs'
import { reachRig } from './reach.mjs'
const V = T.Vector3,
  PI = Math.PI,
  tau = PI * 2
const dark = 0x1d1919,
  steel = 0x505659,
  nick = 0xa5a196,
  seam = 0x242629,
  brass = 0xae7737
const walnut = 0x723d25,
  ivory = 0xf2cf86,
  strip = 0xc44320,
  flesh = 0xb4755d,
  red = 0x86242a
const blur = 0x557a81,
  nail = 0xd4a382,
  bone = 0xd8bd95
const u8 = (c) => new T.Color(c)
function finish(c) {
  if ([dark, steel, nick, seam, brass, blur].includes(c)) return 1
  if ([flesh, nail, bone, red].includes(c)) return 0.38
  return 0.08
}
function builder(parent, material) {
  const pos = [],
    colors = [],
    index = [],
    response = []
  function point(p, c, shade) {
    pos.push(...p)
    colors.push(...u8(c).multiplyScalar(shade).toArray())
    response.push(finish(c))
  }
  function join(rings, c, close = true) {
    const n = rings[0].length,
      start = pos.length / 3
    for (let i = 0; i < rings.length; i++) {
      const ring = rings[i]
      for (let j = 0; j < n; j++) {
        const k = pos.length / 3,
          l = j === n - 1 ? k - j : k + 1
        point(ring[j], c, (i === 0 ? 0.76 : 1) * (j % 2 ? 0.87 : 1))
        if (i > 0) index.push(k - n, l - n, k, l - n, l, k)
      }
    }
    if (!close) return
    for (const [i, sign] of [
      [0, -1],
      [rings.length - 1, 1],
    ]) {
      const s = start + i * n
      for (let j = 2; j < n; j++) {
        if (sign < 0) index.push(s, s + j, s + j - 1)
        else index.push(s, s + j - 1, s + j)
      }
    }
  }
  // Sweep an ellipse along the local Z axis. Thickness, slope and centre can vary per section.
  function lathe(c, x, y, sections, n = 12, close = true) {
    join(
      sections.map(([z, a, b = a, dx = 0, dy = 0]) =>
        Array.from({ length: n }, (_, j) => [
          x + dx + a * Math.cos((tau * j) / n),
          y + dy + b * Math.sin((tau * j) / n),
          z,
        ]),
      ),
      c,
      close,
    )
  }
  function rod(c, x, y, z, r, len, n = 12) {
    lathe(
      c,
      x,
      y,
      [
        [z - len / 2, r],
        [z + len / 2, r],
      ],
      n,
    )
  }
  function block(c, x, y, z, w, h, d, b = Math.min(2, w * 0.18, h * 0.18, d * 0.18), tilt = 0) {
    const a = w / 2,
      t = h / 2,
      f = d / 2
    const section = (k, j) => {
      const u = a - j,
        v = t - j
      return [
        [-u + b, -v],
        [u - b, -v],
        [u, -v + b],
        [u, v - b],
        [u - b, v],
        [-u + b, v],
        [-u, v - b],
        [-u, -v + b],
      ].map(([i, l]) => [x + i, y + l, z + k - tilt * l])
    }
    join([section(-f, b * 0.73), section(-f + b, 0), section(f - b, 0), section(f, b * 0.73)], c)
  }
  function tube(c, points, n = 7) {
    const centres = points.map(([x, y, z]) => new V(x, y, z))
    let side =
      Math.abs(centres[1].y - centres[0].y) > 0.5 * centres[1].distanceTo(centres[0])
        ? new V(1, 0, 0)
        : new V(0, 1, 0)
    join(
      centres.map((centre, i) => {
        const axis = new V()
          .subVectors(centres[Math.min(i + 1, centres.length - 1)], centres[Math.max(i - 1, 0)])
          .normalize()
        const up = new V().crossVectors(axis, side).normalize()
        side = new V().crossVectors(up, axis).normalize()
        return Array.from({ length: n }, (_, j) =>
          centre
            .clone()
            .addScaledVector(side, points[i][3] * Math.cos((tau * j) / n))
            .addScaledVector(up, (points[i][4] || points[i][3]) * Math.sin((tau * j) / n))
            .toArray(),
        )
      }),
      c,
    )
  }
  function end() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    g.setAttribute('polish', new T.Float32BufferAttribute(response, 1))
    g.setIndex(index)
    g.computeVertexNormals()
    const mesh = new T.Mesh(g, material)
    parent.add(mesh)
    return mesh
  }
  return { join, lathe, rod, block, tube, end }
}

function hand(b, prosthetic, trigger) {
  const s = 1,
    wrist = [44, -76, 93],
    palm = [0, -53, 1]
  const { tube, lathe } = b
  const skin = prosthetic ? steel : flesh,
    joint = prosthetic ? brass : nail
  const [x, y, z] = palm,
    [wx, wy, wz] = wrist
  const chain = (c, ps, n = 8) =>
    tube(
      c,
      ps.map(([a, b, d, r, h]) => [x + s * a, y + b, z + d, r, h]),
      n,
    )
  const rings = (c, ps, n) =>
    lathe(
      c,
      x,
      y,
      ps.map(([k, r, t, a = 0, l = 0]) => [z + k, r, t, s * a, l]),
      n,
    )
  // Sparse anatomy, broad metacarpal plane, bony wrist, raised blue veins and stained nails.
  tube(
    skin,
    [
      [wx, wy, wz, 33, 28],
      [wx - s * 3, wy + 4, wz - 21, 29, 27],
      [x + 12 * s, y + 2, z + 34, 32, 28],
      [x + 24 * s, y + 6, z - 8, 38, 19],
      [x + 22 * s, y + 9, z - 17, 29, 14],
    ],
    10,
  )
  rings(
    skin,
    [
      [-9, 12, 32, 28, 7],
      [15, 24, 40, 23, 7],
      [33, 28, 35, 13, 0],
      [45, 26, 26, 11, -4],
    ],
    9,
  )
  for (let i = 0; i < 4; i++) {
    if (trigger && i === 0) continue
    const off = i === 3 ? 7 : 0,
      yy = 32 - i * 19,
      t = trigger ? 0 : 7
    const yy2 = yy + 5
    chain(skin, [
      [33, yy, 12, 11],
      [32, yy2, -12, 12],
      [24, yy2, -28 + t, 10],
      [-1, yy, -33 + t, 9],
      [-18 + off, yy + 2, -27 + t, 9],
      [-21 + off, yy + 8, -17 + t, 7],
      [-20 + off, yy + 11, -14 + t, 4],
    ])
    chain(joint, [
      [-26 + off, yy + 6, -21 + t, 4, 2],
      [-26 + off, yy + 9, -15 + t, 4, 2],
    ])
    chain(
      prosthetic ? dark : 0x86513e,
      [
        [35, yy + 10, -12, 1.1],
        [39, yy + 9, -14, 1],
        [41, yy + 6, -16, 0.65],
      ],
      5,
    )
  }
  chain(
    skin,
    [
      [15, 2, 26, 22],
      [3, 12, 35, 20],
      [-11, 20, 35, 17],
      [-24, 30, 25, 14],
      [-28, 34, 12, 13],
      [-29, 36, 2, 12],
      [-29, 38, -7, 11],
      [-29, 39, -15, 10],
      [-29, 39, -20, 7],
      [-29, 39, -22, 3],
    ],
    11,
  )
  thumbnail(b, -34.7, -7.9, -9, -1, prosthetic)
  for (const d of [0, 3]) {
    chain(
      prosthetic ? brass : 0x895141,
      [
        [-39, 34, 8 + d, 0.58],
        [-37, 42, 6 + d, 0.76],
        [-31, 47, 5 + d, 0.71],
        [-24, 47, 4 + d, 0.41],
      ],
      5,
    )
  }
  if (prosthetic) {
    for (let i = 0; i < 3; i++) {
      const u = 13 - i * 13
      tube(i === 1 ? strip : brass, [
        [wx + s * u, wy + 24, wz, 5],
        [x + s * (14 + u), y + 31, z + 39, 5],
        [x + s * (13 + u), y + 39, z + 28, 4],
        [x + s * (14 + u), y + 35, z + 16, 3],
      ])
    }
    rings(seam, [
      [29, 25, 25, 16, -4],
      [36, 32, 31, 13, -4],
      [43, 31, 30, 11, -6],
      [47, 26, 28, 11, -7],
    ])
  } else {
    chain(
      0x7f614f,
      [
        [30, 6, 34, 0.82],
        [22, 22, 37, 0.91],
        [11, 30, 33, 0.91],
        [9, 34, 27, 0.75],
        [0, 37, 23, 0.62],
      ],
      5,
    )
    chain(
      0x7f614f,
      [
        [15, 28, 32, 0.81],
        [21, 35, 23, 0.83],
        [26, 39, 12, 0.65],
      ],
      5,
    )
    for (let i = 0; i < 8; i++) {
      const r = 1 + (i % 3) * 0.7,
        t = i * 1.86
      chain(
        0x86513e,
        [
          [11 + 13 * Math.sin(t), 21 + 10 * Math.cos(t), 39, r],
          [11 + 13 * Math.sin(t), 21 + 10 * Math.cos(t), 42, r],
        ],
        5,
      )
    }
  }
  sleeve(b, s, wrist, prosthetic)
}

// The creases and the nail plate share the same tangent plane as the last thumb joint.
function thumbnail(b, x, y, z, sign, prosthetic) {
  const plate = prosthetic ? brass : nail
  const section = (dz, a, h) =>
    Array.from({ length: 12 }, (_, j) => {
      const t = (j * tau) / 12
      const u = Math.cos(t) * a,
        v = Math.sin(t) * h
      return [x + sign * (0.67 * u - 0.74 * v), y + 0.74 * u + 0.67 * v, z + dz]
    })
  b.join(
    [
      section(-9, 0.6, 2.7),
      section(-7, 1.4, 5.2),
      section(1, 2.1, 6.6),
      section(6, 1.45, 5),
      section(8, 0.8, 2),
    ],
    plate,
  )
  b.join([section(-9.2, 0.86, 3), section(-7, 1.65, 5.2)], prosthetic ? nick : 0xdac291)
}

// A gathered wool sleeve. Raised ribs follow the taper of the cuff so that the
// selvage meets the watch band from both the sighted and the loading poses.
function sleeve(b, s, [x, y, z], metal) {
  const stripWidth = metal ? 4 : 2
  const p = (k, r, a, d) => [z + k, r, r * 0.96, s * a, d]
  b.lathe(
    metal ? steel : 0x3c4137,
    x,
    y,
    [
      p(-23, 35, -7, 7),
      p(-21, 39, -6, 6),
      p(16, 40, 5, -5),
      p(20, 42, 6, -7),
      p(24, 46, 8, -9),
      p(29, 47, 10, -12),
      p(35, 42, 13, -15),
      p(40, 43, 16, -16),
      p(50, 51, 22, -22),
      p(59, 48, 28, -27),
      p(74, 51, 34, -30),
      p(96, 51, 49, -39),
      p(117, 60, 59, -46),
      p(140, 53, 67, -54),
      p(231, 62, 105, -92),
      p(370, 72, 192, -133),
    ],
    16,
  )
  for (let i = 0; i < 24; i++) {
    const t = (i * tau) / 24,
      dx = Math.cos(t),
      dy = Math.sin(t)
    b.tube(
      metal ? seam : i % 3 === 0 ? 0x595641 : 0x2a3027,
      [
        [x - s * 6 + dx * 39, y + 6 + dy * 37, z - 21, stripWidth * 0.72],
        [x + dx * 39.5, y + dy * 38, z - 3, stripWidth],
        [x + 5 * s + dx * 40, y - 6 + dy * 38, z + 16, stripWidth * 0.87],
      ],
      5,
    )
  }
  for (const i of [-20, -15, 12]) {
    const r = i > 0 ? 41 : 40
    b.lathe(
      i === -15 ? (metal ? strip : 0x96714c) : dark,
      x,
      y,
      [p(i, r, (i + 5) * 0.27, -(i + 5) * 0.27), p(i + 2, r, (i + 5) * 0.27, -(i + 5) * 0.27)],
      16,
      false,
    )
  }
}

// Forearm and support hand are authored around a socket in the palm.
// A compact handgun uses a stacked grip. The long gun lies across the palm.
function cradle(b, metal, compact, wide) {
  const skin = metal ? steel : flesh,
    tendon = metal ? brass : 0xbb826b,
    fold = metal ? seam : 0x8f5849
  const wrist = [-72, -70, 102],
    offset = wide ? 7 : 0
  b.tube(
    skin,
    [
      [...wrist, 33, 30],
      [-63, -58, 76, 30, 29],
      [-53, -47, 52, 31, 32],
      [-42, -32, 26, 31, 30],
      [-37, -24, -4, 28, 24],
      [-32, -18, -24, 22, 19],
      [-27, -17, -35, 13, 12],
    ],
    12,
  )
  // Thenar pad and the long thumb lying along the side of the fore-end.
  b.tube(
    skin,
    [
      [-45, -28, 24, 24],
      [-44, -16, 16, 20],
      [-42 - offset, -4, 4, 15],
      [-42 - offset, 4, -16, 13],
      [-42 - offset, 6, -35, 11],
      [-42 - offset, 8, -48, 10],
      [-42 - offset, 8, -55, 6],
      [-42 - offset, 8, -57, 3],
    ],
    10,
  )
  thumbnail(b, -47.5 - offset, 14.3, -44, -1, metal)
  for (let i = 0; i < 4; i++) {
    const z = -27 + i * 17,
      s = i === 3 ? 2 : 0
    if (compact) {
      const y = 22 - i * 15
      b.tube(
        skin,
        [
          [-42, y - 21, -4, 10],
          [-34, y - 6, -28, 10],
          [-18, y, -44, 9],
          [6, y, -44, 9],
          [19 - s * 4, y, -32, 8],
          [18 - s * 4, y, -25, 5],
        ],
        8,
      )
    } else {
      b.tube(
        skin,
        [
          [-40, -22, z, 11],
          [-25, -27, z, 10],
          [0, -29, z, 10],
          [22 + offset, -25, z, 10 - s],
          [32 + offset, -10 - s * 3, z, 9 - s],
          [33 + offset, 2 - s * 4, z, 8 - s],
          [32 + offset, 8 - s * 4, z, 5],
        ],
        8,
      )
      b.tube(
        metal ? brass : nail,
        [
          [39 + offset, -6 - s * 4, z, 4, 1.4],
          [39 + offset, 3 - s * 4, z, 4, 1.5],
        ],
        6,
      )
    }
  }
  // The extensor cords taper towards the base of the thumb.
  for (let i = 0; i < 3; i++) {
    const a = i * 6
    b.tube(
      i === 2 ? fold : tendon,
      [
        [-65 - a, -28 - a * 0.6, 69, 1.5],
        [-56 - a, -17 - a * 0.7, 38, 1.9],
        [-54 - a * 0.5, -11 - a * 0.8, 21, 1.48],
        [-51 - a * 0.5, -10 - a * 0.9, 8, 0.67],
      ],
      6,
    )
  }
  if (metal)
    for (const i of [-1, 0, 1]) {
      const x = -60 + i * 10
      b.tube(
        i ? brass : strip,
        [
          [-69 + i * 10, -34, 91, 4],
          [x - 7, -17, 63, 4.5],
          [x - 3, -9, 39, 5],
          [x + 3, -7, 17, 4],
          [-49 + i * 9, -10, 1, 3],
        ],
        7,
      )
      b.tube(
        seam,
        [
          [x - 5, -12, 54, 6.2],
          [x - 3, -7, 42, 6.3],
        ],
        7,
      )
      b.tube(
        nick,
        [
          [x - 3, -7, 43, 6.6],
          [x - 3, -7, 41, 6.6],
        ],
        7,
      )
    }
  if (!metal) {
    b.tube(
      0x86665c,
      [
        [-77, -37, 58, 0.82],
        [-75, -31, 45, 1.07],
        [-65, -24, 36, 1.18],
        [-62, -14, 29, 0.8],
        [-50, -11, 6, 0.62],
      ],
      6,
    )
    for (let i = 0; i < 3; i++) {
      const z = -24 + 3 * i
      b.tube(
        0x995544,
        [
          [-52 - offset, 9, z + 1, 0.46],
          [-50 - offset, 14, z, 0.62],
          [-45 - offset, 16, z, 0.53],
        ],
        5,
      )
    }
  }
  sleeve(b, -1, wrist, metal)
  if (!metal) watch(b)
}

// The brass watch stopped at 05:12. Its hands stay fixed even as the room changes.
function watch(b) {
  const centre = new V(-58, -49, 59)
  const axis = new V(-0.39, -0.43, 0.81).normalize(),
    across = new V(1, 0, 0.4815).normalize()
  const normal = new V().crossVectors(axis, across).normalize()
  const at = (x, z, y, r) => [
    ...centre
      .clone()
      .addScaledVector(across, x)
      .addScaledVector(axis, z)
      .addScaledVector(normal, y)
      .toArray(),
    r,
  ]
  b.tube(0x542b20, [at(0, -11, 0, 33), at(0, 11, 0, 33)], 18)
  for (const sign of [-1, 1]) {
    b.tube(0x2f1813, [at(0, sign * 9, 0, 34), at(0, sign * 11, 0, 33)], 18)
    for (let i = 0; i < 20; i++) {
      const a = (tau * i) / 20
      b.tube(
        0x9e764f,
        [
          at(Math.cos(a) * 33, sign * 7, Math.sin(a) * 33, 0.55),
          at(Math.cos(a + 0.15) * 33.7, sign * 7, Math.sin(a + 0.15) * 33.7, 0.54),
        ],
        5,
      )
    }
    b.tube(brass, [at(14 * sign, -10, 30, 2), at(21 * sign, -9, 26, 3)], 7)
  }
  b.tube(brass, [at(0, 0, 27, 18), at(0, 0, 32, 20), at(0, 0, 36, 20), at(0, 0, 37, 19)], 28)
  b.tube(nick, [at(0, 0, 37.2, 18), at(0, 0, 37.9, 18)], 28)
  b.tube(0x182525, [at(0, 0, 37.9, 16.9), at(0, 0, 38.4, 16.9)], 24)
  b.tube(brass, [at(17, 0, 32, 3), at(23, 0, 32, 3)], 10)
  for (let i = 0; i < 24; i++) {
    const a = (tau * i) / 24,
      x = Math.cos(a),
      z = Math.sin(a),
      r = i % 6 === 0 ? 11 : i % 2 === 0 ? 13 : 14.5
    b.tube(
      i % 2 === 0 ? ivory : nick,
      [at(x * r, z * r, 38.65, 0.52), at(x * 15.5, z * 15.5, 38.65, i % 6 === 0 ? 1.2 : 0.58)],
      4,
    )
  }
  b.tube(ivory, [at(0, 0, 39.2, 1.7), at(4, 8, 39.2, 1.1)], 5)
  b.tube(strip, [at(-3, 1, 39.9, 0.92), at(13, -4, 39.9, 0.86)], 5)
  b.tube(brass, [at(0, 0, 39.9, 2), at(0, 0, 40.6, 1.57)], 6)
}

function attachments(b, index, mods, muzzle, height) {
  const { block, rod, tube, lathe } = b,
    has = (id) => mods.includes(id),
    tip = muzzle
  const side = index === 2 || index === 5 ? 35 : 23
  if (has('choke')) {
    lathe(steel, 0, height, [
      [tip - 65, 15],
      [tip - 44, 16],
      [tip - 25, 20],
      [tip, 20],
    ])
    for (let i = 0; i < 5; i++) rod(nick, 0, height, tip - 8 - i * 4, 21, 2)
    muzzle -= 65
  } else if (has('torch')) {
    rod(red, 0, height, tip - 17, 28, 47)
    for (let i = -1; i <= 1; i += 2)
      tube(brass, [
        [i * 16, height, tip + 44, 4],
        [i * 32, height, tip + 22, 4],
        [i * 32, height, tip - 47, 4],
        [i * 23, height, tip - 58, 4],
      ])
    for (let i = 0; i < 5; i++) rod(dark, 0, height, tip - 3 - i * 8, 29, 4)
    muzzle -= 54
  } else if (has('split')) {
    for (let s of [-1, 1]) rod(steel, s * 16, height, tip - 11, 15, 47)
    block(brass, 0, height, tip, 68, 12, 9)
    muzzle -= 35
  }
  if (has('brace') || has('swift') || has('fang')) {
    const c = has('brace') ? steel : has('swift') ? strip : brass
    for (const s of [-1, 1]) {
      tube(c, [
        [s * 11, 4, 80, 5],
        [s * 27, 4, 67, 6],
        [s * 27, 10, -15, 6],
        [s * 19, 11, -69, 4],
      ])
      if (has('fang'))
        for (let i = 0; i < 4; i++)
          tube(ivory, [
            [s * 26, 9, -i * 17, 5],
            [s * 33, 17, -i * 17 - 5, 3],
            [s * 32, 22, -i * 17 - 10, 0.6],
          ])
    }
  }
  const top = height + (index === 5 ? 56 : index === 3 ? 32 : 27)
  if (has('optic') || has('lens') || has('finder')) {
    block(dark, 0, top, -65, 32, 12, 51)
    if (has('optic')) {
      tube(nick, [
        [-13, top, -52, 3],
        [-15, top + 20, -52, 3],
        [-11, top + 28, -52, 3],
        [11, top + 28, -52, 3],
        [15, top + 20, -52, 3],
        [13, top, -52, 3],
      ])
      rod(strip, 0, top + 16, -52, 1.5, 1)
    } else {
      const length = has('lens') ? 81 : 42
      // Open ocular. The scene behind the sight stays visible when shouldered.
      const front = -61 - length / 2,
        back = front + length,
        y = top + 16
      const ring = (c, z, r, dz, rim) => {
        const section = [
          [z, r],
          [z + dz, r],
          [z + dz, r - rim],
          [z, r - rim],
          [z, r],
        ]
        b.lathe(c, 0, y, section, 24, false)
      }
      ring(steel, front, 21, length, 3)
      ring(dark, back - 7, 23, 9, 6)
      ring(has('lens') ? blur : red, back + 2, 19, 1.5, 1.4)
      ring(brass, front + 4, 22, 2, 1.8)
      for (const s of [-1, 1]) {
        block(nick, 12 * s, y, front, 11, 0.9, 1)
        block(nick, 0, y + 12 * s, front, 0.9, 11, 1)
      }
      block(dark, 0, y + 23, -55, 13, 6, 12)
      if (has('finder')) {
        for (const s of [-1, 1])
          tube(red, [
            [18 * s, y - 13, back, 2],
            [26 * s, y, -61, 3],
            [10 * s, y + 21, front, 1.5],
          ])
      }
    }
  }
  if (has('drum') || has('siphon') || has('spring')) {
    const r = has('drum') ? 27 : 12
    rod(dark, -side - 4, 2, -104, r + 2, 57)
    rod(has('drum') ? steel : has('spring') ? nick : red, -side - 4, 2, -94, r, 41)
    for (let i = 0; i < 5; i++) rod(brass, -side - 4, 2, -113 + i * 6, r + 3, 2)
    if (has('siphon'))
      tube(red, [
        [-side, 0, -74, 4],
        [-35, 0, -20, 5],
        [-52, 0, 29, 6],
        [-22, -66, 86, 5],
      ])
  }
  if (has('ratchet') || has('twin') || has('last')) {
    block(steel, -side, 17, -10, 13, 20, 44)
    const n = has('ratchet') ? 4 : has('twin') ? 2 : 1
    for (let i = 0; i < n; i++) block(strip, -side - 5, 28, 5 - i * 9, 6, 7, 4)
  }
  if (has('bleed') || has('slug') || has('shrapnel')) {
    const c = has('bleed') ? red : has('slug') ? nick : brass
    for (let i = 0; i < 3; i++)
      tube(c, [
        [-side - 3, 15, -69 + i * 14, 6],
        [-side - 3, 33, -69 + i * 14, 6],
        [-side - 3, 40, -69 + i * 14, 2],
      ])
  }
  if (has('amnesia') || has('pulse') || has('circuit')) {
    block(dark, 0, 17, 46, 39, 21, 24)
    for (let i = -1; i <= 1; i++) {
      rod(brass, i * 11, 18, 58, 5, 6)
      rod(has('amnesia') ? ivory : has('pulse') ? strip : blur, i * 11, 18, 61, 4, 4)
    }
    tube(has('amnesia') ? ivory : has('pulse') ? strip : blur, [
      [0, 10, 54, 3],
      [-28, 5, 51, 3],
      [-43, 22, 20, 3],
      [-31, 16, -54, 3],
      [-18, 20, -75, 3],
    ])
  }
  return muzzle
}

function weapon(b, bolt, feed, index, mods) {
  const { tube, rod, block, lathe } = b
  const h = [23, 26, 21, 24, 0, 24][index],
    length = [165, 234, 403, 331, 0, 291][index],
    z = -length
  if (index === 4) {
    // The axe has a flared, chipped heel and a whetstone bevel, not a rectangular blade.
    tube(
      walnut,
      [
        [6, -190, 21, 21, 15],
        [4, -162, 18, 18, 15],
        [0, -76, 0, 24, 18],
        [0, 22, -8, 18, 16],
        [-4, 105, -19, 20, 14],
        [-7, 227, -13, 18, 15],
        [-8, 333, -10, 18, 14],
      ],
      11,
    )
    for (let i = 0; i < 10; i++)
      tube(i === 3 || i === 7 ? strip : seam, [
        [-4, 66 + 7 * i, -17, 24, 19],
        [-4, 72 + 7 * i, -17, 24, 19],
      ])
    for (let i = 0; i < 3; i++)
      tube(nick, [
        [-8, 214 + i * 7, -14, 21, 16],
        [-8, 218 + i * 7, -14, 21, 16],
      ])
    const rings = [
      [-174, 218, 104, 1],
      [-161, 222, 96, 3],
      [-144, 230, 86, 6],
      [-112, 258, 61, 10],
      [-76, 276, 40, 14],
      [-31, 280, 40, 26],
      [1, 280, 43, 26],
      [54, 282, 38, 20],
      [59, 282, 34, 18],
    ]
    for (let i = 1; i < rings.length; i++) {
      b.join(
        rings.slice(i - 1, i + 1).map(([k, cy, a, t]) =>
          [
            [-t * 0.8, -a],
            [t * 0.8, -a],
            [t, -a * 0.89],
            [t, a * 0.89],
            [t * 0.8, a],
            [-t * 0.8, a],
            [-t, a * 0.89],
            [-t, -a * 0.89],
          ].map(([x, y]) => [x - 8, y + cy, k + (y / a) ** 2 * 14]),
        ),
        i === 1 ? nick : i === 2 ? 0x793329 : i === 5 ? seam : steel,
      )
    }
    rod(brass, -8, 282, 59, 9, 4)
    return { z: -160, h: 210 }
  }
  block(walnut, 0, -56, 0, 36, 113, 54, 6, 0.25)
  block(dark, 0, -53, -1, 39, 92, 49, 4, 0.25)
  block(seam, 0, 4, -32, 36, 24, 157, 3)
  const scoped = mods.some((id) => ['optic', 'finder', 'lens'].includes(id))
  if (index === 0 || index === 3) {
    // A checkered rear face and two slotted screws catch the light under the hammer.
    block(steel, 0, 4, 46, 33, 21, 4, 2)
    block(dark, 0, 4, 48, 29, 17, 2, 1)
    for (let j = 0; j < 5; j++) block(steel, 0, -2 + j * 3, 49, 14, 1.2, 1.7, 0.45)
    for (const side of [-1, 1]) {
      rod(nick, side * 11, 4, 49.4, 2.4, 1.6)
      block(dark, side * 11, 4, 50.2, 3.7, 0.8, 0.5)
    }
  }
  tube(steel, [
    [0, 6, -19, 4],
    [0, -29, -25, 4],
    [0, -35, -58, 4],
    [0, -32, -72, 4],
    [0, 4, -76, 4],
  ])
  tube(nick, [
    [0, 6, -45, 4],
    [0, -12, -39, 3],
    [0, -24, -43, 2],
  ])
  if (index === 0) {
    block(dark, 0, 8, -100, 31, 23, 115)
    rod(nick, 0, h, z + 45, 10, 90)
    bolt.block(steel, 0, h, -61, 37, 35, 204, 6)
    bolt.lathe(steel, 0, h + 9, [
      [-162, 9, 6],
      [-152, 15, 9],
      [26, 15, 10],
      [41, 9, 7],
    ])
    bolt.block(seam, 0, h + 8, -57, 21, 23, 51, 2)
    bolt.block(nick, 0, h + 11, -56, 17, 20, 46, 2)
    for (let i = 0; i < 10; i++) {
      bolt.block(seam, -18, h, 29 - i * 4, 3, 25, 2, 0.4, 0.27)
      bolt.block(nick, -17, h + 12, 30 - i * 4, 2, 4, 1, 0.1, 0.27)
    }
    bolt.block(0x262832, 0, h + 15, 18, 34, 8, 11, 1)
    for (let s of [-1, 1]) {
      bolt.block(seam, s * 10, h + 21, 17, 11, 9, 12, 1)
      bolt.rod(ivory, s * 9, h + 21, 23, 2, 1)
    }
    bolt.block(strip, 0, h + 21, z + 16, 5, 8, 13)
    bolt.block(dark, 0, h + 1, 40, 18, 24, 8)
    bolt.block(steel, 0, h + 2, 44, 10, 13, 3, 1)
    bolt.rod(seam, 0, h + 2, 46, 3, 3)
    tube(dark, [
      [0, h - 6, 48, 6],
      [0, h + 7, 54, 6],
      [0, h + 13, 62, 6],
    ])
    block(steel, 0, h + 12, 60, 12, 6, 12, 1.5)
    for (let i = 0; i < 5; i++) block(nick, 0, h + 15, 56 + i * 2, 11, 1, 1, 0.2)
    rod(brass, 0, h + 5, 60, 2.2, 1.4)
    block(strip, -18, 5, -30, 4, 9, 21, 1)
  }
  if (index === 1) {
    lathe(nick, 0, h, [
      [z, 11],
      [z + 6, 14],
      [-130, 14],
      [-115, 17],
      [-95, 17],
    ])
    block(steel, 0, h - 15, -149, 17, 19, 117, 3)
    block(steel, 0, h + 14, -125, 12, 6, 218)
    block(seam, 0, h + 20, z + 12, 5, 12, 21, 1, -0.5)
    block(brass, 0, h + 22, z + 21, 3, 7, 4)
    block(steel, 0, h + 14, -36, 31, 13, 143, 3)
    block(dark, 0, h + 19, 14, 21, 9, 44)
    for (const s of [-1, 1]) block(nick, s * 10, h + 24, 27, 10, 10, 14)
    rod(steel, 0, 5, 14, 31, 44)
    block(steel, 0, 6, 19, 45, 42, 52, 6)
    tube(dark, [
      [0, 3, 42, 10],
      [0, 22, 48, 10],
      [0, 35, 58, 8],
      [0, 41, 74, 5],
    ])
    for (let i = 0; i < 4; i++) block(nick, 0, 45 + i, 60 + i * 4, 14, 3, 2)
    bolt.rod(seam, 0, 3, -50, 31, 80)
    bolt.rod(brass, 0, 3, -17, 32, 4)
    for (let i = 0; i < 6; i++) {
      const a = (i * tau) / 6,
        x = Math.sin(a),
        y = Math.cos(a)
      bolt.rod(steel, 23 * x, 3 + 23 * y, -62, 11, 51)
      bolt.rod(dark, 19 * x, 3 + 19 * y, -9, 9.4, 4)
      feed.rod(0xb99558, 19 * x, 3 + 19 * y, -21, 7.6, 24)
      feed.rod(brass, 19 * x, 3 + 19 * y, -8, 9, 4)
      feed.rod(nick, 19 * x, 3 + 19 * y, -5, 4, 3)
    }
    block(brass, -23, 14, 21, 11, 12, 21)
    rod(dark, -22, 14, 33, 4, 3)
  }
  if (index === 2) {
    for (let s of [-1, 1]) {
      bolt.lathe(steel, s * 16, h, [
        [z, 15],
        [z + 6, 16],
        [-202, 16],
        [-153, 17],
        [-104, 19],
        [-66, 19],
      ])
      bolt.rod(nick, s * 16, h, -79, 20, 7)
      bolt.rod(dark, s * 16, h, -65, 15, 3)
      rod(seam, s * 14, h + 2, -10, 20, 106)
      tube(nick, [
        [s * 14, h, 34, 10],
        [s * 15, h + 16, 45, 8],
        [s * 15, h + 23, 56, 5],
      ])
      block(dark, s * 15, h + 23, 55, 14, 7, 17, 2, -0.3)
    }
    bolt.block(dark, 0, h + 14, -232, 9, 7, 342)
    for (let i = 0; i < 20; i++) bolt.block(nick, 0, h + 17, -102 - i * 14, 7, 2, 3)
    bolt.rod(strip, 0, h + 22, z + 9, 3, 9)
    bolt.lathe(walnut, 0, -2, [
      [-265, 26, 9],
      [-251, 32, 15],
      [-124, 34, 17],
      [-104, 28, 12],
    ])
    block(walnut, 0, 1, -2, 56, 38, 110, 7)
    block(brass, 0, 1, 53, 51, 32, 2, 1)
    block(walnut, 0, 1, 55, 49, 30, 3, 1)
    for (let i = -1; i <= 1; i++) rod(i === 0 ? nick : brass, i * 16, 1, 56, i === 0 ? 6 : 2.9, 2)
    rod(dark, 0, 1, 57, 4.8, 1)
    block(brass, 0, 1, 58, 2, 7, 1)
    block(brass, 0, h + 13, -7, 14, 10, 103)
    block(steel, 0, h + 21, 22, 11, 9, 43)
    rod(brass, 0, h + 21, 44, 4, 3)
    for (let i = 0; i < 2; i++) {
      const x = 16 * (i ? 1 : -1)
      feed.rod(red, x, h, -101, 12, 62)
      feed.rod(brass, x, h, -70, 14, 14)
      feed.rod(nick, x, h, -62, 6, 2)
    }
  }
  if (index === 3) {
    rod(seam, 0, h, z + 62, 12, 124)
    rod(steel, 0, h, z + 24, 16, 45)
    for (let i = 0; i < 4; i++) rod(dark, 0, h, z + 8 + 9 * i, 17, 5)
    if (!scoped)
      tube(seam, [
        [-8, h, z + 60, 5],
        [-10, h + 36, z + 60, 4],
        [0, h + 43, z + 60, 4],
        [10, h + 36, z + 60, 4],
        [8, h, z + 60, 5],
      ])
    block(strip, 0, h + 28, z + 61, 3, 16, 7)
    lathe(walnut, 0, h - 7, [
      [-247, 18, 19],
      [-236, 26, 27],
      [-151, 26, 27],
      [-143, 22, 20],
    ])
    for (let i = 0; i < 6; i++) rod(dark, 0, h - 6, -234 + i * 14, 27, 5)
    block(steel, 0, h - 8, -49, 41, 51, 190, 4)
    lathe(steel, 0, h + 9, [
      [-140, 18, 13],
      [-134, 20, 17],
      [24, 20, 17],
      [44, 17, 12],
      [51, 13, 6],
    ])
    block(dark, 0, h + 25, -30, 15, 4, 129)
    for (let i = 0; i < 15; i++) block(seam, 0, h + 28, 17 - i * 7, 23, 4, 4, 0.5)
    for (let s of [-1, 1]) block(steel, s * 10, h + 33, 17, 8, 13, 15)
    block(seam, -21, h, -72, 4, 13, 102)
    bolt.block(nick, -24, h, -80, 5, 12, 55)
    bolt.block(walnut, -38, h, -58, 29, 10, 13)
    feed.block(seam, -44, -15, -99, 82, 46, 50, 4, 0)
    for (let i = 0; i < 6; i++) feed.block(steel, -49 - i * 6, -14, -99, 4, 49, 53)
    feed.block(strip, -77, -14, -99, 13, 51, 55)
    for (let i = 0; i < 3; i++) rod(brass, 0, h + 11, 50 + i, 5 - i, 2)
  }
  if (index === 5) {
    lathe(
      red,
      0,
      h,
      [
        [z, 12],
        [z + 50, 28],
        [-164, 39],
        [-111, 43],
        [-41, 33],
        [16, 27],
        [47, 13],
      ],
      16,
    )
    for (let i = 0; i < 7; i++) {
      const k = -46 - 29 * i,
        v = Math.sin(i * 0.75) * 5
      for (let s of [-1, 1]) {
        bolt.tube(
          bone,
          [
            [s * 19, h - 28, k, 9],
            [s * (36 + v), h - 14, k - 8, 8],
            [s * (39 + v), h + 14, k - 14, 7],
            [s * 21, h + 36 + v, k - 21, 6],
            [s * 3, h + 41 + v, k - 22, 2],
          ],
          7,
        )
        tube(brass, [
          [s * 24, h, k - 14, 5],
          [s * 42, h - 8, k, 4],
          [s * 24, h - 18, k + 27, 4],
        ])
      }
    }
    for (let i = 0; i < 9; i++) {
      const a = (i * tau) / 9,
        x = Math.sin(a),
        y = Math.cos(a)
      tube(nick, [
        [x * 15, h + y * 15, z + 40, 4],
        [x * 25, h + y * 25, z + 17, 4],
        [x * 14, h + y * 14, z - 23, 1],
      ])
    }
    rod(seam, 0, h, 44, 24, 14)
    lathe(ivory, 0, h, [
      [51, 19],
      [58, 18],
      [64, 12],
      [66, 4],
    ])
    lathe(red, 0, h, [
      [61, 12],
      [66, 8],
      [68, 6],
    ])
    rod(dark, 0, h, 68, 4, 3)
    for (let s of [-1, 1])
      tube(red, [
        [s * 16, h, 34, 7],
        [s * 36, h - 17, 57, 7],
        [s * 49, -4, 82, 6],
        [s * 28, -30, 91, 5],
      ])
    feed.tube(bone, [
      [0, h + 14, -104, 6],
      [0, h + 44, -130, 6],
      [0, h + (scoped ? 48 : 63), -171, 3],
    ])
  }
  if (index === 0) {
    feed.block(seam, 0, -73, 5, 29, 92, 41, 3, 0.25)
    feed.block(nick, 0, -119, 17, 33, 8, 47)
  }
  if (index !== 0 && index !== 1)
    for (let i = 0; i < 5; i++) block(i === 2 ? strip : dark, 0, 6, -136 + i * 7, 55, 33, 6, 2)
  const sight = scoped ? (index === 5 ? 72 : index === 3 ? 48 : 43) : [28, 30, 28, 36, 0, 67][index]
  const sightZ = scoped ? (mods.includes('optic') ? -52 : -61) : [-149, -222, -394, -270, 0, -171][index]
  return { z: attachments(b, index, mods, z, h), h, sight, sightZ }
}

function workshop() {
  return new T.ShaderMaterial({
    uniforms: {
      flash: { value: 0 },
      light: { value: 1 },
      ceiling: { value: new T.Vector4() },
      glass: { value: new T.Vector4() },
      shade: { value: new T.Vector4() },
    },
    side: T.DoubleSide,
    vertexShader: `
      attribute vec3 color;
      attribute float polish;
      varying vec3 N, eye, rgb, coord;
      varying float gloss;
      void main(){
        vec4 p = modelViewMatrix * vec4(position,1.);
        N = normalMatrix * normal; eye = -p.xyz;
        gloss=polish; rgb=color; coord=position;
        gl_Position = projectionMatrix * p;
      }
    `,
    fragmentShader: `
      varying vec3 N, eye, rgb, coord;
      varying float gloss;
      uniform float flash,light;
        uniform vec4 ceiling,glass,shade;
        vec3 source(vec4 lamp,vec3 tint,vec3 n,vec3 refl,vec3 diffuse){
          vec3 delta=lamp.xyz+eye;
          float d=max(.01,dot(delta,delta));
          vec3 L=delta*inversesqrt(d);
          float shine=pow(max(0.,dot(L,refl)),16.+32.*gloss);
          return abs(lamp.w)*tint*(diffuse*(.21+.93*max(0.,dot(L,n)))+.83*gloss*shine)/(.85+d*.61);
        }
      float noise(vec3 p) {
        vec3 q=fract(floor(p)*vec3(.1031,.11369,.13787));
        q+=dot(q,q.yzx+19.19);
        return fract((q.x+q.y)*q.z);
      }
      void main(){
        vec3 v=normalize(eye), n=normalize(N);
        n=faceforward(n,-v,n);
        vec3 sky=vec3(-.72,.56,-.39);
        float grain=noise(coord*.82);
        float pits=noise(coord*.21);
        float skin=step(.32,gloss)*(1.-step(.5,gloss));
        float wear=step(.965,noise(coord*vec3(.31,2.,.043)))*gloss*(1.-skin);
        vec3 albedo=rgb*(.79+.42*grain+.14*(pits-.5))+.08*wear;
        if(skin>.5){
          // Broad liver spots, fine dry creases and warmth at thin edges.
          float veins=sin(coord.y*.32+coord.x*.049+coord.z*.12+sin(coord.z*.21));
          float spot=noise(floor((coord+sin(coord.zxy*.31)*1.7)*.19));
          float crease=smoothstep(.87,1.,veins)*smoothstep(.31,.72,pits);
          albedo*=1.-.23*crease-.31*step(.954,spot);
          albedo+=vec3(.046,.007,.002)*(1.-abs(dot(v,n)));
        }else if(gloss<.1){
          float thread=cos(coord.x*1.35+sin(coord.z*1.53));
          albedo*=.94+.11*thread;
        }
        float key=max(0.,dot(n,sky));
        float edge=pow(max(0.,1.-dot(n,v)),3.);
        vec3 r=reflect(-v,n);
        float spec=pow(max(0.,dot(r,sky)),14.)+.20*pow(max(0.,r.y),4.);
        float band=smoothstep(.83,.94,r.y)*.64;
        vec3 c=albedo*(vec3(.26,.19,.16)+vec3(1.41,1.07,.73)*key+.28*max(n.y,0.));
        c+=vec3(.63,.82,1.)*(gloss*(spec+.26*edge+.31*band)*(.28+.66*grain)+.10*edge);
        c+=skin*vec3(.042,.014,.008)*(.53+key);
        c*=light;
        c+=source(ceiling,ceiling.w>0.?vec3(1.26,.83,.54):vec3(.55,.94,1.1),n,r,albedo);
        c+=source(glass,vec3(.33,.68,1.19),n,r,albedo);
        c+=source(shade,vec3(1.39,.67,.19),n,r,albedo);
        c+=flash*vec3(2.7,1.18,.4)*(.1+key)*(albedo+.15+gloss*spec);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }
    `,
  })
}

export function createViewmodel(ctx) {
  const scene = new T.Scene(),
    root = new T.Group(),
    camera = new T.PerspectiveCamera(52, 1, 0.018, 2)
  const material = workshop(),
    muzzle = new T.Object3D()
  const freeHand = reachRig(scene, material, builder, ctx, camera)
  scene.add(root)
  root.scale.setScalar(0.001)
  let index,
    signature,
    bolt,
    feed,
    trigger,
    support,
    loader,
    tip,
    spin = 0
  const clear = () => {
    root.traverse((o) => o.geometry?.dispose())
    root.clear()
  }
  function build() {
    clear()
    const b = builder(root, material),
      boltBuilder = builder(root, material),
      feedBuilder = builder(root, material)
    tip = weapon(b, boltBuilder, feedBuilder, index, ctx.p.arms.mods)
    root.add(muzzle)
    muzzle.position.set(0, tip.h, tip.z)
    const prosthetic = ctx.has('steel')
    hand(b, prosthetic, index !== 4)
    b.end()
    if (index === 4) return
    const finger = builder(root, material)
    finger.tube(prosthetic ? steel : flesh, [
      [30, -21, 8, 12],
      [35, -14, -21, 11],
      [24, -14, -49, 10],
      [9, -15, -52, 9],
      [-7, -15, -50, 8],
      [-12, -14, -45, 5],
    ])
    trigger = finger.end()
    bolt = boltBuilder.end()
    feed = feedBuilder.end()
    const left = builder(root, material)
    const metal = ctx.has('arc') || ctx.has('leech')
    cradle(left, metal, index < 2, index === 5)
    support = left.end()
    if (index === 1) {
      const carrier = builder(root, material)
      carrier.lathe(
        seam,
        0,
        3,
        [
          [0, 26],
          [3, 31],
          [11, 31],
          [13, 27],
          [14, 16],
          [27, 16],
          [29, 14],
        ],
        18,
      )
      carrier.rod(steel, 0, 3, 30, 14, 3)
      carrier.rod(brass, 0, 3, 32, 7, 3)
      for (let j = 0; j < 6; j++) {
        const t = (tau * j) / 6
        carrier.rod(nick, 21 * Math.cos(t), 3 + 21 * Math.sin(t), 14, 3.8, 3, 7)
      }
      loader = carrier.end()
    } else loader = null
  }
  // Time windows are fractions of the current reload duration. Mods can
  // shorten a reload without moving the seating impact off the rack sound.
  const ramp = (t, a, b) => {
    const u = Math.max(0, Math.min(1, (t - a) / (b - a)))
    return u * u * (3 - 2 * u)
  }
  const palm = new V(),
    socket = new V(),
    seat = new V()
  function regrip(t, cycle, time) {
    const release = ramp(t, 0.03, 0.23),
      returning = ramp(t, 0.76, 0.98)
    const loose = release - returning,
      travel = ramp(t, 0.19, 0.4) - ramp(t, 0.49, 0.746)
    const open = ramp(t, 0.05, 0.29) - ramp(t, 0.74, 0.91)
    const rack = ramp(t, 0.66, 0.751) - ramp(t, 0.751, 0.832)
    const side = ramp(t, 0.25, 0.43) - ramp(t, 0.48, 0.63)
    const snap = ramp(t, 0.715, 0.758) - ramp(t, 0.758, 0.818)
    bolt.position.set(0, 0, 0)
    bolt.rotation.set(0, 0, 0)
    feed.position.set(0, 0, 0)
    feed.rotation.set(0, 0, 0)
    palm.set(6, -48, -6)
    if (index === 0) {
      // Magazine leaves the angled well before the hand moves to one side.
      feed.position.set(-126 * side, -109 * travel + 4 * snap, 26 * travel)
      socket.set(3, -80, 5).add(feed.position)
      bolt.position.z = 35 * cycle + 31 * rack
    } else if (index === 1) {
      // The six rounds remain in the cylinder frame while it swings out.
      // Rotate about the actual axle, which sits 3mm above the mesh origin.
      const angle = spin + cycle * 0.63 - (ramp(t, 0.26, 0.55) * tau) / 6
      bolt.rotation.z = angle
      bolt.position.set(-68 * open + 3 * Math.sin(angle), 3 - 3 * Math.cos(angle), 0)
      feed.rotation.copy(bolt.rotation)
      feed.position.copy(bolt.position)
      const pull = ramp(t, 0.26, 0.42) - ramp(t, 0.53, 0.712)
      feed.position.x -= 37 * side
      feed.position.z += 53 * pull
      const contact = ramp(t, 0.18, 0.286) - ramp(t, 0.695, 0.795)
      loader.visible = open > 0.08
      loader.position.copy(feed.position)
      loader.position.z -= 29 * (1 - contact)
      loader.rotation.z = 0.38 * contact
      socket.set(-8, -7, 26).add(feed.position)
    } else if (index === 2) {
      // A break-action barrel rotates about its hinge. Shells move coaxially
      // above the receiver and the palm follows the same rotated reference.
      const angle = -0.56 * open
      bolt.rotation.x = angle
      bolt.position.set(0, 2, -114)
      bolt.position.sub(seat.set(0, 2, -114).applyQuaternion(bolt.quaternion))
      feed.rotation.copy(bolt.rotation)
      const pull = ramp(t, 0.28, 0.435) - ramp(t, 0.536, 0.725)
      feed.position
        .copy(bolt.position)
        .add(seat.set(-31 * side, 0, 75 * pull).applyQuaternion(bolt.quaternion))
      palm.set(0, -6, -190).applyQuaternion(bolt.quaternion).add(bolt.position)
      socket.set(2, 18, -78).applyQuaternion(bolt.quaternion).add(feed.position)
    } else if (index === 3) {
      // One side-loading box, with the support hand clamped to the ribbed heel.
      feed.position.set(-109 * travel + 5 * snap, -68 * side, 12 * side)
      bolt.position.z = 35 * cycle + 40 * rack
      palm.set(0, 3, -201)
      socket.set(-73, -24, -98).add(feed.position)
    } else {
      // The living receiver inhales, compresses under the palm and opens.
      bolt.scale.set(
        1 + 0.23 * travel + 0.15 * cycle,
        1 + 0.18 * travel + 0.024 * Math.sin(time * 3) + 0.12 * cycle,
        1,
      )
      feed.position.y = -24 * travel
      palm.set(0, -2, -175)
      socket.set(-13, -8 + 13 * travel, -105)
    }
    support.position.copy(palm).lerp(socket, loose)
    // Sweep outboard so knuckles clear the body of the gun on the way back.
    support.position.x -= 49 * loose * (1 - loose) * 4
    support.rotation.set(
      -0.12 * loose,
      0.17 * loose - (index === 3 ? 0.51 * (1 - loose) : 0),
      (index === 2 ? 0.34 : 0.13) * loose,
    )
  }

  // Keep normals, lights and the viewmodel in a common camera basis.
  const bulb = new V()
  function illuminate() {
    const r = ctx.room(),
      l = r.b.light,
      u = material.uniforms
    const set = (uniform, x, y, z, w) => {
      bulb.set(x + r.x, y, z + r.z).applyMatrix4(ctx.camera.matrixWorldInverse)
      uniform.value.set(bulb.x, bulb.y, bulb.z, w)
    }
    const on = r.items.every((o) => o.kind !== 'switch' || o.on)
    const lit = !on ? 0 : (r.flicker || 0) > ctx.p.time && Math.sin(ctx.p.time * 28) > 0.2 ? 0.06 : 1
    set(u.ceiling, l.x, l.y, l.z, lit * (l.color === 0xffbc72 ? 0.73 : -0.61))
    set(u.shade, l.shade.x, 1.37, l.shade.z, l.shade.y * 0.85)
    set(u.glass, l.window.x, 1.53, l.window.y, l.sky ? 0.87 : 0)
    u.light.value = 0.18 + lit * 0.27 + (ctx.p.torch ? 0.216 : 0)
  }
  const shift = new V()
  let compression = 1
  const depthRatio = () => Math.tan((camera.fov * PI) / 360) / Math.tan((ctx.camera.fov * PI) / 360)
  function pose(time, step, walk, kick, cycle, load, draw, flame, swipe, reduced, distance = 3) {
    const a = ctx.p.arms,
      next = [a.index, ...a.mods, ctx.has('steel'), ctx.has('arc'), ctx.has('leech')].join(':')
    if (next !== signature) {
      index = a.index
      signature = next
      build()
    }
    const { sin, cos } = Math,
      ratio = ctx.camera.aspect,
      ease = sin(load * PI)
    const motion = reduced ? 0.15 : 1
    const breadth = Math.min(1, ratio * 1.08)
    const axe = index === 4
    const shoveTime = 1 - Math.min(1, (ctx.p.shove || 0) / 0.4)
    // Strike quickly and recover more slowly, leading with the fore-end.
    const shove =
      shoveTime < 0.36
        ? sin((PI * 0.5 * shoveTime) / 0.36) ** 2
        : cos((PI * 0.5 * (shoveTime - 0.36)) / 0.64) ** 2
    const body = ctx.motion
    const reach = body.reach
    const shoulder = axe ? 0 : (ctx.p.aim || 0) * (1 - Math.max(draw, ease, shove, reach))
    const hip = 1 - shoulder
    const lunge = sin(swipe * PI)
    const sway = motion * 0.009 * walk * hip
    const z =
      (axe ? -0.49 : -0.365) +
      0.05 * kick +
      0.045 * shoulder -
      0.058 * lunge -
      0.014 * ease -
      0.112 * shove +
      body.z +
      0.024 * reach
    // Calibrate the bore in camera space. A change of FOV scales Z, not the
    // horizontal angle. Pull the complete virtual assembly back from very close
    // surfaces along the eye rays, preserving its exact apparent silhouette.
    const scale = depthRatio()
    const zero = Math.max(2.15, distance / scale)
    compression = Math.min(1, distance / (scale * zero))
    const x =
      (index < 2 ? 0.102 : axe ? 0.168 : 0.118) * hip * breadth +
      sway * cos(step) -
      0.069 * ease -
      0.254 * lunge -
      0.194 * shove +
      body.x +
      0.053 * reach
    const atSight = axe ? 0 : (0.001 * tip.sight * (zero + z)) / (zero + z + 0.001 * tip.sightZ)
    const y =
      (axe ? -0.184 : index === 5 ? -0.114 : -0.099) * hip -
      atSight * shoulder +
      sway * sin(step * 2) +
      body.y -
      0.045 * reach +
      0.017 * kick -
      0.107 * draw +
      0.008 * ease +
      0.026 * lunge +
      0.063 * shove
    const pitch = axe ? 0.15 : Math.atan2(-y, Math.hypot(x, zero + z))
    const yaw = axe ? 0.68 * breadth : Math.atan2(x, zero + z)
    root.rotation.set(
      pitch + 0.23 * kick + 0.034 * ease - 0.35 * draw - 0.56 * lunge + 0.08 * shove,
      yaw - 0.52 * ease + 0.055 * kick + 0.49 * lunge - 0.75 * shove,
      -0.048 * hip +
        body.roll -
        0.32 * reach +
        0.06 * kick -
        0.72 * ease +
        0.31 * draw +
        0.018 * hip * walk * cos(step) * motion +
        0.18 * lunge -
        0.57 * sin(2 * swipe * PI) -
        0.68 * shove,
      'YXZ',
    )
    // The mesh origin is the grip. Pivot about the bore, including weapon roll.
    shift.set(0, axe ? 0 : muzzle.position.y * 0.001, 0).applyQuaternion(root.quaternion)
    root.position.set(x, y, z).sub(shift)
    if (index !== 4) {
      trigger.position.z = 6 * cycle
      regrip(load, cycle, time)
    }
    if (index !== 4) support.visible = !body.gesture
    freeHand.update()
    material.uniforms.flash.value = flame
    illuminate()
  }
  function origin(ejection = false) {
    const pos = ejection ? root.localToWorld(new V(24, tip.h, -54)) : muzzle.getWorldPosition(new V())
    // Match the world projection, including the wide-eye implant.
    pos.z *= depthRatio()
    return pos.multiplyScalar(compression).applyQuaternion(ctx.camera.quaternion).add(ctx.camera.position)
  }
  function render(renderer) {
    if (camera.aspect !== ctx.camera.aspect) {
      camera.aspect = ctx.camera.aspect
      camera.updateProjectionMatrix()
    }
    const saved = renderer.autoClear
    renderer.autoClear = false
    renderer.clearDepth()
    renderer.render(scene, camera)
    renderer.autoClear = saved
  }
  return {
    pose,
    render,
    origin,
    shot() {
      spin -= PI / 3
    },
    dispose() {
      clear()
      freeHand.dispose()
      material.dispose()
    },
  }
}
