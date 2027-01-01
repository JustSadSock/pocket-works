import { bindSchool, teach } from './school-table.js';
import { adjustControls } from './mechanics.js';
import * as T from './three.min.js';
import { boardTexture } from './board.js';
import { patina } from './candles.js';
import { carvedKey, legend, hovering } from './keys.js';
import { dispose } from './studio.js';
import { eye, surface } from './desk.js';

// Local x,z coordinates are the unprojected dimensions of the work surface.
// The lower lip stands at world y=0, exactly like the goban and the cups.
function build(group, r, cam, keys) {
  const { w, h, height: D, side } = r,
    book = side < 0;
  const source = boardTexture(book ? 2 : cam.theme);
  const map = new T.Texture(source);
  map.anisotropy = 6;
  map.colorSpace = T.SRGBColorSpace;
  map.needsUpdate = true;
  const oak = (color) =>
    new T.MeshStandardMaterial({ map, color, roughness: 0.84, bumpMap: map, bumpScale: 0.018 });
  const dark = oak(0x7e6451),
    face = oak(book ? 0x987665 : 0xebdfd1);
  const brass = new T.MeshStandardMaterial({
    color: 0xc69b5d,
    metalness: 0.38,
    roughness: 0.58,
    ...patina(),
  });
  const pad = oak(
    book
      ? 0x614b3c
      : [0x59696c, 0x456059, 0x475955, 0x635e5a, 0x67575b, 0x644a4a, 0x455f56, 0x5d7870, 0x646879][cam.theme],
  );
  pad.emissive.setHex(book ? 0x100804 : 0x07100e);
  function place(geo, mat, x, y, z) {
    const mesh = new T.Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    // Draw the visible upper layers first so hidden wood and paper do
    // not run the fragment shader under the entire face of the panel.
    mesh.renderOrder = -y;
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  }
  const box = (width, length, bottom, top, radius, mat, x = 0, z = 0) =>
    place(new T.RoundedBoxGeometry(width, top - bottom, length, 3, radius), mat, x, (top + bottom) / 2, z);
  const shadow = document.createElement('canvas');
  shadow.width = shadow.height = 384;
  const c = shadow.getContext('2d');
  c.shadowColor = '#040302';
  c.shadowBlur = 18;
  c.fillRect(24, 24, 336, 336);
  c.shadowBlur = 7;
  c.fillRect(24, 24, 336, 336);
  const foot = place(
    new T.PlaneGeometry(w * 1.155, h * 1.155),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(shadow),
      transparent: true,
      opacity: 0.84,
      depthWrite: false,
    }),
    0,
    0.5,
    0,
  );
  foot.rotation.x = -Math.PI / 2;
  foot.receiveShadow = foot.castShadow = false;
  if (r.school) bindSchool(group, r, brass);
  else if (book) {
    // Two boards, an uneven stack of cut sheets, a rounded binding.
    box(w + 8, h + 9, 0, 7, 3, dark);
    const pages = [0xa8865c, 0xe3c99f, 0xc9ae7c, 0xd7bd93].map(
      (color) => new T.MeshStandardMaterial({ color, roughness: 0.98 }),
    );
    const step = (D - 14) / 8;
    for (let i = 0; i < 8; i++)
      box(
        w - 8 + Math.sin(i * 3) * 2,
        h - 4 + Math.sin(i * 7) * 2,
        7 + i * step,
        7 + (i + 1) * step,
        1,
        pages[i % 4],
      );
    box(w + 6, h + 6, D - 7, D, 3, face);
    box(w - 8, h - 8, D - 0.8, D + 0.1, 0.35, pad);
    const thick = w > 620 ? 15 : 10;
    box(thick * 1.25, h + 9, 1, D + 1, thick * 0.53, dark, -w / 2 + thick * 0.2);
    for (const f of [-0.41, -0.36, 0.36, 0.41])
      box(thick * 1.32, 5, 2, D + 2, 2, brass, -w / 2 + thick * 0.2, h * f);
  } else {
    box(w - 9, h - 9, 0, D * 0.24, 4, dark);
    box(w + 4, h + 4, D * 0.2, D * 0.42, 3, face);
    box(w, h, D * 0.41, D * 0.46, 0.65, brass);
    box(w + 5, h + 5, D * 0.46, D, 7, face);
    const inset = w < 560 ? 9 : 15;
    const bodyTop = w < 560 ? 84 : 96;
    const length = h - inset - bodyTop;
    box(w - inset * 2 + 4, length + 4, D - 2, D + 0.3, 1, brass, 0, (bodyTop - inset) / 2);
    box(w - inset * 2, length, D - 1, D + 1, 1, pad, 0, (bodyTop - inset) / 2);
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        const rivet = place(
          new T.SphereGeometry(w < 560 ? 2.6 : 3.75, 18, 10),
          brass,
          a * (w / 2 - inset * 0.51),
          D - 0.1,
          b * (h / 2 - inset * 0.51),
        );
        rivet.scale.y = 0.5;
      }
  }
  const pale = boardTexture(1);
  // Changing tabs exchanges only the selected inlay. Keep the case,
  // unchanged keys and sliding controls mounted while the tray moves.
  return keys.map(({ x, z, bw, bh }) => {
    const depth = bh * 0.24;
    const faces = new Map();
    return function face(el, warm) {
      if (!faces.has(warm)) {
        const cap = carvedKey(
          el,
          bw,
          bh,
          depth,
          false,
          warm,
          warm ? pale : source,
          warm ? 0xffecd2 : book || cam.theme === 2 ? 0x8c6751 : 0x736b64,
          legend(el),
          cam.fittings,
        );
        cap.position.set(x, D + depth / 2, z);
        cap.castShadow = cap.receiveShadow = true;
        group.add(cap);
        faces.set(warm, cap);
      }
      for (const [lit, cap] of faces) cap.visible = lit === warm;
      return { cap: faces.get(warm), depth };
    };
  });
}

export function mountDesk(world, cam, sun, renderer) {
  const r = surface(cam);
  const data = world.userData;
  if (!r && !data.station) return;
  renderer.localClippingEnabled = !!r?.school;
  const sig = r ? [r.w, r.h, r.side, r.school, cam.theme, cam.fittings] : [];
  const keys = r
    ? [...r.sheet.querySelectorAll('header button, .studyTabs:not(.narrow) button')]
        .filter((b) => b.offsetWidth)
        .map((el) => {
          let x = 0,
            z = 0;
          for (let a = el; a && a !== r.sheet; a = a.offsetParent) {
            x += a.offsetLeft;
            z += a.offsetTop;
          }
          const bw = el.offsetWidth,
            bh = el.offsetHeight,
            on = el.getAttribute('aria-selected') === 'true' || el.classList.contains('selected');
          sig.push(el.textContent, x, z, bw, bh);
          return { el, x: x + (bw - r.w) * 0.5, z: z + (bh - r.h) * 0.5, bw, bh, on };
        })
    : [];
  const id = sig.join('/');
  if (data.station?.id !== id) {
    if (data.station) {
      const old = data.station.group;
      world.remove(old);
      dispose(old);
      data.station = null;
    }
    if (r) {
      const group = new T.Group();
      const caps = build(group, r, cam, keys);
      world.add(group);
      data.station = { group, caps, id };
    }
    renderer.shadowMap.needsUpdate = true;
  }
  const map = sun.shadow.camera;
  if (!r) {
    data.lampSpot.set(0, 0, 0);
    map.left = map.bottom = -13;
    map.right = map.top = 13;
    map.updateProjectionMatrix();
    return;
  }
  const rig = data.station.group;
  const a = cam.a;
  const { unit, x, z } = r;
  const X = x * Math.cos(a) + z * Math.sin(a),
    Z = z * Math.cos(a) - x * Math.sin(a);
  if (rig.position.x !== X || rig.position.z !== Z || rig.scale.x !== unit || rig.rotation.y !== a - r.angle)
    renderer.shadowMap.needsUpdate = true;
  rig.rotation.y = a - r.angle;
  rig.position.set(X, 0, Z);
  rig.scale.setScalar(unit);
  const light = Math.min(1, Math.abs(eye) / (innerWidth * 0.54));
  data.lampSpot.set((X * 13) / 120, (-Z * 13) / 120, light * light * (3 - 2 * light));
  // The book sits beyond the original board shadow frustum. Once the
  // camera arrives, spend its shadow texels on the binding and miniatures.
  const range = Math.hypot(r.w, r.h) * unit;
  const bound = Math.max(13, Math.ceil(Math.hypot(X, Z) + range * 0.54 + 1));
  const focus = r.school ? Math.min(1, Math.max(0, Math.abs(eye) / innerWidth - 0.54) / 0.58) : 0;
  const span = bound + (range * 0.545 + 0.45 - bound) * focus;
  const origin = new T.Vector3(X, r.height * unit, Z);
  const direction = sun.position.clone().normalize();
  const across = new T.Vector3().crossVectors(new T.Vector3(0, 1, 0), direction).normalize();
  const up = new T.Vector3().crossVectors(direction, across);
  const offsetX = origin.dot(across) * focus,
    offsetY = origin.dot(up) * focus;
  if (map.right !== offsetX + span || map.top !== offsetY + span || map.left !== offsetX - span) {
    map.left = offsetX - span;
    map.bottom = offsetY - span;
    map.right = offsetX + span;
    map.top = offsetY + span;
    map.updateProjectionMatrix();
    renderer.shadowMap.needsUpdate = true;
  }
  let hoverChanged = false;
  keys.forEach(({ el, on }, i) => {
    const { cap, depth } = data.station.caps[i](el, on);
    if (data.station.caps[i].selected !== on) renderer.shadowMap.needsUpdate = true;
    data.station.caps[i].selected = on;
    const pressed = el.matches(':active');
    const amount = pressed ? 0.31 : 1;
    const hover = hovering(el) && !pressed;
    if (cap.userData.hover !== hover) {
      hoverChanged = true;
      cap.userData.hover = hover;
      cap.material.emissive.setHex(hover ? 0x110e08 : 0);
    }
    if (cap.scale.y !== amount) renderer.shadowMap.needsUpdate = true;
    cap.scale.y = amount;
    cap.position.y = r.height + depth * amount * 0.5;
  });
  if (r.school) {
    const change = teach(data.station, r, cam);
    if (change === 'paper') hoverChanged = true;
    else if (change) renderer.shadowMap.needsUpdate = true;
  }
  if (r.side > 0) adjustControls(data.station, r, renderer, cam.redraw);
  if (r.sheet.dataset.solid !== 'true') r.sheet.dataset.solid = 'true';
  return hoverChanged;
}
