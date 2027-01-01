import { brush, draw, stamp, inks, shades, white, gold, navy } from './art.js';
import { family, ink, power, families, powers } from './rules.js';

export function type(ctx, text, x, y, size, color = navy, limit = 999, weight = 900) {
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.font = weight + ' ' + size + 'px Nunito, sans-serif';
  ctx.fillText(text, x, y, limit);
}
export function card(ctx, id) {
  const { oval, save, box, shine, path, line } = brush(ctx);
  const k = family(id),
    v = id % 8,
    n = ink(id),
    sp = power(id),
    c = inks[n] || '#2b3d64',
    d = shades[n] || navy;
  box(0, 0, 200, 280, 17, white, null);
  if (id === -1) {
    box(6, 6, 188, 268, 13, '#ec4946', null);
    ctx.save();
    ctx.clip(new Path2D('M11 12H189V268H11Z'));
    for (let i = -4; i < 7; i++)
      for (let j = 0; j < 10; j++) {
        save(27 * i, 27 * j, 0.785, () => box(-8, -8, 16, 16, 2, null, '#ff9170', 2));
      }
    ctx.restore();
    box(13, 13, 174, 254, 10, null, white, 3);
    oval(100, 140, 63, 63, navy, white, 5);
    save(50, 90, 0, () => draw(ctx, 0, 0, 0));
    return;
  }
  box(5, 5, 190, 270, 13, c, null);
  box(10, 10, 180, 260, 11, sp >= 0 ? '#ffdfa1' : white, null);
  const label = families[k] || powers[sp];
  if (sp >= 0) {
    box(12, 12, 176, 256, 10, '#32476c', null);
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
export function coin(ctx, half = false) {
  const { oval, dot, shine } = brush(ctx);
  const g = ctx.createLinearGradient(0, 0, 95, 98);
  const pal = half
    ? ['#849aaa', '#fafaf7', '#afc9d7', '#7c92aa', '#f7fcfe']
    : ['#f29e31', '#fff599', '#ffca38', '#e68a13', '#ffeb72'];
  pal.forEach((col, i) => g.addColorStop(i / 4, col));
  const rim = half ? '#657585' : '#b86817';
  oval(50, 50, 49, 49, g, rim, 1.5);
  oval(50, 50, 39, 39, null, rim, 2.4);
  oval(50, 52, 38, 38, null, '#fffbc3', 2);
  for (let i = 0; i < 28; i++) dot(50 + 44 * Math.cos(i * 0.2244), 50 + 44 * Math.sin(i * 0.2244), 1.65, rim);
  if (half) type(ctx, '½', 50, 52, 48, rim);
  else {
    stamp(ctx, 4, 50, 52, 26, '#fff6a4');
    stamp(ctx, 4, 50, 48, 26, rim);
    stamp(ctx, 4, 50, 50, 22, g);
  }
  shine(29, 22, 9, '#fffde9');
}
export function die(ctx, value) {
  const { box, dot } = brush(ctx);
  box(0, 0, 100, 100, 16, '#fff7dc', null);
  const pips = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]][value - 1];
  for (const i of pips) {
    const x = 25 + (i % 3) * 25,
      y = 25 + Math.floor(i / 3) * 25,
      r = value === 1 ? 14 : 8;
    dot(x, y + 1.7, r + 1, '#ffffff');
    dot(x, y, r, value === 1 ? inks[0] : navy);
    dot(x - 1, y - 2, r * 0.72, value === 1 ? '#da3542' : '#0e2434');
  }
}
export function logo(ctx) {
  // Four hand-lettered enamel inlays, raised cream keyline, offset navy foot.
  const { save, path, shine } = brush(ctx);
  const letters = [
    'M0 8Q0 0 8 0H67Q74 0 74 7V90H47V24H27V90H0Z',
    'M0 0H26V46L51 0H77V90H51V45L26 90H0Z',
    'M0 0H27V34L50 0H81L51 43 83 90H50L27 54V90H0Z',
    'M41 0C95 0 95 92 41 92C-13 92 -13 0 41 0ZM41 25C24 25 24 67 41 67C58 67 58 25 41 25Z',
  ];
  for (let [y, s, l] of [
    [11, navy, 19],
    [6, navy, 19],
    [5, white, 14],
    [0, white, 14],
    [0, null, 0],
  ]) {
    letters.forEach((p, i) =>
      save(19 + 83 * i, 21 + y + [2, -5, -7, -1][i], [-0.08, -0.04, 0.01, 0.1][i], () =>
        path(p, [inks[0], gold, inks[3], inks[2]][i], s, l)
      )
    );
  }
  shine(340, 15, 12, gold);
  shine(8, 14, 8, white);
}
export function cloth(ctx, w, h) {
  const { box, save, oval, line, shine, path } = brush(ctx);
  let seed = 7241;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const wash = ctx.createRadialGradient(w * 0.43, h * 0.39, w * 0.06, w * 0.51, h * 0.51, Math.max(w, h) * 0.7);
  wash.addColorStop(0, '#41bca7');
  wash.addColorStop(0.6, '#219b8d');
  wash.addColorStop(1, '#096b69');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, w, h);
  const tile = document.createElement('canvas');
  tile.width = tile.height = 160;
  const t = tile.getContext('2d');
  for (let i = 0; i < 160 * 160; i++) {
    t.fillStyle = random() > 0.5 ? '#e8ffd5' : '#0a534b';
    t.globalAlpha = random() * 0.17;
    t.fillRect(i % 160, Math.floor(i / 160), 1, 1);
  }
  ctx.save();
  ctx.scale(0.65, 0.65);
  ctx.fillStyle = ctx.createPattern(tile, 'repeat');
  ctx.fillRect(0, 0, w * 2, h * 2);
  ctx.restore();
  const gap = Math.max(13, Math.min(w, h) * 0.035);
  box(gap, gap, w - 2 * gap, h - 2 * gap, 42, null, '#0757534d', 2);
  ctx.setLineDash([4, 4]);
  box(gap + 3, gap + 3, w - 2 * gap - 6, h - 2 * gap - 6, 40, null, '#f2ffc560', 1.15);
  ctx.setLineDash([]);
  // Screen-printed fern shadows fall across the two distant corners.
  for (let i = 0; i < 2; i++)
    save(i ? w : 0, i ? h : 0, i ? Math.PI : 0, () => {
      save(-36, 110, -0.54, () => {
        for (let j = 0; j < 10; j++)
          save(j * 24, 0, 0, () => {
            for (let s of [-1, 1])
              save(0, 0, s * (0.8 - j * 0.035), () => oval(45, 0, 54 - j * 2, 9 - j * 0.45, '#07595a25', null));
          });
        line('M-20 0H260', '#07595a22', 5);
      });
    });
  for (let x = 46; x < w; x += 63)
    for (let y = 49; y < h; y += 63) shine(x + (Math.floor(y / 63) % 2) * 30, y, 3.5, '#ebffc522');
}
export function maple(ctx, w, h) {
  const { box, line } = brush(ctx);
  const g = ctx.createLinearGradient(0, 0, w * 0.27, h);
  g.addColorStop(0, '#ffda98');
  g.addColorStop(0.58, '#ecad65');
  g.addColorStop(1, '#ce8747');
  box(0, 0, w, h, 19, g, null);
  for (let i = 0; i < h; i += 2.1)
    line(
      'M0 ' + i + 'q' + w * 0.34 + ' ' + Math.sin(i * 0.12) * 5 + ' ' + w * 0.58 + ' 0t' + w * 0.42 + ' 1',
      i % 11 < 4 ? '#af5f221a' : '#ffefbd33',
      1
    );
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
