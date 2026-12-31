import * as T from './three.mjs'
import { createViewmodel } from './arms-model.mjs'
import { createEffects } from './arms-fx.mjs'

export const weapons = [
  {
    name: 'ПМ «Жилец»',
    desc: 'Пистолет · первый выстрел всегда точен',
    sound: 'pistol',
    damage: 24,
    rounds: 10,
    rate: 0.245,
    load: 1.3,
    spread: 0.013,
    kick: 0.72,
  },
  {
    name: '«Участковый»',
    desc: 'Револьвер · сбивает с ног',
    sound: 'revolver',
    damage: 59,
    rounds: 6,
    rate: 0.54,
    load: 1.78,
    spread: 0.009,
    kick: 1.27,
  },
  {
    name: '«Салют»',
    desc: 'Обрез · восемь дробин, широкий разлёт',
    sound: 'shotgun',
    damage: 10,
    rounds: 4,
    rate: 0.69,
    load: 1.81,
    spread: 0.122,
    kick: 1.45,
  },
  {
    name: 'ПП «Швейка»',
    desc: 'Автомат · ведите огонь очередями',
    sound: 'automatic',
    damage: 14,
    rounds: 24,
    rate: 0.097,
    load: 1.47,
    spread: 0.036,
    kick: 0.48,
  },
  {
    name: 'Колун',
    desc: 'Рубит дугой на два метра. Без патронов и обвеса',
    sound: 'axe',
    damage: 45,
    rounds: 0,
    rate: 0.6,
    load: 0,
    spread: 0,
    kick: 0.44,
  },
  {
    name: '«Плацента»',
    desc: 'Биооружие · возвращает здоровье при убийстве',
    sound: 'bio',
    damage: 43,
    rounds: 8,
    rate: 0.352,
    load: 1.65,
    spread: 0.018,
    kick: 0.94,
  },
]
export const mods = [
  ['choke', 'Ствол', 'Чок', 'Стягивает пучок. Первую пулю не уводит при ходьбе.'],
  ['torch', 'Ствол', 'Паяльник', 'Вместо пуль бьёт струёй пламени на 5 м. Поджигает.'],
  ['split', 'Ствол', 'Развилка', 'Две дополнительные пули веером. Урон каждой меньше.'],
  ['brace', 'Рукоять', 'Тиски', 'Гасит отдачу и убирает разброс от ходьбы.'],
  ['swift', 'Рукоять', 'Балансир', 'Стрельба сразу после смены оружия. Бег без раскачки рук.'],
  ['fang', 'Рукоять', 'Клык', 'Убийство в упор возвращает 6 здоровья.'],
  ['drum', 'Магазин', 'Барабан', 'Вдвое больше патронов. Дольше заряжать.'],
  ['spring', 'Магазин', 'Пружина', 'Досылает патрон из запаса за каждое попадание в голову.'],
  [
    'siphon',
    'Магазин',
    'Донор',
    'Нет патронов в запасе? При перезарядке отдайте 8 здоровья за полный магазин.',
  ],
  ['optic', 'Прицел', 'Мушка', 'Каждый выстрел по центру. Для дроби и огня только первая дробина.'],
  ['lens', 'Прицел', 'Микроскоп', 'Попадания в голову наносят тройной урон, по телу слабее.'],
  ['finder', 'Прицел', 'Зрачок', 'Поворачивает выстрел к видимой цели рядом с прицелом.'],
  ['ratchet', 'Затвор', 'Храповик', 'Разгоняется от непрерывного огня. Растёт отдача.'],
  ['twin', 'Затвор', 'Двойник', 'За одно нажатие выпускает короткую очередь из двух пуль.'],
  ['last', 'Затвор', 'Засечка', 'Последний патрон бьёт втрое сильнее.'],
  ['bleed', 'Патрон', 'Шип', 'Рана кровоточит ещё три секунды.'],
  ['slug', 'Патрон', 'Болт', 'Вся дробь в одном тяжёлом снаряде. Отбрасывает врага.'],
  ['shrapnel', 'Патрон', 'Осколки', 'Попадание рассекает соседей в радиусе 2 м.'],
  ['amnesia', 'Контур', 'Пробел', 'При убийстве стирает комнаты за спиной.'],
  ['pulse', 'Контур', 'Ритм', 'Каждое третье попадание бьёт током ближайшего соседа.'],
  [
    'circuit',
    'Контур',
    'Динамо',
    'Сначала расходует выносливость вместо пуль. 13 за выстрел, с «Синапсом» — 5.',
  ],
].map(([id, slot, name, desc]) => ({ id, slot, name, desc }))

export function makeArms() {
  return {
    owned: [0, 4],
    index: 0,
    mag: weapons.map((w) => w.rounds),
    reserve: 32,
    mods: [],
    cool: 0,
    loading: 0,
    loadTotal: 0,
    pulses: 0,
  }
}
export function capacity(arms, index = arms.index) {
  return weapons[index].rounds * (arms.mods.includes('drum') ? 2 : 1)
}
const V = T.Vector3,
  random = () => Math.random() - 0.5

// Fractions match regrip() in arms-model.mjs. Crossing a cue, instead of
// scheduling a timer, follows the drum/arm speed, saves and interrupted swaps.
const loadingCues = [
  [
    [0.19, 'reload'],
    [0.746, 'mag'],
    [0.832, 'rack', 0.64],
  ],
  [
    [0.2, 'cylinder'],
    [0.42, 'eject'],
    [0.712, 'mag', 0.66],
    [0.91, 'snap'],
  ],
  [
    [0.19, 'breakOpen'],
    [0.435, 'eject'],
    [0.725, 'mag', 0.81],
    [0.91, 'snap'],
  ],
  [
    [0.19, 'reload'],
    [0.746, 'mag'],
    [0.832, 'rack'],
  ],
  [],
  [
    [0.19, 'pulp', 0.51],
    [0.746, 'pulp'],
  ],
]
export function createArms(ctx) {
  const { p, scene, camera, sound, ray, damage, has } = ctx,
    a = p.arms
  const view = createViewmodel(ctx),
    fx = createEffects(scene, sound, ray, ctx.roomAt)
  const mod = (id) => a.mods.includes(id)
  let time = 0,
    kick = 0,
    velocity = 0,
    cycle = 0,
    draw = 0,
    fire = 0,
    heat = 0,
    focusDistance = 3,
    posed = false
  let hit = 0,
    killed = false,
    swap = 0,
    twin = 0,
    swing = 0,
    pending = false,
    burst = 0,
    wasHeld = false
  function reload() {
    if (a.loading > 0 || a.index === 4 || a.mag[a.index] >= capacity(a)) return false
    if (!a.reserve && !(mod('siphon') && p.hp > 8)) {
      sound('dry')
      return false
    }
    a.loading = weapons[a.index].load * (has('steel') ? 0.66 : 1) * (mod('drum') ? 1.28 : 1)
    a.loadTotal = a.loading
    twin = 0
    return true
  }
  function equip(i) {
    if (!a.owned.includes(i) || i === a.index) return false
    a.index = i
    a.loading = 0
    twin = swing = 0
    pending = false
    draw = mod('swift') ? 0 : 1
    kick = velocity = cycle = fire = 0
    swap = mod('swift') ? 0 : 0.23
    heat = 0
    sound('equip')
    return true
  }
  function install(id) {
    const m = mods.find((m) => m.id === id)
    if (!m) return false
    const remove = mod(id)
    a.mods = a.mods.filter((old) => mods.find((n) => n.id === old)?.slot !== m.slot)
    if (!remove) a.mods.push(id)
    a.mag.forEach((n, i) => {
      const excess = n - capacity(a, i)
      if (excess > 0) {
        a.reserve += excess
        a.mag[i] -= excess
      }
    })
    a.loading = 0
    twin = 0
    draw = mod('swift') ? 0 : 0.55
    swap = Math.max(swap, draw / 4.6)
    sound('rack')
    return true
  }
  // Aim, secondary damage and axe sweep all use the same world ray, even through a door.
  function candidates(origin, limit, except) {
    const list = []
    for (const e of ctx.enemies()) {
      if (e === except || e.hp <= 0) continue
      const dir = new V(e.x, (e.y || 0) + (e.h - (e.y || 0)) * 0.61, e.z).sub(origin),
        dist = dir.length()
      if (dist > limit || dist < 0.02) continue
      list.push({ e, dir: dir.normalize(), dist })
    }
    return list.sort((a, b) => a.dist - b.dist)
  }
  function strike(h, dir, amount, impulse, { head, burn, bleed, audible } = {}) {
    const armor = h.enemy.type === 8 && h.enemy.open < 0.51
    const dead = damage(h.enemy, amount, dir, {
      point: h.point,
      impulse,
      head,
      burn,
      bleed,
      anatomy: h.anatomy,
    })
    if (audible) sound(armor ? 'ricochet' : 'hit', h.point)
    killed = !!dead || (hit > 0 && killed)
    hit = dead ? 0.23 : 0.14
    fx.spray(h.point, dir, !armor, dead ? 14 : 6)
    if (dead && !h.enemy.illusion) {
      const heal =
        (has('leech') ? 4 : 0) +
        (a.index === 5 ? 5 : 0) +
        (a.index !== 4 && mod('fang') && h.distance < 2.4 ? 6 : 0)
      if (heal > 0) p.hp = Math.min(100, p.hp + heal)
      if (a.index !== 4 && mod('amnesia')) ctx.forget()
    }
  }
  function chain(first, range, amount, count) {
    // Start just outside the wounded target's hit volume, then verify line of sight.
    const { enemy: e } = first,
      center = new V(e.x, (e.y || 0) + (e.h - (e.y || 0)) * 0.61, e.z)
    for (const { e: other, dir, dist } of candidates(center, range, e)) {
      const origin = center.clone().addScaledVector(dir, Math.min(e.r + 0.04, dist * 0.55))
      const h = ray(origin, dir, dist + 0.25)
      if (h?.enemy !== other) continue
      fx.tracer(first.point, h.point, 0xa2d9ff, 0.027, 0.13)
      strike(h, dir, amount, 2.1)
      if (--count === 0) break
    }
  }
  const forward = new V(),
    origin = new V(),
    right = new V(),
    up = new V(),
    dir = new V()
  function aim() {
    camera.getWorldDirection(forward)
    origin.copy(camera.position)
    right.set(1, 0, 0).applyQuaternion(camera.quaternion)
    up.set(0, 1, 0).applyQuaternion(camera.quaternion)
  }
  function chop() {
    aim()
    const cut = new Set()
    let struck = false
    for (const offset of [0, -0.22, 0.22, -0.5, 0.5, -0.8, 0.8]) {
      dir.copy(forward).addScaledVector(right, offset).normalize()
      const h = ray(origin, dir, 2.05)
      if (h?.enemy && !cut.has(h.enemy)) {
        cut.add(h.enemy)
        strike(h, dir, 45, 4.3, { audible: !struck })
        struck = true
        if (has('arc') && cut.size === 1) {
          sound('arc', h.point)
          chain(h, 3, 34, 3)
        }
      } else if (h?.item && !cut.has(h.item)) {
        cut.add(h.item)
        ctx.breakItem(h.item)
      } else if (h && !offset && !h.enemy) {
        fx.spray(h.point, dir, false, 8, null, h.material)
        sound(h.material, h.point, 0.5)
      }
    }
    if (cut.size) ctx.kick?.(0.012, 0.008)
  }
  function shot(walk, second = false) {
    const i = a.index,
      w = weapons[i]
    if (i === 4) {
      a.cool = w.rate
      swing = 0.4
      pending = true
      sound('axe')
      return
    }
    const cost = has('link') ? 5 : 13
    const energy = (mod('circuit') || (has('link') && a.mag[i] === 0)) && p.stamina >= cost
    if (energy) p.stamina -= cost
    else if (a.mag[i] > 0) a.mag[i]--
    else {
      a.cool = 0.35
      reload()
      return
    }
    const burn = mod('torch'),
      bio = i === 5,
      slug = mod('slug'),
      split = mod('split')
    const rate = mod('ratchet') ? 1 - 0.48 * heat : 1
    const precision = p.aim || 0
    const recoil =
      w.kick *
      (1 - 0.27 * precision) *
      (has('steel') ? 0.6 : 1) *
      (mod('brace') ? 0.58 : 1) *
      (mod('ratchet') ? 1 + heat * 0.76 : 1)
    a.cool = w.rate * rate
    if (!second && mod('twin')) {
      twin = 0.072
      a.cool *= 1.32
    }
    velocity += recoil * 31
    ctx.kick?.(0.022 * recoil, random() * 0.014 * recoil)
    cycle = 1
    fire = 0.075
    aim()
    if (mod('finder')) {
      for (const target of candidates(origin, 14)) {
        if (
          target.dir.dot(forward) > 0.988 &&
          ray(origin, target.dir, target.dist + 0.2)?.enemy === target.e
        ) {
          forward.copy(target.dir)
          break
        }
      }
    }
    const count = burn ? 5 : i === 2 && !slug ? 8 : 1,
      pellets = count + (split ? 2 : 0)
    const total = w.damage * (i === 2 ? 8 : 1) * (a.mag[i] === 0 && mod('last') && !energy ? 3 : 1)
    const spread =
      (burn ? 0.18 : i === 2 && slug ? 0.012 : w.spread) *
      (mod('choke') ? 0.49 : 1) *
      (1 - precision * (count > 1 ? 0.21 : 0.7))
    const walking = mod('brace') || mod('choke') ? 0 : walk * 0.017 * (1 - 0.86 * precision)
    const range = burn ? 5 : 26
    // Resolve the current camera and model before recoil, including on the first
    // shot after a swap. Only the lens of the camera determines the point of aim.
    const depth = ray(origin, forward, range)?.distance ?? range
    focusDistance = depth
    pose(walk, true)
    const start = view.origin()
    const launchDir = origin.clone().addScaledVector(forward, depth).sub(start).normalize()
    const scale = Math.min(1, Math.max(0.26, depth / 1.3))
    fx.launch(start, launchDir, burn, bio, i, scale)
    if (!energy && !burn && !bio) {
      if (i === 1 || i === 2) {
        const spent = (a.spent ??= {})
        spent[i] = Math.min(weapons[i].rounds, (spent[i] || 0) + 1)
      } else fx.eject(view.origin(true), launchDir, i, 1)
    }
    view.shot()
    sound(burn ? 'flame' : w.sound)
    ctx.reportShot?.()
    let first,
      wall = false,
      head = false
    const azimuth = Math.random() * Math.PI * 2
    for (let k = 0; k < pellets; k++) {
      const centre =
        k === 0 &&
        (mod('optic') ||
          (precision > 0.98 && heat < 0.01) ||
          (!walking && ((i === 0 && heat < 0.01) || mod('choke') || count > 1)))
      const radius = centre ? 0 : Math.sqrt(Math.random()) * (spread * (0.8 + heat * 0.52) + walking)
      const angle = azimuth + k * 2.4 + random()
      dir
        .copy(forward)
        .addScaledVector(right, k >= count ? (k === count ? 0.105 : -0.105) : radius * Math.cos(angle))
        .addScaledVector(up, radius * Math.sin(angle))
        .normalize()
      const h = ray(origin, dir, range)
      if (burn || bio || (k === 0 && i === 3)) {
        const end = h?.point || origin.clone().addScaledVector(dir, range)
        fx.tracer(
          start,
          end,
          burn ? (k === 0 ? 0xffebad : 0xf86519) : bio ? 0xf84237 : 0xffbb62,
          burn ? 0.047 : bio ? 0.027 : 0.006,
          burn ? 0.115 : 0.068,
        )
      }
      if (!h) continue
      if (h.enemy) {
        head ||= h.head
        const factor = mod('lens') ? (h.head ? 3 : 0.72) : h.head ? 1.7 : 1
        const amount = (total * factor * (split ? 1.33 : 1)) / pellets
        const impulse = (slug ? 5.5 : i === 1 ? 4.4 : i === 2 ? 4.8 : 1.5) / pellets
        // Each shot gets one audible impact, even when its hit marker overlaps the last.
        strike(h, dir, amount, impulse, { head: !!h.head, burn, bleed: mod('bleed'), audible: !first })
        first ||= h
      } else {
        if (h.item) ctx.breakItem(h.item)
        const normal = h.normal || (h.item || k > 1 ? null : surfaceNormal(h.point, dir))
        fx.spray(h.point, dir, false, count === 1 ? 6 : 2, normal, h.material)
        if (!wall && !burn && !h.item) sound(h.material, h.point, 0.41)
        wall = true
      }
    }
    if (first) {
      if (mod('shrapnel')) chain(first, 2, 14, 3)
      if (mod('pulse') && ++a.pulses % 3 === 0) {
        chain(first, 3.6, 28, 1)
        sound('arc', first.point)
      }
      if (head && mod('spring') && a.reserve && a.mag[i] < capacity(a)) {
        a.mag[i]++
        a.reserve--
      }
    }
    heat = Math.min(1, heat + 0.24)
  }

  function surfaceNormal(point, dir) {
    if (point.y < 0.005 || point.y > 2.676) return new V(0, point.y < 0.005 ? 1 : -1, 0)
    // Two offset probes recover the plane of rotated furniture and doors.
    const start = point.clone().addScaledVector(dir, -0.04)
    const p1 = ray(start.clone().addScaledVector(right, 0.007), dir, 0.08)
    const p2 = ray(start.clone().addScaledVector(up, 0.007), dir, 0.08)
    if (!p1 || !p2 || p1.enemy || p2.enemy) return null
    return p1.point.clone().sub(point).cross(p2.point.clone().sub(point)).normalize()
  }
  function tick(dt, heldFire, walk = 0) {
    time += dt
    hit = Math.max(0, hit - dt)
    swap = Math.max(0, swap - dt)
    draw = Math.max(0, draw - dt * 4.6)
    a.cool = Math.max(0, a.cool - dt)
    fire = Math.max(0, fire - dt)
    cycle = Math.max(0, cycle - dt * 8)
    if (swing > 0) {
      swing = Math.max(0, swing - dt)
      if (pending && swing < 0.27) {
        pending = false
        chop()
      }
    }
    if (a.loading > 0) {
      const old = a.loading
      a.loading = Math.max(0, a.loading - dt)
      for (const [at, id, level = 1] of loadingCues[a.index]) {
        const cue = a.loadTotal * (1 - at)
        if (old <= cue || a.loading > cue) continue
        if (id === 'eject') {
          const spent = a.spent?.[a.index]
          if (!spent) continue
          fx.eject(view.origin(true), camera.getWorldDirection(forward), a.index, spent)
          a.spent[a.index] = 0
        }
        sound(id, null, level)
      }
      if (!a.loading) {
        const n = Math.min(a.reserve, capacity(a) - a.mag[a.index])
        if (!n && mod('siphon') && p.hp > 8) {
          a.mag[a.index] = capacity(a)
          p.hp -= 8
        } else {
          a.mag[a.index] += n
          a.reserve -= n
        }
      }
    }
    if (!heldFire) heat = Math.max(0, heat - dt * 1.72)
    if (heldFire && !wasHeld) burst = 0.135
    wasHeld = heldFire
    burst = Math.max(0, burst - dt)
    // Integrate the damped recoil with small bounded steps, even after a slow frame.
    for (let t = dt; t > 0; t -= 0.009) {
      const h = Math.min(t, 0.009)
      velocity -= (670 * kick + 39 * velocity) * h
      kick += velocity * h
    }
    posed = false
    if (p.shove > 0) {
      burst = twin = 0
    } else if (twin > 0) {
      twin = Math.max(0, twin - dt)
      if (!twin) shot(walk, true)
    } else if (!swap && !a.loading && !a.cool && (heldFire || burst > 0)) {
      burst = 0
      shot(walk)
    }
    if (!posed) {
      if (a.index !== 4) {
        camera.getWorldDirection(forward)
        const d = ray(camera.position, forward, 26)?.distance ?? 26
        // Smooth the angle, not metres. Avoid snapping at silhouettes.
        const t = dt ? 1 - Math.exp(-dt * 25) : 1
        focusDistance = 1 / ((1 - t) / Math.max(0.01, focusDistance) + t / Math.max(0.01, d))
      }
      pose(walk)
    }
    fx.tick(dt)
  }
  function pose(walk, firing = false) {
    posed = true
    const reduced = !!ctx.reduced?.()
    // On short automatic cycles, bring the sights back before the next shot.
    const recovery = firing ? 0 : Math.min(1, (twin || a.cool) / 0.044)
    view.pose(
      time,
      ctx.motion.pace,
      mod('swift') ? 0 : walk,
      kick * recovery * (reduced ? 0.28 : 1),
      cycle,
      a.loading ? 1 - a.loading / a.loadTotal : 0,
      draw,
      fire / 0.075,
      swing ? 1 - swing / 0.4 : 0,
      reduced,
      focusDistance,
    )
  }
  tick(0, false)
  return {
    tick,
    render: view.render,
    reload,
    equip,
    install,
    uninstall(id) {
      return mod(id) && install(id)
    },
    get gesture() {
      return ctx.motion.gesture
    },
    get reloading() {
      return a.loading
    },
    get hit() {
      return hit
    },
    get killed() {
      return killed
    },
    dispose() {
      view.dispose()
      fx.dispose()
    },
  }
}
