// A single continuous measurement drives the rulings, stars and stone groups.
// Half counts the intervals between the centre and the outer line.
export function smooth(t) {
  const u = Math.max(0, Math.min(t, 1));
  return u * u * (3 - 2 * u);
}
export function spacing(half) {
  return 1 / (2 * half + 2.22 - 0.08 * smooth((half - 4) / 2));
}
export function dial(size) {
  let half = (size - 1) / 2,
    target = half,
    start = half,
    at = 0,
    duration = 0;
  let groups = size === 9 ? 0 : 1,
    before = groups;
  let letters = half,
    opacity = 1,
    ink = 1,
    lift = 0,
    oldLift = 0;
  return (n, motion, now = performance.now()) => {
    const next = (n - 1) / 2;
    if (next !== target) {
      // Use the last displayed pose even if the previous turn was interrupted.
      start = half;
      target = next;
      at = now;
      duration = Math.min(740, 340 + 82 * Math.abs(start - next));
      ink = opacity;
      oldLift = lift;
      before = groups;
    }
    const t = !motion || !duration ? 1 : Math.min(1, Math.max(0, (now - at) / duration));
    half = start + (target - start) * smooth(t);
    if (t < 0.5) opacity = ink * (1 - smooth(t / 0.24));
    else {
      letters = target;
      opacity = smooth((t - 0.75) / 0.25);
    }
    // Give the corners their own beat even when skipping the middle stop.
    const travel = smooth((t - 0.16) / 0.68);
    groups = before + ((n === 9 ? 0 : 1) - before) * travel;
    if (t === 1) {
      duration = 0;
      half = target;
    }
    lift = t === 1 ? 0 : oldLift * (1 - smooth(t)) + (1 - oldLift * 0.6) * Math.sin(t * Math.PI) ** 2;
    return { half, letters, opacity, active: t < 1, lift, groups };
  };
}

export function displayStones({ half, lift, groups }) {
  const stones = [];
  // Keep a piece's face, orientation and grain as the rows move under it.
  for (const [x, y, c] of [
    [4, 4, 1],
    [2, 2, 2],
    [3, 2, 1],
    [6, 6, 2],
    [6, 5, 1],
    [1, 6, 1],
    [2, 6, 2],
    [7, 2, 2],
    [3, 5, 1],
    [5, 5, 2],
    [6, 2, 1],
    [1, 3, 2],
    [2, 5, 2],
    [4, 2, 2],
    [5, 3, 1],
    [7, 6, 1],
  ]) {
    const grain = y * 9 + x;
    const arc = Math.hypot(x - 4, y - 4) * 0.021 * lift;
    stones.push({ x: x - 4, y: y - 4, c, grain, scale: 1, lift: arc });
  }
  if (groups > 0) {
    const corner = 4 + (2 / 3) * Math.max(0, half - 6);
    const group = [
      [0, 0, 1],
      [1, 0, 2],
      [0, 1, 1],
      [1, -1, 2],
      [-1, 1, 1],
    ];
    for (const i of [-1, 1])
      for (const j of [-1, 1]) {
        for (const [k, [x, y, v]] of group.entries()) {
          const grain = 121 + 10 * i + 5 * j + k;
          // The outer groups sweep in from the bevel and settle in a short ripple.
          const progress = Math.min(groups, smooth((half - 4.38) / 1.3));
          const drop = smooth((progress - 0.065 - 0.052 * k - 0.03 * (i + j)) / 0.66);
          if (drop <= 0.001) continue;
          const u = corner + 0.53 * (1 - drop);
          stones.push({
            x: i * (u - x),
            y: j * (u - y),
            c: i === j ? v : 3 - v,
            grain,
            scale: 1 - (1 - drop) ** 2,
            lift: 0.68 * (1 - drop) + 0.095 * lift,
          });
        }
      }
  }
  return stones;
}
