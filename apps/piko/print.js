import { brush, draw, stamp, inks, shades, white, gold, navy } from './art.js';
import { family, ink, power, families, powers } from './rules.js';

export function type(ctx, text, x, y, size, color = navy, limit = 999, weight = 900) {
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.font = weight + ' ' + size + 'px Nunito, sans-serif';
  ctx.fillText(text, x, y, limit);
}
// A distinct foil, field and central emblem for every earned print.
const prints = [
  ['#ec4946', '#ff9170', navy],
  ['#007767', '#6acda7', '#143f53'],
  ['#443487', '#887de5', '#282450'],
  ['#057baf', '#53dce4', '#044569'],
  ['#992649', '#f67860', '#601245'],
  ['#25335c', '#5485ab', '#174566'],
];
export function card(ctx, id, skin = 0) {
  const { oval, save, box, shine, path, line } = brush(ctx);
  const k = family(id),
    v = id % 8,
    n = ink(id),
    sp = power(id),
    c = inks[n] || '#2b3d64',
    d = shades[n] || navy;
  box(0, 0, 200, 280, 17, white, null);
  if (id === -1) {
    const [field, weave, center] = prints[skin] || prints[0];
    box(6, 6, 188, 268, 13, field, null);
    ctx.save();
    ctx.clip(new Path2D('M11 12H189V268H11Z'));
    for (let i = -4; i < 7; i++)
      for (let j = 0; j < 10; j++) {
        save(27 * i, 27 * j, 0.785, () => box(-8, -8, 16, 16, 2, null, weave, 2));
      }
    ctx.restore();
    box(13, 13, 174, 254, 10, null, white, 3);
    oval(100, 140, 63, 63, center, skin ? gold : white, 5);
    if (skin) {
      for (const y of [46, 234]) {
        line('M38 ' + y + 'h38m48 0h38', gold, 3);
        shine(100, y, 14, gold);
      }
      for (let i = 0; i < 16; i++) save(100, 140, (i * Math.PI) / 8, () => oval(0, -55, 2, 2, gold, null));
    }
    if (skin === 1) save(57, 97, 0, () => coin(ctx, false), 0.86);
    else if (skin === 2) save(50, 90, 0, () => draw(ctx, 11, 0, 4));
    else if (skin === 3) {
      path('M80 140L57 118Q49 140 57 162Z', '#ef6435', white, 3);
      oval(109, 140, 35, 26, '#ff922e', white, 3);
      line('M98 117Q88 140 98 163', white, 10);
      oval(125, 136, 6, 7, navy, null);
      shine(126, 133, 3);
    } else if (skin === 4) {
      path('M61 115L85 132L100 105L115 132L139 115L130 164H70Z', gold, white, 4);
      box(68, 163, 64, 9, 4, '#ff9e28', white, 3);
      oval(100, 147, 7, 10, '#ef3752', null);
    } else if (skin === 5) {
      for (let i = -3; i <= 3; i++)
        save(100, 172, i * 0.33, () => oval(0, -37, 14, 34, i % 2 ? '#fb89a5' : '#ffcca3', white, 2));
      oval(100, 146, 25, 25, '#7acdee', gold, 4);
      oval(99, 141, 22, 20, '#fffaef', null);
      shine(118, 117, 16);
    } else save(50, 90, 0, () => draw(ctx, 0, 0, 0));
    return;
  }
  box(5, 5, 190, 270, 13, c, null);
  box(10, 10, 180, 260, 11, sp >= 0 ? '#ffdfa1' : white, null);
  const label = families[k] || powers[sp];
  if (sp >= 0) {
    box(12, 12, 176, 256, 10, sp === 8 ? '#196661' : '#32476c', null);
  }
  const badge = sp >= 0 ? gold : c;
  save(16, 15, 0, () => draw(ctx, k < 0 ? 12 : k, k < 0 ? sp : 0, n), 0.43);
  stamp(ctx, n < 0 ? 4 : n, 165, 37, 12, badge);
  stamp(ctx, n < 0 ? 4 : n, 36, 78, 10, badge);
  const light = ctx.createLinearGradient(50, 40, 170, 228);
  light.addColorStop(0, badge);
  light.addColorStop(1, sp >= 0 ? '#f78535' : d);
  oval(100, 140, 77, 77, light, null);
  for (let i = 0; i < 20; i++) save(100, 140, 0.31416 * i, () => path('M0 0L-5 -75H5Z', '#fff7dc38', null));
  for (let [x, y, s] of [
    [62, 77, 8],
    [177, 181, 8],
    [21, 172, 7],
    [141, 72, 5],
    [48, 203, 4],
  ])
    shine(x, y, s, sp >= 0 ? gold : d);
  // Cream trap under the key line of the illustration.
  save(
    25,
    64,
    0,
    () => {
      ctx.shadowColor = '#fff9ed';
      ctx.shadowBlur = 0;
      for (let [x, y] of [
        [-3, 0],
        [3, 0],
        [0, 3],
        [0, -3],
        [0, 0],
      ]) {
        ctx.shadowOffsetX = x * ctx.getTransform().a;
        ctx.shadowOffsetY = y * ctx.getTransform().d;
        draw(ctx, k < 0 ? 12 : k, k < 0 ? sp : v, n);
      }
    },
    1.5
  );
  type(ctx, label, 100, 238, 23, sp >= 0 ? white : navy, 160, 1000);
  line('M79 256h42', badge, 4);
}

export function reelIcon(ctx, result, x, y, size) {
  ctx.save();
  ctx.translate(x - size / 2, y - size / 2);
  ctx.scale(size / 100, size / 100);
  if (result < 0) {
    const { box } = brush(ctx);
    box(18, 40, 64, 20, 9, '#cb4e48', navy, 5);
  } else if (!result) coin(ctx);
  else draw(ctx, 12, result, -1);
  ctx.restore();
}
export function coin(ctx, half = false) {
  const { oval, dot, shine } = brush(ctx);
  const g = ctx.createLinearGradient(0, 0, 95, 98);
  const copper = half === 0.25 || half === 0.75;
  const pal = copper
    ? ['#bf6139', '#ffceb0', '#fb965e', '#d36f49', '#ffe5bd']
    : half
      ? ['#849aaa', '#fafaf7', '#afc9d7', '#7c92aa', '#f7fcfe']
      : ['#f29e31', '#fff599', '#ffca38', '#e68a13', '#ffeb72'];
  pal.forEach((col, i) => g.addColorStop(i / 4, col));
  const rim = copper ? '#793622' : half ? '#657585' : '#b86817';
  oval(50, 50, 49, 49, g, rim, 1.5);
  oval(50, 50, 39, 39, null, rim, 2.4);
  oval(50, 52, 38, 38, null, '#fffbc3', 2);
  for (let i = 0; i < 28; i++) dot(50 + 44 * Math.cos(i * 0.2244), 50 + 44 * Math.sin(i * 0.2244), 1.65, rim);
  if (half) type(ctx, half === 0.25 ? '¼' : half === 0.75 ? '¾' : '½', 50, 52, 48, rim);
  else {
    stamp(ctx, 4, 50, 52, 26, '#fff6a4');
    stamp(ctx, 4, 50, 48, 26, rim);
    stamp(ctx, 4, 50, 50, 22, g);
  }
  shine(29, 22, 9, '#fffde9');
}
export function cloth(ctx, w, h) {
  // Diagonal nap. Paired short strokes are part of the cloth map so the
  // renderer can filter the threads down to subpixel sizes in the overview.
  ctx.save();
  const wash = ctx.createRadialGradient(w * 0.39, h * 0.32, 16, w * 0.48, h * 0.49, Math.max(w, h) * 0.63);
  wash.addColorStop(0, '#45bba4');
  wash.addColorStop(0.54, '#188f81');
  wash.addColorStop(0.87, '#08605b');
  wash.addColorStop(1, '#0a464c');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, w, h);
  const tile = document.createElement('canvas');
  tile.width = tile.height = 96;
  const t = tile.getContext('2d');
  let seed = 7241;
  for (let row = 0; row < 48; row++) {
    for (let col = -1; col < 25; col++) {
      seed = (seed * 16807) % 2147483647;
      const x = 4 * col + (row % 4),
        y = row * 2;
      t.globalAlpha = 0.04 + (0.12 * seed) / 2147483647;
      t.fillStyle = '#b0ffd8';
      t.fillRect(x, y, 2, 1);
      t.fillStyle = '#093e46';
      t.fillRect(x + 1, y + 1, 2, 1);
    }
  }
  ctx.save();
  ctx.scale(0.67, 0.67);
  ctx.fillStyle = ctx.createPattern(tile, 'repeat');
  ctx.fillRect(0, 0, w * 2, h * 2);
  ctx.restore();

  // Debossed flower rosette, picked up from the printed backs.
  ctx.translate(w / 2, h / 2);
  for (let i = 0; i < 12; i++) {
    ctx.rotate(Math.PI / 6);
    ctx.beginPath();
    ctx.moveTo(-9, 161);
    ctx.quadraticCurveTo(0, 165, 0, 178);
    ctx.quadraticCurveTo(0, 165, 9, 161);
    ctx.quadraticCurveTo(0, 160, 0, 155);
    ctx.quadraticCurveTo(0, 160, -9, 161);
    ctx.fillStyle = '#d6ffe535';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, 99, 24, 43, 0, 0, Math.PI * 2);
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#bdffdf1b';
    ctx.stroke();
  }
  ctx.restore();
}
export function maple(ctx, w, h) {
  const { box } = brush(ctx);
  const g = ctx.createLinearGradient(0, 0, w * 0.27, h);
  g.addColorStop(0, '#ffda98');
  g.addColorStop(0.58, '#ecad65');
  g.addColorStop(1, '#ce8747');
  box(0, 0, w, h, 19, g, null);
  // Long bands of earlywood turn around two knots. Draw the growth rings
  // once per board, leaving dark type and small counters on clear stock.
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(0, 0, w, h, 19);
  ctx.clip();
  for (let row = -8; row < h + 10; row += 2.65) {
    const y = row + Math.sin(row * 0.047) * 2.4;
    ctx.beginPath();
    for (let x = -3; x < w + 6; x += 5) {
      let bend = 1.3 * Math.sin(x * 0.028 + row * 0.072) + 0.7 * Math.sin(x * 0.045 - row * 0.023);
      for (const [u, v] of [
        [0.18, 0.45],
        [0.84, 0.78],
      ]) {
        const dy = (row - v * h) / 18,
          dx = (x - u * w) / 48;
        bend += 14 * dy * Math.exp(-dx * dx - dy * dy);
      }
      ctx.lineTo(x, y + bend);
    }
    ctx.lineWidth = 1.2 + Math.sin(row * 0.6) * 0.55;
    ctx.strokeStyle = row % 9 < 4 ? '#8b3c1523' : '#fff7b33d';
    ctx.stroke();
  }
  ctx.restore();
  box(6, 6, w - 12, h - 12, 14, null, '#8f562980', 1.7);
  box(8, 8, w - 16, h - 16, 13, null, '#ffecbb98', 1);
}
export function key(ctx, w, h, label, col, sz = 18, fg = navy) {
  const { box } = brush(ctx);
  const rad = Math.min(h * 0.29, 14);
  box(0, 0, w, h, rad, col, null);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#ffffff45');
  g.addColorStop(0.34, '#ffffff00');
  g.addColorStop(1, '#71340217');
  box(0, 0, w, h, rad, g, null);
  box(2, 2, w - 4, h - 4, rad - 1, null, '#ffffff9e', 1.5);
  box(4, 4, w - 8, h - 8, rad - 2, null, '#54260925', 1);
  type(ctx, label, w / 2, h * 0.52, sz, fg, w - 13, 950);
}

// Painted enamel inset in a brass frame. Draw every line at the panel's own scale.
export function enamel(c, w, h) {
  const g = c.createLinearGradient(0, 0, w * 0.27, h);
  g.addColorStop(0, '#196384');
  g.addColorStop(0.38, '#16877f');
  g.addColorStop(1, '#123d56');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  c.save();
  c.translate(w / 2, h * 0.33);
  for (let i = 0; i < 32; i++) {
    c.rotate(Math.PI / 16);
    c.fillStyle = '#ffe09d0c';
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(570, -28);
    c.lineTo(570, 28);
    c.fill();
  }
  c.restore();
  for (const [n, col, t] of [
    [5, '#ffc363', 3],
    [10, '#b9ffee85', 1.3],
  ]) {
    c.beginPath();
    c.roundRect(n, n, w - 2 * n, h - 2 * n, 17 - n * 0.5);
    c.strokeStyle = col;
    c.lineWidth = t;
    c.stroke();
  }
  for (let row = 0; row < 12; row++) {
    for (let col = 0; col < 9; col++) {
      const x = 26 + (col * (w - 52)) / 8,
        y = 32 + row * 43;
      c.fillStyle = '#9cf6da35';
      c.beginPath();
      c.moveTo(x, y - 4);
      c.lineTo(x + 2, y);
      c.lineTo(x, y + 4);
      c.lineTo(x - 2, y);
      c.fill();
    }
  }
}
export function ticket(c, w, h) {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#fff8dc');
  g.addColorStop(1, '#ffdda0');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  c.strokeStyle = '#c17736';
  c.lineWidth = 1.6;
  c.setLineDash([5, 4]);
  c.beginPath();
  c.roundRect(5, 5, w - 10, h - 10, 9);
  c.stroke();
}
