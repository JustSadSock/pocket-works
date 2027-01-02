// Local coordinates of the coin slot and prize hatch in a cabinet.
export const intake = { x: 32, y: -43, z: 41 };
export const hatch = { x: -6, y: -43, z: 42 };
const pi = Math.PI;
const clamp = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const neutral = [5, 7, 4];
const misses = [
  [5, 0, -1],
  [7, -1, 6],
  [4, 0, -1],
];
const strips = [
  [-1, 5, 0, 6, 5, -1, 0, 5],
  [-1, 6, 7, 0, 4, 5, 6, 7],
  [-1, 4, 0, 7, 4, 6, 0, 7],
];
const kioskStrip = [0, 4, 5, 6, 7, -1, 8, 0];
export const stripFor = (o) => (o.kiosk ? kioskStrip : strips[o.tier]);

export function detent(o, j) {
  const result = o.spin?.result;
  const key = result == null ? (o.kiosk ? 8 : neutral[o.tier]) : result < 0 ? misses[o.tier][j] : result;
  // The standing machine is seen from above. Set the payline towards the viewer.
  return (-stripFor(o).indexOf(key) * pi) / 4 + (o.kiosk ? -0.57 : 0);
}
export const stops = [0.68, 0.828, 0.976];
export function drumAngle(o, j, t) {
  const phase = detent(o, j);
  if (t >= 1 || !o.run) return phase;
  const start = o.run.starts[j],
    end = phase + 2 * pi * (2 + o.tier + j + Math.ceil((start - phase) / (2 * pi)));
  const at = 0.167 + 0.019 * j;
  const p = clamp((t - at) / (stops[j] - at));
  // Matched velocity at the transition from acceleration to coast and brake.
  const f = p < 0.17 ? (p * p) / 0.17 : 1 - (1 - p) ** 2 / 0.83;
  const click = clamp((p - 0.835) / 0.165);
  return start + (end - start) * f + Math.sin(click * 2 * pi) * 0.075;
}
export function stroke(t, tier) {
  const returnAt = [0.223, 0.239, 0.255][tier];
  const pull = smooth((t - 0.082) / (returnAt - 0.082));
  const release = clamp((t - returnAt) / [0.252, 0.196, 0.295][tier]);
  return pull * (1 - smooth(release)) - 0.19 * Math.sin(release * 4 * pi) * Math.sin(release * pi);
}

// The chassis, frame and rails never share a transform with a bulb or drum.
export function driveCabinet(o, clock, reduced, pressed) {
  const mesh = o.mesh;
  const { wheels, bulbs, lever, feed, door, cap } = mesh.userData.casino;
  const t = !o.run || reduced ? 1 : clamp((clock - o.run.time) / (o.msRoll || 2100));
  const selected = o.focused && !reduced;
  const latch = selected ? clamp((clock - o.latch) / 570) : 1;
  const bump = Math.sin(latch * 10) * (1 - latch) ** 2;
  const press = !reduced && (pressed === o.id || (selected && pressed === 'spin'));
  const force = stroke(t, o.tier);
  const draw = force + 0.28 * bump + (press ? 0.28 : 0);
  lever.rotation.x = 0.19 + [0.91, 1.52, 1.29][o.tier] * draw;
  lever.rotation.z = o.tier === 0 ? -0.28 * draw : 0;
  if (cap) cap.rotation.z = (o.tier === 0 ? -0.91 : 0) * draw;
  if (selected) mesh.translateZ(3 + 7 * bump);
  if (feed) {
    const p = clamp(t / 0.188);
    feed.visible = !o.street && p > 0 && p < 1;
    if (feed.visible) {
      const u = smooth(p);
      feed.position.set(intake.x + Math.sin(pi * u) * 12, intake.y - 16 * (1 - u), intake.z + 41 - 51 * u);
      feed.rotation.set(-0.56 * (1 - u), pi * 0.5 + 2 * pi * u, 0.26 * (1 - u));
      feed.scale.setScalar(smooth(p / 0.32) * (1 - smooth((p - 0.86) / 0.14)));
    }
  }
  if (door) {
    const paid = o.spin && o.spin.result >= 0;
    door.rotation.x = paid ? -1.18 * smooth((t - 0.91) / 0.09) : 0;
  }
  wheels.forEach(({ wheel }, j) => {
    wheel.rotation.x = drumAngle(o, j, t);
  });
  bulbs.forEach((lamp, i) => {
    const lit =
      t < 1
        ? 0.51 + 0.47 * Math.sin(43 * t - i)
        : reduced
          ? 0.44
          : 0.46 + 0.34 * Math.sin(clock * 0.0039 - i + o.tier * 2);
    const light = lamp.children[0].material.emissive;
    light.setRGB(lit * 0.62, lit * 0.31, lit * 0.09);
  });
  return t < 1 || latch < 1;
}
