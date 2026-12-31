import * as T from './three.mjs'
const PI = Math.PI,
  tau = 2 * PI
const skin = 0xb4755d,
  nail = 0xd4a382,
  iron = 0x505659,
  pewter = 0xa5a196,
  brass = 0xae7737
const wool = 0x3c4137,
  seam = 0x242629,
  fold = 0x935944
const clamp = (x, l, h) => Math.max(l, Math.min(x, h))

// Dorsal side up, fingers along -Z. All section sizes in millimetres.
function leftHand(scene, material, builder, mechanical) {
  const hand = new T.Group(),
    sleeve = new T.Group()
  for (const group of [hand, sleeve]) {
    scene.add(group)
    group.scale.setScalar(0.001)
  }
  const base = mechanical ? iron : skin,
    joint = mechanical ? brass : skin
  const b = builder(hand, material)
  b.lathe(
    base,
    0,
    0,
    [
      [-102, 28, 12, -2, 1],
      [-91, 40, 16],
      [-60, 43, 19, 2],
      [-32, 37, 21, 3],
      [-6, 30, 25],
      [16, 31, 24],
    ],
    14,
  )
  for (let i = 0; i < 4; i++) {
    const x = 28 - 19 * i
    b.tube(mechanical ? pewter : 0xb4755d, [
      [x, 9, -92, 4],
      [x * 0.86, 12, -69, 2.5],
      [x * 0.57, 16.5, -34, 1.8],
      [x * 0.36, 22, -7, 1.4],
    ])
  }
  b.tube(mechanical ? brass : 0x975e48, [
    [-6, 14, -76, 1],
    [-13, 18, -60, 1.8],
    [-8, 20, -42, 2],
    [-10, 22, -27, 1.8],
    [-16, 21, -11, 1.1],
  ])
  if (mechanical) {
    b.block(seam, 0, 19, -52, 33, 9, 37)
    for (let i = -1; i <= 1; i++) b.block(brass, 0, 24, -52 + i * 9, 23, 2, 3)
  } else {
    for (const [x, z, r] of [
      [-17, -37, 2],
      [5, -72, 1.6],
      [14, -38, 2.6],
      [11, -36, 1.2],
      [-10, -61, 1.7],
    ]) {
      const y = (z > -55 ? 20 : 18) - x * x * 0.004
      b.tube(
        0x814a37,
        [
          [x, y - 2, z, r],
          [x, y + 0.5, z, r * 0.66],
        ],
        6,
      )
    }
  }
  b.end()
  const digits = []
  for (let i = 0; i < 5; i++) {
    const thumb = i === 4
    const root = new T.Group(),
      knuckle = new T.Group()
    hand.add(root)
    root.add(knuckle)
    const x = thumb ? 30 : 28 - i * 19
    root.position.set(x, thumb ? -6 : 2, [-88, -91, -88, -80, -38][i])
    const L = [41, 45, 43, 34, 42][i],
      R = [10, 10.3, 9.5, 8.5, 14][i]
    const proximal = builder(root, material)
    proximal.lathe(
      joint,
      0,
      0,
      [
        [-L - 5, R * 0.55],
        [-L, R],
        [-L * 0.72, R * 0.91],
        [-L * 0.36, R],
        [-5, R * 1.18],
        [6, R],
      ],
      9,
    )
    if (mechanical) proximal.block(pewter, 0, R * 0.85, -L * 0.5, R * 1.37, 5, L * 0.6)
    knuckle.position.z = -L
    const tip = builder(knuckle, material)
    const m = thumb ? 36 : L * 0.91
    tip.lathe(
      base,
      0,
      0,
      [
        [-m - 3, 3, 4, 0, -3],
        [-m + 1, R * 0.75, R * 0.72, 0, -2.5],
        [-m * 0.66, R * 0.83, R * 0.85, 0, -1],
        [-m * 0.52, R * 0.89, R * 0.88],
        [-m * 0.31, R * 0.79, R * 0.8],
        [0, R * 0.95],
        [5, R * 0.8],
      ],
      9,
    )
    tip.lathe(
      mechanical ? pewter : nail,
      0,
      R * 0.67,
      [
        [-m, 3, 1, 0, -3],
        [-m + 3, R * 0.58, 1.4, 0, -2],
        [-m * 0.68, R * 0.61, 1.6],
        [-m * 0.61, 3, 1.2],
      ],
      8,
    )
    for (const z of [-4, -1])
      tip.tube(
        mechanical ? brass : fold,
        [
          [-R * 0.68, R * 0.66, z, 0.54],
          [0, R * 0.944, z - 1, 0.69],
          [R * 0.66, R * 0.65, z, 0.5],
        ],
        5,
      )
    proximal.end()
    tip.end()
    digits.push({ root, knuckle })
  }
  const arm = builder(sleeve, material)
  arm.lathe(
    base,
    0,
    0,
    [
      [-14, 28, 22],
      [0, 31, 25],
      [33, 36, 29],
      [83, 41, 35],
    ],
    12,
  )
  arm.lathe(
    wool,
    0,
    0,
    [
      [45, 38, 34],
      [47, 45, 38],
      [82, 47, 42],
      [87, 44, 39],
      [94, 52, 50],
      [105, 55, 48],
      [128, 54, 51],
      [160, 65, 56],
      [175, 58, 55],
      [192, 64, 60],
      [385, 68, 66],
      [500, 73, 70],
    ],
    14,
  )
  for (let j = 0; j < 25; j++) {
    const a = (j * tau) / 25
    arm.tube(
      j % 2 ? wool : seam,
      [
        [45 * Math.sin(a), 38 * Math.cos(a), 48, 2],
        [47 * Math.sin(a), 42 * Math.cos(a), 80, 2],
      ],
      5,
    )
  }
  arm.lathe(
    mechanical ? iron : 0x462b1c,
    0,
    0,
    [
      [7, 34, 29],
      [9, 35, 30],
      [31, 38, 32],
      [33, 37, 31],
    ],
    14,
  )
  arm.tube(
    brass,
    [
      [0, 22, 21, 18],
      [0, 33, 21, 21],
      [0, 38, 21, 20],
    ],
    18,
  )
  arm.tube(
    seam,
    [
      [0, 37.9, 21, 17.7],
      [0, 39, 21, 17],
    ],
    18,
  )
  for (let j = 0; j < 12; j++) {
    const a = (j * tau) / 12
    arm.tube(
      0xffedbd,
      [
        [14 * Math.sin(a), 39, 21 + 14 * Math.cos(a), 0.91],
        [11 * Math.sin(a), 39, 21 + 11 * Math.cos(a), 0.75],
      ],
      5,
    )
  }
  arm.tube(
    0xf0dfb7,
    [
      [7, 40, 25, 1.2],
      [0, 40, 21, 1],
      [-3, 40, 10, 0.75],
    ],
    5,
  )
  arm.end()
  return { hand, sleeve, digits, mechanical }
}

export function reachRig(scene, material, builder, ctx, viewCamera) {
  const target = new T.Vector3(),
    finger = new T.Vector3(),
    elbow = new T.Vector3()
  const inverse = new T.Quaternion(),
    held = new T.Quaternion(),
    angle = new T.Euler()
  const tint = new T.MeshBasicMaterial({ vertexColors: true, color: 0xc5b7a5 })
  let rig, kit
  function disposeHand() {
    if (!rig) return
    for (const m of [rig.hand, rig.sleeve]) {
      m.removeFromParent()
      m.traverse((o) => o.geometry?.dispose())
    }
    rig = null
  }
  function update() {
    const g = ctx.motion.gesture
    if (kit && (!g?.kit || kit.geometry !== g.kit)) {
      // The loot pool owns its meshes. Only borrow geometry for the gesture.
      kit.removeFromParent()
      kit = null
    }
    if (!g) {
      if (rig) rig.hand.visible = rig.sleeve.visible = false
      return
    }
    const mechanical = ctx.has('arc') || ctx.has('leech')
    if (!rig || rig.mechanical !== mechanical) {
      disposeHand()
      rig = leftHand(scene, material, builder, mechanical)
    }
    const { hand, sleeve, digits } = rig
    hand.visible = sleeve.visible = true
    const kind = g.kind,
      loot = kind === 'loot',
      smash = kind === 'glass',
      brace = kind === 'brace'
    const press = ['switch', 'tv'].includes(kind)
    const grip = brace ? 0.05 : press ? 0.6 + 0.4 * g.curl : smash ? 1 : loot ? 0.15 + 0.57 * g.curl : g.curl
    const { extend, curl } = g
    // Project moving hardware from the world camera into the weapon lens.
    const camera = ctx.camera
    target.copy(g.point()).applyMatrix4(camera.matrixWorldInverse)
    const tan = Math.tan((viewCamera.fov * PI) / 360)
    const ratio = tan / Math.tan((camera.fov * PI) / 360)
    const dist = Math.max(0.02, -target.z),
      depth = clamp(0.39 + 0.156 * dist, 0.455, 0.685)
    const width = tan * camera.aspect
    const x = clamp((target.x * ratio) / dist, -width * 0.9, width * 0.9) * depth
    const y = clamp((target.y * ratio) / dist, -tan * 0.89, tan * 0.88) * depth
    const lift = g.carry
    const side = clamp(x / depth, -0.6, 0.6)
    let tx = x,
      ty = y,
      tz = -depth
    if (loot) {
      if (!kit) {
        kit = new T.Mesh(g.kit, tint)
        scene.add(kit)
      }
      kit.visible = true
      tx += (-0.158 - tx) * lift
      ty += (-0.37 - ty) * lift + Math.sin(PI * lift) * 0.137
      tz += (-0.336 - tz) * lift
      const carry = clamp(lift * 3, 0, 1)
      kit.rotation.set(0, g.point().o.angle, 0)
      kit.quaternion.premultiply(inverse.copy(camera.quaternion).invert())
      kit.quaternion.slerp(held.setFromEuler(angle.set(0.5 + lift * 0.28, -0.13, -0.17 - 0.48 * lift)), carry)
      const from = (depth * ratio) / dist
      const size = g.point().o.kind === 'gun' ? 0.275 : 0.388
      kit.scale.setScalar(from + (size + 0.052 * lift - from) * carry)
      kit.position.set(tx + 0.045 * carry, ty - 0.084 * kit.scale.x, tz - 0.019 * carry)
    }
    for (let i = 0; i < 5; i++) {
      const { root, knuckle } = digits[i]
      const thumb = i === 4
      const bend = press && i === 0 ? 0.07 * curl : grip
      root.rotation.set(
        thumb ? -0.21 - (loot ? 0.55 : 0.19) * bend : -0.074 - (0.57 + i * 0.11) * bend,
        thumb ? -0.92 + (loot ? 0.29 : 0.57) * bend : (i - 1.5) * (brace ? 0.121 : 0.064) * (1.38 - bend),
        thumb ? -1.08 : 0.035 * i,
        'YXZ',
      )
      knuckle.rotation.x = thumb ? -0.23 - 0.52 * bend : -0.174 - (press ? 1.42 : 1.13) * bend
    }
    hand.rotation.set(
      0.42 + 0.17 * extend + 0.17 * grip,
      -0.46 - side * 0.74,
      -0.33 + 0.21 * side - (kind === 'tap' ? 0.7 * curl : 0),
      'YXZ',
    )
    if (brace) hand.rotation.set(0.4 + 0.94 * extend, -0.21, -0.13, 'YXZ')
    // Place the distal pad on pushbuttons, the middle phalanx on a handle.
    if (press) {
      const index = digits[0]
      finger
        .set(0, -1, -39)
        .applyQuaternion(index.knuckle.quaternion)
        .add(index.knuckle.position)
        .applyQuaternion(index.root.quaternion)
        .add(index.root.position)
    } else if (brace) finger.set(0, 0, -62)
    else finger.set(0, -32 * grip, -142 + grip * 36)
    finger.multiplyScalar(0.001).applyQuaternion(hand.quaternion)
    const f = loot && g.age >= g.hit ? 1 : extend
    hand.position.set(-0.052, -0.27, -0.242).lerp(target.set(tx, ty, tz).sub(finger), f)
    hand.position.x -= Math.sin(PI * f) * 0.056
    if (loot && lift > 0.8) hand.position.y -= (lift - 0.8) * 0.55
    sleeve.position.copy(hand.position)
    elbow.set(-0.23, -0.465, -0.133)
    sleeve.lookAt(elbow)
    sleeve.rotateZ(-0.29)
  }
  return {
    update,
    dispose() {
      disposeHand()
      kit?.removeFromParent()
      tint.dispose()
    },
  }
}
