// Local wall coordinates in metres. All of the cloth is baked into the static
// batch so a pleat, a button or a row of stitching adds no render pass.
const { sin, cos, PI, abs, exp } = Math
const velvet = 15,
  timber = 1,
  bronze = 0xd7ac66,
  walnut = 0x74452e,
  umber = 0x402823
const sheets = [0xf2ebd9, 0xd5d9ce, 0xe4d9c1]
const wool = [0xc15c3d, 0x80aca7, 0xad8660, 0x7393b1]
const linen = [0xccddee, 0xf0d1aa, 0xaec9c5, 0xe2c8b2]

// +X across the panel, +V towards the wall on a seat or upwards on a back.
// The last component is baked occlusion, interpolated by the existing shader.
function panel(api, x, y, z, W, H, D, color, back, mode, phase) {
  const pillow = mode === 'pillow',
    seat = mode === 'seat',
    tufted = mode === 'back'
  const nx = tufted ? 8 : pillow ? 10 : 6,
    ny = pillow ? 8 : 6
  const a = pillow ? 0.122 * sin(phase) : 0
  const point = (u, v, d, k) => {
    const dx = u * (W * 0.5 - (pillow ? 0.051 : 0.033) * v ** 6)
    const dy = v * (H * 0.5 - (pillow ? 0.032 : 0.028) * u ** 6)
    if (back) return [x + dx, y + dy, z + d - 0.049 * v, k]
    return [x + dx + a * dy, y + d, z - dy + a * dx, k]
  }
  // The compression follows the sitter, the pillow crease and two recessed
  // buttons respectively; the surrounding upholstery keeps its loft.
  function shape(u, v) {
    const puff = (1 - u ** 4) * (1 - v ** 4)
    let h = 0.5 * D - 0.031 + 0.042 * puff
    let k = 0.69 + 0.39 * puff
    if (seat) {
      const hollow = exp(-3 * (u * u + (v - 0.12) ** 2))
      h -= hollow * (0.038 + 0.019 * sin(phase))
      k = (k - 0.36 * hollow) * (1 - 0.52 * v ** 4 * (v > 0))
    } else if (pillow) {
      const wrinkle = sin(16 * u + 4 * v) * v ** 4 + sin(16 * v - 2 * u) * u ** 4
      const dent = exp(-3 * ((u - 0.16) ** 2 + (v + 0.11) ** 2))
      h += 0.06 * puff - 0.089 * dent + 0.016 * wrinkle
      k += 0.21 * wrinkle - 0.37 * dent
    } else if (tufted) {
      const du = abs(u) - 0.5
      const pit = exp(-52 * (du * du + v * v))
      const crease = exp(-26 * (abs(du) - abs(v) * 0.82) ** 2)
      h -= 0.044 * pit + 0.009 * crease
      k = (k - 0.61 * pit - 0.19 * crease) * (1 - 0.44 * v ** 4 * (v < 0))
    } else {
      const shadow = exp(-2.6 * ((u + 0.66) ** 4 * 76 + v ** 4))
      k -= 0.58 * shadow
    }
    return point(u, v, h, k)
  }
  const rows = []
  for (let j = 0; j <= ny; j++) {
    const row = []
    const v = (j * 2) / ny - 1
    for (let i = 0; i <= nx; i++) row.push(shape((i * 2) / nx - 1, v))
    if (j) {
      const prev = rows[j - 1]
      for (let i = 0; i < nx; i++) {
        const tint = pillow && (i === 1 || i === nx - 2) ? 0xa3b2af : color
        const scale = tufted || seat ? 0.58 : 1
        api.quad(prev[i], prev[i + 1], row[i + 1], row[i], tint, pillow || mode === 'mattress' ? 0 : velvet, [
          (i * scale) / nx,
          ((j - 1) * scale) / ny,
          ((i + 1) * scale) / nx,
          (j * scale) / ny,
        ])
      }
    }
    rows.push(row)
  }
  // Keep the welting on the same perimeter as the face, even at compressed corners.
  const rim = []
  const border = (i, j) => {
    const u = (i * 2) / nx - 1,
      v = (j * 2) / ny - 1
    rim.push([
      point(u * 0.97, v * 0.97, -D * 0.5, 0.36),
      point(u * 1.055, v * 1.056, D * 0.5 - 0.059, 0.63),
      point(u * 1.062, v * 1.062, D * 0.5 - 0.048, 1.34),
      rows[j][i],
    ])
  }
  for (let i = 0; i < nx; i++) border(i, 0)
  for (let i = 0; i < ny; i++) border(nx, i)
  for (let i = nx; i > 0; i--) border(i, ny)
  for (let i = ny; i > 0; i--) border(0, i)
  for (let i = 0; i < rim.length; i++) {
    const l = rim[i],
      r = rim[(i + 1) % rim.length]
    for (let n = 0; n < 3; n++) api.quad(l[n], r[n], r[n + 1], l[n + 1], color, 0)
  }
  if (tufted) {
    for (const sign of [-1, 1]) {
      const [cx, cy, cz] = shape(0.5 * sign, 0)
      const stud = (a, d) => [cx + 0.017 * sin(a), cy + 0.017 * cos(a), cz + d]
      for (let i = 0; i < 6; i++) {
        const a = (i * PI) / 3,
          b = ((i + 1) * PI) / 3
        api.quad(stud(a, 0.001), stud(b, 0.001), stud(b, 0.029), stud(a, 0.029), umber)
      }
      api.quad(stud(0, 0.03), stud((5 * PI) / 3, 0.03), stud((4 * PI) / 3, 0.03), stud(PI, 0.03), 0xb48156)
      api.quad(stud(PI, 0.03), stud((2 * PI) / 3, 0.03), stud(PI / 3, 0.03), stud(0, 0.03), 0x81513b)
    }
  }
}

// Shaped grid running from the uneven hanging hem over the lip of the seat.
// The cloth changes direction around the edge instead of ending at a sharp angle.
function cover(api, bed, seed) {
  const P = (seed % 37) * 0.29
  const N = bed ? 20 : 12
  const x0 = bed ? 0.246 : (seed & 2 ? -0.23 : 0.248) + 0.065 * sin(P)
  const width = bed ? 1.037 : 0.531 + 0.093 * cos(P * 0.4)
  const edge = bed ? 0.992 : 0.803
  const c = wool[((seed >>> 5) ^ (seed >>> 13)) % wool.length]
  const lip = bed ? 0.546 : 0.505
  const path = [
    [0, 0.024, -0.322],
    [0.035, 0.025, -0.296],
    [0.056, 0.025, -0.272],
    [0.168, 0.023, -0.182],
    [0.255, 0.017, -0.072],
    [0.302, 0.007, -0.026],
    [0.337, -0.019, -0.003],
    [0.37, -0.055, 0.009],
  ]
  const n = bed ? 12 : 6
  for (let j = 1; j <= n; j++)
    path.push([0.37 + (0.63 * j) / n, -0.055 - ((bed ? 0.827 : 0.393) * j) / n, 0.009])
  function point(i, j) {
    const [t, dz, dy] = path[j]
    const u = i / N
    const fold = sin(u * 29 + 3 * t + P) + 0.58 * cos(u * 47 + 7 * t)
    const hanging = Math.max(0, 1 - t / 0.335)
    const puff = Math.max(0, Math.min(1, (t - 0.3) * 11))
    const hem = 0.054 * sin(6 * u + P) + 0.057 * u + 0.035 * fold
    const welt = sin(PI * u)
    const rolled = (1 - u) ** 8
    const ridge = exp(-168 * (u - 0.33 - 0.155 * sin(P + 4.8 * t)) ** 2)
    const quilt = bed ? 0.014 * cos(10 * PI * u) * cos(8 * PI * t) : 0.003 * cos(4 * PI * t)
    const wrinkles = 0.009 * fold + 0.013 * sin(u * 11 - t * 8 + P) + quilt + 0.05 * ridge
    const X =
      x0 +
      (u - 0.5) * width +
      (t - 0.5) * 0.038 * sin(P) +
      0.049 * cos(t * 6 + P) * rolled +
      (bed ? 0.062 * puff * rolled : 0)
    // Keep the blanket clear of the maximum height of the mattress. Its
    // lower seam is tucked into the upholstery to avoid cracks at grazing angles.
    const support = bed ? 0.538 : 0.509
    const Y =
      lip +
      dy +
      hanging * hem +
      puff *
        Math.max(
          support - lip - dy,
          wrinkles + 0.019 * welt + (bed ? 0.049 : 0.025) * rolled * (1 + 0.4 * sin(10 * t)),
        )
    const Z =
      edge +
      dz +
      (0.013 * fold + 0.016 * welt) * (1 - puff) +
      t ** 7 * (0.025 * fold + 0.015 * cos(5 * u + P))
    const shade = (0.95 + 0.15 * fold + 9 * quilt - 0.24 * hanging) * (1 - 0.54 * t ** 9)
    return [X, Y, Z, shade]
  }
  let prev
  for (let j = 0; j < path.length; j++) {
    const row = []
    for (let i = 0; i <= N; i++) row.push(point(i, j))
    if (j > 0) {
      for (let i = 0; i < N; i++) {
        const band = i === 1 || i === N - 2 || j === 2
        const trim = i === 0 || i === N - 1 || j === 1
        const shade = band ? 0xe8ce98 : trim ? 0x63443a : c
        api.quad(prev[i], prev[i + 1], row[i + 1], row[i], shade, velvet, [
          i / N,
          path[j - 1][0],
          (i + 1) / N,
          path[j][0],
        ])
      }
      for (const i of [0, N]) {
        const a = i === 0 ? prev[i] : row[i],
          b = i === 0 ? row[i] : prev[i]
        const under = (q, f) => [
          q[0],
          q[1] - (i === 0 ? 0.119 : 0.099) * Math.sqrt(f[0]),
          q[2] - 0.036 * (1 - f[0]),
          0.17,
        ]
        api.quad(a, b, under(b, path[i === 0 ? j : j - 1]), under(a, path[i === 0 ? j - 1 : j]), 0x64493b)
      }
    } else {
      for (let i = 0; i < N; i++) {
        const l = row[i],
          r = row[i + 1]
        const tassel = (f, h) => [
          l[0] * (1 - f) + r[0] * f,
          l[1] * (1 - f) + r[1] * f - h,
          l[2] * (1 - f) + r[2] * f,
          0.8,
        ]
        const len = 0.032 + 0.009 * sin(11 * i + P)
        api.quad(tassel(0.25, len), tassel(0.47, len + 0.004), tassel(0.7, 0), tassel(0.14, 0), 0xf2dcab)
      }
    }
    prev = row
  }
}

export function upholstery(api, W, bed, color) {
  const { seed, block, face, lathe } = api
  const p = (seed % 197) * 0.17,
    D = bed ? 0.946 : 0.758
  // Recessed timber plinth. The slippers can tuck under its front edge.
  block(0, 0.244, D / 2 + 0.032, W - 0.043, 0.264, D, walnut, timber)
  face(0, 0.24, D + 0.033, W - 0.118, 0.174, 0x693c2b, timber, 0.84)
  face(0, 0.319, D + 0.034, W - 0.081, 0.017, 0xa46a45, timber)
  face(0, 0.354, D + 0.034, W - 0.06, 0.048, umber)
  for (const side of [-1, 1]) {
    const x = side * (W * 0.5 - 0.088)
    lathe(x, 0, D - 0.053, [0, 0.041, 0.065, 0.047, 0.075, 0.057, 0.129, 0.059], umber, 8)
    block(x, 0.44, D * 0.5 + 0.04, 0.151, 0.41, D - 0.048, bed ? walnut : color, bed ? timber : velvet)
    face(x, 0.431, D + 0.017, 0.105, 0.327, bed ? 0x824d30 : color, timber)
    // Bent laminated cap with a softly rolled nose.
    const cap = [
      [0.053, 0.686],
      [D - 0.044, 0.686],
      [D + 0.012, 0.675],
      [D + 0.04, 0.655],
      [D + 0.039, 0.635],
      [D + 0.031, 0.624],
      [D - 0.04, 0.625],
      [0.053, 0.625],
    ]
    for (let i = 1; i < cap.length; i++) {
      const point = (j, side) => [x + side * 0.086, cap[j][1], cap[j][0]]
      api.quad(
        point(i, -1),
        point(i, 1),
        point(i - 1, 1),
        point(i - 1, -1),
        i === 2 ? 0xbc8356 : walnut,
        timber,
      )
    }
    for (const s of [-1, 1]) {
      const p = (j) => [x + s * 0.086, cap[j][1], cap[j][0]]
      for (const [a, b, c, d] of [
        [0, 1, 6, 7],
        [1, 2, 5, 6],
        [2, 3, 4, 5],
      ]) {
        if (s > 0) api.quad(p(a), p(b), p(c), p(d), walnut, timber)
        else api.quad(p(d), p(c), p(b), p(a), walnut, timber)
      }
    }
    for (const y of [0.309, 0.562]) face(x, y, D + 0.018, 0.018, 0.018, bronze)
  }
  if (bed) {
    block(0, 0.596, 0.056, W - 0.035, 0.415, 0.102, walnut, timber)
    block(0, 0.797, 0.056, W - 0.017, 0.047, 0.122, 0x99593b, timber)
    for (const side of [-1, 1]) {
      face(side * W * 0.22, 0.685, 0.109, W * 0.423, 0.145, umber)
      face(side * W * 0.22, 0.685, 0.111, W * 0.401, 0.126, 0xa66c45, timber)
    }
    panel(api, 0, 0.437, 0.539, W - 0.39, 0.839, 0.165, sheets[seed % 3], false, 'mattress', p)
    panel(api, -0.544, 0.551, 0.57, 0.465, 0.656, 0.149, sheets[(seed >>> 3) % 3], false, 'pillow', p)
  } else {
    block(0, 0.509, 0.108, W - 0.014, 0.636, 0.119, color, velvet)
    const span = (W - 0.325) / 3
    for (let i = -1; i <= 1; i++) {
      const sag = 0.011 * (1 + sin(p + 4 * i))
      panel(api, i * span, 0.429 - sag, 0.533, span - 0.03, 0.493, 0.17, color, false, 'seat', p + i * 3)
      panel(api, i * span, 0.645 - sag, 0.235, span - 0.028, 0.409, 0.174, color, true, 'back', p)
    }
  }
  cover(api, bed, seed)
}

// The tie pinches all pleats onto a single band. Independent hanging lengths
// and asymmetric scallops keep even a mirrored pair from looking duplicated.
export function curtains(api, W, widths) {
  const { seed, block, lathe, quad } = api
  const f = W * 0.5,
    phase = (seed % 83) * 0.43
  const tint = linen[(seed >>> 3) % linen.length]
  const band = seed & 1 ? 0x80573b : 0x986039
  block(0, 2.382, 0.314, W + 0.113, 0.023, 0.023, bronze)
  for (const sign of [-1, 1]) {
    const tone = phase + sign
    const tied = 0.37 + 0.045 * sin(tone)
    const span = W * widths[sign < 0 ? 0 : 1]
    const lift = (api.type === 'kitchen' ? 0.77 : 0.41) + 0.085 * sin(tone)
    const narrow = api.type === 'balcony' ? 0.12 : 0.36
    const levels = [
      0,
      0.023,
      0.109,
      tied - 0.12,
      tied - 0.026,
      tied - 0.012,
      tied + 0.014,
      tied + 0.03,
      tied + 0.136,
      0.73,
      0.89,
      0.967,
      0.987,
      1,
    ]
    const folds = 4 + ((seed >>> 1) % 2)
    const N = folds * 4
    let prev
    for (let j = 0; j < levels.length; j++) {
      const t = levels[j],
        row = []
      const pinch = exp(-49 * (t - tied) ** 2)
      const drift = sin(t * PI) * 0.044
      for (let i = 0; i <= N; i++) {
        const u = i / N
        const wave = sin(2 * PI * folds * u + 0.31 * sin(12 * u + tone + t * 7) + 0.6 * drift)
        const crease = 0.5 * wave + 0.5
        const x =
          sign * (f + 0.009 + drift - span * u * (0.785 + 0.205 * t - narrow * pinch - 0.121 * sin(PI * t)))
        const y =
          lift +
          (2.36 - lift) * t +
          (0.032 * cos(6 * u + tone) + 0.024 * wave) * (1 - t) ** 5 -
          0.017 * pinch * u
        const z = 0.342 + 0.035 * wave * (1 - 0.46 * pinch) + 0.021 * sin(PI * u) + 0.057 * (1 - t) ** 5
        const k = (0.51 + 0.85 * crease) * (0.77 + 0.33 * t) * (1 - 0.27 * pinch)
        row.push([x, y, z, k])
        if (j === levels.length - 1 && i % 4 === 1) block(x, 2.371, z, 0.017, 0.045, 0.017, bronze)
      }
      if (prev) {
        for (let i = 0; i < N; i++) {
          const l = sign > 0 ? i + 1 : i,
            r = sign > 0 ? i : i + 1
          const tie = j === 5 || j === 7
          const col = tie || j === 13 ? band : j === 6 ? bronze : tint
          quad(prev[l], prev[r], row[r], row[l], col, tie ? 0 : velvet, [l / N, levels[j - 1], r / N, t])
        }
      }
      if (j === 6) {
        const [x, y, z] = row[N - 1]
        lathe(
          x,
          y - 0.181,
          z + 0.037,
          [0, 0.032, 0.079, 0.013, 0.1, 0.021, 0.11, 0.009, 0.185, 0.005],
          bronze,
          7,
        )
        block(x, y, z + 0.017, 0.011, 0.012, 0.044, bronze)
      }
      prev = row
    }
    block(sign * (f + 0.049), 2.383, 0.314, 0.03, 0.05, 0.049, walnut)
  }
  if (api.type === 'living' || api.type === 'kitchen' || seed & 4) {
    // Two sagging runs with a central pin. A woven hem catches the window light.
    let prev
    for (let i = 0; i <= 36; i++) {
      const u = i / 36
      const sag = 0.125 * abs(sin(2 * PI * u))
      const fold = sin(24 * PI * u + phase)
      const x = (u - 0.5) * W,
        z = 0.423 + fold * 0.017
      const k = 0.87 + 0.29 * fold
      const y = 2.303 - sag + 0.009 * fold
      const row = [
        [x, y, z, k],
        [x, y + 0.016, z, k],
        [x, 2.365, z - 0.043, k],
      ]
      if (prev) {
        quad(prev[0], row[0], row[1], prev[1], bronze)
        quad(prev[1], row[1], row[2], prev[2], tint, velvet, [(i - 1) / 36, 0, u, 0.179])
      }
      prev = row
    }
  }
}
