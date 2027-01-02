import * as T from './assets/table.min.js';
import { basicLook, coats, backgrounds, frames } from './looks.js';

const pi = Math.PI,
  sides = [-1, 1],
  gold = '#ffbf46',
  cream = '#fff2d4',
  ink = '#272135',
  rose = '#ed5b66',
  jade = '#49bfa5';
const designs = {
  tunic: ['#488792', '#72acaa', gold],
  vest: ['#3d8386', '#f8eacb', '#fff3c8'],
  mantle: ['#b74669', '#37656c', '#edb954'],
  spacesuit: ['#e7f5f9', '#6fa8b5', '#a9ccdb'],
  restorer: ['#443c67', '#826999', '#f1c76c'],
  tabard: ['#b63548', '#f0d5a3', '#ffd87a'],
  'stage-hanbok': ['#2c456b', '#ce5762', '#65bda8'],
  groom: ['#24394a', '#fff5da', '#425f74'],
  'piko-coat': ['#215480', '#fff8d8', '#ffc341'],
  illuminator: ['#172f56', '#ffedbe', '#d69b41'],
  wedding: ['#fff5ed', '#ffdbcf', '#f4bf62'],
};

// All parts are authored Z up, looking along -Y. Shape coordinates are in
// each joint's own frontal plane. Flat inlays have a bevel and physical depth.
function panel(m, points, x, y, z, colour, depth = 2, bevel = 0.6) {
  const path = new T.Shape();
  points.forEach(([x, z], i) => path[i ? 'lineTo' : 'moveTo'](x, z));
  path.closePath();
  m.add(
    new T.ExtrudeGeometry(path, {
      depth,
      bevelEnabled: !!bevel,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 1,
    }),
    colour,
    x,
    y,
    z,
    pi / 2
  );
}
function star(m, x, y, z, r, c = gold, n = 5) {
  panel(
    m,
    Array.from({ length: 2 * n }, (_, i) => {
      const a = (pi * i) / n,
        d = i % 2 ? r * 0.48 : r;
      return [d * Math.sin(a), d * Math.cos(a)];
    }),
    x,
    y,
    z,
    c,
    1.4,
    0.3
  );
}
function flower(m, x, y, z, r, col = cream) {
  for (let j = 0; j < 6; j++) {
    const a = (j * pi) / 3;
    m.oval(x + Math.sin(a) * r * 0.64, y, z + Math.cos(a) * r * 0.64, r * 0.43, r * 0.29, r * 0.43, col);
  }
  m.oval(x, y - r * 0.22, z, r * 0.46, r * 0.29, r * 0.46, gold);
}
function joint(parent, x = 0, y = 0, z = 0) {
  const pivot = new T.Group();
  pivot.position.set(x, y, z);
  parent.add(pivot);
  return pivot;
}
function tailoring(m, look) {
  const type = look.clothes;
  const [cloth, lining, trim] = designs[type] || designs.tunic;
  m.oval(0, 0, 48, 51, 43, 46, cloth);
  for (const s of sides) {
    m.oval(s * 42, -17, 61, 18, 22, 23, type === 'vest' ? lining : cloth);
    if (type === 'mantle' || type === 'restorer' || type === 'illuminator') {
      m.oval(s * 38, -15, 67, 24, 26, 20, lining);
      m.slab(s * 19, -44, 55, 6, 4, 60, 2, trim, 0);
    }
  }
  m.lathe(0, 0, 74, 47, 48, 14, trim);
  m.lathe(0, 0, 79, 45, 46, 9, lining);
  m.oval(0, -44, 70, 9, 6, 9, trim);
  if (type === 'groom' || type === 'vest' || type === 'piko-coat') {
    panel(
      m,
      [
        [-24, 19],
        [0, -26],
        [24, 19],
      ],
      0,
      -44,
      54,
      lining
    );
    for (const s of sides) {
      panel(
        m,
        [
          [s * 26, 21],
          [s * 32, 4],
          [s * 19, 3],
          [s * 19, -4],
          [0, -27],
        ],
        0,
        -47,
        55,
        type === 'vest' ? cloth : trim
      );
      if (type === 'piko-coat') {
        m.slab(s * 41, -19, 78, 31, 28, 7, 3, gold);
        for (let j = 0; j < 3; j++) m.oval(s * 25, -43, 35 + j * 11, 3.6, 3, 3.6, gold);
      }
      if (type !== 'vest') m.oval(s * 8, -51, 67, 10, 4, 7, type === 'groom' ? ink : rose, 0, s * 0.1);
    }
    m.oval(0, -49, 48, 3, 3, 3, gold);
    if (type === 'groom') flower(m, 30, -45, 57, 8, rose);
  } else if (type === 'spacesuit') {
    m.slab(0, -43, 54, 44, 9, 26, 4, lining);
    m.slab(0, -48, 54, 34, 3, 17, 1, ink);
    [rose, gold, jade].forEach((c, j) => m.oval(j * 10 - 10, -50, 54, 3, 2, 3, c));
  } else if (type === 'tabard') {
    m.slab(0, -44, 52, 42, 5, 36, 3, trim);
    for (const s of sides)
      for (const t of sides) m.slab(10 * s, -48, 52 + 8 * t, 15, 3, 12, 1, s === t ? cloth : cream);
  } else if (type === 'stage-hanbok') {
    for (const s of sides) m.slab(s * 12, -46, 56, 13, 5, 47, 2, s < 0 ? lining : trim, 0);
    panel(
      m,
      [
        [-30, 14],
        [-24, 21],
        [17, -22],
        [5, -22],
      ],
      0,
      -49,
      55,
      lining
    );
    panel(
      m,
      [
        [30, 14],
        [24, 21],
        [-17, -22],
        [-5, -22],
      ],
      0,
      -51,
      55,
      trim
    );
    m.slab(0, -51, 34, 60, 6, 10, 3, gold);
  } else if (type === 'restorer') {
    m.slab(0, -46, 52, 29, 4, 24, 2, trim);
    m.slab(0, -49, 52, 22, 3, 17, 1, lining);
    star(m, 0, -52, 52, 7);
  } else if (type === 'wedding') {
    for (const s of sides)
      for (let i = 1; i <= 5; i++) m.oval(s * 7 * i, -45 + i, 54 + i * i * 0.72, 4, 3, 4, cream);
    flower(m, 0, -49, 52, 11, lining);
  } else if (type === 'illuminator') {
    flower(m, 0, -50, 56, 14, trim);
    m.oval(0, -55, 56, 6, 4, 6, rose);
  } else if (type === 'mantle') {
    m.ring(0, -47, 63, 12, 2.5, trim, pi / 2);
    m.oval(0, -49, 63, 9, 6, 9, jade);
  } else {
    for (let i = 0; i < 2; i++) m.oval(0, -45, 43 + 12 * i, 3, 2.5, 3, gold);
  }
  return cloth;
}
function millinery(m, id, frog) {
  const lift = frog ? 9 : 0;
  if (id === 'beret') {
    m.lathe(0, 0, 0, 37, 39, 8, '#564b76');
    m.oval(-6, -2, 7, 49, 38, 17, '#9881ae', 0, -0.15);
    m.oval(-12, -3, 23, 5, 5, 5, '#5b456d');
    m.oval(20, -32, 6, 6, 5, 6, gold);
  } else if (id === 'flower') {
    m.oval(30, -28, 3, 17, 5, 7, jade, 0, 0.65);
    m.oval(51, -26, -6, 8, 5, 13, '#2f9369', 0, -0.7);
    flower(m, 46, -36, 10, 19);
  } else if (id === 'crown') {
    m.lathe(0, -2, 5, 36, 32, 17, '#e9952b');
    panel(
      m,
      [
        [-32, -3],
        [-39, 25],
        [-18, 14],
        [0, 38],
        [18, 14],
        [39, 25],
        [32, -3],
      ],
      0,
      -31,
      0,
      gold,
      5,
      1.4
    );
    for (const s of sides) m.oval(s * 39, -33, 25, 4, 4, 4, cream);
    m.oval(0, -33, 38, 5, 5, 5, cream);
    m.slab(0, -35, 0, 68, 7, 7, 3, '#ffdf78');
    m.oval(0, -38, 13, 8, 5, 10, '#167e99');
  } else if (id === 'piko-hat') {
    m.lathe(0, 0, 0, 46, 46, 6, '#30264c');
    m.lathe(0, 0, 22, 36, 32, 43, '#48406e');
    m.lathe(0, 0, 12, 35, 34, 12, rose);
    m.slab(18, -33, 19, 18, 5, 24, 2, cream, 0, -0.3);
    star(m, 18, -37, 19, 6, rose, 4);
  } else if (id === 'piko-angler') {
    m.lathe(0, 0, 0, 47, 53, 7, '#ffcf66');
    m.lathe(0, 0, 13, 30, 37, 24, '#f4af30');
    m.lathe(0, 0, 8, 36, 38, 8, '#1fb09c');
    m.lathe(43, -21, -14, 1, 1, 31, ink);
    m.oval(43, -21, -29, 6, 5, 10, cream);
    m.lathe(43, -21, -30, 6.4, 6.4, 7, rose);
  } else if (id === 'stack-cap') {
    m.oval(0, 0, 3, 42, 37, 18, '#156965');
    m.oval(0, -32, 0, 43, 28, 5, '#174f67');
    for (let j = 0; j < 4; j++)
      m.slab(-16 + j * 11, -37, 9 + (j === 1 ? 10 : 0), 11, 7, 11, 1.1, j === 1 ? gold : jade);
  } else if (id === 'block-crown') {
    m.slab(0, -27, 1, 74, 14, 10, 3, gold);
    for (const [x, z] of [
      [-18, 12],
      [0, 12],
      [18, 12],
      [0, 30],
    ]) {
      m.slab(x, -32, z, 18, 12, 18, 1, gold);
      m.slab(x, -39, z, 13, 3, 13, 1, '#298da0');
    }
  } else if (id === 'bascinet') {
    m.oval(0, 1, -16, 65, 52, 40, '#718699');
    m.lathe(0, 1, 14, 3, 49, 32, '#a8c0c7');
    m.slab(0, -48, frog ? 2 : -9, 96, 11, 14, 5, '#475a70');
    for (let i = -3; i <= 3; i++) m.oval(i * 13, -54, frog ? 2 : -9, 2.5, 2.5, 2.5, gold);
    for (const s of sides) m.oval(s * 58, -12, -41, 10, 28, 33, '#7e9aa7');
  } else if (id === 'helmet') {
    m.ring(0, -7, -46 - lift, 70, 6, '#e6faff', pi / 2);
    for (const s of sides) {
      m.oval(s * 67, 0, -44 - lift, 12, 23, 22, '#6595a8');
      m.oval(s * 69, -16, -44 - lift, 9, 8, 14, gold);
    }
    m.oval(-22, -42, 9, 15, 5, 4, cream, 0, -0.38);
  } else if (id === 'veil') {
    m.oval(0, 29, -45, 76, 22, 81, '#d5eaf4');
    for (let j = -3; j <= 3; j++) flower(m, 14 * j, -34, 4 - j * j, 9, j % 2 ? cream : '#ffdbcc');
    for (const s of sides) m.oval(s * 57, 4, -48, 14, 19, 58, '#fff7f6');
  } else if (id === 'brush') {
    // Painter's brush tucked behind the ear.
    m.oval(48, -23, 1, 3.8, 4, 35, '#286877', 0, 0.53);
    m.oval(61, -23, 24, 5.5, 6, 8, gold, 0, 0.53);
    m.oval(69, -23, 35, 7, 7, 14, '#ec7065', 0, 0.5);
  } else if (id === 'stage-pin') {
    m.slab(0, 0, 7, 112, 7, 6, 2, '#233e58', 0, -0.12);
    flower(m, 41, -26, 14, 16, '#bb5264');
    m.oval(45, -34, 13, 7, 5, 7, jade);
    for (let j = 0; j < 3; j++) m.slab(61 + j * 3, -30, -18, 3, 4, 52 - 5 * j, 1, rose);
  } else if (id === 'solar-circlet' || id === 'seer-diadem' || id === 'quiet-chaos') {
    const silver = id === 'quiet-chaos',
      rim = silver ? '#dfdaff' : '#f2bc57';
    m.ring(0, 0, -1, 36, 3, rim);
    for (let j = -3; j <= 3; j++) m.oval(j * 12, -37 + j * j, 1 + j * j, 4, 4, 4, rim);
    if (id === 'solar-circlet') {
      flower(m, 0, -42, 12, 19, gold);
      m.oval(0, -50, 12, 7, 4, 7, '#e77c54');
    } else if (silver) {
      m.oval(-4, -43, 11, 8, 5, 12, '#ad8de2');
      m.ring(21, -39, 16, 10, 3, cream, pi / 2);
      star(m, 19, -43, 16, 6, '#bfabe8', 4);
    } else {
      panel(
        m,
        [
          [-23, 0],
          [0, 17],
          [23, 0],
          [0, -12],
        ],
        0,
        -39,
        9,
        rim
      );
      m.oval(0, -44, 10, 12, 6, 10, '#226664');
      m.oval(0, -48, 10, 5, 4, 7, '#abedcd');
    }
  }
}
function companion(m, id) {
  if (id === 'piko-whale') {
    m.oval(0, 0, 0, 19, 15, 15, '#9383ed');
    m.oval(1, -9, -5, 14, 7, 8, cream);
    for (const s of sides) {
      m.oval(s * 8, -14, 2, 2.4, 2, 3, ink);
      m.oval(19 + s * 6, 2, 8, 8, 6, 4, '#756acc', 0, -s * 0.65);
    }
    star(m, -10, -11, 11, 6);
  } else if (id === 'piko-fan') {
    for (let j = -1; j <= 1; j++) {
      m.slab(j * 10, -j, 0, 19, 3, 27, 2, [rose, jade, cream][j + 1], 0, j * 0.48);
      star(m, j * 11, -j - 2, 4, 4, j === 1 ? rose : cream, 4);
    }
  } else if (id === 'tiny-guardian') {
    m.oval(0, 0, -5, 12, 10, 13, cream);
    m.oval(0, 0, 6, 15, 12, 12, '#fff8eb');
    for (const s of sides) {
      m.oval(s * 7, 1, 18, 4, 5, 12, cream, 0, s * 0.16);
      m.oval(s * 6, -11, 7, 2, 2, 3, ink);
    }
    m.oval(0, -12, 3, 2, 2, 2, rose);
  } else if (id === 'shoulder-dragon') {
    m.ring(2, 0, -6, 10, 5, '#227662', pi / 2);
    m.oval(0, 0, 7, 15, 13, 13, '#30947c');
    for (const s of sides) {
      m.oval(s * 8, -10, 7, 3, 3, 3, gold);
      m.oval(s * 9, 0, 19, 3, 4, 8, gold, 0, s * 0.32);
      panel(
        m,
        [
          [0, 0],
          [s * 17, 18],
          [s * 14, 0],
          [s * 7, -4],
        ],
        s * 9,
        4,
        -4,
        jade
      );
    }
    m.oval(0, -12, 2, 9, 5, 6, jade);
  } else if (id === 'mini-block') {
    for (const [x, z] of [
      [-12, 0],
      [0, 0],
      [12, 0],
      [0, 12],
    ])
      m.slab(x, 0, z, 11, 11, 11, 1.8, x === 0 && z ? gold : '#39aeba');
  } else if (id === 'spectral-quill') {
    m.oval(0, 0, 7, 8, 5, 21, '#91e8d0', 0, 0.48);
    m.oval(-3, -4, 0, 1.6, 2, 29, cream, 0, 0.48);
    star(m, 12, -6, 22, 6, cream, 4);
  } else if (id === 'sun-crystal') {
    star(m, 0, 1, 0, 23, gold, 8);
    m.ring(0, -2, 0, 13, 3, cream, pi / 2);
    panel(
      m,
      [
        [0, 17],
        [10, 0],
        [0, -16],
        [-10, 0],
      ],
      0,
      -5,
      0,
      '#72dace',
      5,
      1.5
    );
  }
}

// Six performances share the same skull, coat, ears, muzzle and fittings.
// Only build the moving expression parts a seat is actually using.
function features(root, look, face, build) {
  const frog = look.animal === 'frog',
    night = look.animal === 'black-cat';
  const ex = frog ? 27 : 24,
    ez = frog ? 27 : 3;
  const detail = night ? '#ffcc76' : ink;
  const eyes = joint(root, 0, -49, ez);
  const e = build(eyes, 32, true);
  const mouth = joint(root, 0, -55, frog ? -8 : -24);
  const lip = build(mouth, 30, true),
    m = build(root, 34, true);
  const tears = face === 4 ? joint(root, 0, -54, ez) : null;
  function smile(m, x, y, z, w, h, col, d) {
    const points = [];
    for (const side of sides) {
      for (let j = -6; j <= 6; j++) {
        const t = (side * j) / 6;
        points.push([t * w, h * (1 - t * t) + side * d]);
      }
      points.push([side * (w + d * 0.67), 0]);
    }
    panel(m, points, x, y, z, col, 2, 0.45);
  }
  for (const s of sides) {
    const x = s * ex;
    if (face === 0) smile(e, x, -2, 0, 10, 7, night ? cream : ink, 3.6);
    else if (face === 1) {
      panel(
        e,
        [
          [-12, 3],
          [-11, 8],
          [-6, 11],
          [0, 7],
          [6, 11],
          [11, 8],
          [12, 3],
          [10, -2],
          [0, -12],
          [-10, -2],
        ],
        x,
        -4,
        0,
        '#f52454',
        3,
        1
      );
      e.oval(x - 6, -9, 6, 2.6, 1.6, 2.1, '#fff1cd');
    } else if (face === 5) {
      e.slab(x, -10, 0, ex * 1.8, 5, 23, 5, '#18263d');
      e.slab(x - 4, -14, 1, 4, 2, 14, 1, '#92dfeb', 0, 0.45);
    } else {
      if (frog || night || face === 2 || face === 4)
        e.oval(x, 0, 0, face === 2 ? 13 : 11, 6, face === 2 ? 15 : 13, night ? gold : cream);
      e.oval(
        x,
        night || frog ? -4 : 1,
        0,
        night ? 4.8 : face === 2 ? 5 : 7.7,
        night || frog ? 5 : 10,
        face === 3 ? 7 : 10,
        ink
      );
      e.oval(x - 2, -9, 4, 3, 2, 3, cream);
      if (face === 3 || face === 4 || face === 2) {
        e.oval(x, -6, face === 2 ? 18 : 12, 14, 3.5, 3.4, detail, 0, s * (face === 3 ? -0.46 : 0.42));
      }
    }
    if (tears) {
      const d = build(tears);
      d.slab(x, -4, -18, 11, 5, 33, 2, '#2abafc');
      d.oval(x, -4, -32, 6, 4, 8, '#54deff');
      d.slab(x - 2, -8, -21, 2, 1, 18, 0, cream);
      d.finish(false);
    }
    if (look.face === 'stars') star(m, s * 42, -44, -11, 8);
    if (face !== 5 && (look.face === 'glasses' || (s > 0 && look.face === 'monocle'))) {
      const metal = look.face === 'monocle';
      m.ring(x, -58, ez, metal ? 17 : 16, 2.55, metal ? gold : night ? cream : '#2c3846', pi / 2);
      m.oval(x - 8, -60, ez + 10, 4, 1.8, 1.4, cream, 0, 0.7);
      if (metal) for (let j = 0; j < 7; j++) m.oval(x + 18 + j * 0.7, -56 + j, ez - j * 5, 1.7, 2, 2, gold);
      else m.slab(x + s * 16, -35, ez, 3, 46, 3, 1, night ? cream : ink);
    }
  }
  if (face === 5) e.slab(0, -10, 7, ex * 4.1, 5, 6, 2, ink);
  else if (look.face === 'glasses') m.slab(0, -58, ez, ex * 2 - 31, 4, 4, 1, night ? cream : ink);
  if (face === 0 || face === 1 || face === 2 || face === 4) {
    const w = face === 2 ? 9 : face === 4 ? 14 : 18;
    lip.oval(0, 0, 0, w, 5, face === 2 ? 12 : 11, ink);
    if (face !== 2) lip.oval(0, -4, -4, w * 0.69, 3, 5.3, '#ff6e86');
    if (face === 0) lip.slab(0, -5, 5, 24, 3, 4, 1, cream);
  } else if (face === 3) smile(lip, 0, 0, -2, 13, 7, night ? cream : ink, 3.5);
  else if (frog || face === 5) smile(lip, 0, 0, 0, face === 5 ? 18 : 25, -8, night ? cream : ink, 2.8);
  else for (const s of sides) smile(lip, s * 6, 0, 1, 6, -3, night ? cream : ink, 1.8);
  m.finish(false);
  e.finish(false);
  lip.finish(false);
  return { root, eyes, mouth, tears, face };
}

export function actor(g, o, build, dispose) {
  const look = o.look || basicLook(o.seat ?? 0, o.bot, o.style);
  const animal = look.animal || 'fox',
    fur = look.color || coats[animal];
  const frog = animal === 'frog',
    night = animal === 'black-cat',
    fox = animal === 'fox',
    rabbit = animal === 'rabbit';
  const rig = { paws: [], sleeves: [], leaves: [], ears: [], look };
  const torso = joint(g);
  if (o.bust) {
    torso.scale.z = 0.69;
    torso.position.z = 31;
  }
  const body = build(torso, 23, true);
  const cloth = tailoring(body, look);
  body.oval(0, -2, 88, 32, 30, 26, fur);
  if (o.shopkeeper) for (const s of sides) body.oval(10 * s, -51, 70, 14, 8, 10, rose, 0, 0.3 * s);
  body.finish();
  const head = (rig.head = joint(g, 0, 0, 78));
  const skull = joint(head, 0, 0, 49);
  const m = build(skull, 29, true, 'toy');
  m.oval(0, 0, 0, 62, 50, frog ? 46 : 52, fur);
  if (o.bot) {
    // The wind-up key remains outside the silhouette of high hats.
    m.oval(-56, 14, 41, 3, 4, 22, '#dda341', 0, -0.46);
    for (const s of sides) m.ring(-65 + s * 7, 14, 60, 7, 3, gold, pi / 2);
  }
  if (frog) {
    for (const s of sides) {
      m.oval(s * 27, -15, 26, 26, 35, 26, fur);
      m.oval(s * 10, -49, 1, 3, 2, 2.4, '#437755');
      m.oval(s * 45, -34, 5, 4, 4, 3, '#abde77');
    }
    m.oval(0, -31, -19, 45, 16, 20, '#c2eb91');
  } else {
    for (const s of sides) {
      if (look.hat !== 'helmet' && look.hat !== 'bascinet') {
        const ear = joint(skull, s * (rabbit ? 34 : 38), 1, 29);
        rig.ears.push(ear);
        const a = build(ear, 26, true, 'toy');
        if (rabbit) {
          a.oval(0, 0, 25, 15, 14, 38, fur);
          a.oval(0, -10, 27, 8, 6, 28, '#f89d9a');
        } else {
          const r = fox ? 46 : 37;
          panel(
            a,
            [
              [-s * 27, 0],
              [s * 13, r],
              [s * 17, -16],
            ],
            0,
            3,
            0,
            fur,
            17,
            3
          );
          panel(
            a,
            [
              [-s * 14, 0],
              [s * 10, r - 10],
              [s * 11, 0],
            ],
            0,
            -17,
            0,
            night ? '#905777' : '#ffad99',
            2
          );
        }
        a.finish();
      }
      if (fox) m.oval(s * 21, -37, -13, 29, 14, 15, cream, 0, -s * 0.4);
      else if (animal === 'cat') m.oval(s * 19, -29, 31, 4, 8, 11, '#dc7539', 0, -s * 0.4);
      m.oval(s * 9, -46, -16, 15, 7, 10, night ? '#536176' : cream);
      if (!rabbit)
        for (const t of sides)
          m.oval(
            s * 44,
            -43,
            -18 + t * 4,
            13,
            1.35,
            1.35,
            night ? '#cee3e0' : fox ? cream : '#995434',
            0,
            -s * t * 0.15
          );
    }
    m.oval(0, -53, -12, 7, 4, 5, fox ? ink : '#e87d84');
  }
  for (const s of sides) m.oval(40 * s, -36, -9, 9, 8, 5, night ? '#bf7384' : '#f38779');
  m.finish();
  if (look.hat && look.hat !== 'none') {
    rig.hat = joint(skull, 0, 0, frog ? 51 : 45);
    const hat = build(rig.hat, 44, true);
    millinery(hat, look.hat, frog);
    hat.finish();
  }
  if (look.accessory && look.accessory !== 'none') {
    const side = ['shoulder-dragon', 'spectral-quill', 'sun-crystal'].includes(look.accessory) ? -1 : 1;
    rig.pet = joint(g, side * 62, -41, 88);
    const pet = build(rig.pet, 32, true);
    companion(pet, look.accessory);
    pet.finish();
  }
  attachPaws(g, rig, build, cloth, fur, o.bust);
  const base = features(joint(skull), look, o.preview ?? -1, build);
  let extra;
  rig.setFace = (id) => {
    if (id === base.face) {
      base.root.visible = true;
      if (extra) extra.root.visible = false;
      return base;
    }
    if (extra?.face !== id) {
      if (extra) dispose(extra.root);
      extra = features(joint(skull), look, id, build);
    }
    base.root.visible = false;
    extra.root.visible = true;
    return extra;
  };
  return rig;
}

// A little stage for the seat's own character. +Z in the rig points
// towards the top of the dial. Keep the sculpt shallow for grazing views.
export function portrait(g, o, build, dispose) {
  const dial = o.kind === 'reaction',
    choosing = dial && o.face < 6;
  const look = o.look || basicLook(o.seat ?? 0, o.bot, o.style);
  const m = build(g, 56, true);
  const ground = backgrounds[look.background];
  const trim = frames[look.frame];
  if (dial) {
    const paint = ['#ffad34', '#ef6b9e', '#7e68c9', '#f65b45', '#4da4e8', '#14b798', '#2b808e'][o.face];
    m.lathe(0, 0, 0, 31, 32, 8, '#bc6131');
    m.lathe(0, 0, 4, 30, 31, 4, (!choosing && ground) || paint);
    m.ring(0, 0, 6, 29, 2.5, choosing ? cream : gold);
    if (!choosing) {
      m.oval(22, 20, 9, 12, 10, 4, cream);
      m.oval(15, 13, 9, 4, 4, 3, cream);
      for (let i = -1; i <= 1; i++) m.oval(22 + 5 * i, 20, 13, 1.65, 1.65, 1, ink);
    }
  } else if (ground) {
    m.lathe(0, 0, 2, 15, 16, 2, ground);
  }
  if (!choosing && trim) {
    const r = dial ? 27 : 16;
    m.ring(0, 0, dial ? 6 : 3, r, 1.35, trim);
    const pieces = look.frame === 'tetromino';
    if (pieces || look.frame === 'rose-window')
      for (let i = 0; i < 12; i++) {
        const a = (i * pi) / 6;
        m.slab(
          Math.cos(a) * r,
          Math.sin(a) * r,
          dial ? 7 : 4,
          pieces ? 3 : 2,
          pieces ? 3 : 2,
          1.6,
          0.3,
          [gold, rose, cream, jade][i % 4],
          0,
          a
        );
      }
  }
  m.finish(false);
  const size = (dial ? 0.327 : 0.175) * (look.hat === 'piko-hat' || look.hat === 'bascinet' ? 0.92 : 1);
  const figurine = joint(g, 0, -size * 125, dial ? 9 : 5);
  figurine.rotation.x = -pi / 2;
  figurine.scale.set(size, size * 0.55, size);
  const small = (parent, gloss, simplify, coating) => build(parent, gloss, true, coating, true);
  const rig = actor(
    figurine,
    { look, bot: o.bot, bust: true, preview: choosing ? o.face : -1 },
    small,
    dispose
  );
  g.userData.portrait = { rig, figurine };
}

export function forepaws(look, build) {
  const g = new T.Group();
  const rig = (g.userData.rig = { paws: [], look });
  attachPaws(g, rig, build, (designs[look.clothes] || designs.tunic)[0], look.color || coats[look.animal]);
  return g;
}
function attachPaws(g, rig, build, cloth, fur, bust = false) {
  const animal = rig.look.animal,
    rabbit = animal === 'rabbit',
    night = animal === 'black-cat';
  for (const s of sides) {
    if (rig.sleeves) {
      const sleeve = joint(g, s * 42, -17, bust ? 75 : 61);
      const arm = build(sleeve, 20, true);
      arm.lathe(0, 0, 0.5, 14, 17, 1, cloth);
      arm.finish();
      rig.sleeves.push(sleeve);
    }
    const paw = joint(g, s * 42, -34, 41);
    const hand = build(paw, 29, true);
    hand.oval(s * 2, -9, -1, 18, 17, 20, cloth);
    hand.oval(s * 2, -18, -1, 15, 19, 16, fur);
    hand.oval(s * 2, -34, 1, 8, 4, 7, night ? '#bd7e90' : '#ffa58a');
    if (rabbit || night || animal === 'cat')
      for (let i = -1; i <= 1; i++) hand.oval(s * 2 + i * 6, -33, 10, 2, 2, 2, '#fba49e');

    if (!rig.sleeves) {
      hand.oval(s * 2, 9, -1, 17, 25, 16, cloth);
      hand.lathe(s * 2, 330, -1, 29, 12, 624, cloth, pi / 2);
      hand.oval(s * 2, -23, 4, 19, 19, 17, fur);
      hand.ring(s * 2, 21, -1, 15, 3.3, gold, pi / 2);
      for (let i = 0; i < 3; i++) hand.ring(s * 2, 32 + i * 9, -1, 13 + i * 0.4, 1.55, cream, pi / 2);
      hand.oval(s * 2, 12, 14, 6, 7, 3, gold);
      for (let i = -1; i <= 1; i++) {
        hand.oval(s * 2 + i * 11, -34 + Math.abs(i) * 2, 10, 7, 11, 9, fur);
        hand.oval(s * 2 + i * 11, -38 + Math.abs(i) * 2, 16, 3, 4, 2, cream);
      }
      hand.ring(s * 2, 0, -1, 16, 2.4, cream, pi / 2);
    }
    hand.finish();
    if (!bust) {
      const thumb = (paw.userData.thumb = joint(paw));
      const finger = build(thumb, 28, true);
      finger.oval(0, 0, 0, 7.5, 8, 11, fur);
      finger.finish();
      thumb.visible = false;
    }
    rig.paws.push(paw);
  }
}
