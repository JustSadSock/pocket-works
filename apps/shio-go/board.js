import { scoreGame } from './go-engine.js';
export const pointName = (n, x, y) => 'ABCDEFGHJKLMNOPQRST'[x] + (n - y);
let surface, key;
const chart = new Image();
export function onChartReady(draw) {
  chart.addEventListener('load', draw, { once: true });
}
chart.src = new URL('./assets/map.webp', import.meta.url).href;
const themes = [
  ['#d2ac74', '#f3deb3', '#382718'],
  ['#d2b999', '#f2e0c2', '#332719'],
  ['#ac7144', '#d99d61', '#2c1b10'],
];
const nightThemes = [
  ['#5c615f', '#868478', '#141921'],
  ['#475c66', '#6f8087', '#101c24'],
  ['#694d42', '#997662', '#251611'],
];
function palette(opt) {
  return (opt.dark ? nightThemes : themes)[opt.theme];
}
function disc(c, x, y, r, color) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
}
function grain(c, w, opt) {
  const theme = opt.theme;
  let seed = 167;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const [a, b] = palette(opt);
  const bg = c.createLinearGradient(0, 0, w, w);
  bg.addColorStop(0, b);
  bg.addColorStop(0.45, a);
  bg.addColorStop(0.73, b);
  bg.addColorStop(1, a);
  c.fillStyle = bg;
  c.fillRect(0, 0, w, w);
  if (theme === 0) {
    if (chart.naturalWidth) {
      c.globalAlpha = opt.dark ? 0.15 : 0.36;
      c.drawImage(chart, 0, 0, w, w);
      c.globalAlpha = 1;
    }
    return;
  }
  for (let i = 0; i < 1700; i++) {
    const x = rand() * w,
      swell = Math.sin((x / w) * 20) * w * 0.023;
    c.lineWidth = (0.00035 + rand() ** 5 * 0.0025) * w;
    c.strokeStyle = rand() > 0.55 ? (opt.dark ? '#fffbde08' : '#fffbde10') : '#50200407';
    c.beginPath();
    c.moveTo(x, 0);
    c.bezierCurveTo(x + swell, w * 0.32, x - swell, w * 0.72, x + w * 0.016, w);
    c.stroke();
  }
}
// Pre-render the six pieces once at high resolution. A busy board only blits sprites.
const sprites = new Map();
function stone(c, x, y, r, white, pieces, tilt = false) {
  const id = pieces * 2 + Number(white);
  if (!sprites.has(id)) {
    const tile = document.createElement('canvas');
    tile.width = tile.height = 384;
    const ctx = tile.getContext('2d');
    ctx.translate(192, 192);
    ctx.scale(8, 8);
    if (pieces === 1) pebble(ctx, 0, 0, 16, white);
    else {
      ctx.shadowBlur = 19;
      ctx.shadowOffsetY = 16;
      ctx.shadowOffsetX = 5;
      ctx.shadowColor = '#100a05af';
      disc(ctx, 0, 1, 14.7, white ? '#b5a693' : '#101318');
      ctx.shadowColor = 'transparent';
      if (pieces === 0) tower(ctx, white);
      else jewel(ctx, white);
    }
    sprites.set(id, tile);
  }
  const h = tilt ? r * 0.868 : r;
  c.drawImage(sprites.get(id), x - 1.5 * r, y - 1.5 * h, 3 * r, 3 * h);
}
function tower(c, white) {
  const [light, face, shade, edge, deep] = white
    ? ['#fffef7', '#f9efda', '#c6b89e', '#a2937f', '#756755']
    : ['#828e98', '#36414c', '#18212a', '#0c1219', '#070b11'];
  const wall = c.createLinearGradient(-16, 0, 16, 0);
  [shade, light, face, face, shade, edge, shade].forEach((v, i) =>
    wall.addColorStop([0, 0.17, 0.32, 0.51, 0.72, 0.93, 1][i], v),
  );
  function oval(y, rx, ry, fill) {
    c.beginPath();
    c.ellipse(0, y, rx, ry, 0, 0, Math.PI * 2);
    c.fillStyle = fill;
    c.fill();
  }
  oval(3, 15.4, 12.8, deep);
  oval(2, 15.5, 12.7, wall);
  oval(1, 15.3, 12.5, face);
  oval(1, 14.4, 12.1, edge);
  oval(0, 13.9, 12.6, wall);
  c.fillStyle = deep;
  c.fill(new Path2D('M-1.3 12V8.7a1.3 1.3 0 0 1 2.6 0V11Z'));
  oval(-3, 15.3, 10.4, edge);
  oval(-4.4, 15.5, 10.4, wall);
  oval(-5, 15.4, 9.8, face);
  oval(-5, 11, 6.7, deep);
  oval(-3.9, 10, 5.5, shade);
  oval(-3.7, 9, 5.1, face);
  // Raised masonry blocks, sorted back to front.
  for (const i of [6, 5, 7, 4, 0, 3, 1, 2]) {
    const a = (i * Math.PI) / 4;
    for (let j = 0; j < 2; j++) {
      c.save();
      c.translate(0, -5 - j * 1.35);
      c.scale(1, 0.62);
      c.beginPath();
      c.arc(0, 0, 15.45, a - 0.266, a + 0.266);
      c.arc(0, 0, 10.45, a + 0.266, a - 0.266, true);
      c.closePath();
      c.fillStyle = j ? (i === 5 || i === 4 || i === 3 ? light : face) : edge;
      c.fill();
      c.lineWidth = 0.42;
      c.strokeStyle = j ? light : deep;
      c.stroke();
      c.restore();
    }
  }
}
function jewel(c, white) {
  const colors = white
    ? ['#f2e2c7', '#d6c2a4', '#af987b', '#fffdf0', '#fff8e9', '#e2d1b4']
    : ['#253141', '#101721', '#070e17', '#75889b', '#46576c', '#344256'];
  const at = (i, r, y = 0) => [
    r * Math.cos(((i + 0.5) * Math.PI) / 6),
    r * Math.sin(((i + 0.5) * Math.PI) / 6) + y,
  ];
  const face = (color, ...pts) => {
    c.beginPath();
    for (const p of pts) c.lineTo(...p);
    c.closePath();
    c.fillStyle = c.strokeStyle = color;
    c.lineWidth = 0.18;
    c.fill();
    c.stroke();
  };
  const top = [];
  for (let i = 0; i < 12; i++) {
    const f = [1, 2, 2, 1, 0, 4, 3, 4, 5, 0, 1, 2][i],
      a = at(i, 16),
      b = at(i + 1, 16),
      d = at(i, 10, -2),
      e = at(i + 1, 10, -2);
    face(colors[f], a, b, e, d);
    face(colors[(f + 1) % 6], a, b, d);
    top.push(d);
  }
  const gloss = c.createLinearGradient(-7, -11, 7, 7);
  gloss.addColorStop(0, colors[4]);
  gloss.addColorStop(0.47, colors[0]);
  gloss.addColorStop(0.49, white ? '#fffaf0' : '#1b2736');
  gloss.addColorStop(1, colors[0]);
  face(gloss, ...top);
}
function pebble(c, x, y, r, white) {
  c.save();
  c.translate(x, y);
  c.shadowOffsetX = r * 0.08;
  c.shadowOffsetY = r * 0.15;
  c.shadowBlur = r * 0.18 * 8;
  c.shadowColor = '#261104ac';
  disc(c, 0, r * 0.04, r, white ? '#928879' : '#0a0807');
  c.shadowColor = 'transparent';
  const grad = c.createRadialGradient(-r * 0.38, -r * 0.46, 0, 0, 0, r * 1.08);
  (white
    ? ['#fff', '#fffcf3', '#f3eddf', '#beb6a7', '#f6eee2']
    : ['#64666b', '#393b40', '#171a1e', '#07090b', '#32353b']
  ).forEach((v, i) => grad.addColorStop([0, 0.25, 0.6, 0.88, 1][i], v));
  disc(c, 0, 0, r, grad);
  c.restore();
}
export function preview(el, opt) {
  const c = el.getContext('2d'),
    w = (el.width = el.clientWidth * 2),
    h = (el.height = el.clientHeight * 2);
  c.save();
  c.translate(0, -w * 0.33);
  grain(c, w, opt);
  c.restore();
  const s = Math.min(h * 0.7, w / 4);
  c.strokeStyle = palette(opt)[2];
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(0, h / 2);
  c.lineTo(w, h / 2);
  for (let i = -4; i <= 4; i++) {
    const x = w / 2 + (i + 0.5) * s;
    c.moveTo(x, 0);
    c.lineTo(x, h);
  }
  c.stroke();
  for (const j of [-1, 1]) stone(c, w / 2 + (j * s) / 2, h * 0.47, s * 0.46, j === 1, opt.pieces);
}
// Light from the top left falls off slightly at the far edge.
function frame(c, w) {
  const shade = c.createLinearGradient(0, 0, w, w);
  shade.addColorStop(0, '#fffbee33');
  shade.addColorStop(0.55, '#f8e9ca00');
  shade.addColorStop(1, '#76482022');
  c.fillStyle = shade;
  c.fillRect(0, 0, w, w);
  c.strokeStyle = '#fffaee77';
  c.lineWidth = w * 0.003;
  c.strokeRect(0, 0, w, w);
}
export function spacing(width, n) {
  const margin = n === 19 ? 1.25 : n === 13 ? 1.12 : 1;
  const s = width / (n - 1 + 2 * margin);
  return { s, pad: s * margin };
}
// A shallow perspective shared by wood, intersections, pieces and hit testing.
const slope = 0.092,
  height = 0.895,
  horizon = 0.036;
function project(w, x, y, tilt) {
  if (!tilt) return { x, y, scale: 1 };
  const scale = 1 / (1 + slope * (1 - y / w));
  return { x: w / 2 + (x - w / 2) * scale, y: horizon * w + height * y * scale, scale };
}
function plank(c, w, opt) {
  const top = project(w, 0, 0, true),
    bottom = w * (height + horizon);
  const lip = c.createLinearGradient(0, bottom, 0, bottom + w * 0.032);
  lip.addColorStop(0, opt.dark ? '#93816e' : '#b78f67');
  lip.addColorStop(0.19, opt.dark ? '#524b41' : '#947353');
  lip.addColorStop(0.8, opt.dark ? '#302c28' : '#735436');
  lip.addColorStop(1, '#34281f');
  c.beginPath();
  c.roundRect(0, bottom - w * 0.03, w, w * 0.062, w * 0.014);
  c.fillStyle = lip;
  c.fill();
  const r = w * 0.012;
  c.beginPath();
  c.moveTo(top.x + r, top.y);
  c.lineTo(w - top.x - r, top.y);
  c.quadraticCurveTo(w - top.x, top.y, w - top.x, top.y + r);
  c.lineTo(w, bottom - r);
  c.quadraticCurveTo(w, bottom, w - r, bottom);
  c.lineTo(r, bottom);
  c.quadraticCurveTo(0, bottom, 0, bottom - r);
  c.lineTo(top.x, top.y + r);
  c.quadraticCurveTo(top.x, top.y, top.x + r, top.y);
  c.closePath();
  c.lineWidth = w * 0.005;
  c.strokeStyle = opt.dark ? '#ad9f8b' : '#f7e3c5';
  c.stroke();
  c.clip();
}

export function paint(el, g, opt, ghost, showScore, progress = 1, previous = null) {
  const w = Math.min(2100, Math.round(el.clientWidth * Math.max(2, devicePixelRatio)));
  if (!w) return;
  el.classList.toggle('tilted', opt.tilt);
  if (el.width !== w) el.width = el.height = w;
  const n = g.size,
    { s, pad } = spacing(w, n),
    pos = (i) => pad + s * i;
  const point = (x, y) => project(w, pos(x), pos(y), opt.tilt);
  const id = [w, n, opt.tilt, opt.dark, opt.theme, opt.coords, chart.naturalWidth].join('/');
  if (id !== key) {
    surface = document.createElement('canvas');
    surface.width = surface.height = w;
    const c = surface.getContext('2d');
    if (opt.tilt) plank(c, w, opt);
    grain(c, w, opt);
    frame(c, w);
    c.fillStyle = c.strokeStyle = palette(opt)[2];
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '500 ' + Math.min(s * 0.42, w * 0.03) + 'px system-ui';
    function line(x1, y1, x2, y2) {
      const a = project(w, x1, y1, opt.tilt),
        b = project(w, x2, y2, opt.tilt);
      c.moveTo(a.x, a.y);
      c.lineTo(b.x, b.y);
    }
    function label(text, x, y) {
      const pt = project(w, x, y, opt.tilt);
      c.fillText(text, pt.x, pt.y);
    }
    for (let i = 0; i < n; i++) {
      const q = pos(i),
        end = w - pad;
      c.lineWidth = w * (i === 0 || i === n - 1 ? 0.003 : 0.00165);
      c.beginPath();
      line(q, pad, q, end);
      line(pad, q, end, q);
      c.stroke();
      if (opt.coords) {
        label(pointName(n, i, 0)[0], q, w - pad * 0.31);
        label(n - i, pad * 0.31, q);
      }
    }
    const start = n === 19 ? 3 : 2,
      mid = (n - 1) / 2;
    for (const i of [start, mid, n - 1 - start])
      for (const j of [start, mid, n - 1 - start])
        if (n === 19 || (i === mid) === (j === mid)) {
          const p = point(i, j);
          disc(c, p.x, p.y, s * 0.092 * p.scale, palette(opt)[2]);
        }
    key = id;
  }
  const c = el.getContext('2d');
  c.clearRect(0, 0, w, w);
  c.drawImage(surface, 0, 0);
  const score = showScore ? scoreGame(g) : null;
  const m = g.lastMove;
  g.board.forEach((color, i) => {
    const { x, y, scale } = point(i % n, Math.floor(i / n));
    const size = s * scale;
    const prior = previous?.[i];
    if (prior && prior !== color && progress < 1) {
      c.globalAlpha = (1 - progress) ** 2;
      stone(
        c,
        x,
        y - size * 0.32 * progress,
        size * (0.46 - 0.18 * progress),
        prior === 2,
        opt.pieces,
        opt.tilt,
      );
      c.globalAlpha = 1;
    }
    if (!color && !score) return;
    c.globalAlpha = score && g.dead.includes(i) ? 0.35 : 1;
    if (color) {
      if (previous && prior !== color) c.globalAlpha *= 1 - (1 - progress) ** 3;
      const last = !previous && !ghost && !score && m && !m.pass && i === m.y * n + m.x;
      const lift = last ? Math.max(0, 1 - progress * 2.9) ** 2 : 0;
      const bounce = last ? Math.sin(Math.PI * Math.min(1, Math.max(0, (progress - 0.34) * 3.7))) : 0;
      if (lift) {
        c.globalAlpha = 0.24 * lift;
        disc(c, x, y, size * 0.41, '#241c19');
        c.globalAlpha = 1;
      }
      stone(
        c,
        x,
        y - size * 0.255 * lift,
        size * (0.46 + 0.065 * lift - 0.028 * bounce),
        color === 2,
        opt.pieces,
        opt.tilt,
      );
    }
    c.globalAlpha = 1;
    if (score?.ownership[i]) {
      c.fillStyle = score.ownership[i] === 1 ? '#16191c' : '#fffdf0';
      const reveal = Math.max(0, Math.min(1, progress * 2.4 - (1.35 * i) / (n * n)));
      const half = size * 0.134 * (1 - (1 - reveal) ** 2);
      c.fillRect(x - half, y - half, 2 * half, 2 * half);
    }
  });
  if (!score && !previous && !ghost && progress < 1 && m && !m.pass) {
    const fade = Math.max(0, (progress - 0.24) / 0.76);

    for (const p of g.moves.at(-1)?.captured || []) {
      const dx = p.x - m.x,
        dy = p.y - m.y;
      const pull = (s * 0.38 * fade) / Math.max(1, Math.hypot(dx, dy));
      const origin = point(p.x, p.y);
      const cx = origin.x - pull * dx,
        cy = origin.y - pull * dy - s * Math.sin(fade * Math.PI) * 0.35;
      c.globalAlpha = 1 - fade;
      stone(c, cx, cy, s * origin.scale * 0.46 * (1 - 0.78 * fade), m.color === 1, opt.pieces, opt.tilt);
      if (g.moves.at(-1).captured.length <= 10) {
        c.globalAlpha = 0.86 * Math.sin(Math.PI * fade);
        for (let j = 0; j < 3; j++) {
          const angle = 2.094 * j + p.x + p.y;
          disc(
            c,
            cx + s * 0.52 * Math.cos(angle) * fade,
            cy + s * 0.52 * Math.sin(angle) * fade,
            s * 0.044,
            '#fff1c7',
          );
        }
      }
    }
    c.globalAlpha = 1;
  }
  if (!score && !previous && !ghost && m && !m.pass && progress > 0.18 && progress < 1) {
    const t = (progress - 0.18) / 0.82;
    c.beginPath();
    const last = point(m.x, m.y);
    c.arc(last.x, last.y, last.scale * s * (0.4 + 0.41 * t), 0, 7);
    c.lineWidth = Math.max(1.5, s * 0.04);
    c.strokeStyle = '#fff6d6';
    c.globalAlpha = (1 - t) ** 2;
    c.stroke();
    c.globalAlpha = 1;
  }
  if (m && !m.pass && !score && (ghost || progress > 0.33)) {
    c.beginPath();
    const last = point(m.x, m.y);
    c.arc(last.x, last.y, last.scale * s * 0.202, 0, 7);
    c.strokeStyle = m.color === 1 ? '#ffdb89' : '#7d1721';
    c.lineWidth = s * 0.058;
    c.stroke();
  }
  if (ghost) {
    const { x, y, scale } = point(ghost.x, ghost.y);
    const occupied = g.board[ghost.y * n + ghost.x];
    if (!occupied) {
      c.globalAlpha = 0.45 + 0.23 * progress;
      stone(c, x, y, scale * s * 0.45, g.turn === 2, opt.pieces, opt.tilt);
      c.globalAlpha = 1;
    }
    c.strokeStyle = occupied ? '#bf3219' : opt.dark ? '#fff0cc' : '#223c35';
    c.lineWidth = 0.05 * s;
    for (let j = 0; j < 4; j++) {
      const angle = (j * Math.PI) / 2;
      c.beginPath();
      c.arc(x, y, s * scale * (0.49 + 0.16 * (1 - progress) ** 2), angle - 0.48, angle + 0.48);
      c.stroke();
    }
    if (ghost.drag && (s / w) * el.clientWidth < 36) {
      const r = w * 0.135,
        inset = r + w * (opt.tilt ? 0.049 : 0.008),
        X = Math.min(w - inset, Math.max(inset, x)),
        Y = y < inset + r * 1.7 ? y + r * 1.7 : y - r * 1.7;
      c.save();
      c.beginPath();
      c.arc(X, Y, r, 0, 7);
      c.clip();
      c.fillStyle = palette(opt)[1];
      c.fillRect(X - r, Y - r, 2 * r, 2 * r);
      c.drawImage(el, x - r / 2, y - r / 2, r, r, X - r, Y - r, 2 * r, 2 * r);
      c.restore();
      c.strokeStyle = '#18292d';
      c.lineWidth = w * 0.007;
      c.stroke();
    }
  }
}
export function locate(el, n, e) {
  const b = el.getBoundingClientRect(),
    { s, pad } = spacing(b.width, n);
  const tilt = el.classList.contains('tilted'),
    k = tilt ? slope : 0;
  const raw = (e.clientY - b.top) / b.height;
  const v = tilt ? (raw - horizon) / height : raw;
  const t = (v * (1 + k)) / (1 + v * k);
  const u = 0.5 + ((e.clientX - b.left) / b.width - 0.5) * (1 + k * (1 - t));
  const x = Math.round((u * b.width - pad) / s),
    y = Math.round((t * b.width - pad) / s);
  return x >= 0 && y >= 0 && x < n && y < n ? { x, y } : null;
}
