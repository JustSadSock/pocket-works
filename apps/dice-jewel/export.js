// glTF in metres. Faces reference a baked atlas so that digits and inclusions
// survive transfer without browser fonts or the studio lighting rig.
import { mesh, plate, seat } from './render.js'
import { dice, insert, add, mul, sub, unit, cross, dot } from './geometry.js'
import { metals } from './stone.js'

function atlas(cells) {
  const side = 2048,
    cols = Math.ceil(Math.sqrt(cells)),
    w = Math.floor(side / cols)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = side
  const c = canvas.getContext('2d')
  let cell = 0
  return {
    canvas,
    paint(f, d, kind) {
      const x = ((cell % cols) + 0.5) * w,
        y = (Math.floor(cell / cols) + 0.5) * w
      cell++
      const m = metals[d.metal]
      const k = (w - 8) / 2 / Math.max(...f.xy.flat().map(Math.abs))
      c.save()
      c.translate(x, y)
      c.scale(k, k)
      c.fillStyle = m[2]
      c.fillRect((-w * 0.5) / k, (-w * 0.5) / k, w / k, w / k)
      const view = { ...f, n: f.dir }
      if (kind === 'seat') seat(c, view, d, 2 / k, false)
      else if (kind === 'plate') plate(c, view, d, 2 / k, false)
      else {
        c.fillStyle = m[3]
        c.fillRect((-w * 0.4) / k, (-w * 0.4) / k, (w * 0.8) / k, (w * 0.8) / k)
      }
      c.restore()
      return ([u, v]) => [(x + u * k) / side, (y + v * k) / side]
    },
  }
}

function part(name) {
  const positions = [],
    normals = [],
    uvs = []
  function triangle(a, b, c, uv) {
    const n = unit(cross(sub(b, a), sub(c, a)))
    for (let i = 0; i < 3; i++) {
      positions.push(...mul([a, b, c][i], 0.012))
      normals.push(...n)
      uvs.push(...uv[i])
    }
  }
  function surface(f, uv, z = 0, k = 1, thickness = 0, edgeUV) {
    const outer = add(f.center, mul(f.dir, z))
    const inner = sub(outer, mul(f.dir, thickness))
    const point = (q) => add(outer, add(mul(f.u, q[0] * k), mul(f.v, -q[1] * k)))
    const side = edgeUV?.([0, 0])
    for (let j = 0; j < f.xy.length; j++) {
      let p = f.xy[j],
        q = f.xy[(j + 1) % f.xy.length]
      let a = point(p),
        b = point(q)
      if (dot(cross(sub(a, outer), sub(b, outer)), f.dir) < 0) {
        ;[a, b] = [b, a]
        ;[p, q] = [q, p]
      }
      triangle(outer, a, b, [uv([0, 0]), uv(p), uv(q)])
      if (!thickness) continue
      const ia = sub(a, mul(f.dir, thickness)),
        ib = sub(b, mul(f.dir, thickness))
      const plain = [side, side, side]
      triangle(inner, ib, ia, plain)
      triangle(a, ia, ib, plain)
      triangle(a, ib, b, plain)
    }
  }
  return { name, positions, normals, uvs, surface }
}
function components(d, i, open, tiles) {
  const body = part(dice[i] + ' core'),
    parts = [body]
  const faces = mesh(i, d)
  const edgeUV = tiles.paint(faces[0], d, 'metal')
  for (const f of faces) {
    if (f.cap) {
      body.surface(f, edgeUV)
      continue
    }
    const label = part(dice[i] + ' ' + f.label)
    const tile = insert(f, d.setting)
    const backing = tiles.paint(f, d, 'seat')
    body.surface(f, backing)
    const offset = open ? 0.55 : 0.009
    label.surface(
      tile,
      tiles.paint(tile, d, 'plate'),
      offset,
      open ? 0.77 : 0.993,
      open ? 0.045 : 0.008,
      edgeUV,
    )
    if (open) {
      const pin = {
        ...f,
        xy: Array.from({ length: 16 }, (_, j) => [
          Math.cos((j * Math.PI) / 8) * f.r * 0.21,
          Math.sin((j * Math.PI) / 8) * f.r * 0.21,
        ]),
      }
      label.surface(pin, edgeUV, offset - 0.045, 1, offset - 0.045, edgeUV)
    }
    parts.push(label)
  }
  return parts
}
const pad = (n) => (n + 3) & ~3
export async function glb(state) {
  const entries = state.all
    ? state.set.map((d, i) => ({ d, i }))
    : [{ d: state.set[state.selected], i: state.selected }]
  const cells = entries.reduce((n, { d, i }) => n + 1 + 2 * mesh(i, d).filter((f) => !f.cap).length, 0)
  const tiles = atlas(cells)
  const doc = {
    asset: { version: '2.0', generator: 'Огранка · Pocket Works' },
    scene: 0,
    scenes: [{ nodes: [] }],
    nodes: [],
    meshes: [],
    bufferViews: [],
    accessors: [],
    materials: [
      {
        pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0.18, roughnessFactor: 0.37 },
      },
    ],
    textures: [{ source: 0, sampler: 0 }],
    samplers: [{ magFilter: 9729, minFilter: 9729 }],
  }
  const blocks = []
  let length = 0
  function block(data) {
    const offset = length
    blocks.push(new Uint8Array(data.buffer, data.byteOffset, data.byteLength))
    length += pad(data.byteLength)
    return doc.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: data.byteLength }) - 1
  }
  function attr(values, n, bounds = false) {
    const data = new Float32Array(values)
    const a = {
      bufferView: block(data),
      componentType: 5126,
      count: data.length / n,
      type: n === 3 ? 'VEC3' : 'VEC2',
    }
    if (bounds) {
      a.min = [Infinity, Infinity, Infinity]
      a.max = [-Infinity, -Infinity, -Infinity]
      data.forEach((v, j) => {
        const k = j % 3
        a.min[k] = Math.min(v, a.min[k])
        a.max[k] = Math.max(v, a.max[k])
      })
    }
    return doc.accessors.push(a) - 1
  }
  entries.forEach(({ d, i }, j) => {
    const root = {
      name: dice[i],
      children: [],
      translation: [(j - (entries.length - 1) * 0.5) * 0.029, 0, 0],
    }
    doc.scenes[0].nodes.push(doc.nodes.push(root) - 1)
    for (const p of components(d, i, state.split, tiles)) {
      const attributes = {
        POSITION: attr(p.positions, 3, true),
        NORMAL: attr(p.normals, 3),
        TEXCOORD_0: attr(p.uvs, 2),
      }
      const idx = doc.meshes.push({ name: p.name, primitives: [{ attributes, material: 0 }] }) - 1
      root.children.push(doc.nodes.push({ name: p.name, mesh: idx }) - 1)
    }
  })
  const png = await new Promise((resolve) => tiles.canvas.toBlob(resolve, 'image/png'))
  doc.images = [{ bufferView: block(new Uint8Array(await png.arrayBuffer())), mimeType: 'image/png' }]
  doc.buffers = [{ byteLength: length }]
  const json = new TextEncoder().encode(JSON.stringify(doc)),
    size = pad(json.length)
  const out = new Uint8Array(28 + size + length)
  const head = new DataView(out.buffer)
  const write = (i, v) => head.setUint32(i, v, true)
  write(0, 0x46546c67)
  write(4, 2)
  write(8, out.length)
  write(12, size)
  write(16, 0x4e4f534a)
  out.fill(32, 20, 20 + size)
  out.set(json, 20)
  write(20 + size, length)
  write(24 + size, 0x004e4942)
  let at = 28 + size
  for (const data of blocks) {
    out.set(data, at)
    at += pad(data.byteLength)
  }
  return new Blob([out], { type: 'model/gltf-binary' })
}
