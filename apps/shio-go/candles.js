import * as T from './three.min.js';
import { waxFraction } from './match.js';
// Sample the same surface at any remaining time, including after restoring a
// match. The rim erodes locally. Cooled trails stay at fixed table heights.
export function waxSurface(side) {
  const base = 0.612,
    h = 1.75,
    segments = 80,
    wall = 48;
  const smooth = (x) => {
    x = Math.min(1, Math.max(0, x));
    return x * x * (3 - 2 * x);
  };
  const profile = [new T.Vector2(0, base), new T.Vector2(0.224, base)];
  for (let j = 0; j <= wall; j++) profile.push(new T.Vector2(0.244, base + 0.02 + (1.09 * j) / wall));
  for (let j = 0; j < 8; j++) profile.push(new T.Vector2(0.24 - 0.03 * j, h - 0.009 * j));
  const rows = profile.length,
    geometry = new T.LatheGeometry(profile, segments);
  const pos = geometry.attributes.position;
  // A spill starts at a weak point in the hot wall. Its leading bead
  // travels down, then solidifies at a depth independent of the flame.
  const spills = [
    // age, angle, fall, angular spread
    [0.046, -0.36, 0.32, 0.146],
    [0.143, 2.18, 0.29, 0.115],
    [0.21, 0.84, 0.426, 0.167],
    [0.32, -1.31, 0.29, 0.128],
    [0.41, 3.4, 0.39, 0.19],
    [0.49, 0.16, 0.52, 0.14],
    [0.605, 1.55, 0.26, 0.19],
    [0.68, -0.81, 0.36, 0.186],
    [0.78, 2.62, 0.22, 0.168],
    [0.86, 0.57, 0.34, 0.15],
  ].map(([start, angle, fall, width], k) => ({
    start: start + side * 0.021 * Math.sin(k + 1),
    angle: side ? 0.38 - angle : angle,
    fall,
    width,
  }));
  const slices = Array.from({ length: segments + 1 }, (_, i) => {
    const a = ((i % segments) * 2 * Math.PI) / segments;
    const nearby = [];
    for (const event of spills) {
      const d = (2 * Math.sin(0.5 * (a - event.angle))) / event.width;
      if (Math.abs(d) < 5) nearby.push({ event, d, notch: Math.exp(-0.19 * d * d) });
    }
    return { a, s: Math.sin(a), c: Math.cos(a), nearby };
  });
  function sculpt(level) {
    const age = (1 - level) / 0.73,
      hot = smooth(age / 0.16);
    const top = base + (h - base) * level,
      liquid = top - 0.05;
    let drain = 0;
    for (const e of spills) {
      const dt = age - e.start;
      e.open = smooth(dt / 0.053) * (1 - smooth((dt - 0.065) / 0.145));
      e.flow = smooth((dt - 0.021) / 0.057);
      e.front =
        h - 0.73 * (h - base) * e.start - 0.027 - e.fall * smooth((dt - 0.027) / (0.07 + 0.19 * e.fall));
      drain += e.open;
    }
    const radius = 0.091 + 0.063 * hot - 0.018 * drain + 0.008 * Math.sin(age * 22 + side);
    let p = 0;
    for (const { a, s, c, nearby } of slices) {
      // Fixed azimuths soften at different rates as successive layers are exposed.
      const seed = side * 1.7;
      const crest =
        0.029 * Math.cos(2 * a + seed) * Math.sin(11 * age + 1) +
        0.028 * Math.cos(3 * a - 1.5 + seed) * Math.sin(16 * age + 0.4) +
        0.023 * Math.sin(4 * a + 0.65) * Math.cos(20 * age + seed) +
        0.017 * Math.cos(7 * a + 1.7) * Math.sin(23 * age + 1.3) +
        0.008 * Math.sin(11 * a + seed) * Math.cos(13 * age);
      let breach = 0;
      for (const { event, notch } of nearby) breach += notch * event.open;
      const rim =
        liquid + Math.max(0.009, 0.059 + 0.026 * hot + (0.09 + 0.91 * hot) * crest - 0.093 * breach);
      const r = 0.244 + hot * (0.005 * Math.sin(5 * a + 0.6) + 0.082 * crest) - 0.016 * breach;
      const inner = radius + 0.007 + 0.008 * hot * Math.cos(3 * a + age * 5);
      const edge = rim - 0.022;
      function put(rad, y) {
        pos.setXYZ(p++, s * rad, y, c * rad);
      }
      put(0, base);
      put(0.226, base);
      for (let j = 0; j <= wall; j++) {
        const y = base + 0.021 + ((edge - base - 0.021) * j) / wall;
        const blend = smooth(1 - (edge - y) / 0.14);
        let relief = 0;
        for (const { event, d } of nearby) {
          if (!event.flow || y < event.front - 0.022) continue;
          const u = (y - event.front) / 0.042;
          const head = Math.max(0, 1 - Math.abs(u - 0.58));
          const across = (d + 0.25 * Math.sin(17 * y + event.angle)) / (1 + 0.31 * head);
          const section = Math.max(0, 1 - across * across * 0.44);
          relief += 0.038 * event.flow * section * section * smooth(u + 0.38) * (0.72 + 0.58 * head);
        }
        const raw = 0.244 + 0.0018 * Math.sin(a * 8 + y * 7);
        put(raw + (r - raw) * blend + relief * smooth((edge - y) / 0.028) * smooth((y - base) / 0.036), y);
      }
      put(r - 0.002, rim - 0.009);
      put(r - 0.014, rim);
      put(r - 0.03, rim + 0.002);
      put(inner + (r - 0.03 - inner) * 0.52, rim - 0.002);
      put(inner, liquid + (rim - liquid) * 0.58);
      put(radius - 0.004, liquid - 0.005);
      put(radius * 0.57, liquid - 0.012);
      put(0, liquid - 0.013);
    }
    pos.needsUpdate = true;
    geometry.computeVertexNormals();
    // The UV seam duplicates the first column. Give both the same normal.
    const n = geometry.attributes.normal;
    for (let j = 0; j < rows; j++) {
      const k = segments * rows + j;
      const x = n.getX(j) + n.getX(k),
        y = n.getY(j) + n.getY(k),
        z = n.getZ(j) + n.getZ(k);
      const l = Math.hypot(x, y, z) || 1;
      n.setXYZ(j, x / l, y / l, z / l);
      n.setXYZ(k, x / l, y / l, z / l);
    }
    return radius;
  }
  // An old save may first be displayed at stump height, then earn time.
  geometry.boundingSphere = null;
  sculpt(1);
  geometry.computeBoundingSphere();
  return { geometry, sculpt };
}

// A seamless tarnish map shared by the castings in each model.
let tarnish;
function millBrass() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d'),
    img = ctx.createImageData(128, 128);
  let seed = 7;
  for (let i = 0; i < 16384; i++) {
    const u = ((i % 128) * Math.PI) / 64,
      v = ((i >> 7) * Math.PI) / 64;
    const vein =
      Math.sin(3 * u + Math.sin(v * 5)) + Math.cos(v * 2 + Math.sin(u * 7)) + 0.43 * Math.cos(9 * u + v * 11);
    const pit = Math.max(0, vein - 0.45) * 0.5;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const tooling = 3 * Math.sin(v * 54 + Math.sin(u * 4));
    const base = 249 - 17 * (seed / 4294967296) + tooling;
    img.data.set([base - pit * 82, base - pit * 35, base - pit * 20, 255], i * 4);
  }
  ctx.putImageData(img, 0, 0);
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let j = 0; j < 43; j++) {
    const x = rnd() * 118,
      y = rnd() * 120,
      h = (rnd() - 0.5) * 7,
      w = 1 + rnd() ** 3 * 10;
    for (const lip of [0, 1]) {
      ctx.beginPath();
      ctx.moveTo(x, y + lip * 0.65);
      ctx.lineTo(x + w, y + lip * 0.65 + h);
      ctx.lineWidth = 0.38 + rnd() * 0.5;
      ctx.strokeStyle = lip ? '#ffffef90' : '#40231243';
      ctx.stroke();
    }
  }
  return canvas;
}
export function patina() {
  const map = new T.CanvasTexture((tarnish ??= millBrass()));
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  return { map, bumpMap: map, bumpScale: 0.018 };
}
export function finishBrass(m, finish = patina()) {
  Object.assign(m, finish);
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
vec3 R=reflect(-normalize(vViewPosition),normal);
float a=R.x*.8+R.z*.35;
float env=.12+.45*smoothstep(-.45,.8,R.y)+1.32*exp(-pow(abs(a+.34)*6.,2.))+.86*exp(-pow(abs(a-.59)*14.,2.))+.6*exp(-pow(abs(R.y-.13)*12.,2.));
outgoingLight=outgoingLight*.48+diffuseColor.rgb*env*.74;
#include <opaque_fragment>`,
    );
  };
  return m;
}
function buildClock(world, theme) {
  const body = new T.Group();
  world.add(body);
  const M = (color, roughness = 0.58, metalness = 0.04) =>
    new T.MeshStandardMaterial({ color, roughness, metalness });
  const gold = M(0xc79454, 0.36, 0.68),
    old = M(0x74502c, 0.43, 0.64),
    ebony = M(0x241d1a),
    wax = M(0xfff4dc, 0.71),
    ink = M(0x19191a);
  const finish = patina();
  for (const m of [gold, old]) finishBrass(m, finish);
  // Procedural walnut grain. Build it once per model, outside the clock tick.
  const wood = document.createElement('canvas');
  wood.width = 512;
  wood.height = 256;
  let c = wood.getContext('2d'),
    pixels = c.createImageData(wood.width, wood.height),
    seed = 184;
  const rand = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
  for (let j = 0; j < wood.height; j++)
    for (let i = 0; i < wood.width; i++) {
      let y =
          j +
          11 * Math.sin(i * 0.013 + j * 0.01) +
          6 * Math.sin(i * 0.033 + j * 0.023) +
          2 * Math.sin(j * 0.12 + i * 0.02),
        w =
          6 * Math.sin(y * 0.44) +
          3 * Math.sin(y * 1.36) +
          9 * Math.sin(y * 0.134) +
          6 * Math.sin(y * 0.05) +
          rand() * 13 -
          6;
      const n = 4 * (j * wood.width + i);
      pixels.data[n] = 94 + w;
      pixels.data[n + 1] = 48 + w * 0.66;
      pixels.data[n + 2] = 28 + w * 0.35;
      pixels.data[n + 3] = 255;
    }
  c.putImageData(pixels, 0, 0);
  const tex = new T.CanvasTexture(wood);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 8;
  const walnut = new T.MeshStandardMaterial({
    map: tex,
    color: [0, 4, 7, 8].includes(theme) ? 0x69858a : 0xffffff,
    roughness: 0.53,
  });
  function mesh(p, g, m, x, y, z) {
    let d = new T.Mesh(g, m);
    d.position.set(x, y, z);
    d.receiveShadow = d.castShadow = !m.transparent;
    p.add(d);
    return d;
  }
  function group(p, x, y, z) {
    let o = new T.Group();
    p.add(o);
    o.position.set(x, y, z);
    return o;
  }
  function box(p, x, y, z, w, h, d, r, m) {
    return mesh(p, new T.RoundedBoxGeometry(w, h, d, 4, r), m, x, y, z);
  }
  function turn(p, m, pts, x = 0, z = 0, n = 80) {
    return mesh(
      p,
      new T.LatheGeometry(
        pts.map((a) => new T.Vector2(...a)),
        n,
      ),
      m,
      x,
      0,
      z,
    );
  }
  function cyl(p, x, y, z, r, h, m) {
    return mesh(p, new T.CylinderGeometry(r, r, h, 80), m, x, y, z);
  }
  function bead(p, x, y, z, r, m) {
    return mesh(p, new T.SphereGeometry(r, 24, 16), m, x, y, z);
  }
  function tor(p, r, y, t, m) {
    return turn(
      p,
      m,
      Array.from({ length: 17 }, (_, i) => [
        r + t * Math.cos((i * Math.PI) / 8),
        y + t * Math.sin((i * Math.PI) / 8),
      ]),
    );
  }
  function paint(p, x, y, z, w, h, fn, lit = false) {
    const el = document.createElement('canvas');
    el.width = lit ? 512 : 256;
    el.height = Math.round((el.width * h) / w);
    const ctx = el.getContext('2d');
    ctx.translate(el.width / 2, el.height / 2);
    ctx.scale(el.width / 1000, el.width / 1000);
    fn(ctx);
    const map = new T.CanvasTexture(el);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 8;
    const m = lit
      ? new T.MeshStandardMaterial({ map, roughness: 0.64 })
      : new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
    let d = mesh(p, new T.PlaneGeometry(w, h), m, x, y, z);
    d.rotation.x = -Math.PI / 2;
    return d;
  }
  function screw(p, x, y, z, r) {
    cyl(p, x, y, z, r, 0.013, gold);
    box(p, x, y + 0.007, z, r * 1.53, 0.004, r * 0.18, 0.001, ebony).rotation.y = x * 2 + z;
  }
  function shade(p, x, y, z, w, h, color) {
    return paint(p, x, y, z, w, h, (c) => {
      c.scale(1, h / w);
      let g = c.createRadialGradient(0, 0, 0, 0, 0, 500);
      g.addColorStop(0, color);
      g.addColorStop(0.55, color.slice(0, 7) + '60');
      g.addColorStop(1, color.slice(0, 7) + '00');
      c.fillStyle = g;
      c.fillRect(-500, -500, 1000, 1000);
    });
  }
  shade(body, 0, 0.025, 0, 5.8, 3.14, '#0f0604fa');
  for (let a of [-1, 1]) for (let b of [-1, 1]) cyl(body, 1.63 * a, 0.056, 0.66 * b, 0.141, 0.109, old);
  for (let [w, h, d, y, r, m] of [
    [4, 0.108, 1.91, 0.124, 0.05, ebony],
    [3.99, 0.026, 1.89, 0.181, 0.012, gold],
    [3.92, 0.145, 1.824, 0.258, 0.065, walnut],
    [3.846, 0.026, 1.74, 0.335, 0.01, old],
    [3.81, 0.092, 1.692, 0.382, 0.043, walnut],
  ])
    box(body, 0, y, 0, w, h, d, r, m);
  const displays = [];
  for (const [i, x] of [-0.932, 0.932].entries()) {
    const plate = group(body, x, 0.48, 0.578);
    plate.rotation.x = 0.34;
    box(plate, 0, 0, 0, 1.727, 0.103, 0.563, 0.043, ebony);
    box(plate, 0, 0.043, 0, 1.693, 0.063, 0.534, 0.029, gold);
    box(plate, 0, 0.075, 0, 1.625, 0.018, 0.467, 0.008, old);
    const panel = paint(plate, 0, 0.087, 0, 1.591, 0.445, () => {}, true);
    const map = panel.material.map;
    function print(text, urgent, flip) {
      const c = map.image.getContext('2d');
      c.save();
      if (flip) c.rotate(Math.PI);
      const g = c.createLinearGradient(0, -145, 0, 145);
      g.addColorStop(0, i ? '#c5a778' : '#100e0b');
      g.addColorStop(0.3, i ? '#f7e8c8' : '#302a23');
      g.addColorStop(1, i ? '#e8ce9e' : '#16120f');
      c.fillStyle = g;
      c.fillRect(-500, -150, 1000, 300);
      c.font = 'bold 245px Georgia';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = i ? '#352316' : '#ffe5ae';
      if (urgent) c.fillStyle = i ? '#ab2811' : '#ff9864';
      c.fillText(text.replace(' с', ''), 0, 0, 664);
      for (const a of [-1, 1]) {
        c.save();
        c.scale(a, 1);
        c.strokeStyle = i ? '#8d6d3e' : '#cba56a';
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(326, -68);
        c.quadraticCurveTo(436, -76, 400, -26);
        c.bezierCurveTo(379, -8, 364, -48, 390, -43);
        c.stroke();
        c.beginPath();
        c.moveTo(326, 68);
        c.quadraticCurveTo(436, 76, 400, 26);
        c.bezierCurveTo(379, 8, 364, 48, 390, 43);
        c.stroke();
        c.restore();
      }
      c.restore();
      map.needsUpdate = true;
    }
    for (let s of [-1, 1]) screw(plate, 0.72 * s, 0.092, 0, 0.033);
    const o = group(body, x, 0.43, -0.349);
    shade(o, 0, 0.006, 0, 1.73, 1.16, '#1f0903ef');

    turn(o, old, [
      [0, 0],
      [0.51, 0],
      [0.53, 0.03],
      [0.53, 0.071],
      [0.49, 0.092],
      [0.44, 0.1],
      [0.405, 0.135],
      [0.37, 0.143],
      [0.32, 0.154],
      [0.27, 0.177],
      [0.195, 0.23],
      [0.142, 0.298],
      [0.15, 0.346],
      [0.208, 0.372],
      [0.202, 0.401],
      [0.172, 0.413],
      [0.16, 0.459],
      [0.208, 0.52],
      [0.32, 0.545],
      [0.411, 0.585],
      [0.439, 0.634],
      [0.408, 0.645],
      [0.36, 0.62],
      [0.275, 0.612],
      [0, 0.61],
    ]);
    for (const [r, y, t] of [
      [0.52, 0.07, 0.018],
      [0.421, 0.117, 0.012],
      [0.36, 0.147, 0.011],
      [0.17, 0.253, 0.018],
      [0.196, 0.39, 0.017],
      [0.428, 0.638, 0.018],
      [0.262, 0.64, 0.023],
    ])
      tor(o, r, y, t, gold);
    turn(o, gold, [
      [0.181, 0.307],
      [0.217, 0.33],
      [0.225, 0.349],
      [0.205, 0.369],
      [0.171, 0.379],
      [0.157, 0.316],
    ]);
    const h = 1.75,
      base = 0.612;
    const tube = group(o, 0, 0, 0);
    const tip = group(o, 0, 0, 0);
    const waxSkin = wax.clone();
    // Preserve fine ridges in the wax right beside the source.
    waxSkin.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      outgoingLight *= 1.16 / (vec3(1.) + outgoingLight * vec3(.55,1.05,1.94));
      #include <opaque_fragment>`,
      );
    };
    const { geometry, sculpt } = waxSurface(i);
    mesh(tube, geometry, waxSkin, 0, 0, 0);
    const skin = document.createElement('canvas');
    skin.width = 256;
    skin.height = 256;
    const w = skin.getContext('2d'),
      tone = w.createLinearGradient(0, 0, 0, 256);
    for (const [k, color] of [
      [0, '#d29348'],
      [0.09, '#fff8da'],
      [0.27, '#ffe7b8'],
      [0.8, '#f7dfb2'],
      [1, '#dcb47d'],
    ])
      tone.addColorStop(k, color);
    w.fillStyle = tone;
    w.fillRect(0, 0, 256, 256);
    for (let j = 0; j < 3500; j++) {
      w.fillStyle = rand() < 0.5 ? '#6a37120e' : '#fffde51c';
      w.fillRect(rand() * 256, rand() * 256, 1 + rand() * 2, 1);
    }
    waxSkin.map = new T.CanvasTexture(skin);
    waxSkin.map.colorSpace = T.SRGBColorSpace;
    waxSkin.emissive.setHex(0xff9226);
    waxSkin.emissiveMap = waxSkin.map;
    const marks = [0.757, 1.057, 1.357].map((y) => ({ y, ring: tor(tube, 0.249, y, 0.005, old) }));
    function melt(height) {
      const top = base + (h - base) * height;
      const radius = sculpt(height);
      pool.scale.set(radius / 0.129, 1, radius / 0.129);
      tip.position.y = top - h;
      for (const { ring, y } of marks) {
        const fade = Math.max(0, Math.min(1, (top - y - 0.055) / 0.11));
        ring.visible = fade > 0;
        ring.scale.set(1, fade, 1);
        ring.position.y = y * (1 - fade);
      }
    }
    const pool = cyl(tip, 0, h - 0.053, 0, 0.129, 0.008, M(0xe5aa50, 0.24));
    pool.material.emissive.setHex(0xff8e16);
    cyl(tip, 0, h + 0.014, 0, 0.014, 0.141, ink).rotation.z = 0.18;
    const coal = bead(tip, -0.012, h + 0.076, 0, 0.018, M(0x412b1c));
    coal.material.emissive.setHex(0xff5c0a);
    // Keep the wick anchored. Each ring of hot gas follows the draft a
    // little later than the one below it, including when viewed from the side.
    const fire = group(tip, -0.012, h + 0.055, 0);
    function gas(profile, colors, opacity) {
      const skin = document.createElement('canvas');
      skin.width = 4;
      skin.height = 128;
      const c = skin.getContext('2d'),
        gradient = c.createLinearGradient(0, 128, 0, 0);
      for (const [stop, color] of colors) gradient.addColorStop(stop, color);
      c.fillStyle = gradient;
      c.fillRect(0, 0, 4, 128);
      const map = new T.CanvasTexture(skin);
      map.colorSpace = T.SRGBColorSpace;
      const m = new T.MeshBasicMaterial({ map, transparent: true, opacity, depthWrite: false });
      const mesh = turn(fire, m, profile, 0, 0, 32);
      mesh.frustumCulled = false;
      const vertices = mesh.geometry.attributes.position;
      mesh.renderOrder = opacity === 1 ? 1 : 2;
      return { vertices, rest: vertices.array.slice(), stride: profile.length };
    }
    const gases = [
      gas(
        [
          [0, 0.013],
          [0.036, 0.031],
          [0.061, 0.064],
          [0.068, 0.11],
          [0.061, 0.147],
          [0.045, 0.198],
          [0.022, 0.263],
          [0, 0.337],
        ],
        [
          [0, '#363480'],
          [0.18, '#93bdff'],
          [0.34, '#fffbd3'],
          [0.62, '#fffff2'],
          [1, '#ffca49'],
        ],
        1,
      ),
      gas(
        [
          [0, 0],
          [0.049, 0.012],
          [0.082, 0.051],
          [0.101, 0.119],
          [0.097, 0.164],
          [0.074, 0.225],
          [0.047, 0.294],
          [0.026, 0.368],
          [0.009, 0.444],
          [0, 0.5],
        ],
        [
          [0, '#6a6dff8a'],
          [0.12, '#b191ff8c'],
          [0.22, '#ff971042'],
          [0.42, '#ffcd36ce'],
          [0.67, '#ff9824ed'],
          [0.86, '#ff790bb0'],
          [1, '#ff3c0000'],
        ],
        0.84,
      ),
    ];
    function aura(size, stops) {
      const plane = paint(fire, 0, 0.16, 0, size, size, (c) => {
        const g = c.createRadialGradient(0, 0, 0, 0, 0, 500);
        for (const [stop, color] of stops) g.addColorStop(stop, color);
        c.fillStyle = g;
        c.fillRect(-500, -500, 1000, 1000);
      });
      plane.material.blending = 2; // Three.js AdditiveBlending
      plane.renderOrder = 3;
      return plane;
    }
    const halo = aura(2.25, [
      [0, '#ffab45ab'],
      [0.14, '#ff8d2781'],
      [0.42, '#f46a1733'],
      [0.75, '#ff5b0009'],
      [1, '#ff510000'],
    ]);
    const heart = aura(0.58, [
      [0, '#fffddbff'],
      [0.25, '#ffda7dbb'],
      [0.59, '#ff902150'],
      [1, '#ff5a0000'],
    ]);
    heart.position.z = 0.093;
    const light = shade(o, 0, 0.017, 0, 1.97, 1.45, '#ff9c433d');
    const plume = paint(tip, 0, h + 0.31, 0, 0.61, 0.93, (c) => {
      c.lineCap = 'round';
      c.filter = 'blur(12px)';
      for (let j = 0; j < 24; j++) {
        c.strokeStyle = 'rgba(232,225,213,.056)';
        c.lineWidth = 5 + rand() * 22;
        c.beginPath();
        c.moveTo(0, 735);
        c.bezierCurveTo(60 + rand() * 80, 440, -360 + rand() * 180, 230, -43, 16);
        c.bezierCurveTo(220 + rand() * 100, -237, rand() * 180, -415, -180 + rand() * 250, -710);
        c.stroke();
      }
    });
    fire.traverse((n) => (n.castShadow = false));
    displays.push({ print, fire, gases, tip, melt, halo, heart, plume, coal, light, pool, waxSkin, x });
  }
  const spark = group(body, 0, 0, 0);
  bead(spark, 0, 0, 0, 0.031, new T.MeshBasicMaterial({ color: 0xfff5b6 })).castShadow = false;
  const bloom = shade(spark, 0, 0, 0, 0.56, 0.56, '#ff9919df');
  const lamp = wickLight();
  body.add(lamp);
  // Low, warm bounce off the fabric under the brass and bowls.
  const spill = paint(body, 0, 0.014, 0, 7.9, 7.9, (c) => {
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 500);
    for (const [r, color] of [
      [0, '#ff9d39a5'],
      [0.27, '#ff90364d'],
      [0.54, '#f8751e24'],
      [0.83, '#d5631307'],
      [1, '#df610000'],
    ])
      g.addColorStop(r, color);
    c.fillStyle = g;
    c.fillRect(-500, -500, 1000, 1000);
  });
  spill.material.blending = 2;
  return { body, displays, spark, bloom, lamp, spill };
}
export function positionClock(world, loc, opt) {
  const data = world.userData;
  if (!loc || !opt.clock) {
    if (data.timepiece) {
      data.timepiece.body.visible = false;
      data.timepiece.active = null;
      data.timepiece.out = false;
    }
    return '';
  }
  const { body, displays } = (data.timepiece ??= buildClock(world, opt.theme));
  body.visible = true;
  body.position.set(loc.x, 0, loc.z);
  body.scale.setScalar(loc.width / 4);
  const flip = Math.cos((opt.yaw * Math.PI) / 180) < 0;
  const clock = data.timepiece;
  const now = performance.now(),
    next = opt.victor
      ? opt.victor - 1
      : document.getElementById('clock1').parentElement.classList.contains('ticking')
        ? 0
        : 1;
  const snuff = !!opt.extinguish;
  const closing = opt.adjudicating ? -1 : opt.victor || 0;
  if (
    (!snuff && clock.active !== next) ||
    clock.active == null ||
    snuff !== !!clock.out ||
    closing !== clock.closing
  ) {
    clock.resolve = !!opt.victor;
    clock.closing = closing;
    for (const d of displays) d.fromFlame = d.strength || 0;
    clock.began = opt.ease && clock.active != null && clock.match === opt.clock ? now : null;
    if (!snuff || clock.active == null) clock.active = next;
    clock.out = snuff;
    for (const d of displays) d.beforeTurn = clock.began == null ? null : d.height;
  }
  clock.match = opt.clock;
  clock.elapsed = opt.elapsedSinceDebit;
  clock.animate = opt.ease;
  clock.brightness = opt.mood === 2 ? 6.2 : opt.dark ? 5.2 : 4.7;
  const t = clock.began != null && opt.ease ? Math.min(1, (now - clock.began) / (closing ? 1680 : 910)) : 1;
  if (t < 1) opt.redraw();
  else clock.began = null;
  const smooth = (u) => {
    const x = Math.max(0, Math.min(1, u));
    return x * x * (3 - 2 * x);
  };
  const face = (node) =>
    node.rotation.set(-Math.PI / 2 + (opt.pitch * Math.PI) / 180, (opt.yaw * Math.PI) / 180, 0, 'YXZ');
  const reading = displays
    .map((d, i) => {
      const el = document.getElementById('clock' + (i + 1)),
        side = opt.clock[i + 1],
        text = el.textContent;
      const active = !snuff && i === next;
      const outgoing = !snuff || clock.active === i;
      const urgent = side.main
        ? !side.periods && side.main <= 10000
        : side.periods === 1 && side.left <= 10000;
      const id = [text, active, flip, urgent].join('/');
      if (d.id !== id) {
        d.id = id;
        d.print(text, urgent, flip);
      }
      const kindle = smooth(((opt.opening ?? 1) - 0.32) / 0.46);
      // Preserve the flame at each wick while the result is negotiated.
      // On acceptance transfer the light, never the elapsed time.
      const start = d.fromFlame || 0;
      const target = opt.adjudicating ? 0.52 : active ? 1 : 0;
      const strength = closing
        ? start + (target - start) * smooth((t - 0.06) / (target ? 0.63 : 0.29))
        : kindle * (!outgoing ? 0 : active ? smooth((t - 0.26) / 0.24) : 1 - smooth(t / 0.2));
      const settle = active && !closing ? Math.sin(13 * (t - 0.26)) * Math.sin(Math.PI * t) * 0.13 : 0;
      d.strength = strength;
      d.fire.visible = strength > 0;
      d.fire.scale.set(strength, strength * (1 + settle), strength);
      d.fire.rotation.z = settle;
      d.light.material.opacity = 0.48 * strength;

      d.coal.material.emissiveIntensity = !outgoing ? 0 : active ? strength : 1 - t;
      face(d.halo);
      face(d.heart);
      d.plume.visible = !opt.adjudicating && outgoing && !active && t < 1 && (closing ? start > 0.01 : true);
      if (d.plume.visible) {
        face(d.plume);
        d.plume.scale.setScalar(0.35 + 0.81 * t);
        d.plume.position.y = 1.99 + 0.67 * t;
        d.plume.position.x = 0.14 * Math.sin(5 * t) + (closing ? 0.08 * Math.sin(t * 11) : 0);
        d.plume.material.opacity = 0.81 * smooth(t / 0.21) * (1 - smooth((t - 0.28) / 0.72));
      }
      return id;
    })
    .join('|');
  meltWax(clock, now);
  // A single ember carries the light across the two wicks.
  const u = smooth((t - 0.05) / 0.32);
  clock.spark.visible = !closing && !snuff && u > 0 && u < 1;
  if (clock.spark.visible) {
    const a = displays[1 - next],
      b = displays[next];
    clock.spark.position.set(
      a.x + (b.x - a.x) * u,
      2.28 + a.tip.position.y * (1 - u) + b.tip.position.y * u + 0.41 * Math.sin(Math.PI * u),
      -0.349,
    );
    face(clock.bloom);
  }
  burn(clock, now, false);
  return reading + '/' + t + '/' + clock.animate;
}

// The compact Three build includes the point-light shader and uniforms,
// but does not export its convenience constructor. Only an unshadowed
// point source is needed; the table keeps its existing sun shadow map.
function wickLight() {
  const lamp = new T.Object3D();
  Object.assign(lamp, {
    type: 'PointLight',
    isLight: true,
    isPointLight: true,
    color: new T.Color(0xffa047),
    distance: 0,
    decay: 1.2,
    intensity: 0,
  });
  return lamp;
}
function meltWax(clock, now) {
  const elapsed = clock.elapsed(now);
  for (const [i, d] of clock.displays.entries()) {
    const active = i === clock.active;
    let level = 0.27 + 0.73 * waxFraction(clock.match, i + 1, active ? elapsed : 0);
    // Only a legal move in overtime can restore time. Ease that credit
    // into the outgoing candle while the ember crosses to the other wick.
    if (!active && clock.began != null && d.beforeTurn != null && level > d.beforeTurn) {
      const u = Math.max(0, Math.min(1, (now - clock.began) / 780));
      level = d.beforeTurn + (level - d.beforeTurn) * u * u * (3 - 2 * u);
    }
    // Avoid rebuilding all wax rings for an imperceptible fraction
    // of a pixel. Always write the two end heights exactly.
    if (
      d.height == null ||
      Math.abs(level - d.height) > 0.00017 ||
      ((level === 0.27 || level === 1) && level !== d.height)
    ) {
      d.melt(level);
      d.height = level;
    }
  }
}
export function burn(clock, now, updateWax = true) {
  if (updateWax && !clock.closing) meltWax(clock, now);
  const { lamp, body, displays, active } = clock;
  const time = clock.animate ? now * 0.001 : 0;
  const gust = Math.sin(1.83 * time + 0.63 * Math.sin(time * 0.95));
  const breath =
    0.52 * Math.sin(6.37 * time) + 0.29 * Math.sin(10.83 * time + 0.6 * gust) + 0.19 * Math.cos(17.7 * time);
  const dip = Math.max(0, Math.sin(3.25 * time) * Math.cos(5.68 * time)) ** 4;
  const power = 1 + 0.105 * breath + 0.04 * gust - 0.16 * dip;
  const height = 1 + 0.125 * breath - 0.23 * dip + 0.047 * gust;
  const draft = (y) => {
    const t = time - y * 0.34;
    return 0.17 * gust + 0.21 * Math.sin(t * 4.11) + 0.054 * Math.sin(t * 11.2) - 0.18 * dip;
  };
  for (const d of displays) {
    d.waxSkin.emissiveIntensity = 0.32 * d.strength * power;
    d.pool.material.emissiveIntensity = 0.55 * d.strength * power;
    if (!d.fire.visible) continue;
    for (const { vertices, rest, stride } of d.gases) {
      for (let ring = 0; ring < stride; ring++) {
        const y = rest[ring * 3 + 1],
          k = y * 2,
          bend = 0.73 * draft(y) * k * k;
        const depth = 0.079 * k * k * Math.sin(4.8 * time - y * 3.2);
        const width = 1 - 0.06 * breath + 0.06 * Math.sin(time * 8.22 - y * 8);
        for (let j = ring * 3; j < rest.length; j += 3 * stride) {
          vertices.array[j] = rest[j] * width + bend;
          vertices.array[j + 1] = y * (1 + (height - 1) * k);
          vertices.array[j + 2] = rest[j + 2] * width + depth;
        }
      }
      vertices.needsUpdate = true;
    }
    d.halo.position.x = draft(0.2) * 0.19;
    d.heart.position.x = draft(0.13) * 0.085;
    d.heart.position.y = 0.136 * height;
    d.halo.scale.setScalar(0.95 + 0.065 * breath);
    d.halo.material.opacity = 0.51 * power;
    d.heart.material.opacity = 0.57 * power;
  }
  const d = displays[active],
    a = displays[1 - active];
  if (clock.spark.visible) lamp.position.copy(clock.spark.position);
  else {
    const source = d.strength >= a.strength ? d : a;
    lamp.position.set(
      source.x + draft(0.25) * 0.33,
      2.25 + source.tip.position.y + 0.171 * height,
      -0.35 + 0.053 * Math.sin(5 * time),
    );
  }
  clock.spill.position.set(lamp.position.x, 0.014, lamp.position.z);
  clock.spill.material.opacity =
    0.097 * clock.brightness * power * (clock.spark.visible ? 0.77 : Math.max(a.strength, d.strength));
  const scale = body.scale.x;
  lamp.distance = scale * 4.6;
  lamp.intensity =
    clock.brightness *
    scale ** lamp.decay *
    power *
    (clock.spark.visible ? 0.74 : Math.max(a.strength, d.strength));
}
