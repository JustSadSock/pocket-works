import * as T from './three.js';

// The master works between warm raking coals at his left and a high north window.
// All distances in shop units. Static solids are baked per material at load.
export function createWorkshop(scene, renderer, software) {
  let seed = 197838;
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296,
    tau = Math.PI * 2,
    V = T.Vector3,
    C = T.Color,
    material = (color, roughness = 0.8, metalness = 0, map = null, extra = {}) =>
      software
        ? new T.MeshPhongMaterial({
            color,
            map,
            shininess: 5 + 58 * (1 - roughness),
            specular: new C().setScalar(0.028 + 0.25 * metalness),
            ...Object.fromEntries(Object.entries(extra).filter(([k]) => k !== 'roughnessMap')),
          })
        : new T.MeshStandardMaterial({ color, roughness, metalness, map, ...extra });
  function canvas(n) {
    const c = document.createElement('canvas');
    c.width = c.height = n;
    return c.getContext('2d');
  }
  function texture(ctx) {
    const t = new T.CanvasTexture(ctx.canvas);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    return t;
  }
  // Multiscale, periodic mineral grain. Bark and planed oak share excised knots.
  function patina(kind) {
    const n = 512,
      ctx = canvas(n),
      img = ctx.createImageData(n, n),
      a = img.data;
    const lattice = Float32Array.from({ length: n * n }, () => rand() - 0.5);
    function fb(x, y) {
      let sum = 0;
      for (let r = 2; r <= 512; r *= 2) {
        let u = (x * r) / n,
          v = (y * r) / n,
          i = Math.floor(u),
          j = Math.floor(v);
        u -= i;
        v -= j;
        let ix = i & (r - 1),
          jx = (j & (r - 1)) * n,
          ii = (i + 1) & (r - 1),
          jj = ((j + 1) & (r - 1)) * n;
        sum +=
          ((lattice[ix + jx] * (1 - u) + lattice[ii + jx] * u) * (1 - v) +
            (lattice[ix + jj] * (1 - u) + lattice[ii + jj] * u) * v) *
          0.44;
      }
      return sum;
    }
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        let s = fb(x, y),
          b = kind === 'iron' ? 190 + 36 * s + rand() * 23 : 145 + s * 74 + rand() * 42;
        if (kind === 'oak') {
          const h = y + 7 * Math.sin(x * 0.012) + 12 * Math.sin((x + 2 * y) * 0.01227) + 2 * s;
          b +=
            24 * Math.sin(1.7 * h) +
            24 * Math.sin(0.53 * h) -
            45 * Math.pow(Math.abs(Math.sin(0.22 * h)), 14);
        }
        let i = (x + n * y) * 4;
        a[i] = b + 8 * s;
        a[i + 1] = b;
        a[i + 2] = b - 9 * s;
        a[i + 3] = 255;
      }
    ctx.putImageData(img, 0, 0);
    for (let i = 0; i < 3200; i++) {
      const x = n * rand(),
        y = n * rand(),
        l = rand() ** 4 * 70,
        phi = kind === 'oak' ? rand() * 0.05 : rand() * tau;
      ctx.lineWidth = 0.2 + rand() ** 4 * 1.4;
      ctx.strokeStyle = rand() < 0.65 ? '#22171245' : '#fffbe963';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + l * Math.cos(phi), y + l * Math.sin(phi));
      ctx.stroke();
    }
    return texture(ctx);
  }
  const oak = patina('oak'),
    stone = patina('stone'),
    iron = patina('iron');
  const wood = material(0x7f5737, 0.78, 0, oak, { bumpMap: oak, bumpScale: 0.025 }),
    masonry = material(0x726d67, 0.92, 0, stone, { bumpMap: stone, bumpScale: 0.055 }),
    steel = material(0x777372, 0.58, 0.57, stone, { bumpMap: stone, bumpScale: 0.012 }),
    polished = material(0x83868a, 0.43, 0.66, iron, { bumpMap: iron, bumpScale: 0.009, roughnessMap: iron }),
    brass = material(0xdd9745, 0.38, 0.64, iron),
    coal = material(0x261b19, 0.96, 0, stone, { bumpMap: stone, bumpScale: 0.03 }),
    heat = material(0x401812, 0.85, 0, stone, {
      emissive: 0xff3c04,
      emissiveMap: stone,
      emissiveIntensity: 2.2,
    });
  // Procedural window and reflected bed of coals for worn metals.
  const sky = canvas(256);
  sky.fillStyle = '#312423';
  sky.fillRect(0, 0, 256, 256);
  sky.fillStyle = '#736e64';
  sky.fillRect(0, 34, 256, 77);
  sky.fillStyle = '#c1d7ed';
  sky.fillRect(31, 51, 43, 67);
  sky.fillStyle = '#ff9736';
  sky.fillRect(180, 110, 40, 25);
  sky.fillStyle = '#e6d5bc';
  sky.fillRect(101, 63, 57, 32);
  sky.fillStyle = '#171718';
  for (let i = 0; i < 4; i++) sky.fillRect(31 + 11 * i, 51, 2, 67);
  for (let i = 0; i < 4; i++) sky.fillRect(31, 51 + i * 18, 43, 2);
  const env = texture(sky);
  env.mapping = T.EquirectangularReflectionMapping;
  env.colorSpace = T.SRGBColorSpace;
  if (!software) scene.environment = env;
  scene.background = new C(0x221a18);
  scene.fog = new T.FogExp2(0x322c29, 0.047);
  const batches = new Map(),
    gearSets = {};
  let layer = 'base';
  function put(g, m, x, y, z, rx = 0, ry = 0, rz = 0, tint = 1) {
    if (g.index) g = g.toNonIndexed();
    g.rotateX(rx);
    g.rotateY(ry);
    g.rotateZ(rz);
    g.translate(x, y, z);
    const key = layer + m.id;
    if (!batches.has(key)) batches.set(key, { m, layer, position: [], normal: [], uv: [], color: [] });
    const out = batches.get(key);
    for (const k of ['position', 'normal', 'uv']) for (const val of g.attributes[k].array) out[k].push(val);
    const col = typeof tint === 'number' ? new C(tint, tint, tint) : tint;
    for (let i = 0; i < g.attributes.position.count; i++) out.color.push(col.r, col.g, col.b);
    g.dispose();
  }
  function bake() {
    for (const { m, layer, position, normal, uv, color } of batches.values()) {
      const g = new T.BufferGeometry();
      for (const [k, v] of Object.entries({ position, normal, uv, color }))
        g.setAttribute(k, new T.Float32BufferAttribute(v, k === 'uv' ? 2 : 3));
      m.vertexColors = true;
      let obj = new T.Mesh(g, m);
      obj.castShadow = m !== heat;
      obj.receiveShadow = true;
      scene.add(obj);
      if (layer !== 'base') (gearSets[layer] ??= []).push(obj);
    }
    batches.clear();
  }
  function slab(path, d, bevel) {
    const sh = new T.Shape(path.map((p) => new T.Vector2(...p)));
    const g = new T.ExtrudeGeometry(sh, {
      depth: d - 2 * bevel,
      bevelSegments: 1,
      bevelSize: bevel,
      bevelThickness: bevel,
      curveSegments: 6,
    });
    return g.translate(0, 0, bevel - d / 2);
  }
  function block(m, x, y, z, w, h, d, b = 0, tilt = 0, tint = 1) {
    let a = w / 2 - b,
      c = h / 2 - b;
    let g = b
      ? slab(
          [
            [-a, -c],
            [a, -c],
            [a, c],
            [-a, c],
          ],
          d,
          b,
        )
      : new T.BoxGeometry(w, h, d);
    if (!b && h > w) g = new T.BoxGeometry(h, w, d).rotateZ(Math.PI / 2);
    if (b) {
      const pos = g.attributes.position,
        uv = g.attributes.uv,
        norm = g.attributes.normal;
      const offset = x * 0.37 + y * 0.86 - z * 0.76;
      for (let i = 0; i < pos.count; i++) {
        const side = Math.abs(norm.getX(i)) > 0.71,
          top = Math.abs(norm.getY(i)) > 0.71;
        const a = side ? pos.getZ(i) : pos.getX(i),
          v = top ? pos.getZ(i) : pos.getY(i);
        uv.setXY(i, a * 0.39 + offset, v * 0.5 + offset);
      }
    }
    put(g, m, x, y, z, 0, tilt, 0, tint);
  }
  const cylinder = (m, x, y, z, r, h, rx = 0, rz = 0, r2 = r, num = 24) =>
    put(new T.CylinderGeometry(r, r2, h, num), m, x, y, z, rx, 0, rz);
  function rod(m, r, ...path) {
    const pts = path.map((p) => new V(...p));
    put(new T.TubeGeometry(new T.CatmullRomCurve3(pts), pts.length * 3, r, 8, false), m, 0, 0, 0);
  }
  function ring(m, x, y, z, r, t, rx = 0) {
    put(new T.TorusGeometry(r, t, 7, 32), m, x, y, z, rx);
  }
  // London pattern, forged waist, separate forge-welded face, upset feet.
  const waist = [
    [-1.64, -0.18],
    [1.98, -0.18],
    [1.98, -0.34],
    [1.45, -0.42],
    [1.13, -0.53],
    [0.93, -0.66],
    [0.72, -0.88],
    [0.66, -1.06],
    [0.72, -1.25],
    [0.94, -1.41],
    [1.13, -1.47],
    [1.17, -1.65],
    [-1.17, -1.65],
    [-1.11, -1.44],
    [-0.92, -1.36],
    [-0.73, -1.18],
    [-0.69, -1],
    [-0.73, -0.84],
    [-0.98, -0.63],
    [-1.35, -0.53],
    [-1.64, -0.52],
  ];
  put(slab(waist, 1.08, 0.049), steel, 0, 0, 0);
  block(polished, 0.19, -0.094, 0, 3.74, 0.188, 1.28, 0.036);
  block(coal, 1.795, 0.001, 0, 0.205, 0.002, 0.205);
  cylinder(coal, 1.53, 0.001, -0.34, 0.061, 0.002);
  for (const s of [-1, 1]) {
    block(steel, 0.04, -1.62, s * 0.62, 2.5, 0.31, 0.44, 0.065);
    for (const l of [-1, 1]) cylinder(polished, l * 0.97, -1.45, s * 0.65, 0.103, 0.075, 0, 0, 0.12, 6);
  }
  const horn = new T.LatheGeometry(
    [
      [0.024, -0.33],
      [0.061, -0.18],
      [0.13, 0.12],
      [0.21, 0.42],
      [0.33, 0.67],
      [0.397, 0.89],
      [0.415, 1.05],
      [0.414, 1.2],
      [0.4, 1.48],
      [0.39, 1.66],
    ].map((a) => new T.Vector2(...a)),
    32,
  );
  // Rubbed steel along the crown of the horn catches the cool window light.
  const hornMetal = polished.clone();
  hornMetal.color.set(0xb4bac0);
  hornMetal.emissive.set(0x25272c);
  put(horn, hornMetal, -3.15, -0.415, 0, 0, 0, -Math.PI / 2);
  const crown = batches.get(layer + hornMetal.id);
  for (let i = 0; i < crown.color.length; i += 3) {
    const reflected = Math.exp(-((crown.normal[i + 1] - 0.61) ** 2) / 0.022);
    for (let j = 0; j < 3; j++) crown.color[i + j] *= 1 + reflected * 1.65;
  }
  cylinder(wood, 0, -2.9, 0, 1.51, 2.22, 0, 0, 1.66, 36);
  for (const y of [-2.05, -3.4]) {
    cylinder(steel, 0, y, 0, 1.52 + (-y - 1.75) * 0.071, 0.19, 0, 0, 1.544 + (-y - 1.75) * 0.071, 36);
    for (let i = 0; i < 20; i++)
      put(
        new T.SphereGeometry(0.054, 8, 6),
        polished,
        Math.cos((i * tau) / 20) * (1.56 + (-y - 1.75) * 0.071),
        y,
        Math.sin((i * tau) / 20) * (1.56 + (-y - 1.75) * 0.071),
      );
  }
  for (let j = 0; j < 65; j++) {
    let x = rand() * 3.1 - 1.55,
      z = (0.34 + rand() * 0.245) * (rand() < 0.5 ? 1 : -1);
    put(
      new T.DodecahedronGeometry(0.007 + rand() ** 2 * 0.017).scale(1, 0.21, 1),
      coal,
      x,
      0.004,
      z,
      0,
      rand() * tau,
    );
  }
  layer = 'anvil';
  block(brass, 0.04, -0.214, 0, 3.3, 0.055, 1.24, 0.011);
  for (const s of [-1, 1]) block(polished, 0, -0.086, s * 0.68, 3.07, 0.17, 0.15, 0.02);
  layer = 'base';

  // Cut stone walls, high leaded light, smoke-darkened beams.
  block(coal, 0, 1.5, -6.25, 21, 13, 0.62);
  block(coal, -8, 1.5, 0, 0.8, 13, 12);
  for (let j = 0; j < 17; j++) {
    let y = -3.68 + j * 0.68;
    for (let x = -9.4 - rand(); x < 9;) {
      let w = 1 + rand() * 1.4;
      block(
        masonry,
        x + w / 2,
        y,
        -5.85,
        w - 0.03,
        0.645,
        0.51 + rand() * 0.16,
        0.052,
        0,
        (0.33 + rand() * 0.6) * (1 - 0.05 * Math.abs(y)),
      );
      x += w;
    }
    for (const s of [-1, 1])
      for (let z = -5; z < 7; z += 1.85)
        block(masonry, s * 7.68, y, z, 0.52, 0.645, 1.83, 0.035, 0, 0.36 + rand() * 0.32);
  }
  block(coal, 0, -4.085, 1, 18, 0.14, 15);
  for (let j = 0; j < 12; j++)
    for (let i = 0; i < 8; i++)
      block(
        masonry,
        -8 + i * 2.2 + (j % 2),
        -4.11,
        -5.4 + j * 1.26,
        2.186,
        0.22,
        1.24,
        0.038,
        0,
        0.36 + rand() * 0.28,
      );
  for (let x of [-7, -0.49, 6.77]) {
    block(wood, x, 1.4, -5.21, 0.55, 10.8, 0.61);
    block(steel, x, 0.98, -5.21, 0.59, 0.33, 0.63);
    for (let y of [0.9, 1.07]) cylinder(polished, x, y, -4.9, 0.062, 0.06, Math.PI / 2, 0, 0.07, 6);
  }
  for (let y of [1.01, 4.55, 7]) block(wood, 0, y, -5.35, 15, 0.48, 0.48);
  for (let z of [-4.8, -1.2, 2.4, 6]) {
    block(wood, 0, 6.7, z, 16, 0.48, 0.4);
    for (let s of [-1, 1]) {
      block(wood, s * 7, 1.71, z, 0.45, 11, 0.55);
      put(new T.BoxGeometry(3.92, 0.38, 0.42), wood, s * 5.86, 5.34, z, 0, 0, s * -0.78);
    }
  }
  block(wood, 0, 7.9, 0, 17, 0.25, 14);
  const daylight = new T.MeshBasicMaterial({ color: 0xecf2ff, toneMapped: false });
  block(daylight, 3.73, 2.88, -5.25, 4.58, 3.17, 0.1);
  for (let i = 0; i < 9; i++) {
    const x = 1.45 + i * 0.57;
    block(wood, x, 2.88, -5.08, i % 4 === 0 ? 0.15 : 0.048, 3.16, 0.14);
  }
  for (let j = 0; j < 5; j++) block(wood, 3.74, 1.36 + 0.75 * j, -5, 4.63, 0.061, 0.07);
  block(wood, 3.77, 1.2, -4.93, 4.96, 0.19, 0.67, 0.048);
  // Workbench with joinery and loose stock.
  for (let i = 0; i < 4; i++)
    block(wood, 3.58, -0.16, -3.99 + 0.665 * i, 6.52, 0.32, 0.65, 0.031, 0, 0.72 + rand() * 0.45);
  for (let x of [0.77, 6.35]) for (let z of [-4, -2.02]) block(wood, x, -2.04, z, 0.32, 3.92, 0.36);
  for (let z of [-4, -2.02]) block(wood, 3.57, -0.53, z, 5.91, 0.48, 0.29);
  for (let i = 0; i < 10; i++)
    block(
      i === 6 ? brass : steel,
      5.48,
      0.066 + Math.floor(i / 4) * 0.137,
      -3.82 + (i % 4) * 0.17,
      1.25 + rand(),
      0.133,
      0.143,
      0.019,
      rand() * 0.06,
    );
  for (let j = 0; j < 5; j++) {
    let x = 0.605 + j * 0.209;
    cylinder(wood, x, 0.13, -3.61, 0.079, 0.63, Math.PI / 2, 0, 0.111, 14);
    cylinder(brass, x, 0.13, -3.305, 0.093, 0.09, Math.PI / 2);
    cylinder(polished, x, 0.13, -3 + 0.047 * j, 0.022 + 0.006 * j, 0.62 + 0.094 * j, Math.PI / 2);
  }
  block(wood, 0.84, 2.82, -4.94, 2.63, 0.27, 0.23);
  for (let i = 0; i < 6; i++) {
    let x = -0.18 + i * 0.41;
    cylinder(polished, x, 2.79, -4.69, 0.05, 0.4, Math.PI / 2);
    for (let d of [-1, 1])
      rod(
        steel,
        0.035,
        [x + d * 0.112, 3.21, -4.63],
        [x + d * 0.076, 3, -4.63],
        [x, 2.81, -4.63],
        [x - d * 0.093, 2.58, -4.63],
        [x - d * 0.13, 1.41 + rand() * 0.44, -4.65],
      );
  }
  layer = 'vise';
  for (let x of [4.72, 5.07]) {
    block(steel, x, 0.31, -2.03, 0.26, 0.81, 0.61, 0.075);
    block(polished, x, 0.71, -2.03, 0.33, 0.22, 0.78, 0.047);
  }
  cylinder(polished, 5.13, 0.34, -2.03, 0.082, 1.11, 0, Math.PI / 2);
  cylinder(steel, 5.61, 0.34, -2.03, 0.043, 0.79);
  layer = 'base';
  // Quench tub. Staves stay open in the center so the work can be submerged.
  const bx = 3.83,
    bz = 0.35;
  for (let i = 0; i < 32; i++) {
    let a = (i * tau) / 32;
    block(
      wood,
      bx + 1.52 * Math.sin(a),
      -2.08,
      bz + 1.52 * Math.cos(a),
      0.3,
      3.79,
      0.11,
      0.014,
      a,
      0.67 + rand() * 0.45,
    );
  }
  for (let y of [-0.52, -0.76, -2.6, -3.52])
    put(new T.CylinderGeometry(1.596, 1.596, 0.14, 32, 1, true), steel, bx, y, bz);
  const water = material(0x2e797d, 0.21, 0.43, null, {
    transparent: true,
    opacity: 0.76,
    bumpMap: stone.clone(),
    bumpScale: 0.3,
  });
  water.bumpMap.repeat.set(2, 2);
  const surface = new T.Mesh(new T.CircleGeometry(1.478, 48), water);
  surface.rotation.x = -Math.PI / 2;
  surface.position.set(bx, -0.4, bz);
  scene.add(surface);
  cylinder(coal, bx, -1.65, bz, 1.5, 0.09);
  // Hearth: keyed brick arch, radial coal bed and blackened hood.
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 4; j++)
      block(
        masonry,
        -4.73 + j * 1.156,
        -3.65 + i * 0.687,
        -3.36,
        1.155,
        0.68,
        3.95,
        0.044,
        0,
        0.44 + rand() * 0.4,
      );
  for (let i = 0; i < 5; i++)
    block(masonry, -4.95 + i * 0.974, -0.422, -3.31, 0.97, 0.336, 4.04, 0.048, 0, 0.67 + rand() * 0.38);
  for (let i = 0; i < 4; i++)
    for (let s of [-1, 1]) block(masonry, -3 + s * 1.96, 0.042 + i * 0.62, -4.39, 0.78, 0.61, 1.75, 0.04);
  for (let i = 0; i < 13; i++) {
    const a = ((i + 0.5) * Math.PI) / 13;
    put(
      slab(
        [
          [-0.172, 0],
          [0.172, 0],
          [0.237, 0.635],
          [-0.237, 0.635],
        ],
        1.77,
        0.015,
      ),
      masonry,
      -3 + 1.55 * Math.cos(a),
      1.83 + 1.55 * Math.sin(a),
      -4.39,
      0,
      0,
      a - Math.PI / 2,
      0.7 + rand() * 0.32,
    );
  }
  block(coal, -3, 1.9, -5.16, 3.48, 4.41, 0.45);
  block(steel, -3, 4.15, -4.1, 5, 0.49, 2.55, 0.055);
  cylinder(steel, -3, 5.55, -4.05, 1.32, 2.45, 0, 0, 2.53, 8);
  for (let i = 0; i < 4; i++) cylinder(steel, -3, 6.56 + i * 0.47, -4.1, 1.36, 0.21, 0, 0, 1.36, 12);
  block(heat, -3, -0.235, -3.18, 2.63, 0.129, 1.66, 0.025);
  // Cooling crusts leave connected veins of incandescence. Exposed char
  // breaks into thin irregular facets at the periphery of the furnace.
  const crust = material(0x211613, 0.95, 0, stone, {
    bumpMap: stone,
    bumpScale: 0.061,
    emissive: 0xd02404,
    emissiveMap: stone,
    emissiveIntensity: 0.25,
  });
  for (let i = 0; i < 710; i++) {
    const a = rand() * tau,
      rad = Math.sqrt(rand()),
      x = Math.cos(a) * rad * 1.79,
      z = Math.sin(a) * rad * 1.27;
    const q = Math.hypot(x * 0.43, z * 0.81),
      r = 0.024 + rand() ** 1.5 * 0.142;
    let hot = rand() > 0.17 + q * 0.77;
    let y = -0.237 + rand() * 0.08 + (z < -0.4 ? 0.125 : 0);
    const shard = new T.IcosahedronGeometry(r),
      pos = shard.attributes.position;
    for (let j = 0; j < pos.count; j++) {
      const X = pos.getX(j),
        Y = pos.getY(j),
        Z = pos.getZ(j);
      const scale = 0.94 + 0.29 * Math.sin(45 * X + 38 * Y - 62 * Z + r * 20);
      pos.setXYZ(j, X * scale * 1.35, Y * scale * 0.78, Z * scale);
    }
    shard.computeVertexNormals();
    put(
      shard,
      hot ? heat : q < 0.69 ? crust : coal,
      x - 3,
      y,
      z - 3.2,
      rand() * tau,
      rand() * tau,
      0,
      0.35 + rand() * 0.78,
    );
    if (i < 280) {
      let u = rand() * 3.98 - 1.99,
        v = rand() * 2.08 - 1;
      put(
        new T.IcosahedronGeometry(0.008 + rand() ** 2 * 0.041).scale(1, 0.45, 1),
        coal,
        u - 3,
        -0.246,
        v - 2.52,
        0,
        rand() * tau,
      );
    }
  }
  for (let i = 0; i < 35; i++)
    put(
      new T.DodecahedronGeometry(0.075 + rand() * 0.14),
      coal,
      -5.7 + rand(),
      -3.9 + rand() * 0.21,
      -0.87 + rand(),
      rand(),
      rand(),
      rand(),
    );
  layer = 'hearth';
  for (let s of [-1, 1]) {
    cylinder(brass, -3 + s * 1.84, 0.02, -2.97, 0.21, 1.55, 0, 0, 0.28);
    cylinder(steel, -3 + s * 1.84, 0.81, -2.97, 0.29, 0.14);
    rod(brass, 0.152, [-3 + s * 1.84, 0.81, -2.97], [-3 + s * 1.84, 1.48, -3.28], [-3 + s * 1.84, 1.48, -4]);
  }
  layer = 'lamp';
  cylinder(brass, 5.7, 0.085, -2.76, 0.26, 0.163, 0, 0, 0.35);
  cylinder(daylight, 5.7, 0.48, -2.76, 0.146, 0.62, 0, 0, 0.19);
  cylinder(brass, 5.7, 0.895, -2.76, 0.081, 0.21, 0, 0, 0.325);
  for (let s of [-1, 1]) cylinder(steel, 5.7 + s * 0.202, 0.49, -2.76, 0.024, 0.68);
  ring(steel, 5.7, 1.04, -2.76, 0.13, 0.024);
  for (let name of ['sledge', 'round']) {
    layer = name;
    let x = name === 'round' ? 5.52 : 6.21;
    cylinder(wood, x, 1, -1.97, 0.079, 2, 0, 0, 0.11);
    if (name === 'round') cylinder(polished, x, 1.81, -1.97, 0.159, 0.52, 0, Math.PI / 2);
    else block(steel, x, 1.78, -1.97, 0.67, 0.31, 0.33, 0.055);
  }
  bake();
  const fill = new T.HemisphereLight(0xc1dbff, 0xd1a079, 0.67);
  const north = new T.DirectionalLight(0xd9e9ff, 1.78);
  north.position.set(3.8, 6, -3.88);
  north.castShadow = true;
  north.shadow.mapSize.setScalar(1024);
  Object.assign(north.shadow.camera, { near: 0.12, far: 18, left: -5, right: 5, top: 5, bottom: -5 });
  north.shadow.camera.updateProjectionMatrix();
  north.shadow.bias = -0.00036;
  north.shadow.normalBias = 0.018;
  north.shadow.radius = 3;
  const fire = new T.PointLight(0xff681d, 12, 8, 1.86);
  fire.position.set(-3, 0.77, -3.15);
  const lantern = new T.PointLight(0xffba65, 0, 7);
  lantern.position.set(5.38, 0.85, -2.55);
  scene.add(fill, north, fire, lantern);

  // Advected, turbulent flame curtains rooted behind the iron. Narrow cores
  // follow the same noise field as the outer sheath so they flicker together.
  const clock = { value: 0 },
    force = { value: 1 };
  for (let i = 0; i < 3; i++) {
    const m = new T.ShaderMaterial({
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: { clock, force, seed: { value: i * 3.13 } },
      vertexShader: `varying vec2 vUv;
void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 vUv;
uniform float clock,force,seed;
float hash(vec2 p){
vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));p3+=dot(p3,p3.yzx+33.33);
return fract((p3.x+p3.y)*p3.z);}
float noise(vec2 p){
vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y);}
void main(){
float h=vUv.y, x=vUv.x;
vec2 p=vec2(7.*x+seed,3.1*h-clock*2.25);
p.x+=(.2+1.35*h)*(noise(p*.82)-.5);
float n=.58*noise(p)+.29*noise(p*2.09)+.13*noise(p*4.03);
n+=.065*noise(p*8.31)+.034*noise(p*15.4)-.035;
float f=n*force-.26-.74*h-1.3*(x-.5)*(x-.5)+.17*exp(-13.*h);
float a=smoothstep(.00,.165,f)*smoothstep(0.,.14,min(x,1.-x))*(1.-smoothstep(.57,1.,h));
vec3 col=mix(vec3(1.,.18,.014),vec3(1.,.79,.31),smoothstep(.08,.57,f));
gl_FragColor=vec4(col,a*.93);
}`,
    });
    const flame = new T.Mesh(new T.PlaneGeometry(3.36, 2.04 - i * 0.42), m);
    flame.position.set(-3, 0.865 - i * 0.21, -3.89 + i * 0.226);
    scene.add(flame);
  }
  const g = canvas(128),
    fade = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  fade.addColorStop(0, '#fff');
  fade.addColorStop(0.28, '#ffffff88');
  fade.addColorStop(1, '#ffffff00');
  g.fillStyle = fade;
  g.fillRect(0, 0, 128, 128);
  const soft = texture(g);
  function glow(x, y, z, size, color, opacity) {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        color,
        transparent: true,
        opacity,
        blending: T.AdditiveBlending,
        map: soft,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    sprite.position.set(x, y, z);
    sprite.scale.set(size, size, 1);
    scene.add(sprite);
    return sprite;
  }
  const corona = glow(-3, 0.32, -2.86, 5.1, 0xff500a, 0.32);
  const lampGlow = glow(5.6, 0.61, -2.47, 2.8, 0xffbd47, 0);
  glow(3.75, 2.81, -4.27, 7, 0xcfddfe, 0.24);
  const chimney = [];
  for (let i = 0; i < 7; i++) chimney.push(glow(-3, 0.5, -3, 1.3, 0x9d8073, 0.09));
  const dots = new Float32Array(120 * 3),
    points = new T.BufferGeometry();
  points.setAttribute('position', new T.BufferAttribute(dots, 3));
  const sparks = new T.Points(
    points,
    new T.PointsMaterial({
      map: soft,
      size: 0.051,
      color: 0xffad31,
      transparent: true,
      toneMapped: false,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  sparks.frustumCulled = false;
  scene.add(sparks);
  const dust = [];
  for (let i = 0; i < 540; i++) dust.push(rand() * 12 - 6, rand() * 7 - 3, rand() * 8 - 5);
  const motes = new T.Points(
    new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(dust, 3)),
    new T.PointsMaterial({
      map: soft,
      size: 0.039,
      color: 0xffd89e,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  scene.add(motes);
  return {
    update(t, station, gear = [], blast = false, fx = 1) {
      for (const [name, objs] of Object.entries(gearSets))
        for (const o of objs) o.visible = gear.includes(name);
      lantern.intensity = gear.includes('lamp') ? 6 : 0;
      lampGlow.visible = lantern.intensity > 0;
      lampGlow.material.opacity = 0.52;
      clock.value = t;
      const twinkle = 0.075 * Math.sin(t * 7) + 0.055 * Math.sin(t * 19) + 0.032 * Math.cos(t * 32);
      force.value = (blast ? 1.34 : 0.92) + twinkle * fx + (gear.includes('hearth') ? 0.08 : 0);
      fire.intensity = 18 * force.value;
      corona.material.opacity = 0.43 * force.value;
      heat.emissiveIntensity = force.value * 2.6;
      crust.emissiveIntensity = force.value * 0.63;
      water.bumpMap.offset.set(t * 0.012, Math.sin(t * 0.34) * 0.09);
      motes.position.set(0.26 * Math.cos(t * 0.28), Math.sin(t * 0.29) * 0.56, 0);
      motes.visible = fx > 0.23;
      for (let i = 0; i < chimney.length; i++) {
        const h = (t * 0.274 + i * 0.14285) % 1,
          s = chimney[i];
        s.position.set(-3 + Math.sin(i * 8 + t * 0.91) * 0.85, 0.23 + h * 3.2, -3.51 + h * 0.27);
        s.scale.setScalar(1.4 + h * 0.86);
        s.material.opacity = 0.137 * Math.sin(Math.PI * h) * fx;
        s.visible = fx > 0.42;
      }
      const count = Math.round((blast ? 112 : 41) * fx);
      for (let i = 0; i < count; i++) {
        const a = (i * 1.863 + t * (0.45 + (i % 7) * 0.061)) % 1;
        dots[i * 3] = -3 + 0.98 * Math.sin(i * 17) + a * 0.224 * Math.cos(t * 5 + i);
        dots[i * 3 + 1] = -0.126 + a * a * (2.8 + 0.63 * Math.sin(i * 12));
        dots[i * 3 + 2] = -3.23 + 0.37 * Math.sin(i * 19 + a * 3);
      }
      points.setDrawRange(0, count);
      points.attributes.position.needsUpdate = true;
    },
  };
}
