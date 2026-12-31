import * as T from './three.mjs'
import { weapons, mods } from './arms.mjs'
import { grafts } from './grafts.mjs'
import { push } from './floor.mjs'

// Bake one mesh per type of instrument case. Fittings share buffers across the apartment.
function makeModel(kind, id) {
  const xyz = [],
    rgb = [],
    normals = []
  const black = 0x261b19,
    steel = 0x888f8e,
    gold = 0xe3b257,
    ivory = 0xffeac0,
    red = 0xd64223
  function add(g, col, x, y, z, roll = 0, yaw = 0) {
    const geo = g.index ? g.toNonIndexed() : g
    geo.rotateZ(roll).rotateY(yaw).translate(x, y, z)
    const color = new T.Color(col)
    const { position, normal } = geo.attributes
    for (let i = 0; i < position.count; i++) {
      xyz.push(position.getX(i), position.getY(i), position.getZ(i))
      normals.push(normal.getX(i), normal.getY(i), normal.getZ(i))
      rgb.push(color.r, color.g, color.b)
    }
    geo.dispose()
    if (geo !== g) g.dispose()
  }
  const bar = (x, y, z, w, h, d, col, a) => add(new T.BoxGeometry(w, h, d), col, x, y, z, 0, a)
  const pipe = (x, y, z, r, len, col, flat = false) =>
    add(new T.CylinderGeometry(r, r, len, 12), col, x, y, z, flat ? Math.PI / 2 : 0)
  const w = kind === 'gun' ? 0.61 : 0.34
  bar(0, 0.028, 0, w, 0.05, 0.245, kind === 'body' ? 0x954036 : 0x4b5344)
  bar(0, 0.055, 0, w - 0.018, 0.013, 0.226, black)
  for (const s of [-1, 1]) {
    bar(0, 0.049, s * 0.119, w, 0.026, 0.01, steel)
    bar(s * (w / 2 - 0.005), 0.049, 0, 0.01, 0.026, 0.23, steel)
    bar(s * w * 0.29, 0.043, 0.124, 0.03, 0.04, 0.011, gold)
    pipe(s * w * 0.31, 0.05, -0.125, 0.013, 0.049, gold, true)
    for (const t of [-1, 1]) pipe(s * (w * 0.5 - 0.022), 0.062, 0.092 * t, 0.005, 0.004, gold)
  }
  bar(0, 0.039, 0.13, 0.083, 0.024, 0.006, ivory)
  for (let i = 0; i < 6; i++) bar(0.01 * i - 0.028, 0.04, 0.134, 0.004, 0.012, 0.002, black)
  if (kind === 'body') {
    pipe(-0.046, 0.071, 0, 0.095, 0.024, ivory)
    pipe(-0.046, 0.087, 0, 0.08, 0.018, 0x542727)
    for (let i = 0; i < 6; i++) {
      let a = (i * Math.PI) / 3
      add(
        new T.SphereGeometry(0.035, 9, 6),
        i % 2 ? 0xb42d23 : 0xe36750,
        -0.046 + 0.038 * Math.cos(a),
        0.106,
        0.039 * Math.sin(a),
      )
    }
    add(new T.SphereGeometry(0.044, 14, 8), id === 'eye' ? ivory : 0x87241d, -0.046, 0.118, 0)
    if (id === 'eye') pipe(-0.046, 0.162, 0, 0.019, 0.004, black)
    for (let i = 0; i < 4; i++) pipe(0.096, 0.086, 0.034 * i - 0.051, 0.009, 0.086, gold, true)
    bar(0.133, 0.087, 0, 0.018, 0.042, 0.17, ivory)
    for (let i = 0; i < 2; i++)
      add(
        new T.TorusGeometry(i ? 0.055 : 0.084, 0.006, 5, 18).rotateX(Math.PI / 2),
        i ? red : gold,
        i ? 0.089 : -0.046,
        0.106,
        0,
      )
  } else if (kind === 'part') {
    for (let i = 0; i < 5; i++) pipe(-0.095, 0.083, 0.04 * i - 0.08, 0.013, 0.08, i === 0 ? red : gold, true)
    pipe(0.052, 0.1, 0, 0.048, 0.174, steel, true)
    for (let i = 0; i < 7; i++) pipe(0.012 + 0.012 * i, 0.1, 0, 0.052, 0.007, black, true)
    pipe(0.125, 0.1, 0, 0.051, 0.026, gold, true)
    pipe(-0.025, 0.1, 0, 0.047, 0.018, 0x559aa2, true)
    bar(0.03, 0.148, 0, 0.075, 0.01, 0.013, ivory)
  } else if (kind === 'gun') {
    const wood = id === 5 ? 0x98382a : 0x864326
    bar(-0.079, 0.104, 0.046, 0.069, 0.062, 0.121, wood, -0.27)
    bar(-0.03, 0.104, -0.033, 0.223, 0.069, 0.082, steel)
    bar(-0.09, 0.142, -0.033, 0.118, 0.012, 0.065, black)
    if (id === 3) bar(0.077, 0.093, 0.044, 0.058, 0.047, 0.125, black, 0.18)
    if (id === 1) pipe(0.004, 0.121, -0.026, 0.054, 0.086, black)
    for (let i = 0; i < (id === 2 ? 2 : 1); i++) {
      let z = -0.055 + i * 0.05
      pipe(0.166, 0.108, z, 0.024, 0.217, id === 5 ? gold : steel, true)
      pipe(0.274, 0.108, z, 0.019, 0.004, black, true)
    }
    if (id === 2) bar(0.127, 0.082, 0.003, 0.144, 0.038, 0.036, wood)
    if (id === 5)
      for (let i = 0; i < 6; i++) pipe(0.05 + 0.03 * i, 0.104, -0.039, 0.053 - i * 0.003, 0.019, red, true)
    for (let i = 0; i < 4; i++)
      bar(-0.236, 0.077, -0.067 + 0.043 * i, 0.079, 0.032, 0.033, i % 2 ? gold : wood)
  } else {
    bar(-0.064, 0.092, 0, 0.135, 0.06, 0.195, ivory)
    bar(-0.064, 0.124, 0, 0.098, 0.006, 0.031, red)
    bar(-0.064, 0.124, 0, 0.031, 0.006, 0.098, red)
    for (let i = 0; i < 6; i++) pipe(0.079, 0.08, 0.031 * i - 0.076, 0.012, 0.108, gold, true)
  }
  const geo = new T.BufferGeometry()
  for (const [k, v] of [
    ['position', xyz],
    ['normal', normals],
    ['color', rgb],
  ])
    geo.setAttribute(k, new T.Float32BufferAttribute(v, 3))
  return geo
}
export function finds({ p, world, gun, random, sound, vibrate, options }) {
  const meshes = new Map(),
    shapes = new Map(),
    reserved = new Set()
  const material = new T.MeshPhongMaterial({ vertexColors: true, shininess: 32, emissive: 0x160d07 })
  const foil = new T.PlaneGeometry(0.12, 0.12)
  const glint = new T.MeshBasicMaterial({
    color: 0xffdfa5,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  })
  const shadow = new T.MeshBasicMaterial({
    color: 0x1b0e07,
    transparent: true,
    opacity: 0.63,
    depthWrite: false,
  })
  const key = (o) => (o.kind === 'gun' ? 'gun' + o.id : o.id)
  p.fresh ??= []
  for (const m of Object.values(world.save().memo)) for (const o of m.drops || []) reserved.add(key(o))
  function roll(kind) {
    if (kind === 'aid') return { kind, id: 'aid' }
    const pool =
      kind === 'gun'
        ? weapons.map((w, id) => ({ id })).filter((o) => !p.arms.owned.includes(o.id))
        : kind === 'body'
          ? grafts.filter((o) => !p.bag.includes(o.id))
          : mods.filter((o) => !p.parts.includes(o.id))
    const free = pool.filter((o) => !reserved.has(key({ kind, id: o.id })))
    const list = free.length ? free : pool
    const item = list[Math.floor(random() * list.length)]
    return item ? { kind, id: item.id } : null
  }
  function locate(r, o) {
    // Re-check the floor after a remembered object moves into a different apartment.
    let best = Infinity,
      point
    for (let i = 0; i < 7; i++) {
      let n = i ? 16 : 1
      for (let j = 0; j < n; j++) {
        const a = (2 * Math.PI * j) / n,
          x = o.x + i * 0.3 * Math.cos(a),
          z = o.z + i * 0.3 * Math.sin(a)
        if (
          Math.abs(x - r.x) > r.w / 2 - 0.32 ||
          Math.abs(z - r.z) > r.d / 2 - 0.32 ||
          r.boxes.some((b) => b.y < 0.22 && push(b, x, z, 0.29))
        )
          continue
        const cost =
          i +
          r.door.some((d) => Math.hypot(x - d.x, z - d.z) < 1.25) * 3 +
          r.m.drops.some((d) => d !== o && Math.hypot(x - d.x, z - d.z) < 0.48) * 8
        if (cost < best) {
          point = { x, z }
          best = cost
        }
        if (best <= i) break
      }
      if (best <= i) break
    }
    Object.assign(o, point || { x: r.x, z: r.z }, { epoch: r.epoch })
  }
  function drop(r, source, kind, legacy) {
    if (!r) return
    const drops = (r.m.drops ??= [])
    const item = legacy || roll(kind) || roll('body') || roll('part') || roll('aid')
    if (drops.length >= 6) {
      drops[0].rounds = (drops[0].rounds || 0) + 9
      return
    }
    const o = { kind: item.kind, id: item.id, x: source.x, z: source.z, angle: random() * 2.9, born: p.time }
    locate(r, o)
    reserved.add(key(o))
    drops.push(o)
    return o
  }
  function name(o) {
    if (o.kind === 'gun') return weapons[o.id].name
    if (o.kind === 'aid') return 'Перевязочный пакет'
    return (o.kind === 'body' ? grafts : mods).find((d) => d.id === o.id).name
  }
  function collect(r, o) {
    const i = r.m.drops.indexOf(o)
    if (i < 0) return
    const id = o.id
    let fresh = true
    if (o.kind === 'body') {
      const item = grafts.find((g) => g.id === id)
      fresh = !p.bag.includes(id)
      if (fresh) p.bag.push(id)
      if (fresh && !p.body[item.slot]) p.body[item.slot] = id
    } else if (o.kind === 'part') {
      fresh = !p.parts.includes(id)
      if (fresh) p.parts.push(id)
      const slot = mods.find((m) => m.id === id).slot
      if (fresh && !mods.some((m) => m.slot === slot && p.arms.mods.includes(m.id))) gun.install(id)
    } else if (o.kind === 'gun') {
      fresh = !p.arms.owned.includes(id)
      if (fresh) p.arms.owned.push(id)
      if (fresh && p.arms.index === 0 && p.kills < 4) gun.equip(id)
    } else {
      p.hp = Math.min(100, p.hp + 34)
      p.arms.reserve += 14
    }
    if (!fresh) p.arms.reserve += 12
    if (fresh && o.kind !== 'aid' && !p.fresh.includes(key(o))) p.fresh.unshift(key(o))
    p.arms.reserve += o.rounds || 0
    r.m.drops.splice(i, 1)
    meshes.get(o)?.removeFromParent()
    meshes.delete(o)
    p.loot++
    p.picked = p.time
    p.lastFind = key(o)
    sound(o.kind === 'body' ? 'implant' : 'pickup')
    vibrate(19)
  }
  function geometry(o) {
    const k =
      o.kind === 'gun'
        ? key(o)
        : o.kind === 'body' && ['wide', 'thermal', 'truth', 'finderEye'].includes(o.id)
          ? 'eye'
          : o.kind
    if (!shapes.has(k)) shapes.set(k, makeModel(o.kind, k === 'eye' ? k : o.id))
    return shapes.get(k)
  }
  function model(o) {
    const kit = new T.Mesh(geometry(o), material)
    const spot = new T.Mesh(foil, shadow)
    spot.rotation.x = -Math.PI / 2
    spot.scale.set(o.kind === 'gun' ? 5.6 : 3.35, 2.55, 1)
    spot.position.y = 0.002
    const nick = new T.Mesh(foil, glint)
    nick.position.set(-0.09, 0.156, 0.02)
    kit.add(spot, nick)
    meshes.set(o, kit)
    return kit
  }
  function tick() {
    for (const [o, m] of meshes)
      if (!m.parent?.parent) {
        m.removeFromParent()
        meshes.delete(o)
      }
    for (const r of world.rooms.values()) {
      if (!r.b.group.visible) continue
      const drops = r.m.drops || []
      for (let i = drops.length - 1; i >= 0; i--) {
        const o = drops[i]
        if (o.epoch !== r.epoch) locate(r, o)
        const age = p.time - o.born
        if (age > 0.52 && Math.hypot(p.x - o.x, p.z - o.z) < 0.94 && world.clear(p.x, p.z, o.x, o.z, 0.23)) {
          collect(r, o)
          continue
        }
        let kit = meshes.get(o)
        if (!kit) {
          kit = model(o)
          r.b.group.add(kit)
          kit.rotation.y = o.angle
        }
        const lift = options.calm ? 0 : Math.max(0, 1 - age * 3.8)
        kit.position.set(o.x - r.x, 0.016 + 0.27 * lift * (2 - lift), o.z - r.z)
        kit.rotation.x = lift * 0.25
        const blink = options.calm ? 0.03 : Math.max(0, Math.cos(age * 2.2 + o.angle)) ** 18
        kit.children[1].scale.set(0.3 + blink * 1.1, 0.085 + blink * 0.06, 1)
      }
    }
  }
  function target() {
    let best = Infinity,
      near
    for (const r of world.rooms.values())
      for (const o of r.m.drops || []) {
        let dx = o.x - p.x,
          dz = o.z - p.z,
          dist = Math.hypot(dx, dz)
        const front = -(dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw)) / Math.max(0.001, dist)
        if (dist > 2.15 || front < 0.61 || !world.clear(p.x, p.z, o.x, o.z, 0.28)) continue
        let cost = dist + (1 - front) * 2
        if (cost < best) {
          best = cost
          near = { kind: 'loot', o, r, name: name(o), x: o.x, y: 0.1, z: o.z }
        }
      }
    return near
  }
  if (p.offers?.length) {
    const first = p.offers[0]
    drop(world.current, p, first.kind, { kind: first.kind, id: first.id ?? 'aid' })
  } else if (p.rewards) drop(world.current, p, 'body')
  delete p.offers
  delete p.rewards
  delete p.nextOffer
  function dispose() {
    for (const geo of shapes.values()) geo.dispose()
    for (const m of meshes.values()) m.removeFromParent()
    for (const mat of [material, shadow, foil, glint]) mat.dispose()
    meshes.clear()
  }
  return { drop, collect, geometry, target, tick, dispose }
}
