import * as T from './three.mjs'
import { solid } from './floor.mjs'
const cube = new T.BoxGeometry(),
  knob = new T.SphereGeometry(0.043, 10, 7)
let wood, iron, trim, dark
function materials() {
  let c = document.createElement('canvas')
  c.width = 256
  c.height = 512
  let g = c.getContext('2d')
  g.fillStyle = '#a86846'
  g.fillRect(0, 0, 256, 512)
  for (let n = 0; n < 4500; n++) {
    g.strokeStyle = n % 3 ? '#29100918' : '#ffe2a713'
    let x = Math.random() * 256,
      y = Math.random() * 620 - 100
    g.beginPath()
    g.moveTo(x, y)
    g.quadraticCurveTo(x + Math.sin(x * 0.07) * 6, y + 90, x, y + 180)
    g.stroke()
  }
  for (let i = 0; i < 1000; i++) {
    g.fillStyle = i % 2 ? '#221a1144' : '#f5dc9877'
    g.fillRect(
      Math.random() ** 3 * 60 + (i % 3 ? 0 : 196),
      Math.random() * 512,
      Math.random() * 4,
      Math.random() * 2,
    )
  }
  let map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  wood = new T.MeshLambertMaterial({ map })
  iron = new T.MeshPhongMaterial({ color: 0xdba555, specular: 0xffe8b4 })
  trim = new T.MeshLambertMaterial({ color: 0x683421 })
  dark = new T.MeshLambertMaterial({ color: 0x311712 })
}
export function doorway(r, e, opening) {
  if (!wood) materials()
  let u = e.side % 2,
    x = r.x + (u ? ((e.side === 1 ? 1 : -1) * r.w) / 2 : e.offset),
    z = r.z + (u ? e.offset : ((e.side === 2 ? 1 : -1) * r.d) / 2)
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
  }
  box(group, trim, 0, 2.14, 0, 1.34, 0.12, 0.18)
  box(group, dark, 0, 0.012, 0, 1.1, 0.024, 0.2)
  for (let s of [-1, 1]) {
    box(group, trim, s * 0.595, 1.07, 0, 0.105, 2.14, 0.18)
    box(group, wood, s * 0.589, 1.07, 0, 0.058, 2.14, 0.196)
    box(leaf, iron, 0.956, 1, s * 0.049, 0.07, 0.24, 0.024)
    box(leaf, dark, 0.956, 0.96, s * 0.063, 0.014, 0.034, 0.009)
    box(leaf, iron, 0.956, 1.06, s * 0.088, 1, 1, 1, knob)
    box(leaf, iron, 0.89, 1.06, s * 0.12, 0.18, 0.028, 0.036)
  }
  box(leaf, wood, 0.54, 1.06, 0, 1.075, 2.102, 0.072)
  for (let [y, h] of [
    [0.48, 0.59],
    [1.48, 0.97],
  ]) {
    box(leaf, dark, 0.54, y, 0, 0.84, h, 0.078)
    box(leaf, trim, 0.54, y, 0, 0.81, h - 0.036, 0.085)
    box(leaf, wood, 0.54, y, 0, 0.74, h - 0.11, 0.09)
  }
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
    },
  }
  door.set(door.t)
  return door
}
