import * as T from './three.min.js';
import { boardTexture } from './board.js';
import { patina } from './candles.js';
import { dispose } from './studio.js';

// Adjustable controls in the very same local coordinates as the rim.
// The DOM supplies type, focus and hit areas. Only the visible part of
// each mechanism projects above the recess when the tray is scrolled.
const swatches = new Map();
function sample(theme) {
  // A chip is about 25 CSS pixels. Keep a mip source large enough for
  // the longest key, without uploading nine full gobans on every visit.
  const image = boardTexture(theme);
  if (!image.naturalWidth) return image;
  if (!swatches.has(theme)) {
    const small = document.createElement('canvas');
    small.width = [1, 2, 4].includes(theme) ? 512 : 144;
    small.height = 144;
    const c = small.getContext('2d');
    c.imageSmoothingQuality = 'high';
    c.drawImage(image, 0, 0, small.width, small.height);
    swatches.set(theme, small);
  }
  return swatches.get(theme);
}
function controlBank(station, r, pane) {
  const root = new T.Group();
  station.group.add(root);
  const material = (color, extra) => new T.MeshStandardMaterial({ color, roughness: 0.77, ...extra });
  const textures = new Map();
  const wood = (theme, color) => {
    if (!textures.has(theme)) {
      const texture = new T.Texture(sample(theme));
      texture.colorSpace = T.SRGBColorSpace;
      texture.anisotropy = 4;
      texture.needsUpdate = true;
      textures.set(theme, texture);
    }
    const tex = textures.get(theme);
    return material(color, { map: tex, bumpMap: tex, bumpScale: 0.016 });
  };
  const gold = material(0xc5985a, { ...patina(), metalness: 0.32, roughness: 0.58 });
  const groove = material(0x090a09),
    brushed = material(0x765733, { metalness: 0.26 }),
    black = wood(4, 0x98897b),
    inset = material(0x181c18);
  const maple = wood(1, 0xffebc9),
    walnut = wood(2, 0x906f56);
  const milled = new Map();
  function capMat(material) {
    if (!milled.has(material)) {
      const m = material.clone();
      m.vertexColors = true;
      milled.set(material, m);
    }
    return milled.get(material);
  }
  const moving = new Map();
  const parts = [];
  let count = 0,
    motion = false,
    dirty = true;
  function slide(el, end, instant) {
    const now = performance.now();
    const prior = moving.get(el);
    const x =
      !prior ||
      instant ||
      document.documentElement.classList.contains('quiet') ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
        ? end
        : end + (prior.x - end) * Math.exp(-Math.max(8, now - prior.time) / 47);
    const active = Math.abs(x - end) > 0.12;
    if (active) motion = true;
    moving.set(el, { x: active ? x : end, time: now });
    return active ? x : end;
  }
  function point(el) {
    let x = 0,
      z = -scroll.scrollTop;
    for (let a = el; a && a !== r.sheet; a = a.offsetParent) {
      x += a.offsetLeft;
      z += a.offsetTop;
    }
    const w = el.offsetWidth,
      h = el.offsetHeight;
    return { x: x + w / 2, z: z + h / 2, w, h };
  }
  const scroll = pane.parentElement;
  let top, bottom, left, right;
  // Clamp only the vertices past the jamb. Scaling the whole control
  // would make knobs and keys shrink as they slide out of the opening.
  function crop(obj, x, w) {
    const lo = (left - x) / obj.scale.x,
      hi = (right - x) / obj.scale.x;
    const pos = obj.geometry.attributes.position;
    const d = obj.userData;
    if (x - w / 2 >= left && x + w / 2 <= right && !d.cropped) return;
    d.original ??= Float32Array.from({ length: pos.count }, (_, i) => pos.getX(i));
    for (let i = 0; i < pos.count; i++) pos.setX(i, Math.max(lo, Math.min(hi, d.original[i])));
    pos.needsUpdate = true;
    d.cropped = x - w / 2 < left || x + w / 2 > right;
    obj.frustumCulled = !d.cropped;
  }
  function box(x, z, w, h, y, depth, mat, bevel = 2) {
    const i = count++;
    let obj = parts[i];
    if (!obj) {
      obj = new T.Mesh(
        bevel === 'cut'
          ? mill(w, h, depth)
          : new T.RoundedBoxGeometry(w, depth, h, 2, Math.min(depth / 2, bevel)),
        mat,
      );
      obj.castShadow = obj.receiveShadow = true;
      obj.userData = { w, h, depth };
      parts.push(obj);
      root.add(obj);
    }
    const a = Math.max(top, z - h / 2),
      b = Math.min(bottom, z + h / 2);
    x += pane.travelX || 0;
    const visible = b - a > 0.4 && w > 0 && x + w / 2 > left && x - w / 2 < right;
    const pose = [x, a, b, w, y, depth, mat.id, visible].join('/');
    if (obj.userData.pose === pose) return;
    dirty = true;
    obj.userData.pose = pose;
    obj.visible = visible;
    if (!visible) return;
    obj.material = mat;
    obj.renderOrder = -r.height - 1 - y - depth / 2;
    obj.position.set(x - r.w / 2, r.height + 1 + y + depth / 2, (a + b - r.h) / 2);
    obj.scale.set(w / obj.userData.w, depth / obj.userData.depth, (b - a) / obj.userData.h);
    crop(obj, x, w);
  }
  function rail(x, z, w, h, dark = inset) {
    box(x, z, w, h, 0.05, 2.15, capMat(brushed), 'cut');
    box(x, z + 1, w - 1, h - 2, 2, 0.52, gold, 1);
    box(x, z, w - 2, h - 2, 2.5, 0.55, groove);
    box(x, z + 0.7, w - 6, h - 6, 3, 0.5, dark);
  }
  function key(x, z, w, h, y, depth, light, pressed = false) {
    const height = pressed ? depth * 0.49 : depth;
    box(x, z, w, h, y, height * 1.24, capMat(light ? maple : walnut), 'cut');
  }
  const themeChips = [...pane.querySelectorAll('[data-field=theme] button')].map((el, i) => ({
    el,
    mat: wood(i, 0xf5eedf),
    chip: Math.max(12, parseFloat(getComputedStyle(el, '::before').width) - 5 || 18),
  }));
  const choices = [...pane.querySelectorAll('.choices:not([data-field=theme])')];
  const switches = [...pane.querySelectorAll('.switch')];
  const sliders = [...pane.querySelectorAll('input[type=range]')];
  const samples = [...pane.querySelectorAll('canvas.sample, #timbre')];
  const play = pane.querySelector('.tune');
  const actions = [...pane.querySelectorAll('.listenKeys span, .backup button,#workshop')];
  return {
    root,
    pane,
    update() {
      const rect = point(scroll);
      left = rect.x - rect.w / 2 + 1;
      right = left + rect.w - 2;
      top = rect.z - rect.h / 2 + scroll.scrollTop + 1;
      bottom = top + rect.h - 2;
      count = 0;
      motion = false;
      for (const { el, mat, chip } of themeChips) {
        const { x, z, w, h } = point(el);
        const on = el.classList.contains('on');
        const level = el.matches(':active') ? 3 : on ? 5 : 8;
        box(x, z, w - 1, h - 1, 0.2, level + 3, capMat(on ? walnut : black), 'cut');
        const X = x - w / 2 + 6 + chip / 2;
        box(X, z + 3, chip, h - 13, level + 2, 2, on ? gold : brushed, 1);
        box(X, z + 3, chip - 2, h - 15, level + 3.8, 3.6, mat, 1.7);
      }
      for (const el of choices) {
        const { x, z, w, h } = point(el);
        const cell = (w - 8) / el.children.length;
        rail(x, z, w, h);
        for (let i = 0; i < el.children.length; i++) {
          box(x - w / 2 + 4 + cell * (i + 0.5), z + 0.5, cell - 1.6, h - 7, 3.5, 3.5, capMat(inset), 'cut');
        }
        const index = Number(el.style.getPropertyValue('--active'));
        const stop = slide(el, index * cell, el.matches(':active'));
        key(x - w / 2 + 4 + cell / 2 + stop, z + 1, cell - 0.75, h - 7, 7, 7.25, true, el.matches(':active'));
      }
      for (const el of switches) {
        const { x, z, w, h } = point(el.querySelector('i'));
        const on = el.getAttribute('aria-checked') === 'true';
        rail(x, z, w + 5, h + 3, on ? brushed : inset);
        box(x - w * 0.29, z, 6, 6, 3.5, 1.3, on ? maple : black, 1);
        const X = x + slide(el, on ? 13 : -13);
        key(X, z, 29, 26, 3, 8, true, el.matches(':active'));
        for (let i = -1; i <= 1; i++)
          box(X + 4 * i, z, 1.25, 14, el.matches(':active') ? 7.6 : 12.7, 1, brushed, 0.5);
      }
      for (const el of sliders) {
        const { x, z, w } = point(el);
        const t = (+el.value - el.min) / (el.max - el.min);
        const line = Math.max(1, w - 42);
        const X = x + (t - 0.5) * line;
        rail(x, z, Math.max(7, w - 16), 11, groove);
        box(x - ((1 - t) * line) / 2, z, Math.max(1, line * t), 4, 3.2, 1.9, gold);
        key(X, z, 24, 26, 3, 11, true, el.matches(':active'));
        box(X, z, 2, 19, el.matches(':active') ? 9.4 : 16.4, 1, brushed);
      }
      for (const el of samples) {
        const { x, z, w, h } = point(el);
        box(x, z, w + 3, h + 3, 0.5, 6, black, 3);
        box(x, z, w + 2, h + 2, 6, 3, gold);
      }
      if (play) {
        const { x, z, w, h } = point(play);
        rail(x, z, w, h);
        for (const el of play.querySelectorAll('button')) {
          const p = point(el);
          key(p.x, p.z, p.w - 1, p.h - 2, 3.25, 8, el.id === 'pauseTrack', el.matches(':active'));
        }
      }
      for (const el of actions) {
        const { x, z, w, h } = point(el);
        key(
          x,
          z,
          Math.max(w, 5),
          Math.max(h, 6),
          1,
          10,
          true,
          el.matches(':active') || el.parentNode.matches(':active'),
        );
      }
      const changed = dirty;
      dirty = false;
      return { changed, motion };
    },
  };
}

export function adjustControls(station, r, renderer, next) {
  const pane = r.sheet.querySelector('.options [role=tabpanel]:not([hidden])');
  if (!pane) return;
  const id =
    pane.id +
    ':' +
    pane.clientWidth +
    ':' +
    pane.clientHeight +
    ':' +
    (pane.querySelector('#effects')?.hidden ?? false);
  const old = pane.parentElement.querySelector('[data-leaving]');
  if (station.outgoing && station.outgoing.pane !== old) {
    station.group.remove(station.outgoing.root);
    dispose(station.outgoing.root);
    station.outgoing = null;
    renderer.shadowMap.needsUpdate = true;
  }
  if (old && station.controls?.pane === old) {
    station.outgoing = station.controls;
    station.controls = null;
  }
  if (station.controls?.id !== id || station.controls.pane !== pane) {
    if (station.controls) {
      station.group.remove(station.controls.root);
      dispose(station.controls.root);
    }
    station.controls = controlBank(station, r, pane);
    station.controls.id = id;
    station.controls.pane = pane;
  }
  if (old) {
    station.outgoing ??= controlBank(station, r, old);
    if (station.outgoing.update().changed) renderer.shadowMap.needsUpdate = true;
  }
  const { changed, motion } = station.controls.update();
  if (changed) renderer.shadowMap.needsUpdate = true;
  if (motion) next();
}
// Chamfered cap, including the narrow burnished step below the face.
// Shared topology for broad selector keys and the smaller sliding handles.
function mill(w, h, depth) {
  const levels = [
    [0, 1.1, 0.44],
    [0.11, 0, 0.63],
    [0.25, 0.25, 0.86],
    [0.34, 0.32, 0.69],
    [0.47, 1.1, 0.58],
    [0.63, 0.6, 0.83],
    [0.77, 0.72, 0.99],
    [0.95, 2.3, 1.06],
    [1, 3.2, 1],
    [1, 4.1, 0.92],
    [1, 4.7, 1],
    [1, 'fill', 1],
  ];
  const n = 12;
  const shape = new T.PlaneGeometry(1, 1, n, levels.length - 1);
  const pos = shape.attributes.position;
  const uv = shape.attributes.uv;
  const tint = shape.attributes.normal.clone();
  const k = Math.min(1, w / 35, h / 35);
  for (const [i, [y, margin, f]] of levels.entries()) {
    const inset = margin === 'fill' ? Math.min(w, h) / 2 : margin * k;
    const x = w * 0.5 - inset,
      z = h * 0.5 - inset;
    const rad = Math.max(0, Math.min(x * 0.72, z * 0.72, 8 * k - inset * 0.47));
    const corners = [
      [x - rad, -z],
      [x - 1 * k, -z + rad * 0.73],
      [x, -z + rad],
      [x, z - rad],
      [x - 1 * k, z - rad * 0.73],
      [x - rad, z],
    ];
    corners.push(...corners.map(([a, b]) => [-a, -b]));
    for (let j = 0; j <= n; j++) {
      let [X, Z] = corners[j % n];
      if (margin === 'fill') {
        if (w >= h) Z = 0;
        else X = 0;
      }
      const v = i * (n + 1) + j;
      pos.setXYZ(v, X, depth * (y - 0.5), Z);
      uv.setXY(v, X / w + 0.5, 0.5 - Z / h);
      tint.setXYZ(v, f, f, f);
    }
  }
  shape.setAttribute('color', tint);
  shape.computeVertexNormals();
  return shape;
}
