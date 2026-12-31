import * as T from './three.mjs'
import { surface } from './footing.mjs'
const V = T.Vector3,
  tau = Math.PI * 2,
  up = new V(0, 1, 0),
  axis = new V(0, 0, 1)
const random = () => Math.random() - 0.5

// Impact on different floors changes both the bounce and the sound of a casing.
const bounce = {
  carpet: [0.1, 'fabric', 0.13],
  vinyl: [0.29, 'brass', 0.13],
  step: [0.43, 'brass', 0.22],
  tile: [0.57, 'brass', 0.32],
}
const fragments = {
  ceramic: [0x82a4a3, 0xd3dccd],
  masonry: [0x867665, 0xc4b49b],
  wood: [0x884c2a, 0xd29a61],
  fabric: [0x4b3529, 0x987658],
  glass: [0xc4dada, 0xe6f6f8],
  ricochet: [0x9e856c, 0xffb35c],
}

// A single low-resolution mask for the flash core and the fading powder plume.
function gasMask() {
  const size = 64,
    rgba = new Uint8Array(size * size * 4)
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const x = (2 * i + 1) / size - 1,
        y = (2 * j + 1) / size - 1
      const d = x * x + y * y
      const curl = Math.sin(16 * x + 2 * Math.cos(y * 9)) * Math.cos(y * 19 - x * 7)
      const alpha = (Math.max(0, 1 - d) ** 3 * (0.76 + 0.21 * curl)) / (1 + 10 * d)
      rgba.set([255, 255, 255, Math.round(255 * alpha)], 4 * (j * size + i))
    }
  const texture = new T.DataTexture(rgba, size, size)
  texture.magFilter = texture.minFilter = T.LinearFilter
  texture.needsUpdate = true
  return texture
}

// A fixed budget regardless of the weapon, target count or run duration.
export function createEffects(scene, sound, ray, roomAt) {
  const flash = new T.PointLight(0xffb054, 0, 4.7, 2)
  const gas = new T.Sprite(
    new T.SpriteMaterial({
      map: gasMask(),
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    }),
  )
  const drift = new V()
  let age = 1,
    size = 0
  gas.visible = false
  scene.add(flash, gas)
  const temp = new T.Object3D()
  const color = new T.Color()
  function batch(shape, capacity, glow = false) {
    const colors = [],
      positions = shape.getAttribute('position')
    if (!shape.hasAttribute('color'))
      for (let i = 0; i < positions.count; i++) {
        const x = positions.getX(i),
          y = positions.getY(i),
          z = positions.getZ(i)
        const value = glow
          ? Math.max(0.045, 1 - z * z)
          : 0.18 + 0.82 * clamp01(0.38 + 0.53 * y - 0.43 * x + 0.1 * z)
        colors.push(value, value, value)
      }
    if (colors.length) shape.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    const mat = new T.MeshBasicMaterial({
      vertexColors: true,
      ...(glow
        ? { blending: T.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }
        : {}),
    })
    const mesh = new T.InstancedMesh(shape, mat, capacity)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled = false
    mesh.count = 0
    mesh.visible = false
    scene.add(mesh)
    const pool = Array.from({ length: capacity }, () => ({
      pos: new V(),
      dir: new V(),
      spin: new T.Quaternion(),
      size: new V(),
      life: 0,
    }))
    let cursor = 0,
      check = 0
    function add(pos, velocity, shade, life, w, h, d, kind = '') {
      const p = pool[cursor]
      cursor = (cursor + 1) % capacity
      p.pos.copy(pos)
      if (velocity) p.dir.copy(velocity)
      else p.dir.setScalar(0)
      p.size.set(w, h, d)
      p.spin.identity()
      p.shade = shade
      p.life = p.max = life
      p.kind = kind
      return p
    }
    function tick(dt) {
      let count = 0
      check -= dt
      for (const p of pool) {
        if (p.life <= 0) continue
        if (p.kind === 'hole' && check < 0) {
          const hit = ray(p.pos, p.dir, 0.016)
          if (!hit || hit.distance > 0.01) {
            p.life = 0
            continue
          }
        }
        p.life -= dt
        if (p.life <= 0) continue
        const brass = p.kind === 'brass'
        if (brass || p.kind === 'blood' || p.kind === 'chip') {
          p.dir.y -= dt * 9.1
          p.pos.addScaledVector(p.dir, dt)
          if (p.pos.y < 0.012) {
            if (brass && p.dir.y < -1.2) {
              const room = roomAt?.(p.pos.x, p.pos.z)
              const [friction, cue, volume] = bounce[room ? surface(room, p.pos.x, p.pos.z) : 'step']
              sound(cue, p.pos, volume * Math.min(1, -p.dir.y / 4))
              p.dir.multiplyScalar(friction)
              p.dir.y *= -0.68
              p.pos.y = 0.013
            } else if (brass) {
              p.pos.y = 0.007
              p.dir.setScalar(0)
              p.spin.setFromAxisAngle(axis, 1.57)
            } else {
              if (p.kind === 'blood' && p.size.x > 0.021) stain(p.pos, up, true)
              p.life = 0
              continue
            }
          }
          if (brass && p.pos.y > 0.01) {
            temp.rotation.set(p.life * 15, p.life * 9, p.life * 19)
            p.spin.copy(temp.quaternion)
          }
        }
        temp.position.copy(p.pos)
        temp.quaternion.copy(p.spin)
        const f = p.life / p.max
        temp.scale.copy(p.size).multiplyScalar(glow ? 1 : Math.min(1, f * 5))
        if (glow) {
          temp.scale.x *= f
          temp.scale.y *= f
        }
        temp.updateMatrix()
        mesh.setMatrixAt(count, temp.matrix)
        color.setHex(p.shade)
        mesh.setColorAt(count, color.multiplyScalar(glow ? f : 1))
        count++
      }
      if (check < 0) check = 0.16
      mesh.count = count
      mesh.visible = !!count
      if (count) {
        mesh.instanceMatrix.needsUpdate = true
        mesh.instanceColor.needsUpdate = true
      }
    }
    return {
      add,
      tick,
      dispose() {
        scene.remove(mesh)
        shape.dispose()
        mat.dispose()
        mesh.dispose()
      },
    }
  }
  function clamp01(x) {
    return Math.max(0, Math.min(1, x))
  }
  const drop = new T.IcosahedronGeometry(1)
  const verts = drop.getAttribute('position')
  for (let i = 0; i < verts.count; i++) {
    const z = verts.getZ(i),
      s = 0.71 - 0.35 * z
    verts.setXYZ(i, verts.getX(i) * s, verts.getY(i) * s, z)
  }
  const debris = batch(drop, 104)
  const profile = [
    [0, -0.5],
    [1, -0.5],
    [1, -0.45],
    [0.8, -0.43],
    [0.8, -0.38],
    [0.94, -0.37],
    [0.92, 0.5],
    [0.69, 0.5],
    [0.68, 0.21],
    [0, 0.2],
  ]
  const cases = batch(
    new T.LatheGeometry(
      profile.map((p) => new T.Vector2(...p)),
      9,
    ),
    18,
  )
  // The hole, bevel and splintered lip share one instanced, vertex-lit decal.
  const decal = new T.BufferGeometry()
  const coords = [0, 0, 0],
    shades = [0.007, 0.007, 0.007],
    triangles = []
  for (let j = 0; j < 16; j++) {
    const theta = (j * tau) / 16
    const rim = 0.74 + 0.32 * Math.sin(j * 2.7) ** 2 + (j % 5 === 1 ? 0.52 : 0)
    const light = 0.22 + 0.52 * Math.sin(j * 1.74) ** 2
    for (const [r, value] of [
      [0.36, 0.017],
      [0.51, light],
      [rim, light * 0.48],
    ]) {
      coords.push(Math.sin(theta) * r, 0, Math.cos(theta) * r)
      shades.push(value, value, value)
    }
    const a = j * 3 + 1,
      b = j === 15 ? 1 : a + 3
    triangles.push(0, a, b)
    for (let i = a, k = b; i < a + 2; i++, k++) triangles.push(i, i + 1, k, i + 1, k + 1, k)
  }
  decal.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
  decal.setAttribute('color', new T.Float32BufferAttribute(shades, 3))
  decal.setIndex(triangles)
  const marks = batch(decal, 80)
  const beams = batch(new T.OctahedronGeometry(1), 34, true)
  let ttl = 0,
    power = 0
  function tracer(a, b, c, radius, duration) {
    const dir = new V().subVectors(b, a)
    const p = beams.add(a.clone().lerp(b, 0.5), null, c, duration, radius, radius, dir.length() * 0.5)
    p.spin.setFromUnitVectors(axis, dir.normalize())
  }
  function stain(pos, normal, blood) {
    const pt = pos.clone().addScaledVector(normal, 0.004)
    if (pt.y < 0.022) pt.y = 0.005
    const n = blood ? 0.022 + Math.random() * 0.069 : 0.013
    const p = marks.add(
      pt,
      blood ? null : normal.clone().negate(),
      blood ? (Math.random() < 0.5 ? 0x750c0a : 0x630d0e) : 0xbf946a,
      blood ? 6 : 4,
      n,
      0.005,
      n * 0.86,
      blood ? 'stain' : 'hole',
    )
    p.spin.setFromUnitVectors(up, normal).multiply(temp.quaternion.setFromAxisAngle(up, random() * tau))
  }
  function spray(pos, dir, blood, n, normal, material = 'ricochet') {
    const soft = material === 'fabric'
    if (!blood && !soft && normal?.isVector3) stain(pos, normal, false)
    for (let i = 0; i < n; i++) {
      const v = dir.clone().multiplyScalar(blood ? random() * 2 : -1.16)
      v.x += random() * 3.4
      v.z += random() * 3.4
      v.y += random() * 3.8 + 1.4
      const r = Math.random() * (blood ? 0.022 : 0.013) + 0.003
      const shade = blood ? (i % 2 ? 0x940607 : 0xdf291b) : fragments[material][i % 2]
      if (soft) v.multiplyScalar(0.42)
      const p = debris.add(pos, v, shade, blood ? 0.86 : 0.34, r, r, r * 2.1, blood ? 'blood' : 'chip')
      p.spin.setFromUnitVectors(axis, v.normalize())
      if (!blood && material === 'ricochet' && i % 2)
        tracer(pos, pos.clone().addScaledVector(v, 0.13), 0xffba67, 0.007, 0.068)
    }
  }
  function eject(pos, dir, index, count) {
    const dumping = index === 1 || index === 2
    const side = dir.clone().cross(up).normalize()
    const origin = dumping ? pos.clone().addScaledVector(side, -0.09) : pos
    for (let i = 0; i < count; i++) {
      const v = side.clone().multiplyScalar(dumping ? -0.65 + random() : 2 + random())
      v.y += dumping ? random() * 0.7 : 1.42 + random()
      if (dumping) v.addScaledVector(dir, -0.43 + random())
      const shell = index === 2
      const hull = cases.add(
        origin,
        v,
        shell ? 0xb9290c : 0xffc250,
        1.6,
        0.006,
        shell ? 0.053 : 0.022,
        0.006,
        'brass',
      )
      hull.spin.setFromAxisAngle(axis, Math.random() * tau)
    }
  }
  function launch(pos, dir, flame, bio, index, scale = 1) {
    power = (flame ? 7 : bio ? 4 : index === 2 ? 15 : 8) * scale
    gas.position.copy(pos).addScaledVector(dir, 0.041 * scale)
    gas.material.rotation = random() * tau
    age = 0
    size = (index === 2 ? 0.42 : 0.31) * scale
    drift.copy(dir).multiplyScalar(0.45 * scale)
    drift.y += 0.4 * scale
    ttl = 0.083
    flash.intensity = power
    flash.color.setHex(bio ? 0xff2b16 : 0xffbc70)
    flash.position.copy(pos).addScaledVector(dir, -0.045 * scale)
    for (let i = 0; i < 8; i++) {
      const end = pos.clone().addScaledVector(dir, (0.09 + Math.random() * 0.14) * scale)
      const cone = (i < 3 ? 0.072 : 0.19) * scale
      end.x += random() * cone
      end.y += random() * cone
      end.z += random() * cone
      tracer(
        pos,
        end,
        bio ? 0xff4a34 : i % 2 ? 0xff941b : 0xffe495,
        (i < 3 ? 0.015 : 0.003 + Math.random() * 0.006) * scale,
        0.054 + Math.random() * 0.043,
      )
    }
  }
  const batches = [debris, cases, marks, beams]
  return {
    spray,
    tracer,
    eject,
    launch,
    tick(dt) {
      ttl = Math.max(0, ttl - dt)
      flash.intensity = power * (ttl / 0.083) ** 2
      age += dt
      gas.visible = age < 0.32
      if (gas.visible) {
        const glow = Math.max(0, 1 - age / 0.072)
        gas.position.addScaledVector(drift, dt)
        gas.scale.setScalar(size * (1 + age * 2))
        gas.material.color.setHex(0xaaa49e).lerp(flash.color, glow)
        gas.material.opacity = 2.6 * glow + 0.23 * (1 - age / 0.32)
        gas.material.rotation += dt * 1.7
      }
      for (const b of batches) b.tick(dt)
    },
    dispose() {
      scene.remove(flash, gas)
      gas.material.map.dispose()
      gas.material.dispose()
      flash.dispose()
      for (const b of batches) b.dispose()
    },
  }
}
