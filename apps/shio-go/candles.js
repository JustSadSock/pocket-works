import * as T from './three.min.js';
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
  for (const m of [gold, old]) {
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
  }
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
    // Sculpt one continuous lip and the rivulets flowing down its sides. The
    // vertices move with the wick, so the top stays sealed as the candle burns.
    const h = 1.75,
      base = 0.612;
    const candle = group(o, 0, base, 0);
    const tube = group(candle, 0, -base, 0);
    const tip = group(o, 0, 0, 0);
    const waxSkin = wax.clone();
    const profile = [
      [0, base],
      [0.226, base],
      [0.242, base + 0.03],
      [0.241, 0.93],
      [0.243, 1.11],
      [0.242, 1.27],
      [0.244, 1.34],
    ];
    for (let j = 0; j <= 28; j++) profile.push([0.245, 1.38 + (0.35 * j) / 28]);
    profile.push(
      [0.239, 1.755],
      [0.211, 1.769],
      [0.177, 1.759],
      [0.154, 1.732],
      [0.128, 1.699],
      [0.083, 1.689],
      [0, 1.687],
    );
    const pillar = turn(tube, waxSkin, profile, 0, 0, 100);
    const pos = pillar.geometry.attributes.position;
    const streams = Array.from({ length: 10 }, (_, j) => [
      0.628 * j + 0.3 * rand() + i * 0.28,
      0.05 + 0.282 * rand() ** 2,
      0.08 + 0.095 * rand(),
    ]);
    for (let k = 0; k < pos.count; k++) {
      const a = Math.atan2(pos.getX(k), pos.getZ(k)),
        r = Math.hypot(pos.getX(k), pos.getZ(k)),
        y = pos.getY(k);
      if (!r) continue;
      const rim = 0.023 * Math.cos(3 * a + i) + 0.015 * Math.sin(5 * a) + 0.011 * Math.cos(8 * a + i);
      let relief = 0.0025 * Math.sin(9 * a + y * 3) + 0.002 * Math.cos(a * 5 - y * 2);
      if (y > 1.34 && r > 0.23)
        for (const [angle, len, width] of streams) {
          const lateral = (Math.sin((a - angle + 0.16 * (h - y)) * 0.5) * 2) / width;
          const u = (y - h + len) / 0.028;
          relief +=
            0.035 *
            Math.exp(-lateral * lateral) *
            Math.max(0, Math.min(1, 1 + u)) *
            (0.75 + 0.45 * Math.exp(-u * u));
        }
      pos.setXYZ(
        k,
        (r + relief) * Math.sin(a),
        y + rim * Math.max(0, Math.min(1, (y - 1.37) * 3)) * Math.min(1, r * 5),
        (r + relief) * Math.cos(a),
      );
    }
    pillar.geometry.computeVertexNormals();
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
    for (let y = 0.757; y < 1.39; y += 0.3) tor(tube, 0.244, y, 0.0045, old);
    const pool = cyl(tip, 0, h - 0.053, 0, 0.129, 0.008, M(0xe5aa50, 0.24));
    pool.material.emissive.setHex(0xff8e16);
    cyl(tip, 0, h + 0.014, 0, 0.014, 0.141, ink).rotation.z = 0.18;
    const coal = bead(tip, -0.012, h + 0.076, 0, 0.018, M(0x412b1c));
    coal.material.emissive.setHex(0xff5c0a);
    const fire = group(tip, -0.01, h + 0.059, 0);
    const flame = new T.MeshBasicMaterial({ color: 0xffffff });
    const flameSkin = document.createElement('canvas');
    flameSkin.width = 256;
    flameSkin.height = 256;
    const fc = flameSkin.getContext('2d');
    const flameG = fc.createLinearGradient(0, 0, 0, 256);
    for (const [t, v] of [
      [0, '#ff7021'],
      [0.32, '#ffaa2e'],
      [0.64, '#fff598'],
      [0.79, '#fffcd8'],
      [1, '#a59afa'],
    ])
      flameG.addColorStop(t, v);
    fc.fillStyle = flameG;
    fc.fillRect(0, 0, 256, 256);
    flame.map = new T.CanvasTexture(flameSkin);
    flame.map.colorSpace = T.SRGBColorSpace;
    const f = turn(
      fire,
      flame,
      [
        [0, 0],
        [0.046, 0.022],
        [0.073, 0.054],
        [0.092, 0.105],
        [0.091, 0.15],
        [0.077, 0.195],
        [0.058, 0.247],
        [0.037, 0.302],
        [0.018, 0.36],
        [0, 0.45],
      ],
      0,
      0,
      40,
    );
    const p = f.geometry.attributes.position;
    for (let a = 0; a < p.count; a++) p.setX(a, p.getX(a) + 0.52 * (p.getY(a) - 0.08) ** 2);
    const halo = shade(fire, 0, 0.154, 0, 1.35, 1.35, '#ff8728ad');
    const heart = shade(fire, 0, 0.125, 0.093, 0.19, 0.285, '#fffdddff');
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
    displays.push({ print, fire, tip, candle, halo, heart, plume, coal, light, pool, waxSkin, x });
  }
  const spark = group(body, 0, 0, 0);
  bead(spark, 0, 0, 0, 0.031, new T.MeshBasicMaterial({ color: 0xfff5b6 })).castShadow = false;
  const bloom = shade(spark, 0, 0, 0, 0.56, 0.56, '#ff9919df');
  return { body, displays, spark, bloom };
}
export function positionClock(world, loc, opt) {
  const data = world.userData;
  if (!loc || !opt.clock) {
    if (data.timepiece) {
      data.timepiece.body.visible = false;
      data.timepiece.active = null;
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
    next = document.getElementById('clock1').parentElement.classList.contains('ticking') ? 0 : 1;
  if (clock.active !== next) {
    clock.began = opt.ease && clock.active != null && clock.match === opt.clock ? now : null;
    clock.active = next;
  }
  clock.match = opt.clock;
  const t = clock.began != null && opt.ease ? Math.min(1, (now - clock.began) / 910) : 1;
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
      const active = i === next;
      const urgent = side.main
        ? !side.periods && side.main <= 10000
        : side.periods === 1 && side.left <= 10000;
      const id = [text, active, flip, urgent].join('/');
      if (d.id !== id) {
        d.id = id;
        d.print(text, urgent, flip);
        const remaining = side.main
          ? side.main / Math.max(1, opt.clock.initial || opt.minutes * 60000)
          : side.left / Math.max(1, opt.clock.period);
        const height = 0.27 + 0.73 * Math.min(1, remaining);
        d.candle.scale.y = height;
        d.tip.position.y = (height - 1) * (1.75 - 0.612);
      }
      const strength = active ? smooth((t - 0.26) / 0.24) : 1 - smooth(t / 0.2);
      const settle = active ? Math.sin(13 * (t - 0.26)) * Math.sin(Math.PI * t) * 0.13 : 0;
      d.fire.visible = strength > 0;
      d.fire.scale.set(strength, strength * (1 + settle), strength);
      d.fire.rotation.z = settle;
      d.light.material.opacity = 0.48 * strength;
      d.waxSkin.emissiveIntensity = 0.32 * strength;
      d.pool.material.emissiveIntensity = 0.89 * strength;
      d.coal.material.emissiveIntensity = active ? strength : 1 - t;
      face(d.halo);
      face(d.heart);
      d.plume.visible = !active && t < 1;
      if (d.plume.visible) {
        face(d.plume);
        d.plume.scale.setScalar(0.35 + 0.81 * t);
        d.plume.position.y = 1.99 + 0.67 * t;
        d.plume.position.x = 0.14 * Math.sin(5 * t);
        d.plume.material.opacity = 0.81 * smooth(t / 0.21) * (1 - smooth((t - 0.28) / 0.72));
      }
      return id;
    })
    .join('|');
  // A single ember carries the turn across the two wicks. At rest there is no animation loop.
  const u = smooth((t - 0.05) / 0.32);
  clock.spark.visible = u > 0 && u < 1;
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
  return reading + '/' + t;
}
