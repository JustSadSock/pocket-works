import * as T from './three.mjs'
import { makeWorkshop, pose, missile } from './nightmare-art.mjs'

const { abs, max, min, sin, cos, hypot, atan2 } = Math
// Height excludes antennae, halos and the edges of wings.
// [name, counter, hp, height, radius, speed, reach, windup, damage, sound]
export const types = [
  ['Сосед снизу', 'Замах легко сбить выстрелом в голову.', 66, 1.77, 0.28, 1.54, 1.28, 0.52, 12, 'growl'],
  [
    'Усач',
    'Бейте по лапам перед прыжком или шагните в сторону.',
    40,
    0.46,
    0.27,
    2.31,
    3.31,
    0.44,
    9,
    'insect',
  ],
  [
    'Прописанная',
    'Смотрите на неё. Без взгляда она подбирается ближе.',
    81,
    1.95,
    0.254,
    2.78,
    1.32,
    0.51,
    18,
    'creak',
  ],
  [
    'Приёмник',
    'Укройтесь от разряда или стреляйте в экран до вспышки.',
    68,
    0.962,
    0.325,
    1.05,
    6.6,
    0.86,
    10,
    'shock',
  ],
  [
    'Гость',
    'Слышит шаги и выстрелы. Тихо пройдите по ковру или выманите на шум.',
    85,
    1.061,
    0.257,
    1.29,
    2.67,
    0.39,
    14,
    'chair',
  ],
  [
    'Газовщик',
    'Его веер разлетается в стороны. Отступите за дверь.',
    112,
    1.766,
    0.311,
    1.17,
    4.87,
    0.87,
    9,
    'hiss',
  ],
  ['Моль', 'Попадание по крылу срывает пикирование.', 46, 1.535, 0.237, 2.03, 3.72, 0.51, 8, 'wing'],
  [
    'Телефонистка',
    'Стреляйте в диск до конца звонка, чтобы прервать вызов двойников.',
    90,
    1.865,
    0.248,
    1.32,
    5.54,
    1.04,
    11,
    'ring',
  ],
  [
    'Управдом',
    'Дождитесь, когда он распахнёт морозильник. Уходите с пути его рывка.',
    380,
    1.838,
    0.361,
    1.43,
    5.1,
    0.92,
    18,
    'hoist',
  ],
  [
    'Последний час',
    'Вращает веер осколков. Между залпами уходит в рывок.',
    620,
    2.056,
    0.38,
    1.51,
    6.1,
    0.81,
    16,
    'clock',
  ],
].map(([name, desc, hp, h, r, speed, reach, wind, dmg, sound]) => ({
  name,
  desc,
  hp,
  h,
  r,
  speed,
  reach,
  wind,
  dmg,
  sound,
}))

const steps = [
  ['step', 0.39],
  ['insect', 0.19],
  ['vinyl', 0.22],
  ['relay', 0.23],
  ['wood', 0.46],
  ['metal', 0.23],
  ['wing', 0.23],
  ['switch', 0.24],
  ['masonry', 0.71],
  ['tick', 0.5],
]
const angleDelta = (a, b) => atan2(sin(a - b), cos(a - b))
const boss = (e) => e.type >= 8
const smooth = (x, target, dt, rate = 12) => x + (target - x) * (1 - Math.exp(-dt * rate))

// Bolts have a bounded shared geometry and material set. The long shard axis
// follows the trajectory; each step tests the entire swept segment for cover.
function shards(ctx) {
  const arsenal = [0, 1, 2].map(missile)
  const pool = []
  let serial = 0,
    volley = 0
  function launch(e, angle, speed, damage) {
    if (e.illusion) return
    let bolt = pool.find((b) => !b.visible)
    const { geo, material } = arsenal[e.type === 3 ? 0 : e.type === 5 ? 2 : 1]
    if (!bolt && pool.length < 36) {
      bolt = new T.Mesh(geo, material)
      pool.push(bolt)
      ctx.scene.add(bolt)
    }
    if (!bolt) bolt = pool[serial++ % pool.length]
    bolt.geometry = geo
    bolt.material = material
    bolt.visible = true
    bolt.ttl = 1.89
    bolt.damage = damage
    bolt.volley = volley
    bolt.position.set(e.x, e.type === 3 ? 0.747 : 1.448, e.z)
    bolt.vx = sin(angle) * speed
    bolt.vz = cos(angle) * speed
    bolt.rotation.set(0, angle, e.age, 'YXZ')
  }
  function tick(dt) {
    for (const b of pool) {
      if (!b.visible) continue
      const { x, z, y } = b.position,
        x1 = x + b.vx * dt,
        z1 = z + b.vz * dt
      b.ttl -= dt
      b.rotation.z += dt * 9
      if (b.ttl < 0 || !ctx.clear(x, z, x1, z1, y)) {
        b.visible = false
        if (b.ttl > 0) ctx.sound('glass', b.position, 0.22)
        continue
      }
      b.position.set(x1, y, z1)
      if (hypot(ctx.p.x - x1, ctx.p.z - z1) < 0.34) {
        // A point-blank fan counts as one hit. Firing lanes remain dangerous
        // until one of them connects, even if another shard already hit cover.
        for (const other of pool) if (other.volley === b.volley) other.visible = false
        ctx.hurt(b.damage, x, z)
      }
    }
  }
  function dispose() {
    for (const b of pool) b.removeFromParent()
    for (const { geo, material } of arsenal) {
      geo.dispose()
      material.dispose()
    }
    pool.length = 0
  }
  return {
    tick,
    launch,
    dispose,
    begin() {
      volley++
    },
  }
}

// A soft contact pool grounds each figure even on low settings without a
// shadow map. A shared radial alpha texture is generated once per session.
function contactPatch() {
  const size = 32,
    data = new Uint8Array(size * size * 4)
  for (let j = 0; j < data.length; j += 4) {
    const u = (((j / 4) % size) + 0.5) / size - 0.5,
      w = (Math.floor(j / 4 / size) + 0.5) / size - 0.5
    data[j + 3] = Math.round(184 * max(0, 1 - (u * u + w * w) * 4) ** 2)
  }
  const tex = new T.DataTexture(data, size, size)
  tex.magFilter = T.LinearFilter
  tex.needsUpdate = true
  const mat = new T.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  })
  const geo = new T.PlaneGeometry(1, 1)
  geo.rotateX(-Math.PI / 2)
  function make() {
    return new T.Mesh(geo, mat)
  }
  function dispose() {
    tex.dispose()
    geo.dispose()
    mat.dispose()
  }
  return { make, dispose }
}

export function createNightmares(ctx) {
  const { scene, p, has, move, path, clear, seen, hurt, killed, sound } = ctx
  const list = [],
    workshop = makeWorkshop(),
    patch = contactPatch(),
    shots = shards(ctx)
  let serial = 0,
    time = 0
  const appearances = new Uint32Array(types.length)
  function spawn(type, x, z, illusion = false, mould, storedSeed) {
    const def = types[type]
    if (!def || !Number.isFinite(x) || !Number.isFinite(z)) return null
    const salt = Math.imul((p.seed | 0) ^ Math.imul(type + 1, 173), 0x9e3779b1) >>> 0
    const variant = mould === 0 || mould === 1 || mould === 2 ? mould : (salt + appearances[type]) % 3
    appearances[type]++
    serial++
    const seed = Number.isFinite(storedSeed)
      ? storedSeed
      : (serial * 17.839 + abs(x - z) * 0.74 + variant) % 10
    const e = {
      type,
      x,
      z,
      y: 0,
      h: def.h,
      size: def.h,
      r: def.r,
      hp: illusion ? 1 : def.hp,
      illusion,
      variant,
      ...workshop.instantiate(type, variant),
      shadow: patch.make(),
      yaw: atan2(p.x - x, p.z - z),
      age: 0,
      seed,
      side: seed > 5 ? 1 : -1,
      ttl: 3.6 + (seed % 2),
      vx: 0,
      vz: 0,
      bleed: 0,
      burn: 0,
      flash: 0,
      flinch: 0,
      headKick: 0,
      wound: null,
      limp: 0,
      braceLeg: 0,
      sidestep: 0,
      lastNoise: null,
      follow: 0,
      twist: 0,
      dead: 0,
      open: 0,
      walk: 0,
      cycle: seed,
      phase: 'hunt',
      timer: 0,
      duration: 0,
      attack: 0,
      bout: 0,
      awake: type !== 4,
      frozen: false,
      grace: 0.54,
      speak: 1 + seed * 0.22,
      waypoint: null,
      route: 0,
      stall: 0,
      brace: 0,
      stagger: 0,
      lost: 0,
    }
    list.push(e)
    scene.add(e.skin, e.shadow)
    draw(e)
    if (!illusion && e.awake) sound(def.sound, e, boss(e) ? 0.89 : 0.46)
    return e
  }
  function release(e) {
    e.skin.removeFromParent()
    e.shadow.removeFromParent()
    e.skin.skeleton.dispose()
    e.skin.material.dispose()
  }
  function draw(e) {
    pose(e, time, has('thermal'), has('truth'))
    e.shadow.position.set(e.x, 0.012, e.z)
    const radius = e.r * 4.3 * e.skin.scale.x
    e.shadow.scale.set(radius, radius * 0.82, 1)
    e.shadow.visible = e.skin.visible
  }
  function state(e, phase, duration = 0) {
    e.phase = phase
    e.timer = e.duration = duration
  }
  function kill(e) {
    // The clock gets exactly one second wind. This also handles bleed and fire.
    if (e.type === 9 && !e.illusion && !e.rewound) {
      e.rewound = true
      e.hp = types[9].hp * 0.72
      e.bleed = e.burn = e.vx = e.vz = 0
      e.bout = 2
      state(e, 'rewind', 1.45)
      sound('ring', e, 0.9)
      return false
    }
    e.hp = 0
    e.dead = 0.001
    state(e, 'dead')
    if (e.illusion) e.dead = 0.84
    else {
      sound([3, 4, 8, 9].includes(e.type) ? 'glass' : 'scream', e, 0.64)
      killed(e)
    }
    return true
  }
  function hit(e, amount, dir = {}, flags = {}) {
    if (!e || e.hp <= 0 || !(amount > 0)) return false
    if (e.illusion) return kill(e)
    if (e.phase === 'rewind') return false
    const armor = e.type === 8 && e.open < 0.51
    const def = types[e.type]
    e.awake = true
    if (!flags.appliance) e.lastNoise = null
    e.flash = 0.059
    if (flags.head) e.headKick = 1
    const scale = armor ? 0.56 : e.type === 3 && e.phase === 'wind' ? 1.46 : 1
    e.hp -= amount * scale
    e.flinch = min(1, e.flinch + (amount * scale) / (boss(e) ? 116 : 42) + 0.16)
    const dx = dir?.x || 0,
      dz = dir?.z || 0
    const lateral = dx * cos(e.yaw) - dz * sin(e.yaw)
    const side = flags.point
      ? (flags.point.x - e.x) * cos(e.yaw) - (flags.point.z - e.z) * sin(e.yaw)
      : -lateral
    e.twist = side < 0 ? -1 : 1
    const part = flags.anatomy
    const tendon = part && (part.zone === 'leg' || part.zone === 'wing')
    if (part && !armor) {
      const side = part.joint.endsWith('-1') ? -1 : part.joint.endsWith('1') ? 1 : e.twist
      e.wound = { zone: part.zone, side }
      const at = part.local
      e.skin.material.userData.injury.set(at.x, at.y, at.z, 1)
      if (tendon && e.braceLeg <= 0) {
        e.limp = 1
        e.braceLeg = 1.9
        if (!boss(e) && (e.phase === 'rush' || (e.phase === 'wind' && e.attack === 'rush'))) {
          state(e, 'recover', 0.59)
          e.follow = 0
          e.brace = 0.74
          sound(e.type === 6 ? 'wing' : 'wood', e, 0.38)
        }
      }
      // A blow to the striking arm deflects a committed swipe.
      if (
        part.zone === 'arm' &&
        e.phase === 'wind' &&
        e.attack === 'claw' &&
        side === e.side &&
        e.brace <= 0
      ) {
        e.brace = 1.35
        state(e, 'recover', 0.49)
      }
    }
    const impulse =
      (flags.impulse ?? min(4, amount * 0.084)) * (boss(e) ? 0.27 : e.type === 1 || e.type === 6 ? 1.4 : 1)
    e.vx = max(-6, min(6, e.vx + dx * impulse))
    e.vz = max(-6, min(6, e.vz + dz * impulse))
    if (flags.burn) e.burn = 1
    if (flags.bleed) e.bleed = 3
    if (e.hp <= 0) return kill(e)
    // The first head hit can break a normal attack. Brace time prevents
    // automatic weapons from cancelling every wind-up indefinitely.
    e.stagger += amount * scale
    if (!boss(e) && e.brace <= 0 && (flags.head || e.stagger > def.hp * 0.49)) {
      e.stagger = 0
      e.brace = 1.47
      state(e, 'recover', 0.42)
    }
    if (armor && e.brace <= 0) {
      e.brace = 0.43
      sound('impact', e, 0.36)
    }
    return false
  }
  function offset(e, dx, dz) {
    const x = e.x,
      z = e.z
    move(e, dx, dz, e.r)
    return hypot(e.x - x, e.z - z)
  }
  function physics(e, dt) {
    const impulse = hypot(e.vx, e.vz)
    if (impulse > 0.03) {
      const pushed = offset(e, e.vx * dt, e.vz * dt)
      if (impulse > 1.95 && pushed < impulse * dt * 0.3) {
        e.flinch = 1
        sound('impact', e, 0.39)
        e.vx = e.vz = 0
      }
      e.vx *= Math.exp(-dt * 7.8)
      e.vz *= Math.exp(-dt * 7.8)
    }
    if (e.hp <= 0 || e.illusion) return
    for (const other of list) {
      if (e === other || other.hp <= 0 || other.illusion) continue
      const dx = e.x - other.x,
        dz = e.z - other.z,
        dist = hypot(dx, dz)
      const gap = e.r + other.r - dist
      if (gap > 0) {
        const shift = gap * min(0.5, dt * 6)
        offset(e, dist ? (dx / dist) * shift : e.side * shift, dist ? (dz / dist) * shift : 0)
      }
    }
    const dx = e.x - p.x,
      dz = e.z - p.z,
      dist = hypot(dx, dz),
      gap = e.r + 0.264 - dist
    if (gap > 0) offset(e, dist ? (dx / dist) * gap : gap, dist ? (dz / dist) * gap : 0)
  }
  function pursue(e, dt, dist, straight) {
    const t = e.type,
      def = types[t],
      speed =
        def.speed *
        (1 - e.limp * (boss(e) ? 0.18 : 0.47)) *
        ((e.rewound || e.hp < def.hp * 0.45) && boss(e) ? 1.32 : 1)
    let tx = p.x,
      tz = p.z
    if (!straight || e.stall > 0.16 || (e.waypoint && e.route > 0)) {
      if (e.route <= 0) {
        e.waypoint = path(e.x, e.z, p.x, p.z)
        e.route = 0.28
      }
      if (e.waypoint) {
        tx = e.waypoint.x
        tz = e.waypoint.z
        if (hypot(tx - e.x, tz - e.z) < 0.14) {
          e.waypoint = null
          e.route = 0
        }
      }
    } else e.waypoint = null
    const dx = tx - e.x,
      dz = tz - e.z,
      l = hypot(dx, dz)
    if (l < 0.035) {
      // A closed door can sever the flood field. Let the abandoned room
      // become forgettable again. No XP, kill or loot for losing a pursuer.
      if (!straight && dist > 1.8 && !seen(e.x, e.h * 0.82, e.z) && !seen(e.x, e.h * 0.39, e.z)) {
        e.lost += dt
        const limit = (has('memory') ? 14 : 5) + (boss(e) ? 9 : 1) + (has('anchor') ? 8 : 0)
        if (e.lost > limit) {
          e.dead = 1.25
          e.hp = 0
        }
      } else e.lost = 0
      return
    }
    e.lost = 0
    let side = 0,
      fwd = 1
    if (straight && !e.waypoint) {
      if (t === 6) {
        side = sin(e.age * 4.6) * 0.91
        fwd = 0.86
      }
      if (t === 7 && dist < 4.5) {
        side = e.side * 0.73
        fwd = dist < 2.2 ? -0.32 : 0.25
      }
      if (t === 1 && dist > def.reach && e.variant !== 0) {
        // The outer legs scissor round the player's flanks before the leap.
        side = e.side * (e.variant === 2 ? 0.72 : 0.43)
        fwd = 0.86
      }
      if (t === 0 && dist < 2.3) {
        fwd = e.variant === 2 ? 1.47 : 1.23
        if (e.variant === 1) side = 0.44 * e.side
      }
      if (t === 5 && dist > def.reach && e.variant === 2) side = e.side * 0.32
      if (e.sidestep > 0) {
        side = e.side * 0.83
        fwd = dist < 2.42 ? -0.44 : 0.24
      }
    }
    const step = min(l, speed * dt)
    const d = offset(e, ((dx * fwd - dz * side) * step) / l, ((dz * fwd + dx * side) * step) / l)
    e.stall = d < step * 0.39 ? e.stall + dt : 0
    if (e.stall > 0.45) {
      offset(e, (e.side * dz * step) / l, (-e.side * dx * step) / l)
      e.route = 0
    }
    e.walk = smooth(e.walk, min(1, d / (dt * speed)), dt)
    const beat = t === 1 || t === 6 || t === 4 ? Math.PI * 2 : Math.PI
    const stride = Math.floor(e.cycle / beat)
    e.cycle += d * (t === 1 ? 12 : t === 3 ? 9 : t === 4 ? 8 : t === 8 ? 6.75 : 5.68)
    if (!e.illusion && dist < 7 && Math.floor(e.cycle / beat) !== stride) {
      const [id, level] = steps[t]
      sound(id, e, level * (stride % 2 ? 0.8 : 1))
    }
  }
  function windUp(e) {
    const def = types[e.type],
      t = e.type
    e.attack =
      t === 3 || t === 5 || t === 7 || (t === 9 && e.bout % 3 !== 2)
        ? 'spit'
        : t === 1 || t === 4 || t === 6 || boss(e)
          ? 'rush'
          : 'claw'
    e.bout++
    e.side *= -1
    state(e, 'wind', def.wind * (boss(e) && e.hp < def.hp * 0.45 ? 0.77 : 1))
    sound(def.sound, e, 0.78)
  }
  function recover(e, duration) {
    if (e.illusion) kill(e)
    else state(e, 'recover', duration)
  }
  function attack(e, dist, visible) {
    e.follow = 0.31
    const t = e.type,
      def = types[t],
      aim = e.aim
    if (e.attack === 'claw') {
      if (
        !e.illusion &&
        dist < def.reach + 0.075 &&
        visible &&
        abs(angleDelta(atan2(p.x - e.x, p.z - e.z), aim)) < 1.17
      )
        hurt(def.dmg, e.x, e.z, e.type)
      recover(e, 0.81)
    } else if (e.attack === 'rush') {
      e.lastNoise = null
      const duration = t === 8 ? 0.73 : t === 9 ? 0.63 : t === 1 ? 0.47 : 0.43
      e.velocity = t === 8 ? 7.1 : t === 9 ? 7.8 : t === 1 ? 6.7 : t === 6 ? 8.22 : 5.71
      state(e, 'rush', duration)
      sound(t === 8 ? 'impact' : def.sound, e, 0.63)
    } else {
      shots.begin()
      const count = t === 3 ? 1 : t === 5 ? 3 : t === 9 ? (e.rewound || e.hp < def.hp * 0.5 ? 7 : 5) : 1
      for (let j = 0; j < count; j++)
        shots.launch(
          e,
          aim + (j - (count - 1) * 0.5) * (t === 9 ? 0.29 : 0.237),
          t === 3 ? 4.82 : t === 9 ? 4.28 : 3.51,
          def.dmg,
        )
      if (t === 7 && !e.illusion && list.length < 12) {
        for (const side of [-1, 1]) {
          const x = e.x + side * cos(aim) * 0.768,
            z = e.z - side * sin(aim) * 0.768
          if (clear(e.x, e.z, x, z, 1.1) && clear(e.x, e.z, x, z, 0.29)) {
            const copy = spawn(7, x, z, true, e.variant)
            copy.ttl = 2.43
          }
        }
      }
      sound(t === 9 ? 'ring' : t === 3 ? 'glass' : 'hiss', e, 0.64)
      if (t === 3 || t === 5 || t === 7) e.sidestep = t === 7 ? 1.58 : 1.06
      recover(e, t === 9 ? 0.641 : t === 7 ? 1.63 : 1.17)
    }
  }
  function rush(e, dt) {
    const step = e.velocity * dt,
      d = offset(e, sin(e.aim) * step, cos(e.aim) * step)
    if (hypot(e.x - p.x, e.z - p.z) < e.r + 0.476 && clear(e.x, e.z, p.x, p.z, min(1.1, e.h * 0.75))) {
      if (!e.illusion) hurt(types[e.type].dmg, e.x, e.z, e.type)
      recover(e, boss(e) ? 1.12 : 0.81)
    } else if (d < step * 0.42 || e.timer <= 0) {
      if (e.timer > 0) {
        e.flinch = 1
        sound('impact', e, 0.78)
      }
      recover(e, boss(e) ? 1.32 : 0.91)
    }
  }
  // The first charge of a dormant chair is aimed at a noise, not a live target.
  function noise(source, radius) {
    for (const e of list) {
      if (e.type !== 4 || e.awake || e.illusion || e.hp <= 0) continue
      const distance = hypot(e.x - source.x, e.z - source.z)
      if (distance > radius) continue
      // A radio or television can be recessed inside its own cabinet.
      const inRoom = source.r && source.r === ctx.roomAt?.(e.x, e.z)
      if (!inRoom && !clear(e.x, e.z, source.x, source.z, 0.8)) continue
      e.awake = true
      e.lastNoise = { x: source.x, z: source.z }
      e.grace = 0.28
      sound('chair', e, 0.55)
    }
  }
  function think(e, dt) {
    const t = e.type,
      def = types[t],
      dx = p.x - e.x,
      dz = p.z - e.z,
      dist = hypot(dx, dz)
    if (t === 4 && !e.awake && dist < 1.16 && clear(e.x, e.z, p.x, p.z, 0.73)) {
      e.awake = true
      e.grace = 0.53
      sound('creak', e, 0.46)
    }
    if (!e.awake) return
    const watched = t === 2 && (seen(e.x, 1.758, e.z) || seen(e.x, 0.961, e.z))
    if (watched && !e.frozen) e.stillAge = e.age
    e.frozen = watched
    if (e.frozen) {
      e.walk = 0
      if (e.phase === 'wind') state(e, 'hunt')
      return
    }
    e.speak -= dt
    if (e.speak <= 0 && dist < 12) {
      sound(def.sound, e, 0.35)
      e.speak = 3.11 + e.seed * 0.21
    }
    const lure = e.lastNoise
    const angle = lure ? atan2(lure.x - e.x, lure.z - e.z) : atan2(dx, dz)
    e.walk = smooth(e.walk, 0, dt, 4.2)
    if (e.phase === 'rush') {
      rush(e, dt)
      return
    }
    if (e.phase !== 'wind' || e.timer > e.duration * 0.48) {
      e.yaw += angleDelta(angle, e.yaw) * min(1, dt * (boss(e) ? 6 : 11))
      e.aim = angle
    }
    if (e.phase === 'rewind') {
      if (e.timer <= 0) {
        // Wind up only with a clear line and give the player time to sidestep.
        if (clear(e.x, e.z, p.x, p.z, 1.1)) windUp(e)
        else state(e, 'hunt')
      }
      return
    }
    if (e.phase === 'recover') {
      if (e.follow <= 0 && e.sidestep > 0 && e.limp <= 0 && clear(e.x, e.z, p.x, p.z, 0.74))
        pursue(e, dt, dist, true)
      if (e.timer <= 0) state(e, 'hunt')
      return
    }
    const los = dist < 12 && clear(e.x, e.z, p.x, p.z, t === 3 ? 0.747 : t === 1 ? 0.31 : 1.154)
    if (e.phase === 'wind') {
      if (e.timer <= 0) attack(e, dist, los)
      return
    }
    if (lure) {
      if (e.grace <= 0) windUp(e)
      return
    }
    if (e.grace <= 0 && dist <= def.reach && los) windUp(e)
    else pursue(e, dt, dist, los)
  }
  function tick(dt) {
    if (!(dt > 0)) return
    time += dt
    shots.tick(dt)
    for (let i = list.length - 1; i >= 0; i--) {
      const e = list[i]
      e.age += dt
      e.timer -= dt
      e.grace -= dt
      e.brace -= dt
      e.braceLeg -= dt
      e.limp = max(0, e.limp - dt * 0.94)
      e.sidestep = max(0, e.sidestep - dt)
      e.route -= dt
      e.flinch *= Math.exp(-dt * 7.1)
      e.headKick *= Math.exp(-dt * 7.8)
      e.follow = max(0, e.follow - dt)
      e.flash = max(0, e.flash - dt)
      e.stagger = max(0, e.stagger - dt * 28)
      if (e.dead) {
        e.dead += dt
        if (e.dead >= 1.25) {
          release(e)
          list.splice(i, 1)
          continue
        }
      } else if (e.illusion && e.age >= e.ttl) kill(e)
      else if (e.burn > 0 || e.bleed > 0) {
        e.hp -= min(e.burn, dt) * 20 + min(e.bleed, dt) * 6
        e.burn = max(0, e.burn - dt)
        e.bleed = max(0, e.bleed - dt)
        if (e.hp <= 0) kill(e)
      }
      physics(e, dt)
      if (e.hp > 0) think(e, dt)
      if (e.hp > 0 && e.phase !== 'hunt' && !e.sidestep) e.walk = smooth(e.walk, 0, dt, 24)
      if (e.type === 8) e.open = smooth(e.open, e.phase === 'hunt' ? 0 : 1, dt, 6)
      draw(e)
    }
  }
  function save() {
    return list
      .filter((e) => e.hp > 0 && !e.illusion)
      .map(({ x, z, type, hp, awake, burn, bleed, bout, rewound, phase, timer, variant, seed }) => ({
        variant,
        seed,
        x,
        z,
        type,
        hp,
        awake,
        burn,
        bleed,
        bout,
        rewound,
        rewindTime: phase === 'rewind' ? timer : 0,
      }))
  }
  function restore(entry) {
    if (!entry || !Number.isInteger(entry.type) || !(entry.hp > 0)) return
    const e = spawn(entry.type, entry.x, entry.z, !!entry.illusion, entry.variant, entry.seed)
    if (!e) return
    e.hp = min(e.hp, entry.hp)
    e.awake = e.awake || !!entry.awake
    e.burn = max(0, min(1, +entry.burn || 0))
    e.bleed = max(0, min(3, +entry.bleed || 0))
    e.bout = entry.bout | 0
    e.rewound = e.type === 9 && !!entry.rewound
    if (e.rewound && entry.rewindTime > 0) {
      state(e, 'rewind', 1.45)
      e.timer = min(e.duration, entry.rewindTime)
    }
    return e
  }
  function dispose() {
    list.forEach(release)
    list.length = 0
    shots.dispose()
    patch.dispose()
    workshop.dispose()
  }
  return { spawn, hit, list, tick, save, restore, dispose, noise }
}
