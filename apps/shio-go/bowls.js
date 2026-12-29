import { pieces } from './sculpt.js';

// Projection in units of the radius of a bowl. Z is measured from its floor.
const TAU = 2 * Math.PI,
  r = 0.221,
  height = 0.109,
  limit = 28,
  inset = 0.89;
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
const noise = (i) => {
  const t = Math.sin(i * 132.7 + 2.32) * 43758.5453;
  return t - Math.floor(t);
};
const surface = (w) => {
  const el = document.createElement('canvas');
  el.width = el.height = w;
  return el;
};
function frame(opt) {
  const a = (opt.sun * Math.PI) / 180,
    t = ((17 + opt.pitch * 0.54) * Math.PI) / 180;
  return {
    lx: Math.cos(a),
    ly: Math.sin(a),
    c: Math.cos(t),
    s: Math.sin(t),
    origin: 0.5 + 0.12 * Math.sin(t),
  };
}
function ellipse(c, x, y, w, h, style) {
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, TAU);
  c.fillStyle = style;
  c.fill();
}
let skin, skinKey;
function vessel(opt) {
  const key = [opt.theme, opt.sun, opt.pitch, opt.dark].join('/');
  if (key === skinKey) return skin;
  skinKey = key;
  const N = 768,
    scale = N * 0.463,
    el = surface(N),
    ctx = el.getContext('2d'),
    buf = ctx.createImageData(N, N);
  const { lx, ly, c, s, origin } = frame(opt),
    color = palette[opt.theme],
    wood = [1, 2, 4, 5, 6].includes(opt.theme);
  // Intersect each orthographic ray with the inner paraboloid or outer ellipsoid.
  const k = 0.5 / (inset * inset),
    a = (k * s * s) / (c * c),
    A = 1 / 0.94 ** 2 + (s * s) / (c * c);
  for (let j = 0; j < N; j++) {
    const v = (j - N * origin) / scale,
      b = 1 - (2 * k * v * s) / (c * c),
      B = 1 / 0.94 ** 2 - (2 * v * s) / (c * c),
      rimY = (v + s * 0.5) / c;
    for (let i = 0; i < N; i++) {
      const x = (i - N * 0.5) / scale,
        d = x * x + rimY * rimY;
      if (d > inset * inset && d <= 1) {
        const slope = ((Math.sqrt(d) - inset) / (1 - inset) - 0.5) * Math.PI;
        const lit = Math.max(0, 0.8 * Math.cos(slope) + 0.56 * Math.sin(slope) * (lx * x + ly * rimY));
        const idx = (j * N + i) * 4;
        for (let q = 0; q < 3; q++) buf.data[idx + q] = color[q] * (0.59 + 0.77 * lit) + lit ** 10 * 46;
        buf.data[idx + 3] = 255;
        continue;
      }
      const inside = d <= inset * inset,
        base = x * x + (v * v) / (c * c);
      const D = inside ? b * b - 4 * a * k * base : B * B - 4 * A * (base - 1 + 0.25 / 0.94 ** 2);
      if (D < 0) continue;
      const z = inside ? (b - Math.sqrt(D)) / (2 * a) : (B + Math.sqrt(D)) / (2 * A);
      if (!inside && z > 0.5) continue;
      const y = (v + s * z) / c;
      let nx = inside ? -2 * k * x : x,
        ny = inside ? -2 * k * y : y,
        nz = inside ? 1 : (z - 0.5) / 0.94 ** 2;
      const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx /= len;
      ny /= len;
      nz /= len;
      const light = Math.max(0, (nx * lx + ny * ly + 1.4 * nz) / 1.72);
      const spec = Math.pow(
        Math.max(
          0,
          (nx * lx + ny * (ly + s * 1.72) + nz * (1.4 + c * 1.72)) /
            Math.sqrt(lx * lx + (ly + s * 1.72) ** 2 + (1.4 + c * 1.72) ** 2),
        ),
        27,
      );
      const grain = wood
        ? Math.sin(z * 177 + 2 * Math.sin(x * 5 + y * 4) + 0.85 * Math.sin(z * 37 + x * 13)) * 0.039 +
          Math.sin(z * 379 + 3 * y) * 0.016
        : 0.014 * Math.cos(68 * x + 45 * y + Math.sin(31 * y) * 2);
      const ao = inside ? 0.49 + 0.46 * z : 0.95;
      const reflected = inside ? 0 : Math.pow(1 - clamp(ny * s + nz * c, 0, 1), 3) * 30;
      const strength = (0.52 + 0.71 * light + 0.19 * nz + grain) * ao * (opt.dark ? 0.9 : 1);
      const sparkle =
        spec * 43 * ao +
        reflected +
        ((Math.imul(i + N * j, 1597334677) >>> 24) / 255 - 0.5) * (wood ? 4 : 11);
      const idx = (j * N + i) * 4;
      for (let q = 0; q < 3; q++) buf.data[idx + q] = color[q] * strength + sparkle;
      buf.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(buf, 0, 0);
  skin = el;
  return skin;
}

// Fixed steps, gravity, damped wall contacts and pairwise impulses. Use an
// oblate collision volume to keep the stones low and let them settle in layers.
function stone(i, z = 1) {
  const phi = i * 2.39996 + 0.8 + noise(i) * 0.64,
    d = 0.25 + 0.29 * noise(i + 12);
  return {
    i,
    x: d * Math.cos(phi),
    y: d * Math.sin(phi),
    z,
    vx: 0.66 * Math.sin(phi),
    vy: -0.83 * Math.cos(phi),
    vz: -2.7,
    angle: noise(i + 1) * 0.65 - 0.32,
    spin: (noise(i + 4) - 0.5) * 9,
  };
}
const dt = 1 / 120;
function step(pile) {
  for (const p of pile) {
    p.vz -= 14 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    p.angle += p.spin * dt;
  }
  let impulse = 0;
  for (let iter = 0; iter < 3; iter++) {
    for (let j = 0; j < pile.length; j++) {
      const p = pile[j];
      for (let h = 0; h < j; h++) {
        const q = pile[h],
          dx = p.x - q.x,
          dy = p.y - q.y,
          dz = ((p.z - q.z) * r) / height;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= 4 * r * r || d2 < 1e-12) continue;
        const d = Math.sqrt(d2),
          nx = dx / d,
          ny = dy / d,
          nz = dz / d,
          push = (2 * r - d) * 0.501;
        p.x += nx * push;
        p.y += ny * push;
        p.z += (nz * push * height) / r;
        q.x -= nx * push;
        q.y -= ny * push;
        q.z -= (nz * push * height) / r;
        const hit =
          Math.max(0, -(nx * (p.vx - q.vx) + ny * (p.vy - q.vy) + (nz * (p.vz - q.vz) * r) / height)) * 0.655;
        p.vx += nx * hit;
        p.vy += ny * hit;
        p.vz += (nz * hit * height) / r;
        q.vx -= nx * hit;
        q.vy -= ny * hit;
        q.vz -= (nz * hit * height) / r;
        p.spin *= 0.9;
        q.spin *= 0.9;
        impulse = Math.max(hit, impulse);
      }
      const radius = Math.hypot(p.x, p.y);
      if (radius > inset - r) {
        const nx = p.x / radius,
          ny = p.y / radius,
          v = 1.32 * Math.max(0, p.vx * nx + p.vy * ny);
        p.x = nx * (inset - r);
        p.y = ny * (inset - r);
        p.vx -= v * nx;
        p.vy -= v * ny;
      }
      const rho = radius * radius,
        floor = height + 0.14 * rho + 0.91 * rho * rho;
      if (p.z < floor) {
        p.z = floor;
        const nx = -(0.28 + 3.64 * rho) * p.x,
          ny = -(0.28 + 3.64 * rho) * p.y;
        const v = Math.max(0, -(p.vx * nx + p.vy * ny + p.vz)) / (1 + nx * nx + ny * ny);
        impulse = Math.max(impulse, v);
        p.vx = (p.vx + 1.31 * v * nx) * 0.925;
        p.vy = (p.vy + 1.31 * v * ny) * 0.925;
        p.vz += 1.31 * v;
        p.spin *= 0.84;
        if (Math.hypot(p.vx, p.vy) < 0.084 && Math.abs(p.vz) < 0.09 && radius < 0.55)
          p.vx = p.vy = p.vz = p.spin = 0;
      }
      p.vx *= 0.992;
      p.vy *= 0.992;
    }
  }
  return impulse;
}
function restore(n) {
  const pile = [];
  for (let i = Math.max(0, n - limit); i < n; i++) {
    const p = stone(i, 0.63 + pile.length * 0.024);
    pile.push(p);
    for (let j = 0; j < 10; j++) step(pile);
  }
  if (n) for (let i = 0; i < 85; i++) step(pile);
  return pile;
}

let pair, pairKey;
function sprites(opt) {
  const key = [opt.pieces, opt.pitch, opt.sun, opt.yaw].join('/');
  if (key !== pairKey) {
    pair = pieces({ ...opt, pitch: 17 + opt.pitch * 0.54, moving: false }, 112);
    pairKey = key;
  }
  return pair;
}
function project(p, f) {
  return { x: 0.5 + 0.463 * p.x, y: f.origin + 0.463 * (p.y * f.c - (p.z - 0.09) * f.s) };
}
const scale = (0.463 * r) / 0.434;
function paintCup(cup, opt) {
  const { el, pile, side } = cup;
  const n = el.width,
    ctx = el.getContext('2d'),
    f = frame(opt);
  ctx.setTransform(n, 0, 0, n, 0, 0);
  ctx.clearRect(0, 0, 1, 1);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(vessel(opt), 0, 0, 1, 1);
  if (!pile.length) return;
  const sprite = sprites(opt)[2 - side];
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0.5, f.origin - 0.5 * f.s * 0.463, 0.463 * inset, 0.463 * inset * f.c, 0, 0, Math.PI);
  ctx.lineTo(1, -1);
  ctx.lineTo(0, -1);
  ctx.clip();
  const sorted = pile.slice().sort((a, b) => (a.y - b.y) * f.s + (a.z - b.z) * f.c);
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
    ctx.rotate(p.angle * 0.35);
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
  const bar = player.parentNode.getBoundingClientRect();
  const head = document.querySelector('.play header').getBoundingClientRect(),
    board = document.getElementById('goban').getBoundingClientRect();
  const vertical = board.top >= bar.bottom - 2;
  const free = vertical ? board.top - bar.bottom : bar.top - head.bottom;
  const d = Math.floor(Math.min(192, bar.width * 0.511, free - 5));
  const compact = d < 58;
  cup.el.className = 'captureBowl ' + (compact ? 'smallCup' : vertical ? 'below' : 'above');
  const size = compact ? Math.min(43, Math.max(26, bar.width * 0.093)) : d;
  cup.el.style.width = size + 'px';
  const res = Math.min(768, Math.round(size * Math.min(5, 2 * devicePixelRatio)));
  if (cup.el.width !== res) cup.el.width = cup.el.height = res;
}
export function fitBowls(opt) {
  options = { ...opt };
  if (!cups[0]?.el.isConnected) return;
  for (const cup of cups) {
    layout(cup);
    paintCup(cup, options);
  }
}
function moveToken(f, cup, now) {
  const el = document.getElementById('goban'),
    board = el.getBoundingClientRect(),
    bowl = cup.el.getBoundingClientRect();
  const o = el.view.point(f.pos.x, f.pos.y),
    p = project(f.body, frame(options));
  const x = board.x + o.x,
    y = board.y + o.y,
    d = o.scale * el.view.s;
  const tx = bowl.x + bowl.width * p.x,
    ty = bowl.y + bowl.width * p.y;
  const t = clamp((now - f.start) / f.duration, 0, 1),
    u = f.back ? 1 - t : t;
  const eased = u * u * (3 - 2 * u);
  const high = Math.min(
    110,
    Math.hypot(x - tx, y - ty) * 0.26,
    Math.max(0, Math.min(y, ty) - Math.max(d, scale * bowl.width) * 0.6 - 6),
  );
  const arc = 4 * u * (1 - u) * high;
  const size = d + (scale * bowl.width - d) * eased + Math.sin(Math.PI * u) * 0.1 * d;
  const xx = x + (tx - x) * eased + arc * (noise(f.body.i) - 0.5) * 0.46;
  const yy = y + (ty - y) * eased - arc;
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
  const steps = Math.min(9, Math.max(0, Math.floor((now - tick) / (dt * 1000))));
  tick = now - tick > 100 ? now : tick + steps * dt * 1000;
  let work = false,
    changed = false;
  for (const cup of cups) {
    let dirty = false;
    if (cup.until > now && steps) {
      for (let j = 0; j < steps; j++) {
        const impact = step(cup.pile);
        if (impact > 1.35 && now - lastHit > 66) {
          play('clink');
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
          play('land');
          lastHit = now;
        }
      } else {
        if (cup.pile.length >= limit) cup.pile.shift();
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
  if (work) raf = requestAnimationFrame(advance);
}
function launch(cup, pos, body, back, start, n, sprite) {
  const token = surface(256);
  token.className = 'flight';
  token.setAttribute('aria-hidden', 'true');
  token.getContext('2d').drawImage(sprite, 0, 0, 256, 256);
  document.body.append(token);
  const index = pos.y * n + pos.x;
  if (back) hidden.add(index);
  const f = { el: token, body, pos, start, duration: back ? 490 : 498, index, back };
  cup.flights.push(f);
  moveToken(f, cup, performance.now());
}
export function syncBowls(id, game, opt, animate, fx, draw) {
  if (id !== match) {
    resetBowls();
    match = id;
  }
  const now = performance.now(),
    moves = game.moves;
  play = fx;
  refresh = draw;
  options = { ...opt };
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
        const sprite = sprites(options)[2 - side];
        if (back && cup.pile.length < pts.length) cup.pile = restore(cup.count);
        const dest = back ? pts.slice(-limit).reverse() : pts.slice(0, limit);
        dest.forEach((pos, j) => {
          const body = back ? cup.pile.pop() || stone(cup.count - j - 1, 0.24) : stone(n - dest.length + j);
          launch(
            cup,
            pos,
            body,
            back,
            now + (back ? 0 : 115) + j * Math.min(108, 415 / dest.length),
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
