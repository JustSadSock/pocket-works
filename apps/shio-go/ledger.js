import * as T from './three.min.js';
import { boardTexture } from './board.js';
import { carvedKey, legend, hovering } from './keys.js';
import { dispose } from './studio.js';
import { patina } from './candles.js';

// Local units are CSS pixels on the top sheet. Keep the changing text,
// range and accessible controls registered to that plane, even on zoom.
function layout(book) {
  const { offsetWidth: w, offsetHeight: h } = book;
  let x = w / 2,
    y = h / 2;
  for (let n = book; n; n = n.offsetParent) {
    x += n.offsetLeft;
    y += n.offsetTop;
  }
  const keys = [...book.querySelectorAll('.turnKeys button:not(.export)')].map((b) => {
    let x = -w / 2 + b.offsetWidth / 2,
      z = -h / 2 + b.offsetHeight / 2;
    for (let n = b; n && n !== book; n = n.offsetParent) {
      x += n.offsetLeft;
      z += n.offsetTop;
    }
    return { x, z, b, w: b.offsetWidth, h: b.offsetHeight };
  });
  return { x, y, w, h, keys };
}

function paperMap(w, h) {
  const c = document.createElement('canvas');
  c.width = 864;
  c.height = Math.max(320, Math.round((c.width * h) / w));
  const ctx = c.getContext('2d'),
    im = ctx.createImageData(c.width, c.height);
  let seed = 127;
  const noise = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  // Fibres and a warm pressure mark where each cut sheet meets the cover.
  for (let y = 0, p = 0; y < c.height; y++) {
    const line = noise() * 1.6;
    for (let x = 0; x < c.width; x++, p += 4) {
      const edge = Math.min(x, y, c.width - x, c.height - y);
      const v =
        noise() * 17 +
        line +
        26 * Math.exp(-edge / 15) +
        4 * Math.cos(x * 0.017 + y * 0.009) +
        2 * Math.sin(y * 0.034);
      im.data[p] = 246 - v * 0.68;
      im.data[p + 1] = 236 - v * 0.88;
      im.data[p + 2] = 211 - v;
      im.data[p + 3] = 255;
    }
  }
  ctx.putImageData(im, 0, 0);
  ctx.scale(c.width / w, c.height / h);
  const crease = ctx.createLinearGradient(0, 0, 0, 22);
  crease.addColorStop(0, '#764f232f');
  crease.addColorStop(0.52, '#69482716');
  crease.addColorStop(0.59, '#fffdf286');
  crease.addColorStop(1, '#fffdf200');
  ctx.fillStyle = crease;
  ctx.fillRect(0, 0, w, 22);
  ctx.fillStyle = '#976d4125';
  for (let i = 0; i < 1800; i++) ctx.fillRect(w * noise(), h * noise(), 0.5 + noise() * 2, 0.34);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 6;
  return map;
}
function bind(r, theme) {
  const group = new T.Group();
  const { w, h, keys } = r,
    small = h < 275;
  const base = small ? 8 : 12,
    D = small ? 16 : 23;
  const across = w / h > 2.15;
  const edge = keys.length && !across ? Math.round(keys[0].z - keys[0].h / 2 - 6) : h / 2 - 5;
  const length = edge + h / 2 - 2;
  const cool = [0, 7, 8].includes(theme);
  const mat = (color, props = {}) => new T.MeshStandardMaterial({ color, roughness: 0.84, ...props });
  const wood = new T.Texture(boardTexture(theme));
  wood.colorSpace = T.SRGBColorSpace;
  wood.needsUpdate = true;
  const hide = mat(cool ? 0x748c85 : 0x72523c, { map: wood, bumpMap: wood, bumpScale: 0.04 });
  const metal = mat(0xd8a65f, { metalness: 0.5, roughness: 0.39, ...patina() });
  const hole = mat(0x372615),
    paper = mat(0xfffaf3, { map: paperMap(w, length), roughness: 1, emissive: 0x221a0e });
  function put(geo, material, x, y, z) {
    const m = new T.Mesh(geo, material);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
    return m;
  }
  function block(width, height, depth, material, x, y, z, round = 1) {
    return put(new T.RoundedBoxGeometry(width, height, depth, 2, round), material, x, y, z);
  }
  block(w, base, h, hide, 0, base / 2, 0, 4);
  const sheets = [0xab875f, 0xf4d6a4, 0xc3a277, 0xf1ddb9].map((c) => mat(c));
  for (let i = 0; i < 5; i++) {
    const inc = (D - base - 1.2) / 5;
    block(
      w - 9 - 0.8 * Math.sin(i * 7),
      inc + 0.06,
      length - 1 + Math.sin(i * 8),
      sheets[i % 4],
      Math.cos(i * 3) * 0.4,
      base + inc * (i + 0.5),
      edge - length / 2,
      0.4,
    );
  }
  block(w - 10, 1.25, length, paper, 0, D - 0.6, edge - length / 2, 0.5);
  const radius = small ? 6.7 : 9.5;
  const wire = small ? 1.55 : 2.05;
  const ring = [];
  for (let j = 0; j <= 12; j++) {
    const a = (2 * Math.PI * j) / 12;
    ring.push(new T.Vector2(radius + wire * Math.cos(a), wire * Math.sin(a)));
  }
  const loop = new T.LatheGeometry(ring, 36);
  const socket = new T.SphereGeometry(wire * 1.92, 18, 10);
  const washers = new T.SphereGeometry(wire * 2.45, 18, 10);
  for (const side of [-1, 1])
    for (const n of [-1, 1]) {
      const x = side * (w * 0.277 + n * radius * 1.12);
      const z = -h / 2 + radius + 2;
      put(washers, metal, x, D - 0.13, z).scale.y = 0.13;
      put(socket, hole, x, D + 0.32, z).scale.y = 0.16;
      put(loop, metal, x, D - 1.1, z - radius).rotation.z = Math.PI / 2;
    }
  // Reuse the notched, engraved key geometry. Move only the caps on a press.
  const caps = keys.map(({ b, x, z, w, h }, i) => {
    const high = across ? D : base;
    const depth = Math.min(9, h * 0.21);
    const cap = carvedKey(
      b,
      w,
      h - 2,
      depth,
      false,
      i !== 2,
      boardTexture(i === 2 ? (cool ? theme : 2) : 1),
      i === 2 ? (cool ? 0x98ada5 : 0x926d56) : 0xfff2d6,
      legend(b),
      0,
    );
    cap.material.color.setHex(0xffffff);
    cap.position.set(x, high + depth / 2, z);
    cap.castShadow = cap.receiveShadow = true;
    group.add(cap);
    return { cap, origin: cap.position.y, depth };
  });
  // A short contact shadow complements the directional light at low pitch.
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  ctx.shadowColor = '#080502';
  ctx.shadowBlur = 9;
  ctx.fillRect(15, 15, 226, 226);
  const shade = put(
    new T.PlaneGeometry(w * 1.135, h * 1.135),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(c),
      opacity: 0.77,
      transparent: true,
      depthWrite: false,
    }),
    0,
    0.35,
    0,
  );
  shade.rotation.x = -Math.PI / 2;
  shade.castShadow = shade.receiveShadow = false;
  return { group, caps, D };
}

export function mountLedger(world, book, cam) {
  const data = world.userData;
  if (!book) {
    if (data.ledger) {
      world.remove(data.ledger.group);
      dispose(data.ledger.group);
      data.ledger = null;
    }
    return '';
  }
  book.dataset.bound = 'true';
  const r = layout(book);
  let { x, y } = r;
  const { w, h, keys } = r;
  const id = [w, h, cam.theme, ...keys.flatMap((k) => [k.x, k.z, k.w, k.h, k.b.textContent])].join('/');
  if (data.ledger?.id !== id) {
    if (data.ledger) {
      world.remove(data.ledger.group);
      dispose(data.ledger.group);
    }
    data.ledger = { id, ...bind(r, cam.theme) };
    world.add(data.ledger.group);
  }
  const { group, D, caps } = data.ledger;
  // Carry the annotations and their hit regions through the same short slide.
  if (book.arriving) {
    const t = Math.min(1, (performance.now() - book.arriving) / 395);
    const offset = 62 * (1 - t) ** 3;
    const dx = x > innerWidth * 0.6 ? offset : 0,
      dy = dx ? 0 : offset;
    x += dx;
    y += dy;
    book.style.translate = dx + 'px ' + dy + 'px';
    if (t < 1) cam.redraw();
    else book.arriving = 0;
  }
  const { a, t, S, cx, cy, f } = cam;
  const sin = Math.sin(t),
    cos = Math.cos(t);
  const off = y - cy,
    dx = x - cx;
  let k = 1,
    Z,
    U,
    A;
  // Invert the camera at the sheet centre. Account for perspective at
  // the two outside corners, including a board offset to the left.
  for (let j = 0; j < 4; j++) {
    U = D * k - 0.89 * S;
    Z = (off * (1 - (U * cos) / f) + U * sin) / (cos + (off * sin) / f);
    A = 1 - (Z * sin + U * cos) / f;
    if (j < 3) {
      const near = A - (h * 0.5 * k * sin) / f;
      const wide = Math.max(
        0.72,
        Math.min(1.04, (Math.min(r.x, innerWidth - r.x) * 2 - 12) / (w + (h * sin * Math.abs(dx)) / f)),
      );
      k = near * wide;
    }
  }
  const X = dx * A;
  group.rotation.y = a;
  group.scale.setScalar(k / S);
  group.position.set((X * Math.cos(a) + Z * Math.sin(a)) / S, 0, (Z * Math.cos(a) - X * Math.sin(a)) / S);
  const m = k / A,
    v = (-sin * m) / f;
  book.style.transform =
    'matrix3d(' + [m, 0, 0, 0, -dx * v, cos * m - off * v, 0, v, 0, 0, 1, 0, 0, 0, 0, 1].join(',') + ')';
  let state = '';
  for (const [i, key] of keys.entries()) {
    const { cap, origin, depth } = caps[i];
    const pressed = key.b.matches(':active:enabled'),
      hot = hovering(key.b);
    cap.position.y = origin - (pressed ? depth * 0.58 : 0);
    cap.material.color.setScalar(key.b.disabled ? 0.53 : 1);
    cap.material.emissive.setHex(hot && !pressed ? 0x150d05 : 0);
    state += key.b.disabled ? 'd' : pressed ? 'p' : hot ? 'h' : 'n';
  }
  return [id, state, k, X, Z, a].join('|');
}
