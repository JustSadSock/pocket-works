// Right-handed coordinates. Each numbered patch retains its own tangent frame.
export const dice = ['D4', 'D6', 'D8', 'D10', 'D%', 'D12', 'D20']
export const count = (i) => [4, 6, 8, 10, 10, 12, 20][i]
export const add = (a, b) => a.map((x, i) => x + b[i])
export const sub = (a, b) => a.map((x, i) => x - b[i])
export const mul = (a, k) => a.map((x) => x * k)
export const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0)
export const cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x]
export const unit = (a) => mul(a, 1 / (Math.hypot(...a) || 1))
export const avg = (points) => mul(points.reduce(add), 1 / points.length)
export const apply = (m, p) => m.map((r) => dot(r, p))
export const compose = (m, n) =>
  m.map((r) =>
    n[0].map((_, i) =>
      dot(
        r,
        n.map((x) => x[i]),
      ),
    ),
  )
export function turn(x, y, z = 0) {
  const a = Math.cos(x),
    b = Math.sin(x),
    c = Math.cos(y),
    d = Math.sin(y),
    e = Math.cos(z),
    f = Math.sin(z)
  return [
    [c * e, d * b * e - f * a, d * a * e + f * b],
    [f * c, f * d * b + e * a, f * d * a - e * b],
    [-d, c * b, c * a],
  ]
}
export const identity = () => turn(0, 0)
const tau = 2 * Math.PI
const ring = (n, y, r = 1, angle = 0) =>
  Array.from({ length: n }, (_, i) => [
    r * Math.sin(angle + (i * tau) / n),
    y,
    r * Math.cos(angle + (i * tau) / n),
  ])
const cache = new Map()
// Recover supporting planes, merging coplanar hull triangles before beveling.
function hull(v) {
  const planes = new Map()
  for (let i = 0; i < v.length; i++)
    for (let j = i + 1; j < v.length; j++)
      for (let k = j + 1; k < v.length; k++) {
        let n = unit(cross(sub(v[i], v[j]), sub(v[i], v[k])))
        if (dot(n, v[i]) < 0) n = mul(n, -1)
        const dist = dot(n, v[i])
        if (dist < 1e-6 || v.some((p) => dot(p, n) > dist + 1e-6)) continue
        const ids = v.map((p, l) => (Math.abs(dot(p, n) - dist) < 1e-6 ? l : -1)).filter((l) => l !== -1)
        planes.set(ids.join(','), ids)
      }
  return [...planes.values()]
}
function system(n, style) {
  const key = n + '-' + style
  if (cache.has(key)) return cache.get(key)
  const h = (1 - Math.cos(Math.PI / 5)) / (1 + Math.cos(Math.PI / 5))
  let v, faces
  if (style === 2) {
    const sides = n >= 12 ? n / 2 : n
    const belt = n >= 12 ? 0.78 : 1.04
    v = [
      ...ring(sides, belt, n >= 12 ? 0.75 : 1, Math.PI / sides),
      ...ring(sides, -belt, n >= 12 ? 0.75 : 1, Math.PI / sides),
    ]
    if (n >= 12) v.push(...ring(sides, 0, 1, Math.PI / sides))
    v.push([0, belt + 0.49, 0], [0, -belt - 0.49, 0])
    faces = hull(v).filter((f) => f.length === 4)
  } else if (style === 1 && n > 4) {
    v = [...ring(n / 2, 0, 1, tau / n), [0, 1.72, 0], [0, -1.72, 0]]
  } else if (n === 10) {
    v = [...ring(5, h), ...ring(5, -h, 1, Math.PI / 5), [0, 1, 0], [0, -1, 0]]
  } else if (n === 4) {
    v = [[0, Math.SQRT2, 0], ...ring(3, -Math.SQRT2 / 3, 4 / 3)]
  } else {
    const t = (Math.sqrt(5) + 1) / 2
    v = []
    for (let i of [-1, 1])
      for (let j of [-1, 1]) {
        if (n === 6 || n === 12) v.push([i, j, 1], [i, j, -1])
        if (n === 20 || n === 12) {
          const a = n === 20 ? i : i / t,
            b = j * t
          v.push([0, a, b], [b, 0, a], [a, b, 0])
        }
      }
    if (n === 8) v = [...ring(4, 0, 1, Math.PI / 4), [0, 1, 0], [0, -1, 0]]
  }
  const all = hull(v)
  if (!faces) faces = all
  const rest = all.filter((f) => !faces.some((p) => p.join() == f.join()))
  // Align a face to the camera, with a tip at twelve o'clock.
  if (style !== 2 && (style !== 1 || n === 4)) {
    const f = faces[0],
      c = avg(f.map((i) => v[i]))
    const z = normal(f.map((i) => v[i]))
    const tip = n === 10 ? f.find((i) => i >= 10) : f[0]
    const y = unit(sub(v[tip], c)),
      x = cross(y, z)
    const basis = n === 6 ? [x, unit(add(x, y)), z] : [x, y, z]
    if (n === 6) basis[0] = cross(basis[1], z)
    v = v.map((p) => apply(basis, p))
    if (style === 1) v = v.map(([x, y, z]) => [x, y * 1.75, z])
  }
  // Opposite numbered faces on centrally symmetric solids sum to n+1.
  const centers = faces.map((f) => unit(avg(f.map((i) => v[i]))))
  let order = faces.map((_, i) => i).sort((a, b) => centers[b][2] - centers[a][2])
  let numbered = []
  while (order.length) {
    const a = order.shift()
    numbered.push({ ids: faces[a] })
    const b = order.find((i) => dot(centers[a], centers[i]) < -0.99999)
    if (b !== undefined) {
      order = order.filter((i) => i !== b)
      numbered.push({ ids: faces[b] })
    }
  }
  // Assign complementary numbers explicitly, even after spreading the high faces.
  const free = new Set(Array.from({ length: n }, (_, i) => n - i))
  for (let j = 0; j < numbered.length; j++) {
    const p = numbered[j],
      q = numbered[j - 1]
    const paired = q && dot(unit(avg(p.ids.map((i) => v[i]))), unit(avg(q.ids.map((i) => v[i])))) < -0.99999
    const values = [...free]
    p.value =
      paired && free.has(n + 1 - q.value)
        ? n + 1 - q.value
        : values[Math.floor(((j * 0.618034) % 1) * values.length)]
    free.delete(p.value)
  }
  const mesh = { v, faces: [...numbered, ...rest.map((ids) => ({ ids }))] }
  cache.set(key, mesh)
  return mesh
}
function sortLoop(pts, n, c) {
  const u = unit(sub(pts[0], c)),
    v = cross(n, u)
  const angle = (p) => Math.atan2(dot(sub(p, c), v), dot(sub(p, c), u))
  return [...pts].sort((a, b) => angle(a) - angle(b))
}
function normal(pts) {
  const n = unit(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])))
  return dot(n, pts[0]) < 0 ? mul(n, -1) : n
}
export function build(index, design) {
  const { style, height, trim } = design,
    n = count(index)
  const source = system(n, style)
  const scaled = source.v.map(([x, y, z]) => [x, (y * height) / 100, z])
  const cuts = scaled.map(() => new Map())
  const faces = []
  const fraction = style === 3 ? 0.24 + 0.0018 * trim : 0.0035 * trim
  for (const { ids, value } of source.faces) {
    const base = ids.map((i) => scaled[i]),
      dir = normal(base),
      center = avg(base)
    const loop = sortLoop(base, dir, center)
    let vertices = []
    for (let j = 0; j < loop.length; j++) {
      const a = loop[j]
      if (!fraction) {
        vertices.push(a)
        continue
      }
      for (const k of [-1, 1]) {
        const b = loop[(j + k + loop.length) % loop.length]
        const point = add(mul(a, 1 - fraction), mul(b, fraction))
        cuts[scaled.indexOf(a)].set(scaled.indexOf(b), point)
        vertices.push(point)
      }
    }
    const label =
      value === undefined
        ? ''
        : index === 4
          ? String(value % 10) + '0'
          : String(index === 3 ? value % 10 : value)
    faces.push({ vertices, label, dir, center, base: loop, cap: !value })
  }
  for (const cut of cuts) {
    if (cut.size < 3) continue
    const points = [...cut.values()],
      center = avg(points)
    // At irregular vertices a plane through all cut points may not exist.
    // Fan the cap so the joint stays closed with steep custom proportions.
    const out = unit(center),
      loop = sortLoop(points, out, center)
    const dir = normal(loop)
    if (loop.some((p) => Math.abs(dot(dir, sub(p, center))) > 1e-5)) {
      loop.forEach((p, i) => {
        const base = [p, loop[(i + 1) % loop.length], center]
        faces.push({ vertices: base, dir: normal(base), center: avg(base), base, cap: true, label: '' })
      })
    } else faces.push({ vertices: loop, dir, center, base: loop, cap: true, label: '' })
  }
  const radius = Math.max(...faces.flatMap((f) => f.vertices.map((v) => Math.hypot(...v))))
  for (const f of faces) {
    f.vertices = f.vertices.map((p) => mul(p, 1 / radius))
    f.center = mul(f.center, 1 / radius)
    let up = sub([0, 1, 0], mul(f.dir, f.dir[1]))
    if (dot(up, up) < 1e-8) up = [0, 0, 1]
    if (n === 10 && !f.cap && style !== 1 && style !== 2) {
      const longest = f.base.reduce((a, b) =>
        Math.hypot(...sub(a, avg(f.base))) > Math.hypot(...sub(b, avg(f.base))) ? a : b,
      )
      up = unit(sub(mul(longest, 1 / radius), f.center))
    }
    if (f.base.length === 3 && !f.cap && style !== 1 && style !== 2) {
      const tip = f.base.reduce((a, b) => (a[1] > b[1] ? a : b))
      up = unit(sub(mul(tip, 1 / radius), f.center))
    }
    f.u = unit(cross(up, f.dir))
    f.v = cross(f.dir, f.u)
    f.xy = f.vertices.map((p) => [dot(sub(p, f.center), f.u), -dot(sub(p, f.center), f.v)])
    f.r = Math.min(
      ...f.xy.map(([x, y], i) => {
        const [a, b] = f.xy[(i + 1) % f.xy.length]
        return Math.abs(x * b - a * y) / Math.hypot(a - x, b - y)
      }),
    )
    delete f.base
  }
  return faces
}
// Boundary of the removable piece in the tangent plane. The same loop
// supplies the stone top and the vertical sides exposed in assembly view.
export function insert(f, setting) {
  if (!setting || f.cap) return f
  const size = setting === 1 ? 32 : 16
  const xy = Array.from({ length: size }, (_, j) => {
    const angle = -Math.PI * 0.5 - (tau * j) / size
    const radius = f.r * (setting === 1 ? 0.955 : j % 2 ? 0.795 : 0.998)
    return [radius * Math.cos(angle), radius * Math.sin(angle)]
  })
  return { ...f, xy, r: f.r * (setting === 1 ? 0.955 : 0.81) }
}
export function pose(index, style) {
  if (style === 1 || style === 2) return turn(0.23, -0.19, -0.21)
  if (index === 1) return turn(0.48, -0.62, -0.07)
  if (index === 0) return turn(0.31, -0.31, -0.14)
  return turn(0.18, -0.21, -0.13)
}
