import * as T from './assets/table.min.js';

// Three synchronized strips. The two printed faces, cut edge, raycast and
// shadow caster share one cylindrical bend about the line held by the paw.
export function stockGeometry(w, h, d, r) {
  const rows = [];
  function cap(sign, i) {
    const a = (i * Math.PI) / 10;
    rows.push([w / 2 - r + r * Math.cos(a), sign * (h / 2 - r + r * Math.sin(a))]);
  }
  for (let j = 5; j > 0; j--) cap(-1, j);
  for (let j = 0; j <= 10; j++) rows.push([w / 2, (j / 5 - 1) * (h / 2 - r)]);
  for (let j = 1; j <= 5; j++) cap(1, j);
  function surface(edge) {
    const geo = new T.ShapeGeometry(new T.Shape());
    const points = [],
      uv = [],
      indices = [];
    const add = (x, y, z) => {
      points.push(x, y, z);
      uv.push(0.5 + x / w, 0.5 + y / h);
    };
    if (edge) {
      const outline = [...rows, ...rows.map(([x, y]) => [-x, y]).reverse()];
      for (let i = 0; i < outline.length; i++) {
        const [x, y] = outline[i],
          a = i * 2,
          b = (a + 2) % (outline.length * 2);
        add(x, y, -d / 2);
        add(x, y, d / 2);
        indices.push(a, b, b + 1, a, b + 1, a + 1);
      }
    } else
      rows.forEach(([x, y], i) => {
        add(-x, y, 0);
        add(x, y, 0);
        const a = i * 2;
        if (i) indices.push(a - 2, a - 1, a, a, a - 1, a + 1);
      });
    geo.setIndex(indices);
    geo.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geo.deleteAttribute('normal');
    geo.computeVertexNormals();
    return geo;
  }
  const edge = surface(true),
    front = surface(false),
    back = surface(false);
  const layers = [edge, front, back].map((geo, i) => {
    const { position, normal } = geo.attributes;
    return {
      position,
      normal,
      p: position.array.slice(),
      n: normal.array.slice(),
      sign: i === 2 ? -1 : 1,
      z: i === 0 ? 0 : d / 2,
    };
  });
  let last = 0;
  function bend(amount) {
    if (amount === last) return;
    last = amount;
    const k = amount / h;
    for (const { position, normal, p, n, sign, z } of layers) {
      for (let i = 0; i < p.length; i += 3) {
        const y = p[i + 1] * sign + 0.18 * h,
          depth = (p[i + 2] + z) * sign;
        const a = k * y,
          s = Math.sin(a),
          c = Math.cos(a);
        position.array[i + 1] = k ? (s / k - depth * s - 0.18 * h) * sign : p[i + 1];
        position.array[i + 2] = k ? ((1 - c) / k + depth * c) * sign - z : p[i + 2];
        normal.array[i + 1] = n[i + 1] * c - n[i + 2] * s;
        normal.array[i + 2] = n[i + 1] * s + n[i + 2] * c;
      }
      position.needsUpdate = normal.needsUpdate = true;
    }
  }
  return { edge, front, back, bend };
}
