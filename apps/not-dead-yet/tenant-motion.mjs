// Pose adjustments in bind-space metres. The simulation owns targeting and phase
// changes. The same animation time always produces the same skeleton.
const { abs, cos, sin, max, min, PI, exp } = Math
const sides = [-1, 1]
function smooth(v) {
  const t = max(0, min(1, v))
  return t * t * (3 - 2 * t)
}

// Each vertex belongs to one rigid joint. Project only the Y row of its
// bone transform, once per joint, without fetching vertices from the GPU.
// Walking needs just the shoe soles or leg tips. When falling any bit of
// anatomy can land first and become the pivot, even the television aerial.
const supports = new WeakMap()
const previous = new WeakMap()
function remember(e) {
  const { bones } = e.skin.skeleton
  let memory = previous.get(e)
  if (!memory) {
    memory = { rotations: bones.map((b) => b.rotation.clone()) }
    previous.set(e, memory)
  }
  if (!e.awake) memory.asleep = e.age
  memory.height = e.skin.position.y
  for (let i = 0; i < bones.length; i++) memory.rotations[i].copy(bones[i].rotation)
}
function lowest(skin, falling) {
  const { geometry, skeleton } = skin
  const { bones, boneInverses } = skeleton
  const vertex = geometry.attributes.position.array
  let parts = supports.get(geometry)
  if (!parts) {
    const ids = geometry.attributes.skinIndex.array
    parts = bones.map((b, i) => ({ i, sole: /^(foot|knee|pin)/.test(b.name), points: [] }))
    for (let i = 0; i < ids.length; i += 4) parts[ids[i]].points.push(i * 0.75)
    supports.set(geometry, parts)
  }
  skin.updateMatrixWorld(true)
  let y = Infinity
  for (const { i, sole, points } of parts) {
    if (!(sole || falling)) continue
    const w = bones[i].matrixWorld.elements
    // The bind rig has translations only, so its inverse offsets the origin.
    const b = boneInverses[i].elements
    const ox = w[1],
      oy = w[5],
      oz = w[9]
    const origin = w[13] + ox * b[12] + oy * b[13] + oz * b[14]
    for (const j of points) y = min(y, origin + ox * vertex[j] + oy * vertex[j + 1] + oz * vertex[j + 2])
  }
  return Number.isFinite(y) ? y : 0
}

function collapse(e, fall, dissolve) {
  const { type, map, skin, side } = e
  const spine = map.spine.rotation
  const land = max(0, e.dead - 0.58)
  const rebound = abs(sin(land * 19)) * exp(-land * 12)
  const slip = sin(PI * fall)
  const mix = (a, b) => a + fall * (b - a)
  if (map.thigh1) {
    // The leg on the wounded side gives way. Let the other heel skid
    // forward. Elbows hit the floor before the heavy part of the torso.
    const heavy = type === 8
    const flank = type === 2 ? -side : side
    spine.x = mix(spine.x, -1.51 + 0.09 * rebound)
    spine.y = mix(spine.y, (heavy ? 0.04 : 0.18) * flank)
    spine.z = mix(spine.z, 0.24 * flank)
    for (const s of sides) {
      const lead = s === flank
      const arm = map['arm' + s].rotation
      const elbow = map['elbow' + s].rotation
      const thigh = map['thigh' + s].rotation
      const shin = map['shin' + s].rotation
      arm.x = mix(arm.x, lead ? 0.19 : 0.21) - (lead ? 0.92 : 0.32) * slip
      arm.z = mix(arm.z, s * (lead ? 0.32 : 0.79)) + 0.46 * slip * s
      arm.y = mix(arm.y, s * (lead ? -0.58 : 0.12))
      elbow.x = mix(elbow.x, lead ? -0.38 : -0.1)
      thigh.x = mix(thigh.x, (lead ? -0.54 : -0.15) + (type === 0 ? 0.018 : 0.19)) - 0.64 * slip
      thigh.z = mix(thigh.z, s * (lead ? 0.33 : 0.12))
      shin.x = mix(shin.x, lead ? 0.92 : 0.2) + 0.74 * slip
    }
    if (type === 2) {
      // Cross the hands one last time over the icon.
      for (const s of sides) {
        const arm = map['arm' + s].rotation
        arm.z = mix(arm.z, -s * 0.1)
        arm.x = mix(arm.x, -0.44)
        arm.y = mix(arm.y, -s * 0.63)
        map['elbow' + s].rotation.x = mix(map['elbow' + s].rotation.x, -1.79)
      }
    } else if (type === 5) {
      // Roll onto the tank, then rock back on the other shoulder.
      spine.y += 0.52 * flank * fall
      spine.z -= 0.18 * slip
      map['arm' + flank].rotation.z += 0.76 * flank * fall
      map['shin' + flank].rotation.x += 0.23 * slip
    } else if (type === 7) {
      map.handset.rotation.z += 0.72 * slip
      map.handset.position.y += 0.096 * slip
      map['arm' + flank].rotation.z += 1.31 * flank * fall
      map['palm' + flank].rotation.z -= 0.74 * fall
    } else if (heavy) {
      map.door.rotation.y = mix(map.door.rotation.y, 1.97 - 0.59 * rebound)
    }
    map.head.rotation.x = mix(map.head.rotation.x, 0.23)
    map.head.rotation.y = mix(map.head.rotation.y, flank * (heavy ? 0.13 : 0.67))
  } else {
    // Tip the shell as a whole. Preserve the rigid scale of glass, gears
    // and furniture throughout the impact. Only the final dissolve shrinks.
    skin.scale.y = skin.scale.z = skin.scale.x
    if (type === 1) {
      spine.z = mix(spine.z, side * (PI - 0.15 + rebound * 0.25))
      spine.x = mix(spine.x, 0.06)
      for (const s of sides) {
        map['antenna' + s].rotation.x = mix(map['antenna' + s].rotation.x, 0.63)
        for (let i = 0; i < 4; i++) {
          map['pin' + s + ':' + i].rotation.z -= s * fall * (1.82 + 0.29 * slip)
          const knee = map['knee' + s + ':' + i]
          if (knee) knee.rotation.z -= s * fall * (0.84 + 0.17 * sin(23 * e.dead + i))
        }
      }
    } else if (type === 4) {
      spine.x = mix(spine.x, 0.17)
      spine.z = mix(spine.z, side * (1.53 - 0.085 * rebound))
      map.head.rotation.x = mix(map.head.rotation.x, 1.28)
    } else {
      spine.x = mix(spine.x, -1.57 + (type === 6 ? 0.28 : 0.055) * rebound)
      spine.z = mix(spine.z, 0.17 * side)
      map.head.rotation.x = mix(map.head.rotation.x, 0.05)
      if (type === 6)
        for (const s of sides) {
          map['wing' + s].rotation.y = mix(map['wing' + s].rotation.y, -s * 0.51)
          const tail = map['tail' + s]
          if (tail) tail.rotation.y = mix(tail.rotation.y, -s * 0.33)
        }
    }
  }
  // Blend from the actual shot pose. Interrupting an attack or killing the
  // beetle at the top of its jump should not teleport it to the ground.
  const prev = previous.get(e)
  if (prev && e.dead < 0.18) {
    const weight = 1 - smooth(e.dead / 0.18)
    const bones = skin.skeleton.bones
    for (let i = 0; i < bones.length; i++) {
      const a = bones[i].rotation,
        b = prev.rotations[i]
      a.set(a.x + weight * (b.x - a.x), a.y + weight * (b.y - a.y), a.z + weight * (b.z - a.z))
    }
  }

  const air = type === 6 || type === 9 || (type === 1 && prev?.height > 0.12)
  const contact = air ? smooth(fall) : 1
  if (air && prev) skin.position.y = prev.height * (1 - fall)
  const bounce = rebound * (type === 6 ? 0.15 : type === 8 ? 0.024 : 0.058)
  skin.position.y += (bounce * dissolve - lowest(skin, true)) * contact
}

function pivot(e, dissolve) {
  const { skin, type } = e
  // The shared rig is centred at waist height. Pivot close to the
  // centroid of the object or the insect rolls a metre sideways.
  const offset = type === 1 ? 0.77 : 0.48
  const q = e.map.spine.quaternion
  const dx = 2 * offset * (q.x * q.y - q.z * q.w)
  const dz = 2 * offset * (q.y * q.z + q.x * q.w)
  skin.position.x += (dx * cos(e.yaw) + dz * sin(e.yaw)) * dissolve
  skin.position.z += (dz * cos(e.yaw) - dx * sin(e.yaw)) * dissolve
}

// A weight shift is a lateral transfer to the supporting foot, not camera
// movement. Counter-rotate hips and neck to keep the gaze on the player.
function biped(e, m) {
  const { map, cycle, type, variant, side } = e
  const { idle, action, wind, impact, flinch, breath } = m
  const { spine, head } = map
  const lead = variant === 1 ? -1 : 1
  const mass = type === 8 ? 1.38 : type === 2 ? 0.61 : 1
  const rhythm = sin(cycle + lead * 0.25)
  const transfer = action * rhythm * mass
  const bias = lead * (variant === 2 ? 0.11 : 0.055)
  const heel = max(0, cos(cycle * 2 - 0.48)) ** 4 * action
  spine.rotation.z += 0.071 * transfer
  spine.rotation.y -= 0.087 * transfer
  head.rotation.z -= 0.054 * transfer
  for (const s of sides) {
    const leg = map['thigh' + s]
    leg.rotation.z -= 0.095 * transfer
    leg.rotation.y += 0.087 * transfer
  }
  if (type === 0) {
    // Lift one shrunken shoulder like a winch, then let the wrist overtake it.
    const shrug = max(0, sin(idle * 2.6 + e.seed)) ** 7
    spine.rotation.z += bias - 0.16 * side * wind + side * impact * 0.13
    spine.rotation.x += 0.063 * heel + 0.064 * (1 + breath) - 0.18 * wind
    head.rotation.y -= 0.21 * wind * side + 0.24 * shrug * lead
    map['arm' + lead].rotation.z += lead * (0.09 + 0.23 * shrug)
    map['palm' + side].rotation.x += 0.7 * wind - 0.28 * impact
    map['elbow' + side].rotation.x -= 0.26 * wind
  } else if (type === 2) {
    // The icon keeps its last pose while watched. It unfolds from the wrists.
    head.rotation.y += bias * 2.3 - side * 0.32 * wind
    spine.rotation.y += lead * (0.12 + 0.13 * breath)
    for (const s of sides) {
      map['palm' + s].rotation.y += s * (0.38 - 0.71 * wind)
      map['arm' + s].rotation.z += s * (0.19 * breath + 0.21 * wind)
    }
  } else if (type === 5) {
    // Inflate against pressure before coughing the volley out through the mask.
    const load = 1 - (1 - wind) ** 3
    const cough = impact * sin((1 - impact) * 12)
    spine.rotation.x += 0.12 * (1 - load) + 0.29 * cough
    head.rotation.x += 0.31 * load - 0.45 * cough
    head.rotation.z += 1.4 * bias + 0.06 * heel
    // Keep the nozzle clear until the gas has been released.
    map['arm' + lead].rotation.x += 0.24 * load
    map['arm' + lead].rotation.y += lead * 0.4 * load
    map['elbow' + lead].rotation.x += 0.28 * load
    map['palm' + lead].rotation.z += 0.43 * lead * load
  } else if (type === 7) {
    // One ear held to the receiver. Ringing pulls the torso over the elbow.
    const ring = sin(idle * 25) * wind
    head.rotation.z += lead * (0.22 + wind * 0.31) + ring * 0.057
    head.rotation.x -= 0.18 * wind
    spine.rotation.z -= lead * 0.23 * wind + 0.11 * transfer
    map['arm' + lead].rotation.x -= 0.31 * wind
    map['elbow' + lead].rotation.z += 0.08 * ring
  } else {
    // Short peg steps and a heavy door that carries on moving after a stop.
    spine.rotation.x += 0.074 * heel + 0.082 * impact
    spine.rotation.z += 0.06 * transfer - 0.08 * e.open
    map.door.rotation.y += 0.18 * sin(1.7 * cycle) * action + 0.27 * impact
    if (map.jaw) map.jaw.rotation.x = e.open * (0.52 + 0.1 * breath) + 0.16 * flinch
    for (const s of sides) map['arm' + s].rotation.z += s * (0.18 * e.open + 0.15 * heel)
  }
}

function crawler(e, m) {
  const { map, type, variant, cycle } = e
  const { idle, action, wind, impact, flinch } = m
  const bias = variant === 1 ? -1 : 1
  const moving = e.awake ? 1 : 0
  const lead = sin(cycle) * action * bias
  const { spine, head } = map
  const phase = e.phase === 'rush' ? 1 - e.timer / e.duration : 0
  if (type === 1) {
    // The mandibles spread independently of the antennae before takeoff.
    spine.rotation.z += 0.09 * lead + 0.19 * bias * sin(PI * phase)
    head.rotation.x -= 0.13 + 0.59 * wind + 0.28 * sin(PI * phase)
    head.rotation.y += 0.17 * lead
    for (const s of sides) {
      map['antenna' + s].rotation.x -= 0.53 * sin(PI * phase)
      const mandible = map['mandible' + s]
      if (mandible) mandible.rotation.y = s * (0.1 + 0.55 * wind + 0.09 * sin(idle * 9 + s))
    }
  } else if (type === 3) {
    const kick = impact * sin(PI * (1 - impact))
    spine.rotation.x -= 0.35 * kick
    head.rotation.z += bias * (0.1 - 0.19 * wind) + 0.1 * lead
    head.rotation.x -= 0.19 + 0.16 * wind + 0.26 * kick
    for (const s of sides) {
      const cable = map['cable' + s]
      if (cable)
        cable.rotation.set(
          0.36 - spine.rotation.x - head.rotation.x + 0.76 * m.fall,
          0,
          -head.rotation.z * 0.87,
        )
      const feeler = map['feeler' + s]
      if (feeler) feeler.rotation.x = 0.16 * sin(cycle - 0.41 * s) * action - 0.31 * kick + 0.18 * flinch
    }
  } else {
    // A motionless chair holds its hinge shut until awakened.
    const asleep = previous.get(e)?.asleep
    const lift = !moving ? 0 : asleep === undefined ? 1 : smooth((e.age - asleep) / 0.27)
    if (map.tongue) map.tongue.scale.setScalar(0.11 + 0.89 * lift)
    if (!moving) {
      spine.rotation.set(0, 0, 0)
      head.rotation.set(1.39, 0, 0)
    } else {
      spine.rotation.z += 0.11 * lead
      head.rotation.z += 0.1 * bias - 0.12 * lead
      if (lift < 1) {
        head.rotation.x = 1.39 + (head.rotation.x - 1.39) * lift - 0.19 * sin(PI * lift)
        head.rotation.z *= lift
        head.rotation.y *= lift
      }
    }
    for (const s of sides) {
      const mandible = map['mandible' + s]
      if (mandible) mandible.rotation.set(0, s * 0.55 * wind, s * 0.2 * wind)
    }
  }
  const legs = type === 1 ? 4 : type === 3 ? 3 : 2
  for (const s of sides)
    for (let i = 0; i < legs; i++) {
      const pin = map['pin' + s + ':' + i]
      const wave = cycle + PI * i + (i - 1) * bias * 0.31
      pin.rotation.x += s * action * (0.41 * (sin(wave) - sin(cycle + PI * i)))
      if (type === 1) pin.rotation.z += s * 0.52 * sin(PI * phase)
      if (type === 4) pin.rotation.x += (i ? -1 : 1) * 0.28 * wind
    }
}

function airborne(e, m) {
  const { map, type, variant } = e
  const { idle, wind, impact, fall, flinch, action } = m
  const lead = variant === 1 ? -1 : 1
  if (type === 6) {
    const flap = idle * (32 + variant * 2) + e.seed
    const bank = 0.24 * sin(idle * 4.6) * action
    map.spine.rotation.z += bank + lead * 0.23 * wind
    map.head.rotation.z -= bank * 0.77
    for (const s of sides) {
      const wing = map['wing' + s]
      wing.rotation.set(
        (0.09 * cos(flap) + 0.18 * flinch) * (1 - fall),
        s * ((0.81 * sin(flap) - 0.19 - 0.64 * wind - 0.31 * impact) * (1 - fall) + 0.88 * fall),
        s * (0.09 * sin(flap + 0.65) + 0.14 * wind + 0.49 * fall),
      )
      const tail = map['tail' + s]
      if (tail) tail.rotation.y = s * (0.37 * sin(flap - 0.76) * (1 - fall) + 0.28 * impact)
    }
  } else {
    // Clock hands answer the escapement in sequence, then close into a fist.
    for (let j = 0; j < 8; j++) {
      const phase = idle * (e.rewound ? 4.6 : 3.4) - (j * PI) / 4
      const close = max(0, cos(phase)) ** 5 * (1 - wind)
      const wave = sin(phase) * wind
      const arm = map['reach' + j].rotation
      arm.z += lead * (0.24 * close + 0.22 * wave + 0.87 * fall)
      arm.x += 0.19 * cos(phase) * wind
      map['fist' + j].rotation.x -= 0.48 * close + 0.46 * fall
    }
    map.head.rotation.y *= 1 - wind
  }
}

export function settlePose(e, m) {
  const t = e.type
  if (e.map.thigh1) biped(e, m)
  else if (t === 1 || t === 3 || t === 4) crawler(e, m)
  else airborne(e, m)
  if (e.dead) collapse(e, m.fall, m.dissolve)
  else {
    if (t !== 6 && t !== 9 && !(t === 1 && e.phase === 'rush')) {
      e.skin.position.y -= lowest(e.skin, false)
    }
    if (t === 9) e.skin.position.y += 0.045
    remember(e)
  }
  if (t === 1 || t === 3 || t === 4) pivot(e, e.skin.scale.x)
}
