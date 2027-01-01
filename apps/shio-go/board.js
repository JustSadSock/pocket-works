import { spacing, smooth } from './ruling.js';
import { scoreGame } from './go-engine.js';
import { pieces } from './sculpt.js';
export const pointName = (n, x, y) => 'ABCDEFGHJKLMNOPQRST'[x] + (n - y);
const materials = [
  ['slate', '#334848', '#c1c6ae', '#182a2c'],
  ['ash', '#ddbe90', '#493320', '#815538'],
  ['walnut', '#ba7a4b', '#472316', '#593021'],
  ['marble', '#e0dacb', '#514839', '#625c54'],
  ['ebony', '#3d2e29', '#d4bc91', '#271e1b'],
  ['cherry', '#9e4837', '#ffe1ae', '#521f1a'],
  ['maple', '#e8c892', '#523622', '#a97746'],
  ['jade', '#26564d', '#ecdaba', '#113932'],
  ['basalt', '#3a3d43', '#dfd6bf', '#24242a'],
];
let surface, key, redraw;
const textures = materials.map(([name], theme) => {
  const img = new Image();
  img.onload = () => {
    key = null;
    redraw?.(theme);
  };
  img.src = new URL('./assets/' + name + '.webp', import.meta.url).href;
  return img;
});
export const boardTexture = (theme) => textures[theme];
export function onChartReady(draw) {
  redraw = draw;
}
const rad = Math.PI / 180;
function disc(c, x, y, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}
export function camera(w, n, opt) {
  const a = opt.yaw * rad,
    t = opt.pitch * rad,
    cos = Math.cos(a),
    sin = Math.sin(a),
    tilt = Math.cos(t),
    height = Math.sin(t);
  // Fill the canvas head-on. The drag handler reserves space for corners.
  const {
    offsetX = 0,
    offsetY = 0,
    span = opt.span ?? 0.977 / (Math.abs(cos) + Math.abs(sin)),
  } = opt.layout ?? {};
  const side = w * span,
    s = opt.ruling ? side * spacing(opt.ruling.half) : side / (n - 1 + (n >= 13 ? 2.14 : 2.22)),
    mid = (n - 1) / 2;
  // The live canvas grows to contain the diagonal. Its transparent margins
  // must not change the lens, the felt scale, or the hit-test inverse.
  const focal = opt.tabletop ? side / 0.21 : w / 0.272;
  const pivot = opt.tabletop ? span * 0.5 : 0.5;
  const thick = side * 0.069 * height,
    k = (height * w) / focal,
    cy = opt.layout ? w / 2 : (w - thick) / 2 - w * k * 0.19;
  const matrix =
    'translate(-50%,-50%) perspective(' +
    focal +
    'px) rotateX(' +
    opt.pitch +
    'deg) rotateZ(' +
    opt.yaw +
    'deg) scale(' +
    1 / (1 + k * pivot) +
    ')';
  function point(x, y, z = 0) {
    return project((x - mid) * s + offsetX * w, (y - mid) * s + offsetY * w, z * s);
  }
  function project(x, y, z = 0) {
    const v = (x * sin + y * cos) / w,
      u = (x * cos - y * sin) / w;
    const scale = 1 / (1 + k * (pivot - v) - (z * tilt) / focal);
    return { x: w * (0.5 + u * scale), y: cy + (v * w * tilt - z * height) * scale, scale };
  }
  function inverse(x, y) {
    const d = (y - cy) / (w * tilt),
      v = (d * (1 + k * pivot)) / (1 + d * k),
      u = (x / w - 0.5) * (1 + k * (pivot - v));
    return {
      x: Math.round(mid + (w * (u * cos + v * sin - offsetX)) / s),
      y: Math.round(mid + (w * (v * cos - u * sin - offsetY)) / s),
    };
  }
  // Invert the same projection as the grid, advancing along one row at a time.
  function projectMaterial(c, opt) {
    const img = textures[opt.theme];
    if (!img.naturalWidth) {
      c.fillStyle = materials[opt.theme][1];
      c.fillRect(0, 0, w, w);
      return;
    }
    // Project only the rectangle containing the slab, including a small bleed.
    const corners = [-1, 1].flatMap((i) =>
      [-1, 1].map((j) => project((i * side) / 2 + offsetX * w, (j * side) / 2 + offsetY * w)),
    );
    const min = (axis) => Math.floor(Math.min(...corners.map((q) => q[axis]))) - 2;
    const left = min('x'),
      top = min('y');
    const span = Math.ceil(Math.max(...corners.map((q) => Math.max(q.x - left, q.y - top)))) + 2;
    const size = Math.min(span, opt.moving ? 448 : 1240);
    const step = span / size;
    // Low-pass each source level before reducing it, to avoid sparkling wood grain.
    if (material !== img) {
      material = img;
      const tile = document.createElement('canvas');
      const ctx = tile.getContext('2d', { willReadFrequently: true });
      texels = [];
      for (let n = 1024; n >= 64; n /= 2) {
        tile.width = tile.height = n;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, n, n);
        texels.push(new Uint32Array(ctx.getImageData(0, 0, n, n).data.buffer));
      }
    }
    if (!grain || grain.width !== size) {
      grain = document.createElement('canvas');
      grain.width = grain.height = size;
      frame = new ImageData(size, size);
    }
    const pixels = new Uint32Array(frame.data.buffer);
    const level = Math.min(4, Math.max(0, Math.round(Math.log2((1024 * step) / side)))),
      dim = 1024 >> level;
    const src = texels[level],
      factor = (dim * w) / side,
      high = dim - 1.001;
    for (let y = 0; y < size; y++) {
      const d = (top + (y + 0.5) * step - cy) / (w * tilt),
        v = (d * (1 + k * pivot)) / (1 + d * k),
        start = 1 + k * (pivot - v);
      const dx = (dim * start * cos) / side,
        dy = (-dim * start * sin) / side;
      let u = (dim - 1) * 0.5 + factor * (v * sin - offsetX) + (left + step * 0.5 - w * 0.5) * dx;
      let b = (dim - 1) * 0.5 + factor * (v * cos - offsetY) + (left + step * 0.5 - w * 0.5) * dy;
      for (let i = y * size, end = i + size; i < end; i++, u += dx * step, b += dy * step) {
        const X = Math.max(0, Math.min(high, u)),
          Y = Math.max(0, Math.min(high, b));
        const ix = X | 0,
          iy = Y | 0,
          at = iy * dim + ix,
          fx = ((X - ix) * 256) | 0,
          fy = ((Y - iy) * 256) | 0;
        const a = mixRGB(src[at], src[at + 1], fx),
          z = mixRGB(src[at + dim], src[at + dim + 1], fx);
        pixels[i] = mixRGB(a, z, fy) | 0xff000000;
      }
    }
    grain.getContext('2d').putImageData(frame, 0, 0);
    c.drawImage(grain, left, top, span, span);
  }
  return {
    focal,
    sinPitch: height,
    matrix,
    project,
    cy,
    side,
    s,
    mid,
    thick,
    point,
    inverse,
    projectMaterial,
    tilt,
  };
}
// Fixed point lerp of the three colour channels of an opaque texel.
function mixRGB(a, b, f) {
  const rb = ((a & 0xff00ff) * (256 - f) + (b & 0xff00ff) * f + 0x800080) >>> 8;
  const g = ((a & 0xff00) * (256 - f) + (b & 0xff00) * f + 0x8000) >>> 8;
  return (rb & 0xff00ff) | (g & 0xff00);
}

let material, texels, grain, frame;
export function locate(el, n, e) {
  // A lesson is painted in local paper coordinates. The browser unprojects
  // the pointer for us, including perspective and scrolling inside the book.
  const local = el.id === 'practice' || el.id === 'problem';
  const b = local ? null : el.getBoundingClientRect();
  const p = local
    ? el.view.inverse(e.offsetX, e.offsetY)
    : el.view.inverse(e.clientX - b.left, ((e.clientY - b.top) * b.width) / b.height);
  return p.x >= 0 && p.x < n && p.y >= 0 && p.y < n ? p : null;
}
function skin(c, opt, x, y, w, h) {
  const t = textures[opt.theme];
  if (t.naturalWidth) c.drawImage(t, x, y, w, h);
  else {
    c.fillStyle = materials[opt.theme][1];
    c.fillRect(x, y, w, h);
  }
}
function table(w, n, opt, cam) {
  const id = [
    w,
    n,
    opt.ruling?.half,
    opt.ruling?.opacity,
    opt.yaw,
    opt.pitch,
    opt.theme,
    opt.coords,
    opt.sun,
    opt.dark,
    opt.moving,
    cam.side,
    cam.focal,
    opt.layout?.offsetX,
    opt.layout?.offsetY,
  ].join('/');
  if (id === key) return surface;
  if (!surface) surface = document.createElement('canvas');
  if (surface.width !== w) surface.width = surface.height = w;
  const c = surface.getContext('2d'),
    { s, mid, side, thick, point, projectMaterial } = cam;
  const [, , ink, rail] = materials[opt.theme],
    r = side / 2;
  c.clearRect(0, 0, w, w);
  const l = opt.sun * rad,
    dx = Math.cos(l),
    dy = Math.sin(l);
  function outline(factor, drop = 0) {
    const d = (r * factor) / s;
    const pts = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([x, y]) => point(mid + x * d, mid + y * d));
    const path = new Path2D();
    path.moveTo((pts[0].x + pts[3].x) / 2, (pts[0].y + pts[3].y) / 2 + drop);
    pts.forEach((v, i) => {
      const q = pts[(i + 1) % 4];
      path.arcTo(v.x, v.y + drop, q.x, q.y + drop, side * 0.012);
    });
    path.closePath();
    return path;
  }
  const path = outline(1);
  // Keep the cached layer opaque only inside the board silhouette.
  // The compositor casts the table shadow outside the canvas bounds.
  c.fillStyle = rail;
  c.fill(outline(1, thick));
  const sideLight = c.createLinearGradient(0, 0, w, 0);
  sideLight.addColorStop(0, rail);
  sideLight.addColorStop(0.32, materials[opt.theme][1]);
  sideLight.addColorStop(1, rail);
  // A narrow brass reveal between the lower rail and top slab.
  for (const [drop, color] of [
    [0.9, rail],
    [0.63, '#b38a55'],
    [0.53, rail],
    [0.26, sideLight],
  ]) {
    c.fillStyle = color;
    c.fill(outline(1, drop * thick));
  }
  c.save();
  c.clip(path);
  c.save();
  projectMaterial(c, opt);
  c.restore();
  const beam = c.createLinearGradient(
    w * (0.5 + dx * 0.55),
    w * (0.5 + dy * 0.55),
    w * (0.5 - dx * 0.55),
    w * (0.5 - dy * 0.55),
  );
  beam.addColorStop(0, '#fff4d848');
  beam.addColorStop(0.54, '#ffe7cd05');
  beam.addColorStop(1, '#1b090a35');
  c.fillStyle = beam;
  c.fill(path);
  if (opt.dark) {
    c.fillStyle = '#10181c33';
    c.fill(path);
  }
  c.strokeStyle = '#ffefd590';
  c.lineWidth = side * 0.005;
  c.stroke(path);
  c.strokeStyle = ink;
  function line(p, q) {
    c.moveTo(p.x, p.y);
    c.lineTo(q.x, q.y);
  }
  const half = opt.ruling?.half ?? mid;
  const low = mid - half,
    high = mid + half;
  function rule(offset, outer) {
    c.beginPath();
    c.lineWidth = Math.max(1.36, side * (outer ? 0.0027 : 0.00185));
    line(point(mid + offset, low), point(mid + offset, high));
    line(point(low, mid + offset), point(high, mid + offset));
    c.stroke();
  }
  rule(-half, true);
  rule(half, true);
  for (let i = 1 - Math.ceil(half); i < half; i++) {
    c.globalAlpha = smooth((half - Math.abs(i)) / 0.58);
    rule(i, false);
  }
  const star = half - 2 - Math.max(0, half - 6) / 3;
  for (const i of [-star, 0, star])
    for (const j of [-star, 0, star]) {
      c.globalAlpha =
        (i === 0) === (j === 0) ? 1 : opt.ruling ? smooth((half - 4.9) / 1.1) : Number(n === 19);
      if (opt.ruling && (i || j)) c.globalAlpha *= 1 - smooth(Math.abs(opt.ruling.letters - half) / 0.58);
      const v = point(mid + i, mid + j);
      disc(c, v.x, v.y, s * 0.08 * v.scale, ink);
    }
  c.restore();
  if (opt.coords) {
    c.fillStyle = ink;
    c.font = '600 ' + Math.min(s * 0.45, side * 0.0285) + 'px Georgia,serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    function engrave(text, x, y) {
      const o = point(x, y),
        u = point(x + 0.01, y),
        v = point(x, y + 0.01),
        unit = s * 0.01;
      c.save();
      c.transform((u.x - o.x) / unit, (u.y - o.y) / unit, (v.x - o.x) / unit, (v.y - o.y) / unit, o.x, o.y);
      c.globalAlpha = 0.88 * (opt.ruling?.opacity ?? 1);
      c.shadowOffsetY = 0.8;
      c.shadowColor = '#ffffff68';
      c.fillText(text, 0, 0);
      c.restore();
    }
    const letters = opt.ruling?.letters ?? mid;
    for (let i = 0; i <= 2 * letters; i++) {
      const offset = (r / s - half) * 0.62;
      engrave(pointName(n, i, 0)[0], mid + i - letters, high + offset);
      engrave(2 * letters + 1 - i, low - offset, mid + i - letters);
    }
  }
  key = id;
  return surface;
}
// Project the piece profile onto the wood under the same light as the mesh.
// The soft penumbra hides fine crenellations but preserves the taller crown.
function shadow(opt, res) {
  const el = document.createElement('canvas');
  el.width = el.height = res * 2;
  const c = el.getContext('2d'),
    l = opt.sun * rad,
    ct = Math.cos(opt.pitch * rad);
  const profile = [
    [
      [0.41, 0.04],
      [0.39, 0.52],
      [0.37, 0.62],
    ],
    [
      [0.32, 0.05],
      [0.434, 0.169],
      [0.365, 0.28],
      [0.18, 0.345],
    ],
    [
      [0.31, 0],
      [0.421, 0.2],
      [0.219, 0.38],
    ],
  ][opt.pieces];
  c.translate(res, res);
  c.scale(res, res * ct);
  const path = new Path2D();
  for (let i = 0; i < 64; i++) {
    const a = (i * Math.PI) / 32,
      x = Math.cos(a),
      y = Math.sin(a);
    let extent = -Infinity,
      px,
      py;
    for (const [radius, h] of profile) {
      const reach = (h * (opt.towerHeight ?? 1)) / 1.42;
      const u = radius * x - Math.cos(l) * reach,
        v = radius * y - Math.sin(l) * reach;
      if (u * x + v * y > extent) {
        extent = u * x + v * y;
        px = u;
        py = v;
      }
    }
    path.lineTo(px, py);
  }
  path.closePath();
  c.save();
  // Draw only the blurred shadow, with the source outside this tile.
  c.translate(-3, 0);
  c.shadowOffsetX = res * 3;
  c.shadowBlur = res * (opt.pieces === 0 ? 0.105 : 0.079);
  c.shadowColor = '#0c07058a';
  c.fill(path);
  c.restore();
  const contact = c.createRadialGradient(0, 0, 0.25, 0, 0, 0.51);
  contact.addColorStop(0, '#0a0604d4');
  contact.addColorStop(0.45, '#0a06047a');
  contact.addColorStop(1, '#0a060400');
  disc(c, 0, 0, 0.51, contact);
  return el;
}
function meshSize(s, opt) {
  return Math.min(opt.moving ? 128 : 196, Math.max(44, Math.ceil(s * 1.07)));
}
function cast(c, x, y, size, lift, opt) {
  const l = opt.sun * rad;
  const d = lift * 0.66;
  const alpha = c.globalAlpha;
  c.globalAlpha *= 1 / (1 + (lift * 3) / size);
  c.drawImage(
    shade,
    x - size - Math.cos(l) * d,
    y - size - Math.sin(l) * Math.cos(opt.pitch * rad) * d,
    size * 2,
    size * 2,
  );
  c.globalAlpha = alpha;
}

let shade, shadeKey;
const jewels = new WeakMap();
function jade(mesh) {
  let jewel = jewels.get(mesh);
  if (jewel) return jewel;
  jewel = document.createElement('canvas');
  jewel.width = mesh.width;
  jewel.height = mesh.height;
  const j = jewel.getContext('2d');
  j.drawImage(mesh, 0, 0);
  j.globalCompositeOperation = 'source-atop';
  const tint = j.createRadialGradient(
    mesh.width * 0.41,
    mesh.width * 0.36,
    0,
    mesh.width * 0.49,
    mesh.width * 0.46,
    mesh.width * 0.28,
  );
  tint.addColorStop(0, '#87ffdb90');
  tint.addColorStop(0.56, '#0fa07ec0');
  tint.addColorStop(1, '#013d37ee');
  j.fillStyle = tint;
  j.fillRect(0, 0, mesh.width, mesh.height);
  jewels.set(mesh, jewel);
  return jewel;
}
// Cache the four nearest occluders as a mask on the two shared piece meshes.
const contactMeshes = new WeakMap();
function shaded(mesh, mask, opt) {
  if (!mask || opt.moving) return mesh;
  let variants = contactMeshes.get(mesh);
  if (!variants) contactMeshes.set(mesh, (variants = []));
  if (variants[mask]) return variants[mask];
  const tile = document.createElement('canvas');
  tile.width = tile.height = mesh.width;
  const ctx = tile.getContext('2d');
  ctx.drawImage(mesh, 0, 0);
  ctx.globalCompositeOperation = 'source-atop';
  const half = tile.width / 2,
    tilt = Math.cos(opt.pitch * rad);
  ctx.translate(half, half);
  ctx.scale(half, half * tilt);
  for (let i = 0; i < 4; i++)
    if (mask & (1 << i)) {
      const a = opt.yaw * rad + (i * Math.PI) / 2,
        x = 0.54 * Math.cos(a),
        y = 0.54 * Math.sin(a);
      const shade = ctx.createRadialGradient(x, y, 0.03, x, y, 0.4);
      const light = Math.max(0, Math.cos(a - opt.sun * rad));
      shade.addColorStop(0, 'rgba(10,7,6,' + (0.23 + 0.24 * light) + ')');
      shade.addColorStop(1, 'rgba(10,7,6,0)');
      ctx.fillStyle = shade;
      ctx.fillRect(x - 0.41, y - 0.41, 0.82, 0.82);
    }
  return (variants[mask] = tile);
}
function painter(c, opt, s) {
  const res = meshSize(s, opt);
  const pair = pieces(opt, res),
    id = [opt.pitch, opt.sun, opt.pieces, opt.towerHeight, res].join('/');
  if (c.canvas.id === 'goban') c.canvas.view.sprites = pair;
  if (shadeKey !== id) {
    shade = shadow(opt, res);
    shadeKey = id;
  }
  return (x, y, size, color, lift = 0, grounded = false, mask = 0) => {
    if (!grounded) cast(c, x, y, size, lift, opt);
    c.drawImage(shaded(pair[color - 1], mask, opt), x - size, y - size - lift, size * 2, size * 2);
  };
}
export function preview(el, opt) {
  const w = el.clientWidth * 2,
    h = el.clientHeight * 2;
  if (!w || !h) return;
  const id = [
    w,
    h,
    opt.theme,
    opt.pitch,
    opt.yaw,
    opt.sun,
    opt.pieces,
    boardTexture(opt.theme).naturalWidth,
  ].join('/');
  if (id === el.previewKey) return;
  el.previewKey = id;
  el.width = w;
  el.height = h;
  const c = el.getContext('2d');
  skin(c, opt, 0, -w * 0.28, w, w);
  const s = Math.min(h * 0.84, w / 3.4),
    draw = painter(c, opt, s);
  c.strokeStyle = materials[opt.theme][2];
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(0, h / 2);
  c.lineTo(w, h / 2);
  for (const j of [-1, 1]) {
    c.moveTo(w / 2 + j * s * 0.59, 0);
    c.lineTo(w / 2 + j * s * 0.59, h);
  }
  c.stroke();
  draw(w / 2 - s * 0.59, h * 0.56, s, 1);
  draw(w / 2 + s * 0.59, h * 0.56, s, 2);
}
// Four short traces of a loaded brush. Keep them in the gaps between
// adjacent stones. At phone sizes broaden the belly, not the footprint.
export function brushCorners(c, pigment, dense) {
  c.save();
  c.fillStyle = pigment;
  const outer = dense ? 0.637 : 0.614;
  const inner = dense ? 0.481 : 0.509;
  c.rotate(Math.PI / 4);
  for (let i = 0; i < 4; i++) {
    c.beginPath();
    c.moveTo(0.488, -0.195);
    c.bezierCurveTo(outer, -0.118, outer, 0.089, 0.506, 0.199);
    c.bezierCurveTo(0.552, 0.087, inner, 0.014, inner, -0.046);
    c.quadraticCurveTo(inner, -0.14, 0.488, -0.195);
    c.fill();
    c.globalAlpha = 0.67;
    c.beginPath();
    c.moveTo(0.54, -0.158);
    c.quadraticCurveTo(outer + 0.055, -0.038, 0.534, 0.188);
    c.quadraticCurveTo(outer + 0.028, -0.029, 0.54, -0.158);
    c.fill();
    c.globalAlpha = 1;
    c.rotate(Math.PI / 2);
  }
  c.restore();
}
export function markScale(t) {
  return 1 + 0.085 * (1 - t) ** 3;
}
function marker(c, cam, p, color, progress) {
  const q = cam.point(p.x, p.y);
  const u = cam.point(p.x + 0.5, p.y),
    v = cam.point(p.x, p.y + 0.5);
  const k = 2 * markScale(progress);
  c.save();
  c.transform((u.x - q.x) * k, (u.y - q.y) * k, (v.x - q.x) * k, (v.y - q.y) * k, q.x, q.y);
  brushCorners(c, color, cam.s < 70);
  c.restore();
}
// The local player reaches from the near rail, the rival from the far rail.
// Both renderers use board intersections as units. A confirmed preview only
// travels its remaining distance, so a stone never flies in twice.
export function reach(n, color, seat) {
  const near = seat ? color === seat : color === 1;
  return { x: (n - 1) * (near ? 0.77 : 0.23), y: near ? n + 0.14 : -1.14 };
}
export function landing(n, m, opt, t) {
  const u = Math.min(1, t / 0.64),
    f = u * u * (3 - 2 * u),
    start = reach(n, m.color, opt.seat);
  const arc = Math.sin(Math.PI * u);
  return {
    x: start.x + (m.x - start.x) * f + arc * (m.color === 1 ? -0.32 : 0.32),
    y: start.y + (m.y - start.y) * f,
    lift: Math.min(2.2, n * 0.175) * arc + 0.45 * (1 - u * u),
    settle: Math.max(0, (t - 0.64) / 0.36),
  };
}
// Retrace the near/far hand path on undo. Keep the original diameter
// until the stone reaches the edge of the board.
export function withdraw(n, i, color, seat, t) {
  const from = reach(n, color, seat);
  const u = Math.min(1, Math.max(0, (t - (color === 1 ? 0.04 : 0)) / 0.94));
  const k = u * u * (3 - 2 * u);
  const a = Math.sin(Math.PI * u);
  return {
    x: (i % n) * (1 - k) + from.x * k + (color === 1 ? -0.24 : 0.24) * a,
    y: Math.floor(i / n) * (1 - k) + from.y * k,
    lift: a * Math.min(1.85, 0.18 * n) + k * 0.42,
    scale: 1 - Math.max(0, (u - 0.76) / 0.24) ** 2,
  };
}
export function scoreReveal(i, n, time = 1) {
  const sweep = ((time - 0.17) / 0.72) * n * n;
  return Math.max(0, Math.min(1, 0.5 + (sweep - i - 1) / (0.58 * n)));
}
// The sign encodes colour and the magnitude is the current radius fraction.
// Both renderers use the displayed radii as the start of a correction or undo.
function markers(el, score, opt, g) {
  const change = el.markerChange;
  if (!score && !change) return null;
  const t = change && opt.ease ? Math.min(1, (performance.now() - change.start) / 240) : 1;
  if (t < 1) opt.redraw?.();
  else el.markerChange = null;
  if (!score && t === 1) return null;
  const f = t * t * (3 - 2 * t);
  const mix = (i, end, field) => (t === 1 ? end : change.from[field][i] * (1 - f) + end * f);
  const dead = new Set(g.dead);
  const removed = Array.from(g.board, (_, i) => mix(i, score && dead.has(i) ? 1 : 0, 'removed'));
  const radii = Array.from(g.board, (_, i) => {
    const colour = score?.ownership[i];
    const amount = colour ? 1 - (1 - scoreReveal(i, g.size, opt.countTime)) ** 3 : 0;
    return mix(i, colour === 2 ? -amount : amount, 'radii');
  });
  return { radii, removed };
}
function stampScore(c, side, size) {
  const black = side === 1;
  const r = size * 0.165;

  c.shadowColor = '#120c07bd';
  c.shadowBlur = size * 0.078;
  c.shadowOffsetY = size * 0.058;
  c.beginPath();
  c.arc(0, 0, r, 0, Math.PI * 2);
  const g = c.createRadialGradient(-r * 0.37, -r * 0.46, r * 0.03, -r * 0.18, -r * 0.25, 1.28 * r);
  g.addColorStop(0, black ? '#797778' : '#fffef4');
  g.addColorStop(0.45, black ? '#343237' : '#f0ead9');
  g.addColorStop(0.94, black ? '#141318' : '#baaa93');
  g.addColorStop(1, black ? '#36291f' : '#f1dec1');
  c.fillStyle = g;
  c.fill();
  c.shadowColor = 'transparent';
  c.lineWidth = 0.017 * size;
  c.strokeStyle = black ? '#caa975' : '#674328';
  c.stroke();
}
export function paint(el, g, opt, ghost, showScore, progress = 1, previous = null) {
  const width =
    opt.exportWidth ??
    (el.id === 'practice' || el.id === 'problem' ? el.clientWidth : el.getBoundingClientRect().width);
  if (!width) return;
  const dpr = opt.exportWidth ? 1 : Math.max(1, devicePixelRatio || 1);
  // Keep the lattice dense while moving. Restore full subpixel coverage on release.
  const ratio = opt.moving ? Math.min(2.6, Math.max(1.5, dpr)) : Math.min(4, Math.max(2, dpr * 1.28));
  const w = Math.min(opt.preparing || opt.moving ? 1344 : 2560, Math.round(width * ratio));
  const projected = width * (opt.layout?.span ?? opt.span ?? 0.977);
  const l = opt.sun * rad,
    shadowOffset = projected * 0.022;
  if (el.id === 'goban' || el.id === 'still') {
    const dx = (-Math.cos(l) * shadowOffset).toFixed(2),
      dy = (-Math.sin(l) * Math.cos(opt.pitch * rad) * shadowOffset).toFixed(2);
    const blur = Math.max(3, projected * 0.018).toFixed(2);
    const contact = Math.max(1.8, projected * 0.005).toFixed(2);
    const filter =
      'drop-shadow(0 ' +
      contact +
      'px ' +
      contact +
      'px #08060270) drop-shadow(' +
      dx +
      'px ' +
      dy +
      'px ' +
      blur +
      'px #08050380)';
    if (el.castKey !== filter) {
      el.style.filter = filter;
      el.castKey = filter;
    }
  }
  if (g.ruling) opt = { ...opt, ruling: g.ruling };
  const n = g.size;
  el.view = camera(width, n, opt);

  const score = showScore ? scoreGame(g) : null,
    m = g.lastMove;
  if (opt.pieces === 0) {
    const density = g.board.reduce((count, stone) => count + Number(!!stone), 0) / (n * n);
    const f = Math.max(0, Math.min(1, (density - 0.1) / 0.45));
    opt = { ...opt, towerHeight: 1 - 0.52 * f * f * (3 - 2 * f) };
  }
  el.markers = markers(el, score, opt, g);
  const gl = opt.render3d?.(
    el,
    g,
    el.markers ? { ...opt, markers: el.markers } : opt,
    ghost,
    showScore,
    progress,
    previous,
  );
  // A WebGL frame normally needs only a hit target. Keep a large
  // overlay exclusively for the loupe, move numbers and annotations.
  if (
    gl &&
    !opt.field &&
    !opt.review &&
    !opt.numbers &&
    !ghost?.drag &&
    !(ghost && g.board[ghost.y * n + ghost.x])
  ) {
    if (el.width !== 32 || el.height !== 32) el.width = el.height = 32;
    return;
  }
  const cam = camera(w, n, opt),
    { s, point } = cam,
    c = el.getContext('2d');
  if (el.width !== w || el.height !== w) el.width = el.height = w;
  else c.clearRect(0, 0, w, w);
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = opt.moving ? 'low' : 'high';
  if (!gl) c.drawImage(table(w, n, opt, cam), 0, 0);
  if (!gl && g.display) {
    // Keep the sculpted sprite cache stable while its projected diameter changes.
    const paintStone = painter(c, opt, cam.side * spacing(4));
    const stones = g.display
      .map((stone) => {
        const p = point(cam.mid + stone.x, cam.mid + stone.y);
        return {
          ...p,
          c: stone.c,
          size: s * p.scale * stone.scale,
          lift: s * p.scale * stone.lift * Math.sin(opt.pitch * rad),
        };
      })
      .sort((a, b) => a.y - b.y);
    for (const p of stones) cast(c, p.x, p.y, p.size, p.lift, opt);
    for (const p of stones) paintStone(p.x, p.y, p.size, p.c, p.lift, true);
    return;
  }
  const draw = gl ? null : painter(c, opt, s),
    dark = [0, 4, 5, 7, 8].includes(opt.theme);

  if (opt.review?.delta) {
    const v = opt.review;
    const id = [v.preview, v.index, v.actual.x, v.actual.y].join('/');
    if (id !== el.forecastKey) {
      el.forecastKey = id;
      el.forecastAt = performance.now();
    }
    const t = opt.ease ? Math.min(1, (performance.now() - el.forecastAt) / 475) : 1;
    if (t < 1) opt.redraw();
    territory(c, cam, g, v, v.preview || v.holding ? 1 : opt.field, t);
  } else {
    el.forecastKey = null;
    if (opt.field && !score && !opt.reviewing) overlay(c, cam, g, opt.field);
  }
  if (!gl && !opt.review && m && !m.pass && !score) marker(c, cam, m, dark ? '#ffdfab' : '#82291a', progress);
  const incoming = opt.reaching && m && !m.pass && progress < 1 ? landing(n, m, opt, progress) : null;
  const occupied = ghost && g.board[ghost.y * n + ghost.x];
  if (ghost && (!gl || occupied))
    marker(c, cam, ghost, occupied ? '#ff6854' : dark ? '#fff4ca' : '#133c36', progress);
  const review = opt.review;
  const square = (m) => (m && !m.pass ? m.y * n + m.x : -1);
  const recommended = square(review?.best),
    played = square(review?.actual);
  const order = [];
  for (let i = 0; i < n * n; i++)
    if (
      !opt.returning?.has(i) &&
      (g.board[i] || previous?.[i] || el.markers?.radii[i] || i === recommended || i === played)
    )
      order.push({
        ...(incoming && i === m.x + m.y * n
          ? point(incoming.x, incoming.y)
          : point(i % n, Math.floor(i / n))),
        i,
      });
  order.sort((a, b) => a.y - b.y);
  // Composite all shadows below all pieces, even on crowded, tilted boards.
  for (const { x, y, i, scale } of order) {
    if (gl) break;
    if (!g.board[i]) continue;
    c.globalAlpha = 1 - 0.68 * (el.markers?.removed[i] ?? 0);
    if (previous && previous[i] !== g.board[i]) c.globalAlpha *= 1 - (1 - progress) ** 3;
    const lift =
      !previous && !ghost && !score && m && !m.pass && i === m.y * n + m.x
        ? incoming
          ? incoming.lift * 3
          : Math.max(0, 1 - progress * 2.9) ** 2
        : 0;
    cast(c, x, y, s * scale, lift * s * 0.28, opt);
  }
  c.globalAlpha = 1;
  for (const { x, y, i, scale } of order) {
    const color = g.board[i],
      prior = previous?.[i];
    if (!gl && prior && prior !== color && progress < 1) {
      if (opt.takeBack && !color) {
        const leave = withdraw(n, i, prior, opt.seat, progress);
        const p = point(leave.x, leave.y);
        c.globalAlpha = leave.scale;
        if (leave.scale > 0.001) draw(p.x, p.y, s * p.scale * leave.scale, prior, s * leave.lift);
      } else {
        c.globalAlpha = (1 - progress) ** 2;
        draw(x, y, s * scale * (1 - 0.24 * progress), prior, s * 0.32 * progress);
      }
      c.globalAlpha = 1;
    }
    const suggestion = i === recommended && !color && !review.holding;
    if (suggestion) {
      // Reuse the piece mesh, illumination and shadow, tinting only its opaque pixels.
      const size = s * scale * 0.94;
      const res = meshSize(s, opt);
      const mesh = pieces(opt, res)[0];
      const jewel = jade(mesh);
      c.drawImage(shade, x - size, y - size, 2 * size, 2 * size);
      c.drawImage(jewel, x - size, y - size, 2 * size, 2 * size);
    }
    if (color && !gl) {
      c.globalAlpha = 1 - 0.68 * (el.markers?.removed[i] ?? 0);
      if (previous && prior !== color) c.globalAlpha *= 1 - (1 - progress) ** 3;
      const last = !previous && !ghost && !score && m && !m.pass && i === m.y * n + m.x;
      const lift = last ? (incoming ? incoming.lift * 3 : Math.max(0, 1 - progress * 2.9) ** 2) : 0;
      const bounce = last
        ? Math.sin(Math.PI * (incoming ? incoming.settle : Math.min(1, Math.max(0, (progress - 0.34) * 3.7))))
        : 0;
      const mask =
        (i % n < n - 1 && g.board[i + 1] ? 1 : 0) |
        (g.board[i + n] ? 2 : 0) |
        (i % n && g.board[i - 1] ? 4 : 0) |
        (g.board[i - n] ? 8 : 0);
      draw(
        x,
        y,
        s * scale * (1 + 0.09 * Math.min(1, lift) - 0.04 * bounce),
        color,
        lift * s * 0.28,
        true,
        lift > 0.3 ? 0 : mask,
      );
      c.globalAlpha = 1;
    }
    if ((i === recommended || i === played) && (!review.holding || color)) {
      const star = i === recommended;
      const size = s * scale;
      c.save();
      c.translate(x, y - (color || star ? Math.sin(opt.pitch * rad) * size * 0.24 : 0));
      c.scale(1, Math.cos(opt.pitch * rad));
      c.beginPath();
      if (star) {
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4,
            r = size * (k % 2 ? 0.09 : 0.265);
          c.lineTo(r * Math.cos(a), r * Math.sin(a));
        }
        c.closePath();
      } else c.arc(0, 0, size * 0.15, 0, 2 * Math.PI);
      c.lineJoin = 'round';
      c.lineWidth = Math.max(1.6, size * 0.055);
      c.strokeStyle = star ? '#004b40' : '#382318';
      c.stroke();
      c.fillStyle = star ? (suggestion ? '#efffe9' : '#56efc3') : '#ffcc75';
      c.fill();
      c.restore();
    }
    const sequence = opt.numbers || review?.line;
    if (color && sequence) {
      const j = sequence.findLastIndex((m) => square(m) === i);
      if (j >= 0) {
        const radius = s * scale;
        c.save();
        c.translate(x, y - Math.sin(opt.pitch * rad) * radius * (opt.pieces === 0 ? 0.54 : 0.26));
        c.font = 'bold ' + radius * (j >= 99 ? 0.32 : 0.47) + 'px Georgia';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = color === 1 ? '#ffefd3' : '#161917';
        c.shadowColor = color === 1 ? '#000' : '#fff';
        c.shadowBlur = radius * 0.06;
        c.fillText(String(j + 1), 0, 0);
        c.restore();
      }
    }
    if (!gl && el.markers?.radii[i]) {
      const reveal = Math.abs(el.markers.radii[i]);
      c.save();
      c.globalAlpha = reveal;
      c.translate(x, y);
      c.scale(1, Math.cos(opt.pitch * rad));
      stampScore(c, el.markers.radii[i] > 0 ? 1 : 2, s * scale * reveal);
      c.restore();
    }
  }
  if (opt.liberties && !gl) {
    const group = opt.liberties;
    for (const liberty of group.liberties) {
      const p = point(liberty.x, liberty.y),
        { size, angle } = inkPose(group, liberty),
        w = s * p.scale * size;
      if (!w) continue;
      c.save();
      c.translate(p.x, p.y);
      c.scale(1, Math.cos(opt.pitch * rad));
      c.rotate(angle + opt.yaw * rad);
      c.drawImage(inkMark(opt.theme), -w / 2, -w / 2, w, w);
      c.restore();
    }
  }
  if (ghost) {
    const { x, y, scale } = point(ghost.x, ghost.y);
    if (!occupied && !gl) {
      const from = ghost.from?.screen
        ? { x: ghost.from.x * w, y: ghost.from.y * w, scale: ghost.from.scale }
        : ghost.from
          ? point(ghost.from.x, ghost.from.y)
          : (() => {
              const start = reach(n, g.turn, opt.seat);
              return point(start.x, start.y);
            })();
      const t = progress * progress * (3 - 2 * progress);
      const xNow = from.x + (x - from.x) * t,
        yNow = from.y + (y - from.y) * t;
      const arc =
        Math.sin(Math.PI * progress) * Math.min(s * 1.24, Math.hypot(x - from.x, y - from.y) * 0.27);
      const size = from.scale + (scale - from.scale) * t;
      const lift = arc + s * 0.052 + (ghost.from?.lift || 0) * w * (1 - t);
      if (el.snapshot)
        el.snapshot.target =
          progress < 1
            ? { screen: true, x: xNow / w, y: yNow / w, scale: size, lift: lift / w }
            : { x: ghost.x, y: ghost.y };
      draw(xNow, yNow, s * size, g.turn, lift);
    }
    if (ghost.drag && (s / w) * width < 36) {
      const b = el.getBoundingClientRect(),
        unit = w / b.width;
      const left = Math.max(0, -b.left * unit),
        right = Math.min(w, (innerWidth - b.left) * unit),
        top = Math.max(0, -b.top * unit),
        bottom = Math.min(w, (innerHeight - b.top) * unit);
      const r = Math.min(70 * unit, (right - left) * 0.176, (bottom - top) * 0.175);
      if (r < 8) return;
      const inset = r + 6 * unit,
        X = Math.min(right - inset, Math.max(left + inset, x)),
        lift = r + 46 * unit,
        Y = Math.min(bottom - inset, Math.max(top + inset, y - lift < top + inset ? y + lift : y - lift));
      c.save();
      c.beginPath();
      c.arc(X, Y, r, 0, 7);
      c.clip();
      c.fillStyle = materials[opt.theme][1];
      c.fillRect(X - r, Y - r, 2 * r, 2 * r);
      if (gl?.detail) {
        const size = gl.detail.width,
          half = (0.5 * size * r) / (70 * unit);
        c.drawImage(
          gl.detail,
          size / 2 - half,
          size / 2 - half,
          half * 2,
          half * 2,
          X - r,
          Y - r,
          2 * r,
          2 * r,
        );
      } else if (gl) {
        const b = el.getBoundingClientRect(),
          sx = gl.width / innerWidth,
          sy = gl.height / innerHeight;
        c.drawImage(
          gl,
          (b.left + ((x - r / 2.6) * width) / w) * sx,
          (b.top + ((y - r / 2.6) * width) / w) * sy,
          ((((2 * r) / 2.6) * width) / w) * sx,
          ((((2 * r) / 2.6) * width) / w) * sy,
          X - r,
          Y - r,
          2 * r,
          2 * r,
        );
      }
      c.drawImage(el, x - r / 2.6, y - r / 2.6, (2 * r) / 2.6, (2 * r) / 2.6, X - r, Y - r, 2 * r, 2 * r);
      c.fillStyle = '#1a1510e6';
      c.fillRect(X - r, Y + r * 0.52, r * 2, r * 0.49);
      c.font = 'bold ' + Math.round(0.285 * r) + 'px Georgia,serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = '#fff4d6';
      c.fillText(pointName(n, ghost.x, ghost.y), X, Y + r * 0.733);
      c.restore();
      c.save();
      c.strokeStyle = '#221b16';
      c.lineWidth = unit * 5;
      c.shadowColor = '#140e0a99';
      c.shadowOffsetY = 3 * unit;
      c.shadowBlur = unit * 6;
      c.stroke();
      c.shadowColor = 'transparent';
      const metal = c.createLinearGradient(X - r, Y - r, X + r, Y + r);
      metal.addColorStop(0, '#fff1c7');
      metal.addColorStop(0.47, '#94663c');
      metal.addColorStop(1, '#d5af7e');
      c.strokeStyle = metal;
      c.lineWidth = unit * 2.6;
      c.stroke();
      c.restore();
    }
  }
}

// Diffusion with stones held at opposite potentials. Unsettled space fades to neutral.
export function influence(board, n) {
  let field = Float32Array.from(board, (v) => (v === 1 ? 1 : v === 2 ? -1 : 0)),
    next = field.slice();
  for (let k = 0; k < 14; k++) {
    for (let i = 0; i < board.length; i++) {
      if (board[i]) continue;
      let sum = 0,
        degree = 0;
      if (i % n) {
        sum += field[i - 1];
        degree++;
      }
      if (i % n < n - 1) {
        sum += field[i + 1];
        degree++;
      }
      if (i >= n) {
        sum += field[i - n];
        degree++;
      }
      if (i + n < board.length) {
        sum += field[i + n];
        degree++;
      }
      next[i] = (0.89 * sum) / degree;
    }
    [field, next] = [next, field];
  }
  return field;
}
function overlay(c, cam, g, alpha) {
  const { point, s } = cam,
    n = g.size,
    values = influence(g.board, n);
  c.save();
  c.globalAlpha = alpha;
  c.beginPath();
  for (const [x, y] of [
    [-0.43, -0.43],
    [n - 0.57, -0.43],
    [n - 0.57, n - 0.57],
    [-0.43, n - 0.57],
  ]) {
    const p = point(x, y);
    c.lineTo(p.x, p.y);
  }
  c.clip();
  for (let i = 0; i < values.length; i++) {
    const v = values[i],
      a = Math.abs(v);
    if (a < 0.042) continue;
    const { x, y, scale } = point(i % n, Math.floor(i / n)),
      r = s * scale * 1.22;
    const grad = c.createRadialGradient(x, y, 0, x, y, r);
    const rgb = v > 0 ? '10,19,33' : '255,249,222';
    grad.addColorStop(0, 'rgba(' + rgb + ',' + Math.min(0.61, a * 0.86) + ')');
    grad.addColorStop(1, 'rgba(' + rgb + ',0)');
    c.fillStyle = grad;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (g.board[i] || Math.abs(v) < 0.13) continue;
    const d = 0.06 + 0.12 * Math.abs(v);
    c.beginPath();
    for (const [dx, dy] of [
      [0, -d],
      [d, 0],
      [0, d],
      [-d, 0],
    ]) {
      const p = point((i % n) + dx, Math.floor(i / n) + dy);
      c.lineTo(p.x, p.y);
    }
    c.closePath();
    c.fillStyle = v > 0 ? '#121922' : '#fff9e7';
    c.strokeStyle = v > 0 ? '#fdf6dcaa' : '#282421aa';
    c.lineWidth = Math.max(1, s * 0.016);
    c.stroke();
    c.fill();
  }
  c.restore();
}

// A tapered brush with separated bristles, shared by Canvas and WebGL.
const marks = new Map();
export function inkMark(theme) {
  const dark = [0, 4, 5, 7, 8].includes(theme);
  if (marks.has(dark)) return marks.get(dark);
  const el = document.createElement('canvas');
  el.width = el.height = 192;
  const c = el.getContext('2d');
  c.translate(96, 96);
  c.strokeStyle = dark ? 'rgba(255,230,185,.32)' : 'rgba(57,23,8,.32)';
  for (let i = 0; i < 94; i++) {
    const r = 46 + 30 * (0.5 + 0.5 * Math.sin(i * 45.81));
    c.lineWidth = 1.1 + 1.5 * (0.5 + 0.5 * Math.cos(i * 8.76));
    c.beginPath();
    for (let t = 0; t < 5.56 + 0.27 * Math.sin(i * 2.85); t += 0.055) {
      const d = r + Math.sin(t * 3) * 1.55 - (r - 53) * t * 0.165;
      c.lineTo(d * Math.cos(t - 0.83), d * Math.sin(t - 0.83));
    }
    c.stroke();
  }
  marks.set(dark, el);
  return el;
}
export function inkPose(group, p) {
  const phase = group.phase || 0;
  return {
    size: 0.65 * group.depth * (1 + 0.062 * Math.sin(phase)),
    angle: 0.31 * Math.sin(p.x * 8 + p.y) + 0.75 * phase,
  };
}

// Side by side in the same light, independent of the game camera.
let specimenKey;
const samples = [];
export function specimens(sheet, opt) {
  const id = [opt.theme, opt.sun].join('/');
  if (id !== specimenKey) samples.length = 0;
  specimenKey = id;
  sheet.querySelectorAll('[data-field="pieces"] button').forEach((key, pieces) => {
    if (samples[pieces]) {
      key.prepend(samples[pieces]);
      return;
    }
    const tile = (samples[pieces] = document.createElement('canvas'));
    tile.width = 176;
    tile.height = 96;
    tile.setAttribute('aria-hidden', 'true');
    const draw = painter(tile.getContext('2d'), { ...opt, pitch: 27, yaw: 0, towerHeight: 1, pieces }, 74);
    draw(51, 53, 74, 1);
    draw(125, 53, 74, 2);
    key.prepend(tile);
  });
}

// After-minus-before ownership, normalized from [-100,100] to signed change.
// Keep both intersections and the recommended piece uncovered.
function territory(c, { point, s }, g, review, opacity, time) {
  c.save();
  const origin = review.preview ? review.best : review.actual;
  const captured = (review.preview ? g.moves.at(-1) : review.actual)?.captured || [];
  if (time < 1)
    for (const p of captured) {
      const at = point(p.x, p.y);
      c.strokeStyle = review.actual.color === 2 ? '#221c17' : '#fff2d0';
      c.globalAlpha = opacity * (1 - time) ** 2;
      c.lineWidth = s * 0.045;
      c.beginPath();
      c.arc(at.x, at.y, s * at.scale * (0.46 - 0.36 * time), 0, Math.PI * 2);
      c.stroke();
    }
  for (const [i, v] of review.delta.entries()) {
    const x = i % g.size,
      y = Math.floor(i / g.size),
      q = Math.abs(v);
    if (q < 0.075 || g.board[i] || [review.actual, review.best].some((p) => p?.x === x && p?.y === y))
      continue;
    const delay = origin?.pass ? 0 : Math.min(0.54, (Math.hypot(origin.x - x, origin.y - y) / g.size) * 0.68);
    if (time <= delay) continue;
    const amount = 1 - ((1 - time) / (1 - delay)) ** 3;
    const at = point(x, y),
      r = s * at.scale * (0.083 + 0.195 * Math.sqrt(q)) * amount;
    c.globalAlpha = opacity * Math.min(0.98, 0.56 + q) * amount;
    c.beginPath();
    c.ellipse(at.x, at.y, r, r * 0.9, 0, 0, 2 * Math.PI);
    const light = c.createRadialGradient(at.x - r * 0.38, at.y - r * 0.4, 0, at.x, at.y, r);
    light.addColorStop(0, v > 0 ? '#5a5850' : '#fffef6');
    light.addColorStop(1, v > 0 ? '#0c0c10' : '#dfcfad');
    c.fillStyle = light;
    c.fill();
    c.lineWidth = Math.max(1, s * 0.021);
    c.strokeStyle = v > 0 ? '#ead2a8' : '#594025';
    c.stroke();
  }
  c.restore();
}
