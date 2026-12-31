// The tenants. Local coordinates are in metres. All parts share one skinned
// draw per tenant. Bone origins and sculpt paths use the same bind space.
import * as T from './three.mjs'

const { sin, cos, PI, abs, max, min } = Math,
  tau = PI * 2
const flesh = 0xb69275,
  bruise = 0x86615b,
  marrow = 0xeacb91,
  linen = 0xb1b69d,
  rust = 0x874a35
const blood = 0x751a1c,
  gum = 0xb74635,
  wet = 0x491721,
  pit = 0x120f13,
  brass = 0xb47f42
const lacquer = 0x612b1d,
  wire = 0x514743,
  black = 0x252027,
  iron = 0x938f78,
  oil = 0x35413d
const light = 0xffc65a,
  red = 0xff4112,
  blue = 0x90efed,
  acid = 0xbfe34f
const sides = [-1, 1]
const v = (x, y, z) => new T.Vector3(x, y, z)

// Three silhouettes per family. Clothing pigments vary with the mould, while
// wounds, bulbs and other combat cues are kept in the same colour space.
const dyes = [
  new Map([
    [flesh, 0xa58067],
    [marrow, 0xd4b27e],
    [linen, 0xaca788],
  ]),
  new Map([
    [flesh, 0x987277],
    [bruise, 0x624553],
    [marrow, 0xd8bf97],
    [linen, 0x79796a],
    [lacquer, 0x3f2c27],
    [oil, 0x394962],
    [rust, 0x795d38],
    [0x603339, 0x625140],
    [0x942a24, 0x455041],
    [0x752125, 0x302932],
    [0x324746, 0x3d3a54],
    [0x44231d, 0x253831],
  ]),
  new Map([
    [flesh, 0xb58d68],
    [bruise, 0x875143],
    [marrow, 0xd2a069],
    [linen, 0x65504a],
    [lacquer, 0x765232],
    [oil, 0x603423],
    [rust, 0x475749],
    [0x603339, 0x243538],
    [0x942a24, 0xbb5e21],
    [0x752125, 0x5b2520],
    [0x324746, 0x752522],
    [0x44231d, 0x513824],
  ]),
]

function rigBuilder(seed, mould) {
  const pos = [],
    col = [],
    indices = [],
    skin = [],
    weights = [],
    uv = [],
    joints = [],
    names = {}
  let active = 0
  const rng = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  function joint(name, x, y, z, parent = 'spine') {
    active = joints.length
    joints.push({ name, x, y, z, parent: names[parent] })
    names[name] = active
  }
  joint('spine', 0, 1, 0, null)
  const use = (name) => {
    active = names[name]
  }
  const tint = new T.Color()
  function point(x, y, z, c, shade = 1) {
    pos.push(x, y, z)
    tint.setHex(dyes[mould].get(c) ?? c).multiplyScalar(shade * (0.77 + rng() * 0.36))
    col.push(tint.r, tint.g, tint.b)
    skin.push(active, 0, 0, 0)
    weights.push(1, 0, 0, 0)
    uv.push(
      c === light || c === blue || c === red || c === acid ? 1 : 0,
      c === blood || c === gum || c === wet ? 1 : 0,
    )
    return pos.length / 3 - 1
  }
  // Parallel transport prevents flips at sharply bent joints and cord loops.
  function sweep(c, path, n = 7, square = false, axis = null) {
    let last = axis,
      first,
      lastRing
    for (let i = 0; i < path.length; i++) {
      const [x, y, z, r, d = r, paint = c] = path[i],
        a = path[max(0, i - 1)],
        b = path[min(i + 1, path.length - 1)]
      const tangent = v(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize()
      if (!last || abs(last.dot(tangent)) > 0.985) last = abs(tangent.x) < 0.89 ? v(1, 0, 0) : v(0, 0, 1)
      const side = tangent.clone().cross(last).normalize()
      last = side.clone().cross(tangent)
      const start = pos.length / 3
      if (i === 0) first = start
      lastRing = start
      for (let j = 0; j < n; j++) {
        const theta = (tau * j) / n
        const scale = square ? 1 / max(abs(cos(theta)), abs(sin(theta))) : 1
        const u = r * cos(theta) * scale,
          w = d * sin(theta) * scale
        point(x + last.x * u + side.x * w, y + last.y * u + side.y * w, z + last.z * u + side.z * w, paint)
        const h = start + j,
          k = start + ((j + 1) % n)
        if (i) indices.push(h - n, k - n, h, k - n, k, h)
      }
    }
    for (let j = 2; j < n; j++)
      indices.push(first, first + j, first + j - 1, lastRing, lastRing + j - 1, lastRing + j)
  }
  const line = (c, a, b, r, s = r, n = 6) =>
    sweep(
      c,
      [
        [...a, r],
        [...b, s],
      ],
      n,
    )
  function lobe(c, x, y, z, w, h = w, d = w, n = 9) {
    sweep(
      c,
      [-0.97, -0.68, -0.08, 0.55, 0.94].map((t) => {
        const q = Math.sqrt(1 - t * t)
        return [x, y + h * t, z, w * q, d * q]
      }),
      n,
    )
  }
  function block(c, x, y, z, w, h, d) {
    const b = min(0.012, w / 7, h / 7, d / 7)
    sweep(
      c,
      [
        [x, y - h / 2, z, w / 2 - b, d / 2 - b],
        [x, y - h / 2 + b, z, w / 2, d / 2],
        [x, y + h / 2 - b, z, w / 2, d / 2],
        [x, y + h / 2, z, w / 2 - b, d / 2 - b],
      ],
      8,
      true,
    )
  }
  function hoop(c, x, y, z, rx, ry, r, n = 17) {
    sweep(
      c,
      Array.from({ length: n + 1 }, (_, j) => [
        x + rx * cos((tau * j) / n),
        y + ry * sin((tau * j) / n),
        z,
        r,
      ]),
      5,
    )
  }
  function socket(x, y, z, r, eye = light) {
    lobe(pit, x, y, z, r * 1.32, r * 0.98, r * 0.68)
    lobe(eye, x, y, z + r * 0.48, r * 0.82, r * 0.7, r * 0.43)
    lobe(pit, x, y, z + r * 0.89, r * 0.26, r * 0.48, r * 0.09, 6)
  }
  function bite(x, y, z, w, h, count = 8) {
    lobe(pit, x, y, z, w, h, w * 0.22)
    hoop(wet, x, y, z, w, h, 0.016)
    for (const s of sides)
      for (let j = 0; j < count; j++) {
        const t = (2 * (j + 0.5)) / count - 1,
          u = Math.sqrt(1 - t * t),
          cx = x + w * t,
          cy = y + h * u * s
        line(
          j % 4 ? marrow : flesh,
          [cx, cy, z + 0.006],
          [cx - w * t * 0.09, cy - s * h * u * (0.18 + rng() * 0.52), z + w * 0.24],
          (w * 0.93) / count,
          0.001,
          5,
        )
      }
  }
  function finish() {
    const geo = new T.BufferGeometry()
    function attr(k, data, size, C = T.Float32BufferAttribute) {
      geo.setAttribute(k, new C(data, size))
    }
    attr('position', pos, 3)
    attr('color', col, 3)
    attr('uv', uv, 2)
    attr('skinIndex', skin, 4, T.Uint16BufferAttribute)
    attr('skinWeight', weights, 4)
    geo.setIndex(indices)
    geo.computeVertexNormals()
    geo.boundingSphere = new T.Sphere(v(0, 1, 0), 2.5)
    return { geo, joints }
  }
  return { joint, use, sweep, line, lobe, block, hoop, socket, bite, finish, rng, mould }
}

// The arms are hung from exposed brass hinges. Each phalanx has its own
// shaped taper, so the negative space between individual hooks stays legible.
function talon(b, x, y, z, s, scale = 1, c = flesh) {
  const { sweep, lobe } = b
  lobe(c, x, y, z, 0.065 * scale, 0.102 * scale, 0.052 * scale)
  for (let j = -2; j < 3; j++) {
    const len = (0.215 - 0.029 * abs(j)) * scale
    const bend = s * (0.015 + j * 0.035) * scale
    sweep(
      j === -2 ? bruise : c,
      [
        [x + s * j * 0.022 * scale, y - 0.028 * scale, z, 0.022 * scale],
        [x + bend, y - len * 0.63, z + 0.011 * abs(j), 0.016 * scale],
        [x + bend * 1.4, y - len, z + 0.064 * scale, 0.011 * scale, undefined, blood],
        [x + bend * 1.5, y - len * 0.87, z + 0.128 * scale, 0.001, undefined, pit],
      ],
      5,
    )
  }
}

function legs(b, width, height, c, trousers = true) {
  const { joint, sweep, lobe, block } = b
  for (const s of sides) {
    const x = s * width,
      knee = height * 0.51
    joint('thigh' + s, x, height, 0)
    sweep(
      c,
      [
        [x, height + 0.06, 0, 0.085, 0.095],
        [x, height - 0.09, 0.01, 0.102, 0.112],
        [x * 0.83, knee + 0.089, 0.05, 0.06, 0.072],
        [x * 0.95, knee, 0.065, 0.066, 0.068],
      ],
      9,
    )
    joint('shin' + s, x * 0.95, knee, 0.065, 'thigh' + s)
    sweep(
      c,
      [
        [x * 0.95, knee + 0.032, 0.062, 0.071],
        [x, knee - 0.094, 0.023, 0.069],
        [x * 1.13, 0.163, -0.024, 0.043],
        [x * 1.16, 0.082, -0.023, 0.049],
      ],
      8,
    )
    joint('foot' + s, x * 1.16, 0.082, -0.023, 'shin' + s)
    if (trousers) {
      for (let i = 0; i < 3; i++)
        lobe(black, x * 1.15, 0.118 + i * 0.027, -0.018, 0.059 - i * 0.003, 0.019, 0.057, 7)
      block(pit, x * 1.16, 0.026, 0.032, 0.123, 0.045, 0.244)
      lobe(black, x * 1.16, 0.069, 0.042, 0.071, 0.063, 0.128)
    } else {
      lobe(bruise, x * 1.16, 0.056, 0.006, 0.05, 0.05, 0.09)
      for (let j = -2; j <= 2; j++) lobe(marrow, x * 1.16 + j * 0.022, 0.024, 0.095, 0.015, 0.022, 0.056, 6)
    }
  }
}

function arms(b, w, y, len, c, coat = false) {
  const { joint, sweep, lobe, line } = b
  for (const s of sides) {
    const x = s * w,
      z = s * 0.033,
      ey = y - len * 0.51,
      hy = y - len
    joint('arm' + s, x, y, z)
    lobe(c, x, y, z, 0.088, 0.085, 0.092)
    sweep(
      c,
      [
        [x, y + 0.034, z, 0.077, 0.079],
        [x * 1.075, y - 0.079, z - 0.013, 0.088, 0.097],
        [x * 1.24, ey + 0.065, z - 0.065, coat ? 0.071 : 0.04],
        [x * 1.29, ey, z - 0.061, 0.054],
      ],
      8,
    )
    joint('elbow' + s, x * 1.29, ey, z - 0.061, 'arm' + s)
    lobe(brass, x * 1.29, ey, z - 0.061, 0.054)
    sweep(
      coat ? c : bruise,
      [
        [x * 1.29, ey + 0.025, z - 0.061, 0.05],
        [x * 1.34, ey - 0.095, z - 0.036, coat ? 0.085 : 0.063],
        [x * 1.41, hy + 0.108, z + 0.074, coat ? 0.061 : 0.031],
        [x * 1.43, hy + 0.031, z + 0.111, coat ? 0.069 : 0.04],
      ],
      9,
    )
    for (let j = 0; j < 3; j++)
      line(
        j === 1 ? iron : blood,
        [x * 1.29 + s * 0.044, ey, z - 0.054 + j * 0.025],
        [x * 1.43 + s * 0.031, hy + 0.06, z + 0.082 + j * 0.017],
        j === 1 ? 0.01 : 0.006,
      )
    joint('palm' + s, x * 1.43, hy + 0.047, z + 0.111, 'elbow' + s)
    const hooked = s === (b.mould === 1 ? -1 : 1)
    talon(b, x * 1.43, hy, z + 0.111, s, hooked ? 1.24 : 0.91)
    for (let i = -1; i <= 1; i++) {
      const a = x * 1.43 + i * 0.024
      sweep(
        i ? wet : marrow,
        [
          [a, hy + 0.052, z + 0.139, 0.006],
          [a * 1.015, hy - 0.009, z + 0.161, 0.008],
          [a, hy - 0.058, z + 0.15, 0.003],
        ],
        4,
      )
    }
  }
}

function neighbour(b) {
  const { sweep, joint, line, lobe, bite, socket, hoop, rng } = b
  legs(b, 0.106, 0.91, black)
  arms(b, 0.219, 1.39, 0.915, bruise)
  b.use('spine')
  sweep(
    linen,
    [
      [0, 0.94, 0, 0.152, 0.109],
      [0, 0.989, 0.012, 0.149, 0.125],
      [-0.044, 1.08, 0.011, 0.121, 0.103],
      [-0.029, 1.26, 0.016, 0.194, 0.149],
      [0, 1.39, 0.016, 0.232, 0.152],
      [0.035, 1.45, 0.016, 0.125, 0.1],
    ],
    13,
  )
  sweep(
    black,
    [
      [0, 0.805, 0, 0.121, 0.087],
      [0, 0.903, 0, 0.179, 0.13],
      [0, 0.966, 0, 0.17, 0.135],
    ],
    11,
  )
  sweep(
    lacquer,
    [
      [0, 0.942, 0, 0.179, 0.141],
      [0, 0.977, 0, 0.178, 0.142],
    ],
    11,
  )
  b.block(brass, -0.029, 0.96, 0.14, 0.064, 0.039, 0.014)
  joint('cage', -0.037, 1.198, 0.078)
  lobe(wet, -0.037, 1.198, 0.117, 0.133, 0.195, 0.068)
  for (let j = 0; j < 6; j++)
    for (const s of sides) {
      const y = 1.308 - j * 0.045,
        w = 0.146 - j * 0.008
      sweep(
        j === 3 ? gum : marrow,
        [
          [s * w - 0.03, y + 0.026, 0.087, 0.022],
          [s * w * 0.72 - 0.034, y, 0.163, 0.017],
          [s * w * 0.34 - 0.037, y - 0.016, 0.183, 0.014],
          [s * w * 0.19 - 0.038, y + 0.012, 0.192, 0.003],
        ],
        6,
      )
    }
  b.use('spine')
  sweep(bruise, [
    [0, 1.38, 0, 0.092],
    [0.036, 1.506, 0.067, 0.082],
    [0.058, 1.575, 0.134, 0.072],
  ])
  joint('head', 0.05, 1.525, 0.09)
  // The slack jaw hangs below an undersized skull. Rusted staples fix it open.
  sweep(
    flesh,
    [
      [0.037, 1.386, 0.213, 0.059, 0.052],
      [0.052, 1.451, 0.171, 0.091, 0.089],
      [0.057, 1.586, 0.154, 0.122, 0.116],
      [0.064, 1.67, 0.148, 0.114, 0.123],
      [0.068, 1.736, 0.138, 0.091, 0.094],
      [0.073, 1.768, 0.13, 0.047, 0.059],
    ],
    13,
  )
  bite(0.051, 1.476, 0.254, 0.071, 0.093, 7)
  joint('tongue', 0.049, 1.407, 0.275, 'head')
  sweep(
    gum,
    [
      [0.048, 1.41, 0.267, 0.034],
      [0.051, 1.385, 0.298, 0.028],
      [0.033, 1.341, 0.29, 0.02],
      [0.014, 1.314, 0.26, 0.008],
    ],
    7,
  )
  b.use('head')
  for (const s of sides) {
    if (s > 0) socket(0.106, 1.632, 0.255, 0.032)
    else {
      lobe(pit, 0.006, 1.593, 0.254, 0.038, 0.046, 0.011)
      for (let j = 0; j < 4; j++)
        line(brass, [-0.026, 1.56 + j * 0.018, 0.259], [0.032, 1.573 + j * 0.018, 0.272], 0.0028)
      sweep(wet, [
        [0.013, 1.586, 0.268, 0.008],
        [-0.009, 1.54, 0.268, 0.005],
        [-0.028, 1.454, 0.254, 0.003],
      ])
    }
    line(bruise, [0.056 + s * 0.012, 1.64, 0.27], [0.065 + s * 0.094, 1.637 + s * 0.045, 0.216], 0.012, 0.014)
    lobe(bruise, 0.055 + s * 0.121, 1.582, 0.151, 0.023, 0.043, 0.018)
    for (let j = 0; j < 4; j++)
      line(
        brass,
        [0.052 + s * 0.061, 1.41 + j * 0.034, 0.266],
        [0.051 + s * 0.091, 1.429 + j * 0.034, 0.203],
        0.006,
      )
  }
  line(flesh, [0.055, 1.63, 0.252], [0.049, 1.564, 0.286], 0.015, 0.024)
  for (let j = 0; j < 20; j++) {
    const a = rng() * 4 - 0.45,
      x = 0.065 + cos(a) * 0.092,
      z = 0.145 - sin(a) * 0.097
    sweep(
      pit,
      [
        [x, 1.686, z, 0.007],
        [x + cos(a) * 0.03, 1.687 + rng() * 0.072, z - 0.023, 0.005],
        [x + 0.05, 1.592 - rng() * 0.105, z - 0.037, 0.002],
      ],
      4,
    )
  }
  hoop(brass, -0.065, 1.535, 0.16, 0.023, 0.039, 0.005)
}

function resident(b) {
  const { joint, use, sweep, line, lobe, rng, hoop } = b
  legs(b, 0.079, 1.01, bruise, false)
  arms(b, 0.177, 1.582, 1.08, linen, true)
  use('spine')
  sweep(
    0x77776a,
    [
      [0, 0.53, 0, 0.224, 0.16],
      [0, 1.083, 0, 0.147, 0.118],
      [0, 1.24, 0, 0.084, 0.091],
      [0, 1.51, 0, 0.185, 0.151],
      [0, 1.582, 0, 0.211, 0.115],
      [0, 1.635, 0, 0.062, 0.085],
    ],
    12,
  )
  for (let i = 0; i < 22; i++) {
    const a = (tau * i) / 22
    sweep(
      i % 4 ? linen : bruise,
      [
        [0.102 * cos(a), 1.292, 0.09 * sin(a), 0.032],
        [0.157 * cos(a), 1.042, 0.117 * sin(a), 0.032],
        [0.22 * cos(a), 0.561, 0.167 * sin(a), 0.025],
        [0.247 * cos(a), 0.17 + rng() * 0.325, 0.211 * sin(a), 0.003],
      ],
      5,
    )
  }
  joint('head', 0, 1.602, 0.031)
  lobe(black, 0, 1.782, 0, 0.157, 0.214, 0.165)
  sweep(
    0xe8e2c7,
    [
      [0, 1.58, 0.166, 0.045, 0.034],
      [0, 1.732, 0.139, 0.116, 0.063],
      [0, 1.851, 0.116, 0.134, 0.087],
      [0, 1.931, 0.102, 0.079, 0.04],
    ],
    13,
  )
  for (const s of sides) {
    line(pit, [s * 0.098, 1.809, 0.17], [s * 0.016, 1.797, 0.207], 0.014, 0.009)
    for (let i = 0; i < 5; i++) {
      const x = s * (0.022 + 0.014 * i)
      line(blood, [x, 1.809, 0.21 - 0.005 * i], [x, 1.784 - rng() * 0.122, 0.208 - 0.005 * i], 0.006, 0.002)
    }
  }
  line(marrow, [0, 1.826, 0.198], [0, 1.719, 0.222], 0.008, 0.021)
  line(wet, [-0.041, 1.676, 0.195], [0.045, 1.69, 0.196], 0.007)
  for (let i = 0; i < 5; i++)
    line(wire, [-0.035 + i * 0.016, 1.69, 0.203], [-0.026 + i * 0.016, 1.67, 0.203], 0.003)
  hoop(brass, 0, 1.792, -0.068, 0.272, 0.267, 0.01)
  for (let i = 0; i < 17; i++) {
    const a = -0.32 + (3.82 * i) / 16,
      r = 0.277 + (i % 2) * 0.075
    line(
      iron,
      [cos(a) * 0.11, 1.78 + sin(a) * 0.13, 0],
      [cos(a) * r, 1.78 + sin(a) * r, -0.093],
      0.005,
      0.002,
    )
    lobe(i % 2 ? blood : red, cos(a) * r, 1.78 + sin(a) * r, -0.093, 0.013)
  }
}

function crawlerLegs(b, y, w, n = 3, c = rust) {
  const { joint, sweep, lobe } = b
  for (const s of sides)
    for (let j = 0; j < n; j++) {
      const z = (j - (n - 1) / 2) * 0.175,
        x = w * s
      joint('pin' + s + ':' + j, x, y, z)
      sweep(
        c,
        [
          [x, y, z, 0.046],
          [x * 1.76, y + 0.088, z * 1.49, 0.041],
          [x * 2.24, y + 0.132, z * 1.86, 0.028],
        ],
        7,
      )
      lobe(gum, x * 2.24, y + 0.132, z * 1.86, 0.034)
      joint('knee' + s + ':' + j, x * 2.24, y + 0.132, z * 1.86, 'pin' + s + ':' + j)
      sweep(
        black,
        [
          [x * 2.24, y + 0.132, z * 1.86, 0.029],
          [x * 2.74, y * 0.47, z * 2.05, 0.017],
          [x * 2.61, 0.045, z * 2.37, 0.013],
          [x * 2.25, 0.005, z * 2.38, 0.002],
        ],
        6,
      )
    }
}
function beetle(b) {
  const { joint, lobe, sweep, line, socket, bite } = b
  for (let j = 0; j < 7; j++) {
    const d = 0.21 - 0.009 * j
    lobe(j % 2 ? 0x5b2e20 : 0x44231d, 0, 0.234, 0.157 - j * 0.079, d, d * 0.84, 0.148, 12)
    line(rust, [-d * 0.65, 0.336, 0.157 - j * 0.079], [d * 0.65, 0.336, 0.157 - j * 0.079], 0.011)
  }
  crawlerLegs(b, 0.203, 0.164, 4)
  joint('head', 0, 0.223, 0.197)
  lobe(rust, 0, 0.214, 0.284, 0.158, 0.131, 0.125)
  for (const s of sides) {
    b.use('head')
    socket(s * 0.098, 0.25, 0.359, 0.05, red)
    sweep(marrow, [
      [s * 0.096, 0.205, 0.363, 0.044],
      [s * 0.137, 0.125, 0.438, 0.029],
      [s * 0.059, 0.102, 0.474, 0.001],
    ])
    joint('antenna' + s, s * 0.069, 0.311, 0.325, 'head')
    sweep(
      wire,
      [
        [s * 0.069, 0.311, 0.325, 0.016],
        [s * 0.147, 0.455, 0.392, 0.012],
        [s * 0.324, 0.546, 0.526, 0.007],
        [s * 0.352, 0.511, 0.724, 0.003],
      ],
      5,
    )
  }
  b.use('head')
  bite(0, 0.172, 0.407, 0.069, 0.05, 5)
}
function receiver(b) {
  const { joint, sweep, block, lobe, line, socket } = b
  crawlerLegs(b, 0.467, 0.174, 3, iron)
  joint('head', 0, 0.563, 0)
  block(lacquer, 0, 0.712, 0, 0.696, 0.474, 0.411)
  block(iron, 0, 0.712, 0.211, 0.661, 0.443, 0.028)
  block(black, -0.061, 0.712, 0.222, 0.51, 0.411, 0.035)
  block(0x324746, -0.061, 0.712, 0.241, 0.464, 0.354, 0.046)
  joint('pupil', -0.061, 0.712, 0.256, 'head')
  socket(-0.061, 0.712, 0.256, 0.135, blue)
  b.use('head')
  for (let j = -7; j <= 7; j++)
    line(j % 2 ? oil : iron, [-0.269, 0.714 + j * 0.02, 0.265], [0.151, 0.714 + j * 0.02, 0.265], 0.0034)
  for (let j = 0; j < 2; j++)
    line(wire, [0.254, 0.849 - j * 0.098, 0.228], [0.254, 0.849 - j * 0.098, 0.269], 0.041, 0.039, 12)
  for (let j = 0; j < 8; j++) block(pit, 0.254, 0.55 + j * 0.018, 0.227, 0.095, 0.007, 0.009)
  line(red, [0.25, 0.712, 0.224], [0.25, 0.712, 0.231], 0.01)
  for (const s of sides) {
    line(iron, [s * 0.025, 0.944, -0.042], [s * 0.259, 1.34 + s * 0.117, -0.123], 0.007, 0.004)
    lobe(brass, s * 0.259, 1.34 + s * 0.117, -0.123, 0.01)
    sweep(black, [
      [s * 0.206, 0.53, -0.184, 0.011],
      [s * 0.243, 0.138, -0.377, 0.011],
      [s * 0.048, 0.056, -0.47, 0.011],
      [s * 0.32, 0.035, -0.574, 0.011],
    ])
  }
  for (let i = 0; i < 8; i++)
    sweep(
      i % 2 ? wet : blood,
      [
        [(i - 3.5) * 0.054, 0.521, 0.152, 0.026],
        [(i - 3) * 0.045, 0.421, 0.169, 0.02],
        [(i - 3.5) * 0.036, 0.224 + (i % 3) * 0.04, 0.121, 0.008],
      ],
      6,
    )
}
function chair(b) {
  const { joint, sweep, line, block, lobe, bite } = b
  block(lacquer, 0, 0.447, 0, 0.49, 0.082, 0.468)
  block(0x663736, 0, 0.51, 0, 0.468, 0.075, 0.447)
  for (const s of sides)
    for (let i = 0; i < 2; i++) {
      const x = s * 0.202,
        z = i ? 0.179 : -0.179
      joint('pin' + s + ':' + i, x, 0.431, z)
      sweep(
        lacquer,
        [
          [x, 0.455, z, 0.036],
          [x, 0.365, z, 0.024],
          [x * 1.16, 0.242, z * 1.12, 0.033],
          [x * 1.21, 0.033, z * 1.29, 0.022],
        ],
        8,
        true,
      )
      line(marrow, [x * 1.21, 0.052, z * 1.29], [x, 0.009, z * 1.53], 0.024, 0.002)
    }
  joint('head', 0, 0.494, -0.19)
  for (const s of sides) {
    sweep(lacquer, [
      [s * 0.207, 0.417, -0.188, 0.028],
      [s * 0.221, 0.791, -0.231, 0.028],
      [s * 0.218, 1.075, -0.26, 0.034],
    ])
    lobe(brass, s * 0.218, 1.075, -0.26, 0.041)
  }
  for (let j = -3; j <= 3; j++)
    line(lacquer, [j * 0.054, 0.531, -0.198], [j * 0.062, 0.934, -0.248], 0.023, 0.016)
  block(lacquer, 0, 0.985, -0.25, 0.435, 0.137, 0.053)
  lobe(0x79322e, 0, 0.785, -0.165, 0.202, 0.219, 0.066)
  bite(0, 0.782, -0.119, 0.151, 0.17, 11)
  joint('tongue', 0, 0.644, -0.118, 'head')
  sweep(gum, [
    [0, 0.644, -0.118, 0.048],
    [0, 0.571, 0.026, 0.041],
    [0.045, 0.562, 0.177, 0.037],
    [0.082, 0.478, 0.285, 0.022],
    [0.058, 0.375, 0.298, 0.004],
  ])
}
function gasman(b) {
  const { joint, use, sweep, line, lobe, socket, hoop } = b
  legs(b, 0.134, 0.814, oil)
  arms(b, 0.247, 1.363, 0.63, oil, true)
  use('spine')
  sweep(
    oil,
    [
      [0, 0.567, 0, 0.284, 0.208],
      [0, 0.899, 0, 0.245, 0.222],
      [0, 1.013, 0, 0.22, 0.175],
      [0, 1.287, 0.01, 0.281, 0.206],
      [0, 1.375, 0, 0.265, 0.16],
      [0, 1.447, 0.032, 0.105, 0.082],
    ],
    12,
  )
  for (const s of sides) {
    sweep(
      rust,
      [
        [s * 0.169, 0.777, -0.206, 0.072],
        [s * 0.169, 0.853, -0.206, 0.117],
        [s * 0.169, 1.41, -0.206, 0.117],
        [s * 0.169, 1.492, -0.206, 0.068],
        [s * 0.169, 1.516, -0.206, 0.035],
      ],
      11,
    )
    line(brass, [s * 0.173, 1.486, -0.203], [s * 0.173, 1.564, -0.203], 0.032)
    line(black, [s * 0.174, 1.401, 0.127], [-s * 0.122, 0.884, 0.204], 0.027)
    for (let j = 0; j < 3; j++)
      line(iron, [s * 0.167, 0.851 + j * 0.247, -0.21], [s * 0.167, 0.88 + j * 0.247, -0.21], 0.12, 0.12, 10)
  }
  joint('head', 0, 1.421, 0.047)
  lobe(0x6e7358, 0, 1.57, 0.113, 0.145, 0.191, 0.155, 13)
  for (const s of sides) {
    socket(0.066 * s, 1.601, 0.247, 0.052, 0x91b447)
    hoop(iron, 0.066 * s, 1.601, 0.27, 0.063, 0.058, 0.009)
  }
  line(black, [0, 1.516, 0.225], [0, 1.457, 0.31], 0.079, 0.071, 10)
  line(brass, [0, 1.457, 0.304], [0, 1.446, 0.334], 0.063, 0.061, 11)
  line(pit, [0, 1.448, 0.331], [0, 1.443, 0.344], 0.051, 0.049, 11)
  for (let j = 0; j <= 18; j++) {
    const t = (PI * j) / 18
    lobe(
      j % 2 ? wire : pit,
      0.288 * sin(t * 0.745),
      1.481 - 0.364 * sin(t),
      0.222 * cos(t),
      0.038,
      0.041,
      0.037,
      6,
    )
  }
}
function moth(b) {
  const { joint, lobe, sweep, line, socket, hoop } = b
  for (let j = 0; j < 8; j++)
    lobe(
      j % 2 ? iron : bruise,
      0,
      1.388 - j * 0.05,
      -j * 0.013,
      0.104 - 0.008 * j,
      0.083,
      0.094 - j * 0.006,
      7,
    )
  for (const s of sides) {
    joint('wing' + s, s * 0.061, 1.374, 0)
    sweep(
      0x942a24,
      [
        [s * 0.025, 1.329, 0, 0.081, 0.017],
        [s * 0.168, 1.37, -0.035, 0.191, 0.025],
        [s * 0.356, 1.434, -0.067, 0.201, 0.018],
        [s * 0.481, 1.533, -0.114, 0.122, 0.012],
        [s * 0.627, 1.714, -0.153, 0.007, 0.006],
      ],
      9,
      false,
      v(0, 1, 0),
    )
    sweep(
      0x752125,
      [
        [s * 0.039, 1.214, 0, 0.06, 0.025],
        [s * 0.194, 1.144, -0.028, 0.119, 0.031],
        [s * 0.257, 1.046, -0.053, 0.115, 0.013],
        [s * 0.361, 0.836, -0.092, 0.003, 0.005],
      ],
      8,
      false,
      v(0, 1, 0),
    )
    for (let j = 0; j < 3; j++)
      hoop(j % 2 ? brass : marrow, s * (0.184 + j * 0.059), 1.145 - j * 0.063, -0.024, 0.035, 0.038, 0.008, 6)
    for (let j = 0; j < 5; j++)
      line(
        j % 2 ? marrow : brass,
        [s * 0.074, 1.361, 0.026],
        [s * (0.32 + j * 0.053), 1.247 + j * 0.104, -0.08],
        0.009,
        0.003,
      )
    hoop(brass, s * 0.33, 1.45, -0.036, 0.1, 0.114, 0.014, 9)
    socket(s * 0.33, 1.45, -0.03, 0.069, light)
    for (let j = 0; j < 3; j++)
      sweep(
        wire,
        [
          [s * 0.037, 1.286 + j * 0.038, 0.058, 0.013],
          [s * 0.136, 1.253 + j * 0.05, 0.148, 0.008],
          [s * 0.233, 1.087 + j * 0.096, 0.166, 0.002],
        ],
        5,
      )
  }
  joint('head', 0, 1.365, 0.05)
  lobe(linen, 0, 1.389, 0.062, 0.116, 0.105, 0.111)
  for (const s of sides) {
    socket(s * 0.059, 1.413, 0.148, 0.044, red)
    line(iron, [s * 0.033, 1.459, 0.099], [s * 0.137, 1.697, 0.147], 0.011, 0.002)
  }
  sweep(marrow, [
    [0, 1.357, 0.147, 0.022],
    [0, 1.273, 0.205, 0.016],
    [0, 1.177, 0.268, 0.002],
  ])
}

function operator(b) {
  const { use, joint, sweep, lobe, hoop, block, line, socket } = b
  legs(b, 0.094, 0.87, black)
  arms(b, 0.2, 1.36, 0.72, 0x633641, true)
  use('spine')
  sweep(
    0x603339,
    [
      [0, 0.454, 0, 0.224, 0.18],
      [0, 0.861, 0, 0.18, 0.164],
      [0, 1.032, 0, 0.13, 0.115],
      [0, 1.268, 0.01, 0.191, 0.154],
      [0, 1.368, 0, 0.208, 0.124],
      [0, 1.43, 0.017, 0.072, 0.069],
    ],
    12,
  )
  for (let j = 0; j < 6; j++) lobe(brass, 0.016, 0.98 + j * 0.07, 0.131 + 0.038 * sin(j * 0.69), 0.013)
  joint('head', 0, 1.398, 0.035)
  block(0x321d22, 0, 1.59, 0, 0.347, 0.364, 0.193)
  line(brass, [0, 1.59, 0.094], [0, 1.59, 0.131], 0.167, 0.163, 20)
  line(black, [0, 1.59, 0.131], [0, 1.59, 0.143], 0.148, 0.145, 20)
  socket(0, 1.59, 0.151, 0.065, red)
  joint('dial', 0, 1.59, 0.14, 'head')
  for (let j = 0; j < 10; j++) {
    const a = (tau * j) / 11
    hoop(marrow, 0.116 * cos(a), 1.59 + 0.116 * sin(a), 0.146, 0.023, 0.023, 0.004, 10)
  }
  joint('handset', 0, 1.831, 0, 'head')
  sweep(
    black,
    [
      [-0.274, 1.732, 0.043, 0.056],
      [-0.223, 1.811, 0.013, 0.046],
      [0, 1.831, 0, 0.038],
      [0.211, 1.811, 0.012, 0.046],
      [0.274, 1.732, 0.043, 0.056],
    ],
    9,
  )
  for (const s of sides) {
    line(black, [s * 0.25, 1.775, 0.049], [s * 0.251, 1.747, 0.147], 0.076, 0.096, 14)
    line(iron, [s * 0.25, 1.747, 0.147], [s * 0.251, 1.744, 0.157], 0.071, 0.069, 13)
    for (let i = 0; i < 9; i++)
      lobe(
        pit,
        s * 0.25 + 0.04 * cos((i * tau) / 9),
        1.744 + 0.04 * sin((i * tau) / 9),
        0.159,
        0.008,
        0.008,
        0.003,
        5,
      )
  }
  sweep(
    pit,
    Array.from({ length: 113 }, (_, i) => {
      const t = i / 112
      return [
        0.243 - 0.516 * t + 0.022 * cos(i * 1.56),
        1.716 - 0.82 * sin(PI * t),
        0.158 + 0.089 * sin(PI * t) + 0.023 * sin(i * 1.56),
        0.009,
      ]
    }),
    5,
  )
}
function caretaker(b) {
  const { joint, use, line, sweep, block, lobe, bite, socket } = b
  legs(b, 0.164, 0.769, bruise, false)
  arms(b, 0.332, 1.516, 0.927, rust)
  use('spine')
  block(0x8a947b, 0, 1.219, -0.071, 0.638, 1.214, 0.42)
  for (let j = 0; j < 8; j++) block(black, -0.21 + j * 0.06, 1.297, -0.296, 0.026, 0.923, 0.052)
  block(0xb9c2ac, 0, 1.004, 0.186, 0.631, 0.78, 0.13)
  for (let i = 0; i < 4; i++) block(black, 0, 0.684 + 0.027 * i, 0.253, 0.45, 0.013, 0.014)
  line(iron, [-0.239, 1.061, 0.286], [-0.239, 1.31, 0.286], 0.016)
  for (const s of sides) {
    for (let j = 0; j < 5; j++)
      sweep(
        j % 2 ? wet : bruise,
        [
          [s * (0.041 + j * 0.048), 0.63, 0.193, 0.037],
          [s * (0.005 + j * 0.05), 0.481, 0.225, 0.031],
          [s * (0.048 + j * 0.034), 0.391 - (j % 3) * 0.056, 0.156, 0.007],
        ],
        6,
      )
    line(wire, [s * 0.243, 0.786, 0.233], [s * 0.249, 1.395, 0.233], 0.012)
  }
  joint('head', 0, 1.435, 0.078)
  lobe(blood, 0, 1.593, 0.137, 0.26, 0.23, 0.158)
  bite(0, 1.572, 0.285, 0.19, 0.114, 12)
  for (let j = -2; j <= 2; j++) socket(j * 0.087, 1.724 - abs(j) * 0.018, 0.255, j === 0 ? 0.053 : 0.034, red)
  joint('door', 0.321, 1.625, 0.239)
  block(linen, 0, 1.618, 0.347, 0.642, 0.428, 0.092)
  line(iron, [-0.257, 1.454, 0.407], [-0.257, 1.617, 0.407], 0.015)
  for (let j = 0; j < 4; j++) block(brass, 0.082 + j * 0.049, 1.731, 0.395, 0.032, 0.052, 0.009)
}

function hour(b) {
  const { joint, sweep, line, lobe, hoop, socket, bite, rng } = b
  // A body suspended from a clock. Its counterweight is a second mouth.
  sweep(
    blood,
    [
      [0, 0.218, 0, 0.072],
      [0, 0.433, 0.018, 0.186, 0.091],
      [0, 1.16, 0, 0.17, 0.133],
      [0, 1.264, 0, 0.244, 0.162],
    ],
    10,
  )
  for (let i = -5; i <= 5; i++)
    sweep(
      i % 2 ? wire : bruise,
      [
        [i * 0.034, 1.266, 0.085, 0.023],
        [i * 0.089, 0.758, -0.021, 0.021],
        [i * 0.067, 0.376 + rng() * 0.311, 0.061, 0.016],
        [i * 0.097, rng() * 0.287, 0.028, 0.005],
      ],
      5,
    )
  for (let i = 0; i < 5; i++) hoop(marrow, 0, 0.479 + i * 0.092, 0.117, 0.182, 0.049, 0.017, 12)
  bite(0, 0.507, 0.17, 0.134, 0.211, 7)
  joint('head', 0, 1.411, 0)
  line(lacquer, [0, 1.431, -0.21], [0, 1.431, 0.047], 0.466, 0.482, 36)
  line(linen, [0, 1.431, 0.047], [0, 1.431, 0.066], 0.447, 0.442, 36)
  hoop(brass, 0, 1.431, 0.068, 0.466, 0.466, 0.021, 30)
  for (let j = 0; j < 60; j++) {
    const a = (j * tau) / 60,
      r = j % 5 ? 0.397 : 0.338
    line(
      j % 5 ? wire : pit,
      [r * sin(a), 1.431 + r * cos(a), 0.069],
      [0.429 * sin(a), 1.431 + 0.429 * cos(a), 0.069],
      j % 5 ? 0.004 : 0.016,
    )
  }
  socket(0, 1.431, 0.124, 0.207, light)
  hoop(wet, 0, 1.431, 0.106, 0.27, 0.205, 0.026, 20)
  for (let j = 0; j < 2; j++) {
    joint('needle' + j, 0, 1.431, 0.308, 'head')
    line(
      j ? red : pit,
      [0, 1.285, 0.308 + j * 0.019],
      [0, j ? 1.853 : 1.752, 0.308 + j * 0.019],
      j ? 0.012 : 0.023,
      0.006,
    )
  }
  for (let j = 0; j < 8; j++) {
    const a = ((j + 0.5) * tau) / 8,
      x = sin(a),
      y = cos(a),
      s = x > 0 ? 1 : -1
    joint('reach' + j, x * 0.364, 1.431 + y * 0.364, -0.122)
    sweep(
      j % 2 ? bruise : flesh,
      [
        [x * 0.346, 1.431 + y * 0.346, -0.114, 0.044],
        [x * 0.511, 1.431 + y * 0.509, -0.145, 0.076],
        [x * 0.666, 1.431 + y * 0.685, -0.166, 0.04],
        [x * 0.619, 1.431 + y * 0.782, 0.109, 0.056],
        [x * 0.547, 1.431 + y * 0.811, 0.211, 0.032],
      ],
      8,
    )
    joint('fist' + j, x * 0.547, 1.431 + y * 0.811, 0.211, 'reach' + j)
    talon(b, x * 0.547, 1.431 + y * 0.811, 0.211, s, 1.17, j % 3 ? flesh : bruise)
  }
}
// Familiar pieces of the apartment survive in the wrong places. These are
// baked into the same skin as the host, including moving cuffs and hardware.
function oddments(b, type) {
  const { use, joint, sweep, line, block, lobe, socket, bite, hoop, mould: m, rng } = b
  const brassKey = (x, y, z, scale) => {
    hoop(brass, x, y, z, 0.026 * scale, 0.034 * scale, 0.007 * scale, 9)
    line(brass, [x, y - 0.032 * scale, z], [x, y - 0.147 * scale, z], 0.008 * scale)
    for (const i of [0, 1])
      block(iron, x + 0.015 * scale, y - (0.127 - i * 0.025) * scale, z, 0.036 * scale, 0.014, 0.019)
  }
  const valve = (x, y, z, r) => {
    hoop(gum, x, y, z, r, r, 0.014, 12)
    for (let i = 0; i < 4; i++) {
      const a = (tau * i) / 4
      line(rust, [x, y, z], [x + cos(a) * r, y + sin(a) * r, z], 0.009)
    }
    line(brass, [x, y, z - 0.062], [x, y, z + 0.018], 0.018)
  }
  // Apartment keys, bottle lenses and old porcelain fuses.
  if (type === 0) {
    use('head')
    for (const s of sides) {
      sweep(
        bruise,
        [
          [0.052 + s * 0.086, 1.603, 0.228, 0.014],
          [0.055 + s * 0.103, 1.553, 0.226, 0.023],
          [0.058 + s * 0.079, 1.461, 0.212, 0.004],
        ],
        6,
      )
      for (let i = 0; i < 4; i++) {
        const y = 1.586 - i * 0.022
        line(wet, [0.048 + s * 0.069, y, 0.254], [0.051 + s * 0.096, y + 0.012, 0.225], 0.0028)
      }
    }
    if (m === 0) {
      // Cracked thick bottle lens and an exposed mains lead behind the ear.
      hoop(iron, 0.106, 1.632, 0.288, 0.056, 0.051, 0.005)
      line(brass, [0.163, 1.637, 0.285], [0.187, 1.632, 0.158], 0.005)
      sweep(
        pit,
        [
          [0.183, 1.601, 0.16, 0.009],
          [0.279, 1.535, 0.169, 0.009],
          [0.274, 1.39, 0.185, 0.01],
          [0.204, 1.309, 0.143, 0.011],
          [0.174, 1.393, 0.102, 0.004],
        ],
        5,
      )
    }
    if (m === 1) {
      // A second face pulls the collar down on one side.
      use('spine')
      sweep(
        wet,
        [
          [-0.162, 1.357, 0, 0.103],
          [-0.27, 1.493, 0.012, 0.081],
          [-0.265, 1.569, 0.02, 0.062],
        ],
        9,
      )
      joint('twin', -0.263, 1.489, 0.02)
      lobe(bruise, -0.265, 1.572, 0.029, 0.115, 0.163, 0.118, 11)
      lobe(flesh, -0.247, 1.57, 0.091, 0.101, 0.142, 0.088, 10)
      bite(-0.247, 1.502, 0.167, 0.051, 0.063, 5)
      for (const s of sides) socket(-0.25 + s * 0.038, 1.615, 0.17, 0.023, red)
      for (let i = 0; i < 10; i++) {
        const x = -0.26 + 0.045 * cos(i * 0.6)
        sweep(
          pit,
          [
            [x, 1.673, 0.048, 0.01],
            [x - 0.083, 1.714 + rng() * 0.063, 0.022, 0.007],
            [x - 0.126, 1.493 - rng() * 0.086, -0.04, 0.003],
          ],
          4,
        )
      }
    }
    if (m === 2) {
      // A ring of porcelain fuses grows out of a sleeve of mains wire.
      for (let j = 0; j < 5; j++) {
        const a = 0.31 + j * 0.606
        const x = cos(a),
          y = sin(a)
        line(
          iron,
          [0.067 + x * 0.084, 1.657 + y * 0.075, 0.149],
          [0.067 + x * 0.239, 1.657 + y * 0.233, 0.156],
          0.014,
        )
        for (let i = 0; i < 3; i++) {
          const r = 0.158 + 0.03 * i
          lobe(i === 2 ? brass : linen, 0.067 + x * r, 1.657 + y * r, 0.152, 0.035, 0.028, 0.03, 7)
        }
      }
      joint('tassel', -0.066, 1.53, 0.18, 'head')
      for (let i = -1; i <= 1; i++)
        brassKey(-0.061 + i * 0.031, 1.517 - abs(i) * 0.024, 0.185 + i * 0.018, 0.82 + i * 0.28)
    }
  }
  if (type === 1) {
    use('spine')
    if (m === 1) {
      // The back opens along a rusted zipper, with larvae under the flaps.
      for (let i = 0; i < 7; i++) {
        const x = i % 2 ? 0.034 : -0.045,
          z = 0.127 - i * 0.071
        lobe(linen, x, 0.393 - i * 0.006, z, 0.071, 0.099, 0.065)
        socket(x, 0.447 - i * 0.006, z + 0.042, 0.023, red)
      }
    }
    for (const s of sides) {
      for (let j = 0; j < 6; j++) {
        const z = 0.155 - j * 0.081,
          r = 0.213 - j * 0.009
        sweep(
          m === 1 ? marrow : brass,
          [
            [s * r * 0.24, 0.342, z + 0.02, 0.007],
            [s * r * 0.6, 0.374 - j * 0.006, z, 0.008],
            [s * r, 0.267, z - 0.025, 0.003],
          ],
          4,
        )
      }
      if (m === 2) {
        sweep(
          rust,
          [
            [s * 0.08, 0.34, 0.081, 0.066],
            [s * 0.21, 0.473, -0.057, 0.076],
            [s * 0.308, 0.621, 0.005, 0.042],
            [s * 0.287, 0.702, 0.16, 0.006],
          ],
          7,
        )
        use('head')
        sweep(
          iron,
          [
            [s * 0.117, 0.203, 0.303, 0.04],
            [s * 0.19, 0.217, 0.441, 0.039],
            [s * 0.137, 0.344, 0.516, 0.005],
          ],
          6,
        )
        use('spine')
      }
    }
  }
  if (type === 2) {
    use('head')
    if (m === 1) {
      // Two little key racks hanging on either side of the face. The racks
      // lag the wearer's head, but stop dead when the player sees her.
      for (const s of sides) {
        use('head')
        sweep(
          brass,
          [
            [s * 0.18, 1.941, -0.059, 0.012],
            [s * 0.289, 1.902, -0.059, 0.016],
            [s * 0.478, 1.841, -0.029, 0.009],
          ],
          6,
        )
        joint('keys' + s, s * 0.349, 1.88, -0.053, 'head')
        for (let i = 0; i < 4; i++) {
          const x = s * (0.261 + i * 0.069),
            y = 1.459 - i * 0.113
          line(iron, [x, 1.909 - i * 0.023, -0.059], [x, y, 0.087], 0.005)
          lobe(blood, x, y, 0.09, 0.033, 0.032, 0.031, 6)
          brassKey(x, y - 0.034, 0.09, 1.17)
        }
      }
      use('head')
    } else if (m === 2) {
      for (let i = 0; i < 15; i++) {
        const a = (i / 14) * PI
        const x = cos(a) * 0.247,
          y = 1.78 + sin(a) * 0.253
        lobe(blood, x, y, -0.01, 0.059, 0.074, 0.04, 7)
        socket(x, y, 0.022, 0.026, light)
      }
    }
    for (const s of sides) {
      for (let j = 0; j < 11; j++) {
        const x = s * (0.073 + j * 0.007)
        sweep(
          m === 1 ? pit : linen,
          [
            [x, 1.904, 0.088, 0.016],
            [x * 1.19, 1.837, 0.101, 0.017],
            [x * 1.41, 1.585, 0.076, 0.012],
            [x * 1.67, 1.361 - rng() * 0.36, 0.041, 0.003],
          ],
          5,
        )
      }
    }
  }
  if (type === 3) {
    use('head')
    if (m === 1) {
      for (const s of sides) {
        hoop(iron, s * 0.189, 1.095, 0.047, 0.2, 0.157, 0.009)
        hoop(brass, s * 0.189, 1.095, 0.047, 0.178, 0.134, 0.005)
      }
    }
    for (let j = 0; j < 7; j++) {
      const a = (j * tau) / 7,
        x = -0.061 + cos(a) * 0.161,
        y = 0.713 + sin(a) * 0.136
      sweep(
        pit,
        [
          [x, y, 0.269, 0.007],
          [x + cos(a - 0.24) * 0.044, y + sin(a - 0.24) * 0.026, 0.269, 0.004],
          [x + cos(a) * 0.066, y + sin(a) * 0.04, 0.268, 0.002],
        ],
        4,
      )
      if (m === 2) {
        sweep(
          marrow,
          [
            [x, y, 0.277, 0.025],
            [x, y, 0.339, 0.017],
            [x - 0.054 * cos(a), y - 0.055 * sin(a), 0.378, 0.001],
          ],
          6,
        )
      }
    }
  }
  if (type === 4) {
    use('head')
    for (const s of sides) {
      if (m === 1) {
        sweep(
          lacquer,
          [
            [s * 0.21, 0.834, -0.197, 0.025],
            [s * 0.278, 0.731, 0.169, 0.036],
            [s * 0.291, 0.715, 0.264, 0.026],
          ],
          7,
        )
        line(iron, [s * 0.27, 0.51, 0.169], [s * 0.278, 0.744, 0.169], 0.019)
        talon(b, s * 0.29, 0.675, 0.257, s, 0.76, bruise)
      } else if (m === 2) {
        line(brass, [s * 0.192, 1.042, -0.253], [s * 0.193, 1.241, -0.19], 0.013)
        socket(s * 0.193, 1.242, -0.19, 0.058, red)
      }
      for (let j = 0; j < 5; j++) lobe(brass, s * 0.188, 0.653 + j * 0.064, -0.141, 0.013)
    }
  }
  if (type === 5) {
    use('spine')
    for (const s of sides) {
      sweep(
        black,
        [
          [s * 0.18, 0.827, 0.131, 0.028],
          [s * 0.338, 0.957, 0.067, 0.032],
          [s * 0.359, 1.231, -0.093, 0.025],
          [s * 0.181, 1.46, -0.21, 0.026],
        ],
        8,
      )
      if (s < 0 === (m !== 2)) {
        line(brass, [s * 0.168, 1.525, -0.201], [s * 0.314, 1.628, -0.047], 0.024)
        valve(s * 0.314, 1.628, -0.041, m ? 0.117 : 0.082)
      }
    }
    if (m === 1) {
      use('head')
      sweep(
        iron,
        [
          [0, 1.659, 0.126, 0.208, 0.191],
          [0, 1.685, 0.123, 0.169, 0.176],
          [0, 1.773, 0.11, 0.14, 0.143],
          [0, 1.805, 0.11, 0.082],
        ],
        13,
      )
      line(pit, [0, 1.73, 0.211], [0, 1.73, 0.337], 0.056)
      line(light, [0, 1.73, 0.332], [0, 1.73, 0.353], 0.041)
    } else if (m === 2) {
      line(pit, [-0.037, 1.207, 0.159], [-0.037, 1.207, 0.247], 0.13, 0.12, 16)
      line(marrow, [-0.037, 1.207, 0.244], [-0.037, 1.207, 0.254], 0.104, 0.104, 16)
      for (let j = 0; j < 13; j++) {
        const a = (j / 12 - 0.5) * 4.69
        line(
          j > 9 ? blood : pit,
          [-0.037 + sin(a) * 0.074, 1.207 + cos(a) * 0.074, 0.257],
          [-0.037 + sin(a) * 0.099, 1.207 + cos(a) * 0.099, 0.257],
          0.003,
        )
      }
      joint('gauge', -0.037, 1.207, 0.26)
      line(gum, [-0.037, 1.185, 0.26], [-0.037, 1.293, 0.26], 0.01, 0.003)
    }
  }
  if (type === 6) {
    for (const s of sides) {
      use('wing' + s)
      for (let i = 0; i < (m === 2 ? 9 : 5); i++) {
        const x = (0.195 + 0.031 * i) * s
        sweep(
          i % 2 ? brass : marrow,
          [
            [x, 1.3 + 0.013 * i, -0.054, 0.011],
            [x * 1.19, 1.247 + i * 0.013, -0.05, 0.016],
            [x * 1.31, 1.189 + i * 0.019 - rng() * (m ? 0.191 : 0.062), -0.054, 0.002],
          ],
          5,
        )
      }
      if (m === 1) {
        sweep(
          0x942a24,
          [
            [s * 0.052, 1.392, -0.075, 0.045, 0.012],
            [s * 0.13, 1.672, -0.121, 0.12, 0.019],
            [s * 0.243, 1.871, -0.147, 0.006, 0.005],
          ],
          8,
        )
        socket(s * 0.148, 1.654, -0.096, 0.056, light)
      }
    }
    use('spine')
    for (let i = 0; i < 6; i++) {
      const x = cos(i * 1.5) * 0.037
      sweep(
        i % 2 ? blood : pit,
        [
          [x, 1.076, -0.045, 0.013],
          [x * 2, 0.997, -0.084, 0.008],
          [x * 2.03, 0.921 - rng() * 0.187, -0.134, 0.003],
        ],
        5,
      )
    }
  }
  if (type === 7) {
    for (const s of sides) {
      use('head')
      if (m === 1) {
        sweep(
          brass,
          [
            [s * 0.145, 1.553, 0.02, 0.04],
            [s * 0.235, 1.523, 0.043, 0.031],
            [s * 0.306, 1.545, 0.077, 0.065],
            [s * 0.366, 1.579, 0.138, 0.112],
          ],
          11,
        )
        line(pit, [s * 0.352, 1.577, 0.133], [s * 0.377, 1.59, 0.149], 0.089, 0.104, 11)
      } else if (m === 2) {
        line(iron, [s * 0.108, 1.747, -0.065], [s * 0.135, 1.961, -0.012], 0.014)
        lobe(brass, s * 0.135, 1.96, -0.012, 0.111, 0.08, 0.104)
        socket(s * 0.135, 1.955, 0.069, 0.038, red)
      }
      use('spine')
      sweep(
        black,
        [
          [s * 0.166, 1.39, 0.074, 0.022],
          [s * 0.064, 1.193, 0.145, 0.04],
          [0, 1.24, 0.17, 0.002],
        ],
        6,
      )
    }
  }
  if (type === 8) {
    use('spine')
    for (const s of sides) {
      sweep(
        wet,
        [
          [s * 0.233, 1.419, -0.16, 0.019],
          [s * 0.384, 1.737, -0.069, 0.021],
          [s * 0.301, 1.791, 0.014, 0.018],
          [s * 0.254, 1.69, 0.176, 0.024],
        ],
        6,
      )
      for (let i = 0; i < 6; i++) {
        const x = s * (0.021 + i * 0.047)
        const end = 0.96 - rng() * 0.342
        sweep(
          i % 2 ? blood : rust,
          [
            [x, 1.415, 0.235, 0.012],
            [x + rng() * 0.014, 1.331, 0.253, 0.013],
            [x * 0.978, end, 0.256, 0.002],
          ],
          5,
        )
      }
      if (m === 2) {
        // Something inside the freezer tries to haul itself out.
        joint('latch' + s, s * 0.171, 1.791, 0.056)
        sweep(
          bruise,
          [
            [s * 0.161, 1.746, 0.028, 0.041],
            [s * 0.214, 1.942, 0.17, 0.061],
            [s * 0.278, 1.969, 0.339, 0.045],
            [s * 0.221, 1.842, 0.431, 0.037],
          ],
          7,
        )
        talon(b, s * 0.22, 1.811, 0.437, -s, 0.83, bruise)
        use('spine')
      }
    }
    if (m === 1) bite(0.012, 1.067, 0.253, 0.13, 0.15, 7)
    joint('tassel', -0.242, 1.072, 0.3)
    for (let i = -1; i <= 1; i++) brassKey(-0.237 + i * 0.036, 1.054, 0.308 + i * 0.022, 0.91 + i * 0.22)
  }
  if (type === 9) {
    use('head')
    for (let i = 0; i < 13; i++) {
      const a = (i * tau) / 13,
        x = cos(a),
        y = sin(a)
      sweep(
        i % 2 ? wet : blood,
        [
          [x * 0.211, 1.431 + y * 0.158, 0.083, 0.019],
          [x * 0.287, 1.431 + y * 0.243, 0.104, 0.013],
          [x * 0.319, 1.431 + y * 0.289, 0.076, 0.007],
          [x * 0.364 - y * 0.043, 1.431 + y * 0.353, 0.066, 0.002],
        ],
        5,
      )
    }
    for (const s of sides) {
      use('head')
      if (m === 2) {
        sweep(
          brass,
          [
            [s * 0.384, 1.827, 0.001, 0.221],
            [s * 0.383, 1.859, 0, 0.214],
            [s * 0.369, 1.972, -0.01, 0.164],
            [s * 0.346, 2.013, -0.021, 0.088],
          ],
          13,
        )
        line(iron, [s * 0.345, 1.998, -0.029], [s * 0.318, 2.054, -0.026], 0.019)
        socket(s * 0.37, 1.911, 0.171, 0.061, red)
      } else if (m === 1) {
        for (let i = 0; i < 6; i++) {
          const a = ((i + 0.5) * PI) / 6
          const x = sin(a) * s * 0.387,
            y = 1.431 + 0.387 * cos(a)
          lobe(wet, x, y, 0.063, 0.072, 0.078, 0.05)
          socket(x, y, 0.09, 0.044, red)
        }
      }
      joint('pendulum' + s, s * 0.316, 1.144, -0.028)
      const x = s * 0.316,
        y = 0.35 + (s + 1) * 0.12
      line(brass, [x, 1.156, -0.028], [x, y, -0.028], 0.011)
      if (m === 1) {
        lobe(bruise, x, y, -0.028, 0.096, 0.131, 0.081)
        bite(x, y, 0.039, 0.059, 0.078, 4)
      } else {
        hoop(brass, x, y, -0.028, 0.09, 0.09, 0.017, 12)
        line(iron, [x, y, -0.043], [x, y, -0.016], 0.072, 0.071, 10)
        socket(x, y, -0.002, 0.041, red)
      }
    }
  }
}

const designs = [neighbour, beetle, resident, receiver, chair, gasman, moth, operator, caretaker, hour]

// Fine grain and long scratches use bind coordinates. Surface marks follow the
// skeleton in motion, even on the smallest bones. uv encodes enamel and wetness.
function finishSkin(shader) {
  shader.vertexShader =
    'varying vec3 pRest; varying vec2 fleshMask;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\npRest=position; fleshMask=uv;',
    )
  shader.fragmentShader =
    `
    varying vec3 pRest;
    varying vec2 fleshMask;
    float grain(vec3 p){
      p=fract(p*vec3(.1031,.11369,.13787));
      p+=dot(p,p.yzx+19.19);
      return fract((p.x+p.y)*p.z);
    }
  ` +
    shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `
    #include <color_fragment>
    float dark=grain(floor(pRest*vec3(87.,19.,76.)));
    float fleck=grain(floor(pRest*vec3(327.,382.,353.)));
    diffuseColor.rgb*=.61+.56*fleck+.31*dark;
    if(dark<.13) diffuseColor.rgb*=vec3(.78,.59,.55);
    totalEmissiveRadiance+=diffuseColor.rgb*(1.98*fleshMask.x+.039);
  `,
      )
      .replace(
        '#include <specularmap_fragment>',
        '#include <specularmap_fragment>\nspecularStrength=.32+fleshMask.y*1.3;',
      )
}

// Salvaged shrapnel. Author along +Z so a shot is readable head-on and
// in profile. Each design, including its luminous parts, draws in one pass.
export function missile(kind) {
  const { sweep, line, hoop, finish } = rigBuilder(5831 + kind, 0)
  if (kind === 0) {
    // Receiver: a glass vacuum tube with a hot filament and contact pins.
    sweep(
      blue,
      [
        [0, 0, -0.144, 0.024, 0.024, wire],
        [0, 0, -0.083, 0.049, 0.049, brass],
        [0, 0, -0.071, 0.042],
        [0, 0, 0.087, 0.041],
        [0, 0, 0.121, 0.012],
      ],
      9,
    )
    for (const s of sides) {
      line(iron, [s * 0.014, 0, -0.143], [s * 0.014, 0, -0.181], 0.006)
      hoop(s > 0 ? blue : oil, 0, 0, 0.043 * s, 0.071, 0.071, 0.008, 10)
      line(iron, [s * 0.044, 0, -0.074], [s * 0.072, 0, 0.048], 0.01)
    }
  } else if (kind === 1) {
    // Last Hour: the escapement has grown a serrated rim and a needle.
    hoop(brass, 0, 0, -0.027, 0.069, 0.069, 0.016, 12)
    for (let i = 0; i < 8; i++) {
      const x = cos((i * PI) / 4),
        y = sin((i * PI) / 4)
      line(i % 2 ? brass : light, [0, 0, 0], [x * 0.07, y * 0.07, -0.028], 0.012, 0.008, 4)
      line(
        light,
        [x * 0.069, y * 0.069, -0.028],
        [x * 0.098 - y * 0.035, y * 0.098 + x * 0.035, -0.055],
        0.019,
        0.002,
        4,
      )
    }
    line(red, [0, 0, -0.156], [0, 0, 0], 0.004, 0.041)
    line(light, [0, 0, 0], [0, 0, 0.169], 0.037, 0.002, 4)
  } else {
    // Gasman: a leaking ampoule with the jaws of its crimp torn back.
    sweep(
      acid,
      [
        [0, 0, -0.157, 0.003],
        [0, 0, -0.099, 0.021],
        [0, 0, -0.082, 0.023, 0.023, iron],
        [0, 0, -0.038, 0.056],
        [0, 0, 0.036, 0.062],
        [0, 0, 0.075, 0.029, 0.029, oil],
        [0, 0, 0.098, 0.024],
      ],
      8,
    )
    for (let i = 0; i < 5; i++) {
      const x = cos((i * tau) / 5),
        y = sin((i * tau) / 5)
      sweep(
        iron,
        [
          [0.024 * x, 0.024 * y, 0.077, 0.015],
          [0.067 * x, 0.067 * y, 0.035, 0.014],
          [0.094 * x, 0.094 * y, -0.103, 0.002, 0.002, acid],
        ],
        4,
      )
    }
  }
  const { geo } = finish()
  geo.deleteAttribute('skinIndex')
  geo.deleteAttribute('skinWeight')
  geo.computeBoundingSphere()
  const material = new T.MeshPhongMaterial({
    vertexColors: true,
    flatShading: true,
    specular: 0x7d5739,
    shininess: 21,
  })
  material.onBeforeCompile = finishSkin
  return { geo, material }
}

export function makeWorkshop() {
  const cache = []
  function instantiate(type, variant = 0) {
    const index = type * 3 + variant
    if (!cache[index]) {
      const b = rigBuilder(621 + type * 439 + variant * 2567, variant)
      designs[type](b)
      oddments(b, type)
      cache[index] = b.finish()
    }
    const { geo, joints } = cache[index]
    const material = new T.MeshPhongMaterial({
      vertexColors: true,
      flatShading: true,
      shininess: 18,
      specular: 0x54423b,
    })
    material.onBeforeCompile = finishSkin
    const skin = new T.SkinnedMesh(geo, material)
    skin.boundingSphere = geo.boundingSphere
    const map = {},
      bones = []
    for (const { name, x, y, z, parent } of joints) {
      const bone = new T.Bone(),
        q = joints[parent]
      bone.name = name
      if (q) bone.position.set(x - q.x, y - q.y, z - q.z)
      else bone.position.set(x, y, z)
      ;(bones[parent] || skin).add(bone)
      bones.push(bone)
      map[name] = bone
    }
    skin.bind(new T.Skeleton(bones))
    return { skin, map }
  }
  function dispose() {
    cache.forEach((model) => model.geo.dispose())
  }
  return { instantiate, dispose }
}

// Feet follow a ground stroke, then a faster airborne return. Bend both
// segments towards the desired ankle position so the sole can counter-rotate.
function stride(e, s, action, compression, fall, wind, flinch) {
  const { map, cycle, type: t } = e
  const thigh = map['thigh' + s],
    shin = map['shin' + s],
    foot = map['foot' + s]
  const phase = cycle + (s > 0 ? PI : 0)
  const footfall = phase / tau - Math.floor(phase / tau)
  const ground = footfall < 0.56
  const step = ground ? footfall / 0.56 : (footfall - 0.56) / 0.44
  const lift = ground ? 0 : sin(PI * step) ** 2
  const strideLength = t === 8 ? 0.46 : t === 2 ? 0.64 : 0.54
  const forward = action * strideLength * (ground ? 0.5 - step : -0.5 + step * step * (3 - 2 * step))
  const crouch = compression + (t === 8 ? 0.115 : 0.139) * lift * action
  const upper = -shin.position.y,
    lower = -foot.position.y
  const reach = max(0.16, upper + lower - crouch)
  const bend = Math.acos(
    max(
      -1,
      min(1, (reach * reach + forward * forward - upper * upper - lower * lower) / (2 * upper * lower)),
    ),
  )
  const pitch = -Math.atan2(forward, reach) - Math.atan2(lower * sin(bend), upper + lower * cos(bend))
  const fold = s === e.side ? 0.525 : 0.16
  thigh.rotation.set(
    pitch - map.spine.rotation.x * (1 - fall) - fold * fall,
    -map.spine.rotation.y * 0.74,
    s * (0.061 + 0.24 * fall + 0.067 * wind) - map.spine.rotation.z * (1 - fall),
  )
  shin.rotation.x = bend + fold * 1.8 * fall
  foot.rotation.set(-pitch - bend + lift * 0.36 + 0.31 * fall, s * 0.14, s * 0.16 * flinch)
}

function reach(e, s, wind, impact, walk, fall, breath, idle) {
  const { map, type: t, variant, flinch } = e
  const arm = map['arm' + s],
    elbow = map['elbow' + s],
    palm = map['palm' + s]
  const strike = s === e.side,
    lead = s === (variant === 1 ? -1 : 1)
  const wobble = sin(idle * 3.1 + e.seed + s)
  const follow = e.follow > 0 ? 1 - e.follow / 0.31 : 0
  const swing = t === 0 || t === 2 ? impact : e.follow > 0 ? sin(PI * Math.sqrt(follow)) : 0
  let pitch = 0,
    outward = 0,
    roll = 0,
    crook = 0
  if (t === 0) {
    // A dragging arm and a claw that searches the dark at chest height.
    pitch = lead ? -0.32 - 0.19 * wobble : 0.24
    outward = lead ? 0.42 : 0.16
    roll = lead ? -0.28 : 0.17
    crook = lead ? -0.9 + 0.14 * wobble : -0.13
  } else if (t === 2) {
    // A startled devotional gesture remains fixed while the player looks.
    pitch = -0.49 + s * 0.23
    outward = 0.32 + 0.18 * s
    crook = lead ? -1.88 : -1.02
    roll = -0.55
  } else if (t === 5) {
    pitch = -0.11 + s * 0.18
    outward = 0.18 + wind * 0.6
    crook = lead ? -1.34 : -0.24
    roll = lead ? -0.89 : 0.16
  } else if (t === 7) {
    pitch = lead ? -0.86 : 0.17
    outward = lead ? 0.86 : 0.31
    crook = lead ? -1.97 : -0.21
    roll = lead ? -0.38 : 0.23
  } else {
    pitch = 0.18 + s * 0.19 - 1.18 * impact
    outward = 0.23 + 0.68 * wind
    roll = 0.09
    crook = -0.23 - 0.34 * wind
  }
  if (t === 0 || t === 2) {
    const back = strike ? 1 : -0.36
    pitch += (-2.04 - pitch) * wind * back + swing * (strike ? -1.33 - pitch : -0.41)
    outward += back * (0.89 * wind - 0.59 * swing)
    roll += back * (0.51 * wind - 0.38 * swing)
    crook *= 1 - 0.73 * max(wind, swing)
  }
  if (t === 5 || t === 7) {
    pitch += wind * (lead ? -0.45 : -1.19) + 0.47 * swing
    outward += 0.29 * swing
  }
  arm.rotation.set(
    pitch - s * walk * (lead ? 0.12 : 0.38) + 0.36 * flinch + fall * 0.79,
    s * (roll + wobble * 0.09),
    s * (outward + 0.09 * breath + 0.52 * flinch + fall * 0.47),
  )
  elbow.rotation.set(crook + walk * s * 0.13 + flinch * 0.39, 0, -s * (lead ? 0.27 : 0.11))
  palm.rotation.set(
    0.26 * wobble + 0.36 * wind - 0.72 * swing,
    s * (0.22 - wind),
    -s * (0.28 + breath * 0.15),
  )
}

// Local locomotion is driven by distance travelled. For forced displacement
// the shoulders pivot into the hit while the feet stay planted.
export function pose(e, time, focus, truth) {
  const { type: t, map, skin, age, phase, cycle } = e
  const death = min(1, e.dead / 0.58),
    fall = death * death * (3 - 2 * death)
  const charge = phase === 'wind' ? min(1, 1 - e.timer / e.duration) : 0
  // Accelerate the claw through the last 110 ms of the wind-up. Its
  // extension peaks on the damage frame, then the wrist and elbow recoil.
  const claw = t === 0 || t === 2
  const strike = claw && phase === 'wind' ? max(0, 1 - e.timer / 0.11) : 0
  const arc = strike * strike * (3 - 2 * strike)
  const release = (e.follow || 0) / 0.31
  const wind =
    charge * charge * (3 - 2 * charge) * (1 - arc) +
    (!claw && e.follow > 0 ? max(0, (e.follow - 0.2) / 0.11) : 0)
  const impact = phase === 'rush' ? 1 : claw ? arc + release * release * (3 - 2 * release) : release
  const idle = e.frozen ? (e.stillAge ?? age) : age,
    breath = sin(idle * 3.3 + e.seed)
  const action = e.walk * (1 - fall),
    skip = sin(cycle) * action,
    flinch = e.flinch
  const twist = e.twist * flinch,
    drop = wind * 0.08 + fall * 0.18
  let float = 0
  if (t === 6) float = 0.115 * sin(idle * 4.7) + wind * 0.13 - impact * 0.27
  if (t === 9) float = 0.049 * sin(idle * 2.9)
  if (t === 1 && phase === 'rush') float = sin((PI * e.timer) / e.duration) * 0.87
  const height = e.size
  e.y = max(0, float + (t === 6 ? 0.86 : 0))
  e.h = height + float
  skin.position.set(e.x, float * (1 - fall) + abs(skip) * 0.035 - drop * (1 - fall), e.z)
  skin.rotation.set(0, e.yaw, 0)
  const fade = e.illusion && e.age > e.ttl - 0.28 ? max(0, (e.ttl - e.age) / 0.28) : 1
  const dissolve = 1 - max(0, min(1, (e.dead - 0.84) / 0.41))
  const biped = !!map.thigh1
  const compression = biped
    ? 0.026 + 0.021 * action * (1 + cos(cycle * 2)) + 0.072 * wind + 0.027 * flinch
    : 0
  // Maintain the distance between head and heels during a fall. The pelvis
  // travels on an arc from the ankles, then the torso rebounds on contact.
  if (biped) {
    const settle = abs(sin(max(0, e.dead - 0.58) * 18)) * Math.exp(-max(0, e.dead - 0.58) * 11)
    skin.position.y = -compression * (1 - fall)
    skin.position.y += dissolve * (cos(fall * PI * 0.5) - 1 + 0.162 * fall + 0.081 * settle)
    skin.rotation.y += fall * e.twist * 0.44
  }
  skin.scale.set(1, biped ? 1 : 1 - 0.79 * fall, 1 - 0.15 * fall).multiplyScalar(fade * dissolve)
  const spine = map.spine
  spine.rotation.set(
    0.051 + breath * 0.027 - wind * 0.24 + impact * 0.18 - flinch * 0.39 - fall * 1.01,
    skip * 0.106 + twist * 0.28,
    0.031 * skip + twist * 0.16 + fall * 0.63 * e.side,
  )
  if (biped) {
    // Distinct centres of gravity: twisted shoulder, stiff neck, heavy tank.
    const lean = t === 0 ? 0.171 : t === 5 ? 0.14 : t === 8 ? 0.063 : 0.009
    spine.rotation.x += lean + (0.24 * impact - 0.056 * wind) * (1 - fall)
    spine.rotation.y += e.side * (wind * 0.43 - 0.41 * impact) * (t === 0 || t === 2 ? 1 : 0.26)
    spine.rotation.z += (t === 0 ? -0.13 : t === 7 ? 0.123 : 0) + 0.047 * cos(cycle) * action
    skin.position.x += cos(e.yaw) * (map.spine.rotation.z * 0.24 + 0.037 * cos(cycle) * action)
    skin.position.z -= sin(e.yaw) * (map.spine.rotation.z * 0.24 + 0.037 * cos(cycle) * action)
  }
  if (biped && fall) {
    spine.rotation.x -= 0.61 * fall
    spine.rotation.z *= 1 - 0.83 * fall
  }
  if (t === 1 || t === 3 || t === 4) {
    // Centre of mass is below the common humanoid bind origin.
    spine.position.y = 1 - (t === 1 ? 0.69 : 0.46) * (1 - cos(spine.rotation.x))
    for (const s of sides)
      for (let i = 0; i < (t === 1 ? 4 : t === 3 ? 3 : 2); i++) {
        const leg = map['pin' + s + ':' + i],
          k = cycle + PI * i
        leg.rotation.x = s * 0.41 * sin(k) * action
        leg.rotation.z = s * (max(0, s * cos(k)) * 0.24 * action + wind * 0.17 + fall * 0.66)
        leg.rotation.y = 0.26 * cos(k) * action + s * (0.58 * impact + 0.5 * flinch)
        const knee = map['knee' + s + ':' + i]
        if (knee) {
          const lift = max(0, s * cos(k)) * action
          knee.rotation.x = -0.37 * leg.rotation.x + 0.13 * flinch
          knee.rotation.z = s * (0.34 * lift - 0.29 * wind - 0.92 * impact - 0.94 * fall)
        }
      }
  }
  for (const s of sides) {
    if (biped) {
      stride(e, s, action, compression, fall, wind, flinch)
      reach(e, s, wind, impact, skip, fall, breath, idle)
    }
    if (t === 1) {
      map['antenna' + s].rotation.set(
        0.22 * sin(idle * 6 + s) - 0.51 * wind,
        0.24 * sin(idle * 3.2 + s),
        s * 0.42 * flinch,
      )
    }
    if (map['keys' + s])
      map['keys' + s].rotation.set(0.25 * skip, 0.17 * breath, -0.23 + 0.16 * sin(idle * 3 + s))
    if (map['latch' + s])
      map['latch' + s].rotation.set(-0.84 * e.open + 0.043 * breath, -s * 0.52 * e.open, s * 0.31 * flinch)
    if (t === 9) map['pendulum' + s].rotation.z = 0.45 * sin(age * (e.rewound ? 5.8 : 3.4) + s * 0.51) + twist
    if (t === 6) map['wing' + s].rotation.y = s * (0.82 * sin(idle * 36) - 0.19 - 0.64 * wind)
  }
  if (map.head)
    map.head.rotation.set(
      -0.094 - 0.1 * breath - 0.27 * flinch + wind * 0.19 - 0.55 * (e.headKick || 0),
      -skip * 0.132 + 0.16 * sin(idle * 2.1) + 0.44 * twist,
      twist * 0.55 + 0.089 * breath,
    )
  if (map.cage) {
    map.cage.scale.set(1 + 0.08 * breath + 0.27 * wind, 1 + 0.06 * wind, 1 + 0.21 * wind + 0.09 * breath)
    map.cage.rotation.z = 0.053 * breath
  }
  if (map.twin)
    map.twin.rotation.set(0.05 + 0.22 * breath, -0.23 * sin(idle * 7), 0.5 - 0.69 * wind + 0.61 * flinch)
  if (map.tassel) map.tassel.rotation.set(-0.2 + 0.2 * skip, 0, 0.56 * skip - twist + 0.088 * breath)
  if (map.tongue)
    map.tongue.rotation.set(
      -0.24 * breath - 0.46 * wind + 0.24 * impact,
      0.32 * breath,
      0.39 * skip + 0.25 * breath,
    )
  if (map.pupil) {
    map.pupil.position.x = -0.061 + 0.054 * sin(idle * 3.27) * (1 - wind)
    map.pupil.scale.y = 1 - 0.92 * max(0, cos(idle * 2.2)) ** 41
  }
  if (map.dial) {
    map.dial.rotation.z = -wind * 4.69
    map.handset.position.y = 1.831 - 1.398 + 0.07 * wind + 0.033 * abs(sin(idle * 18))
    map.handset.rotation.z = 0.13 * sin(idle * 11) + 0.24 * wind
  }
  if (map.gauge) map.gauge.rotation.z = 1.35 - 3.5 * wind + 0.12 * sin(idle * 23)
  if (t === 0) map.head.rotation.z -= 0.295 + 0.19 * max(0, sin(idle * 1.6)) ** 15
  if (t === 2) map.head.rotation.z = 0.34 - 0.79 * wind + twist * 0.6
  if (t === 3) map.head.rotation.z += 0.09 * sin(Math.floor(idle * 12) * 0.71)
  if (t === 4) map.head.rotation.x = (e.awake ? -0.15 : 1.39) - 0.49 * wind + 0.95 * impact
  if (t === 7) map.head.rotation.z += 0.103 * sin(idle * (wind > 0 ? 32 : 6))
  if (t === 8) map.door.rotation.y = 0.16 + e.open * 1.55 + (0.21 * flinch + 0.07 * wind) * cos(23 * idle)
  if (t === 9) {
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) * tau) / 8
      map['reach' + i].rotation.set(
        0.16 * sin(idle * 4 + i) + cos(a) * impact * 0.67,
        -sin(a) * (0.69 * wind + 0.45 * impact),
        sin(idle * 3 + i) * 0.173,
      )
      map['fist' + i].rotation.set(-0.8 - 0.57 * sin(idle * 4 + i), 0, PI - a)
    }
    const turn = e.phase === 'rewind' ? 1 - max(0, e.timer / e.duration) : 0
    const curl = sin(turn * PI)
    map.head.rotation.z += curl * 0.64
    for (let i = 0; i < 8; i++) map['reach' + i].rotation.z += curl * 1.42
    const rate = e.rewound ? 1.61 : 1
    map.needle0.rotation.z = (-Math.floor(age * 2 * rate) * PI) / 6 + tau * turn
    map.needle1.rotation.z = -age * 3 * rate - 0.65 * wind + tau * turn * 5
  }
  const color = skin.material.emissive
  if (e.phase === 'rewind') color.setRGB(0.018, 0.167, 0.244)
  else if (e.illusion && truth) color.setRGB(0.026, 0.253, 0.372)
  else if (focus && !e.illusion) color.setRGB(0.74, 0.129, 0.014)
  else if (e.burn > 0) color.setRGB(0.27, 0.037 + 0.028 * sin(time * 33), 0)
  else color.setRGB(0.125 * wind, 0.009 * wind, 0.003 * wind)
  if (e.dead) color.multiplyScalar(1 - fall)
  if (e.flash > 0) color.addScalar(e.flash * 3)
}
