// Bound in the same rest space as the skeleton, including the articulated
// details. No transparent decals or separate meshes on moving heads.
const { sin, cos, PI } = Math
const pitch = 0x130f13,
  blood = 0x751a1c,
  wet = 0x491721,
  brass = 0xb47f42,
  iron = 0x938f78,
  pewter = 0x645a51,
  ivory = 0xeacb91,
  red = 0xff4112,
  light = 0xffc65a
const sides = [-1, 1]

function downstairs(b) {
  const { joint, use, line, lobe, sweep, hoop, rng, mould: m } = b
  use('head')
  // Sunk eye, brow, slipped dental wires. Mouth stretches independently.
  lobe(wet, 0.104, 1.627, 0.248, 0.05, 0.044, 0.031)
  lobe(0xb9a06c, 0.106, 1.624, 0.269, 0.034, 0.023, 0.018)
  lobe(pitch, 0.1, 1.624, 0.285, 0.013, 0.017, 0.006)
  lobe(light, 0.111, 1.632, 0.29, 0.005)
  sweep(0x714136, [
    [0.049, 1.638, 0.276, 0.015],
    [0.092, 1.659, 0.276, 0.026],
    [0.127, 1.663, 0.254, 0.022],
    [0.16, 1.62, 0.2, 0.01],
  ])
  for (let j = 0; j < 4; j++) {
    const x = 0.152 - j * 0.013
    line(j % 2 ? 0x6c433c : 0x906c52, [x, 1.61, 0.26], [x - 0.014, 1.57 + rng() * 0.032, 0.264], 0.004, 0.001)
  }
  joint('chew', 0.05, 1.49, 0.185, 'head')
  sweep(wet, [
    [-0.019, 1.474, 0.226, 0.02],
    [-0.013, 1.408, 0.263, 0.024],
    [0.041, 1.391, 0.284, 0.018],
    [0.111, 1.409, 0.265, 0.025],
    [0.124, 1.481, 0.217, 0.011],
  ])
  for (let i = -3; i <= 3; i++) {
    const x = 0.048 + i * 0.016,
      y = 1.4 + Math.abs(i) * 0.006
    line(
      i === -1 ? brass : ivory,
      [x, y, 0.284],
      [x - 0.003, y + 0.01 + rng() * 0.026, 0.295],
      0.008,
      0.005,
      5,
    )
  }
  for (const s of sides) {
    use('spine')
    const width = (m === 2 ? 0.298 : 0.23) * s
    sweep(
      m === 0 ? 0x45535a : 0x423431,
      [
        [0.01, 1.446, 0.039, 0.055],
        [s * 0.119, 1.43, 0.041, 0.091],
        [width, 1.384, 0.016, 0.077],
        [width, 1.321, 0.013, 0.05],
      ],
      7,
    )
    sweep(
      0x4a3230,
      [
        [s * 0.118, 1.424, 0.107, 0.023],
        [s * 0.168, 1.315, 0.136, 0.015],
        [s * 0.127, 1.165, 0.101, 0.008],
        [0, 1.028, 0.114, 0.005],
      ],
      5,
    )
    if (m === 2 || (m === 0 && s > 0)) {
      joint('loose' + s, width, 1.354, 0.052)
      for (let i = -1; i <= 1; i++) {
        const x = width + i * 0.032
        sweep(
          i ? 0x353b40 : 0x5a5750,
          [
            [x, 1.383, 0.08, 0.03, 0.014],
            [x + s * 0.057, 1.269, 0.079, 0.02, 0.012],
            [x + s * 0.027, 1.2 - rng() * 0.21, 0.099, 0.009, 0.004],
            [x + s * 0.047, 1.037 - rng() * 0.14, 0.12, 0.001],
          ],
          5,
        )
      }
    }
  }
  use('cage')
  lobe(blood, -0.042, 1.217, 0.183, 0.062, 0.08, 0.031)
  for (let i = -1; i <= 1; i++)
    line(wet, [-0.042 + i * 0.02, 1.261, 0.21], [-0.065 + i * 0.018, 1.162, 0.203], 0.005, 0.001)
  hoop(iron, -0.046, 1.19, 0.209, 0.051, 0.082, 0.004)
}
function mourner(b) {
  const { use, joint, line, lobe, sweep, rng, mould: m } = b
  use('head')
  const hem = m === 2 ? 0x402127 : m === 1 ? 0x352f31 : 0x43463d
  for (const s of sides) {
    // Candle-black sockets under a chipped ceramic mask.
    lobe(pitch, s * 0.056, 1.799, 0.192, 0.042, 0.025, 0.014)
    lobe(0x8e462e, s * 0.057, 1.795, 0.205, 0.018, 0.015, 0.007)
    lobe(red, s * 0.057, 1.796, 0.211, 0.005)
    sweep(0xa89778, [
      [s * 0.013, 1.819, 0.212, 0.008],
      [s * 0.054, 1.829, 0.197, 0.013],
      [s * 0.111, 1.815, 0.167, 0.008],
    ])
    sweep(hem, [
      [0.004, 1.935, 0.092, 0.04],
      [s * 0.092, 1.905, 0.116, 0.039],
      [s * 0.152, 1.839, 0.099, 0.041],
      [s * 0.144, 1.675, 0.129, 0.023],
    ])
    joint('veil' + s, s * 0.142, 1.828, 0.049, 'head')
    for (let i = 0; i < 8; i++) {
      const u = i / 7,
        x = s * (0.117 + u * 0.062),
        tail = (m === 0 ? 0.65 : m === 1 ? 0.4 : 0.91) + 0.18 * rng()
      sweep(
        i % 3 ? hem : 0x716555,
        [
          [x, 1.87, -0.03 + 0.119 * u, 0.026, 0.016],
          [x, 1.697, 0.041 + 0.1 * u, 0.031, 0.019],
          [x * 1.48, 1.519, 0.066 + 0.064 * u, 0.035, 0.015],
          [x * (1.92 - 0.39 * u), 1.83 - tail, 0.07 + 0.07 * u, 0.018, 0.012],
          [x * 1.58, 1.76 - tail, 0.084 + 0.08 * u, 0.001],
        ],
        5,
      )
    }
    use('spine')
    for (let i = 0; i < 9; i++) {
      const u = i / 8
      lobe(
        i % 3 === 2 ? brass : 0x534c45,
        s * 0.14 * u,
        1.344 + 0.196 * u * u,
        0.179 - 0.098 * u * u,
        0.013,
        0.018,
        0.011,
        6,
      )
    }
    use('head')
  }
  sweep(
    0x554239,
    [
      [0.052, 1.92, 0.151, 0.003],
      [0.023, 1.86, 0.201, 0.006],
      [0.037, 1.837, 0.205, 0.003],
      [-0.003, 1.8, 0.21, 0.001],
    ],
    4,
  )
  use('spine')
  line(brass, [0, 1.35, 0.175], [0, 1.249, 0.171], 0.009)
  line(brass, [-0.026, 1.31, 0.175], [0.026, 1.31, 0.175], 0.006)
}
function valves(b) {
  const { use, line, sweep, lobe, hoop, mould: m } = b
  use('head')
  for (const s of sides) {
    const x = s * 0.066,
      y = 1.601
    // Smoked glass lenses, one can be blind. A hairline split catches light.
    lobe(pitch, x, y, 0.262, 0.059, 0.054, 0.033)
    lobe(0x36443c, x, y, 0.28, 0.052, 0.049, 0.024)
    if (s < 0 || m === 2) {
      lobe(0x9e8e52, x + 0.006, y - 0.01, 0.302, 0.015, 0.017, 0.003)
      lobe(pitch, x + 0.004, y - 0.009, 0.306, 0.007, 0.012, 0.003)
      lobe(light, x + 0.01, y - 0.004, 0.309, 0.004)
    } else {
      sweep(
        0xbac3ad,
        [
          [x - 0.014, y + 0.041, 0.294, 0.002],
          [x - 0.007, y + 0.003, 0.307, 0.003],
          [x + 0.009, y - 0.01, 0.307, 0.001],
          [x + 0.027, y - 0.036, 0.3, 0.002],
        ],
        4,
      )
      line(iron, [x - 0.007, y + 0.004, 0.308], [x - 0.042, y - 0.018, 0.297], 0.001)
    }
    line(0xbfcbc5, [x - 0.031, y + 0.02, 0.302], [x - 0.008, y + 0.035, 0.298], 0.004, 0.002, 4)
    line(pewter, [x + s * 0.051, 1.619, 0.248], [s * 0.149, 1.618, 0.076], 0.013)
    if (s > 0 || m === 1) {
      const tip = m === 0 ? 0.179 : 0.217
      line(0x212421, [x, 1.479, 0.233], [s * tip, 1.435, 0.248], 0.046, 0.062, 9)
      line(0x63563a, [s * tip, 1.435, 0.205], [s * tip, 1.435, 0.296], 0.072, 0.068, 10)
      for (let j = 0; j < 4; j++)
        hoop(j ? pewter : pitch, s * tip, 1.435, 0.302, 0.02 + j * 0.014, 0.02 + j * 0.014, 0.005, 11)
    }
  }
  for (let i = -3; i <= 3; i++) {
    const y = 1.445 + 0.011 * i,
      r = 0.046 - 0.003 * i * i
    line(pewter, [-r, y, 0.346], [r, y, 0.346], 0.0025)
  }
  use('spine')
  for (let j = 0; j < 4; j++) {
    const y = 0.715 + j * 0.042
    sweep(
      j % 2 ? 0x1d2729 : 0x41463c,
      [
        [-0.236, y, 0.07, 0.008],
        [-0.125, y - 0.021, 0.206, 0.014],
        [0, y - 0.022, 0.232, 0.016],
        [0.115, y + 0.016, 0.209, 0.016],
        [0.235, y + 0.025, 0.07, 0.005],
      ],
      5,
    )
  }
}
function switchboard(b) {
  const { use, block, line, lobe, sweep, hoop, joint, mould: m } = b
  use('head')
  for (const s of sides) {
    line(0x271b20, [s * 0.154, 1.44, 0.084], [s * 0.154, 1.73, 0.084], 0.022)
    for (const y of [1.448, 1.722]) lobe(brass, s * 0.147, y, 0.107, 0.011, 0.011, 0.006)
    // Sleeved pair of unconnected phone leads, swinging out of phase.
    joint('cord' + s, s * 0.147, 1.44, 0.015, 'head')
    const x = s * (m === 0 ? 0.35 : 0.245),
      y = m === 2 ? 1.197 : 0.964
    sweep(
      pitch,
      [
        [s * 0.147, 1.441, 0.018, 0.013],
        [x, 1.35, 0.055, 0.011],
        [x + s * 0.036, 1.12, 0.102, 0.009],
        [x, y, 0.19, 0.009],
      ],
      6,
    )
    line(0x341717, [x, y, 0.19], [x, y - 0.061, 0.19], 0.017)
    line(brass, [x, y - 0.061, 0.19], [x, y - 0.099, 0.19], 0.009)
    use('spine')
    sweep(
      0xb19c81,
      [
        [s * 0.117, 1.423, 0.032, 0.029],
        [s * 0.135, 1.355, 0.117, 0.038],
        [s * 0.059, 1.302, 0.158, 0.026],
        [s * 0.026, 1.236, 0.165, 0.003],
      ],
      5,
    )
    for (let j = 0; j < 4; j++)
      line(0x542630, [s * 0.052, 1.058 - j * 0.032, 0.167], [s * 0.139, 1.079 - j * 0.033, 0.129], 0.004)
    use('head')
  }
  hoop(0x69262a, 0, 1.59, 0.174, 0.085, 0.076, 0.012, 20)
  for (let k = 0; k < 11; k++) {
    const a = (PI * 2 * k) / 11
    line(
      k % 3 === 1 ? brass : ivory,
      [0.082 * cos(a), 1.59 + 0.074 * sin(a), 0.174],
      [0.056 * cos(a + 0.07), 1.59 + 0.037 * sin(a + 0.07), 0.193],
      0.009,
      0.001,
      5,
    )
  }
  block(brass, 0.121, 1.517, 0.158, 0.051, 0.013, 0.021)
}
function escapement(b) {
  const { line, lobe, hoop, use, joint, mould: m } = b
  use('head')
  const y = 1.431
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6
    lobe(i % 3 ? pewter : brass, 0.46 * sin(a), y + 0.46 * cos(a), 0.094, 0.012, 0.012, 0.007, 6)
    if (i % 3) continue
    line(
      pitch,
      [0.315 * sin(a), y + 0.315 * cos(a), 0.076],
      [0.431 * sin(a), y + 0.431 * cos(a), 0.075],
      0.012,
    )
  }
  // Broken enamel surrounding a deep iris with a moving aperture.
  hoop(0x4f261c, 0, y, 0.072, 0.44, 0.44, 0.009, 36)
  hoop(brass, 0, y, 0.136, 0.285, 0.22, 0.01, 24)
  lobe(pitch, 0, y, 0.139, 0.261, 0.198, 0.074, 24)
  lobe(0xc59961, 0, y, 0.174, 0.226, 0.145, 0.052, 22)
  joint('aperture', 0, y, 0.213, 'head')
  lobe(0x9d4024, 0, y, 0.225, 0.129, 0.125, 0.025, 20)
  hoop(wet, 0, y, 0.239, 0.13, 0.122, 0.012, 20)
  for (let i = 0; i < 38; i++) {
    const a = (i * PI) / 19
    line(
      i % 3 ? brass : m ? red : ivory,
      [0.053 * cos(a), y + 0.056 * sin(a), 0.254],
      [0.122 * cos(a + 0.09), y + 0.12 * sin(a + 0.09), 0.238],
      i % 3 ? 0.004 : 0.007,
      0.001,
      4,
    )
  }
  lobe(pitch, 0, y, 0.246, 0.061, 0.083, 0.013, 14)
  lobe(light, -0.036, y + 0.063, 0.261, 0.013, 0.017, 0.008)
  use('head')
  for (const s of sides) {
    joint('lid' + s, 0, y, 0.157, 'head')
    for (let j = -7; j <= 7; j++) {
      const a = j * 0.176,
        x = 0.235 * sin(a),
        h = 0.153 * cos(a)
      line(
        j % 3 === 0 ? pewter : 0x642624,
        [x * 1.1, y + s * h * 1.16, 0.145],
        [x, y + s * h, 0.211],
        0.027,
        0.021,
        6,
      )
      line(
        j % 2 ? brass : 0x4c3021,
        [x, y + s * h, 0.21],
        [x * 0.958, y + s * h * 0.8, 0.236],
        0.012,
        0.003,
        4,
      )
    }
  }
}
const cast = [downstairs, null, mourner, null, null, valves, null, switchboard, null, escapement]
export function details(b, type) {
  cast[type]?.(b)
}
export function rigDetails(e, idle, wind, impact, fall) {
  const { map, cycle, walk, variant } = e
  const sway = Math.sin(cycle) * walk * (1 - fall)
  if (map.chew)
    map.chew.rotation.x = 0.097 + 0.061 * sin(idle * 5) + 0.38 * wind + 0.23 * impact + 0.25 * fall
  for (const s of sides) {
    const lag = 0.12 * sin(idle * 2.08 + s) + 0.53 * sway * s + e.twist * e.flinch
    const loose = map['loose' + s],
      veil = map['veil' + s],
      cord = map['cord' + s]
    if (loose) loose.rotation.set(-0.36 * lag - wind * 0.27, 0.14 * s, 0.11 * s + 0.13 * lag)
    if (veil) veil.rotation.set(0.32 * lag - 0.38 * impact, 0.18 * lag, 0.095 * s * wind + 0.12 * lag)
    if (cord) cord.rotation.set(0.39 * lag + 0.7 * wind, -0.27 * s * lag, 0.24 * lag)
    if (map.aperture) {
      const blink = e.phase === 'rewind' ? 1 : Math.max(0, cos(idle * 1.6)) ** 96
      map['lid' + s].rotation.x = s * (0.92 * blink - 0.13 * wind)
      map.aperture.position.x = 0.062 * sin(idle * 2.04 + variant) * (1 - wind)
      map.aperture.scale.setScalar(1 - 0.23 * wind + 0.13 * impact)
    }
  }
}
