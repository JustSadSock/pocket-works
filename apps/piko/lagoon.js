// Coordinates on the lee side of the pier. +Y runs out into the pond, Z is up.
import * as T from './assets/table.min.js';
const pi = Math.PI,
  sin = Math.sin,
  cos = Math.cos;
const vec = (...a) => new T.Vector3(...a);
const zAxis = vec(0, 0, 1);
const sat = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => sat(x) ** 2 * (3 - 2 * sat(x));
const blend = (a, b, t) => a + (b - a) * t;
const ink = '#112e42',
  cream = '#fff4c8',
  honey = '#ffb429',
  red = '#ff432b',
  teal = '#0b696b';
const colors = ['#ff751f', '#14c5c3', '#ff4566', '#ffd527', '#885afa', '#fff7df'];
const fin = ['#b03418', '#145899', '#bf1641', '#ef7618', '#61318e', '#f49121'];
const joint = (parent, x = 0, y = 0, z = 0) => {
  const a = new T.Group();
  parent.add(a);
  a.position.set(x, y, z);
  return a;
};
function swimmer(g, i, model) {
  const body = joint(g),
    tail = joint(body, -18);
  const b = model(body, 49, true),
    t = model(tail, 44, true);
  const c = colors[i],
    h = fin[i],
    deep = [11, 9, 13, 15, 11, 9][i];
  b.oval(0, 0, 0, 22, 10, deep, c);
  b.oval(3, 0, -deep * 0.39, 17, 9, deep * 0.62, cream);
  b.oval(-4, 0, deep * 0.89, 10, 2.3, 4, h, 0, 0.24);
  b.oval(20, 0, -2, 3, 4, 2.3, h);
  for (const s of [-1, 1]) {
    b.oval(11, 7.2 * s, 3, 5, 3.5, 5, cream);
    b.oval(12.2, 9.7 * s, 3.7, 2.9, 1.9, 3.1, ink);
    b.oval(13, 11 * s, 5, 1, 1, 1, '#ffffff');
    b.oval(-4, 10 * s, -1, 8, 4.4, 2.5, h, 0, 0.04, -s * 0.62);
    t.oval(-5, 0, 4 * s, 10, 2.7, 4.8, h, 0, s * 0.55);
    if (i === 5) t.oval(-12, 0, 7 * s, 11, 2, 3.5, honey, 0, s * 0.25);
  }
  for (let n = 0; n < (i % 3) + 1; n++) {
    const x = 3 - 6 * n;
    b.oval(x, 0, deep * 0.47, 2.3, 9.6, deep * 0.59, i === 5 ? red : i === 3 ? h : cream, 0, 0.095);
  }
  if (i === 3) for (let n = 0; n < 6; n++) b.oval(-4 + 3 * n, 0, deep, 1, 1, 3, honey);
  b.finish(false);
  t.finish(false);
  return { body, tail };
}
function tube(g, model, col, r, r2 = r) {
  const m = model(g, 32, true);
  m.lathe(0, 0, 0.5, r2, r, 1, col);
  return m.finish(false);
}
function span(mesh, a, b) {
  mesh.position.copy(a);
  const dir = b.clone().sub(a);
  mesh.scale.z = dir.length();
  mesh.quaternion.setFromUnitVectors(zAxis, dir.normalize());
}
function glass(g, r, z, col, opacity) {
  const a = new T.Mesh(
    new T.SphereGeometry(1, 28, 16),
    new T.MeshPhongMaterial({
      color: col,
      shininess: 70,
      specular: 0xffffff,
      transparent: true,
      opacity,
      depthWrite: false,
    })
  );
  a.position.z = z;
  a.scale.set(r, r, r * 0.91);
  g.add(a);
  return a;
}
export function bowl(g, o, model) {
  const m = model(g, 58, true);
  m.lathe(0, 0, 4, 43, 47, 8, '#9b492d');
  m.ring(0, 0, 8, 41, 3, honey);
  m.lathe(0, 0, 11, 34, 38, 6, teal);
  m.ring(0, 0, 87, 30, 2.8, '#aafff8');
  m.ring(0, 0, 83, 33, 1.4, cream);
  m.oval(0, 0, 16, 34, 34, 6, '#ebb468');
  for (let i = 0; i < 10; i++) {
    const a = i * 2.4;
    m.oval(27 * cos(a), 27 * sin(a), 24 + (i % 3), 3, 3, 6 + (i % 5), i % 2 ? '#18bd80' : '#73e14e', 0.32);
    if (i % 3 === 1) m.oval(19 * cos(a), 17 * sin(a), 46 + 3 * i, 1.5, 1.5, 1.5, cream);
  }
  m.oval(-32, -31, 65, 3, 2, 9, '#c8ffff', -0.41, -0.45);
  m.oval(-37, -28, 52, 2, 2, 3, cream);
  m.finish();
  glass(g, 48, 51, '#5dd6ff', 0.18);
  glass(g, 44, 47, '#12d7d7', 0.18);
  const types = colors.map((_, i) => i).filter((i) => o.types & (1 << i));
  // A resident minnow keeps the aquarium alive before the first expedition.
  const fish = (types.length ? types : [0]).map((i) => swimmer(g, i, model));
  g.userData.aquarium = fish;
}
export function swimBowl(fish, time, tap) {
  fish.forEach(({ body, tail }, j) => {
    const a = time * (0.73 + 0.07 * j) + j * 2.4 + tap * 1.6;
    body.position.set(21 * sin(a), -22 * cos(a), 48 + 11 * sin(a * 0.97 + j) + tap * 7);
    body.rotation.z = a;
    body.scale.setScalar(fish.length < 3 ? 0.62 : 0.46);
    tail.rotation.z = 0.5 * sin(time * 7 + j + tap * 5);
  });
}
export function fishingPole(g, model) {
  const m = model(g, 52);
  m.lathe(0, 0, 0, 5, 5.7, 56, '#74442a');
  for (let j = 0; j < 9; j++) m.ring(0, 0, -24 + j * 5, 5.05, 1, j % 3 ? '#cf7734' : honey);
  m.lathe(0, 0, 29, 5, 6, 10, ink);
  m.lathe(0, 0, 35, 4, 4, 5, honey);
  m.oval(-10, 0, 24, 11.5, 6.7, 11.5, teal);
  m.ring(-10, -5, 24, 9, 1.55, honey, pi / 2);
  m.lathe(-10, -6, 24, 7, 7, 2.3, '#ef6537', pi / 2);
  m.finish(false);
  const crank = joint(g, -10, -9, 24),
    c = model(crank);
  c.slab(-4, 0, 0, 11, 2, 2, 0.75, cream);
  c.oval(-9, -3, 0, 2, 4, 2.5, ink);
  c.finish(false);
  return crank;
}
export function poleOnRest(g, model) {
  const rest = joint(g, 0, 0, 11);
  rest.rotation.y = pi / 2;
  const m = model(rest, 54);
  fishingPole(rest, model);
  m.lathe(0, 0, 67, 1.1, 3.4, 64, red);
  for (let j = 0; j < 4; j++) m.ring(0, 0, 43 + 17 * j, 3, 1, honey);
  m.finish(false);
  const c = model(g, 48);
  c.oval(86, 0, 13, 7, 7, 12, cream);
  c.oval(86, 0, 17, 7.4, 7.4, 8, red);
  c.ring(86, 0, 13, 7, 1.2, ink);
  c.finish(false);
}
// The lagoon is part of the world even during camera travel. No second renderer.
export function water(g, model, canvas, print) {
  const floor = model(g, 8, true, null, true);
  const water = -175;
  const gfx = canvas(
    1100,
    1000,
    (c, w, h) => {
      const grad = c.createLinearGradient(0, h, 0, 0);
      ['#86f0cc', '#33cec8', '#1393bf', '#206898'].forEach((color, i) =>
        grad.addColorStop([0, 0.18, 0.56, 1][i], color)
      );
      c.fillStyle = grad;
      c.fillRect(0, 0, w, h);
      for (let j = 0; j < 850; j++) {
        const x = w * (0.5 + 0.49 * sin(j * 31.09)),
          y = h * (0.5 + 0.5 * cos(1.63 * j));
        c.beginPath();
        c.ellipse(x, y, 4 + (j % 18), 2 + (j % 5), 0.3 * sin(j), 0, pi * 2);
        c.strokeStyle = j % 2 ? '#efffff20' : '#03668d11';
        c.lineWidth = 1.5;
        c.stroke();
      }
    },
    1.6
  );
  print(g, gfx, 2350, 1700, 0, 0, 850, -236);
  floor.slab(0, 1500, -257, 7200, 3150, 32, 0, '#228bae');
  for (let s of [-1, 1])
    for (let j = 0; j < 9; j++) {
      const y = 128 + j * 246;
      floor.oval(1130 * s, y, -139, 339, 220, 315 + sin(j) * 99, j % 2 ? '#54bb8f' : '#278788');
      floor.oval(965 * s, y, -212, 274, 260, 135, '#ffd283');
      floor.oval(975 * s, y, -199, 255, 244, 143, '#65bf64');
    }
  for (let j = -6; j <= 6; j++) {
    const x = j * 285,
      y = 1250 + 180 * cos(j * 4.8);
    floor.oval(x, y, 40, 284, 295, 230 + 160 * sin(j * 1.68), '#67bc91');
    floor.oval(x, y - 175, -120, 276, 177, 180 + 120 * cos(j * 2.26), '#269576');
    floor.oval(x, y - 220, -193, 250, 202, 77, '#f9c171');
  }
  for (let j = 0; j < 16; j++) {
    const x = (j % 2 ? 1 : -1) * (245 + 78 * sin(j * 4.1) + j * 12),
      y = 140 + j * 40;
    floor.oval(x, y, -193, 75, 90, 48 + (j % 5) * 6, j % 2 ? '#607c92' : '#688580');
    floor.oval(x, y, -165, 73, 85, 24 + (j % 5) * 6, j % 3 ? '#7cc744' : '#35ad60');
    for (let k = 0; k < 1 + (j % 4); k++) {
      floor.oval(x + 17 * k, y, -116, 5, 6, 42, '#409252', 0, 0.4 * sin(j + k));
      floor.lathe(x + 18 * k, y - 6, -100, 2, 2, 92, '#8ea639');
      floor.oval(x + 18 * k, y - 6, -52, 5, 5, 12, '#bd6239');
    }
  }
  for (let j = 0; j < 20; j++) {
    const a = j * 17.43,
      x = (j % 2 ? 1 : -1) * (134 + 66 * sin(a) + j * 5),
      y = 195 + 23 * j + cos(a) * 65;
    const pad = new T.CylinderGeometry(23, 23, 3, 16, 1, false, 0, pi * 1.86);
    floor.add(pad, j % 2 ? '#50c546' : '#78d946', x, y, water + 2, pi / 2, 0, a);
    if (j % 3 === 0) {
      for (let k = 0; k < 7; k++)
        floor.oval(
          x + 9 * cos(k * 0.898),
          y + 9 * sin(k * 0.898),
          water + 10,
          12,
          5,
          5,
          j % 2 ? '#ff77a0' : cream,
          0,
          -0.53,
          k * 0.898
        );
      floor.oval(x, y, water + 13, 7, 7, 5, honey);
    }
  }
  // Boathouse on stilts, striped awning and little flags across the far bank.
  for (let i = 0; i < 2; i++) {
    const x = -118 + i * 244,
      y = 870 - 38 * i;
    for (const s of [-1, 1]) {
      floor.lathe(x + s * 66, y, -116, 8, 8, 154, '#9c4b2e');
      floor.slab(x + s * 42, y, 73, 101, 143, 14, 3, i ? teal : red, 0, 0);
      floor.slab(x + s * 50, y - 55, -9, 29, 5, 38, 2, cream);
      floor.slab(x + s * 50, y - 59, -9, 24, 4, 32, 2, '#20778f');
      floor.slab(x + s * 50, y - 62, -9, 2, 2, 33, 0, cream);
      floor.slab(x + s * 50, y - 62, -9, 25, 2, 2, 0, cream);
      floor.slab(x + s * 65, y - 68, -13, 6, 9, 100, 1, cream);
      floor.ring(x + s * 56, y - 80, -36, 12, 3, red, pi / 2);
    }
    floor.slab(x, y, -62, 188, 155, 14, 3, '#a25a36');
    floor.slab(x, y, 5, 148, 110, 124, 4, i ? '#f8974c' : '#ffeea3');
    floor.slab(x, y - 56, -9, 56, 6, 92, 2, teal);
    for (let j = -4; j <= 4; j++)
      floor.slab(x + j * 20, y - 65, 43, 20, 53, 8, 2, j % 2 ? cream : i ? '#0ba097' : '#fc4d3a', 0.22);
    floor.lathe(x, y, 113, 2, 2, 94, cream);
    floor.slab(x + 19, y, 142, 38, 2, 23, 1, i ? red : honey);
  }
  floor.finish(false);
  const sheen = canvas(
    1024,
    1024,
    (c, w, h) => {
      c.fillStyle = '#4bfbf637';
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 560; i++) {
        c.beginPath();
        c.ellipse((i * 441.83) % w, (i * 117.374) % h, 1 + (i % 11), 0.45 + (i % 2), 0.042, 0, pi * 2);
        c.fillStyle = i % 4 ? '#eaffff50' : '#fffedfbd';
        c.fill();
      }
    },
    1
  );
  print(g, sheen, 1536, 1280, 0, 0, 640, water, true);
  const wake = model(g, 13, true, null, true);
  for (let j = 0; j < 83; j++)
    wake.oval(
      340 * sin(j * 17),
      220 + 513 * ((j * 0.283) % 1),
      water + 0.32,
      4 + 5 * cos(j * 2) ** 2,
      0.88,
      0.44,
      j % 2 ? '#c2ffff' : '#64d8f5'
    );
  g.userData.sparkle = wake.finish(false);
  const dock = model(g, 16, true);
  for (let i = 0; i < 4; i++) {
    const y = i * 53 - 34;
    dock.slab(0, y, -82, 940, 52, 22, 3, i % 2 ? '#df8b4b' : '#ea9e55');
    for (let j = 0; j < 7; j++)
      dock.oval(225 * sin(i + j * 3), y + sin(j * 14) * 20, -70.94, 17 + j * 3, 0.75, 0.14, '#c87935');
    for (const x of [-164, 164, -62, 62]) dock.lathe(x, y, -71, 2, 2, 2, '#894525');
  }
  for (const x of [-234, 234]) {
    dock.lathe(x, 136, -135, 23, 24, 193, '#84361d');
    for (let j = 0; j < 4; j++) dock.ring(x, 136, -48 - j * 7, 24, 4, '#ffc76d');
  }
  dock.finish(false);
}
export function tackle(g, o, model, hands, canvas, print, card, coin, type) {
  const school = colors.map((_, i) => swimmer(g, i, model));
  const ripple = Array.from({ length: 4 }, () => {
    const m = model(g, 15);
    m.ring(0, 0, 0, 27, 0.85, '#defeff');
    return m.finish(false);
  });
  const drop = Array.from({ length: 9 }, () => {
    const m = model(g, 42);
    m.oval(0, 0, 0, 2, 2, 4, '#d6fffb');
    return m.finish(false);
  });
  const cork = joint(g),
    c = model(cork, 53);
  c.lathe(0, 0, 3, 1.55, 1.55, 52, ink);
  c.lathe(0, 0, 30, 2.8, 2.8, 13, red);
  c.oval(0, 0, 0, 10, 10, 16, cream);
  c.oval(0, 0, 6, 10.2, 10.2, 12, red);
  c.ring(0, 0, 3, 10, 1.7, ink);
  c.finish(false);
  const handle = joint(g),
    crank = fishingPole(handle, model);
  const rod = Array.from({ length: 14 }, (_, i) =>
    tube(g, model, i % 4 === 0 ? honey : i < 9 ? red : ink, 3.1 - i * 0.155, 3.1 - (i + 1) * 0.155)
  );
  const line = Array.from({ length: 5 }, () => tube(g, model, '#ffffd9', 0.62));
  const paw = hands(o.look);
  g.add(paw);
  const bucket = joint(g),
    b = model(bucket, 47);
  b.add(new T.CylinderGeometry(31, 24, 48, 32, 1, true), teal, 0, 0, 24, pi / 2);
  b.lathe(0, 0, 18, 30, 25, 30, '#187590');
  b.ring(0, 0, 48, 31, 3, honey);
  b.ring(0, 0, 6, 25, 2, red);
  b.ring(0, 0, 39, 32, 1.8, cream, pi / 2);
  b.finish(false);
  const label = canvas(92, 52, () => {});
  const count = print(bucket, label, 34, 20, 3, 0, -33, 34, true, 0.79);
  const find = joint(g),
    loot = [];
  for (const key of [5, 7, 6, 4]) {
    const face = joint(find),
      m = model(face);
    m.slab(0, 0, 0, 43, 61, 2.3, 2, cream);
    m.finish(false);
    print(
      face,
      canvas(200, 280, (c) => card(c, 111 + key - 4)),
      43,
      61,
      3,
      0,
      0,
      1.4
    );
    loot[key] = face;
  }
  for (const n of [0.5, 1, 2]) {
    const face = joint(find),
      m = model(face);
    m.lathe(0, 0, 0, 20, 20, 5, n === 2 ? honey : n === 1 ? '#bde4ef' : '#cf754b');
    m.finish(false);
    print(
      face,
      canvas(100, 100, (c) => coin(c, n === 2 ? false : n === 1 ? true : 0.25)),
      41,
      41,
      20,
      0,
      0,
      2.6,
      true
    );
    loot[n] = face;
  }
  const pearl = model(find, 90);
  pearl.oval(0, 0, 0, 16, 16, 16, '#fad7ff');
  pearl.oval(-6, -10, 10, 4, 3, 4, cream);
  loot[0] = pearl.finish(false);
  const stash = [0.5, 0, 5, 7, 4, 6].map((v, i) => {
    const face = loot[v].clone();
    bucket.add(face);
    face.position.set(-12 + 12 * (i % 3), 2 + 6 * (i % 2), 44 + i * 2);
    face.scale.setScalar(v > 2 ? 0.5 : 0.55);
    face.rotation.set(0.52, 0.12, 0.29 * i);
    return { face, v };
  });
  const catchFish = colors.map((_, i) => swimmer(bucket, i, model));
  const shadow = model(g);
  shadow.oval(0, 0, 0, 14, 14, 1, '#168fb1');
  const spot = shadow.finish(false);
  const placard = model(bucket, 15);
  placard.slab(0, -29, 30, 34, 4, 20, 2, cream, -0.78);
  placard.finish(false);
  const shadows = school.map(() => {
    const m = model(g, 10, true);
    m.oval(0, 0, 0, 23, 10, 1, '#0c6c8e');
    const a = m.finish(false);
    a.material.transparent = true;
    a.material.opacity = 0.36;
    return a;
  });
  let shown = -1;
  g.userData.fishing = (o, time, t, reduce, age) => {
    const wait = o.state === 'wait',
      bite = o.state === 'bite',
      land = o.state === 'land',
      miss = o.state === 'miss';
    const load = o.lift?.catch || { kind: 'fish', species: o.lift?.fish || 0 };
    const aim = o.aim || { x: 0, y: 381 };
    const hx = o.half;
    const reel = land || miss ? ease(t / 0.63) : 0;
    const cast = wait ? 1 - ease(t / 0.53) : 0;
    const dunk = bite ? ease(t / 0.16) : 0;
    const tension = sin(pi * reel) + dunk * 0.42;
    const wave = reduce ? 0 : sin(time * 3);
    const base = vec(hx * 0.59, 119, -39 + 3 * wave + 15 * tension);
    const bend = cast * 1.28 + reel * 0.42 * (1 - ease((t - 0.64) / 0.49));
    const direction = vec(-0.21 + aim.x * 0.00042, 1, -0.02 + 0.046 * wave + bend - 0.14 * dunk).normalize();
    handle.position.copy(base);
    handle.quaternion.setFromUnitVectors(zAxis, direction);
    crank.rotation.y = 16 * reel - 9 * cast + wave * 0.27;
    paw.userData.rig.paws.forEach((v, j) => {
      v.visible = j === 1;
      v.scale.setScalar(0.78);
      v.rotation.set(-0.08, 0, pi + 0.34);
      v.position.copy(base).add(vec(2, -16, -4));
    });
    const tip = base.clone().addScaledVector(direction, 36);
    const next = vec();
    rod.forEach((v, i) => {
      const p = i / rod.length;
      const slope = (0.11 + 0.68 * tension + 0.58 * sin(cast * pi)) * p * p;
      next.copy(tip).addScaledVector(vec(direction.x, direction.y, direction.z - slope).normalize(), 12.2);
      span(v, tip, next);
      tip.copy(next);
    });
    const bx = -hx * 0.62,
      by = 128;
    bucket.position.set(bx, by, -71);
    bucket.scale.setScalar(0.62);
    const n = Math.max(0, o.count - Number(age < 0.92));
    if (n !== shown) {
      shown = n;
      const ctx = label.getContext('2d');
      ctx.clearRect(0, 0, 92, 52);
      type(ctx, String(n), 46, 26, 36, ink, 83);
      count.material.map.needsUpdate = true;
    }
    const a = vec(aim.x, aim.y, -173 + wave * 3 + dunk * (-34 + sin(time * 23) * 8));
    if (o.state === 'idle') a.set(tip.x - 7, tip.y, -115 + wave * 4);
    if (wait || reel) a.lerp(vec(tip.x - 7, tip.y, -115 + wave * 4), cast || reel);
    a.z += 48 * sin(cast * pi) + 42 * sin(reel * pi);
    cork.position.copy(a);
    cork.rotation.y = 0.1 * wave + sin(time * 22) * 0.24 * dunk + 0.42 * cast;
    const last = tip.clone();
    if (land && t < 0.66)
      a.copy(vec(aim.x, aim.y, -184).lerp(vec(0, 211, 8), ease(t / 0.51))).lerp(
        cork.position,
        ease((t - 0.5) / 0.16)
      );
    line.forEach((v, i) => {
      const p = (i + 1) / line.length;
      next.lerpVectors(tip, a, p);
      next.z -= sin(p * pi) * (1 - dunk) * 9;
      span(v, last, next);
      last.copy(next);
    });
    const water = wait || bite;
    cork.visible = !land || t > 0.6;
    spot.visible = water;
    spot.position.set(aim.x, aim.y, -178);
    ripple.forEach((r, i) => {
      const f = reduce ? 0.27 : (time * (bite ? 1.62 : 0.57) + i / 4) % 1;
      r.visible = ((water && cast < 0.14) || (land && t < 0.55)) && f < 0.86;
      r.position.set(aim.x, aim.y, -173 + i * 0.3);
      r.scale.setScalar(0.51 + f * (bite ? 2.9 : 2.08));
    });
    drop.forEach((r, i) => {
      const p = (wait ? t - 0.39 : t) * 2.11 - i * 0.025;
      r.visible = p > 0 && p < 1 && (water || land) && !reduce;
      r.position.set(
        aim.x + p * 56 * sin(7 * i),
        aim.y + p * 48 * cos(7 * i),
        -169 + (39 + 18 * sin(i)) * 4 * p * (1 - p)
      );
    });
    const toBucket = ease((age - 0.6) / 0.44);
    const species = load.species || 0;
    const caught = age < 1.05;
    const from = o.lift?.aim || aim;
    for (const { face, v } of stash) {
      const stored = v === 0 ? o.basket?.pearls : v === 0.5 ? o.basket?.fish : o.basket?.gifts.includes(v);
      face.visible =
        !!stored &&
        !(
          caught &&
          (v === load.key || (load.kind === 'coin' && v === 0.5) || (load.kind === 'pearl' && v === 0))
        );
    }
    const prize = vec(from.x, from.y, -192)
      .lerp(vec(0, 211, 8), ease(age / 0.51))
      .lerp(vec(bx, by, -25), toBucket);
    prize.z += sin(pi * toBucket) * 53;
    find.visible = caught && load.kind !== 'fish';
    find.position.copy(prize);
    find.rotation.set(1 + sin(t * 11) * 0.13, 0.12 * (1 - toBucket), sin(t * 7) * 0.19);
    find.scale.setScalar(1 - 0.82 * toBucket);
    for (const v of find.children) v.visible = v === loot[load.key ?? load.amount ?? 0];
    const at = caught ? (o.school + 5) % 6 : (o.school ?? 0);
    school.forEach(({ body, tail }, i) => {
      const q = time * (0.41 + 0.043 * i) + i * 2.34;
      const approach = water && at === i ? (bite ? 1 : ease((t - 0.22) / 1.2)) : 0;
      body.position.set((97 + 19 * sin(i * 5)) * sin(q), 275 + i * 49 + cos(q) * 35, -203 + 6 * sin(q * 3));
      body.position.lerp(vec(aim.x - 24, aim.y, -194), approach);
      body.rotation.set(0.1, 0.11 * sin(q), Math.atan2(-52 * sin(q), 103 * cos(q)) * (1 - approach));
      body.visible = !(caught && i === at);
      shadows[i].visible = body.visible;
      shadows[i].position.set(body.position.x + 8, body.position.y - 6, -229);
      shadows[i].rotation.z = body.rotation.z;
      body.scale.setScalar(1 + 0.15 * (i % 3));
      tail.rotation.z = 0.59 * sin(9 * time + i + 8 * approach);
    });
    catchFish.forEach(({ body, tail }, j) => {
      const held = caught && load.kind === 'fish' && j === species;
      body.visible = held || ((o.species >> j) & 1) !== 0;
      if (held) {
        body.position
          .copy(prize)
          .sub(bucket.position)
          .multiplyScalar(1 / 0.62);
        body.rotation.set(0.24, 0.22 * sin(t * 17), 0.2);
        body.scale.setScalar(1.38 - toBucket * 0.9);
      } else {
        body.position.set(9 * cos(j * 4), 10 * sin(j * 4), 40 + j * 1.1);
        body.rotation.set(0, 0.21, j * 1.25);
        body.scale.setScalar(0.52);
      }
      tail.rotation.z = 0.55 * sin(time * 13 + j);
    });
  };
}
