import { r, height, inset, limit, dt, noise, stone, step, restore } from './pile.js';
import { boardTexture } from './board.js';
import { pieces } from './sculpt.js';

// Projection in units of the radius of a bowl. Z is measured from its floor.
const TAU = 2 * Math.PI;
const palette = [
  [63, 91, 93],
  [187, 133, 77],
  [137, 72, 38],
  [205, 193, 167],
  [70, 48, 36],
  [136, 58, 37],
  [212, 168, 110],
  [42, 105, 90],
  [80, 83, 91],
];
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const surface = (w) => {
  const el = document.createElement('canvas');
  el.width = el.height = w;
  return el;
};
function ellipse(c, x, y, w, h, style) {
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, TAU);
  c.fillStyle = style;
  c.fill();
}
const unit = 0.443;
function frame(cup, opt) {
  const board = document.getElementById('goban'),
    rect = board.getBoundingClientRect(),
    box = cup.el.getBoundingClientRect();
  const lens = board.view;
  const a = (opt.sun * Math.PI) / 180;
  // Express the camera relative to the rim. The bottom is 0.94 radii below it,
  // on the same plane as the felt. The rim centers are projected in table.js.
  const s = lens.sinPitch,
    c = lens.tilt,
    radius = box.width * unit;
  const ax = (box.left + box.width / 2 - rect.left - rect.width / 2) / lens.focal;
  const origin = 0.5 - 0.12 * s;
  const ay = (box.top + box.height * origin - rect.top - lens.cy - lens.thick) / lens.focal;
  const turn = (opt.yaw * Math.PI) / 180;
  return {
    cs: Math.cos(turn),
    sn: Math.sin(turn),
    lx: Math.cos(a),
    ly: Math.sin(a),
    s,
    c,
    origin,
    ax,
    ay,
    zoom: radius / lens.focal,
  };
}
function stoneInView(p, f) {
  return { ...p, x: p.x * f.cs - p.y * f.sn, y: p.x * f.sn + p.y * f.cs };
}
function project(p, f) {
  const z = p.z - 0.5,
    depth = p.y * f.s + z * f.c,
    scale = 1 / (1 - depth * f.zoom);
  return {
    x: 0.5 + unit * (p.x + depth * f.ax) * scale,
    y: f.origin + unit * (p.y * f.c - z * f.s + depth * f.ay) * scale,
    scale,
  };
}
let sample, sampled;
function pattern(theme) {
  const image = boardTexture(theme);
  if (!image.naturalWidth) return null;
  if (image !== sampled) {
    const ctx = surface(384).getContext('2d', { willReadFrequently: true });
    ctx.drawImage(image, 0, 0, 384, 384);
    sample = ctx.getImageData(0, 0, 384, 384).data;
    sampled = image;
  }
  return sample;
}
// Specular exponent, highlight strength, texture mix and grain of each finish.
const finishes = [
  [16, 20, 0.7, 0.025],
  [29, 29, 0.78, 0.026],
  [38, 43, 0.72, 0.036],
  [48, 66, 0.93, 0],
  [54, 52, 0.64, 0.021],
  [42, 54, 0.71, 0.026],
  [26, 31, 0.76, 0.018],
  [64, 86, 0.85, 0],
  [12, 15, 0.82, 0],
];
function vessel(cup, opt, f) {
  const N = opt.moving ? 136 : Math.min(640, Math.max(192, cup.el.width)),
    texture = pattern(opt.theme);
  const key = [opt.theme, opt.sun, opt.yaw, opt.pitch, opt.dark, N, f.ax, f.ay, f.zoom, !!texture].join('/');
  if (key === cup.skinKey) return cup.skin;
  const el = surface(N),
    ctx = el.getContext('2d'),
    buf = ctx.createImageData(N, N);
  const { lx, ly, c, s, origin, ax, ay, zoom } = f,
    color = palette[opt.theme];
  const [gloss, shine, mix, grain] = finishes[opt.theme];
  const k = 0.5 / (inset * inset),
    outer = 1 / 0.94 ** 2;
  const rotation = (opt.yaw * Math.PI) / 180 + (cup.side === 1 ? 0 : grain ? 0.19 : 1.82),
    cs = Math.cos(rotation),
    sn = Math.sin(rotation);
  // Intersect the perspective ray through each pixel with the turned surfaces.
  // h measures distance below the rim, in bowl radii.
  for (let j = 0; j < N; j++) {
    const v = ((j + 0.5) / N - origin) / unit,
      by = ay + v * zoom,
      den = c + s * by;
    const ry = v / den,
      dy = (s - c * by) / den;
    for (let i = 0; i < N; i++) {
      const u = ((i + 0.5) / N - 0.5) / unit,
        bx = ax + u * zoom;
      const rx = u - bx * s * ry,
        dx = -bx / den;
      const d = rx * rx + ry * ry,
        inside = d <= inset * inset,
        rim = !inside && d <= 1;
      let h = 0;
      if (!rim) {
        const dot = rx * dx + ry * dy,
          q = dx * dx + dy * dy;
        const A = inside ? k * q : q + outer,
          B = inside ? 1 - 2 * k * dot : -2 * dot,
          C = inside ? k * d - 0.5 : d - 1;
        const D = B * B - 4 * A * C;
        if (D < 0 || (!inside && B >= 0)) continue;
        h = inside ? (-2 * C) / (B + Math.sqrt(D)) : (2 * C) / (-B + Math.sqrt(D));
      }
      const x = rx - dx * h,
        y = ry - dy * h;
      let nx = inside ? -2 * k * x : x,
        ny = inside ? -2 * k * y : y,
        nz = inside ? 1 : -h * outer;
      if (rim) {
        const slope = ((Math.sqrt(d) - inset) / (1 - inset) - 0.5) * Math.PI;
        nx *= Math.sin(slope);
        ny *= Math.sin(slope);
        nz = Math.cos(slope);
      }
      const length = Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx /= length;
      ny /= length;
      nz /= length;
      const light = Math.max(0, (nx * lx + ny * ly + 1.4 * nz) / 1.72);
      const hx = lx - bx * 1.72,
        hy = ly + (s - c * by) * 1.72,
        hz = 1.4 + den * 1.72;
      const spec = Math.pow(
        clamp((nx * hx + ny * hy + nz * hz) / Math.sqrt(hx * hx + hy * hy + hz * hz), 0, 1),
        gloss,
      );
      const ao = inside ? 0.8 - 0.61 * h : 1;
      const X = x * cs + y * sn,
        Y = y * cs - x * sn;
      const rings = grain * Math.sin(h * 146 + 2 * Math.sin(X * 6 + Y * 3) + Math.sin(h * 32 + X * 11));
      const strength = (0.54 + 0.67 * light + 0.14 * nz + rings) * ao * (opt.dark ? 0.91 : 1);
      const reflected = inside
        ? 0
        : Math.pow(1 - clamp(nx * -bx + ny * (s - c * by) + nz * den, 0, 1), 3) * 18;
      const bounce = inside && color[0] < 84 ? (13 * h) / 0.5 : 0;
      const sparkle = spec * shine * ao * 0.24 + reflected * 0.45 + bounce;
      const idx = (j * N + i) * 4;
      const tx = Math.floor(192 + X * 174),
        ty = Math.floor(192 + (grain ? Y * 0.55 + h * 0.46 : Y) * 174);
      const offset = (ty * 384 + tx) * 4;
      for (let q = 0; q < 3; q++)
        buf.data[idx + q] =
          (texture ? color[q] * (1 - mix) + texture[offset + q] * mix : color[q]) * strength + sparkle;
      buf.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(buf, 0, 0);
  cup.skin = el;
  cup.skinKey = key;
  return el;
}
// Fixed steps, gravity, damped wall contacts and pairwise impulses. Use an
// oblate collision volume to keep the stones low and let them settle in layers.
let pair, pairKey;
function sprites(opt) {
  const shared = document.getElementById('goban')?.view?.sprites;
  if (shared && (opt.moving || shared[0].width >= 192)) return shared;
  const key = [opt.theme, opt.pieces, opt.pitch, opt.sun, opt.yaw].join('/');
  if (key !== pairKey) {
    pair = pieces({ ...opt, moving: false }, 112);
    pairKey = key;
  }
  return pair;
}
const scale = (unit * r) / 0.434;
export function liveCups() {
  return cups;
}
function paintCup(cup, opt) {
  if (document.documentElement.classList.contains('glTable')) return;
  const { el, pile, side } = cup;
  const n = el.width,
    ctx = el.getContext('2d'),
    f = frame(cup, opt);
  const radius = el.getBoundingClientRect().width * unit,
    reach = radius * 0.17;
  el.style.filter =
    'drop-shadow(0 ' +
    radius * 0.025 +
    'px ' +
    radius * 0.024 +
    'px #08060275) drop-shadow(' +
    -reach * f.lx +
    'px ' +
    -reach * f.ly * f.c +
    'px ' +
    radius * 0.089 +
    'px #08050378)';
  ctx.setTransform(n, 0, 0, n, 0, 0);
  ctx.clearRect(0, 0, 1, 1);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(vessel(cup, opt, f), 0, 0, 1, 1);
  if (!pile.length) return;
  const sprite = sprites(opt)[2 - side];
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i <= 64; i++) {
    const theta = (i * Math.PI) / 64;
    const v = project({ x: inset * Math.cos(theta), y: inset * Math.sin(theta), z: 0.5 }, f);
    ctx.lineTo(v.x, v.y);
  }
  ctx.lineTo(-1, -1);
  ctx.lineTo(2, -1);
  ctx.clip();
  const sorted = pile.map((p) => stoneInView(p, f)).sort((a, b) => (a.y - b.y) * f.s + (a.z - b.z) * f.c);
  for (const p of sorted) {
    const q = project(p, f),
      rho = p.x * p.x + p.y * p.y,
      alt = Math.max(0, p.z - height - 0.14 * rho - 0.91 * rho * rho);
    const spread = 0.137 + alt * 0.025;
    ctx.save();
    ctx.translate(q.x - f.lx * (0.014 + 0.09 * alt), q.y + 0.017 - f.ly * 0.015 + f.s * alt * 0.29);
    ctx.scale(1, f.c);
    const g = ctx.createRadialGradient(0, 0, 0.05, 0, 0, spread);
    g.addColorStop(0, '#090508b0');
    g.addColorStop(1, '#0a040100');
    ctx.globalAlpha = 1 / (1 + alt);
    ellipse(ctx, 0, 0, spread, spread, g);
    ctx.restore();
    ctx.save();
    ctx.translate(q.x, q.y);
    ctx.scale(q.scale, q.scale);
    ctx.rotate(p.angle * 0.35);
    ctx.scale(1, Math.cos(p.tiltX || 0));
    ctx.drawImage(sprite, -scale, -scale, scale * 2, scale * 2);
    ctx.restore();
  }
  ctx.restore();
}
let cups = [],
  previous = [],
  raf = 0,
  tick = 0,
  lastHit = 0,
  options,
  play,
  refresh,
  match;
const hidden = new Set();
export function resetBowls() {
  cancelAnimationFrame(raf);
  raf = 0;
  tick = 0;
  hidden.clear();
  for (const cup of cups) for (const f of cup.flights) f.el.remove();
  cups = [];
  previous = [];
  match = null;
}
export function returning() {
  return hidden;
}
function layout(cup) {
  const player = cup.el.parentNode;
  const size = player.closest('.noCups') ? 22 : player.getBoundingClientRect().width;
  cup.el.className = 'captureBowl';
  cup.el.style.width = size + 'px';
  if (document.documentElement.classList.contains('glTable')) return;
  const res = Math.max(48, Math.min(768, Math.round(size * Math.min(5, 2 * devicePixelRatio))));
  if (cup.el.width !== res) cup.el.width = cup.el.height = res;
}
function lighting(opt) {
  return { ...opt, sun: (opt.sun + opt.yaw) % 360 };
}
export function fitBowls(opt) {
  options = lighting(opt);
  if (!cups[0]?.el.isConnected) return;
  for (const cup of cups) {
    layout(cup);
    paintCup(cup, options);
  }
}
function moveToken(f, cup, now) {
  const t = clamp((now - f.start) / f.duration, 0, 1),
    u = f.back ? 1 - t : t;
  f.phase = u;
  if (document.documentElement.classList.contains('glTable')) return t === 1;
  const el = document.getElementById('goban'),
    board = el.getBoundingClientRect(),
    bowl = cup.el.getBoundingClientRect();
  const o = el.view.point(f.pos.x, f.pos.y),
    camera = frame(cup, options),
    p = project(stoneInView(f.body, camera), camera);
  const x = board.x + o.x,
    y = board.y + o.y,
    d = o.scale * el.view.s;
  const tx = bowl.x + bowl.width * p.x,
    ty = bowl.y + bowl.width * p.y;

  const eased = u * u * (3 - 2 * u);
  const high = Math.min(
    110,
    Math.hypot(x - tx, y - ty) * 0.26,
    Math.max(0, Math.min(y, ty) - Math.max(d, scale * p.scale * bowl.width) * 0.6 - 6),
  );
  const arc = 4 * u * (1 - u) * high * (0.76 + 0.2 * f.variation) * (0.84 + 0.32 * u);
  const size = d + (scale * p.scale * bowl.width - d) * eased + Math.sin(Math.PI * u) * 0.1 * d;
  const xx = clamp(
    x + (tx - x) * eased + arc * (f.variation - 0.5) * 0.68,
    size * 0.46,
    innerWidth - size * 0.46,
  );
  const yy = y + (ty - y) * eased - arc;
  const light = (options.sun * Math.PI) / 180,
    reach = 3 + arc * 0.32;
  f.el.style.filter =
    'drop-shadow(' +
    -Math.cos(light) * reach +
    'px ' +
    -Math.sin(light) * reach * Math.cos((options.pitch * Math.PI) / 180) +
    'px ' +
    (4 + arc * 0.17) +
    'px rgba(10,6,4,' +
    0.44 / (1 + arc * 0.035) +
    '))';
  f.el.style.transform =
    'translate3d(' +
    (xx - 128) +
    'px,' +
    (yy - 128) +
    'px,0) rotate(' +
    (u * f.body.angle * 0.35 + Math.sin(Math.PI * u) * f.body.spin * 0.082) +
    'rad) scale(' +
    size / 128 +
    ')';
  return t === 1;
}
function advance(now) {
  raf = 0;
  if (!cups[0]?.el.isConnected || !document.getElementById('goban')) return;
  // Catch up after slow frames, bounded by the duration of one settling animation.
  const steps = Math.min(138, Math.max(0, Math.floor((now - tick) / (dt * 1000))));
  const start = tick;
  tick = now - tick > 1150 ? now : tick + steps * dt * 1000;
  let work = false,
    changed = false;
  for (const cup of cups) {
    let dirty = false;
    if (cup.until > start && steps) {
      const count = Math.min(steps, Math.ceil((cup.until - start) / (dt * 1000)));
      for (let j = 0; j < count; j++) {
        const impact = step(cup.pile, cup);
        if (impact > 1.15 && now - lastHit > 54) {
          play(
            cup.paired ? 'rattle' : cup.wall ? 'rim' : 'clink',
            cup.el,
            0,
            Math.min(1, Math.sqrt(impact / 5) * 0.94),
            Math.min(1, Math.log2(cup.pile.length) / 4.5),
          );
          lastHit = now;
        }
      }
      dirty = true;
    }
    cup.flights = cup.flights.filter((f) => {
      if (!moveToken(f, cup, now)) return true;
      f.el.remove();
      if (f.back) {
        hidden.delete(f.index);
        changed = true;
        if (now - lastHit > 52) {
          play('land', f.pos);
          lastHit = now;
        }
      } else {
        if (cup.pile.length >= limit) cup.pile.shift();
        // Carry the tangential velocity of the descending stone into the solver.
        const sideDir = cup.side === 1 ? 1 : -1;
        f.body.vx += sideDir * (0.28 + 0.24 * f.variation);
        f.body.vy += (f.variation - 0.5) * 0.54;
        f.body.vz = -2.15 - f.variation * 1.36;
        cup.pile.push(f.body);
        cup.until = now + 1150;
      }
      dirty = true;
      return false;
    });
    if (dirty) paintCup(cup, options);
    if (cup.flights.length || cup.until > now) work = true;
  }
  if (changed) refresh();
  else if (document.documentElement.classList.contains('glTable'))
    document.getElementById('goban')?.updatePile?.();
  if (work) raf = requestAnimationFrame(advance);
}
function launch(cup, pos, body, back, start, n, sprite) {
  const token = surface(sprite ? 256 : 1);
  token.className = 'flight';
  token.setAttribute('aria-hidden', 'true');
  if (sprite) token.getContext('2d').drawImage(sprite, 0, 0, 256, 256);
  document.body.append(token);
  const index = pos.y * n + pos.x;
  if (back) hidden.add(index);
  const variation = noise(index + body.i * 31);
  body.grain = index;
  const f = {
    el: token,
    body,
    pos,
    start,
    duration: (back ? 445 : 505) + variation * 34,
    variation,
    index,
    back,
  };
  cup.flights.push(f);
  moveToken(f, cup, performance.now());
}
export function syncBowls(id, game, opt, animate, fx, draw, landingMs = 120) {
  if (id !== match) {
    resetBowls();
    match = id;
  }
  const now = performance.now(),
    moves = game.moves;
  play = fx;
  refresh = draw;
  options = lighting(opt);
  const back = moves.length < previous.length;
  const diff = back ? previous.slice(moves.length).reverse() : moves.slice(previous.length);
  const parents = document.querySelectorAll('.player');
  if (!parents.length) return;
  for (const [idx, parent] of parents.entries()) {
    const side = idx + 1,
      n = game.captures[side];
    let cup = cups[idx];
    const pts = diff.filter((m) => m.color === side).flatMap((m) => m.captured || []);
    if (!cup) {
      const el = surface(1);
      el.setAttribute('aria-hidden', 'true');
      cup = cups[idx] = { el, side, count: n, pile: restore(n), until: 0, flights: [] };
    }
    parent.insertBefore(cup.el, parent.querySelector('small'));
    layout(cup);
    if (n !== cup.count) {
      if (cup.flights.length) {
        for (const f of cup.flights) {
          f.el.remove();
          if (f.back) hidden.delete(f.index);
        }
        cup.flights = [];
        cup.pile = restore(cup.count);
      }
      if (animate && pts.length === Math.abs(n - cup.count)) {
        const sprite = document.documentElement.classList.contains('glTable')
          ? null
          : sprites(options)[2 - side];
        if (back && cup.pile.length < pts.length) cup.pile = restore(cup.count);
        const hit = moves.at(-1);
        const distance = (p) => Math.hypot(p.x - hit.x, p.y - hit.y);
        const dest = back
          ? pts.slice(-limit).reverse()
          : pts
              .slice()
              .sort((a, b) => distance(a) - distance(b))
              .slice(0, limit);
        dest.forEach((pos, j) => {
          const body = back ? cup.pile.pop() || stone(cup.count - j - 1, 0.24) : stone(n - dest.length + j);
          launch(
            cup,
            pos,
            body,
            back,
            now +
              (back ? 0 : landingMs + 28) +
              (j + Math.floor(j / 4) * 0.48) * Math.min(back ? 92 : 143, (back ? 600 : 1250) / dest.length),
            game.size,
            sprite,
          );
        });
        if (back) {
          if (n && cup.pile.length < Math.min(n, limit)) cup.pile = restore(n);
          cup.until = now + 640;
        }
        if (!raf) {
          tick = now;
          raf = requestAnimationFrame(advance);
        }
      } else cup.pile = restore(n);
      cup.count = n;
    }
    paintCup(cup, options);
  }
  previous = moves.slice();
}
