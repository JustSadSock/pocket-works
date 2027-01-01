import * as T from './three.min.js';
import { boardTexture } from './board.js';
import { carvedKey, legend, hovering } from './keys.js';
import { dispose, fillBatch, pieces, pose } from './studio.js';
import { lessonGame } from './school.js';

const pi = Math.PI;
const finish = (color, options) => new T.MeshStandardMaterial({ color, roughness: 0.88, ...options });
function add(group, geometry, material, x, y, z) {
  const mesh = new T.Mesh(geometry, material);
  // Stamp depth from the top sheet first. Otherwise the GPU shades the full
  // book multiple times through the binding and thirteen stacks of paper.
  if (!material.transparent) mesh.renderOrder = -y;
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}
function slab(parent, w, h, base, thick, round, material, x = 0, z = 0) {
  return add(parent, new T.RoundedBoxGeometry(w, thick, h, 3, round), material, x, base + thick / 2, z);
}
function stock(w, h, paint) {
  const tile = document.createElement('canvas');
  tile.width = w;
  tile.height = h;
  paint(tile.getContext('2d'), w, h);
  const map = new T.CanvasTexture(tile);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 6;
  return map;
}
function point(el, sheet, scroll = 0) {
  let x = -sheet.offsetWidth / 2,
    z = -sheet.offsetHeight / 2 - scroll;
  for (let a = el; a && a !== sheet; a = a.offsetParent) {
    x += a.offsetLeft;
    z += a.offsetTop;
  }
  const w = el.offsetWidth,
    h = el.offsetHeight;
  return { x: x + w / 2, z: z + h / 2, w, h };
}
// Build the stationery once. The paper has a constant writing plane with
// a bent gutter and a rolled fore edge outside the typeset area.
export function bindSchool(group, r, brass) {
  const { w, h, height: D, sheet } = r;
  const leaf = point(sheet.querySelector('.recordLeaf'), sheet);
  const { x, z, w: width, h: length } = leaf;
  const map = stock(640, 640, (c, w, h) => {
    c.fillStyle = '#305047';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 47000; i++) {
      c.fillStyle = i % 2 ? '#12231d54' : '#ccbc901b';
      c.fillRect((i * 971.33) % w, (i * i * 41.31) % h, 1.7, 1.15);
    }
  });
  const hide = finish(0xffffff, { map, bumpMap: map, bumpScale: 0.032, roughness: 0.75 });
  const edge = finish(0x182d27);
  slab(group, w + 9, h + 10, 0, 8, 3.2, edge);
  slab(group, w + 10, h + 10, 3, 6, 2.2, hide);
  const top = h / 2 + z - length / 2;
  slab(group, w + 4, top + 4, 8, D - 10, 4, hide, 0, -h / 2 + top / 2);
  slab(group, 16, h - 5, 8, D - 11, 3, hide, -w / 2 + 6, 0);
  // Gold tooling follows the raised leather shoulder and turns the corners.
  for (const side of [-1, 1]) {
    slab(group, w - 9, 1.3, side === 1 ? 8.9 : D - 2.15, 0.6, 0.23, brass, 0, side * (h / 2 - 5));
    slab(group, 1.3, h - 10, 8.9, 0.6, 0.23, brass, side * (w / 2 - 5), 0);
    for (const end of [-1, 1]) {
      slab(group, 23, 6, 2, 8, 2, brass, side * (w / 2 - 7), end * (h / 2 + 2.7));
      slab(group, 6, 23, 2, 8, 2, brass, side * (w / 2 + 2.7), end * (h / 2 - 7));
    }
  }
  const wide = w > 580;
  const spine = wide ? 21 : 15;
  const sx = -w / 2 + spine * 0.13;
  slab(group, spine, h + 9, 1, D + 1, spine * 0.46, hide, sx);
  for (const t of [-0.42, -0.36, 0.36, 0.42]) {
    slab(group, spine + 2, 7, 1, D + 2, 3, edge, sx, t * h);
    slab(group, spine + 3, 2.4, 1, D + 2.4, 1, brass, sx, t * h);
  }
  // Adjacent edges share a warm midtone. Keep the folds geometrically
  // distinct without alternating bright/dark lines below one screen pixel.
  const paper = [0xd3b583, 0xe4cda0, 0xdac193, 0xebd6ad, 0xe0c79b].map((c) =>
    finish(c, { roughness: 1, emissive: 0x1e140b }),
  );
  const lift = D - 11;
  for (let j = 0; j < 13; j++) {
    const a = lift / 13;
    slab(
      group,
      width + 0.38 * Math.sin(j * 42),
      length + 0.34 * Math.sin(j * 9),
      9 + j * a,
      a + 0.1,
      0.19,
      paper[j % 5],
      x + 0.26 * Math.sin(j * 51),
      z,
    );
  }
  // A woven marker emerges from between the signatures at the lower edge.
  const ribbon = finish(0x812c23);
  const bx = x + width * 0.35;
  slab(group, wide ? 24 : 16, 35, D * 0.54, 1.4, 0.55, ribbon, bx, z + length / 2 + 8);
  for (const sign of [-1, 1])
    slab(group, 1, 32, D * 0.54 + 1.4, 0.3, 0.1, brass, bx + sign * (wide ? 9 : 5.2), z + length / 2 + 9);
  const sheetMap = stock(1024, 1024, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, 0);
    for (const [t, v] of [
      [0, '#a28458'],
      [0.018, '#ead7b5'],
      [0.055, '#f8e7c6'],
      [0.35, '#fff0d2'],
      [0.91, '#f8e7c7'],
      [1, '#e7d2ab'],
    ])
      g.addColorStop(t, v);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 46000; i++) {
      c.fillStyle = i % 3 ? '#74482212' : '#ffffff66';
      c.fillRect((i * 1523.214) % w, (i * i * 5.161) % h, 1 + (i % 6), 0.72);
    }
  });
  const paperTop = finish(0xfcecd6, { map: sheetMap, roughness: 1, emissive: 0x483826 });
  const page = new T.PlaneGeometry(width, length, 100, 12),
    p = page.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const s = p.getX(i) / width + 0.5;
    p.setZ(i, -2.2 * Math.exp(-s * 95) + 2.45 * Math.exp(-(((s - 0.024) * 43) ** 2)) + 1.5 * s ** 58);
  }
  page.computeVertexNormals();
  const skin = add(group, page, paperTop, x, D, z);
  group.userData.paper = skin;
  skin.rotation.x = -pi / 2;
  slab(group, width - 1, length - 1, D - 2.4, 2, 0.7, paper[3], x, z);
  // Spring brass rings run through the punched margin, not across the print.
  for (const u of [-0.405, -0.35, 0.35, 0.405]) {
    const cz = z + length * u,
      hole = x - width / 2 + 5,
      radius = (hole - sx) / 2;
    add(group, new T.CylinderGeometry(3.4, 3.8, 2.5, 20), brass, sx, D + 2.7, cz);
    const eye = add(group, new T.CylinderGeometry(3.7, 4, 1.5, 24), brass, hole, D + 1.9, cz);
    eye.castShadow = false;
    add(group, new T.CylinderGeometry(2.6, 2.6, 1.5, 20), edge, hole, D + 2.1, cz);
    const geo = new T.PlaneGeometry(1, 1, 26, 9),
      v = geo.attributes.position;
    for (let i = 0; i < v.count; i++) {
      const a = (v.getX(i) + 0.5) * pi,
        b = v.getY(i) * 2 * pi;
      const d = radius + (wide ? 2.08 : 1.47) * Math.cos(b);
      v.setXYZ(i, d * Math.cos(a), d * Math.sin(a) * 0.85, 1.5 * Math.sin(b));
    }
    geo.computeVertexNormals();
    add(group, geo, brass, hole - radius, D + 2.45, cz);
  }
}

function floorShadow(frame, w, h, cut = false) {
  const m = 14,
    k = Math.min(3, 512 / w);
  const map = stock(Math.ceil((w + m * 2) * k), Math.ceil((h + m * 2) * k), (c) => {
    c.scale(k, k);
    c.fillStyle = '#160c03';
    c.shadowColor = '#221000';
    c.translate(m, m);
    const corner = cut ? h * 0.27 : 1.2;
    const path = new Path2D();
    for (const [x, y] of [
      [corner, 1],
      [w - corner, 1],
      [w - 1, corner],
      [w - 1, h - corner],
      [w - corner, h - 1],
      [corner, h - 1],
      [1, h - corner],
      [1, corner],
    ])
      path.lineTo(x, y);
    path.closePath();
    c.shadowBlur = k * (cut ? 4 : Math.min(9, w * 0.06));
    c.shadowOffsetY = k * Math.min(3, w * 0.024);
    c.fill(path);
  });
  const pad = add(
    frame,
    new T.PlaneGeometry(w + 2 * m, h + 2 * m),
    new T.MeshBasicMaterial({ map, transparent: true, opacity: 0.57, depthWrite: false }),
    0,
    0.34,
    0,
  );
  pad.rotation.x = -pi / 2;
  pad.castShadow = pad.receiveShadow = false;
}
// Full-size problems use the same instanced stone, tower and crystal
// meshes as the game. The little examples have low polished counters.
function miniature(frame, el, w, { theme, style }) {
  const lesson = el.id === 'problem';
  const span = lesson ? w * 0.94 : w,
    step = span / (lesson ? 6.22 : 5.34);
  const d = lesson ? Math.min(22, span * 0.073) : Math.min(6, span * 0.087);
  const wood = boardTexture(lesson ? theme : 1);
  const light = !lesson || [1, 2, 3, 6].includes(theme);
  const ink = light ? '#432617' : '#ffe9be';
  const mat = finish(lesson ? 0x623d27 : 0x79512d);
  floorShadow(frame, span, span);
  slab(frame, span * 0.984, span * 0.984, 0, d * 0.35, d * 0.11, mat);
  slab(frame, span * 0.998, span * 0.998, d * 0.34, d * 0.66, d * 0.14, finish(light ? 0xb47740 : 0x334440));
  let state;
  if (!lesson) state = { board: lessonGame(Number(el.dataset.lesson)).board, mark: Number(el.dataset.mark) };
  const img = stock(lesson ? 1024 : 256, lesson ? 1024 : 256, (c, size) => {
    c.fillStyle = light ? '#deab79' : '#2c4441';
    c.fillRect(0, 0, size, size);
    if (wood.naturalWidth) c.drawImage(wood, 0, 0, size, size);
    c.translate(size / 2, size / 2);
    const scale = (size * step) / span;
    c.scale(scale, scale);
    c.fillStyle = c.strokeStyle = ink;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (let i = -2; i <= 2; i++) {
      c.beginPath();
      c.lineWidth = (lesson ? 0.019 : 0.047) * (Math.abs(i) === 2 ? 1.4 : 1);
      c.moveTo(i, -2);
      c.lineTo(i, 2);
      c.moveTo(-2, i);
      c.lineTo(2, i);
      c.stroke();
      if (lesson) {
        c.save();
        c.scale(0.01, 0.01);
        c.font = '600 28px Georgia,serif';
        c.fillText('ABCDE'[i + 2], i * 100, 270);
        c.fillText(3 - i, -270, i * 100);
        c.restore();
      }
    }
    c.beginPath();
    c.arc(0, 0, lesson ? 0.077 : 0.135, 0, 2 * pi);
    c.fill();
    if (state?.mark >= 0) {
      c.beginPath();
      c.fillStyle = '#af3620';
      c.arc((state.mark % 5) - 2, Math.floor(state.mark / 5) - 2, 0.32, 0, 2 * pi);
      c.fill();
    }
  });
  const face = add(
    frame,
    new T.PlaneGeometry(span * 0.986, span * 0.986),
    finish(0xf9efdf, { map: img }),
    0,
    d + 0.12,
    0,
  );
  face.rotation.x = -pi / 2;
  if (!lesson) {
    for (const color of [1, 2]) {
      const points = Array.from(state.board.keys()).filter((i) => state.board[i] === color);
      if (!points.length) continue;
      const stones = new T.InstancedMesh(
        new T.SphereGeometry(step * 0.47, 16, 10),
        finish(color === 1 ? 0x211b18 : 0xfff9e7),
        points.length,
      );
      frame.add(stones);
      stones.castShadow = true;
      stones.frustumCulled = false;
      points.forEach((i, n) => {
        const p = pose(step * ((i % 5) - 2), d + step * 0.18, step * (Math.floor(i / 5) - 2));
        p.scale.y = 0.42;
        p.updateMatrix();
        stones.setMatrixAt(n, p.matrix);
      });
    }
    return;
  }
  const data = frame.userData;
  Object.assign(data, { groups: [[], []], dense: false });
  pieces(frame, style, [[pose(0, 0, 0)], [pose(0, 0, 0)]]);
  const hint = add(
    frame,
    new T.CylinderGeometry(step * 0.195, step * 0.21, step * 0.086, 40),
    finish(light ? 0xb53b18 : 0xffcc71, { emissive: 0x52230d }),
    0,
    d + step * 0.05,
    0,
  );
  // Contact patches stay tight at the foot, including in oblique light.
  const ao = stock(64, 64, (c) => {
    const grad = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, '#160904ed');
    grad.addColorStop(0.52, '#160904ab');
    grad.addColorStop(1, '#16090400');
    c.fillStyle = grad;
    c.fillRect(0, 0, 64, 64);
  });
  const feet = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      map: ao,
      opacity: 0.8,
    }),
    25,
  );
  feet.frustumCulled = false;
  frame.add(feet);
  let previous, at, prior;
  return (r, pos, now, motion) => {
    const current = el.lesson;
    el.onWood = (e) => {
      const hit = r.raised(pos.x + e.offsetX - w / 2, pos.z + e.offsetY - w / 2, d);
      const x = Math.round(2 + (hit.x - pos.x) / step),
        y = Math.round(2 + (hit.z - pos.z) / step);
      return x >= 0 && x < 5 && y >= 0 && y < 5 ? { x, y } : null;
    };
    if (!current) return false;
    const changed = previous !== current;
    if (changed) {
      prior = previous?.board;
      at = now;
      previous = current;
    }
    const u = prior && motion ? Math.min(1, (now - at) / 310) : 1;
    const { board, mark, score } = current;
    const sets = [[], []],
      pads = [];
    for (let i = 0; i < 25; i++) {
      const v = board[i],
        removed = !v && prior?.[i] && u < 1;
      const color = v || (removed ? prior[i] : score?.[i]);
      if (!color) continue;
      const t = removed ? u : v && !prior?.[i] ? 1 - u : 0;
      const x = step * ((i % 5) - 2),
        z = step * (Math.floor(i / 5) - 2);
      const s = removed ? 1 - t * t : v ? 1 : 0.38;
      const p = pose(x, d + 0.14 + t * t * step * 0.62, z, step * s * (current.style === 0 ? 0.417 : 0.452));
      p.grain = i;
      p.rotation.y = (i * 1.93) % pi;
      sets[color - 1].push(p);
      const foot = pose(x, d + 0.24, z, step * 1.5 * s * (1 - t * 0.68));
      foot.rotation.x = -pi / 2;
      pads.push(foot);
    }
    fillBatch(feet, pads);
    data.groups.forEach((batches, i) => batches.forEach((batch, j) => fillBatch(batch, sets[i], j === 1)));
    hint.visible = mark >= 0;
    if (hint.visible) {
      hint.position.set(
        ((mark % 5) - 2) * step,
        d + step * (board[mark] ? 0.67 : 0.065),
        (Math.floor(mark / 5) - 2) * step,
      );
    }
    return changed || u < 1;
  };
}

function mount(el, pos, cam, planes) {
  const root = new T.Group();
  // The raised objects occlude the page, even on software WebGL.
  root.renderOrder = -1;
  const { w, h } = pos;
  let update;
  const key = el.matches('button');
  if (key) {
    const warm = el.classList.contains('primary') || el.dataset.do === 'clue';
    const depth = Math.min(h * 0.23, 11);
    const body = carvedKey(
      el,
      w,
      h,
      depth,
      false,
      warm,
      boardTexture(warm ? 1 : 2),
      warm ? 0xffe2b4 : 0x906953,
      legend(el),
      cam.fittings,
    );
    body.position.y = depth / 2;
    body.castShadow = body.receiveShadow = true;
    root.add(body);
    floorShadow(root, w, h, true);
  } else update = miniature(root, el, w, cam);
  root.traverse((o) => {
    if (!o.material) return;
    o.material.clippingPlanes = planes;
    o.material.clipShadows = true;
  });
  return { root, update, value: 1, button: el.closest('button'), w, h };
}

// The clip planes go through the actual page edges in world space. Native
// scrolling controls the position of each object and its shadow together.
export function teach(station, r, cam) {
  const { group } = station;
  const leaf = r.sheet.querySelector('.recordLeaf');
  const paper = point(leaf, r.sheet);
  const now = performance.now();
  const motion =
    !document.documentElement.classList.contains('quiet') &&
    !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const items = (station.parts ??= new Map());
  if (station.leaf !== leaf) {
    station.turn = motion && station.leaf ? now : null;
    station.leaf = leaf;
  }
  const planes = (station.planes ??= [1, -1].map(() => ({ normal: new T.Vector3(), constant: 0 })));
  const a = group.rotation.y;
  for (const [i, p] of planes.entries()) {
    const sign = i === 0 ? 1 : -1;
    p.normal.set(Math.sin(a) * sign, 0, Math.cos(a) * sign);
    p.constant = -p.normal.dot(group.position) + (paper.h / 2 - sign * paper.z) * r.unit;
  }
  let moving = false,
    changed = false;
  // A little flex at the free corner when a new page settles. Never fade
  // the paper or the text, and keep the flat area under the board fixed.
  if (station.turn != null) {
    const u = motion ? Math.min(1, (now - station.turn) / 420) : 1;
    const geometry = group.userData.paper.geometry,
      p = geometry.attributes.position;
    const original = (station.flat ??= p.clone());
    for (let i = 0; i < p.count; i++) {
      const corner = Math.max(0, (p.getX(i) / paper.w - p.getY(i) / paper.h - 0.75) * 4);
      p.setZ(i, original.getZ(i) + 11 * corner ** 2 * Math.sin(pi * u) * (1 - u));
    }
    p.needsUpdate = true;
    geometry.computeVertexNormals();
    if (u === 1) station.turn = null;
    else moving = true;
    changed = true;
  }
  for (const [el, it] of items) {
    if (!leaf.contains(el) || it.w !== el.offsetWidth || it.h !== el.offsetHeight) {
      group.remove(it.root);
      dispose(it.root);
      items.delete(el);
      changed = true;
    }
  }
  for (const el of leaf.querySelectorAll('.studyTile,#problem,button:not(.chapter)')) {
    const pos = point(el, r.sheet, leaf.scrollTop);
    if (!pos.w || !pos.h) continue;
    let it = items.get(el);
    if (!it) {
      it = mount(el, pos, cam, planes);
      items.set(el, it);
      group.add(it.root);
      changed = true;
    }
    const { root, button } = it;
    const pressed = button?.matches(':active');
    const goal = pressed ? 0.36 : hovering(button) ? 1.16 : 1;
    const next = motion
      ? goal + (it.value - goal) * Math.exp(-Math.max(8, now - (it.at ?? now)) / (pressed ? 27 : 48))
      : goal;
    const level = Math.abs(next - goal) < 0.01 ? goal : next;
    if (it.value !== level || root.position.z !== pos.z || root.position.x !== pos.x) changed = true;
    it.at = now;
    it.value = level;
    if (level !== goal) moving = true;
    root.position.set(pos.x, r.height, pos.z);
    root.scale.y = level;
    if (it.update?.(r, pos, now, motion)) moving = true;
  }
  // Keep the board behind the book untouched during a page turn.
  if (moving) r.sheet.repaint();
  return moving || changed;
}
