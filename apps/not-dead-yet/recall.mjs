import * as T from './three.mjs'
import { floorPlan, key, dirs, solid, cast, push, shell } from './floor.mjs'
import { buildRoom } from './interior.mjs'
import { doorway } from './threshold.mjs'
import { surface } from './footing.mjs'

const furnishing = {
  bed: 'fabric',
  couch: 'fabric',
  coat: 'fabric',
  tub: 'ceramic',
  sink: 'ceramic',
  toilet: 'ceramic',
  lamp: 'ricochet',
  stove: 'ricochet',
  fridge: 'ricochet',
  window: 'ricochet', // radiator under the sill
}
const floorImpact = { step: 'wood', vinyl: 'masonry', tile: 'ceramic', carpet: 'fabric' }

export function apartment(ctx, data = {}) {
  const { scene, camera, p, has, sound } = ctx,
    plan = floorPlan(p.seed)
  const rooms = new Map(),
    doors = new Map(),
    links = data.links || {},
    memo = data.memo || {},
    open = new Set(data.open),
    // A saved swinging door must not snap through a player on resume.
    swing = new Map(data.swing || [])
  let current,
    blocks = [],
    queue = [],
    check = 0,
    forced = false,
    field
  const lights = Array.from({ length: 3 }, () => {
    let l = new T.PointLight(0xffcc82, 0, 6, 2)
    scene.add(l)
    return l
  })
  const inside = (r, x, z) => Math.abs(r.x - x) <= r.w / 2 + 0.001 && Math.abs(r.z - z) <= r.d / 2 + 0.001
  function at(x, z) {
    for (let r of rooms.values()) if (inside(r, x, z)) return r
  }
  function refresh() {
    blocks = [
      ...Array.from(rooms.values()).flatMap((r) => r.boxes),
      ...Array.from(doors.values(), (d) => d.box),
    ]
  }
  function request(i, j, now = false) {
    const id = key(i, j)
    if (rooms.has(id)) return rooms.get(id)
    let m = (memo[id] ??= { epoch: 0, layout: 1, states: {}, used: [], drops: [], seen: p.time })
    let r = plan.room(i, j, m.epoch, links)
    // Existing 3.0/3.1 cells keep their floor space and fixture indices
    // until forgotten. New layouts may contain a full-height partition.
    const b = buildRoom({ ...r, layout: m.layout ?? 0 })
    Object.assign(r, { m, b, boxes: shell(r), door: [], items: [] })
    scene.add(b.group)
    b.group.position.set(r.x, 0, r.z)
    for (const box of b.boxes) {
      const bounds = solid(r.x + box.x, r.z + box.z, box.w, box.d, box.h, box.y || 0)
      bounds.material = furnishing[box.id] || 'wood'
      r.boxes.push(bounds)
    }
    for (let [n, o] of b.items.entries()) {
      let on = m.states[n] ?? (o.kind === 'switch' || o.kind === 'lamp')
      if (m.states[n] != null) o.set(on, true)
      r.items.push({ ...o, x: o.x + r.x, z: o.z + r.z, n, on, r })
    }
    for (let e of r.exits) {
      let d = doors.get(e.id)
      if (!d) {
        d = doorway(r, e, open.has(e.id))
        const motion = swing.get(e.id)
        if (motion) {
          d.set(motion[0])
          d.speed = motion[1]
          swing.delete(e.id)
        }
        doors.set(e.id, d)
        scene.add(d.group)
      }
      d.refs.add(r)
      r.door.push(d)
    }
    rooms.set(id, r)
    refresh()
    if (now) for (let e of r.exits) if (open.has(e.id) || doors.get(e.id).t > 0) request(e.ni, e.nj, true)
    return r
  }
  function remove(r) {
    for (let d of r.door) {
      d.refs.delete(r)
      if (!d.refs.size) {
        doors.delete(d.id)
        scene.remove(d.group)
      }
    }
    scene.remove(r.b.group)
    r.b.dispose?.()
    rooms.delete(r.id)
  }
  function move(o, dx, dz, r = 0.2) {
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.1))
    for (let i = 0; i < steps; i++) {
      let x = o.x + dx / steps,
        z = o.z + dz / steps
      for (let j = 0; j < 3; j++)
        for (let b of blocks) {
          if (b.y > 1.7 || b.h < 0.12) continue
          let n = push(b, x, z, r)
          if (n) {
            x += n[0]
            z += n[1]
          }
        }
      if (at(x, z)) {
        o.x = x
        o.z = z
      }
    }
  }
  function trace(x, y, z, dx, dy, dz, max, contact) {
    // Only the shot needs material data. Visibility and navigation stay scalar.
    let t = dy > 0 ? (2.68 - y) / dy : dy < 0 ? -y / dy : Infinity
    let nearest
    for (const b of blocks) {
      const d = cast(b, x, y, z, dx, dy, dz, Math.min(max, t))
      if (d < t) {
        t = d
        nearest = b
      }
    }
    if (contact && t <= max && Number.isFinite(t)) {
      const px = x + t * dx,
        pz = z + t * dz
      const room = at(px, pz) || current
      if (!nearest && dy < 0) contact.material = floorImpact[surface(room, px, pz)]
      else contact.material = nearest?.material || (y + t * dy < room.b.tileHeight ? 'ceramic' : 'masonry')
    }
    return t > max ? Infinity : t
  }
  function clear(x, z, tx, tz, h = 1.2) {
    return trace(x, h, z, tx - x, 0, tz - z, 0.998) === Infinity
  }
  const v = new T.Vector3()
  function seen(x, y, z) {
    v.set(x, y, z).project(camera)
    const c = camera.position
    return (
      v.z > 0 &&
      v.z < 1 &&
      Math.abs(v.x) < 1.035 &&
      Math.abs(v.y) < 1.04 &&
      trace(c.x, c.y, c.z, x - c.x, y - c.y, z - c.z, 0.985) === Infinity
    )
  }
  function path(x, z, tx, tz) {
    let a = at(x, z),
      b = at(tx, tz)
    if (!a || !b) return { x, z }
    // Quantized flood field shared between pursuers, with door leaves as real obstacles.
    if (!field || field.age < p.time - 0.32 || field.room !== b) {
      let map = new Set([0]),
        nodes = [{ x: tx, z: tz, i: 0, j: 0 }]
      for (let k = 0; k < nodes.length && k < 4200; k++) {
        let cur = nodes[k]
        for (let [di, dj] of dirs) {
          let i = cur.i + di,
            j = cur.j + dj,
            n = i * 1024 + j
          if (map.has(n)) continue
          map.add(n)
          let X = tx + i * 0.33,
            Z = tz + j * 0.33
          if (blocks.some((o) => o.y < 1.68 && o.h > 0.12 && push(o, X, Z, 0.207)) || !at(X, Z)) continue
          nodes.push({ x: X, z: Z, i, j, prev: cur })
        }
      }
      field = { age: p.time, room: b, nodes }
    }
    let best = null,
      dist = 1.2
    for (let n of field.nodes) {
      let d = (x - n.x) ** 2 + (z - n.z) ** 2
      if (d < dist) {
        dist = d
        best = n
      }
    }
    return best?.prev?.prev || best?.prev || best || { x, z }
  }
  function contact(o, actor = p) {
    if (o.kind === 'door') return o.contact(actor)
    if (!o.contact) return { x: o.x, y: o.y, z: o.z }
    const point = o.contact()
    point.x += o.r.x
    point.z += o.r.z
    return point
  }
  function interact(o) {
    if (o.kind === 'door') {
      if (!o.open) {
        const e = [...o.refs][0].exits.find((e) => e.id === o.id)
        request(e.ni, e.nj)
        open.add(o.id)
      } else open.delete(o.id)
      o.open = !o.open
      o.pull(p.shove > 0)
      o.pullSound = p.shove > 0 ? 'impact' : 'door'
      o.settleSound = true
    } else {
      o.on = !o.on
      o.r.m.states[o.n] = o.on
      o.set(o.on)
      if (o.kind === 'glass') sound('glass', o)
      else {
        const closed = { tv: 'off', radio: 'off', tap: 'stopTap', cabinet: 'slam', drawer: 'shut' }
        o.contactAt = p.time + (o.kind === 'phone' ? 0.116 : 0.102)
        o.noise = (!o.on && closed[o.kind]) || o.kind
      }
    }
  }
  function watched(r) {
    if (current === r || (Math.abs(p.x - r.x) < r.w / 2 + 0.48 && Math.abs(p.z - r.z) < r.d / 2 + 0.48))
      return true
    // A furnishing may not appear through a visible gap.
    for (let d of r.door)
      if (d.t > 0) {
        for (let y of [0.15, 0.8, 1.5, 2.06])
          for (let off of [-0.53, -0.26, 0, 0.26, 0.53]) {
            if (seen(d.x + (d.group.rotation.y ? 0 : off), y, d.z + (d.group.rotation.y ? off : 0)))
              return true
          }
      }
    return false
  }
  function remember() {
    let active = ctx.enemies(),
      protectedRooms = new Set([current])
    for (let e of active) {
      let r = at(e.x, e.z)
      if (r) protectedRooms.add(r)
    }
    if (active.length && ctx.inCombat())
      for (let r of rooms.values()) if (r.door.some((d) => d.open)) protectedRooms.add(r)
    let recent = Array.from(rooms.values()).sort((a, b) => b.m.seen - a.m.seen)
    for (let [index, r] of recent.entries()) {
      if (watched(r)) {
        r.m.seen = p.time
        continue
      }
      if (
        protectedRooms.has(r) ||
        !r.m.visited ||
        (!forced && p.time - r.m.seen < (has('memory') ? 14 : 5) + (index < (has('anchor') ? 5 : 0) ? 20 : 0))
      )
        continue
      for (let s = 0; s < 4; s++) {
        let e = plan.edge(r.i, r.j, s)
        if (e.optional && !rooms.has(key(e.ni, e.nj)) && !open.has(e.id)) {
          links[e.id] = !(links[e.id] ?? e.exists)
          break
        }
      }
      memo[r.id] = {
        epoch: r.m.epoch + 1,
        layout: 1,
        states: {},
        used: [],
        drops: r.m.drops || [],
        seen: p.time,
      }
      remove(r)
      request(r.i, r.j)
      p.shifts++
      field = null
      if (has('echo')) sound('creak', r, 0.6)
      break
    }
    forced = false
  }
  function tick(dt) {
    const next = at(p.x, p.z)
    if (next && next !== current) {
      current = next
      current.m.seen = p.time
      ctx.enter(current, !current.m.visited)
      current.m.visited = true
      for (let e of current.exits) if (!rooms.has(key(e.ni, e.nj))) queue.push(e)
    }
    for (const room of rooms.values())
      for (const item of room.items) {
        if (item.noise && p.time >= item.contactAt) {
          sound(item.noise, contact(item))
          item.noise = null
        }
      }
    let changed = false
    for (let d of doors.values()) {
      const motion = d.tickHandle(dt)
      if (!motion || (d.t === Number(d.open) && !d.speed)) continue
      const actors = [p, ...ctx.enemies()]
      // Cap each sweep. Even a long frame must not let the far edge skip an actor.
      for (let left = motion; left > 0; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120),
          old = d.t,
          target = Number(d.open)
        d.speed += (171 * (target - old) - 18 * d.speed) * h
        let trial = old + d.speed * h
        if (trial >= 1 || trial <= 0) {
          trial = Math.max(0, Math.min(1, trial))
          d.speed *= -0.22
        }
        if (Math.abs(target - trial) < 0.001 && Math.abs(d.speed) < 0.052) {
          trial = target
          d.speed = 0
        }
        d.set(trial)
        changed = true
        if (actors.some((e) => push(d.box, e.x, e.z, e.r || 0.205))) {
          d.set(old)
          d.speed = 0
          if (!d.open) {
            d.open = true
            open.add(d.id)
          }
          break
        }
        if (d.pullSound && trial !== old) {
          sound(d.pullSound, contact(d))
          d.pullSound = null
        }
        if (d.settleSound && trial === target) {
          sound(target ? 'latch' : 'slam', contact(d), target ? 0.42 : 0.88)
          d.settleSound = false
        }
        if (trial === target && !d.speed) break
      }
    }
    if (changed) {
      refresh()
      field = null
    }
    if (p.time > check || forced) {
      check = p.time + 0.21
      if (queue.length) {
        let e = queue.shift()
        if (doors.has(e.id)) request(e.ni, e.nj)
      }
      remember()
      if (rooms.size > 9)
        for (let r of rooms.values()) {
          if (
            Math.abs(current.i - r.i) + Math.abs(current.j - r.j) < 3 ||
            watched(r) ||
            ctx.enemies().some((e) => inside(r, e.x, e.z))
          )
            continue
          let safe = r.door.every(
            (d) => !d.t || (Math.hypot(p.x - d.x, p.z - d.z) > 10 && !seen(d.x, d.y, d.z)),
          )
          if (!safe) continue
          for (let d of r.door) {
            d.open = false
            d.speed = 0
            d.set(0)
            open.delete(d.id)
          }
          remove(r)
          refresh()
          break
        }
    }
    let visible = new Set([current])
    for (let r of visible) for (let d of r.door) if (d.t > 0.001) for (let n of d.refs) visible.add(n)
    for (let r of rooms.values()) {
      r.b.group.visible = visible.has(r)
      if (r.b.group.visible)
        r.b.tick?.(dt, (r.flicker || 0) > p.time && Math.sin(p.time * 28) > 0.2 ? 0.06 : 1)
    }
    for (let d of doors.values()) d.group.visible = [...d.refs].some((r) => visible.has(r))
    let lit = [...visible].sort((a, b) => Math.hypot(p.x - a.x, p.z - a.z) - Math.hypot(p.x - b.x, p.z - b.z))
    lights.forEach((l, i) => {
      let r = lit[i],
        a = r?.b.light
      l.intensity = 0
      if (!a || r.items.some((o) => o.kind === 'switch' && !o.on)) return
      l.position.set(r.x + a.x, a.y, r.z + a.z)
      l.color.set(a.color)
      l.intensity = a.intensity * ((r.flicker || 0) > p.time && Math.sin(p.time * 28) > 0.2 ? 0.06 : 1)
    })
  }
  function save() {
    const moving = new Map(swing)
    for (const d of doors.values()) {
      if (d.t !== Number(d.open) || d.speed) moving.set(d.id, [d.t, d.speed])
    }
    return { memo, links, open: [...open], swing: [...moving], i: current.i, j: current.j }
  }
  function dispose() {
    for (let r of rooms.values()) remove(r)
    scene.remove(...lights)
  }
  current = request(data.i || 0, data.j || 0, true)
  current.m.visited = true
  for (let e of current.exits) queue.push(e)
  return {
    get current() {
      return current
    },
    doors,
    rooms,
    at,
    move,
    path,
    trace,
    clear,
    seen,
    tick,
    interact,
    contact,
    dispose,
    save,
    forget() {
      forced = true
    },
    request,
  }
}
