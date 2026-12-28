import { scoreGame } from './go-engine.js';
export const pointName = (n, x, y) => 'ABCDEFGHJKLMNOPQRST'[x] + (n - y);
let surface, key;
const chart = new Image();
export function onChartReady(draw) {
  chart.addEventListener('load', draw, { once: true });
}
chart.src = new URL('./assets/map.webp', import.meta.url).href;
const keep = new Path2D(
  'M-6 6 L-5 -2 L-7 -3 V-7 H-4 V-5 H-1 V-7 H1 V-5 H4 V-7 H7 V-3 L5 -2 L6 6 H2 V3 A2 2 0 0 0 -2 3 V6 Z',
);
const shield = new Path2D('M-7 -7H7V1Q7 6 0 9Q-7 6 -7 1ZM-1 -6V7L1 6V-6Z');
const themes = [
  ['#d2ac74', '#f3deb3', '#382718'],
  ['#d2b999', '#f2e0c2', '#332719'],
  ['#ac7144', '#d99d61', '#2c1b10'],
];
function disc(c, x, y, r, color) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
}
function grain(c, w, theme) {
  let seed = 167;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const [a, b] = themes[theme];
  const bg = c.createLinearGradient(0, 0, w, w);
  bg.addColorStop(0, b);
  bg.addColorStop(0.45, a);
  bg.addColorStop(0.73, b);
  bg.addColorStop(1, a);
  c.fillStyle = bg;
  c.fillRect(0, 0, w, w);
  if (theme === 0) {
    if (chart.naturalWidth) {
      c.globalAlpha = 0.36;
      c.drawImage(chart, 0, 0, w, w);
      c.globalAlpha = 1;
    }
    return;
  }
  for (let i = 0; i < 1700; i++) {
    const x = rand() * w,
      swell = Math.sin((x / w) * 20) * w * 0.023;
    c.lineWidth = (0.00035 + rand() ** 5 * 0.0025) * w;
    c.strokeStyle = rand() > 0.55 ? '#fffbde10' : '#50200407';
    c.beginPath();
    c.moveTo(x, 0);
    c.bezierCurveTo(x + swell, w * 0.32, x - swell, w * 0.72, x + w * 0.016, w);
    c.stroke();
  }
}
function stone(c, x, y, r, white, marked = false, pieces = 0) {
  c.save();
  c.translate(x, y);
  c.shadowOffsetX = r * 0.08;
  c.shadowOffsetY = r * 0.15;
  c.shadowBlur = r * 0.18;
  c.shadowColor = '#261104ac';
  disc(c, 0, r * 0.04, r, white ? '#928879' : '#0a0807');
  c.shadowColor = 'transparent';
  const grad = c.createRadialGradient(-r * 0.38, -r * 0.46, 0, 0, 0, r * 1.08);
  (white
    ? ['#fff', '#fffcf3', '#f3eddf', '#beb6a7', '#f6eee2']
    : ['#64666b', '#393b40', '#171a1e', '#07090b', '#32353b']
  ).forEach((v, i) => grad.addColorStop([0, 0.25, 0.6, 0.88, 1][i], v));
  disc(c, 0, 0, r, grad);
  if (pieces === 1) {
    c.restore();
    return;
  }
  c.beginPath();
  c.arc(0, 0, 0.81 * r, 0, Math.PI * 2);
  c.lineWidth = 0.035 * r;
  c.strokeStyle = white ? '#8c7356' : '#bbb3a1';
  c.stroke();
  if (r >= 17 && !marked) {
    c.scale(r / 14, r / 14);
    const crest = pieces === 2 ? shield : keep;
    c.fillStyle = white ? '#675039' : '#e5d8be';
    if (pieces === 2 && white) c.fillStyle = '#314d43';
    c.shadowOffsetY = r * 0.054;
    c.shadowOffsetX = 0;
    c.shadowBlur = r * 0.046;
    c.shadowColor = white ? '#fff' : '#000';
    c.fill(crest, 'evenodd');
    c.strokeStyle = white ? '#675039' : '#eee5d1';
    c.lineWidth = 0.35;
    c.stroke(crest);
  }
  c.restore();
}
export function preview(el, opt) {
  const c = el.getContext('2d'),
    w = (el.width = el.clientWidth * 2),
    h = (el.height = el.clientHeight * 2);
  c.save();
  c.translate(0, -w * 0.33);
  grain(c, w, opt.theme);
  c.restore();
  const s = Math.min(h * 0.7, w / 4);
  c.strokeStyle = themes[opt.theme][2];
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
  for (const j of [-1, 1]) stone(c, w / 2 + (j * s) / 2, h * 0.47, s * 0.46, j === 1, false, opt.pieces);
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
  const margin = n === 19 ? 1.25 : n === 13 ? 1 : 0.825;
  const s = width / (n - 1 + 2 * margin);
  return { s, pad: s * margin };
}
export function paint(el, g, opt, ghost, showScore, progress = 1) {
  const w = Math.min(2100, Math.round(el.clientWidth * Math.max(2, devicePixelRatio)));
  if (!w) return;
  if (el.width !== w) el.width = el.height = w;
  const n = g.size,
    { s, pad } = spacing(w, n),
    pos = (i) => pad + s * i;
  const id = [w, n, opt.theme, opt.coords, chart.naturalWidth].join('/');
  if (id !== key) {
    surface = document.createElement('canvas');
    surface.width = surface.height = w;
    const c = surface.getContext('2d');
    grain(c, w, opt.theme);
    frame(c, w);
    c.fillStyle = c.strokeStyle = themes[opt.theme][2];
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '500 ' + Math.min(s * 0.42, w * 0.03) + 'px system-ui';
    for (let i = 0; i < n; i++) {
      const q = pos(i),
        end = w - pad;
      c.lineWidth = w * (i === 0 || i === n - 1 ? 0.003 : 0.00165);
      c.beginPath();
      c.moveTo(q, pad);
      c.lineTo(q, end);
      c.moveTo(pad, q);
      c.lineTo(end, q);
      c.stroke();
      if (opt.coords) {
        c.fillText(pointName(n, i, 0)[0], q, w - pad * 0.41);
        c.fillText(n - i, pad * 0.41, q);
      }
    }
    const start = n === 19 ? 3 : 2,
      mid = (n - 1) / 2;
    for (const i of [start, mid, n - 1 - start])
      for (const j of [start, mid, n - 1 - start])
        if (n === 19 || (i === mid) === (j === mid)) disc(c, pos(i), pos(j), s * 0.092, themes[opt.theme][2]);
    key = id;
  }
  const c = el.getContext('2d');
  c.drawImage(surface, 0, 0);
  const score = showScore ? scoreGame(g) : null;
  const m = g.lastMove;
  g.board.forEach((color, i) => {
    const x = pos(i % n),
      y = pos(Math.floor(i / n));
    c.globalAlpha = score && g.dead.includes(i) ? 0.35 : 1;
    if (color) {
      const last = !score && m && !m.pass && i === m.y * n + m.x;
      const lift = last ? Math.pow(Math.max(0, 1 - progress * 2.8), 2) : 0;
      stone(c, x, y - s * 0.255 * lift, s * (0.46 + 0.08 * lift), color === 2, last, opt.pieces);
    }
    c.globalAlpha = 1;
    if (score?.ownership[i]) {
      c.fillStyle = score.ownership[i] === 1 ? '#16191c' : '#fffdf0';
      c.fillRect(x - s * 0.15, y - s * 0.15, s * 0.3, s * 0.3);
    }
  });
  if (progress < 1 && m && !m.pass) {
    const fade = Math.max(0, (progress - 0.24) / 0.76);
    c.globalAlpha = 1 - fade;
    for (const p of g.moves.at(-1)?.captured || []) {
      stone(
        c,
        pos(p.x),
        pos(p.y) - s * fade * 0.68,
        s * 0.46 * (1 - 0.78 * fade),
        m.color === 1,
        false,
        opt.pieces,
      );
    }
    c.globalAlpha = 1;
  }
  if (m && !m.pass && progress > 0.18 && progress < 1) {
    const t = (progress - 0.18) / 0.82;
    c.beginPath();
    c.arc(pos(m.x), pos(m.y), s * (0.4 + 0.41 * t), 0, 7);
    c.lineWidth = Math.max(1.5, s * 0.04);
    c.strokeStyle = '#fff6d6';
    c.globalAlpha = (1 - t) ** 2;
    c.stroke();
    c.globalAlpha = 1;
  }
  if (m && !m.pass && !score && progress > 0.33) {
    c.beginPath();
    c.arc(pos(m.x), pos(m.y), s * 0.202, 0, 7);
    c.strokeStyle = m.color === 1 ? '#ffdb89' : '#7d1721';
    c.lineWidth = s * 0.058;
    c.stroke();
  }
  if (ghost) {
    const x = pos(ghost.x),
      y = pos(ghost.y);
    const occupied = g.board[ghost.y * n + ghost.x];
    if (!occupied) {
      c.globalAlpha = 0.62;
      stone(c, x, y, s * 0.45, g.turn === 2, false, opt.pieces);
      c.globalAlpha = 1;
    }
    c.strokeStyle = occupied ? '#bf3219' : '#223c35';
    c.lineWidth = 0.05 * s;
    c.strokeRect(x - s * 0.5, y - s * 0.5, s, s);
    if (ghost.drag && (s / w) * el.clientWidth < 36) {
      const r = w * 0.135,
        inset = r + w * 0.008,
        X = Math.min(w - inset, Math.max(inset, x)),
        Y = y < inset + r * 1.7 ? y + r * 1.7 : y - r * 1.7;
      c.save();
      c.beginPath();
      c.arc(X, Y, r, 0, 7);
      c.clip();
      c.fillStyle = '#e2d1b6';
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
  const x = Math.round((e.clientX - b.left - pad) / s),
    y = Math.round((e.clientY - b.top - pad) / s);
  return x >= 0 && y >= 0 && x < n && y < n ? { x, y } : null;
}
