// Presentation only. The player owns aim and the collision capsule. The arms
// can lag behind those transforms, but never feed a rotation back into them.
const clamp = (x, lo = -1, hi = 1) => Math.max(lo, Math.min(hi, x))
const ease = (x) => {
  x = clamp(x, 0, 1)
  return x * x * (3 - 2 * x)
}
const heavy = [0.74, 0.98, 1.35, 1.16, 1.27, 1.42]
const reachTiming = {
  door: [0.115, 0.312, 0.555],
  drawer: [0.122, 0.369, 0.567],
  cabinet: [0.126, 0.324, 0.561],
  phone: [0.13, 0.373, 0.592],
  tap: [0.11, 0.225, 0.456],
  loot: [0.168, 0.34, 0.603],
  brace: [0.137, 0.217, 0.494],
  glass: [0.078, 0.114, 0.331],
  lamp: [0.106, 0.143, 0.337],
}
export function presence(p, has, gait, options) {
  let yaw = p.yaw,
    pitch = p.pitch,
    gesture,
    behind = 0,
    rise = 0,
    dx = 0,
    dy = 0,
    brake = 0,
    forward = 0,
    stride = 0,
    crowded = 0,
    impact = 0,
    tilt = 0,
    prevGun = p.arms.index
  let braced = false
  const view = {
    brace,
    x: 0,
    y: 0,
    z: 0,
    roll: 0,
    dip: 0,
    reach: 0,
    pace: 0,
    gesture: null,
    tick,
    begin,
    interrupt,
    bump,
  }
  function interrupt() {
    gesture = view.gesture = null
    view.reach = 0
  }
  function begin(kind, point, kit) {
    if (p.shove > 0 || p.arms.loading) return false
    const [hit, release, end] = reachTiming[kind] || [0.105, 0.158, 0.348]
    gesture = { kind, point, kit, age: 0, hit, release, end, extend: 0, curl: 0, carry: 0 }
    return true
  }
  // Reach before a front-on collision, not for shuffling along the wall.
  // The next brace requires a clear stride of space first.
  function brace(running, blocked, distance, point) {
    if (distance > 1.12) braced = false
    if (
      braced ||
      !running ||
      blocked ||
      gesture ||
      options.calm ||
      p.aim > 0.08 ||
      forward < 0.62 ||
      distance > 0.69 ||
      distance < 0.29 ||
      Math.abs(p.pitch) > 0.54
    )
      return false
    braced = true
    const contact = point()
    return !!contact && begin('brace', () => contact)
  }
  function bump(side) {
    tilt = side
    impact = 1
  }
  function tick(dt, side, speed, running, near, engaged) {
    const a = p.arms
    // Input may come in bursts at a different rate to the simulation.
    const mass = heavy[a.index] * (has('steel') ? 0.67 : 1) * (a.mods.includes('brace') ? 0.7 : 1)
    const vx = Math.atan2(Math.sin(p.yaw - yaw), Math.cos(p.yaw - yaw))
    const vy = p.pitch - pitch
    yaw = p.yaw
    pitch = p.pitch
    if (engaged || p.shove > 0 || a.loading || (a.index !== prevGun && gesture?.kind !== 'loot')) interrupt()
    prevGun = a.index
    if (gesture) {
      const g = gesture
      g.age += dt
      const retreat = ease((g.age - g.release) / (g.end - g.release))
      g.extend = ease(g.age / g.hit) * (1 - retreat)
      g.curl = ease((g.age - g.hit * 0.58) / 0.107) * (1 - ease((g.age - g.release + 0.025) / 0.106))
      g.carry = ease((g.age - g.hit) / (0.86 * (g.end - g.hit)))
      view.gesture = g
      if (g.age >= g.end) interrupt()
    }
    const calm = options.calm
    const focus = 1 - (p.aim || 0)
    const active = gesture?.extend || 0
    const mix = focus * (calm ? 0 : 1) * (1 - active)
    if (!dt) return
    // Bounded damped spring. Add a short impulse on direction change instead
    // of filtering the input to the camera. Extra subdivision limits overshoot.
    const k = 21 / Math.sqrt(mass)
    dx += clamp(vx, -0.24, 0.24) * k * 0.27 * mass
    dy -= clamp(vy, -0.24, 0.24) * k * 0.23 * mass
    for (let left = dt; left > 0; left -= 0.008) {
      const h = Math.min(0.008, left)
      dx -= h * (behind * k * k + 1.65 * k * dx)
      dy -= h * (rise * k * k + 1.65 * k * dy)
      behind = clamp(behind + h * dx, -0.036, 0.036)
      rise = clamp(rise + h * dy, -0.026, 0.026)
    }
    const blend = 1 - Math.exp(-14 * dt)
    forward += (clamp(speed / 3) - forward) * blend
    brake += (forward - clamp(speed / 3) - brake) * blend
    stride += ((running ? gait.walk : 0) - stride) * blend
    const reach = [0.6, 0.67, 0.98, 0.89, 0.71, 0.89][a.index]
    const blocked = ease((reach - near) / (reach - 0.22))
    crowded += (blocked - crowded) * (1 - Math.exp(-dt * 18))
    impact *= Math.exp(-dt * 8)
    const effort = engaged ? 0 : mix
    const dip = effort * Math.max(stride * 0.54, crowded * 0.8)
    view.reach = active
    view.pace = gait.pace
    view.x = mix * (behind - 0.012 * clamp(side / 3) + impact * tilt * 0.021) + dip * 0.039
    view.y =
      mix * (rise + gait.breath * 0.006 - 0.009 * gait.land - 0.012 * brake - 0.012 * impact) - 0.04 * dip
    view.z = mix * (0.026 * brake + 0.009 * gait.land) + 0.047 * dip
    view.roll = mix * (behind * 2.45 + 0.062 * clamp(side / 3) + impact * tilt * 0.095) - 0.31 * dip
    view.dip = dip
  }
  return view
}
