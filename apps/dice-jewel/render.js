import { apply, dot, add, mul, unit, sub, build, pose, insert } from './geometry.js'
import { stones, metals, random, texture } from './stone.js'
const lamp = unit([-0.54, 0.78, 0.49])
const meshes = new Map()
export function mesh(index, d) {
  const key = [index, d.style, d.height, d.trim].join('/')
  if (!meshes.has(key)) {
    if (meshes.size > 48) meshes.delete(meshes.keys().next().value)
    meshes.set(key, build(index, d))
  }
  return meshes.get(key)
}
function path(c, points, k = 1) {
  c.beginPath()
  for (const [x, y] of points) c.lineTo(x * k, y * k)
  c.closePath()
}
function gradient(c, x, y, a, b, colors) {
  const g = c.createLinearGradient(x, y, a, b)
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
  return g
}
function polish(c, m, r, p) {
  return gradient(c, -r, -r * (1 + p), r * 0.52, r, [m[2], m[4], m[3], m[1], m[2], m[3], m[4], m[2], m[1]])
}
function bevel(c, pts, outer, inner, m, lx, ly, reverse = false) {
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i],
      b = pts[(i + 1) % pts.length]
    const dx = b[0] - a[0],
      dy = b[1] - a[1]
    const f = ((lx * dy - ly * dx) / Math.hypot(dx, dy)) * (reverse ? -1 : 1)
    const k = Math.round(1.5 + 1.5 * f)
    path(c, [mul(a, outer), mul(b, outer), mul(b, inner), mul(a, inner)])
    c.fillStyle = gradient(c, ...a, ...b, [m[k], m[k + 1], m[k], m[Math.min(k + 1, 4)]])
    c.fill()
  }
}
function circle(c, r, paint, y = 0) {
  c.fillStyle = paint
  c.beginPath()
  c.arc(0, y, r, 0, Math.PI * 2)
  c.fill()
}
function numeral(c, label, d, m, r, shine, mini) {
  const metal =
    d.ink === 0
      ? m
      : d.ink === 1
        ? ['#724833', '#d3ba8a', '#fff5ce', '#fffced', '#ffffff']
        : ['#04060b', '#171417', '#1c222a', '#343235', '#454346']
  const size = ((label.length === 2 ? 1.19 : 1.54) * r * d.scale) / 100
  const type = [
    'bold 100px Georgia, serif',
    'bold 100px Arial, sans-serif',
    'italic bold 100px Georgia, serif',
  ][d.font]
  c.save()
  c.font = type
  c.textAlign = 'center'
  c.textBaseline = 'alphabetic'
  const metrics = c.measureText(label),
    b = metrics.actualBoundingBoxAscent || 69
  const w = Math.min(size / 100, (1.49 * r) / metrics.width)
  c.scale(w, size / 100)
  const y = b * 0.49
  c.lineJoin = 'round'
  c.lineWidth = mini ? 4 : 5
  c.strokeStyle = '#140e0bbd'
  c.strokeText(label, 0, y + 1)
  if (!mini) {
    c.fillStyle = metal[0]
    c.fillText(label, 0, y + 2.4)
    c.fillStyle = metal[4]
    c.fillText(label, 0, y - 1.4)
  }
  c.fillStyle = polish(c, metal, 36, shine)
  c.fillText(label, 0, y)
  if (label === '6' || label === '9') {
    c.fillStyle = metal[3]
    c.fillRect(-16, y + 7, 32, 4)
  }
  c.restore()
}
export function seat(c, f, d, wire, mini) {
  const m = metals[d.metal].slice(1),
    { xy, r } = f
  path(c, xy)
  c.fillStyle = m[0]
  c.strokeStyle = m[0]
  c.lineWidth = wire
  c.stroke()
  c.fill()
  const lx = dot(lamp, f.u),
    ly = -dot(lamp, f.v)
  if (!mini) bevel(c, xy, 1, 0.93, m, lx, ly)
  path(c, xy, 0.91)
  c.fillStyle = gradient(c, -r, -r, r, r, [m[1], '#181717', m[0]])
  c.fill()
  if (mini) return
  c.save()
  c.clip()
  const rim = polish(c, m, r, f.n[1])
  path(c, xy, 0.87)
  c.strokeStyle = rim
  c.lineWidth = 0.024 * r
  c.stroke()
  for (let j = 0; j < xy.length; j++) {
    const a = xy[j],
      b = xy[(j + 1) % xy.length]
    if (Math.hypot(...sub(a, b)) < r * 0.6) continue
    const angle = Math.atan2(a[1], a[0])
    c.save()
    c.rotate(angle)
    const len = Math.hypot(...a) * 0.85
    path(c, [
      [r * 0.63, 0],
      [r * 0.92, r * 0.18],
      [len, 0],
      [r * 0.92, -r * 0.18],
    ])
    c.fillStyle = rim
    c.fill()
    c.translate(len - 0.14 * r, 0)
    circle(c, 0.069 * r, m[0])
    circle(c, 0.04 * r, m[3])
    c.restore()
  }
  c.restore()
}
export function plate(c, f, d, wire, mini) {
  const { u, v, n, xy, r, label, cap } = f,
    m = metals[d.metal].slice(1),
    s = stones[d.stone]
  const lx = dot(lamp, u),
    ly = -dot(lamp, v),
    lit = dot(lamp, n)
  const shine = n[0] * 0.65 + n[1] * 0.55
  const rim = polish(c, m, r, shine)
  path(c, xy)
  c.lineJoin = 'round'
  c.lineWidth = wire
  c.strokeStyle = cap || d.metal !== 3 ? m[0] : s[1]
  c.stroke()
  c.fillStyle = cap ? rim : m[0]
  c.fill()
  if (cap) {
    if (lit < 0.45) {
      c.fillStyle = 'rgba(20,10,6,' + (0.4 - 0.3 * lit) + ')'
      c.fill()
    }
    if (!mini && r > 0.036) {
      bevel(c, xy, 1, 0.87, m, lx, ly)
      if (d.style === 3) {
        path(c, xy, 0.78)
        c.fillStyle = m[0]
        c.fill()
        path(c, xy, 0.72)
        c.fillStyle = gradient(c, -r, -r, r, r, [s[3], s[2], s[1]])
        c.fill()
        circle(c, r * 0.24, rim)
      }
    }
    return
  }
  const inner = (d.style === 3 ? 0.856 : 0.951) - d.width * 0.0022
  if (!mini) bevel(c, xy, 1, 0.976, m, lx, ly)
  path(c, xy, mini ? 0.965 : 0.975)
  c.fillStyle = rim
  c.fill()
  if (!mini) bevel(c, xy, inner + 0.024, inner, m, lx, ly, true)
  path(c, xy, inner)
  c.fillStyle = s[1]
  c.fill()
  c.save()
  c.clip()
  const rnd = random(d.seed + Number(label) * 2789)
  const half = Math.max(...xy.flat().map(Math.abs))
  const crop = 270 + rnd() * 190
  c.drawImage(
    texture(d),
    rnd() * (512 - crop),
    rnd() * (512 - crop),
    crop,
    crop,
    -half,
    -half,
    half * 2,
    half * 2,
  )
  const shade = Math.min(0.73, Math.max(0.02, 0.31 - 0.43 * lit))
  c.fillStyle = gradient(c, -r, -r, r, r, [
    'rgba(1,6,11,' + shade * 0.52 + ')',
    'rgba(1,6,11,' + shade + ')',
    'rgba(1,6,11,' + Math.min(0.83, shade + 0.19) + ')',
  ])
  c.fillRect(-half, -half, 2 * half, 2 * half)
  if (!mini) {
    const ref = Math.pow(Math.max(0, dot(n, [-0.34, 0.49, 0.802])), 14)
    c.globalAlpha = 0.09 + ref * 0.53
    const streak = shine * r * 2
    c.fillStyle = gradient(c, -r + streak, -r, r + streak, r, [
      '#ffffff00',
      '#fffceebb',
      '#ffffff88',
      '#ffffff0a',
      '#ffffff00',
    ])
    c.fillRect(-half, -half, 2 * half, 2 * half)
    c.globalAlpha = 1
    path(c, xy, inner)
    c.lineWidth = r * 0.096
    c.strokeStyle = '#0a0c18a6'
    c.stroke()
    path(c, xy, inner - 0.059)
    c.lineWidth = r * 0.013
    c.strokeStyle = m[3] + '98'
    c.stroke()
    // Tapered settings meet at the corners of the insert.
    const k = inner - 0.083
    for (let i = 0; i < xy.length; i++) {
      const a = xy[i],
        b = xy[(i + 1) % xy.length]
      const p = mul(add(a, b), 0.5)
      const len = Math.hypot(...sub(a, b))
      if (
        !d.setting &&
        ((len < r * 0.95 && Math.hypot(...p) > r * 1.34) || (len > r * 2.1 && xy.length % 2 === 1))
      ) {
        const tip = mul(len > r * 2.1 ? a : p, k)
        const t = unit(tip),
          side = mul([-t[1], t[0]], 0.068 * r)
        path(c, [
          tip,
          add(sub(tip, mul(t, 0.073 * r)), side),
          sub(tip, mul(t, 0.258 * r)),
          sub(sub(tip, mul(t, 0.073 * r)), side),
        ])
        c.fillStyle = rim
        c.fill()
        const bead = sub(tip, mul(t, 0.343 * r))
        c.save()
        c.translate(...bead)
        circle(c, r * 0.031, m[3])
        c.restore()
      }
    }
  }
  numeral(c, label, d, m, r, shine, mini)
  c.restore()
}
function footprint(c, x, y, w, h, opacity) {
  c.save()
  c.translate(x, y)
  c.scale(w, h)
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
  g.addColorStop(0, 'rgba(38,31,18,' + opacity + ')')
  g.addColorStop(0.45, 'rgba(50,38,19,' + opacity * 0.42 + ')')
  g.addColorStop(1, 'rgba(61,54,42,0)')
  circle(c, 1, g)
  c.restore()
}
function plane(c, f, p, scale) {
  c.save()
  c.transform(f.u[0] * scale, -f.u[1] * scale, -f.v[0] * scale, f.v[1] * scale, p[0], -p[1])
}
function mount(c, f, m, gap, scale) {
  // The post joins a recessed seat in the base to the underside of a lifted tile.
  const p = f.center
  plane(c, f, p, 1)
  circle(c, f.r * 0.51, m[0])
  circle(c, f.r * 0.44, polish(c, m, f.r * 0.42, 0.25))
  circle(c, f.r * 0.32, '#120e0d')
  c.restore()
  const tip = add(p, mul(f.n, gap))
  const t = unit([-f.n[1], f.n[0]]),
    w = mul(t, f.r * 0.21)
  path(
    c,
    [add(p, w), sub(p, w), sub(tip, w), add(tip, w)].map(([x, y]) => [x, -y]),
  )
  c.fillStyle = gradient(c, p[0] + w[0], -p[1] - w[1], p[0] - w[0], -p[1] + w[1], [m[0], m[3], m[1], m[0]])
  c.fill()
  for (let j = 0; j < f.xy.length; j++) {
    const a = f.xy[j],
      b = f.xy[(j + 1) % f.xy.length]
    const pt = (q, delta) => {
      const [x, y] = add(add(tip, mul(f.n, delta)), add(mul(f.u, q[0] * scale), mul(f.v, -q[1] * scale)))
      return [x, -y]
    }
    path(c, [pt(a, -0.045), pt(b, -0.045), pt(b, 0), pt(a, 0)])
    c.fillStyle = m[j % 2]
    c.fill()
  }
}
export function drawDie(c, index, d, x, y, r, rotation = pose(index, d.style), open = 0, mini = false) {
  const body = mesh(index, d)
    .map((f) => ({
      ...f,
      n: apply(rotation, f.dir),
      center: apply(rotation, f.center),
      u: apply(rotation, f.u),
      v: apply(rotation, f.v),
    }))
    .sort((a, b) => a.center[2] - b.center[2])
  const faces = body.filter((f) => f.n[2] > 0.001)
  const vertices = faces.flatMap((f) => f.vertices.map((v) => apply(rotation, v)))
  const floor = Math.max(...vertices.map((p) => -p[1]))
  const left = Math.min(...vertices.map((p) => p[0])),
    right = Math.max(...vertices.map((p) => p[0]))
  const top = Math.max(...vertices.map((p) => p[1]))
  const width = right - left
  const gap = 0.55 * open
  r /= 1 + 0.46 * open
  c.save()
  c.translate(x, y)
  c.scale(r, r)
  c.translate(-(left + right) * 0.5, (top - floor) * 0.5)
  footprint(c, 0.12, floor + 0.06, width * 0.65, 0.142, open ? 0.14 : 0.24)
  footprint(c, 0.015, floor + 0.038, width * 0.35, 0.064, 0.36 * (1 - open))
  const m = metals[d.metal].slice(1)
  // Separated tiles on the far side project past the outline, even though
  // their engraved sides are facing away. Occlude them with the body below.
  if (open > 0) {
    const scale = 1 - 0.23 * open
    for (const f of body.filter((f) => !f.cap && f.n[2] <= 0.001)) {
      const tile = insert(f, d.setting)
      mount(c, tile, m, gap, scale)
      plane(c, f, add(f.center, mul(f.n, gap - 0.045)), scale)
      path(c, tile.xy)
      c.fillStyle = gradient(c, -tile.r, -tile.r, tile.r, tile.r, [m[1], m[0], m[2]])
      c.fill()
      path(c, tile.xy, 0.86)
      c.strokeStyle = m[0]
      c.lineWidth = tile.r * 0.045
      c.stroke()
      c.restore()
    }
  }
  for (const f of faces) {
    plane(c, f, f.center, 1)
    if (open > 0 && !f.cap) {
      path(c, f.xy)
      c.fillStyle = gradient(c, -f.r, -f.r, f.r, f.r, [m[1], m[0], '#181b1c'])
      c.fill()
      c.lineWidth = 0.006
      c.strokeStyle = m[2]
      c.stroke()
    } else {
      if (!f.cap && d.setting) seat(c, f, d, 1 / r, mini)
      plate(c, insert(f, d.setting), d, 1 / r, mini)
      if (!mini && dot(f.n, lamp) < 0.04) {
        path(c, f.xy)
        c.fillStyle = 'rgba(11,7,5,' + (0.06 - dot(f.n, lamp) * 0.21) + ')'
        c.fill()
      }
    }
    c.restore()
  }
  if (open > 0) {
    const scale = 1 - 0.23 * open
    for (const f of faces.filter((f) => !f.cap)) {
      const tile = insert(f, d.setting)
      mount(c, tile, m, gap, scale)
      plane(c, f, add(f.center, mul(f.n, gap)), scale)
      plate(c, tile, d, 0.8 / r, mini)
      c.restore()
    }
  }
  c.restore()
}
export function canvasSize(canvas, w, h, dpr = Math.min(2.5, window.devicePixelRatio || 1)) {
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
  }
  const c = canvas.getContext('2d')
  c.setTransform(dpr, 0, 0, dpr, 0, 0)
  c.clearRect(0, 0, w, h)
  return c
}
