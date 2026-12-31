import * as T from './three.mjs'
import { solid, hash } from './floor.mjs'
const cube = new T.BoxGeometry(),
  knob = new T.SphereGeometry(0.037, 12, 8),
  // Turned brass grip. Its local origin is the spindle, not the centre of the grip.
  lever = new T.LatheGeometry(
    [
      [0, -0.019],
      [0.015, -0.014],
      [0.022, 0],
      [0.022, 0.014],
      [0.016, 0.026],
      [0.013, 0.042],
      [0.018, 0.054],
      [0.017, 0.061],
      [0.014, 0.064],
      [0.017, 0.128],
      [0.02, 0.134],
      [0.02, 0.142],
      [0.016, 0.146],
      [0.011, 0.152],
      [0, 0.155],
    ].map(([x, y]) => new T.Vector2(x, y)),
    12,
  ).rotateZ(Math.PI / 2)
const smooth = (v) => (v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v))
let wood, iron, trim, dark
function materials() {
  let c = document.createElement('canvas')
  c.width = 256
  c.height = 512
  let g = c.getContext('2d')
  // One repeatable veneer for the whole run. Edge patina is baked, including
  // fine split grain, thumb wear and nail heads on the darker lock side.
  let seed = 2035
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  g.fillStyle = '#ad6c49'
  g.fillRect(0, 0, 256, 512)
  for (let n = 0; n < 4500; n++) {
    g.strokeStyle = n % 3 ? '#29100918' : '#ffe2a713'
    let x = random() * 256,
      y = random() * 620 - 100
    g.beginPath()
    g.moveTo(x, y)
    g.quadraticCurveTo(x + Math.sin(x * 0.07) * 6, y + 90, x, y + 180)
    g.stroke()
  }
  for (let i = 0; i < 1000; i++) {
    g.fillStyle = i % 2 ? '#221a1144' : '#f5dc9877'
    g.fillRect(random() ** 3 * 60 + (i % 3 ? 0 : 196), random() * 512, random() * 4, random() * 2)
  }
  for (let i = 0; i < 64; i++) {
    const x = random() * 256,
      y = random() * 512
    g.strokeStyle = i % 3 ? '#210c0a35' : '#ffdc953d'
    g.beginPath()
    g.moveTo(x, y)
    g.bezierCurveTo(x + 2, y + 25, x - 4, y + 54, x + 1, y + 80)
    g.stroke()
  }
  for (let i = 0; i < 21; i++) {
    g.strokeStyle = 'rgba(39,15,7,' + 0.27 * Math.exp(-i / 5) + ')'
    g.strokeRect(i + 0.5, i + 0.5, 255 - i * 2, 511 - i * 2)
  }
  for (const [i, c] of [
    [4, '#f4c68388'],
    [6, '#321104b5'],
    [8, '#f5ba7d66'],
  ]) {
    g.strokeStyle = c
    g.strokeRect(i + 0.5, i + 0.5, 255 - i * 2, 511 - i * 2)
  }
  for (let j = 0; j < 24; j++) {
    const x = random() * 256,
      y = random() * 42 + 463
    g.fillStyle = j % 2 ? '#29120e45' : '#dabf8366'
    g.fillRect(x, y, random() * 11, 1.2)
  }
  let map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  wood = [0xffffff, 0xbeaa98, 0xf0c195, 0xbf8372].map((color) => new T.MeshLambertMaterial({ map, color }))
  iron = new T.MeshPhongMaterial({ color: 0xdba555, specular: 0xffe8b4 })
  trim = new T.MeshLambertMaterial({ color: 0x683421 })
  dark = new T.MeshLambertMaterial({ color: 0x311712 })
}
export function doorway(r, e, opening) {
  if (!wood) materials()
  let u = e.side % 2,
    x = r.x + (u ? ((e.side === 1 ? 1 : -1) * r.w) / 2 : e.offset),
    z = r.z + (u ? e.offset : ((e.side === 2 ? 1 : -1) * r.d) / 2)
  // A seam has the same finish regardless of which side was loaded first.
  const panel = e.id === '0,-1/0' || e.id === '0,0/1' ? wood[0] : wood[hash(x * 10, z * 10, u) % wood.length]
  const group = new T.Group(),
    leaf = new T.Group()
  group.position.set(x, 0, z)
  group.rotation.y = u ? -Math.PI / 2 : 0
  group.add(leaf)
  leaf.position.x = -0.54
  function box(parent, m, x, y, z, w, h, d, geo = cube) {
    const b = new T.Mesh(geo, m)
    b.position.set(x, y, z)
    b.scale.set(w, h, d)
    parent.add(b)
    return b
  }
  box(group, trim, 0, 2.14, 0, 1.34, 0.12, 0.18)
  box(group, dark, 0, 0.012, 0, 1.1, 0.024, 0.2)
  const handles = []
  for (let s of [-1, 1]) {
    box(group, trim, s * 0.595, 1.07, 0, 0.105, 2.14, 0.18)
    box(group, panel, s * 0.589, 1.07, 0, 0.058, 2.14, 0.196)
    box(leaf, iron, 0.956, 1, s * 0.049, 0.07, 0.24, 0.024)
    box(leaf, dark, 0.956, 0.96, s * 0.063, 0.014, 0.034, 0.009)
    box(leaf, iron, 0.956, 1.06, s * 0.088, 0.94, 0.94, 1.25, knob)
    handles.push(box(leaf, iron, 0.956, 1.06, s * 0.124, 1, 1, 1, lever))
  }
  box(leaf, panel, 0.54, 1.06, 0, 1.075, 2.102, 0.072)
  for (let [y, h] of [
    [0.48, 0.59],
    [1.48, 0.97],
  ]) {
    box(leaf, dark, 0.54, y, 0, 0.84, h, 0.078)
    box(leaf, trim, 0.54, y, 0, 0.81, h - 0.036, 0.085)
    box(leaf, panel, 0.54, y, 0, 0.74, h - 0.11, 0.09)
  }
  let press = 0.34,
    depression = 0,
    first = 0,
    lead = 0.105
  let door = {
    id: e.id,
    x,
    y: 1.25,
    z,
    group,
    kind: 'door',
    t: opening ? 1 : 0,
    open: !!opening,
    refs: new Set(),
    speed: 0,
    pull(shove = false) {
      first = depression
      lead = shove || this.speed ? 0 : 0.105
      press = shove ? 0.34 : 0
      if (shove) handles[0].rotation.z = handles[1].rotation.z = depression = 0
    },
    tickHandle(dt) {
      if (press < 0.34) {
        press = Math.min(0.34, press + dt)
        // A short hold against the latch, then the little spring brings it back.
        depression = (first + (0.51 - first) * smooth(press / 0.111)) * (1 - smooth((press - 0.148) / 0.192))
        handles[0].rotation.z = handles[1].rotation.z = depression
      }
      return Math.min(dt, Math.max(0, press - lead))
    },
    contact(p) {
      const { x: bx, z: bz, c, s } = this.box
      const sign = (p.z - bz) * c - (p.x - bx) * s < 0 ? -1 : 1
      const grip = 0.956 - 0.54 - 0.102 * Math.cos(depression)
      return {
        x: bx + c * grip - s * sign * 0.124,
        y: 1.06 - 0.102 * Math.sin(depression),
        z: bz + s * grip + c * sign * 0.124,
      }
    },
    set(t) {
      const a = (u ? Math.PI / 2 : 0) - t * 1.53
      leaf.rotation.y = t * 1.53
      this.t = t
      this.box = solid(
        x - (u ? 0 : 0.54) + Math.cos(a) * 0.54,
        z - (u ? 0.54 : 0) + Math.sin(a) * 0.54,
        1.08,
        0.09,
        2.13,
        0,
        a,
      )
      this.box.material = 'wood'
    },
  }
  door.set(door.t)
  return door
}
