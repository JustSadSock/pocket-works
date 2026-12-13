// Material coordinates stay attached to a curved or flipped workpiece. Sample
// the swept contact patch in space, independently of pointer and frame rates.
export const ease = (x) => {
  x = Math.max(0, Math.min(1, x));
  return x * x * (3 - 2 * x);
};
const spacing = 0.052;
export class Stroke {
  constructor(p, tool, time) {
    this.point = this.tail = p;
    this.id = tool;
    this.start = this.last = time;
    this.path = [];
    this.length = this.remainder = this.total = this.travel = 0;
    this.speed = 0;
    this.direction = -1;
  }
  feed(p) {
    if (this.ended) return;
    if (p && this.tail) {
      const d = Math.hypot(p.u - this.tail.u, (p.v - this.tail.v) * 0.065);
      if (d < 1e-6) return;
      this.path.push({ p, d });
      this.length += d;
      this.total += d;
    } else if (p) this.path.push({ p, d: 0 });
    this.tail = p;
  }
  advance(now, contact, reduced = false) {
    const dt = now - this.last;
    this.last = now;
    this.intro = reduced ? 1 : ease((now - this.start) / 0.135);
    this.down = this.intro;
    if (this.down < 1 || this.done) return;
    // A short swipe finishes even if down, move and up arrived in one frame.
    let budget = Math.max(2.25, this.length * 9) * dt;
    const before = this.travel;
    while (this.path.length && budget > 1e-8) {
      const step = this.path[0];
      if (!step.d) {
        this.point = step.p;
        this.remainder = 0;
        this.path.shift();
        continue;
      }
      const distance = Math.min(step.d, budget, spacing - this.remainder);
      const t = distance / step.d,
        a = this.point,
        b = step.p;
      this.direction = Math.sign(b.u - a.u) || this.direction;
      this.point = { u: a.u + (b.u - a.u) * t, v: a.v + (b.v - a.v) * t };
      this.remainder += distance;
      this.travel += distance;
      this.length -= distance;
      step.d -= distance;
      budget -= distance;
      if (step.d < 1e-8) this.path.shift();
      if (this.remainder >= spacing - 1e-8) {
        contact(this.point, this.id === 'file' && this.direction > 0 ? 0.205 : 0.32);
        this.remainder = 0;
      }
    }
    this.speed = Math.min(1, (this.travel - before) / Math.max(0.001, dt * 1.4));
    if (this.ended && !this.path.length) {
      this.tap = this.total < 0.018;
      if (this.tap && this.tail) contact(this.point, 0.62);
      else if (this.remainder > 0.001)
        contact(
          this.point,
          ((this.id === 'file' && this.direction > 0 ? 0.205 : 0.32) * this.remainder) / spacing,
        );
      this.done = true;
      this.hit = now;
    }
  }
}

// The crown is at x=-2.10. Keep the picked section over it while the
// neighbouring sections swing around the contact, even after recentering.
export function feedOffset(f, start, progress) {
  const t = ease(progress);
  return { x: start.x * (1 - t) - f.x * t, z: start.z * (1 - t) - f.z * t };
}
