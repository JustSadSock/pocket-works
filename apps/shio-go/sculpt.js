// Units are distances between intersections. Z is the height above the grid.
const tau = Math.PI * 2;
const models = new Map();
function geometry(type) {
  if (models.has(type)) return models.get(type);
  const triangles = [];
  function quad(a, b, c, d, finish = 0) {
    triangles.push([a, b, c, finish], [c, d, a, finish]);
  }
  function vertex(r, z, t) {
    return [r * Math.cos(t), r * Math.sin(t), z];
  }
  function revolve(rows, n = 72) {
    for (let j = 1; j < rows.length; j++) {
      const [r, z] = rows[j - 1],
        [R, Z, f = 0] = rows[j];
      for (let k = 0; k < n; k++) {
        const a = (tau * k) / n,
          b = (tau * (k + 1)) / n;
        quad(vertex(r, z, a), vertex(r, z, b), vertex(R, Z, b), vertex(R, Z, a), f);
      }
    }
  }
  if (type === 1) {
    revolve([
      [0.115, 0],
      [0.235, 0.017],
      [0.32, 0.049],
      [0.392, 0.092],
      [0.427, 0.14],
      [0.434, 0.169],
      [0.429, 0.203],
      [0.409, 0.242],
      [0.365, 0.281],
      [0.295, 0.316],
      [0.185, 0.344],
      [0.085, 0.357],
      [0, 0.36],
    ]);
  } else if (type === 0) {
    revolve([
      [0.36, 0],
      [0.41, 0.023],
      [0.41, 0.063],
      [0.411, 0.081, 1],
      [0.38, 0.103],
      [0.348, 0.126],
      [0.297, 0.39],
      [0.31, 0.412],
      [0.382, 0.447],
      [0.39, 0.467, 1],
      [0.39, 0.505],
      [0.377, 0.52],
      [0.264, 0.52],
      [0.25, 0.5],
      [0.25, 0.411, 2],
      [0.216, 0.405, 2],
      [0.211, 0.418],
      [0, 0.418],
    ]);
    for (let k = 0; k < 8; k++) {
      for (let j = 0; j < 5; j++) {
        const a = (k * tau) / 8 - 0.222 + j * 0.0888,
          b = a + 0.0888;
        for (const [r, R, z, Z] of [
          [0.39, 0.39, 0.51, 0.602],
          [0.39, 0.375, 0.602, 0.622],
          [0.375, 0.274, 0.622, 0.622],
          [0.274, 0.26, 0.622, 0.604],
          [0.26, 0.26, 0.604, 0.51],
        ])
          quad(vertex(r, z, a), vertex(r, z, b), vertex(R, Z, b), vertex(R, Z, a));
      }
      for (const t of [(k * tau) / 8 - 0.222, (k * tau) / 8 + 0.222])
        quad(vertex(0.26, 0.51, t), vertex(0.39, 0.51, t), vertex(0.379, 0.62, t), vertex(0.27, 0.62, t));
    }
    for (let i = 0; i < 4; i++) {
      const t = (i * tau) / 4;
      const slit = (u, h) => {
        const r = 0.352 - 0.19 * (h - 0.126);
        return [Math.cos(t) * r - u * Math.sin(t), Math.sin(t) * r + u * Math.cos(t), h];
      };
      quad(slit(-0.034, 0.18), slit(0.034, 0.18), slit(0.034, 0.297), slit(-0.034, 0.297), 2);
      quad(slit(-0.034, 0.297), slit(0.034, 0.297), slit(0.012, 0.326), slit(-0.012, 0.326), 2);
    }
  } else {
    revolve(
      [
        [0.31, 0],
        [0.421, 0.15],
        [0.421, 0.176],
        [0.421, 0.2],
      ],
      10,
    );
    for (let j = 0; j < 10; j++) {
      const t = (j * tau) / 10,
        next = t + tau / 10,
        half = t + tau / 20;
      const a = vertex(0.421, 0.2, t),
        b = vertex(0.421, 0.2, next),
        c = vertex(0.315, 0.309, half),
        d = vertex(0.219, 0.38, t),
        e = vertex(0.219, 0.38, next);
      triangles.push([a, b, c, 0], [a, c, d, 3], [c, b, e, 3], [c, e, d, 0], [d, e, [0, 0, 0.38], 0]);
    }
  }
  models.set(type, triangles);
  return triangles;
}
const unit = (v) => {
  const len = Math.hypot(...v) || 1;
  return v.map((x) => x / len);
};
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// Rasterize one pair at the camera angle and reuse for all identical pieces.
// Depth testing keeps the merlons, crown and inset visible at their true heights.
let cacheKey, cache;
export function pieces(opt, res) {
  const { yaw, pitch, sun, pieces: type } = opt;
  const key = [opt.theme, yaw, pitch, sun, type, opt.towerHeight, res, opt.moving].join('/');
  if (key === cacheKey) return cache;
  // Resolve a 2x2 coverage mask per sprite pixel once per view, not per stone.
  const output = res;
  if (!opt.moving) res *= 2;
  const a = (yaw * tau) / 360,
    t = (pitch * tau) / 360,
    l = (sun * tau) / 360;
  const co = Math.cos(a),
    si = Math.sin(a),
    ct = Math.cos(t),
    st = Math.sin(t);
  const screen = ([x, y, z]) => {
    z *= opt.towerHeight ?? 1;
    const X = x * co - y * si,
      Y = x * si + y * co;
    return [(1 + X) * res, (1 + Y * ct - z * st) * res, Y * st + z * ct];
  };
  const size = res * 2,
    depth = new Float32Array(size * size).fill(-10);
  const canvases = [0, 1].map(() => {
    const el = document.createElement('canvas');
    el.width = el.height = size;
    return el;
  });
  const [black, white] = canvases.map((el) => el.getContext('2d').createImageData(size, size));
  const light = unit([Math.cos(l), Math.sin(l), 1.42]),
    eye = [0, st, ct];
  const half = unit([light[0], light[1] + st, light[2] + ct]);
  const rim = unit([-0.32, -0.86 + st, ct + 0.36]);
  const reflected = [
    [-3, 6, 7],
    [17, 10, -2],
    [19, 6, -5],
    [13, 12, 10],
    [5, 1, -3],
    [18, 0, -5],
    [18, 11, -1],
    [-4, 13, 9],
    [2, 4, 8],
  ][opt.theme] ?? [0, 0, 0];
  const points = new Map();
  const get = (p) => {
    if (!points.has(p)) points.set(p, screen(p));
    return points.get(p);
  };
  for (const [A, B, C, finish] of geometry(type)) {
    const [x, y, z] = get(A),
      [bx, by, bz] = get(B),
      [cx, cy, cz] = get(C);
    const u = bx - x,
      v = by - y,
      h = bz - z,
      U = cx - x,
      V = cy - y,
      H = cz - z,
      D = u * V - U * v;
    if (Math.abs(D) < 0.001) continue;
    const face = unit([(v * H - h * V) * res, (h * U - u * H) * res, D]);
    if (face[2] < 0) for (let k = 0; k < 3; k++) face[k] *= -1;
    const normal = [face[0], face[1] * ct + face[2] * st, face[2] * ct - face[1] * st];
    const x0 = Math.max(0, Math.floor(Math.min(x, bx, cx))),
      x1 = Math.min(size, Math.ceil(Math.max(x, bx, cx))),
      y0 = Math.max(0, Math.floor(Math.min(y, by, cy))),
      y1 = Math.min(size, Math.ceil(Math.max(y, by, cy)));
    for (let j = y0; j < y1; j++)
      for (let i = x0; i < x1; i++) {
        const dx = i + 0.5 - x,
          dy = j + 0.5 - y,
          r = (dx * V - dy * U) / D,
          s = (u * dy - v * dx) / D;
        if (r < -0.00001 || s < -0.00001 || r + s > 1.00001) continue;
        const index = j * size + i,
          d = z + h * r + H * s;
        if (d < depth[index]) continue;
        depth[index] = d;
        const X = (i + 0.5) / res - 1,
          Y = ((j + 0.5) / res - 1) * ct + d * st,
          Z = d * ct - ((j + 0.5) / res - 1) * st;
        let N = normal;
        if (type === 1) N = unit([X, Y, (Z - 0.169) * 5.1]);
        const lit = Math.max(0, dot(N, light)),
          edge = 1 - Math.abs(dot(N, eye));
        const spec = Math.pow(Math.max(0, dot(N, half)), type === 1 ? 19 : 36);
        const soft = Math.pow(Math.max(0, dot(N, rim)), 24);
        const occlusion = type === 0 && Z > 0.39 && Z < 0.426 && X * X + Y * Y < 0.058 ? 0.78 : 1;
        const k = (0.6 + 0.45 * lit + 0.063 * N[2]) * occlusion;
        let b = 10 + lit * 18 + edge ** 3 * 21 + spec * 103 + soft * 39 + N[2] * 5,
          w = 224 * k + spec * 25 + soft * 10;
        if (type === 0) b += 15;
        if (finish === 3) {
          b += 43;
          w -= 50;
        }
        if (finish === 2) {
          w = 43;
          b = 7;
        }
        // Grazing reflections of the table, strongest near the foot of the piece.
        const bounce = Math.max(0, 1 - Z / 0.46) * (0.16 + 0.84 * edge * edge);
        const off = index * 4;
        for (let channel = 0; channel < 3; channel++) {
          const brass = (channel === 0 ? 208 : channel === 1 ? 167 : 102) * k;
          black.data[off + channel] = finish === 1 ? brass : b + channel * 3 + reflected[channel] * bounce;
          white.data[off + channel] =
            finish === 1
              ? brass
              : w - (channel === 2 ? 16 : channel * 5) + reflected[channel] * bounce * 0.72;
        }
        white.data[off + 3] = black.data[off + 3] = 255;
      }
  }
  canvases.forEach((el, i) => el.getContext('2d').putImageData(i ? white : black, 0, 0));
  cacheKey = key;
  cache =
    res === output
      ? canvases
      : canvases.map((src) => {
          const dest = document.createElement('canvas');
          dest.width = dest.height = output * 2;
          const ctx = dest.getContext('2d');
          ctx.imageSmoothingEnabled = true;
          ctx.drawImage(src, 0, 0, dest.width, dest.height);
          return dest;
        });
  return cache;
}
