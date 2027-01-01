import * as T from './three.min.js';
import { dispose } from './studio.js';

const mix = (a, b, k) => a + (b - a) * k;
function ease(t, a, b) {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return u * u * u * (10 + u * (-15 + 6 * u));
}

// Keep the pieces and keys actually on the table. Their poses are in
// board units, independent of DPR, CSS rounding and the new hit plane.
export function rememberTable(data, lens, sets) {
  const { x, z } = data.base.position;
  data.menuPose = { ...lens, x, z, sets };
}

export function beginTable(data, size) {
  const menu = data.menuPose;
  if (!menu || !data.keyGroup || menu.n !== size || innerWidth !== menu.W || innerHeight !== menu.H)
    return false;
  const tray = data.keyGroup;
  const keys = tray.children.map((b) => b.position.clone());
  const span = (Math.max(menu.W, menu.H) * menu.distance) / menu.focal;
  data.release = { ...menu, tray, keys, span };
  data.keyGroup = null;
  data.keySignature = null;
  data.actions = '';
  data.menuPose = null;
  return true;
}

export function openingFrame(world, el, opt) {
  const data = world.userData,
    from = data.release;
  if (!from) return null;
  if (!el.joined || opt.opening >= 1 || !opt.tabletop || from.W !== innerWidth || from.H !== innerHeight) {
    world.remove(from.tray);
    dispose(from.tray);
    data.release = null;
    el.pickDuringMove = null;
    return null;
  }
  const t = opt.opening;
  from.tray.children.forEach((cap, i) => {
    const first = from.keys[i];
    const phase = Math.max(0, Math.min(1, (t - 0.018 * (from.keys.length - 1 - i)) / 0.38));
    const slide = from.span * 1.05 * phase * phase;
    cap.position.copy(first);
    cap.position.x -= from.x;
    cap.position.z -= from.z;
    if (Math.abs(from.x) > Math.abs(from.z)) cap.position.x += slide;
    else cap.position.z += slide;
  });
  from.tray.visible = t < 0.51;
  const q = ease(t, 0.08, 0.91);
  let ruling;
  if (from.ruling?.active && t < 0.29) {
    const u = ease(t, 0, 0.29),
      end = (from.n - 1) / 2;
    ruling = {
      half: mix(from.ruling.half, end, u),
      letters: u < 0.5 ? from.ruling.letters : end,
      opacity: u < 0.5 ? from.ruling.opacity * (1 - ease(u, 0, 0.5)) : ease(u, 0.5, 1),
    };
  }
  return { from, t, q, ruling };
}

// Two staggered sweeps lead from the far rail to the near rail. Launch
// along diverging arcs so rows clear one another without scaling stones.
export function clearStones({ from, t }, sets, step, contact) {
  from.sets.forEach((stones, i) => {
    for (const stone of stones) {
      const x = stone.position.x - from.x,
        z = stone.position.z - from.z;
      const delay = 0.035 + 0.023 * (z + 4.5) + 0.017 * i + 0.018 * Math.sin(stone.grain * 2.39 + 1.3);
      const f = Math.max(0, Math.min(1, (t - delay) / 0.38));
      if (f === 1) continue;
      const u = f * f * (1.48 - 0.48 * f);
      const lift = step * (1.05 + 0.2 * Math.cos(stone.grain)) * Math.sin(Math.PI * f);
      const X = x + (x + (i ? 1 : -1) * 0.44) * u * 0.82,
        Z = z - from.span * 1.22 * u;
      const p = new T.Object3D();
      p.position.set(X, stone.position.y + lift, Z);
      p.rotation.copy(stone.rotation);
      p.rotation.x -= 0.49 * u;
      p.rotation.z += 0.12 * x * u;
      p.scale.copy(stone.scale);
      p.grain = stone.grain;
      sets[i].push(p);
      if (lift < step * 0.52) contact(X, 0.89, Z, step * 1.55 * (1 - lift / (step * 0.52)));
    }
  });
}

// A sliding object stays on the felt. Use its actual location to choose
// the nearest rail on portrait, landscape and split-screen layouts.
export function arrive(frame, x, z, start, end) {
  const offset = (1 - ease(frame.t, start, end)) * frame.from.span * (x > 5 ? 0.6 : 0.87);
  if (x > 5) return { x: x + offset, z };
  return { x, z: z + Math.sign(z || 1) * offset };
}

// The destination button centres were obtained with the resting camera.
// Move only the camera after projecting them, keeping the goban at (0,0).
export function trackTable(frame, data, camera, el, to) {
  const { from, q } = frame;
  data.keyGroup.children.forEach((cap, i) => {
    const p = cap.position;
    const next = arrive(frame, p.x, p.z, 0.235 + 0.032 * i, 0.86 + 0.032 * i);
    p.set(next.x, p.y, next.z);
  });
  const focal = mix(from.focal, to.focal, q),
    distance = mix(from.distance, to.distance, q);
  const cx = mix(from.cx, to.cx, q),
    cy = mix(from.cy, to.cy, q);
  const delta = Math.atan2(Math.sin(to.a - from.a), Math.cos(to.a - from.a));
  const a = from.a + q * delta,
    pitch = mix(from.pitch, to.pitch, q);
  const centre = new T.Vector3(-from.x * (1 - q), 0.89, -from.z * (1 - q));
  camera.position
    .set(
      distance * Math.sin(pitch) * Math.sin(a),
      distance * Math.cos(pitch),
      distance * Math.sin(pitch) * Math.cos(a),
    )
    .add(centre);
  camera.up.set(-Math.sin(a), 0, -Math.cos(a));
  camera.lookAt(centre);
  camera.fov = (Math.atan(from.H / (2 * focal)) * 360) / Math.PI;
  camera.updateProjectionMatrix();
  camera.projectionMatrix.elements[8] = 1 - (2 * cx) / from.W;
  camera.projectionMatrix.elements[9] = (2 * cy) / from.H - 1;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  camera.updateMatrixWorld();
  data.feltCentre.set(centre.x, centre.z);
  el.pickDuringMove = (e) => {
    const ray = new T.Vector3((2 * e.clientX) / from.W - 1, 1 - (2 * e.clientY) / from.H, 0.5)
      .unproject(camera)
      .sub(camera.position);
    const cut = camera.position.clone().addScaledVector(ray, (0.89 - camera.position.y) / ray.y);
    const n = from.n,
      step = 10 / (n - 1 + (n >= 13 ? 2.14 : 2.22));
    const x = Math.round(cut.x / step + (n - 1) / 2),
      y = Math.round(cut.z / step + (n - 1) / 2);
    return x >= 0 && y >= 0 && x < n && y < n ? { x, y } : null;
  };
}
