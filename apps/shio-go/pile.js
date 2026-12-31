// Oblate stones in units of the vessel radius. Integrate at 120 Hz.
export const r = 0.221,
  height = 0.109,
  limit = 28,
  inset = 0.89;
export const noise = (i) => {
  const t = Math.sin(i * 132.7 + 2.32) * 43758.5453;
  return t - Math.floor(t);
};
export function stone(i, z = 1) {
  const phi = i * 2.39996 + 0.8 + noise(i) * 0.64,
    d = 0.25 + 0.29 * noise(i + 12);
  return {
    i,
    x: d * Math.cos(phi),
    y: d * Math.sin(phi),
    z,
    vx: 0.66 * Math.sin(phi),
    vy: -0.83 * Math.cos(phi),
    vz: -2.7,
    tiltX: 0,
    tiltZ: 0,
    rollX: 0,
    rollZ: 0,
    angle: noise(i + 1) * 0.65 - 0.32,
    spin: (noise(i + 4) - 0.5) * 9,
  };
}
export const dt = 1 / 120;
export function step(pile, contact) {
  for (const p of pile) {
    p.vz -= 14 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    p.angle += p.spin * dt;
    // Rim lift from rolling along the dish. The broad face settles flat,
    // with a damped wobble when a neighbour kicks it off balance.
    const speed = Math.min(1, Math.hypot(p.vx, p.vy));
    const bank = Math.min(0.48, Math.hypot(p.x, p.y) ** 2) * Math.max(0, 1 - p.z);
    p.rollX += dt * (340 * (-bank * p.y + 0.26 * p.vy * speed - p.tiltX) - 20 * p.rollX);
    p.rollZ += dt * (340 * (bank * p.x - 0.26 * p.vx * speed - p.tiltZ) - 20 * p.rollZ);
    p.tiltX = Math.max(-0.36, Math.min(0.36, p.tiltX + p.rollX * dt));
    p.tiltZ = Math.max(-0.36, Math.min(0.36, p.tiltZ + p.rollZ * dt));
  }
  let impulse = 0,
    paired = false,
    wall = false;
  for (let iter = 0; iter < 3; iter++) {
    for (let j = 0; j < pile.length; j++) {
      const p = pile[j];
      for (let h = 0; h < j; h++) {
        const q = pile[h],
          dx = p.x - q.x,
          dy = p.y - q.y,
          dz = ((p.z - q.z) * r) / height;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= 4 * r * r || d2 < 1e-12) continue;
        const d = Math.sqrt(d2),
          nx = dx / d,
          ny = dy / d,
          nz = dz / d,
          push = (2 * r - d) * 0.501;
        p.x += nx * push;
        p.y += ny * push;
        p.z += (nz * push * height) / r;
        q.x -= nx * push;
        q.y -= ny * push;
        q.z -= (nz * push * height) / r;
        const hit =
          Math.max(0, -(nx * (p.vx - q.vx) + ny * (p.vy - q.vy) + (nz * (p.vz - q.vz) * r) / height)) * 0.655;
        p.vx += nx * hit;
        p.vy += ny * hit;
        p.vz += (nz * hit * height) / r;
        q.vx -= nx * hit;
        q.vy -= ny * hit;
        q.vz -= (nz * hit * height) / r;
        const shear = nx * (p.vy - q.vy) - ny * (p.vx - q.vx);
        const twist = Math.max(-2, Math.min(2, shear * Math.min(1, hit) * 0.65));
        p.spin = p.spin * 0.9 - twist;
        q.spin = q.spin * 0.9 - twist;
        if (hit > impulse) {
          impulse = hit;
          paired = true;
          wall = false;
        }
        if (hit > 0.28) {
          // A glancing impact transfers angular momentum even if the
          // lower stone cannot move down through the floor of the bowl.
          const kick = Math.min(5, hit * 1.75);
          const slip = Math.max(-0.18, Math.min(0.18, shear * 0.13 * hit));
          p.vx += ny * slip;
          p.vy -= nx * slip;
          q.vx -= ny * slip;
          q.vy += nx * slip;
          if (hit > 1.15) {
            const roll = Math.sign(nz) * Math.min(2.4, hit) * 0.52;
            q.rollX += roll * Math.cos(q.angle);
            q.rollZ -= roll * Math.sin(q.angle);
          }
          p.rollX += ny * kick;
          q.rollX -= ny * kick;
          p.rollZ -= nx * kick;
          q.rollZ += nx * kick;
        }
      }
      const radius = Math.hypot(p.x, p.y);
      if (radius > inset - r) {
        const nx = p.x / radius,
          ny = p.y / radius,
          v = 1.32 * Math.max(0, p.vx * nx + p.vy * ny);
        p.x = nx * (inset - r);
        p.y = ny * (inset - r);
        p.vx -= v * nx;
        p.vy -= v * ny;
        if (v > impulse) {
          impulse = v;
          paired = false;
          wall = true;
        }
      }
      const rho = radius * radius,
        floor = height + 0.14 * rho + 0.91 * rho * rho;
      if (p.z < floor) {
        p.z = floor;
        const nx = -(0.28 + 3.64 * rho) * p.x,
          ny = -(0.28 + 3.64 * rho) * p.y;
        const v = Math.max(0, -(p.vx * nx + p.vy * ny + p.vz)) / (1 + nx * nx + ny * ny);
        if (v > impulse) {
          impulse = v;
          paired = false;
          wall = false;
        }
        p.vx = (p.vx + 1.31 * v * nx) * 0.925;
        p.vy = (p.vy + 1.31 * v * ny) * 0.925;
        p.vz += 1.31 * v;
        p.spin *= 0.84;
        if (Math.hypot(p.vx, p.vy) < 0.084 && Math.abs(p.vz) < 0.09 && radius < 0.55)
          p.vx = p.vy = p.vz = p.spin = 0;
      }
      p.vx *= 0.994;
      p.vy *= 0.994;
      p.spin *= 0.991;
    }
  }
  if (contact) {
    contact.paired = paired;
    contact.wall = wall;
  }
  return impulse;
}
export function restore(n) {
  const pile = [];
  for (let i = Math.max(0, n - limit); i < n; i++) {
    const p = stone(i, 0.63 + pile.length * 0.024);
    pile.push(p);
    for (let j = 0; j < 10; j++) step(pile);
  }
  if (n) for (let i = 0; i < 85; i++) step(pile);
  return pile;
}
