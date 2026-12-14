import * as T from './three.js';

import { ease, feedOffset } from './motion.js';
const V = T.Vector3,
  mix = T.MathUtils.lerp,
  clamp = T.MathUtils.clamp,
  tau = Math.PI * 2;
function add(parent, obj, x = 0, y = 0, z = 0) {
  obj.position.set(x, y, z);
  parent.add(obj);
  return obj;
}
function part(parent, geometry, material, ...position) {
  const o = add(parent, new T.Mesh(geometry, material), ...position);
  o.castShadow = o.receiveShadow = true;
  return o;
}
function paint(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'));
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
}

// Tileable, multiscale pits with occasional scored lines. Kept on material
// coordinates so that scale and polish travel with the deformed stock.
function surface(wood = false) {
  let seed = 7345;
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  return paint(512, 512, (c) => {
    c.fillStyle = '#c7c7c7';
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 13000; i++) {
      let radius = rand() ** 4 * 9 + 0.6,
        x = rand() * 512,
        y = rand() * 512;
      c.fillStyle = rand() > 0.42 ? 'rgba(20,18,14,.16)' : 'rgba(255,255,250,.52)';
      c.beginPath();
      c.ellipse(
        x,
        y,
        radius * (wood ? 0.22 : 1),
        radius * (wood ? 11 : 0.75),
        rand() * (wood ? 0.07 : 3),
        0,
        tau,
      );
      c.fill();
    }
    for (let i = 0; i < 440; i++) {
      c.strokeStyle = i % 2 ? '#28180752' : '#fff6df80';
      const x = rand() * 512,
        y = rand() * 512;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + (wood ? 3 : rand() * 60), y + (wood ? 120 : rand() * 18 - 10));
      c.stroke();
    }
  });
}

// Circumferential lofts, with square-to-round transitions for forged faces.
function loft(parent, mat, rings, exponent = 0.37, n = 24) {
  const p = [],
    uv = [],
    ix = [];
  const pow = (a) => Math.sign(a) * Math.pow(Math.abs(a), exponent);
  rings.forEach((row, k) => {
    const y = row[0],
      rx = row[1],
      rz = row[2] ?? rx,
      x = row[3] ?? 0,
      z = row[4] ?? 0;
    for (let j = 0; j <= n; j++) {
      let a = (tau * j) / n;
      p.push(x + rx * pow(Math.cos(a)), y, z + rz * pow(Math.sin(a)));
      uv.push(j / n, k / (rings.length - 1));
      let i = k * (n + 1) + j;
      if (k && j < n) ix.push(i - n - 1, i, i + 1, i - n - 1, i + 1, i - n);
    }
  });
  const a = (rings.length - 1) * (n + 1);
  for (let j = 1; j < n - 1; j++) ix.push(0, j, j + 1, a, a + j + 1, a + j);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  return part(parent, g, mat);
}
function tools(group, iron, wood, brass, edge, leather) {
  const models = {};
  for (const id of ['hammer', 'peen', 'sledge', 'round', 'file', 'buff', 'stamp']) {
    const o = (models[id] = add(group, new T.Group()));
    if (id === 'stamp') {
      loft(
        o,
        brass,
        [
          [0, 0.06],
          [0.02, 0.07],
          [0.04, 0.07],
          [0.055, 0.044],
          [0.28, 0.045],
          [0.31, 0.062],
          [0.325, 0.06],
        ],
        1,
      );
      loft(
        o,
        wood,
        [
          [0.32, 0.05],
          [0.36, 0.08],
          [0.52, 0.1],
          [0.56, 0.09],
          [0.58, 0.04],
        ],
        1,
      );
      continue;
    }
    if (id === 'buff') {
      // Stitched leather pad, backing plate and turned palm grip.
      loft(
        o,
        leather,
        [
          [0, 0.196, 0.104],
          [0.018, 0.217, 0.125],
          [0.064, 0.217, 0.125],
          [0.079, 0.205, 0.115],
        ],
        0.53,
      );
      loft(
        o,
        brass,
        [
          [0.072, 0.21, 0.119],
          [0.087, 0.214, 0.122],
          [0.106, 0.197, 0.105],
        ],
        0.53,
      );
      loft(
        o,
        wood,
        [
          [0.101, 0.195, 0.106],
          [0.132, 0.178, 0.098],
          [0.158, 0.092, 0.072],
          [0.205, 0.082, 0.069],
          [0.266, 0.158, 0.104],
          [0.298, 0.16, 0.104],
          [0.34, 0.13, 0.09],
          [0.356, 0.075, 0.046],
        ],
        0.88,
      );
      loft(
        o,
        brass,
        [
          [0.172, 0.091, 0.073],
          [0.194, 0.089, 0.073],
        ],
        0.88,
      );
      part(o, new T.SphereGeometry(0.032, 16, 10), brass, 0, 0.354, 0).scale.y = 0.3;
      continue;
    }
    if (id === 'file') {
      loft(o, edge, [
        [0, 0.318, 0.062],
        [0.013, 0.357, 0.082],
        [0.061, 0.36, 0.082],
        [0.073, 0.34, 0.072],
      ]);
      for (let i = 0; i < 23; i++) {
        const tooth = part(o, new T.BoxGeometry(0.009, 0.004, 0.145), iron, (i - 11) * 0.026, 0.073, 0);
        tooth.rotation.y = -0.4;
      }
      const ferrule = loft(
        o,
        brass,
        [
          [0, 0.055],
          [0.014, 0.062],
          [0.11, 0.059],
          [0.123, 0.068],
          [0.142, 0.066],
        ],
        0.92,
      );
      ferrule.rotation.z = -1.35;
      ferrule.position.set(0.31, 0.06, 0);
      const handle = loft(
        o,
        wood,
        [
          [0, 0.044],
          [0.1, 0.053],
          [0.13, 0.052],
          [0.23, 0.072],
          [0.5, 0.082],
          [0.54, 0.065],
          [0.55, 0.045],
        ],
        0.82,
      );
      handle.rotation.z = -1.35;
      handle.position.copy(ferrule.position);
      continue;
    }
    const peen = id === 'peen',
      round = id === 'round',
      heavy = id === 'sledge';
    const base = round
      ? [
          [0, 0.022],
          [0.01, 0.052],
          [0.037, 0.088],
          [0.063, 0.103],
          [0.078, 0.107],
        ]
      : peen
        ? [
            [0, 0.016, 0.1],
            [0.014, 0.027, 0.12],
            [0.08, 0.058, 0.119],
          ]
        : [
            [0, 0.102],
            [0.01, 0.122],
            [0.035, 0.122],
            [0.055, 0.116],
          ];
    const [bottom, x, z = x] = base.at(-1);
    loft(o, edge, base, round ? 1 : 0.36);
    // Upset poll and a leather whip binding under the ferrule.
    loft(o, edge, [
      [0.46, heavy ? 0.125 : 0.045, 0.111],
      [0.477, heavy ? 0.125 : 0.039, 0.109],
      [0.484, heavy ? 0.116 : 0.032, 0.099],
    ]);
    const fillet = loft(
      o,
      leather,
      [
        [0.21, 0.054, 0.069],
        [0.23, 0.057, 0.071],
        [0.27, 0.053, 0.069],
        [0.28, 0.05, 0.065],
      ],
      0.76,
    );
    fillet.position.y = 0.244;
    fillet.rotation.x = Math.PI / 2;
    loft(o, iron, [
      [bottom, x, z],
      [0.129, 0.096, 0.102],
      [0.173, 0.111, 0.121],
      [0.193, 0.124, 0.131],
      [0.29, 0.124, 0.131],
      [0.326, 0.112, 0.12],
      [0.366, 0.098, 0.107],
      [0.415, heavy ? 0.125 : 0.077, 0.117],
      [0.46, heavy ? 0.125 : 0.045, 0.111],
      [0.472, heavy ? 0.11 : 0.036, 0.1],
    ]);
    const h = loft(
      o,
      wood,
      [
        [-0.148, 0.043, 0.063],
        [-0.127, 0.054, 0.078],
        [0.139, 0.058, 0.074],
        [0.18, 0.056, 0.072],
        [0.23, 0.048, 0.061],
        [0.57, 0.047, 0.06],
        [1.29, 0.058, 0.071],
        [1.35, 0.071, 0.081],
        [1.38, 0.056, 0.067],
      ],
      0.76,
    );
    h.position.y = 0.244;
    h.rotation.x = Math.PI / 2;
    const ferrule = loft(
      o,
      brass,
      [
        [0.137, 0.059, 0.079],
        [0.148, 0.06, 0.078],
        [0.2, 0.058, 0.073],
        [0.21, 0.053, 0.069],
      ],
      0.76,
    );
    ferrule.position.y = 0.244;
    ferrule.rotation.x = Math.PI / 2;
    const wrap = loft(
      o,
      leather,
      [
        [0.73, 0.057, 0.069],
        [0.75, 0.06, 0.071],
        [1.28, 0.067, 0.079],
        [1.29, 0.065, 0.078],
      ],
      0.82,
    );
    wrap.position.y = 0.244;
    wrap.rotation.x = Math.PI / 2;
    o.rotation.y = 0.87;
    if (heavy) o.scale.set(1.45, 1.31, 1.36);
  }
  return models;
}

function stockMaterial(pits) {
  const material = new T.MeshStandardMaterial({
    color: 0xffffff,
    metalness: 0.66,
    roughness: 0.6,
    bumpMap: pits,
    bumpScale: 0.012,
    side: T.DoubleSide,
  });
  material.onBeforeCompile = (s) => {
    s.vertexShader =
      'attribute vec4 temper; varying vec4 vTemper; varying vec2 vStock;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvTemper=temper;vStock=uv;');
    s.fragmentShader =
      'varying vec4 vTemper; varying vec2 vStock;\n' +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
        float pits=texture2D(bumpMap, vStock).r;
        float oxide=vTemper.y, sheen=vTemper.z;
        float fleck= smoothstep(.3,.76,pits);
        float flake=1.-oxide*(1.-fleck)*.94;
        float crack=1.-vTemper.w*(1.-smoothstep(.31,.57,pits))*.95;
        diffuseColor.rgb*=mix(.18+fleck*.79,.92+.26*fleck,sheen)*flake*crack;
        float t=vTemper.x+95.*(pits-.72);
        float furnace=smoothstep(490.,820.,t);
        float plate=texture2D(bumpMap, vStock*.38+vec2(.85,.1)).r;
        float scab=mix(1.,smoothstep(.33,.72,.35*pits+.65*plate),clamp(oxide+.31,0.,.98));
        diffuseColor.rgb*=mix(1.,.045,furnace);
        vec3 stockGlow=vec3(.36*smoothstep(400.,710.,t)+1.81*smoothstep(600.,980.,t)+1.8*smoothstep(945.,1250.,t),
           .113*smoothstep(640.,965.,t)+1.28*smoothstep(930.,1370.,t),
           .006*smoothstep(830.,1080.,t)+.34*smoothstep(1110.,1440.,t));
        totalEmissiveRadiance+=stockGlow*flake*crack*(.44+.75*fleck)*scab*scab;
      `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          'float roughnessFactor=clamp(.68+oxide*.2-.36*sheen-.19*pits+.14*furnace,.12,1.);',
        )
        .replace(
          '#include <metalnessmap_fragment>',
          'float metalnessFactor=clamp(.56+.24*sheen-.35*oxide-.53*furnace,.04,.93);',
        );
  };
  return material;
}

// Cross-section contour in viewer coordinates: top face first, then the
// front lip and sole. Subdivided top permits uneven hammer marks.
const ring = [
  [-0.89, 1],
  [-0.67, 1],
  [-0.33, 1],
  [0, 1],
  [0.33, 1],
  [0.67, 1],
  [0.89, 1],
  [0.97, 0.96],
  [1, 0.85],
  [1, 0.14],
  [0.96, 0.04],
  [0.87, 0],
  [-0.87, 0],
  [-0.96, 0.04],
  [-1, 0.14],
  [-1, 0.85],
  [-0.97, 0.96],
];
function allocate(g, n) {
  const indices = [],
    N = ring.length;
  for (let i = 0; i < n - 1; i++)
    for (let j = 0; j < N; j++) {
      const a = i * N + j,
        b = i * N + ((j + 1) % N);
      indices.push(a, b, a + N, b, b + N, a + N);
    }
  const k = (n - 1) * N;
  for (let j = 1; j < N - 1; j++) indices.push(0, j + 1, j, k, k + j, k + j + 1);
  for (const [name, count] of [
    ['position', 3],
    ['uv', 2],
    ['temper', 4],
  ])
    g.setAttribute(
      name,
      new T.BufferAttribute(new Float32Array(N * n * count), count).setUsage(T.DynamicDrawUsage),
    );
  g.setIndex(indices);
}
function frame(s, scale, flip) {
  const sign = flip ? -1 : 1;
  const c = Math.cos(s.theta),
    d = Math.sin(s.theta) * sign;
  return {
    x: s.x * scale,
    z: s.z * scale * sign,
    c,
    d,
    w: s.w * scale * 0.71,
    h: s.h * scale * 1.44,
    skew: s.skew * sign,
    cup: s.cup ?? 0,
  };
}
function surfacePoint(f, v) {
  return new V(
    f.x - f.d * f.w * v,
    f.h * (1 + v * f.skew + (v * v - 1 / 3) * f.cup) + 0.005,
    f.z + f.c * f.w * v,
  );
}
function interpolate(frames, u) {
  const i = clamp(u, 0, 1) * (frames.length - 1),
    a = frames[Math.floor(i)],
    b = frames[Math.ceil(i)];
  const f = {};
  for (const key in a) f[key] = mix(a[key], b[key], i % 1);
  return f;
}
function sculpt(g, m, frames) {
  if (g.attributes.position?.count !== frames.length * ring.length) allocate(g, frames.length);
  const { position, uv, temper } = g.attributes;
  let k = 0;
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i],
      s = m.sections[i];
    for (let j = 0; j < ring.length; j++, k++) {
      let [v, h] = ring[j];
      const noise = Math.sin(i * 128.33 + j * 7.134) * Math.cos(i * 17.13 + j * 27.201);
      const rough = (s.rough ?? 0.5) * (1 - s.polish * 0.84) + 0.9 * s.damage;
      const off = v * f.w * (1 + noise * 0.027 * rough);
      position.setXYZ(
        k,
        f.x - f.d * off,
        0.003 + h * f.h * (1 + v * f.skew + (v * v - 1 / 3) * f.cup + noise * 0.06 * rough),
        f.z + f.c * off,
      );
      uv.setXY(k, (i / (frames.length - 1)) * 2.2, 0.42 * v + 0.37 * h);
      temper.setXYZW(k, s.t, s.scale, s.polish, s.damage);
    }
  }
  position.needsUpdate = uv.needsUpdate = temper.needsUpdate = true;
  g.computeVertexNormals();
  g.computeBoundingSphere();
}

function impactPool(scene) {
  const limit = 160,
    g = new T.BufferGeometry();
  const pos = new T.BufferAttribute(new Float32Array(limit * 6), 3);
  const rgb = new T.BufferAttribute(new Float32Array(limit * 6), 3);
  g.setAttribute('position', pos);
  g.setAttribute('color', rgb);
  const sparks = add(
    scene,
    new T.LineSegments(
      g,
      new T.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    ),
  );
  sparks.frustumCulled = false;
  const chip = add(
    scene,
    new T.InstancedMesh(
      new T.OctahedronGeometry(1),
      new T.MeshStandardMaterial({ color: 0x494641, roughness: 0.86 }),
      limit,
    ),
  );
  const silver = new T.Color(5, 5, 5),
    oxide = new T.Color(1, 1, 1);
  chip.frustumCulled = false;
  chip.count = 0;
  const probe = new T.Object3D(),
    particles = [];
  const flash = add(scene, new T.PointLight(0xff7535, 0, 2));
  function emit(point, time, temp, power, tool, fx) {
    if (tool === 'buff') return;
    const file = tool === 'file',
      heat = file ? 0 : clamp((temp - 470) / 610, 0, 1);
    flash.position.copy(point);
    flash.position.y += 0.15;
    flash.intensity = fx * power * heat * 1.2;
    for (let i = 0; i < fx * (file ? 3 : 4 + power * (7 + heat * 39)); i++) {
      const azimuth = Math.random() * tau,
        speed = file ? 0.4 + Math.random() * 0.57 : 0.48 + Math.random() * (1.3 + power * 4.1);
      particles.push({
        t: time - 0.017,
        p: point.clone(),
        hot: Math.random() < heat * 0.85,
        vx: speed * Math.cos(azimuth),
        vz: speed * Math.sin(azimuth),
        file,
        vy: file ? 0.24 + Math.random() * 0.32 : 0.4 + Math.random() * 3.18 * power,
        life: file ? 0.21 : 0.24 + Math.random() * 0.67,
        r: 0.004 + 0.009 * Math.random(),
      });
    }
    if (particles.length > limit) particles.splice(0, particles.length - limit);
  }
  function tick(now, dt) {
    flash.intensity *= Math.exp(-dt * 33);
    let j = 0,
      k = 0;
    for (let i = particles.length - 1; i >= 0; i--) {
      const b = particles[i],
        t = now - b.t;
      if (t > b.life) {
        particles.splice(i, 1);
        continue;
      }
      const x = b.p.x + t * b.vx,
        z = b.p.z + t * b.vz;
      let y = b.p.y + t * (b.vy - 7 * t);
      if (y < b.p.y - 0.2) y = b.p.y - 0.2 + (b.p.y - 0.2 - y) * 0.13;
      const f = 1 - t / b.life;
      if (b.hot) {
        pos.setXYZ(j, x, y, z);
        rgb.setXYZ(j++, 6 * f, 2.8 * f * f, 0.5 * f ** 4);
        pos.setXYZ(j, x - b.vx * 0.036 * f, y - (b.vy - 14 * t) * 0.036 * f, z - b.vz * 0.036 * f);
        rgb.setXYZ(j++, 0.75 * f, 0.087 * f, 0.002);
      } else {
        probe.position.set(x, y, z);
        probe.rotation.set(50 * t + x, 28 * t, 14 * t + x);
        probe.scale.set(b.file ? 3 : 1.8, 0.48, 1).multiplyScalar(b.r * f);
        probe.updateMatrix();
        chip.setColorAt(k, b.file ? silver : oxide);
        chip.setMatrixAt(k++, probe.matrix);
      }
    }
    g.setDrawRange(0, j);
    pos.needsUpdate = rgb.needsUpdate = true;
    chip.count = k;
    if (chip.instanceColor) chip.instanceColor.needsUpdate = true;
    chip.instanceMatrix.needsUpdate = true;
  }
  return { tick, emit };
}

export function createSmith(scene) {
  const carriage = add(scene, new T.Group()),
    group = add(carriage, new T.Group()),
    pits = surface(),
    grain = surface(true);
  const mat = (color, roughness, metalness, map = pits) =>
    new T.MeshStandardMaterial({ color, roughness, metalness, map, bumpMap: map, bumpScale: 0.009 });
  const wood = mat(0xcd8651, 0.63, 0.04, grain),
    iron = mat(0x85868b, 0.48, 0.55),
    brass = mat(0xf8b95f, 0.32, 0.66),
    edge = mat(0xe0e2dc, 0.32, 0.72),
    leather = mat(0x914c30, 0.85, 0.07);
  const geo = new T.BufferGeometry(),
    mesh = part(group, geo, stockMaterial(pits));
  const equipment = add(group, new T.Group());
  equipment.rotation.order = 'YXZ';
  const models = tools(equipment, iron, wood, brass, edge, leather);
  const jaws = add(group, new T.Group());
  for (const d of [-1, 1]) {
    const jaw = loft(jaws, iron, [
      [-1.85, 0.034, 0.044, 0, d * -0.26],
      [-1.78, 0.029, 0.037, 0, d * -0.25],
      [-0.68, 0.03, 0.042, 0, d * -0.043],
      [-0.47, 0.045, 0.048, 0, d * -0.009],
      [-0.415, 0.064, 0.076],
      [-0.34, 0.042, 0.054, 0, d * 0.037],
      [-0.2, 0.041, 0.055, 0, d * 0.115],
      [-0.078, 0.034, 0.057, 0, d * 0.147],
      [-0.035, 0.035, 0.066, 0, d * 0.155],
      [0.053, 0.031, 0.074, 0, d * 0.151],
      [0.102, 0.022, 0.068, 0, d * 0.146],
    ]);
    jaw.rotation.z = -Math.PI / 2;
  }
  loft(
    jaws,
    edge,
    [
      [-0.074, 0.051],
      [-0.07, 0.066],
      [0.073, 0.066],
      [0.087, 0.052],
    ],
    1,
  ).position.x = -0.415;
  const ornament = add(group, new T.Group());
  for (const d of [-1, 1]) {
    const p = loft(
      ornament,
      brass,
      [
        [-0.017, 0.031],
        [-0.009, 0.044],
        [0.012, 0.044],
        [0.023, 0.036],
        [0.029, 0.019],
      ],
      1,
    );
    p.position.x = d * 0.061;
  }
  const grip = loft(ornament, wood, [
    [-0.77, 0.045, 0.077],
    [-0.754, 0.071, 0.085],
    [-0.67, 0.078, 0.105],
    [-0.48, 0.064, 0.092],
    [-0.34, 0.058, 0.086],
    [-0.26, 0.072, 0.094],
    [-0.22, 0.08, 0.091],
    [0.013, 0.071, 0.087],
    [0.075, 0.057, 0.078],
  ]);
  grip.rotation.z = -Math.PI / 2;
  grip.position.y = 0.018;
  const collar = loft(ornament, brass, [
    [-0.104, 0.083, 0.098],
    [-0.094, 0.089, 0.105],
    [-0.077, 0.089, 0.105],
    [-0.068, 0.083, 0.098],
  ]);
  collar.rotation.z = -Math.PI / 2;
  collar.position.y = 0.018;
  collar.position.x = -0.123;

  const brand = paint(128, 128, (c) => {
    c.strokeStyle = '#180e06';
    c.lineWidth = 12;
    c.beginPath();
    c.moveTo(64, 8);
    c.lineTo(118, 64);
    c.lineTo(64, 119);
    c.lineTo(10, 64);
    c.closePath();
    c.stroke();
    c.beginPath();
    c.moveTo(64, 34);
    c.lineTo(64, 94);
    c.moveTo(33, 64);
    c.lineTo(95, 64);
    c.stroke();
  });
  const brands = add(
    group,
    new T.InstancedMesh(
      new T.PlaneGeometry(0.125, 0.125),
      new T.MeshBasicMaterial({ map: brand, transparent: true, depthWrite: false, side: T.DoubleSide }),
      64,
    ),
  );
  brands.frustumCulled = false;
  brands.count = 0;
  const probe = new T.Object3D();
  const glow = paint(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, '#fff');
    g.addColorStop(0.31, '#ffffff6a');
    g.addColorStop(1, '#ffffff00');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  });
  // A soft contact footprint, carried along the deformed centerline.
  // It still grounds the work on phones that disable shadow maps.
  const footprint = add(
    group,
    new T.InstancedMesh(
      new T.PlaneGeometry(1, 1),
      new T.MeshBasicMaterial({
        color: 0x150907,
        transparent: true,
        map: glow,
        opacity: 0.38,
        depthWrite: false,
        side: T.DoubleSide,
      }),
      41,
    ),
  );
  footprint.frustumCulled = false;
  const halos = Array.from({ length: 11 }, () =>
    add(
      group,
      new T.Sprite(
        new T.SpriteMaterial({
          map: glow,
          color: 0xff620d,
          transparent: true,
          blending: T.AdditiveBlending,
          depthWrite: false,
        }),
      ),
    ),
  );
  const light = add(group, new T.PointLight(0xff5310, 0, 2.2, 1.55));
  const aim = part(
    group,
    new T.RingGeometry(0.055, 0.063, 42),
    new T.MeshBasicMaterial({
      color: 0xffefd7,
      side: T.DoubleSide,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      opacity: 0.91,
    }),
  );
  aim.castShadow = aim.receiveShadow = false;
  aim.renderOrder = 10;
  const outline = part(
    aim,
    new T.RingGeometry(0.063, 0.071, 42),
    new T.MeshBasicMaterial({
      color: 0x271108,
      side: T.DoubleSide,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      opacity: 0.88,
    }),
  );
  outline.castShadow = outline.receiveShadow = false;
  outline.renderOrder = 11;
  const pool = impactPool(scene);
  let frames = [],
    last = 0,
    action = null,
    rub = null,
    bearing = 0.5,
    previousTool,
    swap = 0,
    lastMotion = -1;
  const ptOnAnvil = new V();
  const contactShade = part(
    group,
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({ color: 0x211008, map: glow, transparent: true, depthWrite: false }),
  );
  contactShade.castShadow = contactShade.receiveShadow = false;
  const gleam = add(
    group,
    new T.Sprite(
      new T.SpriteMaterial({
        map: glow,
        color: 0xffedc8,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    ),
  );
  const feedStart = new V(),
    hover = new V(),
    from = new V();

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function pick(raycaster) {
    if (!frames.length) return null;
    group.updateWorldMatrix(true, true);
    const ray = raycaster.ray.clone().applyMatrix4(group.matrixWorld.clone().invert());
    let nearest = Infinity,
      answer = null;
    const p = new V();
    for (let i = 0; i < frames.length - 1; i++) {
      const f = frames[i],
        next = frames[i + 1];
      const a = next.x - f.x,
        b = next.z - f.z;
      if (Math.abs(ray.direction.y) < 1e-6) continue;
      const dist = (f.h - ray.origin.y) / ray.direction.y;
      if (dist < 0) continue;
      ray.at(dist, p);
      const t = clamp(((p.x - f.x) * a + (p.z - f.z) * b) / Math.max(1e-6, a * a + b * b), 0, 1);
      const x = p.x - (f.x + t * a),
        z = p.z - (f.z + t * b),
        w = mix(f.w, next.w, t);
      const radial = Math.hypot(x, z);
      const v = clamp((-f.d * x + f.c * z) / w, -1, 1);
      if (radial < nearest && radial < w + 0.115) {
        nearest = radial;
        answer = { u: (i + t) / (frames.length - 1), v };
      }
    }
    return answer;
  }
  function strike(u, v, power, callback, id, support) {
    if (action && !action.done) return false;
    const horn = support !== 'face';
    const reach = horn ? Math.abs(u - bearing) : 0;
    feedStart.copy(group.position);
    from.copy(equipment.position);
    action = {
      u,
      v,
      power,
      callback,
      id,
      horn,
      done: false,
      start: last,
      duration: reduced
        ? 0.052
        : (id === 'stamp' ? 0.135 : id === 'sledge' ? 0.17 : 0.112) + (horn ? 0.072 + reach * 0.16 : 0),
    };
    return true;
  }
  function update(m, time, opts) {
    const dt = clamp(time - last, 0, 0.25);
    last = time;

    pool.tick(time, dt);
    group.visible = !!m;
    if (!m) {
      action = rub = null;
      group.position.set(0, 0, 0);
      light.intensity = 0;
      return;
    }
    const { station, flip = false, fx = 1, charge = 0, fitting } = opts;
    const horn = station === 'anvil' && opts.support !== 'face';
    if (
      action?.done &&
      (time - action.hit > 0.35 || action.id !== opts.tool || horn !== action.horn || opts.moving)
    )
      action = null;
    if (!horn || opts.changing) bearing = 0.5;
    if (opts.stroke) {
      if (rub !== opts.stroke) {
        opts.stroke.origin = equipment.position.clone();
        opts.stroke.startAngle = equipment.rotation.y;
      }
      rub = opts.stroke;
      const samples = [];
      rub.advance(time, (p, power) => samples.push({ p, power }), reduced);
      for (const { p, power } of samples) {
        const pt = surfacePoint(interpolate(frames, p.u), p.v);
        pool.emit(group.localToWorld(pt), time, 20, power, rub.id, fx);
        rub.contact(p, power, rub.tap ? 1 : rub.speed, rub.direction);
      }
      if (rub.done) rub.release();
    }
    if (
      rub &&
      (rub.cancelled ||
        rub.id !== opts.tool ||
        time - rub.hit > 0.48 ||
        station !== 'bench' ||
        (opts.moving && rub.done))
    )
      rub = null;
    const makeFrames = () => m.sections.map((s) => frame(s, 2.55 / m.initialLength, flip));
    frames = makeFrames();
    const progress = action ? clamp((time - action.start) / action.duration, 0, 1) : 0;
    const align = () => {
      if (!horn) {
        group.position.set(0, 0, 0);
        return;
      }
      const feeding = action?.horn && !action.done;
      const f = interpolate(frames, feeding ? action.u : bearing);
      const off = feedOffset(f, feedStart, feeding ? progress : 1);
      group.position.set(off.x, feeding && !reduced ? 0.057 * Math.sin(Math.PI * progress) : 0, off.z);
    };
    align();
    if (action && progress >= 1 && !action.done) {
      action.done = true;
      action.hit = time;
      const { u, v, power, id, callback } = action;
      const s = m.sections[Math.round(u * (m.sections.length - 1))];
      const pt = surfacePoint(interpolate(frames, u), v);
      pool.emit(group.localToWorld(pt), time, s.t, power, id, fx);
      if (horn) {
        bearing = u;
        action.before = frames;
      }
      callback();
      frames = makeFrames();
    }
    if (action?.before && !reduced && time - action.hit < 0.145) {
      // Keep some flex in the free ends after the hammer has seated.
      const phase = (time - action.hit) / 0.145;
      const amount = 1 - 0.62 * (1 - phase) ** 2 * Math.cos(phase * 5.6);
      frames.forEach((f, i) => {
        for (const key of ['x', 'z', 'c', 'd']) f[key] = mix(action.before[i][key], f[key], amount);
      });
    }
    align();
    sculpt(geo, m, frames);
    mesh.material.color.set(
      m.material === 'copper' ? 0xeb894f : m.material === 'steel' ? 0xd1d8dd : 0xa8a5a2,
    );
    footprint.visible = !opts.moving && (station === 'anvil' || station === 'bench');
    if (footprint.visible) {
      footprint.count = 0;
      for (const f of frames) {
        const world = ptOnAnvil.set(f.x, 0, f.z).add(group.position).add(carriage.position);
        const crown = horn && Math.abs(world.x + 2.1) < 0.19 && Math.abs(world.z) < 0.065;
        if (station === 'anvil' && !crown && (Math.abs(world.z) > 0.61 || world.x < -1.64 || world.x > 1.98))
          continue;
        probe.rotation.set(-Math.PI / 2, -Math.atan2(f.d, f.c), 0, 'YXZ');
        probe.position.set(f.x, 0.001, f.z);
        probe.scale.set(0.36, f.w * 2.6 + 0.14, 1);
        probe.updateMatrix();
        footprint.setMatrixAt(footprint.count++, probe.matrix);
      }
      footprint.instanceMatrix.needsUpdate = true;
    }
    const heatPoint = new V(),
      pt = new V();
    let weight = 0;
    halos.forEach((halo, i) => {
      const k = Math.round((i * (frames.length - 1)) / (halos.length - 1)),
        f = frames[k],
        s = m.sections[k];
      const heat = clamp((s.t - 465) / 700, 0, 1) ** 2;
      halo.position.set(f.x, f.h * 0.84, f.z);
      halo.material.opacity = heat * 0.18 * fx;
      halo.scale.setScalar(0.62 + f.w * 2.25);
      halo.visible = halo.material.opacity > 0.001;
      heatPoint.addScaledVector(pt.set(f.x, f.h + 0.145, f.z), heat);
      weight += heat;
    });
    light.intensity = 0.16 * weight;
    light.position.copy(heatPoint).divideScalar(weight || 1);
    const start = frames[0];
    jaws.visible = ['fire', 'water', 'anvil'].includes(station);
    jaws.scale.set(1, 1, clamp(start.w / 0.117, 0.54, 3.2));
    jaws.position.set(start.x, start.h * 0.5, start.z);
    jaws.rotation.y = -Math.atan2(start.d, start.c);
    ornament.visible = !!fitting;
    grip.visible = collar.visible = fitting === 'wood';
    const loc = interpolate(frames, fitting === 'wood' ? 0.06 : 0.12);
    ornament.position.copy(surfacePoint(loc, 0));
    ornament.rotation.y = -Math.atan2(loc.d, loc.c);
    for (let i = 0; i < 2; i++) ornament.children[i].position.y = fitting === 'wood' ? 0.096 : 0;
    brands.count = 0;
    for (const b of m.stamps) {
      if (!!b.flip !== !!flip) continue;
      const f = interpolate(frames, b.u);
      probe.position.copy(surfacePoint(f, b.v * (flip ? -1 : 1)));
      probe.position.y += 0.007;
      probe.rotation.set(-Math.PI / 2 - Math.atan2(f.skew * f.h, f.w), -Math.atan2(f.d, f.c), 0, 'YXZ');
      probe.scale.setScalar(Math.min(1, f.w * 10));
      probe.updateMatrix();
      brands.setMatrixAt(brands.count++, probe.matrix);
    }
    brands.instanceMatrix.needsUpdate = true;
    const id = action?.id || opts.tool || 'hammer',
      file = id === 'file',
      finish = file || id === 'buff',
      seal = id === 'stamp';
    if (id !== previousTool) {
      swap = time;
      previousTool = id;
    }
    equipment.visible = ['anvil', 'bench'].includes(station) && !opts.turning;
    for (const [name, obj] of Object.entries(models)) obj.visible = name === id;
    const target = action || rub?.point || opts.aim;
    const retreat = rub?.done ? ease((time - rub.hit - (rub.tap ? 0.21 : 0.105)) / 0.33) : 0;
    const f = interpolate(frames, mix(target?.u ?? 0.79, opts.aim?.u ?? 0.79, retreat));
    const contact = surfacePoint(f, mix(target?.v ?? 0, opts.aim?.v ?? 0, retreat));
    aim.visible = !!(equipment.visible && opts.aim && !action && !rub);
    aim.position.copy(contact);
    aim.rotation.x = -Math.PI / 2;
    const arriving = reduced || action || rub ? 0 : 1 - ease((time - swap) / 0.23);
    const rest = finish ? 0.31 : seal ? 0.39 : 0.58;
    let lift = rest + charge * (seal ? 0.14 : 0.39),
      tilt = seal ? 0 : 0.32 + charge * 0.21,
      offset = finish ? 0.18 : 0.24;
    let slide = 0,
      across = 0,
      angle = 0,
      pressure = 0;
    if (finish) {
      const release = rub?.done ? time - rub.hit : 0;
      const out = rub?.done ? ease((release - (rub.tap ? 0.105 : 0.018)) / 0.19) : 0;
      pressure = (rub?.down || 0) * (1 - out);
      lift = rest * (1 - pressure);
      offset *= 1 - pressure;
      if (!reduced) lift += 0.115 * Math.sin(Math.PI * retreat);
      tilt = 0.19 * (1 - pressure);
      angle = -Math.atan2(f.d, f.c) - (file ? 0.21 : 0.31) * (1 - pressure) - 0.12;
      if (rub && !reduced) {
        const cycle = (rub.travel * tau) / 0.22 + (rub.tap ? ease(release / 0.22) * tau : 0);
        if (file) {
          slide = (rub.tap ? 0.148 * Math.cos(cycle * 0.5) : -0.031 * rub.direction * rub.speed) * pressure;
          tilt += pressure * (rub.direction > 0 ? 0.044 : 0.008);
        } else {
          slide = 0.069 * Math.cos(cycle) * pressure;
          across = 0.042 * Math.sin(cycle) * pressure;
          angle += 0.21 * Math.sin(cycle) * pressure;
        }
      }
    } else if (action) {
      const t = time - action.hit;
      const rise = seal ? ease((t - 0.091) / 0.2) : 1 - (1 - clamp(t / 0.212, 0, 1)) ** 2;
      const fall = 1 - progress * progress;
      const amt = action.done ? rise : fall;
      lift = amt * (action.done ? rest : rest + action.power * (seal ? 0.14 : 0.39));
      if (action.done && !seal && !reduced) lift += 0.084 * Math.sin(tau * clamp(t / 0.212, 0, 1));
      tilt *= amt;
      offset *= seal ? (action.done ? ease((t - 0.15) / 0.16) : 1 - ease(progress * 2.3)) : amt;
      if (seal) angle = (action.done ? -0.15 : 0.15) * amt;
      if (horn && !reduced) angle = (opts.support === 'horn' ? -1 : 1) * 0.23 * amt;
    }
    // A broad die must touch the proudest point beneath it rather than
    // punching through a thicker neighbour on a previous asymmetric blow.
    if ((action || rub) && lift < 0.28) {
      const r = finish
        ? file
          ? 0.3
          : 0.17
        : id === 'sledge'
          ? 0.172
          : id === 'round'
            ? 0.047
            : id === 'stamp'
              ? 0.059
              : id === 'peen'
                ? 0.07
                : 0.116;
      for (const section of frames) {
        const x = contact.x - section.x,
          z = contact.z - section.z;
        const along = section.c * x + section.d * z;
        if (Math.abs(along) > r + 0.025) continue;
        const across = section.c * z - section.d * x;
        for (let j = -1; j <= 1; j++) {
          const v = clamp((across + j * r) / section.w, -0.94, 0.94);
          contact.y = Math.max(contact.y, surfacePoint(section, v).y);
        }
      }
    }
    contactShade.visible = equipment.visible && lift < 0.26;
    contactShade.position.copy(contact);
    contactShade.position.y += 0.002;
    contactShade.scale.set(finish ? (file ? 1.16 : 0.84) : 0.36, finish ? 0.51 : 0.3, 1);
    contactShade.rotation.set(-Math.PI / 2, angle, 0, 'YXZ');
    contactShade.material.opacity = 0.92 * clamp(1 - lift / 0.26, 0, 1);
    gleam.visible = equipment.visible && id === 'buff' && pressure > 0 && !reduced;
    gleam.position.copy(contact).addScaledVector(hover.set(f.c, 0, f.d), -0.21);
    gleam.scale.set(0.28, 0.085, 1);
    gleam.material.opacity = pressure * fx * 0.63 * (rub?.speed || 0);
    equipment.position.copy(contact);
    equipment.position.x += offset + slide * f.c - across * f.d + arriving * 0.25;
    equipment.position.y += lift + arriving * 0.45;
    equipment.position.z += offset * 0.36 + slide * f.d + across * f.c;
    if (rub && rub.intro < 1) {
      equipment.position.lerp(rub.origin, 1 - rub.intro);
      equipment.position.y += 0.15 * Math.sin(Math.PI * rub.intro);
      angle = mix(rub.startAngle, angle, rub.intro);
    }
    if (action && !action.done && !reduced) {
      const delta = 1 - ease(progress * (seal ? 2.4 : 1.32));
      equipment.position.x = mix(equipment.position.x, from.x, delta);
      equipment.position.z = mix(equipment.position.z, from.z, delta);
    }
    if (!action && !rub && !reduced && equipment.visible && !opts.moving) {
      hover.copy(equipment.position);
      equipment.position.lerpVectors(from, hover, 1 - Math.exp(-dt * 19));
    }
    if (action || rub || arriving || equipment.position.distanceToSquared(from) > 0.00005) lastMotion = time;
    if (!action || action.done) from.copy(equipment.position);
    equipment.rotation.set(tilt * 0.65, angle, (finish ? 0.36 : -0.72) * tilt, 'YXZ');
  }
  return {
    group: carriage,
    feed: group.position,
    moving: () => last - lastMotion < 0.06,
    mesh,
    update,
    strike,
    pick,
  };
}
