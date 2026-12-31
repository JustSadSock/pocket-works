import * as T from './three.mjs'

const pi = Math.PI,
  tau = pi * 2
const seam = 0x222127,
  slate = 0x484950,
  wool = 0x514d46,
  sole = 0x291c19
const russet = 0x7e402b,
  cord = 0xc39461,
  brass = 0xab7142,
  steel = 0x84918d

// Profiles in millimetres. The toe runs along -Z. Shared ring vertices smooth
// the cloth across folds. Distinct rings keep the welt and metal edges sharp.
function part(material, draw) {
  const points = [],
    colors = [],
    indices = []
  const color = new T.Color()
  function band(rows, count, point) {
    const start = points.length / 3
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]
      color.set(row[3])
      for (let j = 0; j < count; j++) {
        const [x, y, z, light] = point(row, j, count)
        points.push(x / 1000, y / 1000, z / 1000)
        colors.push(color.r * light, color.g * light, color.b * light)
        if (i) {
          const a = start + i * count + j,
            b = start + i * count + ((j + 1) % count)
          indices.push(a - count, b - count, b, a - count, b, a)
        }
      }
    }
  }
  function lathe(rows, x = 0, z = 0, count = 16) {
    band(rows, count, ([y, w, d, , shift = 0, crease = 0], j, n) => {
      const a = (j * tau) / n
      const pleat = 1 + crease * 0.065 * Math.cos(6 * a + y * 0.016)
      const seamLine = j === n / 2 - 1 || j === 1 ? 0.44 : j === n / 2 ? -0.25 : 0
      const light = 1 - crease * seamLine - (n >= 32 ? (j % 2) * 0.17 : 0) - (j === 0 ? 0.19 : 0)
      return [
        x + w * Math.sin(a) * pleat,
        y + crease * 4 * Math.sin(a * 2 + y * 0.013),
        z + shift + d * Math.cos(a) * pleat,
        light,
      ]
    })
  }
  draw(lathe, band)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return new T.Mesh(geo, material)
}

function slippers(mat, side, implant) {
  const metal = implant && implant !== 'tread'
  const leather = implant === 'tread' ? 0x46574d : metal ? 0x39474a : russet
  return part(mat, (lathe, band) => {
    // Rounded leather outsole and instep, shaped along the foot, heel to toe.
    const profile = [
      [68, 8],
      [58, 35],
      [30, 51],
      [-20, 51],
      [-77, 54],
      [-126, 62],
      [-161, 59],
      [-192, 43],
      [-201, 18],
      [-202, 1],
    ]
    const height = [56, 102, 127, 131, 118, 88, 75, 60, 47, 31]
    const rings = (rows) =>
      band(rows, 20, ([z, width, h], j, n) => {
        const angle = (tau * j) / n
        const crown = Math.max(0, Math.cos(angle))
        return [
          Math.sin(angle) * width + side * Math.min(0, z + 105) * 0.093,
          23 + h * crown,
          z,
          0.69 + 0.28 * crown + (j % 2) * 0.05,
        ]
      })
    band(
      profile.map(([z, w]) => [z, w, 0, sole]),
      12,
      ([z, w], j, n) => {
        const a = (j * tau) / n
        return [
          Math.sin(a) * w + side * Math.min(0, z + 105) * 0.093,
          18 + 10 * Math.cos(a),
          z,
          j % 4 === 0 ? 0.67 : 1,
        ]
      },
    )
    rings(profile.map(([z, w], i) => [z, w - 1, height[i] - 23, i < 4 ? wool : leather]))
    rings([
      [-56, 54, 112, seam],
      [-63, 55, 111, cord],
      [-68, 55, 110, leather],
      [-109, 61, 77, leather],
      [-114, 62, 76, seam],
    ])
    rings([
      [-120, 63, 71, metal ? brass : cord],
      [-124, 64, 69, sole],
      [-130, 64, 68, leather],
    ])
    if (metal) {
      rings([
        [-136, 64, 67, steel],
        [-141, 65, 65, 0x47504d],
        [-147, 65, 62, steel],
        [-184, 53, 45, 0x434848],
        [-195, 40, 32, steel],
        [-203, 1, 15, seam],
      ])
      for (const edge of [-1, 1])
        lathe(
          [
            [88, 6, 6, seam],
            [107, 6, 6, brass],
            [109, 0, 0, brass],
          ],
          edge * 33,
          -74,
          7,
        )
    } else {
      for (let n = 0; n < 3; n++)
        rings([
          [-140 - n * 7, 62, 60 - n * 2, 0x503129],
          [-143 - n * 7, 62, 59 - n * 2, leather],
        ])
      lathe(
        [
          [46, 48, 43, wool],
          [89, 49, 53, 0x736254],
          [97, 50, 54, 0xa28a68],
          [101, 48, 52, wool],
        ],
        0,
        -1,
      )
    }
  })
}

function calf(mat, side, id) {
  return part(mat, (lathe) => {
    if (id) {
      // An exposed piston on one side, rubber bellows on the other.
      lathe([
        [-46, 37, 41, seam],
        [10, 42, 42, steel],
        [17, 44, 45, brass],
        [24, 27, 28, steel],
        [188, 24, 27, steel],
        [201, 34, 37, seam],
        [213, 43, 44, brass],
        [310, 51, 55, 0x454948],
      ])
      for (let j = 0; j < 5; j++) {
        const y = 194 + j * 16
        lathe([
          [y, 41, 41, seam],
          [y + 7, 48, 45, 0x687472],
          [y + 13, 42, 43, seam],
        ])
      }
      for (const k of [-1, 1]) {
        const c = k === side ? brass : steel
        lathe(
          [
            [19, 12, 12, c],
            [111, 10, 10, c],
            [114, 6, 6, steel],
            [205, 6, 6, steel],
          ],
          38 * k,
          -9,
          8,
        )
      }
      lathe([
        [277, 56, 61, brass],
        [287, 56, 61, seam],
        [289, 67, 70, slate],
        [318, 64, 67, seam],
        [361, 72, 71, slate, 0, 1],
        [408, 63, 61, wool, 0, 1],
      ])
      return
    }
    lathe([
      [-62, 45, 42, wool],
      [-9, 46, 50, 0x756854],
      [13, 44, 44, 0x82745f],
      [31, 45, 45, wool],
      [37, 46, 46, cord],
      [43, 45, 45, wool],
      [53, 45, 45, cord],
      [63, 43, 44, wool],
      [129, 47, 48, slate],
    ])
    lathe([
      [72, 51, 50, seam],
      [78, 64, 66, seam],
      [83, 66, 68, 0x68635b],
      [89, 65, 66, slate],
      [117, 63, 65, slate, -2, 0.4],
      [121, 66, 67, 0x595654],
      [127, 61, 64, seam, 1, 0.4],
      [144, 68, 70, slate, 4, 1],
      [157, 62, 66, 0x343538, 1, 1],
      [188, 62, 69, slate, 5, 0.5],
      [252, 66, 73, slate, 9, 0.8],
      [308, 62, 70, 0x393940, 4, 1],
      [328, 67, 70, slate, -2, 1],
      [357, 69, 79, 0x545356, -4, 0.6],
      [382, 72, 72, slate, -2, 0.3],
      [407, 64, 65, slate],
    ])
  })
}

function thigh(mat, id) {
  return part(mat, (lathe) => {
    lathe(
      [
        [-35, 48, 52, slate],
        [-19, 68, 67, slate, 0, 0.6],
        [-7, 72, 74, 0x5e5a54, -5, 0.42],
        [13, 76, 76, 0x615f59, -4, 0.33],
        [27, 77, 74, slate, -3, 0.65],
        [38, 75, 75, 0x32323b, 4, 1],
        [48, 76, 81, 0x5f5c54, 1, 1],
        [56, 77, 79, slate, 3, 1],
        [84, 77, 81, 0x393946, 4, 0.92],
        [90, 78, 86, 0x505155, 3, 1],
        [103, 79, 85, 0x434348, 3, 0.6],
        [159, 81, 88, slate, 5, 0.7],
        [223, 86, 95, 0x424449, 2, 0.7],
        [285, 91, 98, 0x383840, 0, 0.8],
        [332, 97, 107, 0x363638, 0, 0.9],
        [410, 101, 104, 0x303037, 0, 0.6],
        [445, 95, 98, seam, 12, 0.1],
        [478, 84, 75, seam, 12, 0.1],
        [520, 53, 49, seam, 16],
        [535, 0, 0, seam, 21],
      ],
      0,
      0,
      32,
    )
    if (id) {
      lathe([
        [-24, 78, 79, seam, -5],
        [4, 82, 86, 0x3a4544, -4],
        [18, 81, 87, steel, -3],
        [22, 81, 87, seam, -3],
        [28, 79, 89, brass, -2],
        [47, 77, 86, 0x464948, -3],
        [56, 78, 81, seam, -3],
        [123, 84, 91, seam, 1],
        [131, 84, 92, brass],
        [159, 86, 93, 0x443733],
        [167, 84, 92, seam],
      ])
      for (const side of [-1, 1])
        lathe(
          [
            [-20, 13, 12, steel],
            [12, 13, 12, seam],
            [20, 11, 12, brass],
            [105, 9, 11, steel],
            [119, 13, 14, 0x3f4d48],
            [145, 11, 11, brass],
            [149, 0, 0, brass],
          ],
          side * 48,
          -72,
          8,
        )
      lathe(
        [
          [18, 29, 25, seam],
          [27, 29, 25, steel],
          [37, 24, 21, 0x293332],
          [50, 18, 13, id === 'tread' ? 0x809a7f : 0xd87839],
          [52, 19, 11, seam],
          [56, 0, 0, seam],
        ],
        0,
        -75,
        9,
      )
    }
  })
}

function cardigan(mat) {
  return part(mat, (lathe) => {
    lathe(
      [
        [714, 152, 94, seam, 248],
        [785, 197, 128, seam, 233],
        [830, 202, 135, 0x373740, 239],
        [855, 193, 125, seam, 248],
        [858, 181, 120, 0x2d3325, 254],
        [869, 186, 121, 0x676246, 253],
        [878, 185, 120, 0x423f33, 252],
        [892, 189, 122, 0x303529, 248],
        [900, 191, 117, 0x282925, 250],
        [916, 194, 128, 0x64634b, 255, 0.44],
        [947, 192, 128, 0x444437, 257, 0.5],
        [961, 193, 128, 0x313125, 263, 0.52],
        [1003, 196, 135, 0x444837, 283, 0.46],
        [1176, 202, 132, 0x33352e, 336],
        [1398, 193, 109, seam, 365],
      ],
      0,
      0,
      48,
    )
    for (let s of [-1, 1])
      lathe(
        [
          [859, 8, 9, 0x58583b, 141],
          [924, 9, 10, 0x696145, 129],
          [1076, 9, 12, 0x3c4936, 163],
        ],
        s * 11,
      )
    for (const [y, z] of [
      [907, 123],
      [978, 130],
    ]) {
      lathe(
        [
          [y - 13, 8, 6, 0x28170e],
          [y - 4, 14, 9, 0x503329],
          [y + 6, 13, 9, 0x947447],
          [y + 12, 6, 6, 0xb2996c],
          [y + 13, 0, 0, seam],
        ],
        4,
        z,
        10,
      )
    }
  })
}

function shadow(mat) {
  const geo = new T.BufferGeometry()
  const pts = [0, 0, -0.055],
    colors = [0.005, 0.002, 0.001, 0.86],
    indices = []
  for (let j = 0; j < 16; j++) {
    const t = (tau * j) / 16
    pts.push(Math.sin(t) * 0.126, 0, Math.cos(t) * 0.219 - 0.055)
    colors.push(0.005, 0.002, 0.001, 0)
    indices.push(0, j + 1, ((j + 1) % 16) + 1)
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 4))
  geo.setIndex(indices)
  return new T.Mesh(geo, mat)
}

// Two linked bones meet at a knee on the forward side of the hip-ankle axis.
// All meshes live in the room depth buffer; no geometry participates in hits.
const up = new T.Vector3(0, 1, 0)
export function lowerBody(scene, p, has, options) {
  const root = new T.Group()
  const fabric = new T.MeshLambertMaterial({ vertexColors: true })
  const shade = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false })
  const axis = new T.Vector3(),
    hip = new T.Vector3(),
    knee = new T.Vector3(),
    ankle = new T.Vector3()
  const legs = []
  let oldX = p.x,
    oldZ = p.z,
    forward = 0,
    across = 0
  scene.add(root)
  root.visible = false
  function limb(m, a, b) {
    axis.subVectors(b, a)
    m.position.copy(a)
    m.scale.y = axis.length() / 0.4
    m.quaternion.setFromUnitVectors(up, axis.normalize())
  }
  function update(leg, id) {
    if (leg.shin) {
      root.remove(leg.shin, leg.shoe, leg.upper)
      leg.upper.geometry.dispose()
      leg.shin.geometry.dispose()
      leg.shoe.geometry.dispose()
    }
    leg.id = id
    leg.shoe = slippers(fabric, leg.side, id)
    leg.shin = calf(fabric, leg.side, id)
    leg.upper = thigh(fabric, id)
    root.add(leg.shoe, leg.shin, leg.upper)
  }
  function tick(dt, gait) {
    const c = Math.cos(p.yaw),
      s = Math.sin(p.yaw),
      dx = p.x - oldX,
      dz = p.z - oldZ
    oldX = p.x
    oldZ = p.z
    const scale = Math.max(0.0001, Math.hypot(dx, dz), dt * 1.98)
    const follow = 1 - Math.exp(-dt * 20)
    across += ((dx * c - dz * s) / scale - across) * follow
    forward += ((-dx * s - dz * c) / scale - forward) * follow
    root.visible = p.pitch < -0.16
    if (!root.visible) return
    if (!legs.length) {
      for (const side of [-1, 1]) {
        const leg = { side, mark: shadow(shade) }
        legs.push(leg)
        root.add(leg.mark)
      }
      root.add(cardigan(fabric))
    }
    root.position.set(p.x, 0, p.z)
    root.rotation.y = p.yaw
    for (const leg of legs) {
      const side = leg.side
      const id =
        side < 0
          ? has('dash')
            ? 'dash'
            : has('tread')
              ? 'tread'
              : null
          : has('stride')
            ? 'stride'
            : has('kick')
              ? 'kick'
              : null
      if (!leg.shin || id !== leg.id) update(leg, id)
      const phase = ((gait.pace - 0.22 * pi + (side > 0 ? pi : 0) + tau) % tau) / pi
      const swing = Math.max(0, phase - 1)
      const travel = phase < 1 ? 1 - 2 * phase : -Math.cos(swing * pi)
      const flex = Math.sin(swing * pi)
      const walking = p.dash > 0 ? 0 : gait.walk * (options.calm ? 0.66 : 1)
      const lift = walking * flex * (id ? 0.133 : side < 0 ? 0.083 : 0.116)
      const yaw = -side * 0.102 - across * 0.23
      ankle.set(
        side * 0.119 + 0.052 * travel * across * walking,
        0.102 + lift,
        0.012 + 0.02 * side - (0.303 * travel - 0.064) * forward * walking,
      )
      const { shoe, mark } = leg
      shoe.position.set(ankle.x, lift, ankle.z)
      shoe.rotation.set(-0.43 * flex * forward * walking * (1 - swing), yaw, 0, 'YXZ')
      mark.position.set(ankle.x, 0.012, ankle.z)
      mark.rotation.y = yaw
      mark.scale.setScalar(1 - 3.5 * lift)
      hip.set(side * 0.095, 0.846 + gait.height * 0.5, 0.222)
      axis.subVectors(hip, ankle)
      const len = axis.length()
      const flexion = Math.sqrt(Math.max(0.00064, 0.389 ** 2 - (len * 0.5) ** 2))
      knee.lerpVectors(ankle, hip, 0.5)
      knee.x += side * 0.013
      knee.y += (axis.z / len) * flexion
      knee.z -= (axis.y / len) * flexion
      limb(leg.shin, ankle, knee)
      limb(leg.upper, knee, hip)
    }
  }
  function dispose() {
    scene.remove(root)
    for (const m of root.children) m.geometry.dispose()
    root.clear()
    fabric.dispose()
    shade.dispose()
  }
  return { tick, dispose }
}
