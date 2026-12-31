import * as T from './three.mjs'
import { makeArms, createArms, mods, weapons } from './arms.mjs'
import { createNightmares, types } from './nightmare.mjs'
import { apartment } from './recall.mjs'
import { grafts } from './grafts.mjs'
import { names, hash, push, cast, solid } from './floor.mjs'
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const V = T.Vector3
export function objective(p) {
  const [kills, rooms, shifts] = p.bosses ? [11, 9, 3] : [4, 4, 1]
  if (p.rooms < rooms) return 'Исследуйте комнаты · ' + p.rooms + '/' + rooms
  if (p.shifts < shifts) return 'Забудьте комнаты · ' + p.shifts + '/' + shifts
  if (p.kills < kills) return 'Уничтожьте тварей · ' + p.kills + '/' + kills
  return ''
}
export function night(host, saved, start = 0) {
  const { scene, camera, sound, message, options } = host
  const p = saved?.p || {
    seed: crypto.getRandomValues(new Uint32Array(1))[0],
    time: 0,
    x: 0,
    z: 0.38,
    yaw: 0,
    pitch: -0.085,
    stamina: 100,
    hp: 100,
    arms: makeArms(),
    body: Array(12).fill(null),
    bag: [],
    parts: [],
    kills: 0,
    bosses: 0,
    rooms: 1,
    shifts: 0,
    heat: 0,
    stress: 0,
    torch: true,
    alarm: 12,
    haunt: 8,
    surge: 0,
    slow: 0,
    guard: 0,
    used: false,
    roll: 0,
    rewards: 0,
    dash: 0,
    loot: 0,
    rest: 0,
  }
  if (!saved && start) {
    p.arms.owned.push(start)
    p.arms.index = start
  }
  const has = (id) => p.body.includes(id)
  function random() {
    return hash(p.seed, p.roll++) / 4294967296
  }
  const pick = (a) => a[Math.floor(random() * a.length)]
  const enemies = () => foes.list.filter((e) => e.hp > 0)
  const ctx = {
    scene,
    camera,
    p,
    has,
    sound,
    message,
    enemies,
    enter,
    label: (r) => names[r.type],
    inCombat: () => p.heat > 0.12,
  }
  const world = apartment(ctx, saved?.world)
  let { clear, seen, move, path, trace } = world
  const foes = createNightmares({ ...ctx, clear, seen, move, path, hurt, killed })
  if (saved)
    for (let e of saved.foes) {
      if (e.cell) world.request(...e.cell)
      foes.restore(e)
    }
  let flash = 0,
    recoil = 0,
    kickSide = 0,
    pace = 0,
    step = 0,
    hitSide = 0,
    breathing = 0
  const gun = createArms({
    ...ctx,
    ray,
    damage: foes.hit,
    breakItem,
    forget: world.forget,
    reduced: () => options.calm,
    light: () => p.torch || world.current.items.every((o) => o.kind !== 'switch' || o.on),
    kick: (x, y) => {
      recoil += x
      kickSide += y
    },
  })
  function enter(r, fresh) {
    if (!fresh) return
    p.rooms++
    p.alarm = Math.min(p.alarm, p.time + 3.5)
    p.guard = has('shield') ? 1 : 0
    if (p.rooms === 2) p.teach = true
    if (p.rooms % 4 === 0) {
      p.rewards = Math.max(1, p.rewards)
      p.arms.reserve += 6
    }
    if (p.rooms === 2) p.alarm = Math.min(p.alarm, p.time + 1.4)
  }
  function hurt(d, x, z, type) {
    p.attacker = type ?? null
    p.bearing = Math.atan2(x - p.x, p.z - z)
    if (p.guard) {
      p.guard = 0
      sound('impact')
      message('Хребет погасил удар')
      return
    }
    if (p.time < p.immune) return
    p.hp -= d
    p.immune = p.time + 0.43
    p.heat = 1
    flash = 1
    hitSide = Math.sign((x - p.x) * Math.cos(p.yaw) - (z - p.z) * Math.sin(p.yaw))
    if (has('slow')) p.slow = 2
    sound('hurt')
    host.vibrate(45)
    if (p.hp <= 0 && has('heart') && !p.used) {
      p.hp = 55
      p.used = true
      message('Второй такт · сердце запущено')
      p.immune = p.time + 2
    }
  }
  function killed(e) {
    p.kills++
    p.heat = 1
    p.rest = p.time + 3.5
    if (e.type >= 8) {
      p.bosses++
      p.hp = Math.min(100, p.hp + 30)
      p.arms.reserve += 20
    }
    if (has('stride')) p.surge = 5
    if (has('blast') && dist(p, e) < 2)
      for (let n of enemies())
        if (dist(n, e) < 2.8) {
          n.vx = (n.x - p.x) * 3
          n.vz = (n.z - p.z) * 3
        }
    p.arms.reserve += e.type >= 8 ? 10 : 3
    // A multi-kill leaves one choice and supplies, never a stack of modal screens.
    if (p.kills === 1 || p.kills % 2 === 0 || e.type >= 8) {
      if (p.rewards) p.arms.reserve += 6
      else p.rewards = 1
    }
    host.vibrate(16)
  }
  function ray(o, d, range) {
    let t = trace(o.x, o.y, o.z, d.x, d.y, d.z, range),
      enemy,
      item
    for (let e of enemies()) {
      let y = e.y || 0,
        b = solid(e.x, e.z, e.r * 2, e.r * 2, e.h - y, y)
      let hit = cast(b, o.x, o.y, o.z, d.x, d.y, d.z, range)
      if (hit < t) {
        t = hit
        enemy = e
      }
    }
    for (let r of world.rooms.values())
      if (r.b.group.visible)
        for (let a of r.items)
          if (a.kind === 'glass' && !a.on) {
            let hit = cast(solid(a.x, a.z, 0.24, 0.24, 0.34, a.y - 0.17), o.x, o.y, o.z, d.x, d.y, d.z, range)
            if (hit < t) {
              t = hit
              item = a
              enemy = null
            }
          }
    if (!isFinite(t)) return null
    let point = o.clone().addScaledVector(d, t)
    return {
      distance: t,
      point,
      enemy,
      item,
      head: !!enemy && point.y > (enemy.y || 0) * 0.26 + enemy.h * 0.74,
    }
  }
  function breakItem(o) {
    if (o.on) return
    world.interact(o)
    for (let e of enemies())
      if (dist(o, e) < 1.9 && clear(o.x, o.z, e.x, e.z)) foes.hit(e, 42, {}, { bleed: true })
  }
  function target() {
    const facing = camera.getWorldDirection(new V())
    let best = 3.2,
      chosen
    for (let a of [...world.current.items, ...world.current.door]) {
      if (a.kind === 'glass' && a.on) continue
      let len = dist(p, a),
        v = new V(a.x, a.y, a.z).sub(camera.position)
      if (
        len > 1.92 ||
        (!world.current.door.includes(a) && trace(p.x, 1.53, p.z, v.x, v.y, v.z, 0.83) < 0.83)
      )
        continue
      let cosine = facing.dot(v.normalize())
      if (cosine < 0.68 && len > 0.62) continue
      // A ray through the doorway wins over a nearby switch to the side.
      const doorway = a.kind === 'door'
      const crossed =
        doorway &&
        cast(
          solid(a.x, a.z, a.group.rotation.y ? 0.11 : 1.12, a.group.rotation.y ? 1.12 : 0.11, 2.13),
          p.x,
          camera.position.y,
          p.z,
          facing.x,
          facing.y,
          facing.z,
          2.1,
        ) < Infinity
      let score = len * 0.45 + (1 - cosine) * 4 - (crossed ? 1 : 0)
      if (score < best) {
        best = score
        chosen = a
      }
    }
    return chosen
  }
  function interact() {
    let a = target()
    if (!a) {
      message('Подойдите ближе и наведите прицел')
      return
    }
    if (a.kind === 'glass') {
      breakItem(a)
      return
    }
    world.interact(a)
    if (a.kind === 'door' && a.open) {
      // Populate behind the still-closed leaf.
      let r = [...a.refs].find((r) => r !== world.current)
      if (r && !r.m.visited && !r.m.checked) {
        r.m.checked = true
        if (p.rooms === 1 && host.touch) message('Ведите пальцем по кнопке огня, чтобы целиться')
        if (p.rooms === 1 || (random() < 0.51 && p.time >= p.rest && enemies().length < 3)) {
          spawn(r, p.rooms === 1 ? 0 : Math.floor(random() * 8))
          p.alarm = p.time + 10
        }
      }
    }
    if (['drawer', 'cabinet'].includes(a.kind) && a.on) {
      if (a.r.m.used.includes(a.n)) {
        message('Здесь уже искали')
        return
      }
      a.r.m.used.push(a.n)
      p.loot++
      const n = has('search') ? 2 : 1
      p.hp = Math.min(100, p.hp + 14 * n)
      p.arms.reserve += 9 * n
      sound('pickup')
      p.rewards = Math.max(1, p.rewards)
      message('Перевязка · патроны +' + 9 * n)
    }
    if ((a.kind === 'tv' || a.kind === 'radio') && a.on) {
      p.stress = Math.max(0, p.stress - 0.3)
      for (let e of enemies())
        if (dist(e, a) < 4.5) {
          e.flinch = 1
          foes.hit(e, 12, { x: (e.x - a.x) * 0.4, z: (e.z - a.z) * 0.4 }, { impulse: 2 })
        }
      message('Помехи бьют по тварям рядом')
    }
  }
  function spawn(r, type, illusion = false) {
    let spots = []
    for (let x = r.x - r.w / 2 + 0.54; x < r.x + r.w / 2 - 0.38; x += 0.56)
      for (let z = r.z - r.d / 2 + 0.54; z < r.z + r.d / 2 - 0.38; z += 0.56) {
        if (
          r.boxes.some((b) => b.y < 2 && push(b, x, z, types[type].r + 0.06)) ||
          r.door.some((d) => Math.hypot(d.x - x, d.z - z) < 0.82) ||
          enemies().some((e) => Math.hypot(x - e.x, z - e.z) < 0.8)
        )
          continue
        let distance = Math.hypot(x - p.x, z - p.z)
        if (distance > 1.75 && (!seen(x, 1, z) || illusion)) spots.push({ x, z, rank: distance + random() })
      }
    let spot = spots.sort((a, b) => b.rank - a.rank)[0]
    if (!spot) return false
    foes.spawn(type, spot.x, spot.z, illusion)
    return true
  }
  function director(dt) {
    let active = enemies(),
      r = world.current
    const live = active.filter((e) => !e.illusion && dist(e, p) < 9 && clear(p.x, p.z, e.x, e.z))
    const danger = live.length > 0,
      power = p.body.filter(Boolean).length + p.arms.mods.length
    if (p.time < 2) p.heat = 0
    p.heat = clamp(p.heat + dt * (danger ? 2 : -0.27), 0, 1)
    p.stress = clamp(p.stress + dt * (danger ? 0.047 : -0.008) + (has('slow') ? 0.016 * dt : 0), 0, 1)
    if (p.teach && !danger && !p.shifts) {
      message('5 секунд без взгляда — и комната меняется')
      p.teach = false
    }
    if (p.time > p.haunt) {
      p.haunt = p.time + 7 + random() * 11 - p.stress * 4
      let o = pick(r.items.filter((o) => ['tv', 'radio'].includes(o.kind)))
      let door = pick(r.door.filter((d) => !d.open && !seen(d.x, d.y, d.z)))
      let roll = random()
      if (roll < 0.22 && o) world.interact(o)
      else if (roll < 0.45 && door) world.interact(door)
      else if (roll < 0.66 && !options.calm) r.flicker = p.time + 1.2
      else if (p.stress > 0.23 && active.length < 6) spawn(r, pick([0, 2, 7]), true)
      else sound(pick(['creak', 'ring', 'hiss']), pick(r.door))
    }
    if (p.time < p.alarm || p.time < p.rest) return
    let boss = active.find((e) => e.type >= 8 && !e.illusion)
    let due = !objective(p) && !boss
    if (boss && !live.includes(boss)) message(types[boss.type].name + ' · за дверью')
    const scarce = p.arms.reserve < 6 || p.hp < 32
    let budget = Math.min(5, 1 + Math.floor((power + p.rooms / 4 + p.time / 70) / 4))
    if (!due && !boss && p.kills >= (p.bosses ? 11 : 4) && !danger) {
      p.alarm = p.time + 14
      budget = 1
    }
    if ((danger && live.length >= budget) || (boss && danger) || active.length >= 9) {
      p.alarm = p.time + 2
      return
    }
    let adj = r.door.flatMap((d) => (d.open ? [...d.refs].filter((x) => x !== r) : []))
    let found = 0
    for (let i = 0; i < (due ? 1 : Math.min(scarce ? 1 : 3, budget)); i++) {
      const type = due ? 8 + p.bosses : p.kills === 0 ? 0 : Math.floor(random() * 8)
      if ([...adj, r].some((room) => spawn(room, type))) {
        found++
        if (due) {
          message(types[type].name + ' · ' + types[type].desc)
          break
        }
      }
    }
    p.alarm = p.time + (found ? 7 + random() * 6 + (scarce ? 5 : 0) + (has('tread') ? 3 : 0) : 1.7)
  }
  function choices() {
    let choices = []
    let available = grafts.filter((g) => !p.bag.includes(g.id))
    let part = pick(mods.filter((g) => !p.parts.includes(g.id))),
      body = pick(available)
    let w = pick(weapons.filter((g, i) => !p.arms.owned.includes(i)))
    if (body) choices.push({ ...body, kind: 'body' })
    if (part) choices.push({ ...part, kind: 'part' })
    if (w) choices.push({ ...w, kind: 'gun', id: weapons.indexOf(w) })
    else
      choices.push({ kind: 'aid', name: 'Аптечка', desc: 'Восстановить 38 здоровья и получить 18 патронов.' })
    return choices
  }
  function take(o) {
    if (o.kind === 'body') {
      p.bag.push(o.id)
      p.body[o.slot] = o.id
    }
    if (o.kind === 'part') {
      p.parts.push(o.id)
      gun.install(o.id)
    }
    if (o.kind === 'gun') {
      p.arms.owned.push(o.id)
      gun.equip(o.id)
    }
    if (o.kind === 'aid') {
      p.hp = Math.min(100, p.hp + 38)
      p.arms.reserve += 18
    }
    p.rewards--
    p.nextOffer = p.time + 4.5
    p.offers = null
    sound('implant')
    message(o.name)
  }
  function action(id) {
    if (id === 'use') interact()
    if (id === 'reload') gun.reload()
    if (id === 'next') gun.equip(p.arms.owned[(p.arms.owned.indexOf(p.arms.index) + 1) % p.arms.owned.length])
    if (id === 'torch') {
      p.torch = !p.torch
      sound('switch')
    }
    if (id === 'forget' && has('erase')) {
      world.forget()
      sound('forget')
    }
    if (id === 'dash' && has('dash') && p.stamina >= 24) {
      p.stamina -= 24
      p.dash = 0.16
      p.immune = p.time + 0.21
      sound('servo')
    }
  }
  function position(walk = 0) {
    const weak = !has('stride') && !has('tread') && !has('dash')
    let bob = options.calm ? 0 : walk * (Math.sin(2 * pace) * 0.018 + (weak ? Math.sin(pace) * 0.012 : 0))
    camera.position.set(p.x, 1.54 + bob, p.z)
    camera.rotation.set(p.pitch + recoil, p.yaw + kickSide, bob * 0.22, 'YXZ')
    let fov = (has('wide') ? 76 : 64) + Math.max(0, 1 - camera.aspect) * 45
    if (camera.fov !== fov) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    camera.updateMatrixWorld()
  }
  function tick(dt, input) {
    p.time += dt
    flash = Math.max(0, flash - dt * 2)
    p.surge -= dt
    p.dash -= dt
    p.slow -= dt
    recoil *= Math.exp(-dt * 13)
    kickSide *= Math.exp(-dt * 10)
    const { x, y, run, fire } = input
    let mag = Math.hypot(x, y),
      walk = Math.min(1, mag),
      sprint = run && p.stamina > 1 && mag > 0.1
    if (sprint && !has('breath')) p.stamina = Math.max(0, p.stamina - 22 * dt)
    else if (!fire) p.stamina = Math.min(100, p.stamina + 18 * dt)
    if (p.stamina < 23 && p.time > breathing) {
      breathing = p.time + 2
      sound('breath')
    }
    if (has('heal') && !p.heat && p.hp < 65) p.hp = Math.min(65, p.hp + dt * 2.2)
    let speed =
      p.dash > 0 ? 10 : (p.surge > 0 ? 4.5 : has('stride') || has('tread') ? 3 : 2.31) * (sprint ? 1.68 : 1)
    let scale = (speed * dt) / Math.max(1, mag),
      fw = p.dash > 0 && !mag ? 1 : y
    move(
      p,
      (x * Math.cos(p.yaw) - fw * Math.sin(p.yaw)) * scale,
      (-fw * Math.cos(p.yaw) - x * Math.sin(p.yaw)) * scale,
    )
    for (let e of enemies())
      if (!e.illusion) {
        let gap = dist(p, e)
        if (gap > 0.001 && gap < e.r + 0.22)
          move(p, (p.x - e.x) * ((e.r + 0.22) / gap - 1), (p.z - e.z) * ((e.r + 0.22) / gap - 1))
      }
    pace += walk * speed * dt * 3.5
    if (pace > step) {
      step = pace + Math.PI
      let id = { bath: 'tile', wc: 'tile', living: 'carpet', kitchen: 'vinyl' }[world.current.type] || 'step'
      sound(id, null, has('tread') ? 0.27 : 0.65)
      if (has('stride') || has('dash')) sound('servo', null, 0.55)
    }
    if (has('kick') && sprint) {
      let d = world.current.door.find((d) => !d.open && dist(d, p) < 0.87)
      if (d) {
        world.interact(d)
        sound('impact')
        for (let e of enemies())
          if (dist(d, e) < 2) foes.hit(e, 32, { x: e.x - d.x, z: e.z - d.z }, { impulse: 4 })
      }
    }
    position(walk)
    const before = p.shifts
    world.tick(dt)
    if (p.shifts !== before) {
      sound('forget')
      p.recallAt = p.time
      if (p.shifts === 1) message('Комната за спиной изменилась. Оглянитесь.')
    }
    director(dt)
    foes.tick(dt * (p.slow > 0 ? 0.32 : 1))
    gun.tick(dt, fire, walk)
    if (p.hp <= 0 || p.bosses >= 2) host.end(p.hp > 0)
    else if (
      p.rewards &&
      p.time >= (p.nextOffer || 0) &&
      !enemies().some((e) => e.type >= 8 && !e.illusion) &&
      !enemies().some((e) => !e.illusion && dist(e, p) < 6 && clear(p.x, p.z, e.x, e.z)) &&
      p.time >= p.rest - 2.75
    ) {
      p.offers ??= choices()
      host.choose(p.offers)
    }
  }
  function save() {
    return {
      p,
      world: world.save(),
      foes: foes.save().map((e) => {
        let r = world.at(e.x, e.z)
        return { ...e, cell: r ? [r.i, r.j] : null }
      }),
    }
  }
  function dispose() {
    gun.dispose()
    foes.dispose()
    world.dispose()
  }
  position()
  world.tick(0)
  return {
    world,
    foes,
    gun,
    p,
    has,
    target,
    action,
    tick,
    take,
    position,
    save,
    dispose,
    get flash() {
      return flash
    },
    get side() {
      return hitSide
    },
  }
}
