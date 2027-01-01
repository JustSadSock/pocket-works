import * as T from './three.min.js';
import { dispose } from './studio.js';

const clamp = (t) => Math.max(0, Math.min(1, t));
const ease = (t) => t * t * (3 - 2 * t);
const pi = Math.PI;

// The live canvas already contains the raised boards, stones, contact shadows
// and engraving. Project its visible paper area back onto the turning mesh.
// Only the native ink needs printing, using the actual line breaks and scroll.
export function impression(sheet) {
  const scene = document.getElementById('scene3d');
  const leaf = sheet.querySelector('.recordLeaf');
  if (!leaf || !scene?.width || !sheet.dataset.solid) return;
  const matrix = new DOMMatrix(sheet.style.transform);
  const transform = sheet.style.transform;
  sheet.style.transform = 'none';
  try {
    // WebKit can return the affine bounds of a perspective-transformed
    // scrolling leaf. Project the four corners with the same w divide
    // used for UVs, or the final texel row stretches over the lower edge.
    const box = leaf.getBoundingClientRect();
    const corners = [box.left, box.right].flatMap((x) =>
      [box.top, box.bottom].map((y) => matrix.transformPoint({ x, y })),
    );
    const xs = corners.map((p) => p.x / p.w),
      ys = corners.map((p) => p.y / p.w);
    const x = Math.floor(Math.min(...xs)),
      y = Math.floor(Math.min(...ys));
    const bounds = { x, y, width: Math.ceil(Math.max(...xs)) - x, height: Math.ceil(Math.max(...ys)) - y };
    const dpi = Math.min(2, scene.width / innerWidth, Math.sqrt(1720000 / (bounds.width * bounds.height)));
    const image = document.createElement('canvas');
    image.width = Math.ceil(bounds.width * dpi);
    image.height = Math.ceil(bounds.height * dpi);
    const c = image.getContext('2d', { alpha: false });
    const sx = scene.width / innerWidth,
      sy = scene.height / innerHeight;
    c.drawImage(
      scene,
      bounds.x * sx,
      bounds.y * sy,
      bounds.width * sx,
      bounds.height * sy,
      0,
      0,
      image.width,
      image.height,
    );
    function at(x, y) {
      const p = matrix.transformPoint({ x, y });
      return [(p.x / p.w - bounds.x) / bounds.width, (p.y / p.w - bounds.y) / bounds.height];
    }
    const project = (x, y) => {
      const [u, v] = at(x, y);
      return [u * image.width, v * image.height];
    };
    function align(x, y, w, h) {
      const [a, b] = project(x, y),
        [d, e] = project(x + w, y),
        [f, g] = project(x, y + h);
      c.setTransform((d - a) / w, (e - b) / w, (f - a) / h, (g - b) / h, a, b);
    }
    const nodes = document.createTreeWalker(leaf, NodeFilter.SHOW_TEXT);
    const range = new Range();
    while (nodes.nextNode()) {
      const node = nodes.currentNode,
        el = node.parentElement;
      if (!node.data.trim() || el.closest('svg,button:not(.chapter)')) continue;
      const style = getComputedStyle(el);
      c.fillStyle = style.color;
      c.font = [style.fontStyle, style.fontWeight, style.fontSize, style.fontFamily].join(' ');
      if ('letterSpacing' in c)
        c.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing;
      c.textBaseline = 'alphabetic';
      const metrics = c.measureText('Нр');
      const baseline = (metrics.fontBoundingBoxAscent - metrics.fontBoundingBoxDescent) / 2;
      for (const part of node.data.matchAll(/\S+/gu)) {
        range.setStart(node, part.index);
        range.setEnd(node, part.index + part[0].length);
        const r = range.getBoundingClientRect();
        if (r.bottom < box.top || r.top > box.bottom || !r.width || !r.height) continue;
        align(r.x, r.y, r.width, r.height);
        c.fillText(
          part[0],
          0,
          r.height * 0.5 + (Number.isFinite(baseline) ? baseline : parseFloat(style.fontSize) * 0.32),
          r.width + 0.5,
        );
      }
    }
    for (const el of leaf.querySelectorAll('progress, .chapter, .manual section, #response')) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      align(r.x, r.y, r.width, r.height);
      c.fillStyle = '#72441b42';
      if (el.tagName === 'PROGRESS') {
        c.fillRect(0, 0, r.width, r.height);
        c.fillStyle = '#905032';
        c.fillRect(0, 0, r.width * el.position, r.height);
      } else c.fillRect(0, el.id === 'response' ? 0 : r.height - 1, r.width, 1);
    }
    return { image, uv: (u, v) => at(box.x + box.width * u, box.y + box.height * v) };
  } finally {
    sheet.style.transform = transform;
  }
}

function printed(print, geometry) {
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const [x, y] = print.uv(uv.getX(i), 1 - uv.getY(i));
    uv.setXY(i, x, 1 - y);
  }
  const map = new T.CanvasTexture(print.image);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  geometry.setAttribute('color', geometry.attributes.normal.clone());
  return new T.MeshBasicMaterial({ map, vertexColors: true });
}

// Integrate a circular bend from the bound edge. Material distance along a
// row stays constant. The lower corner leads, the ring margin stays put.
export function turnLeaf(station, r, paper, job) {
  const group = new T.Group();
  const { w, h, x, z } = paper;
  const cols = 88,
    rows = 24;
  const base = new T.PlaneGeometry(w, h, 48, 16);
  const rest = new T.Mesh(base, printed(job.reverse ? job.before : job.after, base));
  rest.rotation.x = -pi / 2;
  rest.position.set(x, r.height, z);
  group.add(rest);
  const geo = new T.PlaneGeometry(w, h, cols, rows);
  const face = printed(job.reverse ? job.after : job.before, geo);
  // A trace of the printing shows through the warm stock on the reverse.
  const thin = document.createElement('canvas');
  thin.width = Math.round(face.map.image.width / 2);
  thin.height = Math.round(face.map.image.height / 2);
  const ctx = thin.getContext('2d');
  ctx.fillStyle = '#f8e2ba';
  ctx.fillRect(0, 0, thin.width, thin.height);
  ctx.globalAlpha = 0.082;
  ctx.drawImage(face.map.image, 0, 0, thin.width, thin.height);
  const veil = new T.CanvasTexture(thin);
  veil.colorSpace = T.SRGBColorSpace;
  const back = new T.MeshBasicMaterial({ map: veil, vertexColors: true, side: 1 });
  geo.clearGroups();
  geo.addGroup(0, geo.index.count, 0);
  geo.addGroup(0, geo.index.count, 1);
  const leaf = new T.Mesh(geo, [face, back]);
  leaf.position.set(x, r.height + 0.15, z);
  leaf.frustumCulled = false;
  group.add(leaf);
  station.group.add(group);
  station.group.userData.paper.visible = false;
  for (const it of station.parts.values()) it.root.visible = false;
  const pos = geo.attributes.position,
    color = geo.attributes.color,
    ground = base.attributes.color;
  const start = performance.now();
  return {
    job,
    draw(now) {
      const progress = clamp((now - start) / job.duration);
      if (progress >= 1) return false;
      // Fade the title only while the curl crosses the top of the binding.
      job.outgoing.style.opacity = 1 - ease(clamp(progress / (job.reverse ? 0.13 : 0.28)));
      job.heading.style.opacity = ease(clamp((progress - (job.reverse ? 0.57 : 0.77)) / 0.22));
      const t = ease(job.reverse ? 1 - progress : progress);
      const arc = Math.sin(pi * t),
        rad = 0.069 + 0.021 * arc;
      const sweep = 1.012 - (1.025 + pi * rad) * t;
      const height = ease(clamp((1 - t) / 0.22));
      function fold(v) {
        return sweep - 0.095 * (v - 0.5) * arc;
      }
      let k = 0;
      for (let j = 0; j <= rows; j++) {
        const v = j / rows,
          bend = fold(v);
        let u = 0,
          lift = 0;
        for (let i = 0; i <= cols; i++) {
          const a = pi * clamp(((i - 0.5) / cols - bend) / (pi * rad));
          if (i) {
            u += Math.cos(a) / cols;
            lift += Math.sin(a) / cols;
          }
          const visible = Math.max(-0.012, u);
          const y = lift * height * ease(clamp((u + 0.012) / 0.087)) * (0.74 + 0.26 * v);
          pos.setXYZ(k, (visible - 0.5) * w, w * y, (v - 0.5) * h);
          const over = ease(clamp((a - pi / 2) / (pi / 2)));
          const shade = (0.09 + 0.17 * v + 0.22 * Math.exp(-Math.max(0, u) * 14)) * over;
          const light = 1 - 0.24 * Math.sin(a) - shade + 0.13 * Math.sin(2 * a);
          color.setXYZ(k, light, light, light);
          k++;
        }
      }
      for (let j = 0; j <= 16; j++) {
        const edge = fold(j / 16) + rad;
        for (let i = 0; i <= 48; i++) {
          const d = (i / 48 - edge) / (rad * 1.3);
          const shade = Math.exp(-d * d) * 0.46 * clamp(arc * 5);
          ground.setXYZ(j * 49 + i, 1 - shade, 1 - 1.12 * shade, 1 - 1.24 * shade);
        }
      }
      pos.needsUpdate = color.needsUpdate = ground.needsUpdate = true;
      return true;
    },
    remove() {
      station.group.userData.paper.visible = true;
      station.group.remove(group);
      dispose(group);
      for (const it of station.parts.values()) it.root.visible = true;
    },
  };
}
