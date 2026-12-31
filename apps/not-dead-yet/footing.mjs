// The pile ends at the woven rectangle in interior.mjs. Sample the sole, not
// the room name or the camera, so one foot can already be on bare parquet.
export function surface(r, x, z) {
  const { type } = r
  if (type === 'bath' || type === 'wc' || type === 'balcony') return 'tile'
  if (
    (type === 'living' || type === 'bed' || type === 'entry') &&
    Math.abs(x - r.x) < Math.min(r.w * 0.57, 3.02) / 2 &&
    Math.abs(z - r.z) < Math.min(r.d * 0.467, 2.126) / 2
  )
    return 'carpet'
  return type === 'hall' || type === 'entry' || type === 'kitchen' ? 'vinyl' : 'step'
}

const clamp = (n) => Math.min(1, Math.max(0, n))
const pi = Math.PI
const first = 0.22 * pi

// Presentation only. Never move the player, rotate the aim ray or consume the
// run's random sequence. All distances are in metres, angles in radians.
export function footing(p, has, sound, options) {
  const gait = { tick, height: 0, sway: 0, roll: 0, pace: 0, walk: 0, land: 0, breath: 0 }
  let heel = first,
    side = -1,
    dashTravel = 0
  let contactAge = 1,
    weight = 0,
    lateral = 0,
    lift = 0,
    chest = 0,
    offset = 0,
    tilt = 0
  let air = 0,
    effort = 0

  function plant(r, speed, landing) {
    const x = p.x + side * 0.095 * Math.cos(p.yaw)
    const z = p.z - side * 0.095 * Math.sin(p.yaw)
    const floor = surface(r, x, z)
    const soft = has('tread')
    const piston = side < 0 ? has('dash') : has('stride') || has('kick')
    const limp = !soft && !has('stride') && !has('dash')
    const force = landing ? 1 : (0.3 + 0.62 * clamp(speed / 3.6)) * (limp ? 1 + side * 0.13 : 1)
    weight = force * (floor === 'carpet' ? 0.81 : 1) * (soft ? 0.68 : 1)
    sound(floor, null, (soft ? 0.29 : 0.91) * force)
    if (piston && !landing) sound('servo', null, (soft ? 0.19 : 0.55) * force)
    side = -side
  }

  function tick(dt, dx, dz, r, running) {
    if (!(dt > 0)) return
    const distance = Math.hypot(dx, dz)
    const speed = distance / dt
    const weak = !has('stride') && !has('tread') && !has('dash')
    const move = clamp(speed / 2.31)
    const response = 1 - Math.exp(-dt * 14)
    gait.walk += (move - gait.walk) * response
    const across = (Math.cos(p.yaw) * dx - Math.sin(p.yaw) * dz) / dt
    lateral += (Math.max(-1, Math.min(1, across / 3)) - lateral) * response
    contactAge += dt

    // A lunge is one push and one landing. Do not multiply steps by dash speed.
    if (p.dash > 0) {
      dashTravel += distance
    } else {
      if (dashTravel > 0.2) {
        gait.pace = heel
        heel += pi
        contactAge = 0
        plant(r, speed, true)
      }
      dashTravel = 0
      // A shorter weak-side stride gives the unmodified walk an uneven cadence.
      // Longer strides keep the late-game sprint under 4.4 contacts per second.
      const stride = 0.51 + 0.156 * speed
      const bias = weak ? 0.105 * side : 0
      const rate = Math.min(distance / dt / stride / (1 + bias), 4.4)
      const advance = pi * Math.min(rate * dt, 0.8)
      gait.pace += advance
      if (gait.pace >= heel) {
        contactAge = (dt * (gait.pace - heel)) / advance
        // Carry the leftover time at the other foot’s cadence, even on slow frames.
        const next = Math.min(distance / dt / stride / (1 - bias), 4.4)
        gait.pace = heel + pi * Math.min(next * contactAge, 0.8)
        heel += pi
        plant(r, speed, false)
      }
    }

    // Pulse's breathing sample contains one inhalation and one exhalation.
    // The shortest cycle is two seconds, leaving the end of the sample clear.
    const fatigue = clamp((47 - p.stamina) / 40)
    const exertion = has('breath') ? 0.16 : running ? 0.73 : 0.26
    const load = Math.max(fatigue, exertion * move)
    effort += (load - effort) * (1 - Math.exp(-dt * (load > effort ? 2.4 : 0.67)))
    air += dt * (0.24 + 0.26 * effort)
    if (air >= 1) {
      air %= 1
      if (effort > 0.38) sound('breath', null, (effort - 0.38) * 1.52)
    }

    const breath = -Math.cos(2 * pi * air) * (0.32 + 0.68 * effort)
    const t = contactAge / 0.039
    const land = weight * t * Math.exp(1 - t)
    const phase = gait.pace - first
    const lean = Math.cos(phase - 0.65)
    const bend = weak ? 0.006 * lean : 0
    const rise = -Math.cos(phase * 2) * (running ? 0.014 : 0.01)
    const settle = 1 - Math.exp(-dt * 31)
    lift += ((rise + bend) * gait.walk - land * 0.011 - lift) * settle
    offset += ((weak ? -0.017 : -0.01) * gait.walk * lean - lateral * 0.009 - offset) * settle
    tilt += (gait.walk * lean * (weak ? 0.004 : 0.002) - lateral * 0.005 - tilt) * settle
    chest += (breath * 0.004 - chest) * response
    const free = options.calm ? 0 : 1 - p.aim
    gait.height = (lift + chest) * free
    gait.sway = offset * free
    gait.roll = tilt * free
    gait.breath = options.calm ? 0 : breath
    gait.land = options.calm ? 0 : Math.min(1, land)
  }

  return gait
}
