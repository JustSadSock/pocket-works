import { apply, compose, turn, insert, dot, cross, sub } from './geometry.js'
import { seat, plate, canvasSize } from './render.js'
import { random } from './stone.js'

const tilt = 0.28,
  camera = turn(-tilt, 0),
  slope = Math.cos(tilt)
const tau = Math.PI * 2
const vertex = `#version 300 es
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 texcoord;
uniform mat3 basis;
uniform vec3 centre;
uniform vec2 scale;
out vec2 uv;
out vec3 N;
out vec3 pos;
void main(){
  vec3 p=basis*point+centre;
  gl_Position=vec4(p.xy*scale,-p.z*.033,1.);
  pos=p;N=basis*normal;uv=texcoord;
}`
const fragment = `#version 300 es
precision highp float;
in vec3 N;
in vec2 uv;
in vec3 pos;
uniform sampler2D tiles;
out vec4 outColor;
void main(){
  vec3 n=normalize(N);
  vec3 a=texture(tiles,uv,-.46).rgb;
  vec3 l=normalize(vec3(-.52,.62,.67));
  vec3 v=normalize(vec3(-pos.xy*.022,1.));
  vec3 r=reflect(-v,n);
  float direct=clamp(dot(n,l),0.,1.);
  float edge=pow(1.-max(n.z,0.),3.);
  float gold=smoothstep(.35,.9,a.r);
  float stripe=smoothstep(.94,.986,dot(r,normalize(vec3(-.49,.55,.75))));
  float sheen=pow(max(dot(r,normalize(vec3(.76,.31,-.12))),0.),25.);
  float contact=smoothstep(.0,.72,pos.z*.961055-pos.y*.276356+.06);
  vec3 reflected=vec3(1.,.91,.7)*stripe*(.15+gold*.32)+vec3(.52,.74,.82)*sheen*.29;
  vec3 light=mix(vec3(.71,.73,.75),vec3(1.22,1.19,1.15),direct);
  vec3 rgb=(a*light+reflected+edge*vec3(.065,.079,.073))*(.62+.38*contact);
  outColor=vec4(rgb,1.);
}`

// One tile per engraved surface. All duplicates share their geometry and paint.
function atlas(model) {
  const canvas = document.createElement('canvas')
  const cols = Math.ceil(Math.sqrt(model.faces.length))
  const side = Math.floor(1024 / cols)
  canvas.width = canvas.height = cols * side
  const ctx = canvas.getContext('2d')
  const triangles = [],
    patches = []
  model.faces.forEach((face, j) => {
    const x = ((j % cols) + 0.5) * side,
      y = (Math.floor(j / cols) + 0.5) * side
    const extent = Math.max(...face.xy.flat().map(Math.abs))
    const s = (side - 6) / (2 * extent)
    const neutral = { ...face, n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] }
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(s, s)
    if (!face.cap && model.d.setting) seat(ctx, neutral, model.d, 3 / s, false)
    plate(ctx, insert(neutral, model.d.setting), model.d, 3 / s, false)
    ctx.restore()
    patches.push({ x, y, side, s, face })
    const vertex = (p, q) =>
      triangles.push(...p, ...face.dir, (x + q[0] * s) / canvas.width, (y + q[1] * s) / canvas.height)
    for (let a = 0; a < face.vertices.length; a++) {
      let b = (a + 1) % face.vertices.length
      const positive =
        dot(face.dir, cross(sub(face.vertices[a], face.center), sub(face.vertices[b], face.center))) > 0
      vertex(face.center, [0, 0])
      for (const k of positive ? [a, b] : [b, a]) vertex(face.vertices[k], face.xy[k])
    }
  })
  return { canvas, patches, data: new Float32Array(triangles) }
}

function program(gl) {
  const prog = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(prog, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog))
  gl.useProgram(prog)
  gl.enable(gl.CULL_FACE)
  gl.enable(gl.DEPTH_TEST)
  const loc = (name) => gl.getUniformLocation(prog, name)
  const basis = loc('basis'),
    centre = loc('centre'),
    scale = loc('scale')
  return {
    upload({ canvas, data }) {
      const buffer = gl.createBuffer(),
        texture = gl.createTexture(),
        array = gl.createVertexArray()
      gl.bindVertexArray(array)
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
      ;[0, 1, 2].forEach((n) => {
        gl.enableVertexAttribArray(n)
        gl.vertexAttribPointer(n, n === 2 ? 2 : 3, gl.FLOAT, false, 32, n * 12)
      })
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas)
      gl.generateMipmap(gl.TEXTURE_2D)
      return { count: data.length / 8, texture, buffer, array }
    },
    free(obj) {
      gl.deleteBuffer(obj.buffer)
      gl.deleteTexture(obj.texture)
      gl.deleteVertexArray(obj.array)
    },
    start(w, h, k) {
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.uniform2f(scale, (2 * k) / w, (2 * k) / h)
    },
    body(obj, m, p, radius) {
      gl.bindVertexArray(obj.array)
      gl.bindTexture(gl.TEXTURE_2D, obj.texture)
      gl.uniform3fv(centre, p)
      gl.uniformMatrix3fv(
        basis,
        false,
        [0, 1, 2].flatMap((j) => m.map((row) => row[j] * radius)),
      )
      gl.drawArrays(gl.TRIANGLES, 0, obj.count)
    },
  }
}

// The same tangent planes work on devices without a WebGL context.
function software(c, obj, m, p, radius, w, h, k) {
  for (const { face, x, y, side, s } of obj.patches) {
    const normal = apply(m, face.dir)
    if (normal[2] <= 0.001) continue
    const [a, b] = apply(m, face.center)
    const u = apply(m, face.u),
      v = apply(m, face.v)
    c.save()
    c.translate(w / 2 + (p[0] + a * radius) * k, h / 2 - (p[1] + b * radius) * k)
    c.scale((k * radius) / s, (k * radius) / s)
    c.transform(u[0], -u[1], -v[0], v[1], 0, 0)
    c.drawImage(obj.canvas, x - side / 2, y - side / 2, side, side, -side / 2, -side / 2, side, side)
    c.globalCompositeOperation = 'source-atop'
    c.fillStyle = 'rgba(10,12,20,' + 0.38 * (1 - Math.max(0, dot(normal, [-0.52, 0.62, 0.67]))) + ')'
    c.beginPath()
    for (const pt of face.xy) c.lineTo(pt[0] * s, pt[1] * s)
    c.fill()
    c.restore()
  }
}
function underlay(c, w, h) {
  const base = c.createRadialGradient(w * 0.28, h * 0.18, 0, w * 0.52, h * 0.42, Math.hypot(w, h) * 0.68)
  base.addColorStop(0, '#40655a')
  base.addColorStop(0.6, '#264b42')
  base.addColorStop(1, '#102e2a')
  c.fillStyle = base
  c.fillRect(0, 0, w, h)
  const tile = document.createElement('canvas'),
    rand = random(446)
  tile.width = tile.height = 240
  const t = tile.getContext('2d')
  const grain = t.createImageData(240, 240)
  for (let i = 0; i < grain.data.length; i += 4) {
    const lum = rand() > 0.54 ? 235 : 4
    grain.data.set([lum, lum, lum, rand() * 13], i)
  }
  t.putImageData(grain, 0, 0)
  for (let i = 0; i < 2300; i++) {
    t.fillStyle = rand() < 0.5 ? '#f6efd917' : '#03141014'
    t.fillRect(rand() * 240, rand() * 240, rand() * 2 + 0.5, 0.5)
  }
  c.fillStyle = c.createPattern(tile, 'repeat')
  c.fillRect(0, 0, w, h)
  // Stamped and rubbed compass rose in the nap.
  c.save()
  c.translate(w / 2, h / 2)
  c.scale(1, slope)
  const r = Math.min(w, h) * 0.306
  c.strokeStyle = '#e3c68b43'
  c.lineWidth = 0.85
  for (const a of [1, 0.974, 0.74, 0.71, 0.24]) {
    c.beginPath()
    c.arc(0, 0, r * a, 0, tau)
    c.stroke()
  }
  for (let j = 0; j < 64; j++) {
    c.rotate(tau / 64)
    c.beginPath()
    c.moveTo(0, r * 0.974)
    c.lineTo(0, r * (j % 4 ? 0.946 : 0.902))
    c.stroke()
    if (j % 4 === 0) {
      c.beginPath()
      c.moveTo(-r * 0.045, r * 0.21)
      c.lineTo(0, r * (j % 8 ? 0.57 : 0.88))
      c.lineTo(r * 0.045, r * 0.21)
      c.closePath()
      c.stroke()
      c.fillStyle = '#d6ba7c10'
      c.fill()
      if (j % 8) {
        c.fillStyle = '#dab8765c'
        c.beginPath()
        c.arc(0, 0.81 * r, r * 0.011, 0, tau)
        c.fill()
      }
    }
  }
  c.restore()
  const pad = 11
  c.strokeStyle = '#d9c08673'
  c.lineWidth = 0.9
  c.setLineDash([3, 4])
  c.beginPath()
  c.roundRect(pad, pad, w - pad * 2, h - pad * 2, 16)
  c.stroke()
  c.setLineDash([])
  c.strokeStyle = '#16291cab'
  c.lineWidth = 2
  c.beginPath()
  c.roundRect(4, 4, w - 8, h - 8, 21)
  c.stroke()
  const beam = c.createLinearGradient(0, h, w, 0)
  for (const [a, b] of [
    [0, 0.04],
    [0.33, 0],
    [0.48, 0.048],
    [0.61, 0.065],
    [0.72, 0.01],
    [1, 0],
  ])
    beam.addColorStop(a, 'rgba(255,224,160,' + b + ')')
  c.fillStyle = beam
  c.fillRect(0, 0, w, h)
}
function shade(c, body, k, x, y) {
  // Project the actual support points along the key light. A soft penumbra
  // widens with clearance, and a separate contact patch anchors a resting die.
  const { matrix, model, z } = body
  let gap = Infinity
  const shadow = model.points.map((p) => {
    const a = apply(matrix, p),
      h = z + a[2]
    gap = Math.min(gap, h)
    return [a[0] + 0.275 * h, -(a[1] - 0.19 * h) * slope]
  })
  shadow.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const loop = []
  for (let i = 0; i < 2; i++) {
    let mark = loop.length
    for (const q of shadow) {
      while (loop.length >= mark + 2) {
        const a = loop[loop.length - 2],
          b = loop.at(-1)
        if ((b[0] - a[0]) * (q[1] - a[1]) > (b[1] - a[1]) * (q[0] - a[0])) break
        loop.pop()
      }
      loop.push(q)
    }
    loop.pop()
    shadow.reverse()
  }
  c.save()
  c.translate(x, y)
  c.scale(k, k)
  const hull = new Path2D()
  for (const p of loop) hull.lineTo(...p)
  hull.closePath()
  c.fillStyle = '#0a100c'
  c.strokeStyle = c.fillStyle
  for (let j = 0; j < 6; j++) {
    c.save()
    const spread = (j - 2.5) * (0.075 + gap * 0.06)
    c.translate(spread * 0.46, spread * 0.25)
    c.globalAlpha = 0.066 / (1 + gap * 1.4)
    c.scale(1 + spread, 1 + spread)
    c.fill(hull)
    c.restore()
  }
  c.globalAlpha = 0.84 / (1 + gap * 2)
  const g = c.createRadialGradient(0, 0, 0, 0, 0, model.radius * 1.18)
  g.addColorStop(0, '#050e0d')
  g.addColorStop(0.5, '#050e0d9c')
  g.addColorStop(1, '#050e0d00')
  c.fillStyle = g
  c.fillRect(-1.4, -1.4, 2.8, 2.8)
  c.restore()
}

export function makeView(bed, shadow, canvas, restore) {
  let gpu = null,
    w = 0,
    h = 0,
    dpr = 1
  let gl = canvas.getContext('webgl2', { alpha: true, antialias: true })
  const entries = new Map()
  function initRenderer() {
    if (!gl) return
    try {
      gpu = program(gl)
    } catch {
      const fallback = canvas.cloneNode(false)
      canvas.replaceWith(fallback)
      canvas = fallback
      gl = null
      gpu = null
      w = 0
    }
  }
  initRenderer()
  const clear = () => {
    if (gpu) for (const value of entries.values()) gpu.free(value)
    entries.clear()
  }
  canvas.onwebglcontextlost = (e) => {
    e.preventDefault()
    entries.clear()
  }
  canvas.onwebglcontextrestored = () => {
    initRenderer()
    restore()
  }
  function render(bodies, area) {
    const width = canvas.clientWidth,
      height = canvas.clientHeight
    if (!width || !height || gl?.isContextLost()) return
    if (width !== w || height !== h) {
      w = width
      h = height
      dpr = Math.min(2, devicePixelRatio || 1)
      underlay(canvasSize(bed, w, h, dpr), w, h)
      canvas.width = w * dpr
      canvas.height = h * dpr
    }
    const k = Math.min((w - 24) / area.width, (h - 24) / (area.height * slope + 0.7))
    const shades = canvasSize(shadow, w, h, dpr)
    const c = gl ? null : canvasSize(canvas, w, h, dpr)
    const offset = 0.23
    if (gpu) gpu.start(w, h, k)
    const sorted = bodies
      .map((b) => {
        shade(shades, b, k, w * 0.5 + k * b.x, h * 0.5 - k * (b.y * slope - offset))
        const p = apply(camera, [b.x, b.y, b.z])
        p[1] -= offset
        return { b, p }
      })
      .sort((a, b) => a.p[2] - b.p[2])
    for (const { b, p } of sorted) {
      const index = b.model.i
      if (!entries.has(index)) {
        const tiles = atlas(b.model)
        entries.set(index, gpu ? gpu.upload(tiles) : tiles)
      }
      const obj = entries.get(index),
        m = compose(camera, b.matrix)
      if (gpu) gpu.body(obj, m, p, b.model.radius)
      else software(c, obj, m, p, b.model.radius, w, h, k)
    }
    return sorted.map(({ b, p }) => ({
      id: b,
      x: w / 2 + p[0] * k,
      y: h / 2 - p[1] * k,
      radius: k * b.model.radius,
    }))
  }
  return { render, clear, mode: gl ? 'WebGL2' : 'Canvas' }
}
