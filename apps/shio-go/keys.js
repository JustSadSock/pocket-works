import * as T from './three.min.js';

// Both the colour and the recessed strokes are sampled in object space.
// DOM buttons retain their accessible names, focus order and input handling.
function texture(canvas, colour = true) {
  const t = new T.CanvasTexture(canvas);
  if (colour) t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
export function legend(button) {
  const disk = button.querySelector('.disk');
  return {
    text: button.textContent.trim(),
    icon: button.offsetWidth >= 125 ? button.querySelector('svg path')?.getAttribute('d') : null,
    stone: disk ? (disk.classList.contains('c1') ? 1 : 2) : 0,
  };
}
function inscribe(face, bump, label, primary, foot, light) {
  const { width: w, height: h } = face.canvas;
  const { stone, icon } = label;
  const uppercase = primary && !label.text.includes('×');
  const text = uppercase ? label.text.toLocaleUpperCase('ru') : label.text;
  const margin = primary ? h * 0.75 : h * 0.212;
  const badge = stone ? h * 0.34 : icon && w / h > 1.96 ? h * 0.233 : 0;
  const gap = badge ? h * 0.115 : 0;
  let size = h * (uppercase ? 0.309 : primary ? 0.32 : foot ? (badge ? 0.245 : 0.287) : 0.336);
  function measure() {
    face.font = 'bold ' + size + 'px "Palatino Linotype",Palatino,"Book Antiqua",Georgia,serif';
    if ('letterSpacing' in face) face.letterSpacing = size * (uppercase ? 0.07 : 0.012) + 'px';
    return face.measureText(text);
  }
  const maxWidth = w - 2 * margin - badge - gap;
  let box = measure();
  if (box.actualBoundingBoxRight + box.actualBoundingBoxLeft > maxWidth) {
    size *= maxWidth / (box.actualBoundingBoxRight + box.actualBoundingBoxLeft);
    box = measure();
  }
  // Alphabetic baselines and line-height both leave visible drift on Cyrillic.
  const left = (w - box.actualBoundingBoxLeft - box.actualBoundingBoxRight - badge - gap) / 2;
  const tx = left + badge + gap + box.actualBoundingBoxLeft;
  const ty = h * 0.49 + (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2;
  const ink = light ? '#372113' : '#fff0ce';
  function imprint(ctx, dy, colour) {
    ctx.save();
    ctx.translate(0, dy);
    ctx.font = face.font;
    if ('letterSpacing' in ctx) ctx.letterSpacing = face.letterSpacing;
    ctx.fillStyle = ctx.strokeStyle = colour;
    ctx.fillText(text, tx, ty);
    if (icon && badge) {
      ctx.translate(left, (h - badge) / 2);
      ctx.scale(badge / 24, badge / 24);
      ctx.lineWidth = 1.95;
      ctx.lineJoin = 'round';
      ctx.stroke(new Path2D(icon));
    }
    ctx.restore();
  }
  imprint(face, h * 0.018, '#fff0bc98');
  imprint(face, -h * 0.014, '#180b05b3');
  imprint(face, 0, ink);
  imprint(bump, 0, '#121212');
  if (stone) {
    const x = left + badge / 2,
      y = h * 0.49,
      r = badge / 2;
    const g = face.createRadialGradient(x - r * 0.35, y - r * 0.52, 0.01, x, y, r);
    g.addColorStop(0, stone === 1 ? '#6b6868' : '#fffdf4');
    g.addColorStop(1, stone === 1 ? '#111217' : '#ddcfba');
    for (const ctx of [face, bump]) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.lineWidth = h * 0.021;
      ctx.strokeStyle = ctx === face ? '#533c23' : '#181818';
      ctx.stroke();
      ctx.fillStyle = ctx === face ? g : '#858585';
      ctx.fill();
    }
  }
}

// A turned bevel made from successive inset copies of a single profile.
// Coordinates are in units of button height. The top grain remains planar.
export function carvedKey(b, width, h, depth, primary, light, source, tint, label) {
  const foot = b.closest('footer'),
    aspect = width / h,
    half = aspect / 2;
  const pts = [];
  // Right end runs from the top flat to the bottom flat.
  const d = foot ? 0.13 : 0.255;
  pts.push(
    [half - d, -0.5],
    [half - 0.04, -0.5 + d - 0.04],
    [half, -0.5 + d + 0.035],
    [half, 0.5 - d - 0.035],
    [half - 0.04, 0.5 - d + 0.04],
    [half - d, 0.5],
  );
  pts.push(...pts.map(([x, z]) => [-x, -z]));
  const N = pts.length;
  const insetPoint = ([x, z], f) => [x - Math.sign(x) * f * (Math.abs(x) - half + 0.5) * 2, z * (1 - 2 * f)];
  const profile = [
    [0, 0.024, 0.33],
    [0.12, 0, 0.53],
    [0.18, 0.002, 0.71],
    [0.25, 0.023, 0.51],
    [0.35, 0.023, 0.58],
    [0.4, 0.007, 0.82],
    [0.66, 0.007, 0.86],
    [0.72, 0.012, 0.95],
    [0.96, 0.05, 1],
    [1, 0.068, 1],
    [1, 0.079, 1],
    [1, 0.5, 1],
  ];
  // Complete the long central rectangle with the collapsed inner ring.
  const g = new T.PlaneGeometry(1, 1, N, profile.length - 1);
  const p = g.attributes.position,
    uv = g.attributes.uv,
    colour = g.attributes.normal.clone();
  profile.forEach(([level, f, t], row) => {
    for (let j = 0; j <= N; j++) {
      const [x, z] = insetPoint(pts[j % N], f);
      const i = row * (N + 1) + j;
      p.setXYZ(i, x * h, (level - 0.5) * depth, z * h);
      uv.setXY(i, x / aspect + 0.5, 0.5 - z);
      colour.setXYZ(i, t, t, t);
    }
  });
  g.setAttribute('color', colour);
  g.computeVertexNormals();

  const canvas = document.createElement('canvas');
  canvas.height = primary ? 176 : 144;
  canvas.width = Math.max(1, Math.round(canvas.height * aspect));
  const c = canvas.getContext('2d');
  c.drawImage(source, 0, 0, canvas.width, canvas.height);
  c.globalCompositeOperation = 'multiply';
  c.fillStyle = '#' + tint.toString(16).padStart(6, '0');
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.globalCompositeOperation = 'source-over';
  const cuts = document.createElement('canvas');
  cuts.width = canvas.width;
  cuts.height = canvas.height;
  const bump = cuts.getContext('2d');
  bump.fillStyle = '#bdbdbd';
  bump.fillRect(0, 0, cuts.width, cuts.height);
  for (const ctx of [c, bump]) {
    ctx.save();
    ctx.scale(canvas.height, canvas.height);
    ctx.translate(half, 0.5);
  }
  const dark = light ? '#61381e' : '#1b1008';
  const brass = light ? '#916236' : '#dbb375';
  function outline(ctx, f, w, ink) {
    ctx.beginPath();
    for (const a of pts) ctx.lineTo(...insetPoint(a, f));
    ctx.closePath();
    ctx.strokeStyle = ink;
    ctx.lineWidth = w;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
  outline(c, 0.089, 0.027, dark + 'bc');
  outline(c, 0.104, 0.011, brass);
  outline(bump, 0.089, 0.024, '#484848');
  if (primary) {
    for (const a of [-1, 1]) {
      for (const [offset, r] of [
        [0.45, 0.082],
        [0.263, 0.029],
      ]) {
        for (const ctx of [c, bump]) {
          ctx.save();
          ctx.translate(a * (half - offset), 0);
          ctx.rotate(Math.PI / 4);
          const metal = ctx.createLinearGradient(-r, -r, r, r);
          metal.addColorStop(0, '#fff0b2');
          metal.addColorStop(0.46, '#e1b56d');
          metal.addColorStop(0.5, '#966130');
          metal.addColorStop(1, '#edc483');
          ctx.fillStyle = ctx === c ? metal : '#aaa';
          ctx.fillRect(-r, -r, 2 * r, 2 * r);
          ctx.lineWidth = 0.016;
          ctx.strokeStyle = ctx === c ? dark : '#262626';
          ctx.strokeRect(-r, -r, 2 * r, 2 * r);
          ctx.restore();
        }
      }
    }
  }
  c.restore();
  bump.restore();
  inscribe(c, bump, label, primary, foot, light);
  const m = new T.MeshStandardMaterial({
    map: texture(canvas),
    bumpMap: texture(cuts, false),
    bumpScale: 0.008,
    roughness: 0.78,
    vertexColors: true,
  });
  if (b.disabled) m.color.multiplyScalar(0.61);
  return new T.Mesh(g, m);
}
