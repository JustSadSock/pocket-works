import * as T from './assets/table.min.js';
import { finishMaterial } from './materials.js';
import { reels, symbols } from './rules.js';
import { cloth, card, reelIcon, type } from './print.js';
import { gold, inks, navy, white } from './art.js';
// Piko has one WebGL surface. CPU renderers pay the texture filtering and
// triangle setup cost every frame, even for the scenery behind the table.
let software = false;
export function setSoftwareRendering(value) {
  software = !!value;
}
export function canvas(w, h, paint, ratio = 2.5) {
  const c = document.createElement('canvas');
  const r = Math.min(ratio, 2048 / Math.max(w, h));
  c.width = Math.ceil(w * r);
  c.height = Math.ceil(h * r);
  const ctx = c.getContext('2d');
  ctx.scale(c.width / w, c.height / h);
  paint(ctx, w, h);
  return c;
}
function texture(c) {
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = software ? 1 : 4;
  return map;
}
export function dispose(obj) {
  obj?.traverse?.((a) => {
    a.geometry?.dispose();
    a.material?.map?.dispose();
    a.material?.dispose();
  });
  obj?.removeFromParent?.();
}
function shape(w, h, r) {
  const a = w / 2,
    b = h / 2,
    t = new T.Shape();
  r = Math.max(0.01, Math.min(r, a - 0.01, b - 0.01));
  t.moveTo(-a + r, -b);
  t.lineTo(a - r, -b);
  t.quadraticCurveTo(a, -b, a, -b + r);
  t.lineTo(a, b - r);
  t.quadraticCurveTo(a, b, a - r, b);
  t.lineTo(-a + r, b);
  t.quadraticCurveTo(-a, b, -a, b - r);
  t.lineTo(-a, -b + r);
  t.quadraticCurveTo(-a, -b, -a + r, -b);
  return t;
}
function place(group, mesh, x, y, z, rx = 0, ry = 0, rz = 0) {
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz, 'ZXY');
  group.add(mesh);
  return mesh;
}
// Batch the lacquered parts of each independent object, keeping its local pivot.
// The inked surfaces below stay separate so that their paper stock can be reprinted.
function model(group, gloss = 24, simplifySmallParts = false, coating = gloss > 40 ? 'enamel' : null) {
  const parts = [];
  function add(geo, col, x, y, z, rx = 0, ry = 0, rz = 0) {
    if (geo.index) geo = geo.toNonIndexed();
    if (rx) geo.rotateX(rx);
    if (ry) geo.rotateY(ry);
    if (rz) geo.rotateZ(rz);
    geo.translate(x, y, z);
    const c = new T.Color(col),
      a = new Float32Array(geo.attributes.position.count * 3);
    for (let i = 0; i < a.length; i += 3) {
      const shade = geo.attributes.tint?.getX(i / 3) ?? 1;
      a[i] = c.r * shade;
      a[i + 1] = c.g * shade;
      a[i + 2] = c.b * shade;
    }
    geo.deleteAttribute('tint');
    geo.setAttribute('color', new T.Float32BufferAttribute(a, 3));
    parts.push(geo);
  }
  const slab = (x, y, z, w, h, d, r, col, rx, rz) =>
    add(r ? new T.RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d), col, x, y, z, rx, 0, rz);
  const oval = (x, y, z, a, b, c, col, rx, ry, rz) => {
    // Spend the tessellation budget on the curved silhouettes and specular
    // areas. Tiny pupils, pins, far islands and pond bubbles use shorter rings.
    const size = Math.max(a, b, c);
    const focus = size >= 23 && size <= 75 && (coating === 'toy' || gloss >= 70);
    let segments = software ? 12 : 16;
    if (focus) segments = software ? 16 : 24;
    else if (size <= 12 || (simplifySmallParts && size <= 18)) segments = software ? 8 : 10;
    else if (size <= 22 || size > 80) segments = software ? 10 : 12;
    add(
      new T.SphereGeometry(1, segments, Math.round(segments * 0.625)).scale(a, b, c),
      col,
      x,
      y,
      z,
      rx,
      ry,
      rz
    );
  };
  const lathe = (x, y, z, r1, r2, h, col, rx = 0, ry = 0, rz = 0) =>
    add(
      new T.CylinderGeometry(r1, r2, h, Math.max(r1, r2) < 6 ? 10 : Math.max(r1, r2) < 19 ? 16 : 24),
      col,
      x,
      y,
      z,
      Math.PI / 2 + rx,
      ry,
      rz
    );
  const ring = (x, y, z, r, thick, col, rx = 0) =>
    add(new T.TorusGeometry(r, thick, thick < 2 ? 4 : 6, r < 12 ? 16 : r < 25 ? 24 : 36), col, x, y, z, rx);
  function relief(path, x, y, z, d, b, col, rz = 0) {
    const geo = new T.ExtrudeGeometry(path, {
      depth: d - 2 * b,
      bevelEnabled: b > 0,
      bevelSegments: 2,
      bevelSize: b,
      bevelThickness: b,
      curveSegments: d > 10 ? 10 : b < 0.8 ? 3 : 5,
    });
    add(geo, col, x, y, z + b, 0, 0, rz);
  }
  function finish(shadow = true, surface = coating) {
    if (!parts.length) return;
    const mesh = new T.Mesh(
      T.mergeGeometries(parts),
      new T.MeshPhongMaterial({
        vertexColors: true,
        shininess: gloss,
        specular: gloss > 42 ? 0x663910 : 0x28211d,
      })
    );
    finishMaterial(mesh.material, surface);
    mesh.castShadow = shadow;
    mesh.receiveShadow = shadow;
    group.add(mesh);
    parts.forEach((p) => p.dispose());
    parts.length = 0;
    return mesh;
  }
  return { add, slab, oval, lathe, ring, relief, finish };
}
function print(g, pic, w, h, r, x, y, z, alpha = false, rx = 0, rz = 0, surface) {
  const geo = new T.ShapeGeometry(shape(w, h, r), r <= 5 ? 3 : 6);
  const { uv, position: p } = geo.attributes;
  for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / w, 0.5 + p.getY(i) / h);
  const m = new T.Mesh(
    geo,
    new T.MeshPhongMaterial({
      map: texture(pic),
      transparent: alpha,
      depthWrite: !alpha,
      shininess: 20,
      specular: 0x0b0b0b,
      emissive: 0x060505,
    })
  );
  finishMaterial(m.material, surface);
  m.receiveShadow = true;
  return place(g, m, x, y, z, rx, 0, rz);
}
const caramel = '#b96630',
  birch = '#f4b869',
  wood = '#8f4426',
  brass = '#ffa832',
  pine = '#10584f';
const pi = Math.PI;

// Z is height. The edge and seats stay fixed while the camera visits the stand,
// the market and the near rack. The stage also exists behind every dialog.
export function studio(wide, span) {
  const group = new T.Group(),
    { slab, lathe, oval, ring, finish } = model(group);
  const tw = wide ? Math.max(1030, span * 1.07) : Math.max(665, span * 1.22),
    th = wide ? 743 : 974,
    cy = wide ? 57 : 87;
  const r = wide ? 230 : 260;
  group.userData.felt = { edge: new T.Vector3(tw / 2 - r, th / 2 - r, cy), radius: r - 27 };
  const body = model(group);
  for (const [z, d, margin, col, b] of [
    [-78, 51, 0, wood, 8],
    [-37, 11, 7, brass, 3],
    [-28, 24, 10, caramel, 6],
    [-23, 3, 11, '#793523', 1],
    [-20, 2, 11, '#ffbb54', 0.75],
    [-16, 13, 0, birch, 4],
    [-7, 6, -17, wood, 2],
    [-5, 4.45, -21, gold, 1.5],
    [-3, 2.7, -25, pine, 1],
  ]) {
    body.relief(shape(tw + margin * 2, th + margin * 2, r + margin), 0, cy, z, d, b, col);
  }
  body.finish(true, 'maple');
  // Brass inlay set flush into the routed edge, including the curved ends.
  const pins = model(group, 65, false, 'metal');
  for (const side of [-1, 1]) {
    const y = cy + side * (th / 2 - 7);
    for (const s of [-1, 1]) {
      for (let j = 0; j < 3; j++) {
        const x = s * (tw / 2 - r - 17 - 15 * j);
        const size = j === 1 ? 6 : 3.7;
        pins.slab(x, y, -2.7, size, size, 1, 0.35, '#ffdb85', 0, pi / 4);
      }
      for (let j = 1; j <= 3; j++) {
        const a = (pi * j) / 8;
        const x = s * (tw / 2 - r + (r - 7) * Math.cos(a));
        const yy = cy + side * (th / 2 - r + (r - 7) * Math.sin(a));
        pins.lathe(x, yy, -2.6, 3, 3.5, 1.35, '#f9cc69');
        pins.slab(x, yy, -1.85, 4.2, 0.9, 0.4, 0, '#99442a', 0, s * side * a);
      }
    }
  }
  pins.finish(false);
  const felt = canvas(
    tw - 54,
    th - 54,
    (c, w, h) => {
      cloth(c, w, h);
      // A recessed seam with a double line of thread in the rolled edge.
      c.save();
      c.lineJoin = 'round';
      c.lineCap = 'round';
      function border(inset, width, colour) {
        c.lineWidth = width;
        c.strokeStyle = colour;
        c.beginPath();
        c.roundRect(inset, inset, w - 2 * inset, h - 2 * inset, r - 27 - inset);
        c.stroke();
      }
      border(3, 18, '#022f3c33');
      border(10, 4, '#043f49b0');
      border(12, 1.2, '#a3f9d981');
      c.setLineDash([5, 5.5]);
      border(17, 3.4, '#043b3fc9');
      border(17, 1.9, '#ffe9a8cd');
      c.setLineDash([]);
      border(23, 1, '#acf7dc63');
      c.restore();
      c.strokeStyle = '#fffec13b';
      c.lineWidth = 2.5;
      for (const size of [146, 154]) {
        c.beginPath();
        c.arc(w / 2, h / 2, size, 0, 2 * pi);
        c.stroke();
      }
    },
    1.65
  );
  print(group, felt, tw - 54, th - 54, r - 27, 0, cy, 0, false, 0, 0, 'felt');
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      lathe(s * (tw / 2 - 130), cy + t * (th / 2 - 150), -230, 44, 28, 354, caramel);
    }
  // A sunlit pier with an actual horizon beyond it. Keep distant objects in
  // merged colour batches, only the moving assemblies need their own draw.
  for (let j = -14; j <= 5; j++)
    slab(0, j * 132, -423, 5400, 132, 25, 4, ['#ce844b', '#e79c59', '#cb7341', '#e5a262'][(j + 16) % 4]);
  const sea = -263;
  slab(0, 1980, sea - 8, 7100, 2460, 14, 0, '#28bdc2');
  const tide = canvas(
    1024,
    560,
    (c, w, h) => {
      const gradient = c.createLinearGradient(0, 0, 0, h);
      gradient.addColorStop(0, '#3067ae');
      gradient.addColorStop(0.4, '#1b9fc1');
      gradient.addColorStop(0.85, '#30c9c4');
      gradient.addColorStop(1, '#62ded5');
      c.fillStyle = gradient;
      c.fillRect(0, 0, w, h);
      // Short broken reflections, denser towards the sunny end of the pier.
      for (let i = 0; i < 106; i++) {
        const t = i / 106;
        const x = w * 0.58 + Math.sin(i * 91.216) * Math.cos(i * 13.84) * (14 + t * 42);
        const y = h * (0.08 + 0.84 * t);
        c.fillStyle = i % 3 === 0 ? '#fff7af88' : '#c7fff378';
        c.beginPath();
        c.ellipse(x, y, 1 + 5 * Math.abs(Math.sin(i * 37)), 0.66 + 0.4 * t, 0, 0, pi * 2);
        c.fill();
      }
      for (let j = 0; j < 620; j++) {
        c.fillStyle = j % 2 ? '#99ffff40' : '#124e8a12';
        c.beginPath();
        c.ellipse((j * 309.7) % w, (j * 123.6) % h, 6 + 4 * Math.cos(j * 1.95), 0.68, 0, 0, pi * 2);
        c.fill();
      }
    },
    1.65
  );
  print(group, tide, 6800, 2430, 0, 0, 1974, sea - 0.9);
  const sky = canvas(
    1280,
    512,
    (c, w, h) => {
      const grad = c.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#64ccf6');
      grad.addColorStop(0.72, '#82e6f6');
      grad.addColorStop(1, '#ffefb4');
      c.fillStyle = grad;
      c.fillRect(0, 0, w, h);
    },
    1
  );
  const horizon = print(group, sky, 7800, 2500, 0, 0, 3060, 980, false, pi / 2);
  horizon.material.emissiveMap = horizon.material.map;
  horizon.material.emissive.setScalar(0.54);
  for (let j = -8; j <= 8; j++) {
    if (j === 0) continue;
    oval(385 * j, 2830, sea - 45, 440, 200, 166 + 96 * Math.cos(j * 4), '#6ac6b0');
    oval(372 * j, 2550, sea - 22, 320, 180, 113 + 75 * Math.sin(j * 2), '#36a695');
  }
  const sun = model(group);
  sun.oval(545, 2490, 135, 127, 38, 127, '#ffed98');
  sun.finish(false).material.emissive.setRGB(0.54, 0.29, 0.08);
  const haze = [];
  for (let j = -2; j <= 2; j++) {
    const cloud = place(group, new T.Group(), j * 621, 2120 + 35 * j, 175 + 146 * Math.cos(j * 3));
    const m = model(cloud);
    for (let i = -2; i <= 2; i++)
      m.oval(i * 56, 0, 18 * Math.cos(i * 4), 89, 43, 73 - 19 * Math.abs(i), '#fffce7');
    m.finish(false);
    haze.push(cloud);
  }
  const island = -362;
  oval(island, 1820, sea - 12, 252, 149, 51, '#ffe098');
  for (let i = -3; i <= 3; i++)
    oval(island + i * 47, 1830, sea + 14, 46, 47, 55 + 26 * Math.sin(i * 7), '#30aa6c');
  for (let j = 0; j < 5; j++)
    lathe(island, 1810, sea + 81 + j * 55, 59 - 4 * j, 63 - 4 * j, 55, j % 2 ? '#ff5553' : '#fff6d6');
  lathe(island, 1810, sea + 336, 65, 62, 15, navy);
  lathe(island, 1810, sea + 367, 37, 39, 50, '#ffd957');
  lathe(island, 1810, sea + 413, 6, 61, 44, '#f14e45');
  oval(island, 1810, sea + 436, 9, 9, 11, gold);
  for (let j = 0; j < 3; j++) oval(island, 1750 + j * 7, sea + 102 + 88 * j, 10, 7, 16, navy);
  const beacon = place(group, new T.Group(), island, 1810, sea + 367);
  const light = model(beacon);
  light.oval(0, -36, 0, 23, 8, 21, '#ffffc5');
  light.finish(false);
  const boat = place(group, new T.Group(), 0, 1820, sea + 15);
  const ship = model(boat);
  ship.slab(0, 0, 0, 185, 72, 44, 18, '#d73c39');
  ship.slab(0, 0, 17, 205, 76, 16, 6, '#ffefc0');
  ship.slab(1, 0, 122, 7, 7, 211, 2, navy);
  for (const side of [-1, 1]) {
    const path = new T.Shape();
    path.moveTo(0, 0);
    path.lineTo(side * 77, 0);
    path.quadraticCurveTo(side * 64, 56, 0, side === 1 ? 133 : 166);
    path.closePath();
    const sail = place(boat, new T.Group(), side * 10, 0, 41, pi / 2);
    const cloth = model(sail);
    cloth.relief(path, 0, 0, 0, 5, 1, side === 1 ? '#ffc547' : '#fff9e2');
    cloth.finish(false);
  }
  ship.slab(24, 0, 223, 51, 6, 25, 2, '#fb4548');
  ship.finish(false);
  const wakes = [];
  for (let j = 0; j < 3; j++) {
    const waves = place(group, new T.Group(), 0, 0, sea + 1);
    const m = model(waves);
    for (let i = 0; i < 40; i++) {
      const k = i * 3 + j;
      m.slab(
        1730 * Math.sin(k * 7.93),
        880 + ((k * 157) % 1710),
        0,
        28 + ((k * 91) % 107),
        6 + (k % 4),
        2,
        0,
        k % 3 ? '#83eee3' : '#fdf7bd'
      );
    }
    m.finish(false);
    wakes.push(waves);
  }
  for (const z of [-177, -76]) slab(0, 754, z, 3950, 24, 20, 5, '#fff4d7');
  for (let j = -12; j <= 12; j++) slab(163 * j, 748, -235, 23, 30, 339, 3, '#ffc56c');
  const buoys = [];
  for (let j = -1; j <= 1; j++) {
    const buoy = place(group, new T.Group(), j * 509 - 108, 1187 + 197 * Math.sin(j), sea + 4);
    const m = model(buoy);
    m.oval(0, 0, 1, 30, 29, 23, '#ff5235');
    m.lathe(0, 0, 22, 14, 24, 17, '#fff4cd');
    m.lathe(0, 0, 37, 9, 14, 15, '#ff6129');
    m.ring(0, 0, 50, 7, 2, navy, pi / 2);
    m.finish(false);
    buoys.push(buoy);
  }
  const palms = [];
  for (const side of [-1, 1]) {
    const x = side * (wide ? 658 : 457),
      y = 707;
    lathe(x, y, -260, 132, 98, 309, '#eb663a');
    lathe(x, y, -101, 140, 140, 41, '#ffbd57');
    const palm = place(group, new T.Group(), x, y, -102);
    const m = model(palm);
    for (let j = -3; j <= 3; j++) {
      const a = (j + side * 0.4) * 0.34;
      const len = 205 + Math.cos(j * 3.52) * 43;
      const blade = new T.SphereGeometry(1, 12, 8);
      // The leaf veins follow its bend and taper. Vary both the actual
      // surface and its local colour so the ribs hold up against bright sky.
      const pos = blade.attributes.position;
      const shades = new Float32Array(pos.count);
      const col = new T.Color(['#0c957a', '#54b74b', '#abd839'][(j + 3) % 3]);
      for (let i = 0; i < pos.count; i++) {
        const z = pos.getZ(i);
        const t = pos.getX(i);
        shades[i] = (0.79 + 0.25 * z) * (Math.abs(t) < 0.01 ? 1.4 : t < 0 ? 1 : 0.8);
        pos.setX(i, t * (1 - 0.24 * z));
        pos.setY(i, pos.getY(i) + 0.38 * z * z + 0.16 * Math.abs(pos.getX(i)));
      }
      blade.setAttribute('tint', new T.Float32BufferAttribute(shades, 1));
      blade.scale(48, 31, len);
      blade.computeVertexNormals();
      m.add(blade, col, Math.sin(a) * len, Math.sin(j * 8) * 69, Math.cos(a) * len, 0.17 * Math.sin(j), a);
      if (j % 2) m.oval(j * 34, -56, 132 - 19 * j, 19, 18, 22, '#ff7052');
    }
    m.finish(false);
    palms.push(palm);
  }
  group.userData.pier = { boat, haze, palms, wakes, beacon, buoys };
  finish(false);
  return group;
}

function cushion(g, width, color) {
  const { oval, slab, lathe, ring, finish } = model(g);
  const r = width * 0.48;
  lathe(0, 0, 5, r - 4, r - 9, 9, caramel);
  oval(0, 0, 19, r, r, 23, color);
  ring(0, 0, 14, r - 1, 2.75, '#ffe39a');
  for (let j = 0; j < 32; j++) {
    const a = (j * Math.PI) / 16;
    slab((r - 1) * Math.cos(a), (r - 1) * Math.sin(a), 23, 1.9, 7, 1.8, 0, '#fff1cc', 0, a);
  }
  for (const side of [-1, 1]) {
    slab(side * (r - 9), 0, 31, 21, 91, 27, 10, color);
    oval(side * (r - 9), -44, 32, 9, 9, 8, gold);
  }
  finish();
}
// The card lies in a felt-lined recess. Door and dial have independent pivots.
function vault(g) {
  const body = model(g, 46),
    enamel = '#28799a',
    rim = '#82e5df';
  // Local +Y is up. Four distinct walls leave a real cavity behind the door.
  body.slab(0, 0, -27, 62, 72, 7, 3, navy);
  body.slab(0, 0, -22, 53, 65, 4, 2, '#116051');
  body.slab(0, 0, -19, 46, 60, 3, 1, '#164254');
  for (const side of [-1, 1]) {
    body.slab(side * 27, 0, -5, 8, 70, 46, 3, enamel);
    body.slab(0, side * 33, -5, 61, 7, 48, 3, enamel);
    body.slab(0, side * 35, -5, 64, 5, 50, 2, navy);
    body.slab(side * 27, 0, 17, 6, 66, 6, 2, rim);
    body.slab(0, side * 32, 17, 56, 5, 6, 2, rim);
    for (const z of [-21, 11]) {
      body.slab(side * 21, -39, z, 15, 6, 11, 2, navy);
      body.slab(side * 21, -37, z, 16, 3, 12, 1, '#e59c39');
    }
    body.lathe(27, side * 20, 21, 3.5, 3.5, 13, gold, -pi / 2);
    body.slab(side * 31, 1, -6, 2, 45, 32, 1, '#16556e');
    for (let j = -1; j <= 1; j++) body.slab(side * 32, j * 7, -5, 2, 3, 18, 1, navy);
    body.slab(side * 23, -28, 1, 4, 6, 29, 1, gold);
    body.slab(side * 10, 39, -3, 4, 6, 8, 1, gold);
  }
  body.slab(0, 42, -3, 24, 4, 7, 1.9, '#ffcc53');
  body.slab(0, -28, 8, 43, 3, 8, 1, gold);
  body.finish();
  const door = new T.Group();
  g.add(door);
  door.position.set(25, 0, 21);
  const lid = model(door, 60);
  lid.slab(-25, 0, 0, 48, 62, 5, 2, navy);
  lid.slab(-25, 0, 2, 44, 58, 4, 2, enamel);
  lid.slab(-25, 0, -3, 41, 55, 3, 1, '#176083');
  for (const y of [-19, 0, 19]) lid.lathe(-47, y, -2, 2.2, 2.2, 9, '#e2eafa', 0, pi / 2);
  for (const dx of [-43, -7])
    for (const y of [-25, 25]) {
      lid.lathe(dx, y, 4, 2.25, 2.5, 1.5, gold);
      lid.slab(dx, y, 4.8, 3.5, 0.96, 0.45, 0, navy, 0, y > 0 ? 0.52 : -0.36);
    }
  lid.ring(-25, -1, 4, 15, 2, '#ffcc53');
  lid.lathe(-25, -1, 5, 13, 13, 4, navy);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    lid.slab(-25 - 11 * Math.sin(a), -1 + 11 * Math.cos(a), 7, 1.4, 3, 1, 0, white, 0, a);
  }
  lid.slab(-25, 21, 4, 18, 7, 3, 1, navy);
  lid.finish();
  lid.slab(-25, 21, 6, 13, 4, 2, 1, '#8dffab');
  const lamp = lid.finish(false);
  const dial = new T.Group();
  door.add(dial);
  dial.position.set(-25, -1, 8);
  const brass = model(dial, 84, false, 'metal');
  brass.lathe(0, 0, 2, 7, 8, 6, gold);
  for (let i = 0; i < 3; i++) {
    const a = (i * 2 * Math.PI) / 3;
    brass.slab(-6 * Math.sin(a), 6 * Math.cos(a), 6, 4, 11, 4, 1.8, '#ffe28b', 0, a);
  }
  brass.lathe(0, 0, 8, 3, 3, 2, '#bb5524');
  brass.finish();
  g.userData.vault = { door, dial, lamp };
}
function bell(g) {
  const m = model(g, 80);
  m.lathe(0, 0, -22, 32, 34, 9, navy);
  m.ring(0, 0, -23, 31, 2, '#944429');
  m.ring(0, 0, -18, 29, 2, gold);
  m.lathe(0, 0, -14, 21, 24, 7, '#994123');
  m.finish();
  m.oval(0, 0, -9, 27, 27, 26, '#f9ad23');
  m.ring(0, 0, 14.3, 11.3, 1, '#ffe379');
  m.ring(0, 0, -9, 27, 2.6, '#ffde68');
  m.ring(0, 0, -5, 26, 1, '#c27119');
  const dome = m.finish(true, 'metal');
  m.lathe(0, 0, 18, 4, 5, 11, navy);
  m.lathe(0, 0, 24, 10, 10, 5, '#aa3129');
  m.oval(0, 0, 26, 10, 10, 4, '#ff5947');
  const button = m.finish();
  const waves = [0, 1, 2].map((i) => {
    m.ring(0, 0, 0, 28, 1.5, i === 1 ? gold : white);
    const wave = m.finish(false);
    wave.visible = false;
    return wave;
  });
  g.userData.bell = { button, dome, waves };
}
function purse(g, o) {
  const m = model(g, 52),
    n = Math.ceil(o.amount / 2),
    cols = Math.min(5, Math.ceil(n / 10));
  const w = Math.min(o.w / cols, 28);
  m.slab(0, 0, 0, o.w, 28, 7, 3, caramel);
  m.slab(0, 0, 2, o.w - 2, 26, 5, 2, navy);
  m.finish();
  const stacks = [];
  g.userData.tokens = [];
  for (let j = 0; j < cols; j++) {
    const stack = place(g, new T.Group(), 0, 0, 0);
    const count = Math.min(10, n - j * 10),
      x = (j - (cols - 1) * 0.5) * w;
    const h = Math.min(3.4, w * 0.26);
    for (let i = 0; i < count; i++) {
      const part = 10 * j + i === n - 1 ? (o.amount % 2) / 2 : 0,
        half = part === 0.5,
        copper = part && !half;
      const z = 4 + (i + 0.5) * h;
      m.lathe(x, 0, z, w * 0.46, w * 0.46, h, copper ? '#a04f2f' : half ? '#7d9bb6' : '#b95b14');
      m.lathe(
        x,
        0,
        z + 0.16 * h,
        w * 0.49,
        w * 0.49,
        h * 0.68,
        copper ? '#fb9962' : half ? '#d7edff' : i % 5 === 4 ? '#ffae28' : '#ffdc55'
      );
      if (i === count - 1) {
        m.ring(x, 0, z + h * 0.47, w * 0.407, w * 0.04, copper ? '#ffd3a5' : half ? white : '#ffeb89');
        if (part) {
          for (let l = 0; l < part * 4; l++)
            m.slab(
              x + (l - (part * 4 - 1) * 0.5) * w * 0.17,
              0,
              z + h * 0.55,
              w * 0.09,
              w * 0.38,
              0.84,
              0,
              white
            );
        } else
          for (let l = 0; l < 3; l++)
            m.slab(x, 0, z + h * 0.55, w * 0.53, w * 0.116, 0.89, 0, gold, 0, (l * pi) / 3);
      }

      const token = place(stack, new T.Group(), x, 0, z);
      place(token, m.finish(true, 'metal'), -x, 0, -z);
      g.userData.tokens.push({ token, x, z });
    }
    stacks.push(stack);
  }
  g.userData.stacks = stacks;
}
// A player is a turned wooden animal. Its eyes, muzzle, ears, bib and paws
// are solid pieces, with a private fan facing the far side of the table.
function friend(g, o) {
  const { slab, lathe, oval, ring, finish } = model(g, 29, false, 'toy');
  const look = o.look;
  const i = look?.shape ?? o.style ?? o.seat % 6,
    col = look?.color || ['#ff923b', '#499fea', '#fe7768', '#ffcb23', '#a782e0', '#32c7a0'][i];
  const dark = '#39203c',
    cream = '#fff0cd';
  if (!o.mini)
    cushion(g, 150, ['#ff7c61', '#ffd347', '#97c747', '#61b6ea', '#f87856', '#feb83d'][o.seat % 6]);
  oval(0, 0, 48, 49, 45, 42, look?.accent || col);
  if (look?.clothes === 'piko-coat') {
    lathe(0, 0, 44, 52, 59, 51, '#194979');
    for (const s of [-1, 1]) {
      slab(s * 35, -35, 65, 24, 23, 7, 3, gold, 0, s * 0.14);
      for (let j = 0; j < 3; j++) oval(s * 17, -53, 30 + 12 * j, 4, 4, 4, gold);
    }
  }
  if (look?.clothes === 'mantle') lathe(0, 6, 42, 44, 65, 53, '#9946a9');
  if (look?.clothes === 'vest')
    for (const s of [-1, 1]) oval(s * 30, -30, 44, 17, 17, 31, '#2767a1', 0, s * 0.3);
  if (look?.clothes !== 'piko-coat') oval(0, -32, 43, 36, 18, 28, cream);
  if (look?.accessory === 'piko-fan') {
    for (let j = -1; j <= 1; j++) {
      slab(58 + 9 * j, -41 - j * 3, 80, 21, 3, 32, 2, ['#f84a45', '#16b192', white][j + 1], 0, j * 0.42);
      oval(60 + 9 * j, -44 - j * 3, 81, 4, 2, 6, '#ff554c');
    }
  }
  if (look?.accessory === 'piko-whale') {
    oval(58, -37, 77, 22, 15, 17, '#8264d4');
    oval(58, -47, 71, 15, 8, 9, cream);
    for (const s of [-1, 1]) {
      oval(58 + s * 8, -51, 79, 2.7, 2.5, 3, navy);
      oval(80, -33, 82 + s * 5, 10, 4, 4, '#ae93ff', 0, -s * 0.5);
      oval(58 + s * 6, -37, 95, 3, 3, 6, gold, 0, s * 0.5);
    }
    lathe(58, -37, 93, 10, 8, 6, gold);
  }
  lathe(0, 0, 68, 50, 48, 14, o.active ? gold : pine);
  ring(0, 0, 71, 49, 3, white);
  finish();
  const rig = (g.userData.rig = { paws: [], leaves: [] });
  function pivot(mesh, x, y, z) {
    const joint = place(g, new T.Group(), x, y, z);
    place(joint, mesh, -x, -y, -z);
    return joint;
  }
  const z = 119;
  oval(0, -5, z, 61, 53, 53, col);
  if (o.bot) {
    // A little wind-up key just behind the ear identifies the automaton.
    lathe(46, 3, z + 40, 3.5, 3.5, 32, '#dd9125', 0, 0.32);
    for (const side of [-1, 1]) ring(50 + side * 8, -1, z + 60, 8.5, 3.5, gold, Math.PI / 2);
  }
  if (i === 6) {
    for (const s of [-1, 1]) {
      oval(s * 30, -8, z + 36, 23, 24, 26, col);
      oval(s * 30, -24, z + 40, 15, 14, 14, cream);
    }
  } else if (i === 3) {
    for (const s of [-1, 1]) oval(s * 7, 0, z + 51, 7, 9, 16, '#f39525', 0, s * 0.5);
  } else if (i === 1) {
    oval(0, -2, z + 46, 5, 6, 14, '#54d9f3');
    for (const s of [-1, 1]) oval(s * 9, -2, z + 58, 6, 6, 13, '#89e1fe', 0, s * 0.93);
  } else
    for (const s of [-1, 1]) {
      if (i === 5) {
        oval(s * 26, 0, z + 58, 14, 15, 37, col, 0, s * 0.16);
        oval(s * 27, -10, z + 60, 8, 7, 28, '#ffb793', 0, s * 0.16);
      } else if (i === 4) {
        oval(s * 35, 0, z + 32, 17, 19, 23, col, 0, s * 0.55);
        oval(s * 23, -45, z + 2, 26, 14, 29, cream);
      } else {
        lathe(s * 39, -6, z + 39, 3, 22, 46, col, 0, s * 0.3);
        lathe(s * 38, -16, z + 40, 1, 12, 29, '#fa8974', 0, s * 0.3);
      }
    }
  if (look?.hat === 'crown' || look?.hat?.includes('diadem')) {
    lathe(0, -12, z + 51, 25, 20, 14, gold);
    for (let j = 0; j < 7; j++) {
      const x = 21 * Math.cos((j * 2 * pi) / 7),
        y = 21 * Math.sin((j * 2 * pi) / 7) - 12;
      lathe(x, y, z + 62, 1, 9, 18, gold);
      oval(x, y, z + 72, 4, 4, 4, '#fa5354');
    }
  } else if (look?.hat === 'piko-hat' || look?.hat === 'piko-angler') {
    const magic = look.hat === 'piko-hat',
      h = z + (i === 6 ? 59 : 47);
    lathe(0, 0, h, magic ? 42 : 48, magic ? 39 : 54, 6, magic ? '#262647' : '#ffdd7e');
    lathe(0, 0, h + 15, magic ? 32 : 30, magic ? 28 : 41, magic ? 33 : 26, magic ? '#373454' : '#ffc740');
    lathe(0, 0, h + 8, magic ? 31 : 39, magic ? 30 : 41, 10, magic ? '#fe4148' : '#19b694');
    if (magic) {
      slab(12, -29, h + 16, 15, 3, 22, 1, white, 0, 0.26);
      oval(12, -31, h + 16, 3, 1.5, 5, '#ec3f42');
    } else {
      oval(41, -30, h - 5, 1, 1, 14, navy);
      oval(41, -30, h - 17, 5, 5, 8, white);
      oval(41, -30, h - 20, 5.1, 5.1, 5, '#f74e40');
    }
  } else if (look?.hat === 'flower') {
    for (let j = 0; j < 6; j++)
      oval(
        29 + 11 * Math.cos((j * pi) / 3),
        -35,
        z + (i === 6 ? 62 : 39) + 10 * Math.sin((j * pi) / 3),
        8,
        7,
        8,
        '#ff6892'
      );
    oval(29, -43, z + (i === 6 ? 62 : 39), 8, 6, 8, gold);
  } else if (look?.hat && look.hat !== 'none') {
    oval(-4, -9, z + 48, 43, 42, 14, look.hat === 'beret' ? '#dd4149' : look.accent, 0, 0.18);
    oval(-8, -12, z + 61, 6, 6, 6, gold);
  }
  const ex = i === 6 ? 30 : 22,
    ey = i === 6 ? -42 : i === 4 ? -60 : -54,
    ez = z + (i === 6 ? 40 : 3);
  for (const s of [-1, 1]) {
    oval(s * 37, -47, z - 8, 8, 3, 4, '#ee7565', 0, 0, s * 0.45);
    if (look?.face === 'glasses') ring(s * ex, ey - 4, ez, 16, 2.5, navy, pi / 2);
    if (i === 0 || i === 2 || i === 5) oval(s * 8, -55, z - 13, 12, 6, 9, cream);
  }
  if (look?.face === 'glasses') slab(0, ey - 5, ez, 2 * ex - 30, 4, 4, 1, navy);
  if (i === 6) oval(0, -57, z - 7, 16, 4, 4, dark);
  else if (i === 3 || i === 4) oval(0, -58, z - 8, 12, 10, 7, '#ff8d25');
  else if (i === 1) {
    oval(0, -50, z - 16, 20, 7, 8, cream);
    oval(0, -57, z - 13, 6, 2, 3, dark);
  } else oval(0, -62, z - 9, 6, 5, 4, dark);

  if (o.shopkeeper) {
    slab(0, -39, z + 46, 53, 28, 6, 3, '#156759', -0.19);
    oval(0, -49, z + 50, 7, 4, 7, gold);
    for (const side of [-1, 1]) oval(11 * side, -51, 79, 13, 7, 9, '#ef3c48', 0, side * 0.35);
  }
  rig.head = pivot(finish(), 0, 0, 78);
  for (const s of [-1, 1]) {
    oval(s * ex, ey, ez, i === 4 ? 9 : 6, 5, i === 4 ? 11 : 8, look?.animal === 'black-cat' ? gold : dark);
    oval(s * ex - 1, ey - 4, ez + 3, 2, 2, 2, white);
    if (look?.face === 'stars')
      for (let j = 0; j < 3; j++) oval(s * ex, ey - 5, ez, 2, 2, 10, gold, 0, (j * pi) / 3);
  }
  rig.eyes = pivot(finish(true, 'enamel'), 0, ey, ez);
  rig.head.attach(rig.eyes);
  for (const s of [-1, 1]) {
    oval(s * 44, -50, 34, 16, 21, 17, col);
    oval(s * 44, -67, 35, 9, 5, 10, '#ffba93');
    rig.paws.push(pivot(finish(), s * 42, -34, 41));
  }

  if (!o.mini) {
    oval(0, 0, 0, 12, 11, 13, '#93dff4');
    oval(-4, -8, 7, 3.6, 2.7, 3.5, white);
    rig.bubble = finish(false);
    rig.bubble.visible = false;
    rig.dreams = [0, 1].map(() => {
      for (const s of [-1, 1]) slab(0, 0, 7 * s, 16, 4, 4, 1, white);
      oval(0, 0, 0, 2.4, 2.6, 10, white, 0, 0.74);
      const z = finish(false);
      z.visible = false;
      return z;
    });
  }
  if (o.count > 0) {
    const n = Math.min(5, o.count);
    for (let j = 0; j < n; j++) {
      const a = j - (n - 1) / 2;
      const leaf = new T.Group();
      rig.leaves.push({ leaf, a });
      place(g, leaf, a * 14, -73 - a * 2.4, 56 - a * a * 2, 1.72, 0, -a * 0.05);
      const m = model(leaf);
      m.slab(0, 0, 0, 44, 62, 2, 1, white, 0, a * -0.15);
      m.finish();
      print(
        leaf,
        canvas(200, 280, (c) => card(c, -1), 0.45),
        44,
        62,
        4,
        0,
        0,
        1.08,
        false,
        0,
        -a * 0.15
      );
    }
  }
}

function lagoon(g) {
  const m = model(g, 63, true);
  // A little pool carved into a bank of clouds with a wooden jetty.
  for (let i = 0; i < 21; i++) {
    const a = (i * 2 * pi) / 21,
      r = 17 + 6 * Math.sin(i * 11);
    m.oval(150 * Math.sin(a), 116 * Math.cos(a), 9, r + 5, r, 11, i % 3 ? '#fffbe7' : '#daeeff');
  }
  m.oval(0, 0, 10, 155, 120, 12, '#188fbc');
  m.oval(0, -3, 15, 147, 111, 10, '#38d4e0');
  m.oval(6, -6, 18, 120, 91, 8, '#239dd1');
  for (let i = 0; i < 4; i++) {
    m.slab(-94, 86 - i * 14, 32, 99 + (i % 2) * 4, 13, 9, 3, i % 2 ? '#e79948' : '#ffc169', 0, -0.03);
    for (const x of [-133, -55]) m.lathe(x, 86 - i * 14, 37, 1.7, 1.7, 2, wood);
  }
  for (const x of [-137, -50]) m.lathe(x, 34, 24, 5, 6, 34, caramel);
  for (const [x, y] of [
    [98, 59],
    [-80, -74],
    [126, -33],
    [-112, -42],
  ]) {
    m.oval(x, y, 26, 21, 14, 3, '#12896f');
    m.oval(x, y + 2, 28, 20, 12, 2, '#7bc747');
    m.oval(x - 3, y, 30, 10, 6, 1, '#bade5b');
    for (let j = -1; j < 2; j++)
      m.oval(x + 4 + j * 5, y + 4, 34, 4, 7, 5, j ? '#ff738d' : '#ffe8bc', 0, j * 0.26, -j * 0.68);
    m.oval(x + 4, y + 2, 37, 3, 3, 3, gold);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i * pi) / 6;
    m.oval(122 * Math.cos(a), 91 * Math.sin(a), 25, 4 + (i % 4) * 2, 1.4, 1.1, '#a4eff4', 0, 0, 0.14);
  }
  m.finish();
  const pole = place(g, new T.Group(), -69, 67, 61);
  const rod = model(pole);
  rod.slab(55, 11, 0, 117, 4, 5, 2, '#924024', 0, 0.2);
  rod.slab(55, 12, 1.3, 117, 2, 3, 1, '#ffd467', 0, 0.2);
  rod.lathe(12, 0, 2, 8, 8, 5, navy);
  rod.lathe(12, 0, 5, 5, 5, 3, gold);
  rod.lathe(112, 22, 0, 4, 4, 3, navy);
  rod.finish();
  m.slab(0, 0, 0, 1.5, 1, 1.5, 0, white);
  const line = m.finish(false);
  m.oval(0, 0, 0, 9, 11, 9, '#f32930');
  m.oval(0, -4, 1, 8.5, 6.5, 9, white);
  m.slab(0, 12, 0, 3, 14, 4, 1, navy);
  m.oval(0, 19, 0, 4, 4, 4, gold);
  const cork = m.finish();
  const waves = [0, 1, 2].map(() => {
    m.ring(0, 0, 0, 16, 1.1, '#d2fbff');
    return m.finish(false);
  });
  const fish = ['#ff8844', '#ec5079', '#9ef55d', '#ffcc26'].map((c, i) => {
    const body = place(g, new T.Group(), 0, 0, 32),
      parts = model(body, 24, true);
    parts.oval(0, 0, 0, 18, 10, 8, c);
    parts.oval(3, -3, 3, 12, 6, 5, '#ffedbd');
    parts.oval(-3, 7, 0, 9, 5, 3, c, 0, 0, -0.48);
    parts.oval(-4, -3, 7, 7, 4, 2, c, 0, 0, 0.4);
    parts.oval(9, 2, 6, 4, 4, 2, white);
    parts.oval(10, 2, 8, 2, 2, 1, navy);
    if (i === 3) for (let j = -1; j <= 1; j++) parts.oval(j * 4, 11, 0, 2, 5, 2, gold, 0, 0, -j * 0.28);
    parts.finish(false);
    for (const side of [1, -1]) m.oval(-5, side * 3, 0, 8, 4, 3, c, 0, 0, -side * 0.5);
    const tail = m.finish(false);
    body.add(tail);
    tail.position.x = -14;
    return { body, tail };
  });
  m.slab(0, 7, 0, 8, 22, 6, 3, '#ffda20');
  m.oval(0, -11, 0, 5, 5, 4, '#ffda20');
  const mark = m.finish(false);
  g.userData.pond = { pole, line, cork, waves, fish, mark };
}
// Individual cabinets. Each wheel is a turning octagon with its own strip.
function casino(g, o) {
  const tier = o.tier,
    m = model(g, 62);
  const shell = o.kiosk ? '#e84235' : ['#239aa1', '#d92e45', '#612698'][tier];
  const edge = o.kiosk ? '#70193e' : ['#8e482b', '#86233a', '#301654'][tier];
  const trim = ['#ffca80', '#ffbf3d', '#ffcf41'][tier];
  const face = o.kiosk ? '#fc7445' : ['#83e0cd', '#ff7454', '#af68e8'][tier];
  const top = [60, 64, 69][tier];
  if (o.kiosk) {
    m.slab(0, -60, 18, 108, 13, 68, 5, edge);
    m.slab(0, -54, 18, 104, 6, 64, 3, trim);
    m.slab(0, -9, -3, 92, 99, 22, 7, shell);
    for (const side of [-1, 1]) {
      m.slab(side * 45, 1, 10, 6, 101, 33, 3, edge);
      m.slab(side * 46, 8, 8, 6, 78, 9, 2, trim);
      m.slab(side * 32, -45, 34, 11, 9, 8, 3, trim);
      for (let j = 0; j < 4; j++) m.oval(side * 44, 17 - j * 12, 52, 2.85, 2.85, 3.2, '#fff8ad');
    }
    m.slab(0, -48, 44, 54, 6, 10, 2, trim);
    for (let i = 0; i < 4; i++) m.lathe(-13 + i * 9, -43, 43, 5, 5, 3, gold, pi / 2);
  }
  m.slab(0, -4, 10, 94, 118, 20, 8, edge);
  m.slab(0, -3, 19, 90, 113, 16, 7, shell);
  m.slab(0, -58, 18, 98, 13, 36, 5, edge);
  m.slab(0, -54, 33, 91, 6, 7, 2, trim);
  m.slab(0, -42, 27, 83, 17, 13, 4, face);
  m.slab(0, -42, 34, 52, 7, 3, 1, edge);
  m.slab(0, -42, 36, 40, 3, 2, 1, navy);
  m.slab(0, 0, 26, 88, 64, 16, 4, trim);
  m.slab(0, 0, 34, 84, 59, 9, 3, edge);
  m.slab(0, top - 14, 20, 83, 34, 24, 6, shell);
  m.slab(0, top - 10, 33, 76, 21, 11, 3, trim);
  m.slab(0, top - 10, 40, 71, 17, 4, 2, edge);
  print(
    g,
    canvas(144, 32, (c) =>
      type(c, o.kiosk ? 'КАЗИНО' : ['БУХТА', 'ВИШНЯ', 'КОРОНА'][tier], 72, 16, 25, white, 137)
    ),
    69,
    16,
    2,
    0,
    top - 10,
    42.4
  );
  for (const side of [-1, 1]) {
    m.slab(side * 40, 0, 40, 5, 60, 25, 2, trim);
    m.slab(0, side * (o.kiosk ? 30 : 26), 42, 83, 6, o.kiosk ? 12 : 26, 2, trim);
    m.oval(side * 39, 0, 56, 3.7, 3.7, 3, '#ff4438');
    if (tier > 0)
      for (let j = 0; j < 3; j++) m.oval(side * (35 - j * 3), top - 1 + j * 3, 27, 3, 3, 3, '#fff396');
  }
  if (tier === 1) {
    for (const side of [-1, 1]) {
      m.oval(side * 8, top + 6, 22, 8, 8, 7, '#e92539');
      m.oval(side * 8 - 2, top + 9, 28, 2, 2, 1, white);
      m.slab(side * 4, top + 15, 21, 2, 14, 3, 1, pine, 0, side * 0.52);
    }
    m.oval(-6, top + 21, 24, 8, 3, 3, '#66cc42', 0, 0, -0.26);
  } else if (tier === 2) {
    for (let i = -1; i <= 1; i++) {
      const h = i === 0 ? 21 : 15;
      m.slab(i * 14, top + 8, 37, 12, h + 6, 9, 2, trim, 0, -i * 0.35);
      m.oval(i * 17, top + h + 2, 38, 4, 4, 4, '#fff49e');
    }
    m.slab(0, top + 3, 36, 40, 10, 11, 3, trim);
    m.slab(0, top + 9, 42, 11, 11, 6, 2, '#ff3154', 0, pi / 4);
    for (const side of [-1, 1])
      for (let j = 0; j < 3; j++)
        m.slab(side * (42 + j * 2), 32 + j * 5, 27, 7, 21, 8, 2, trim, 0, -side * 0.35);
  } else {
    m.slab(0, top + 2, 17, 73, 5, 21, 2, trim);
  }
  m.oval(47, -23, 22, 6, 7, 7, trim);
  m.finish();
  const wheels = [];
  const strip = o.kiosk
    ? [0, 4, 5, 6, 7, -1, 8, 0]
    : [
        [-1, 5, 0, 6, 5, -1, 0, 5],
        [-1, 6, 7, 0, 4, 5, 6, 7],
        [-1, 4, 0, 7, 4, 6, 0, 7],
      ][tier];
  const prints = new Map();
  for (let j = 0; j < 3; j++) {
    const x = (j - 1) * 25,
      wheel = place(g, new T.Group(), x, 0, 28);
    const stock = model(wheel);
    for (let i = 0; i < 8; i++) {
      const a = (i * pi) / 4,
        key = strip[i];
      if (!prints.has(key))
        prints.set(
          key,
          canvas(
            92,
            80,
            (c) => {
              c.fillStyle = '#fff9e1';
              c.fillRect(0, 0, 92, 80);
              if (o.kiosk && key === 8) {
                type(c, '7', 46, 42, 94, '#bd152e', 77);
                type(c, '7', 46, 38, 91, '#ff422f', 75);
              } else reelIcon(c, key, 46, 40, 77);
            },
            o.kiosk ? 0.87 : 1.35
          )
        );
      print(wheel, prints.get(key), 24.5, 20.02, 0, 0, -24 * Math.sin(a), 24 * Math.cos(a), false, a);
    }
    stock.add(new T.CylinderGeometry(23.7, 23.7, 24, 16), white, 0, 0, 0, 0, 0, pi / 2);
    stock.finish(false);
    wheels.push({ wheel, strip });
  }
  if (o.kiosk) {
    for (const side of [-1, 1]) m.slab(0, side * 28, 48, 77, 4, 3, 1, edge);
    m.slab(0, -42, 39, 52, 8, 6, 2, edge);
    m.slab(0, -41, 43, 43, 4, 2, 1, navy);
  }
  const bulbs = [];
  for (let i = 0; i < 5 + tier * 2; i++) {
    const x = (i - 2 - tier) * (tier === 0 ? 15 : tier === 1 ? 11 : 9);
    m.oval(x, -31, 47, 2.5, 2.5, 2.5, i % 2 ? white : '#ffe86b');
    const lamp = place(g, new T.Group(), x, -31, 47);
    place(lamp, m.finish(false), -x, 31, -47);
    bulbs.push(lamp);
  }
  const lever = place(g, new T.Group(), 49, -22, 22),
    stick = model(lever);
  stick.lathe(2, 18, 0, 2.5, 2.5, 39, trim, pi / 2);
  stick.oval(2, 37, 0, 7, 7, 7, tier === 1 ? gold : '#ff3849');
  stick.oval(0, 40, 6, 2, 2, 1, white);
  stick.finish();
  g.userData.casino = { wheels, bulbs, lever };
}
function canopy(m, w, y, z) {
  const stripe = w / 9;
  for (let i = -4; i <= 4; i++) {
    const color = i % 2 ? '#fff1c6' : '#f04941';
    m.slab(i * stripe, y, z, stripe + 0.2, 37, 6, 1.6, color, 0.28);
    m.oval(i * stripe, y - 17, z - 6, stripe * 0.51, 5, 7, color);
  }
}
function stall(g, o) {
  const m = model(g),
    w = o.w;
  m.slab(0, 0, -26, w - 8, 53, 10, 4, '#904321');
  m.slab(0, -3, -14, w - 14, 44, 25, 4, '#e19046');
  m.slab(0, -6, 0, w, 53, 6, 2, '#ffce79');
  for (const s of [-1, 1]) {
    m.lathe(s * (w / 2 - 10), 11, 15, 3, 3, 41, '#883d25');
    m.oval(s * (w / 2 - 10), 11, 34, 5, 5, 5, gold);
  }
  for (let j = -1; j <= 1; j++) {
    m.slab(j * 19, 1, 12, 17, 23, 2, 1, white, 1.12);
    m.oval(j * 19, -1, 14, 5, 3, 6, [gold, inks[3], inks[0]][j + 1]);
  }
  m.slab(0, -37, -6, w - 9, 25, 6, 2, '#154951', 0.69);
  print(g, o.pic, w - 12, 22, 3, 0, -39.3, -3.2, false, 0.69);
  canopy(m, w + 3, 14, 31);
  m.finish();
}
function letters(group) {
  const m = model(group, 48);
  for (let i = 0; i < 4; i++) {
    const path = new T.Shape();
    const trace = (points) => {
      points.forEach(([x, y], j) => path[j ? 'lineTo' : 'moveTo'](x, y));
      path.closePath();
    };
    if (i === 0)
      trace([
        [-32, -37],
        [-32, 37],
        [32, 37],
        [32, -37],
        [12, -37],
        [12, 17],
        [-12, 17],
        [-12, -37],
      ]);
    if (i === 1)
      trace([
        [-32, -37],
        [-32, 37],
        [-12, 37],
        [-12, -2],
        [13, 37],
        [32, 37],
        [32, -37],
        [12, -37],
        [12, 2],
        [-13, -37],
      ]);
    if (i === 2)
      trace([
        [-32, -37],
        [-32, 37],
        [-12, 37],
        [-12, 9],
        [9, 37],
        [33, 37],
        [6, 1],
        [34, -37],
        [8, -37],
        [-12, -9],
        [-12, -37],
      ]);
    if (i === 3) {
      path.absellipse(0, 0, 33, 38, 0, 2 * pi, false);
      const hole = new T.Path();
      hole.absellipse(0, 0, 13, 18, 0, 2 * pi, true);
      path.holes.push(hole);
    }
    const x = (i - 1.5) * 78,
      y = [1, 4, 6, 3][i],
      a = [0.064, 0.02, -0.06, -0.1][i];
    m.relief(path, x, y, -12, 21, 6, navy, a);
    m.relief(path, x, y, 1, 15, 5, white, a);
    m.relief(path, x, y, 13, 10, 2, [inks[0], gold, inks[3], inks[2]][i], a);
  }
  m.finish();
}
const pips = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
// Baked brass wings. The individual lamp banks move in a chasing pattern.
function marquee(g, o) {
  const m = model(g, 66),
    half = o.w / 2,
    width = o.w - 102;
  const lamps = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const len = 53 - 10 * i;
      m.slab(side * (width / 2 + len / 2 - 6), 10 - i * 12, 6, len, 10, 8, 3, '#ffb52f', 0, side * 0.15);
      m.slab(side * (width / 2 + len / 2 - 6), 12 - i * 12, 10, len - 2, 2, 2, 1, '#ffeaa5', 0, side * 0.15);
    }
    m.slab(side * (half - 11), 0, 14, 14, 14, 9, 2, '#ed4649', 0, Math.PI / 4);
  }
  m.slab(0, 0, 7, width + 10, 61, 12, 10, '#95293a');
  m.slab(0, 0, 14, width + 7, 57, 7, 9, '#ffbe40');
  m.slab(0, 0, 17, width - 2, 51, 7, 9, '#b22037');
  m.finish();
  const board = canvas(width, 44, (c, w, h) => {
    const fade = c.createLinearGradient(0, 0, 0, h);
    fade.addColorStop(0, '#fa5741');
    fade.addColorStop(1, '#bc203a');
    c.fillStyle = fade;
    c.fillRect(0, 0, w, h);
    type(c, o.title, w / 2, 25, 26, '#841f3a', w - 20);
    type(c, o.title, w / 2, 22, 26, '#ffefac', w - 20);
  });
  print(g, board, width - 7, 42, 8, 0, 0, 21);
  for (let i = 0; i < 4; i++) {
    const bank = model(g, 45);
    for (let j = 0; j < 12; j++)
      for (let s of [-1, 1]) {
        if ((s > 0 ? j : 11 - j) % 4 !== i) continue;
        bank.oval(((j - 5.5) * (width - 15)) / 11, 25 * s, 20, 2.6, 2.6, 2.2, '#fff6b8');
      }
    lamps.push(bank.finish(false));
  }
  g.userData.lights = lamps;
}
// The little usher rests his feet on the marquee and folds his wings.
function gull(g) {
  const body = model(g),
    wings = [];
  const plum = '#242f54',
    bill = '#ff962a',
    ivory = '#fff9e8';
  body.oval(0, -3, 0, 22, 20, 17, ivory);
  for (const side of [-1, 1]) {
    body.oval(side * 10, -23, 4, 8, 4, 8, bill);
    const wing = place(g, new T.Group(), side * 17, 2, 0);
    const m = model(wing);
    m.oval(side * 12, 0, 0, 17, 8, 10, '#b9d6e6');
    m.oval(side * 25, 0, -2, 10, 5, 6, plum);
    m.oval(side * 21, -4, 4, 9, 4, 4, '#506489');
    m.finish();
    wings.push(wing);
  }
  body.finish();
  const head = place(g, new T.Group(), 0, 12, 4);
  const m = model(head);
  m.oval(0, 3, 0, 21, 19, 18, ivory);
  m.oval(0, -2, 19, 9, 5, 7, bill);
  m.oval(0, -5, 18, 7, 4, 6, '#e56826');
  for (let side of [-1, 1]) {
    m.oval(10 * side, 3, 16, 3.4, 4.6, 2.8, plum);
    m.oval(10 * side - 1, 5, 18, 1.2, 1.4, 1.1, white);
    m.oval(side * 15, -3, 12, 3, 2, 3, '#ff9090');
  }
  m.oval(0, 17, 2, 21, 6, 19, navy);
  m.oval(0, 20, 0, 20, 8, 17, '#ec413e');
  m.oval(0, 15, 14, 17, 2.5, 13, navy);
  m.oval(0, 20, 17, 4, 4, 2, gold);
  m.finish();
  g.userData.gull = { head, wings };
}
function clam(g, ready) {
  const m = model(g, 38);
  m.oval(0, 0, 4, 31, 22, 5, '#b34468');
  for (let i = -4; i <= 4; i++) {
    const a = i * 0.287;
    m.oval(17 * Math.sin(a), -3 + 12 * Math.cos(a), 11, 7, 22, 6, i % 2 ? '#fa797b' : '#ffabb1', 0.25, 0, -a);
    m.oval(16 * Math.sin(a), -3 + 12 * Math.cos(a), 15, 4, 20, 3, '#ffd7b6', 0.25, 0, -a);
  }
  m.oval(0, -2, 21, 14, 14, 14, ready ? '#8ad5fa' : '#7397ac');
  m.oval(-1, -1, 24, 13, 13, 13, ready ? '#fffbe2' : '#c6d6d8');
  m.oval(-6, 4, 35, 4, 4, 2, white);
  for (let i = -3; i <= 3; i++) m.oval(i * 6, -18 + i * i * 0.7, 15, 5, 5, 6, i % 2 ? '#ff8a81' : '#ffa7a2');
  m.finish();
}
function calf(g, royal) {
  const base = model(g, 36);
  base.oval(0, 0, 3, 37, 26, 4, '#0f7485');
  base.oval(0, 0, 6, 36, 25, 4, '#46d5de');
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++)
      base.oval(s * (11 + i * 6), -17 + i * 3, 9, 4, 1.7, 1.2, '#dffff9', 0, 0, s * 0.4);
  base.finish();
  const body = place(g, new T.Group(), 0, 0, 22);
  const m = model(body, 42),
    blue = royal ? '#473397' : '#2256ad',
    sky = royal ? '#aa82ff' : '#60c4ff';
  m.oval(4, 0, 0, 23, 19, 17, blue);
  m.oval(4, 3, 1, 22, 17, 16, sky);
  m.oval(5, -8, 5, 20, 11, 12, '#fff5cd');
  m.oval(-15, -1, -1, 15, 10, 10, blue);
  for (const s of [-1, 1]) {
    m.oval(6 + s * 11, 2, 15, 3.4, 4.3, 2.5, navy);
    m.oval(5 + s * 11, 3, 17.2, 1.3, 1.3, 0.7, white);
    m.oval(6 + s * 14, -3, 13, 3, 1.8, 1.5, '#ff9783');
    m.oval(6 + s * 1.6, -4, 16.7, 2.2, 0.9, 1, navy, 0, 0, s * 0.38);
    m.oval(4 + s * 21, -8, 6, 9, 5, 5, sky, 0, 0, -s * 0.58);
  }
  for (let i = 0; i < 3; i++) m.oval(-11 + i * 5, 9 + i * 2, 10, 1.7, 1.7, 1.7, white);
  if (royal) {
    m.lathe(4, 19, 3, 10, 8, 7, gold, Math.PI / 2);
    for (let i = -1; i <= 1; i++) {
      m.oval(4 + i * 7, 23, 5, 3, 6, 3, gold, 0, 0, -i * 0.29);
      m.oval(4 + i * 8, 28, 5, 2, 2, 2, '#ff6147');
    }
    m.oval(4, 20, 12, 3, 3, 2, '#ef445b');
  }
  m.finish(false);
  for (const s of [-1, 1]) m.oval(-5, 5 * s, 0, 10, 5, 5, sky, 0, 0, -s * 0.58);
  const tail = m.finish(false);
  tail.position.set(-23, 3, 0);
  const drops = [];
  for (let j = 0; j < 7; j++) {
    base.oval(0, 0, 0, 2, 3, 2, j % 2 ? white : '#5ae2ff');
    drops.push(base.finish(false));
  }
  g.userData.calf = { body, tail, drops };
}
// Lacquered tokens: every expression is raised geometry, including eyes,
// tear drops, glasses and the little enamel hearts.
function expression(g, o) {
  const m = model(g, 54),
    face = o.face,
    ink = '#362037',
    pink = '#ff4468';
  if (o.kind === 'wheel') {
    m.lathe(0, 0, -3, 124, 120, 15, '#9f4b23');
    m.lathe(0, 0, 3, 119, 124, 10, '#f9a130');
    m.lathe(0, 0, 8, 110, 110, 6, '#106265');
    m.ring(0, 0, 11, 112, 3.5, '#ffdc79');
    m.ring(0, 0, 11, 36, 2.6, '#ffcb60');
    for (let i = 0; i < 36; i++) {
      const a = (i * Math.PI) / 18,
        c = Math.cos(a),
        s = Math.sin(a);
      m.oval(118 * c, 118 * s, 8, 2.5, 2.5, 2.3, i % 2 ? '#fff1ad' : '#eb5c3d');
      if (!(i % 6)) m.slab(73 * c, 73 * s, 11, 64, 3.1, 3, 1.5, '#419188', 0, a);
    }
    m.finish();
    return;
  }
  const color = ['#ffbd24', '#ff88ac', '#93e6eb', '#ff623f', '#a8b2ff', '#ffcc34', '#ffcd39'][face];
  if (o.bubble) {
    m.oval(0, -30, 1, 6, 6, 4, white);
    m.oval(-2, -41, 0, 3, 3, 2, white);
  }
  m.lathe(0, 0, 0, 30, 30, 7, o.bubble ? white : '#ad5328');
  m.ring(0, 0, 4, 28.5, 2.7, o.bubble ? white : '#fff0af');
  m.oval(0, 0, 4, 27, 27, 9.6, color);
  const eye = (x, y, w, h, c = ink, rz = 0, z = 14) => m.oval(x, y, z, w, h, 2, c, 0, 0, rz);
  const curve = (x, y, w, h, c = ink, th = 1.6) => {
    for (let j = -5; j <= 5; j++) eye(x + (w * j) / 5, y + h * (1 - (j * j) / 25), th, th, c, 0, 14);
  };
  for (const s of [-1, 1]) {
    const x = s * 10;
    if (face === 0) curve(x, 4, 5, 5);
    if (face === 1) {
      const a = new T.Shape();
      a.moveTo(0, -7);
      a.bezierCurveTo(-16, 4, -5, 12, 0, 5);
      a.bezierCurveTo(5, 12, 16, 4, 0, -7);
      m.relief(a, x, 6, 12, 4, 0.8, '#e91848', s * 0.12);
      eye(x - 3.3, 10, 1.6, 1, white, 0.5, 16);
    }
    if (face === 2 || face === 6) {
      if (face === 2) eye(x, 5, 7, 8, white);
      eye(x, 5, face === 6 ? 3 : 3.5, face === 6 ? 5 : 5.2, ink, 0, 15);
      eye(x - 1, 7, 1.25, 1.6, white, 0, 17);
    }
    if (face === 3) {
      eye(x, 4, 3.8, 4.5);
      eye(x, 9, 8, 2.3, ink, s * 0.48, 16);
      for (let j = 0; j < 3; j++) m.oval(s * (24 + j * 3), 12 + j * 4, 8, 5 - j * 0.8, 5 - j * 0.8, 4, white);
    }
    if (face === 4) {
      curve(x, 6, 5, 3);
      eye(x, 12, 5, 1.6, ink, -s * 0.4);
      m.slab(x, -6, 14, 6, 21, 3, 1.3, '#17bbff');
      eye(x, -15, 4, 6, '#32caff');
      eye(x - 1, -10, 1, 5, white, 0, 16);
    }
    if (face === 5) {
      m.slab(x, 5, 15, 17, 12, 4, 2, ink);
      eye(x - 3, 6, 1.4, 5, '#92f3ff', -0.55, 17);
    }
    if ([0, 1, 2, 6].includes(face)) eye(17 * s, -4, 4, 2.2, face === 1 ? '#fd3870' : '#ff8080', s * 0.2, 12);
  }
  if (face === 5) m.slab(0, 10, 15, 42, 3, 4, 1.4, ink);
  if (face < 2) {
    eye(0, -8, 11, 8.5);
    eye(0, -12, 6.8, 4, pink, 0, 16);
    if (!face) m.slab(0, -4, 16, 17, 4, 2, 1.1, white);
  } else if (face === 2) eye(0, -11, 5.2, 7.4);
  else if (face === 4) {
    eye(0, -9, 6.7, 7.7);
    eye(0, -13, 4, 3, pink, 0, 16);
  } else curve(0, face === 3 ? -13 : -6, 9, face === 3 ? 5 : -6);
  m.finish();
}
export function solid(o, sides) {
  const { w, h, d = 0, r = 0, kind } = o;
  const g = new T.Group();
  if (kind === 'reaction' || kind === 'wheel') {
    expression(g, o);
    return g;
  }
  if (kind === 'notebook') {
    const m = model(g, 46),
      open = o.open,
      inset = open ? 9 : 2;
    m.slab(0, 0, -d / 2 + 2, w, h, 5, 2, '#17354a');
    m.slab(0, 0, -d / 2 + 4, w - 2, h - 2, 3, 1, '#257579');
    for (let i = 0; i < 3; i++)
      m.slab(
        0,
        0,
        -d / 2 + 6 + i * (open ? 3 : 1),
        w - inset * 1.65,
        h - inset * 1.65,
        open ? 3 : 1,
        0.5,
        i === 1 ? '#d7ad72' : '#ffeab9'
      );
    if (open) {
      m.slab(0, 0, 10, w - 14, h - 14, 2, 1, '#fffae9');
      m.slab(-w / 2 + 28, 0, 11.2, 1.5, h - 21, 0.45, 0, '#f8a098');
      m.slab(0, -h / 2 + 70, 11.2, w - 31, 1, 0.5, 0, '#c6dcd2');
    } else {
      m.slab(0, 0, 5, w, h, 3, 1.4, '#113550');
      print(g, o.pic, w - 2, h - 2, 4, 0, 0, 6.6);
      m.slab(w * 0.23, -h / 2, 3, 7, 10, 2, 1, '#e53242');
    }
    const count = open ? 10 : 4,
      radius = open ? 15 : 4,
      x = -w / 2 + radius * 0.38;
    for (let i = 0; i < count; i++) {
      const y = ((i - (count - 1) / 2) * h) / (count + 0.5);
      m.lathe(x + radius, y, open ? 11.6 : 6.8, open ? 5 : 1.9, open ? 5 : 1.9, 0.6, navy);
      m.ring(x, y, open ? 8 : 5, radius, open ? 3.25 : 1.12, '#ffbc46', Math.PI / 2);
    }
    m.finish();
    return g;
  }
  if (kind === 'gull') {
    gull(g);
    return g;
  }
  if (kind === 'marquee') {
    marquee(g, o);
    return g;
  }
  if (kind === 'vault') {
    vault(g);
    return g;
  }
  if (kind === 'bell') {
    bell(g);
    return g;
  }
  if (kind === 'purse') {
    purse(g, o);
    return g;
  }
  if (kind === 'whale') {
    calf(g, o.royal);
    return g;
  }
  if (kind === 'shell') {
    clam(g, o.ready);
    return g;
  }
  if (kind === 'pond') {
    lagoon(g);
    return g;
  }
  if (kind === 'casino') {
    casino(g, o);
    return g;
  }
  if (kind === 'stall') {
    stall(g, o);
    return g;
  }
  if (kind === 'friend') {
    friend(g, o);
    return g;
  }
  if (kind === 'title') {
    letters(g);
    return g;
  }
  const m = model(g, kind === 'coin' ? 70 : kind === 'die' ? 45 : 23);
  if (kind === 'awning') {
    canopy(m, w, 0, 0);
  } else if (kind === 'marker') {
    m.lathe(0, 0, -1, 18, 19, 6, o.tint);
    m.ring(0, 0, 2, 16, 1.8, white);
    if (o.unread) {
      m.oval(13, 12, 9, 8, 8, 4, white);
      m.oval(13, 12, 11, 6.5, 6.5, 4, '#ef3834');
    }
    if (o.look?.icon) {
      print(
        g,
        canvas(100, 100, (c) => {
          c.fillStyle = white;
          c.fillRect(0, 0, 100, 100);
          c.drawImage(o.look.icon, 0, 0, 100, 100);
        }),
        32,
        32,
        16,
        0,
        0,
        3
      );
    } else if (o.look) {
      m.oval(0, 0, 5, 12, 11, 5, o.look.color);
      for (const s of [-1, 1]) {
        m.oval(s * 8, 8, 6, 4, 5, 3, o.look.color);
        m.oval(s * 5, 1, 10, 2, 2.5, 1, navy);
      }
    } else if (o.bot) {
      m.slab(0, 0, 5, 24, 18, 8, 4, navy);
      for (const x of [-5, 5]) m.oval(x, 0, 9, 2.4, 3, 1.7, white);
      m.lathe(0, 10, 6, 1, 1, 6, navy, Math.PI / 2);
      m.oval(0, 13, 6, 2, 2, 2, navy);
    } else {
      m.oval(0, 5, 6, 6, 6, 6, navy);
      m.slab(0, -6, 5, 18, 8, 7, 4, navy);
    }
  } else if (kind === 'die') {
    m.add(new T.RoundedBoxGeometry(w, w, w, 3, w * 0.156), '#fff6d7', 0, 0, 0);
    for (const [x, y, z, i] of sides) {
      const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(x, y, z));
      for (const j of pips[i - 1]) {
        const dot = new T.SphereGeometry(1, 10, 6)
          .scale(1, 1, 0.3)
          .scale(...Array(3).fill(w * (i === 1 ? 0.114 : 0.068)));
        dot.translate(((j % 3) - 1) * w * 0.227, (Math.floor(j / 3) - 1) * w * 0.227, w * 0.496);
        m.add(dot.applyQuaternion(q), i === 1 ? inks[0] : navy, 0, 0, 0);
      }
    }
  } else if (kind === 'coin') {
    const rim = o.half === 0.25 || o.half === 0.75 ? '#ffc396' : o.half ? '#bbd5e7' : '#ffd258';
    m.lathe(0, 0, 0, w * 0.485, w * 0.485, d, o.edge);
    for (const s of [-1, 1]) m.ring(0, 0, s * d * 0.41, w * 0.455, w * 0.038, rim);
    for (let j = 0; j < 22; j++) {
      const a = (pi * 2 * j) / 22;
      m.slab(
        w * 0.482 * Math.cos(a),
        w * 0.482 * Math.sin(a),
        0,
        w * 0.026,
        w * 0.036,
        d * 0.7,
        0,
        rim,
        0,
        a
      );
    }
    print(g, o.pic, w * 0.88, h * 0.88, w * 0.44, 0, 0, d / 2 + 0.06, false, 0, 0, 'metal');
  } else if (kind === 'stand') {
    m.slab(0, 0, 0, w, h, d, Math.min(d * 0.4, 7), o.edge || caramel);
    m.slab(0, 0, d * 0.35, w - 5, h - 5, d * 0.5, 3, o.tint || birch);
  } else if (kind === 'ink') {
    print(g, o.pic, w, h, 0, 0, 0, 0.06, true);
  } else {
    const isKey = kind === 'key',
      isTray = kind === 'tray',
      isPaper = kind === 'card' || kind === 'deck';
    const bevel = isPaper ? 0.42 : Math.min(d * 0.29, r * 0.37, 4);
    if (o.id === 'stock') {
      for (let j = 0; j < o.layers; j++) {
        const z = -d / 2 + ((j + 0.5) * d) / o.layers;
        m.slab(Math.sin(j) * 0.48, 0, z, w - 0.8, h - 0.8, d / o.layers, 0.38, j % 2 ? '#ffe9c9' : '#cea77f');
      }
    } else {
      m.relief(shape(w - 2 * bevel, h - 2 * bevel, r - bevel), 0, 0, -d / 2, d, bevel, o.edge || wood);
    }
    if (isKey || isTray) {
      m.relief(shape(w - 3, h - 3, r - 1), 0, 0, d / 2 - 3.6, 4, 1.4, o.top || birch);
      if (isKey && o.cmd) m.relief(shape(w + 2, h + 2, r + 1), 0, 0, -d / 2 - 1.5, 2.8, 1.1, '#734223');
      if (isTray && o.arcade) {
        for (const s of [-1, 1]) {
          m.slab(s * (w / 2 - 4), 0, 4, 8, h - 38, 9, 3, '#e99832');
          for (let j = -5; j <= 5; j++) {
            m.slab(s * (w / 2 - 4), j * 45, 9, 6, 6, 3, 1, j % 2 ? '#fff19d' : '#e44342', 0, pi / 4);
          }
        }
      }
      if (isTray && o.frame) {
        for (const s of [-1, 1])
          for (const t of [-1, 1]) {
            m.oval(s * (w * 0.5 - 12), t * (h * 0.5 - 12), d / 2 + 0.6, 3.3, 3.3, 1.6, brass);
          }
      }
    }
    print(
      g,
      o.pic,
      w - (isPaper ? 0.6 : 5),
      h - (isPaper ? 0.6 : 5),
      isPaper ? r : r - 2,
      0,
      0,
      d / 2 + (isPaper ? 0.06 : isKey ? 1.2 : 0.5),
      false,
      0,
      0,
      isPaper ? 'paper' : isTray && !o.arcade ? 'maple' : isKey ? 'enamel' : null
    );

    if (o.mark === 'check') {
      m.slab(-7, -3, 9, 16, 5, 4, 1, white, 0, -0.78);
      m.slab(5, 1, 9, 27, 5, 4, 1, white, 0, 0.78);
    } else if (o.mark === 'cross') {
      for (const s of [-1, 1]) m.slab(0, 0, 9, 27, 5, 4, 1, navy, 0, s * 0.785);
    }
    if (o.raised) {
      const x = -w * 0.32,
        y = h * 0.38;
      m.lathe(x, y, 2.1, 10, 10, 3, navy);
      m.slab(x - 3, y - 1, 4, 6, 2.2, 1, 0, white, 0, -0.81);
      m.slab(x + 2, y + 0.3, 4, 11, 2.2, 1, 0, white, 0, 0.89);
    }
    if (isPaper) {
      g.userData.reverse = print(
        g,
        o.back,
        w - 0.6,
        h - 0.6,
        r,
        0,
        0,
        -d / 2 - 0.06,
        false,
        pi,
        0,
        'paper'
      ).material;
      g.userData.blank = o.back;
    }
  }
  m.finish(true, kind === 'coin' ? 'metal' : kind === 'stand' || kind === 'tray' ? 'maple' : undefined);
  return g;
}
