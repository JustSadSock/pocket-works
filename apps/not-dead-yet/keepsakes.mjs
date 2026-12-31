// Small still lifes, in each piece of furniture's wall-local coordinates.
// All surfaces join the existing static batch. Never consume the floor plan RNG.
const cream = 0xfff4d4,
  bone = 0xe7dcc6,
  ink = 0x241915,
  brass = 0xd6a756,
  jade = 0x4e897c,
  blue = 0x395e74,
  oxide = 0x992e22,
  sugar = 0xfffbeb,
  plum = 0x653432,
  metal = 0xc8ccc7
const { sin, cos, PI } = Math
const turn = 2 * PI

// Sweep a polygonal tube along a bent centreline in the XY plane.
// Radii may taper independently, e.g. from kettle belly to lip.
function arch(quad, x, y, z, points, col, n = 5) {
  let previous
  for (let i = 0; i < points.length; i++) {
    const a = points[Math.max(0, i - 1)],
      b = points[Math.min(points.length - 1, i + 1)]
    const h = Math.atan2(b[1] - a[1], b[0] - a[0]),
      [u, v, r] = points[i]
    const ring = []
    for (let j = 0; j < n; j++) {
      const angle = (turn * j) / n,
        width = sin(angle) * r
      ring.push([x + u + sin(h) * width, y + v - cos(h) * width, z + r * cos(angle)])
    }
    if (previous)
      for (let j = 0; j < n; j++) {
        const k = (j + 1) % n
        quad(previous[j], previous[k], ring[k], ring[j], col)
      }
    previous = ring
  }
}

function photograph({ quad }, x, y, z, angle, scale) {
  // Offset the print from the wood, with a brass inner lip and a folding back.
  const c = cos(angle) * scale,
    s = sin(angle) * scale
  const point = (u, v, r) => [x + c * u + s * r, y + v * scale, z - s * u + c * r]
  const picture = (w, h, d, color, tile = 0) => {
    const b = 0.111 - h / 2,
      t = b + h
    quad(point(-w / 2, b, d), point(w / 2, b, d), point(w / 2, t, d), point(-w / 2, t, d), color, tile)
  }
  picture(0.19, 0.222, 0, 0x81432a, 1)
  picture(0.167, 0.201, 0.003, brass)
  picture(0.159, 0.191, 0.005, cream)
  picture(0.143, 0.166, 0.007, sugar, 12)
  for (const side of [-1, 1]) {
    const a = 0.095 * side
    const d = side === 1 ? 0 : -0.018
    quad(point(a, 0, d), point(a, 0, -0.018 - d), point(a, 0.222, -0.018 - d), point(a, 0.222, d), ink)
  }
  quad(
    point(-0.095, 0.222, 0),
    point(0.095, 0.222, 0),
    point(0.095, 0.222, -0.018),
    point(-0.095, 0.222, -0.018),
    0x9c5f37,
  )
  quad(
    point(0.095, 0, -0.018),
    point(-0.095, 0, -0.018),
    point(-0.095, 0.222, -0.018),
    point(0.095, 0.222, -0.018),
    ink,
  )
  const a = point(-0.024, 0, -0.105),
    b = point(0.024, 0, -0.105),
    c1 = point(0.024, 0.153, -0.018),
    d = point(-0.024, 0.153, -0.018)
  quad(a, b, c1, d, ink)
  quad(d, c1, b, a, 0x633928)
}

function bouquet(api, x, y, z) {
  const { lathe, quad, seed } = api
  contact(api, x, y + 0.001, z, 0.1, 0.088, 1, 0.89, 0.293, 0.444, 0xa16a4c)
  const glaze = seed & 1 ? jade : blue
  lathe(
    x,
    y,
    z,
    [0, 0.048, 0.012, 0.05, 0.042, 0.068, 0.099, 0.066, 0.154, 0.031, 0.186, 0.027],
    glaze,
    10,
    1,
    0,
    0.88,
  )
  lathe(x, y, z, [0.186, 0.027, 0.191, 0.032, 0.196, 0.022, 0.18, 0.019], brass, 10)
  lathe(x, y, z, [0.064, 0.07, 0.077, 0.07], cream, 10, 1, 0, 0.88)
  const flowers = seed & 2 ? oxide : 0xe18e3b
  for (let i = -1; i <= 1; i++) {
    const h = 0.425 - 0.047 * Math.abs(i) - i * 0.023,
      q = x + i * 0.088,
      r = z + i * 0.009
    arch(
      quad,
      x,
      y,
      r,
      [
        [0.008 * i, 0.175, 0.003],
        [0.025 * i, 0.274, 0.003],
        [0.088 * i, h, 0.002],
      ],
      0x756336,
      3,
    )
    for (let j = 0; j < 5; j++) {
      const a = (j * turn) / 5,
        pt = (h1, v) => [q + h1 * cos(a) - v * sin(a), y + h + v * cos(a) + h1 * sin(a), r + 0.01 - h1 * 0.32]
      const p = pt(0, 0),
        b = pt(0.027, -0.018),
        c = pt(0.042, 0.004),
        d = pt(0.03, 0.019)
      quad(p, b, c, d, flowers)
      quad(d, c, b, p, plum)
    }
    lathe(q, y + h - 0.012, r + 0.012, [0, 0.002, 0.012, 0.015, 0.024, 0], brass, 6, 0.74)
    const sign = i === -1 ? 1 : i === 1 ? 1 : -1
    const a = [x + 0.025 * i, y + 0.274, r],
      b = [x + 0.025 * i - 0.043 * sign, y + 0.319, r + 0.011],
      c = [x + 0.025 * i - 0.077 * sign, y + 0.323, r],
      d = [x + 0.025 * i - 0.05 * sign, y + 0.301, r - 0.005]
    quad(a, b, c, d, 0x799054)
    quad(d, c, b, a, 0x627243)
  }
}

function tea({ lathe, quad, seed }, x, y, z) {
  lathe(x, y, z, [0, 0.062, 0.011, 0.092, 0.016, 0.092, 0.013, 0.084, 0.006, 0.045, 0.006, 0], cream, 12)
  lathe(x, y, z, [0.014, 0.089, 0.017, 0.092], brass, 12)
  const glaze = seed & 16 ? sugar : 0xd0e2dc
  lathe(
    x,
    y,
    z,
    [0.006, 0.031, 0.018, 0.032, 0.041, 0.048, 0.095, 0.055, 0.095, 0.05, 0.04, 0.043],
    glaze,
    12,
  )
  lathe(x, y, z, [0.081, 0.054, 0.091, 0.055], blue, 12)
  lathe(x, y, z, [0.071, 0.047, 0.071, 0], 0x472014, 12)
  arch(
    quad,
    x,
    y,
    z,
    [
      [0.049, 0.078, 0.007],
      [0.069, 0.084, 0.008],
      [0.081, 0.073, 0.007],
      [0.078, 0.056, 0.007],
      [0.044, 0.031, 0.006],
    ],
    glaze,
  )
  // Lemon slice, peel, pith and six segments.
  const u = x - 0.012,
    v = z - 0.006
  lathe(u, y + 0.072, v, [0, 0.027, 0.005, 0.027, 0.005, 0], 0xfad458, 10)
  for (let j = 0; j < 6; j++) {
    const p = (a) => [u + 0.022 * cos(a), y + 0.078, v - 0.022 * sin(a)]
    const a = (turn * j) / 6
    quad([u, y + 0.078, v], p(a + 0.09), p(a + 0.5), p(a + 0.95), 0xe69520)
  }
  lathe(x, y + 0.073, z + 0.027, [0, 0.007, 0, 0], 0xa3572d, 6, 0.31)
  lathe(x - 0.066, y + 0.016, z + 0.035, [0, 0.009, 0.004, 0.012, 0.006, 0], metal, 7, 1.56)
  quad(
    [x - 0.068, y + 0.02, z + 0.04],
    [x - 0.094, y + 0.007, z + 0.124],
    [x - 0.085, y + 0.007, z + 0.125],
    [x - 0.062, y + 0.02, z + 0.04],
    metal,
  )
}

function spectacles({ quad }, x, y, z, angle) {
  const point = (a, b, h = 0) => [
    x + a * cos(angle) + b * sin(angle),
    y + h,
    z + b * cos(angle) - a * sin(angle),
  ]
  for (const s of [-1, 1]) {
    for (let j = 0; j < 12; j++) {
      const p = (a, m) => point(s * 0.036 + 0.034 * m * cos(a), 0.026 * m * sin(a))
      const a = (j * turn) / 12,
        b = ((j + 1) * turn) / 12
      quad(p(a, 0.828), p(b, 0.828), p(b, 1), p(a, 1), ink)
    }
    const u = 0.07 * s
    quad(
      point(u - 0.002, 0),
      point(u + 0.002, 0),
      point(u * 0.6, -0.126, 0.002),
      point(u * 0.6 - 0.004, -0.126, 0.002),
      ink,
    )
    quad(
      point(0.022 * s - 0.002, 0.009),
      point(0.022 * s + 0.002, 0.01),
      point(0.022 * s + 0.006, -0.004),
      point(0.022 * s + 0.004, -0.005),
      metal,
    )
  }
  quad(point(-0.012, 0.004), point(0.012, 0.004), point(0.012, -0.004), point(-0.012, -0.004), brass)
}

function prescription({ lathe, block, top, seed }, x, y, z) {
  // A brown apothecary bottle and partially crushed foil strip.
  lathe(x, y, z, [0, 0.032, 0.094, 0.032, 0.11, 0.019, 0.121, 0.019], 0x633015, 9)
  lathe(x, y, z, [0.022, 0.0328, 0.079, 0.0328], cream, 9)
  lathe(x, y, z, [0.055, 0.033, 0.071, 0.033], oxide, 9)
  lathe(x, y, z, [0.118, 0.023, 0.137, 0.023, 0.137, 0], bone, 10)
  const u = x + 0.128,
    v = z + 0.109
  block(u, y + 0.002, v, 0.144, 0.004, 0.063, metal)
  for (let j = 0; j < 8; j++) {
    const a = u + 0.033 * ((j % 4) - 1.5),
      b = v + (j > 3 ? 0.015 : -0.015)
    if ((seed >> j) & 1) lathe(a, y + 0.004, b, [0, 0.012, 0.008, 0.009, 0.009, 0], sugar, 6)
    else top(a, y + 0.005, b, 0.02, 0.016, 0x6a6260)
  }
}

function kettle({ quad, lathe, seed }) {
  const x = -0.185,
    y = 0.883,
    z = 0.238,
    enamel = seed & 4 ? jade : cream
  lathe(x, y, z, [0, 0.094, 0.019, 0.122, 0.101, 0.126, 0.14, 0.107, 0.162, 0.071], enamel, 14)
  lathe(x, y, z, [0.031, 0.124, 0.041, 0.125], blue, 14)
  lathe(x, y, z, [0.157, 0.084, 0.171, 0.077, 0.18, 0.016, 0.2, 0.018, 0.208, 0], ink, 12)
  arch(
    quad,
    x,
    y,
    z,
    [
      [-0.106, 0.101, 0.012],
      [-0.137, 0.172, 0.012],
      [-0.108, 0.263, 0.015],
      [-0.07, 0.292, 0.018],
      [0.07, 0.292, 0.018],
      [0.108, 0.263, 0.015],
      [0.137, 0.172, 0.012],
      [0.106, 0.101, 0.012],
    ],
    ink,
    7,
  )
  arch(
    quad,
    x,
    y,
    z,
    [
      [0.092, 0.061, 0.043],
      [0.15, 0.112, 0.032],
      [0.185, 0.18, 0.019],
      [0.207, 0.196, 0.017],
    ],
    enamel,
    8,
  )
  arch(
    quad,
    x,
    y,
    z,
    [
      [0.205, 0.194, 0.019],
      [0.213, 0.2, 0.019],
      [0.2131, 0.2, 0.001],
    ],
    ink,
    8,
  )
}

function slippers({ quad, seed }, x, z) {
  const tartan = seed & 8 ? 0x913f32 : 0x46655a
  for (const s of [-1, 1]) {
    const angle = 0.25 * s + (seed & 128 ? 0.055 : -0.1)
    const point = (u, v, h) => [
      x + s * 0.082 + u * cos(angle) + v * sin(angle),
      h,
      z + v * cos(angle) - u * sin(angle) + s * 0.033,
    ]
    // Width, lengthwise position, height of the nap.
    const edges = [
      [0.022, -0.14, 0.025],
      [0.054, -0.111, 0.066],
      [0.061, -0.056, 0.083],
      [0.059, 0.009, 0.085],
      [0.054, 0.029, 0.079],
      [0.046, 0.106, 0],
      [0.035, 0.136, 0],
      [0.019, 0.15, 0],
    ]
    let prev
    for (let i = 0; i < edges.length; i++) {
      const [w, v, h] = edges[i]
      const row = [
        point(-w, v, 0.003),
        point(-w, v, 0.024),
        point(-0.64 * w, v, h),
        point(0.64 * w, v, h),
        point(w, v, 0.024),
        point(w, v, 0.003),
      ]
      if (prev) {
        quad(prev[0], row[0], row[1], prev[1], ink)
        quad(prev[4], row[4], row[5], prev[5], ink)
        quad(prev[1], row[1], row[4], prev[4], i < 5 ? ink : 0x8b7055)
        if (i <= 4)
          for (let k = 1; k < 4; k++)
            quad(prev[k], row[k], row[k + 1], prev[k + 1], i === 4 ? bone : tartan, 15)
      }
      if (i === 0) quad(row[5], row[0], row[1], row[4], ink)
      if (i === 7) quad(row[0], row[5], row[4], row[1], ink)
      prev = row
    }
  }
}

function succulent({ lathe, quad, seed }, x, y, z) {
  lathe(x, y, z, [0, 0.047, 0.074, 0.059, 0.076, 0.068, 0.088, 0.068, 0.088, 0.058], 0xb97242, 10)
  lathe(x, y, z, [0.087, 0.059, 0.087, 0], ink, 10)
  for (let i = 0; i < 16; i++) {
    const a = 2.4 * i,
      r = 0.077 - 0.003 * i,
      h = 0.136 + 0.006 * i + ((seed >> i) & 1) * 0.024
    const mid = (u, v, k) => [x + u * cos(a) - v * sin(a), y + k, z + (u * sin(a) + v * cos(a)) * 0.62]
    const p = mid(0, 0, 0.085),
      q = mid(0.04, -0.019, 0.103),
      m = mid(r, 0.002, h),
      n = mid(0.04, 0.019, 0.102)
    quad(p, q, m, n, 0x448375)
    quad(n, m, q, p, 0x8ca15a)
  }
}

export function keepsakes(api, id, W) {
  const { quad, block, top, face, lathe, seed, type } = api
  switch (id) {
    case 'tv':
      if (api.start || seed % 3 === 2) {
        photograph(api, 0.259, 1.176, 0.431, 0.24, 0.98)
      } else spectacles(api, 0.154, 1.179, 0.35, -0.13)
      if (api.start || seed % 3 !== 1) bouquet(api, -0.341, 1.172, 0.37)
      else photograph(api, -0.272, 1.172, 0.462, 0.24, 0.77)
      break
    case 'bed':
    case 'couch':
      if (api.start || id === 'bed' || seed % 4 !== 2) slippers(api, -W * 0.25, id === 'bed' ? 1.022 : 0.84)
      break
    case 'nightstand':
      contact(api, -0.261, 0.567, 0.344, 0.065, 0.068, 1, W, 0.281, 0.45, 0x784733)
      prescription(api, -0.261, 0.566, 0.344)
      break
    case 'stove':
      kettle(api)
      break
    case 'table':
      if (type === 'kitchen' || seed & 64) {
        contact(api, -0.309, 0.8635, 0.488, 0.12, 0.108, 15, W, 0.354, 0.623, bone)
        tea(api, -0.309, 0.862, 0.488)
      }
      spectacles(api, -0.031, 0.868, 0.46, 0.24)
      break
    case 'phone':
      telephoneNotes(api)
      top(0.257, 0.568, 0.36, 0.187, 0.216, bone, 13)
      spectacles(api, 0.255, 0.571, 0.422, -0.09)
      break
    case 'fridge':
      // Magnets and cropped family print on the fixed freezer door.
      quad(
        [-0.273, 1.511, 0.759],
        [-0.137, 1.496, 0.759],
        [-0.118, 1.671, 0.759],
        [-0.254, 1.686, 0.759],
        sugar,
      )
      quad(
        [-0.266, 1.53, 0.76],
        [-0.142, 1.516, 0.76],
        [-0.126, 1.666, 0.76],
        [-0.25, 1.68, 0.76],
        cream,
        12,
        [0.474, 0.34, 0.927, 0.924],
      )
      block(-0.168, 1.675, 0.769, 0.039, 0.03, 0.016, oxide)
      block(0.041, 1.494, 0.769, 0.058, 0.061, 0.016, jade)
      face(0.041, 1.494, 0.778, 0.032, 0.014, bone)
      break
    case 'sink':
      lathe(0.185, 1.12, 0.184, [0, 0.036, 0.097, 0.049, 0.103, 0.046, 0.068, 0.034, 0.068, 0], jade, 10)
      for (const s of [-1, 1]) {
        arch(
          quad,
          0.185,
          1.12,
          0.184,
          [
            [s * 0.015, 0.066, 0.007],
            [s * 0.048, 0.252, 0.008],
          ],
          s < 0 ? blue : oxide,
          4,
        )
        block(0.185 + s * 0.049, 1.359, 0.192, 0.014, 0.033, 0.012, cream)
      }
      break
    case 'shelf':
      if (seed % 3 !== 1) photograph(api, -0.354, 1.143, 0.4, 0.16, 0.88)
      break
    case 'window':
      if (type === 'balcony' || seed % 4 !== 0) succulent(api, 0.198, 0.815, 0.238)
      break
  }
}

// Retain the exact UVs of the substrate to darken its wood or oilcloth grain.
function contact({ quad }, x, y, z, rx, rz, tile, width, middle, depth, col) {
  const xy = (i, j) => [x + i * rx, y, z + j * rz, i || j ? 1 : 0.16]
  for (let i = -1; i < 1; i++)
    for (let j = -1; j < 1; j++) {
      const a = xy(i, j + 1),
        c = xy(i + 1, j)
      quad(a, xy(i + 1, j + 1), c, xy(i, j), col, tile, [
        0.5 + a[0] / width,
        0.5 + (middle - a[2]) / depth,
        0.5 + c[0] / width,
        0.5 + (middle - c[2]) / depth,
      ])
    }
}

function telephoneNotes({ block, face, quad, seed, start }) {
  // A Bakelite wall box and a loose lead disappearing behind the receiver.
  const x = -0.269
  block(x, 0.896, 0.062, 0.107, 0.116, 0.041, 0x7c664c)
  block(x, 0.896, 0.082, 0.096, 0.102, 0.018, cream)
  block(x, 0.886, 0.099, 0.065, 0.07, 0.037, ink)
  for (const s of [-1, 1]) face(x + s * 0.033, 0.93, 0.093, 0.008, 0.007, 0x554742)
  arch(
    quad,
    x,
    0,
    0.047,
    [
      [0, 0.898, 0.006],
      [0, 0.197, 0.006],
      [-0.01, 0.156, 0.006],
      [-0.101, 0.135, 0.006],
    ],
    ink,
    4,
  )
  arch(
    quad,
    x,
    0,
    0.104,
    [
      [0, 0.884, 0.006],
      [-0.003, 0.731, 0.006],
      [0.017, 0.654, 0.006],
      [0.082, 0.602, 0.006],
      [0.156, 0.609, 0.006],
    ],
    ink,
    4,
  )
  block(-0.112, 0.609, 0.186, 0.009, 0.01, 0.172, ink)
  if (!start && seed % 4 === 0) return
  // Curled and pinned telephone list, then a faded snapshot on top.
  const slip = (u, v, d = 0) => [
    0.037 + u + v * 0.038,
    1.425 + v - u * 0.038,
    0.048 + d + Math.max(0, -v - 0.083) * 0.28,
  ]
  for (const [a, b] of [
    [-0.147, -0.083],
    [-0.083, 0.147],
  ]) {
    quad(slip(-0.1, a), slip(0.1, a), slip(0.1, b), slip(-0.1, b), bone)
  }
  // Sparse handwriting strokes at the scale of the postcard.
  for (let j = 0; j < 7; j++) {
    const y = 0.086 - j * 0.024
    for (let i = 0; i < 2; i++) {
      const x = i ? 0.015 : -0.084
      const end = x + 0.041 + ((seed >> (j + i * 4)) & 7) * 0.004
      const c = j === 0 ? oxide : blue
      quad(
        slip(x, y, 0.002),
        slip(end, y + 0.003, 0.002),
        slip(end, y + 0.006, 0.002),
        slip(x, y + 0.005, 0.002),
        c,
      )
    }
  }
  block(0.038, 1.557, 0.061, 0.017, 0.017, 0.021, oxide)
  if (!start && seed % 3 === 0) return
  const print = (u, v, d = 0) => [0.187 + u - 0.147 * v, 1.534 + v + 0.147 * u, 0.057 + d]
  quad(print(-0.092, -0.079), print(0.092, -0.079), print(0.092, 0.079), print(-0.092, 0.079), cream)
  quad(
    print(-0.084, -0.065, 0.002),
    print(0.084, -0.065, 0.002),
    print(0.084, 0.071, 0.002),
    print(-0.084, 0.071, 0.002),
    bone,
    12,
    [0.058, 0.31, 0.96, 0.957],
  )
  block(0.175, 1.606, 0.065, 0.014, 0.013, 0.019, brass)
}
