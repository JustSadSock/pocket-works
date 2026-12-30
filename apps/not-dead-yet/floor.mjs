// Every seam has a single canonical owner, including across the negative axes.
export function hash(...ns) {
  let v = 0x12345
  for (let n of ns) {
    v = Math.imul(v ^ n, 0x45d9f3b)
    v = Math.imul(v ^ (v >>> 16), 0x45d9f3b)
    v ^= v >>> 16
  }
  return v >>> 0
}
export const dirs = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
]
export const key = (i, j) => i + ',' + j
export const names = {
  living: 'Гостиная',
  kitchen: 'Кухня',
  bed: 'Спальня',
  hall: 'Коридор',
  wc: 'Туалет',
  bath: 'Ванная',
  store: 'Кладовая',
  balcony: 'Лоджия',
  junk: 'Мастерская',
  entry: 'Прихожая',
}
export function floorPlan(seed) {
  const axes = [
    [6, 4.6, 5.2, 2.5, 4.3, 5.8, 4.7],
    [5.2, 4.2, 2.5, 4.7, 5.4, 4.6, 4.3],
  ]
  function axis(t, n) {
    // Periodic structural spans. Furnishing and connections are nonperiodic.
    let a = axes[t],
      i = ((n % 7) + 7) % 7,
      w = a[i]
    return [
      Math.floor(n / 7) * a.reduce((v, b) => v + b, 0) +
        a.slice(0, i).reduce((v, b) => v + b, 0) +
        (w - a[0]) / 2,
      w,
    ]
  }
  function edge(i, j, s) {
    const [dx, dz] = dirs[s],
      a = Math.min(i, i + dx),
      b = Math.min(j, j + dz),
      u = s % 2,
      id = key(a, b) + '/' + u,
      code = hash(seed, a, b, u)
    // Every cell can continue north or east independently of optional links.
    const oi = a,
      oj = u ? b : b + 1,
      fixed =
        (oi === 0 && oj === 0) ||
        (oi === -1 && oj === 0 && u === 0) ||
        (oi === 0 && oj === 1 && u === 1) ||
        (hash(seed, oi, oj, 17) & 1) === u,
      blocked = (u && a === -1 && b === 0) || (!u && a === 0 && b === 0)
    const span = axis(u, u ? b : a)[1]
    return {
      id,
      side: s,
      offset: oi === 0 && oj === 0 ? (u ? 0.6 : 0) : span < 3.5 ? 0 : ((code % 5) - 2) * 0.3,
      exists: !blocked && (fixed || code % 100 < 42),
      optional: !fixed && !blocked,
      ni: i + dx,
      nj: j + dz,
    }
  }
  function room(i, j, epoch = 0, links = {}) {
    const [x, w] = axis(0, i),
      [z, d] = axis(1, j),
      q = hash(seed, i, j, epoch)
    let types =
      Math.min(w, d) < 3
        ? ['hall', 'store', 'balcony', 'wc', 'hall']
        : ['living', 'kitchen', 'bed', 'bath', 'entry', 'junk', 'kitchen', 'bed', 'living']
    let home = i === 0 && j === 0 && !epoch
    const exits = dirs.map((_, s) => edge(i, j, s)).filter((e) => links[e.id] ?? e.exists)
    return {
      id: key(i, j),
      i,
      j,
      x,
      z,
      w,
      d,
      epoch,
      exits,
      seed: home ? 1717 : q,
      type: home ? 'living' : i === 0 && j === -1 && !epoch ? 'kitchen' : types[q % types.length],
    }
  }
  return { room, edge }
}
// Axis-aligned or rotated vertical solid. Same bounds for LOS, bullets and movement.
export function solid(x, z, w, d, h = 2.68, y = 0, a = 0) {
  return { x, z, u: w / 2, v: d / 2, y, h, c: Math.cos(a), s: Math.sin(a) }
}
export function push(b, x, z, r) {
  let dx = x - b.x,
    dz = z - b.z,
    tx = dx * b.c + dz * b.s,
    tz = dz * b.c - dx * b.s
  if (Math.abs(tx) >= b.u + r || Math.abs(tz) >= b.v + r) return null
  let a = tx - Math.max(-b.u, Math.min(b.u, tx)),
    c = tz - Math.max(-b.v, Math.min(b.v, tz)),
    len = Math.hypot(a, c)
  if (len >= r) return null
  if (len > 1e-6) {
    a *= r / len - 1
    c *= r / len - 1
  } else if (b.u - Math.abs(tx) < b.v - Math.abs(tz)) a = (tx < 0 ? -1 : 1) * (b.u + r) - tx
  else c = (tz < 0 ? -1 : 1) * (b.v + r) - tz
  return [a * b.c - c * b.s, c * b.c + a * b.s]
}
export function cast(b, x, y, z, dx, dy, dz, range) {
  const tx = x - b.x,
    tz = z - b.z
  let lo = 0,
    hi = range
  for (let i = 0; i < 3; i++) {
    const o = i === 0 ? tx * b.c + tz * b.s : i === 1 ? tz * b.c - tx * b.s : y - b.y - b.h / 2,
      v = i === 0 ? dx * b.c + dz * b.s : i === 1 ? dz * b.c - dx * b.s : dy,
      r = i === 0 ? b.u : i === 1 ? b.v : b.h / 2
    if (Math.abs(v) < 1e-8) {
      if (Math.abs(o) > r) return Infinity
      continue
    }
    const a = (-r - o) / v,
      c = (r - o) / v
    lo = Math.max(lo, Math.min(a, c))
    hi = Math.min(hi, Math.max(a, c))
    if (hi < lo) return Infinity
  }
  return lo
}
export function shell(r) {
  const a = []
  for (let s = 0; s < 4; s++) {
    let e = r.exits.find((e) => e.side === s),
      u = s % 2,
      span = (u ? r.d : r.w) / 2
    function wall(lo, hi, y = 0) {
      let m = (lo + hi) / 2,
        t = hi - lo
      a.push(
        solid(
          r.x + (u ? (dirs[s][0] * r.w) / 2 : m),
          r.z + (u ? m : (dirs[s][1] * r.d) / 2),
          u ? 0.1 : t,
          u ? t : 0.1,
          2.68 - y,
          y,
        ),
      )
    }
    if (e) {
      wall(-span, e.offset - 0.56)
      wall(e.offset + 0.56, span)
      wall(e.offset - 0.56, e.offset + 0.56, 2.13)
    } else wall(-span, span)
  }
  return a
}
