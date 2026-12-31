// Partition candidates run across the longer dimension. A doorway or its
// swept leaf always has priority. Distances are metres in a wall-local frame.
export function partition(w, d, exits, type, seed) {
  const passage = type === 'hall' || type === 'entry'
  if (!passage && (!['living', 'bed', 'junk', 'kitchen'].includes(type) || seed % 7 > 2)) return
  const turn = w > d,
    length = Math.max(w, d),
    width = Math.min(w, d)
  if (length < 4.15) return
  const side = turn ? 1 : 0
  for (const sign of [seed & 32 ? -1 : 1, seed & 32 ? 1 : -1]) {
    for (const recess of [1.53, 1.32, 1.79]) {
      const at = sign * (length / 2 - recess)
      if (Math.abs(at) < 0.49) continue
      if (exits.some((e) => e.side % 2 !== side && Math.abs(at - (turn ? -e.offset : e.offset)) < 1.04))
        continue
      const gap = width < 3 ? 1.59 : 2.03 + ((seed >> 6) & 3) * 0.14
      const center = width < 3 ? 0 : ((seed >> 8) % 3) * 0.25
      const panels = []
      for (const edge of [-1, 1]) {
        const x0 = center + edge * gap * 0.5,
          x1 = edge * (width * 0.5 - 0.045)
        const mid = (x0 + x1) * 0.5,
          span = Math.abs(x1 - x0)
        if (span < 0.19) continue
        panels.push({
          x0,
          x1,
          mid,
          span,
          edge,
          box: {
            x: turn ? -at : mid,
            z: turn ? mid : at,
            w: turn ? 0.19 : span,
            d: turn ? span : 0.19,
            h: 2.68,
            id: 'partition',
          },
        })
      }
      if (panels.length === 2) return { side, at, gap, center, panels, width }
    }
  }
}

const trim = 0x76432b,
  bead = 0xb27847,
  black = 0x341e17,
  brass = 0xe2ae5f
export function screenWall({ block, face, seed, type }, plan) {
  const { panels, center, gap, width } = plan
  const pine = seed & 4 ? 0x884c2e : 0x644036
  if (type === 'kitchen' || (type === 'living' && seed & 32)) {
    // A plaster opening with tiled cheeks, a painted rail and a stepped reveal.
    const enamel = seed & 4 ? 0x638378 : 0xb0b7ac
    for (const { mid, span, x0, edge } of panels) {
      block(mid, 1.33, 0, span, 2.66, 0.119, 0xd8ceb2, 7)
      block(mid, 0.712, 0, span, 1.424, 0.129, enamel, 5)
      block(mid, 1.442, 0, span, 0.04, 0.146, 0xf0dfc3)
      block(x0 + edge * 0.029, 1.093, 0, 0.06, 2.186, 0.163, enamel)
      block(mid, 0.056, 0, span, 0.112, 0.156, trim, 1)
    }
    block(center, 2.392, 0, gap, 0.557, 0.119, 0xd8ceb2, 7)
    block(center, 2.132, 0, gap, 0.046, 0.172, enamel)
    for (const sign of [-1, 1])
      for (let j = 0; j < 3; j++)
        block(
          center + sign * (gap * 0.5 - 0.094 + j * 0.024),
          2.205 + j * 0.051,
          0,
          0.188 - j * 0.048,
          0.053,
          0.143,
          0xb5a68d,
        )
    return
  }
  // Opaque bottom panels, mitred frame and reeded amber transom.
  for (const { mid, span, x0, edge } of panels) {
    block(mid, 1.33, 0, span, 2.66, 0.106, pine, 1)
    const count = Math.max(1, Math.round(span / 0.54))
    const cell = span / count
    for (let i = 0; i < count; i++) {
      const x = mid + cell * (i + 0.5 - count / 2)
      for (const y of [0.474, 1.514]) {
        const h = y < 1 ? 0.66 : 1.18
        block(x, y, 0, cell - 0.092, h, 0.118, black)
        block(x, y, 0, cell - 0.123, h - 0.043, 0.124, y < 1 ? trim : 0x6b7770, y < 1 ? 1 : 7)
        if (y > 1)
          for (let a = -2; a <= 2; a++)
            block(x + (a * (cell - 0.124)) / 5, y, 0, 0.012, h - 0.046, 0.131, 0xa99b71)
      }
      block(x - cell / 2, 0.99, 0, 0.04, 2.16, 0.136, trim, 1)
    }
    block(x0 + edge * 0.04, 1.11, 0, 0.086, 2.22, 0.164, trim, 1)
    block(x0 + edge * 0.05, 1.11, 0, 0.021, 2.15, 0.178, bead)
    for (const [y, h] of [
      [0.097, 0.147],
      [0.835, 0.048],
      [2.145, 0.053],
    ])
      block(mid, y, 0, span, h, 0.152, trim, 1)
    for (const y of [0.18, 0.874, 2.108]) block(mid, y, 0, span, 0.016, 0.16, bead)
  }
  block(0, 2.425, 0, width - 0.09, 0.51, 0.129, pine, 1)
  const count = Math.max(4, Math.ceil(gap / 0.34))
  for (let j = 0; j < count; j++) {
    const x = center + gap * ((j + 0.5) / count - 0.5)
    block(x, 2.374, 0, gap / count - 0.04, 0.29, 0.138, 0x482d21)
    block(x, 2.374, 0, gap / count - 0.061, 0.268, 0.142, seed & 1 ? 0xb29062 : 0x77978b, 7)
    block(x, 2.374, 0, 0.017, 0.26, 0.149, bead)
  }
  for (const y of [2.172, 2.556]) block(0, y, 0, width - 0.086, 0.071, 0.186, trim, 1)
  block(0, 2.106, 0, width - 0.085, 0.035, 0.193, bead)
}

// Details are drawn in the existing wall batch and never add an interaction.
export function recess({ block, face, top, tube, lathe, quad, type, seed }, W, depth) {
  const d = depth
  const stone = type === 'bath' || type === 'wc'
  const paint = stone ? 0xa2b9ae : 0xb7956e
  const wood = stone ? 0xc2c4aa : trim
  const interior = W - 0.19
  block(0, 1.33, 0.07, W, 2.62, 0.055, paint, stone ? 5 : 7)
  for (let s of [-1, 1]) {
    block(s * (W / 2 - 0.047), 1.32, d * 0.5 + 0.02, 0.094, 2.64, d - 0.04, wood, stone ? 0 : 1)
    block(s * (W / 2 - 0.045), 1.29, d, 0.067, 2.58, 0.024, stone ? paint : bead)
  }
  block(0, 2.39, d * 0.5, W, 0.48, d, wood, 1)
  for (const y of [0.12, 0.87, 2.146]) {
    block(0, y, d * 0.5, W, 0.088, d + 0.028, wood, 1)
    block(0, y + 0.022, d + 0.021, W, 0.012, 0.011, brass)
  }
  // Drawerless shoe rack with worn shelves and a dense row of old records.
  for (const y of [0.453, 1.474]) block(0, y, d * 0.5, interior, 0.04, d, wood, 1)
  const colors = stone
    ? [0xa6cacc, 0xc4b2a4, 0x598e81]
    : [0x62352b, 0xcba873, 0x544436, 0x324039, 0x352b29, 0x964534]
  for (let i = 0, x = -interior * 0.5 + 0.017; x < interior * 0.35; i++) {
    const n = Math.imul(seed ^ i, 2654435761) >>> 0
    const h = 0.21 + (n % 15) * 0.008
    const wide = 0.037 + ((n >> 8) & 7) * 0.005
    block(x + wide / 2, 0.475 + h / 2, d - 0.094, wide, h, 0.15, colors[n % colors.length])
    for (const y of [0.511, 0.444 + h]) face(x + wide / 2, y, d - 0.018, wide * 0.8, 0.009, bead)
    x += wide + 0.006
  }
  if (!stone) {
    const w = Math.min(0.53, interior * 0.77)
    block(0, 1.206, 0.11, w, 0.382, 0.026, black, 1)
    face(0, 1.206, 0.125, w - 0.03, 0.354, 0xddc8a2, seed & 8 ? 13 : 12)
    for (let i = 0; i < 3; i++) {
      if (i === 1 && seed & 1) continue
      let x = interior * ((i - 1) * 0.31 + 0.033 * Math.sin(seed + i))
      lathe(
        x,
        1.496,
        d * 0.67,
        [0, 0.068, 0.023, 0.073, 0.23, 0.074, 0.259, 0.048, 0.286, 0.048, 0.288, 0],
        colors[i],
        9,
      )
      tube(x, 1.79, d * 0.67, 0.03, 0.054, brass)
      face(x, 1.627, d * 0.67 + 0.076, 0.077, 0.074, 0xc5b794)
    }
  } else {
    for (let i = 0; i < 4; i++) {
      const x = ((i - 1.5) * interior) / 5
      lathe(x, 1.5, d * 0.7, [0, 0.052, 0.196, 0.056, 0.22, 0.022, 0.262, 0.022, 0.262, 0], colors[i % 3])
      tube(x, 1.756, d * 0.7, 0.043, 0.026, trim)
    }
  }
}

export function casing({ block, face, quad, seed, type }, off, wet) {
  const c = wet ? 0xab9d75 : bead
  for (const sign of [-1, 1]) {
    const x = off + 0.666 * sign
    block(x, 1.075, 0.066, 0.046, 2.15, 0.064, trim, 1)
    block(x, 1.075, 0.103, 0.012, 2.15, 0.013, c)
    block(x, 0.122, 0.104, 0.085, 0.244, 0.027, black, 1)
    block(x, 0.26, 0.097, 0.085, 0.026, 0.038, trim, 1)
    // Small chips exposing pale wood underneath the stain.
    for (let j = 0; j < 8; j++) {
      const y = 0.33 + ((seed + 53 * j * j) % 207) * 0.008
      face(x + 0.01 * sign, y, 0.111, 0.005, 0.011 + j * 0.002, 0xe6c295)
    }
  }
  block(off, 2.224, 0.068, 1.42, 0.054, 0.065, trim, 1)
  block(off, 2.254, 0.077, 1.436, 0.011, 0.073, bead)
  if (type === 'hall' || type === 'entry' || type === 'store') {
    block(off, 2.386, 0.067, 1.32, 0.248, 0.086, black, 1)
    for (let i = -2; i <= 2; i++) {
      block(off + 0.254 * i, 2.387, 0.112, 0.221, 0.192, 0.017, 0x85775e, 7)
      block(off + 0.254 * i, 2.387, 0.124, 0.023, 0.195, 0.017, trim, 1)
    }
  }
}
