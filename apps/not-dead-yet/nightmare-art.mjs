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
  blue = 0x90efed
const sides = [-1, 1]
const v = (x, y, z) => new T.Vector3(x, y, z)

function rigBuilder(seed) {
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
    tint.setHex(c).multiplyScalar(shade * (0.77 + rng() * 0.36))
    col.push(tint.r, tint.g, tint.b)
    skin.push(active, 0, 0, 0)
    weights.push(1, 0, 0, 0)
    uv.push(c === light || c === blue || c === red ? 1 : 0, c === blood || c === gum || c === wet ? 1 : 0)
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
  return { joint, use, sweep, line, lobe, block, hoop, socket, bite, finish, rng }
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
    talon(b, x * 1.43, hy, z + 0.111, s, s === 1 ? 1.22 : 0.97)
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
    socket(s * 0.098, 0.25, 0.359, 0.05, red)
    sweep(marrow, [
      [s * 0.096, 0.205, 0.363, 0.044],
      [s * 0.137, 0.125, 0.438, 0.029],
      [s * 0.059, 0.102, 0.474, 0.001],
    ])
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
  socket(-0.061, 0.712, 0.256, 0.135, blue)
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
  for (let j = 0; j < 10; j++) {
    const a = (tau * j) / 11
    hoop(marrow, 0.116 * cos(a), 1.59 + 0.116 * sin(a), 0.146, 0.023, 0.023, 0.004, 10)
  }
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

export function makeWorkshop() {
  const cache = []
  function instantiate(type) {
    if (!cache[type]) {
      const b = rigBuilder(621 + type * 439)
      designs[type](b)
      cache[type] = b.finish()
    }
    const { geo, joints } = cache[type]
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

// Local locomotion is driven by distance travelled. For forced displacement
// the shoulders pivot into the hit while the feet stay planted.
export function pose(e, time, focus, truth) {
  const { type: t, map, skin, age, phase, cycle } = e
  const death = min(1, e.dead / 0.58),
    fall = death * death * (3 - 2 * death)
  const wind = phase === 'wind' ? min(1, 1 - e.timer / e.duration) : 0
  const impact = phase === 'rush' ? 1 : phase === 'recover' ? max(0, 1 - (e.duration - e.timer) * 5) : 0
  const idle = e.frozen ? 0 : age,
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
  // Maintain the distance between head and heels during a fall. The pelvis
  // travels on an arc from the ankles, then the torso rebounds on contact.
  if (biped) {
    const settle = abs(sin(max(0, e.dead - 0.58) * 18)) * Math.exp(-max(0, e.dead - 0.58) * 11)
    skin.position.y += dissolve * (cos(fall * PI * 0.5) - 1 + 0.162 * fall + 0.081 * settle)
    skin.rotation.y += fall * e.twist * 0.44
  }
  skin.scale.set(1, biped ? 1 : 1 - 0.79 * fall, 1 - 0.15 * fall).multiplyScalar(fade * dissolve)
  const spine = map.spine
  spine.rotation.set(
    0.051 + breath * 0.027 - wind * 0.32 + impact * 0.3 - flinch * 0.39 - fall * 1.01,
    skip * 0.106 + twist * 0.28,
    0.031 * skip + twist * 0.16 + fall * 0.63 * e.side,
  )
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
      }
  }
  for (const s of sides) {
    if (map['thigh' + s]) {
      const fold = s === e.side ? 0.525 : 0.16
      map['thigh' + s].rotation.set(
        s * skip * 0.54 - 0.17 * action - 0.188 * wind - fold * fall,
        0,
        s * (0.045 + 0.22 * fall),
      )
      map['shin' + s].rotation.x = max(0, s * cos(cycle)) * 0.78 * action + 0.44 * wind + fold * 1.87 * fall
      map['arm' + s].rotation.set(
        -s * skip * 0.48 -
          0.31 -
          breath * 0.06 +
          wind * (s === e.side ? -1.92 : 0.63) -
          impact * 1.14 +
          flinch * 0.63,
        0.218 * s * sin(idle * 2.7),
        s * (0.04 + wind * 0.37 + flinch * 0.55 + fall * 0.36),
      )
      map['elbow' + s].rotation.x = -0.205 + skip * 0.11 - 0.51 * wind + flinch * 0.35
      map['arm' + s].rotation.x += 0.351 * fall
    }
    if (t === 6) map['wing' + s].rotation.y = s * (0.82 * sin(idle * 36) - 0.19 - 0.64 * wind)
  }
  if (map.head)
    map.head.rotation.set(
      -0.094 - 0.1 * breath - 0.27 * flinch + wind * 0.19,
      -skip * 0.132 + 0.16 * sin(idle * 2.1),
      twist * 0.55 + 0.089 * breath,
    )
  if (t === 0) map.head.rotation.z -= 0.295 + 0.19 * max(0, sin(idle * 1.6)) ** 15
  if (t === 2) map.head.rotation.z = 0.34 - 0.79 * wind
  if (t === 3) map.head.rotation.z += 0.09 * sin(Math.floor(idle * 12) * 0.71)
  if (t === 4) map.head.rotation.x = (e.awake ? -0.15 : 1.39) - 0.49 * wind + 0.95 * impact
  if (t === 7) map.head.rotation.z += 0.103 * sin(idle * (wind > 0 ? 32 : 6))
  if (t === 8) map.door.rotation.y = 0.16 + e.open * 1.55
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
    map.needle0.rotation.z = (-Math.floor(age * 2) * PI) / 6 + tau * turn
    map.needle1.rotation.z = -age * 3 - 0.65 * wind + tau * turn * 5
  }
  const color = skin.material.emissive
  if (e.phase === 'rewind') color.setRGB(0.07, 0.36, 0.48)
  else if (e.illusion && truth) color.setRGB(0.026, 0.253, 0.372)
  else if (focus && !e.illusion) color.setRGB(0.74, 0.129, 0.014)
  else if (e.burn > 0) color.setRGB(0.27, 0.037 + 0.028 * sin(time * 33), 0)
  else color.setRGB(0.125 * wind, 0.009 * wind, 0.003 * wind)
  if (e.dead) color.multiplyScalar(1 - fall)
  if (e.flash > 0) color.addScalar(e.flash * 3)
}
