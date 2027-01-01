// Each die-cut picture is drawn in a 100 × 100 box. Ink, shadow,
// highlights and the two registration marks are independent print layers.
export const inks = ['#f4444c', '#ffcb27', '#23bf80', '#3288ec', '#a36ae6', '#ff852a'];
export const shades = ['#ab2542', '#bd760e', '#127e63', '#2254af', '#6733ab', '#c3431b'];
export const navy = '#192f44',
  white = '#fff9e9',
  gold = '#ffcc32';
export function brush(ctx) {
  const save = (x, y, angle, fn, scale = 1) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    fn();
    ctx.restore();
  };
  function paint(p, f, s = navy, l = 3.4) {
    if (f) {
      ctx.fillStyle = f;
      ctx.fill(p);
    }
    if (s && l) {
      ctx.strokeStyle = s;
      ctx.lineWidth = l;
      ctx.stroke(p);
    }
  }
  const path = (d, ...args) => paint(new Path2D(d), ...args);
  const oval = (x, y, rx, ry, ...args) => {
    const p = new Path2D();
    p.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    paint(p, ...args);
  };
  const box = (x, y, w, h, r, ...args) => {
    const p = new Path2D();
    p.roundRect(x, y, w, h, r);
    paint(p, ...args);
  };
  ctx.lineJoin = ctx.lineCap = 'round';
  const dot = (x, y, r, f) => oval(x, y, r, r, f, null);
  const line = (d, c = navy, l = 3.2) => path(d, null, c, l);
  const shine = (x, y, r = 5, col = white) =>
    save(x, y, 0, () => path('M0 -8 Q1 -1 7 0 Q1 1 0 8 Q-1 1 -7 0 Q-1 -1 0 -8', col, null), r / 8);
  return { save, paint, path, oval, box, dot, line, shine };
}
export function stamp(ctx, n, x, y, r, c) {
  const { save, path, oval, box } = brush(ctx);
  save(
    x,
    y,
    0,
    () => {
      if (n === 0) oval(0, 0, 8, 8, c, null);
      if (n === 1) path('M0 -9L9 0 0 9 -9 0Z', c, null);
      if (n === 2) path('M0 -9L9 7 -9 7Z', c, null);
      if (n === 3) box(-7, -7, 14, 14, 2, c, null);
      if (n === 4) path('M0 -9L3 -3 9 -2 5 3 6 9 0 6 -6 9 -5 3 -9 -2 -3 -3Z', c, null);
      if (n === 5) path('M-3 -9H3V-3H9V3H3V9H-3V3H-9V-3H-3Z', c, null);
    },
    r / 8
  );
}
export function draw(ctx, k, v, n) {
  const { save, path, oval, box, dot, line, shine } = brush(ctx);
  const c = inks[n] || gold,
    d = shades[n] || '#e88222',
    mint = '#55d997',
    pink = '#ff9d91',
    sky = '#a6ebf4';
  function face(x, y, s = 1) {
    save(
      x,
      y,
      0,
      () => {
        for (const side of [-1, 1]) {
          oval(10 * side, 0, 2.45, 3.7, navy, null);
          dot(10 * side - 0.6, -1.4, 0.8, white);
          oval(14 * side, 5, 3, 1.7, pink, null);
        }
        line('M-4 4q4 6 8 0', navy, 2.2);
      },
      s
    );
  }
  const leaf = () => path('M0 0Q-24 1 -26 -19 Q-4 -20 0 0Z', mint);
  const ring = (x, y, r) => oval(x, y, r, r, white, navy, 3);
  function wheel(x, y, r = 10) {
    oval(x, y, r, r, navy, null);
    dot(x, y, r * 0.55, white);
    dot(x, y, r * 0.26, '#6992aa');
  }
  function gem(x, y, s, f) {
    save(
      x,
      y,
      0,
      () => {
        path('M-16 -12H16L25 -2 0 20 -25 -2Z', f);
        line('M-25 -2H25 M-14 -12L-9 -2 0 20 10 -2 15 -12 M-9 -2L0 -12 10 -2', navy, 2);
        path('M-15 -10L-21 -4H-11L-3 -10Z', white, null);
      },
      s
    );
  }
  if (k === 0) {
    line('M50 42Q57 71 49 92', navy, 8);
    line('M50 42Q57 71 49 92', mint, 4);
    save(50, 85, -0.07, leaf);
    save(53, 80, 1.95, leaf);
    if (v === 1 || v === 5) {
      path(
        v === 1
          ? 'M19 20L39 34 50 12 63 34 82 20 Q87 66 50 66 Q14 65 19 20Z'
          : 'M18 36Q20 10 46 16 Q78 6 81 36 Q81 65 50 66Q20 63 18 36Z',
        c
      );
      line(
        v === 1 ? 'M19 20Q63 49 61 63 M64 34L51 45' : 'M19 32Q55 36 62 63 M80 28Q58 32 50 45 M34 28Q54 16 64 28'
      );
      shine(32, 45, 6);
    } else {
      const count = [7, 6, 10, 5, 9, 5, 6, 12][v];
      for (let i = 0; i < count; i++)
        save(50, 39, ((i + 0.5) * Math.PI * 2) / count, () => {
          oval(0, -21, Math.min(17, 82 / count), v === 4 ? 13 : 16, c, navy, 2.8);
          oval(-2, -29, 3, 4, white, null);
        });
      oval(50, 39, 19, 19, n === 1 ? white : gold);
      face(50, 38, 0.89);
    }
  } else if (k === 1 || k === 2) {
    const cat = k === 2;
    if (!cat)
      for (let i of [-1, 1])
        save(50 + 26 * i, 30, -0.25 * i, () => {
          if (v === 1 || v === 6) path('M-13 10L0 -21 13 15Z', d);
          else {
            oval(0, 15, 13 + (v % 3), 23 + v * 2, d);
            if (v === 2 || v === 4) {
              oval(2, 35, 14, 15, c);
              oval(0, 19, 13, 13, c);
            }
          }
        });
    if (cat) {
      path(
        v === 2
          ? 'M15 46Q1 5 32 23L46 26 70 23 Q100 6 84 49L70 60H30Z'
          : 'M16 54L14 12Q14 6 38 24L62 24 Q86 4 86 14L84 54Z',
        c
      );
      path('M20 20L38 34 22 39 M80 20L62 34 78 39', pink, null);
    }
    oval(50, 55, cat ? 38 : 32, 32, c);
    if (v % 3 === 0) path('M50 25Q48 48 27 62Q26 80 50 85Q73 81 73 62Q52 48 50 25', white, null);
    if (v === 1 || v === 4 || v === 6) oval(35, 48, 14, 16, v === 6 ? white : d, null);
    if (v === 2 || v === 5)
      for (let j = 0; j < 3; j++) save(40 + j * 10, 27, 0.25 - j * 0.25, () => box(-2, 0, 5, 12, 2, d, null));
    if (v === 3 || v === 7) {
      box(18, 41, 64, 6, 3, navy, null);
      for (let x of [34, 66]) {
        oval(x, 48, 14, 12, navy);
        line('M' + (x - 7) + ' 48l5 -5', white, 2.6);
      }
    } else
      for (let x of [35, 65]) {
        oval(x, 49, 3.8, 5, navy, null);
        dot(x - 1, 47, 1.3, white);
      }
    if (!cat) oval(50, 68, 18, 14, white, null);
    if (cat)
      for (let side of [-1, 1])
        for (let j = 0; j < 3; j++)
          save(50 + side * 26, 61 + j * 5, (j - 1) * side * 0.19, () => line('M0 0h' + side * 17, navy, 2.2));
    path('M44 58Q50 55 56 58Q50 67 44 58', cat ? pink : navy, navy, 2);
    line('M50 62Q51 72 41 68 M50 62Q49 72 59 68', navy, 2.5);
    if (v === 4 || v === 7)
      save(68, 25, 0.23, () => {
        path('M0 0L-14 -9V9L0 0 14 9V-9Z', gold);
        ring(0, 0, 4);
      });
  } else if (k === 3) {
    if (v === 1 || v === 4) {
      line('M30 60Q39 42 48 16Q68 21 71 61', navy, 5);
      save(48, 18, -0.5, leaf);
      if (v === 4)
        for (let i = 0; i < 3; i++)
          for (let j = 0; j <= i; j++) oval(50 + (j - i / 2) * 21, 79 - i * 19, 13, 14, c);
      else
        for (let x of [29, 69]) {
          oval(x, 65, 21, 22, c);
          face(x, 65, 0.8);
          shine(x - 10, 54);
        }
    } else if (v === 2 || v === 6) {
      path('M8 37L92 37C90 102 10 102 8 37Z', mint);
      path('M13 40H87C83 89 17 89 13 40Z', c, white, 3);
      if (v === 2) for (let x of [26, 41, 56, 71]) oval(x, 49, 2, 4, navy, null);
      else line('M50 40L25 62 M50 40L50 74 M50 40L75 62', white);
      face(50, 59, 0.85);
    } else {
      save(51, 28, 1.97, leaf);
      line('M50 33Q54 17 44 12', navy, 5);
      path(
        [
          'M50 31C9 9 7 70 33 86Q42 91 50 86Q64 95 78 77C98 40 77 16 50 31Z',
          '',
          '',
          'M50 20C28 18 40 36 22 53C-1 99 103 101 79 53C60 32 72 21 50 20Z',
          '',
          'M50 27C118 15 70 86 50 91C25 85 -11 16 50 27Z',
          '',
          'M50 24A33 33 0 1 0 51 24Z',
        ][v],
        c
      );
      if (v === 5) for (let i = 0; i < 5; i++) dot(30 + i * 10, 39, 2, gold);
      face(50, 56, 1.3);
      shine(29, 46, 7);
    }
  } else if (k === 4) {
    for (let x of [25, 75]) line('M' + x + ' 67v17', navy, 7);
    if (v === 5) {
      box(12, 17, 76, 60, 6, c);
      for (let i of [0, 1]) {
        box(17 + i * 34, 23, 32, 48, 4, white);
        line('M' + (42 + i * 15) + ' 44v8', d, 4);
      }
    } else if (v === 6) {
      box(20, 16, 60, 55, 4, c);
      box(26, 22, 48, 39, 3, white);
      for (let i = 0; i < 4; i++)
        box(29 + i * 10, 27 + (i % 2) * 4, 9, 27 - (i % 2) * 4, 1, i % 2 ? gold : sky, navy, 2);
      line('M24 56H76', navy, 4);
    } else if (v === 0 || v === 3) {
      box(15, 23, 70, 43, 14, c);
      if (v) line('M50 26V53 M19 40H81', d, 3);
      box(12, 53, 76, 21, 8, d);
      box(22, 51, 56, 15, 7, c);
      for (let x of [9, 75]) box(x, 42, 16, 29, 7, c);
      if (!v) face(50, 37);
    } else if (v % 3 === 1) {
      box(18, 17, 64, 60, 5, c);
      for (let i = 0; i < (v === 1 ? 3 : 2); i++) {
        box(24, 22 + 17 * i, 52, 15, 3, white);
        dot(50, 29 + 17 * i, 3, navy);
      }
      if (v === 7) line('M50 57V73');
    } else {
      if (v === 2) {
        box(29, 20, 42, 40, 4, c);
        face(50, 37);
      } else {
        box(12, 34, 28, 21, 8, white);
        box(41, 30, 43, 30, 8, c);
      }
      box(14, 52, 72, 14, 5, c);
    }
  } else if (k === 5) {
    if (v === 6) {
      for (let i = 0; i < 6; i++) save(50, 50, (i * Math.PI) / 3, () => oval(0, -22, 12, 17, c));
      gem(50, 50, 0.8, gold);
    } else if (v === 0 || v === 3 || v === 7) {
      oval(50, 59, 27, 27, gold);
      oval(50, 59, 17, 17, white);
      gem(50, 26, v === 3 ? 0.66 : 1, c);
      if (v === 7) for (let x of [19, 81]) dot(x, 44, 6, c);
    } else if (v === 2 || v === 5) {
      for (let x of [28, 72]) {
        ring(x, 28, 8);
        line('M' + x + ' 35v20');
        gem(x, 61, v === 2 ? 0.75 : 0.58, c);
      }
    } else {
      line('M16 17Q16 75 50 69Q84 75 84 17', navy, 6);
      if (v === 4)
        for (let i = 0; i < 8; i++) ring(50 - 34 * Math.cos(i * 0.45), 18 + 50 * Math.sin(i * 0.45), 6);
      gem(50, 65, 0.9, c);
    }
    shine(83, 29, 8, gold);
  } else if (k === 6) {
    if (v === 2 || v === 6) {
      path('M10 58H91L75 79H28Z', c);
      line('M48 17V58');
      if (v === 2) path('M43 17L13 51H43ZM54 28L79 51H54Z', white);
      else box(27, 34, 48, 23, 4, white);
      line('M8 84q10 -9 20 0t20 0t20 0t20 0', '#3aa6dc', 5);
    } else if (v === 3 || v === 7) {
      path('M12 50L7 26H18L28 43H76Q100 48 86 61L62 65 39 85H23L39 63Q9 62 12 50Z', c);
      path(v === 3 ? 'M37 43L21 19H34L66 43Z' : 'M44 41V24H22V18H77V24H56V41Z', c);
      for (let i = 0; i < 4; i++) dot(38 + i * 11, 53, 3, white);
    } else {
      box(17, 24 + (v === 0 ? 7 : 0), v === 4 ? 39 : 61, 36, 12, c);
      box(24, 36, 22, 18, 4, sky);
      if (v !== 4) box(51, 36, 20, 18, 4, sky);
      if (v === 4) box(55, 42, 27, 25, 4, gold);
      box(8, 51, 84, 22, 7, c);
      box(79, 56, 13, 7, 3, gold, navy, 2);
      wheel(27, 72);
      wheel(73, 72);
      if (v === 5) wheel(50, 72);
      if (v === 1) box(33, 18, 23, 9, 3, gold);
      line('M43 58h9', white, 3);
    }
  } else if (k === 7) {
    if (v === 0 || v === 4 || v === 7) {
      box(19, 43, 62, 37, 7, c);
      box(19, 58, 62, 9, 3, white);
      if (v !== 4) {
        line('M50 41V21', navy, 5);
        oval(50, 16, 5, 7, gold);
      }
      path(
        'M15 44Q16 27 50 30Q86 28 85 45Q78 55 70 47Q59 59 50 48Q40 57 30 48Q21 55 15 44Z',
        v === 7 ? pink : white
      );
      if (v === 4) for (let i = 0; i < 3; i++) oval(31 + i * 19, 30, 9, 9, c);
    } else if (v === 2 || v === 6) {
      path('M26 46L50 91 74 46Z', gold);
      line('M39 56l21 12 M61 56L42 70', navy, 2);
      if (v === 6) oval(50, 24, 17, 17, pink);
      oval(50, 40, 28, 22, c);
      face(50, 39);
    } else {
      if (v === 1) path('M22 49L6 31V69L22 51 M78 49L94 31V69L78 51', gold);
      if (v === 5) line('M50 50V90', navy, 7);
      oval(50, 47, 29, 29, c);
      if (v === 3) ring(50, 47, 10);
      else line('M50 47q-10 -6 1 -11q18 1 12 17Q50 72 34 54Q22 27 52 24', white, 5);
    }
  } else if (k === 8) {
    if (v % 2 === 0) {
      oval(76, 54, 16, 17, white);
      oval(76, 54, 10, 10, sky);
      box(17, 33, 57, 48, 13, c);
      oval(45, 35, 28, 7, white);
      oval(45, 36, 22, 4, v === 2 ? gold : '#885035', null);
      if (v !== 4) line('M38 22q-7 -6 0 -13 M53 22q-7 -6 0 -13');
      if (v === 6) line('M22 68H69', gold, 5);
      else face(45, 58, 1.15);
    } else {
      line('M51 43L62 12H79', navy, 5);
      path(v === 1 ? 'M19 30H81L69 87H31Z' : 'M25 26H75V79Q75 88 65 88H35Q25 88 25 79Z', c);
      if (v === 3 || v === 7) oval(30, 28, 14, 14, gold);
      box(20, 25, 60, 10, 5, white);
      face(50, 57, 1.2);
      if (v === 5 || v === 7) for (let x of [38, 50, 62]) dot(x, 76, 3, navy);
    }
  } else if (k === 9) {
    if (v < 3) {
      save(49, 53, 0.68, () => {
        box(-5, -42, 10, 53, 3, gold);
        box(-9, -54, 18, 18, 5, c);
        path(
          v === 1
            ? 'M0 -9Q32 -24 18 4L29 32H-26L-18 0Q-27 -20 0 -9Z'
            : 'M0 -12Q23 -14 18 3Q16 9 25 17C38 50 -38 50 -25 17Q-16 9 -18 3Q-24 -15 0 -12Z',
          c
        );
        if (v === 2) box(-13, 1, 26, 11, 4, white);
        else oval(0, 8, 9, 9, navy);
        line('M-10 25H10');
        line('M0 -37V25', white, 2);
      });
    } else if (v === 3 || v === 6) {
      box(14, 36, 72, 41, 6, c);
      oval(50, 35, 36, 11, white);
      line('M17 46L30 70 44 48 56 70 69 48 81 69', gold, 4);
      if (v === 3) line('M17 12L43 35 M84 12L56 35', navy, 5);
    } else {
      box(12, 24, 76, 53, 7, c);
      for (let i = 0; i < 6; i++) box(17 + i * 11, 42, 11, 29, 2, white, navy, 2);
      for (let i of [1, 2, 4, 5]) box(14 + i * 11, 42, 6, 15, 1, navy, null);
      if (v === 5) for (let x of [27, 73]) dot(x, 33, 5, navy);
      if (v === 7) box(30, 29, 39, 8, 2, gold);
    }
  } else if (k === 10) {
    if (v === 2 || v === 5) {
      box(19, 25, 62, 49, 24, c);
      box(13, 57, 74, 18, 8, v === 2 ? white : c);
      if (v === 2) ring(50, 22, 10);
      else box(54, 67, 36, 9, 4, d);
    } else if (v === 3 || v === 6) {
      path('M21 17H79L86 83H56L50 44 44 83H14Z', c);
      line('M23 28H77 M50 28V43');
      if (v === 6) line('M19 74H44 M57 74H82', white, 6);
    } else {
      path('M32 18L10 32 19 51 29 45V83H71V45L81 51 90 32 67 18Q50 32 32 18Z', c);
      if (v === 1 || v === 7) line('M50 28V81 M33 19L41 32 50 27 59 32 66 20');
      if (v === 4) for (let y of [35, 50, 65]) box(30, y, 40, 8, 0, white, null);
      if (v === 0) face(50, 49);
      if (v === 7) box(55, 42, 11, 12, 3, gold);
    }
  } else if (k === 11) {
    if (v === 1 || v === 5) {
      save(50, 48, 0.53, () => {
        path('M-15 5L-30 35 0 24 30 35 15 5', c);
        path('M-17 21Q-26 -15 0 -44Q26 -15 17 21Z', white);
        path('M-15 -20L0 -44 15 -20Z', c);
        oval(0, -2, 10, 10, v === 5 ? mint : sky);
        path('M-8 25L0 46 8 25Z', gold);
      });
    } else if (v === 2 || v === 6) {
      oval(50, 39, 23, 24, v === 2 ? sky : c);
      face(50, 36);
      oval(50, 56, 42, 15, c);
      for (let i = 0; i < 5; i++) dot(22 + i * 14, 56, 4, gold);
      if (v === 6) line('M40 74L28 86 M60 74L72 86', gold, 5);
    } else {
      oval(50, 49, 32, 32, c);
      if (v === 3 || v === 4) {
        dot(36, 35, 8, d);
        dot(64, 65, 7, d);
        dot(67, 39, 4, d);
      }
      if (v === 7 || v === 3) face(50, 47, 1.3);
      if (v === 0 || v === 4) {
        save(50, 50, -0.4, () => path('M-32 -7C-98 0 98 0 32 -7C109 16 -109 16 -32 -7Z', gold, navy, 3));
        shine(38, 32, 8);
      }
    }
    shine(85, 17, 9, gold);
    shine(12, 77, 6);
  } else {
    switch (v) {
      case 0:
        oval(50, 51, 39, 28, navy);
        for (const x of [33, 67]) {
          oval(x, 51, 13, 10, white);
          dot(x, 51, 5, navy);
        }
        break;
      case 1:
        line('M22 44A30 30 0 0 1 79 44M78 56A30 30 0 0 1 21 56', c, 11);
        path('M60 42H92L77 61ZM8 58H40L23 39Z', white);
        break;
      case 2:
        path('M11 35H65V21L90 40 65 55V46H11Z', c);
        path('M89 63H35V52L10 69 35 86V75H89Z', mint);
        break;
      case 3:
        box(24, 16, 52, 69, 7, white);
        line('M33 50H67M50 33V67', inks[0], 10);
        break;
      case 4:
        oval(50, 39, 21, 26, white);
        oval(50, 39, 13, 18, sky);
        box(19, 38, 62, 46, 9, c);
        dot(50, 56, 7, navy);
        line('M50 56V70', navy, 6);
        break;
      case 5:
        path('M15 26L50 12 85 26Q85 72 50 89Q15 72 15 26Z', sky);
        line('M31 46L46 62 70 34', navy, 8);
        break;
      case 6:
        line('M50 36Q50 10 78 15');
        oval(48, 57, 31, 31, navy);
        shine(78, 14, 15, c);
        shine(34, 45, 8);
        break;
      case 7:
        line('M58 57L83 83', navy, 15);
        oval(42, 41, 29, 29, c);
        oval(42, 41, 22, 22, sky);
        shine(34, 32, 7);
        break;
      case 8:
        // A butterfly emerging from a fan of cards.
        for (const side of [-1, 1]) {
          save(50, 48, side * 0.54, () => box(-23, -34, 46, 65, 7, white));
          line(side < 0 ? 'M50 39Q49 25 38 22' : 'M50 39Q51 25 62 22', navy, 4);
          oval(50 + side * 20, 62, 16, 15, mint);
          oval(50 + side * 23, 44, 19, 17, '#fb7993');
          dot(50 + side * 26, 42, 7, gold);
          shine(50 + side * 20, 64, 6, white);
        }
        oval(50, 56, 7, 21, navy);
        dot(50, 38, 10, navy);
        dot(47, 37, 2, white);
        dot(53, 37, 2, white);
        break;
    }
  }
}
