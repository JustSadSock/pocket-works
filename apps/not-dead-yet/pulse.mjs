// Two instrumental Sound stems plus two Sound field-recording sheets.
// Mechanical transients are baked once per kind. No per-frame synth graph or remote audio.
const clamp = (x, l = 0, h = 1) => Math.min(h, Math.max(l, x))
const cuts = {
  door: ['flat', 0.6, 1.4, 6],
  creak: ['flat', 4, 1.5, 6],
  drawer: ['flat', 8.85, 1.15, 6],
  cabinet: ['flat', 13, 1.5, 5],
  pistol: ['iron', 0.5, 0.9, 1.03],
  revolver: ['iron', 0.5, 0.98, 1.1, 0.76],
  automatic: ['iron', 0.5, 0.46, 0.82, 1.23],
  shotgun: ['iron', 4.74, 1.51, 1],
  glass: ['iron', 9.05, 1.25, 1],
}

// The apartment itself is the warning system. The creature tells are a bowed
// heating pipe, a dry ratchet and a squealing fan belt, never a synthesized voice.
function bake(context, id) {
  const hz = 24000,
    work = new Float32Array(hz * 2)
  let end = 0
  function layer(when, length, gain, start, finish, noise = 0, attack = 0.002, tail = 4, flutter = 0) {
    const offset = Math.floor(hz * when),
      n = Math.min(work.length - offset, Math.floor(length * hz))
    let phase = 0,
      lo = 0,
      sub = 0
    for (let i = 0; i < n; i++) {
      const f = i / n,
        t = i / hz,
        freq = start * Math.pow(finish / start, f)
      phase += (6.2831853 * freq) / hz
      lo += (2 * Math.random() - 1 - lo) * Math.min(0.97, (5 * freq) / hz)
      sub += (lo - sub) * Math.min(0.75, (1.1 * freq) / hz)
      const ring = Math.sin(phase) + 0.28 * Math.sin(phase * 2.03)
      const envelope =
        Math.min(1, t / attack, (n - i) / 120) *
        Math.exp(-tail * f) *
        (flutter ? 0.59 + 0.41 * Math.sin(t * flutter) : 1)
      work[offset + i] += envelope * gain * ((1 - noise) * ring + noise * 2.1 * (lo - sub))
    }
    end = Math.max(end, offset + n)
  }
  function knock(t, f, g = 1) {
    layer(t, 0.071, 0.27 * g, 2400, 540, 1)
    layer(t, 0.121, 0.21 * g, f, f * 0.57, 0.4)
  }
  function spring(t, g) {
    knock(t, 420, g)
    layer(t, 0.107, 0.075 * g, 1485, 1200)
    layer(t + 0.013, 0.09, 0.06 * g, 3030, 2130)
  }
  switch (id) {
    case 'step':
    case 'tile':
    case 'carpet':
    case 'vinyl': {
      const rug = id === 'carpet',
        tile = id === 'tile'
      layer(0, 0.17, rug ? 0.14 : 0.25, 116, 64, 0.36, 0.005)
      layer(0.047, 0.19, rug ? 0.11 : 0.22, rug ? 440 : 1390, 270, 1, 0.015)
      if (tile) {
        knock(0.024, 355, 0.54)
        layer(0.035, 0.12, 0.036, 2190, 1830)
      }
      if (id === 'step') layer(0.066, 0.21, 0.052, 268, 387, 0.19, 0.028, 2.3, 62)
      if (id === 'vinyl') layer(0.07, 0.11, 0.091, 840, 530, 0.76, 0.025)
      break
    }
    case 'phone':
      knock(0, 214, 0.88)
      knock(0.052, 360, 0.85)
      layer(0.068, 0.37, 0.076, 1300, 755, 1, 0.022)
      break
    case 'tap':
      layer(0.02, 1.92, 0.102, 1390, 842, 1, 0.13, 1.2, 118)
      for (let i = 0; i < 9; i++) layer(0.085 + i * 0.174, 0.098, 0.041, 411 + 81 * (i % 3), 877, 0.36, 0.011)
      break
    case 'lamp':
    case 'switch':
      knock(0, 960, 0.72)
      knock(0.031, 740, 0.52)
      break
    case 'cloth':
      // Sleeve over a cuff, first stretching and then coming back to rest.
      layer(0, 0.165, 0.114, 925, 330, 1, 0.043, 2.2)
      layer(0.198, 0.197, 0.078, 486, 1100, 1, 0.058, 3.2)
      break
    case 'servo':
      layer(0, 0.23, 0.087, 320, 1280, 0.4, 0.035, 1.8, 375)
      spring(0.145, 0.45)
      break
    case 'breath':
      layer(0, 0.74, 0.13, 520, 271, 1, 0.177, 2)
      layer(0.81, 0.81, 0.115, 760, 348, 1, 0.24, 1.85)
      break
    case 'hurt':
      knock(0, 117, 1.35)
      layer(0, 0.52, 0.34, 380, 56, 0.84, 0.018)
      layer(0.12, 0.28, 0.13, 200, 60, 0.75)
      break
    case 'forget':
      layer(0, 0.89, 0.23, 1330, 57, 1, 0.25, 2)
      layer(0.1, 0.91, 0.09, 276, 42, 0.28, 0.25, 2, 47)
      spring(0.63, 0.53)
      break
    case 'implant':
      layer(0, 0.44, 0.31, 220, 510, 0.93, 0.073, 2.5, 172)
      spring(0.27, 1.14)
      knock(0.37, 92, 1.33)
      break
    case 'pickup':
      layer(0, 0.18, 0.15, 3200, 650, 1, 0.034)
      spring(0.086, 0.76)
      break
    case 'radio':
    case 'tv':
      knock(0, 535, 0.73)
      layer(0.021, 0.81, 0.22, id === 'tv' ? 4300 : 1270, 654, 1, 0.023, 2.6, id === 'tv' ? 198 : 33)
      layer(0.025, 0.45, 0.066, 100, 100, 0.22)
      if (id === 'radio') layer(0.17, 0.38, 0.04, 596, 2133, 0.32, 0.035)
      break
    case 'ring':
      for (let j = 0; j < 2; j++)
        for (let i = 0; i < 5; i++) {
          const t = j * 0.61 + i * 0.066
          layer(t, 0.23, 0.115, 1229, 1227, 0, 0.002, 3)
          layer(t, 0.19, 0.08, 1717, 1714, 0, 0.002, 3)
          layer(t, 0.16, 0.056, 2311, 2300, 0.19)
        }
      break
    case 'growl':
      layer(0, 0.68, 0.27, 87, 59, 0.24, 0.043, 1.9, 68)
      layer(0.01, 0.54, 0.19, 381, 137, 0.56, 0.046, 2.1, 68)
      break
    case 'insect':
      for (let i = 0; i < 5; i++) knock(i * 0.049, 1850 - i * 74, 0.67)
      layer(0.012, 0.47, 0.13, 3000, 871, 0.91, 0.11, 2, 166)
      break
    case 'scream':
      layer(0, 0.47, 0.128, 1690, 452, 0.45, 0.044, 1.62, 141)
      layer(0, 0.55, 0.23, 2370, 278, 1, 0.09, 1.8)
      break
    case 'hiss':
      layer(0, 0.65, 0.27, 3420, 940, 1, 0.071, 2.2)
      break
    case 'reload':
      spring(0, 1)
      layer(0.085, 0.24, 0.18, 1472, 608, 1, 0.016)
      knock(0.25, 391, 0.82)
      break
    case 'rack':
      spring(0, 1.2)
      spring(0.082, 1.08)
      break
    case 'equip':
      layer(0, 0.22, 0.25, 1370, 300, 1, 0.043)
      spring(0.115, 0.73)
      break
    case 'dry':
      spring(0, 0.86)
      break
    case 'brass':
      layer(0, 0.14, 0.13, 3260, 2860)
      layer(0.052, 0.091, 0.09, 3895, 2880)
      break
    case 'hit':
      knock(0, 162, 1.33)
      layer(0.024, 0.235, 0.42, 530, 124, 0.96, 0.009, 3.6, 260)
      break
    case 'impact':
      knock(0, 94, 1.4)
      layer(0, 0.43, 0.27, 2250, 68, 1)
      break
    case 'ricochet':
      layer(0, 0.11, 0.26, 3450, 2220, 1)
      layer(0.011, 0.14, 0.081, 1829, 765)
      break
    case 'axe':
      layer(0, 0.23, 0.46, 940, 115, 1, 0.063, 2.3)
      layer(0.065, 0.19, 0.14, 240, 60, 0.42)
      break
    case 'bio':
      layer(0, 0.41, 0.37, 246, 42, 0.32)
      layer(0, 0.49, 0.55, 910, 121, 0.91, 0.013, 2.72, 265)
      spring(0.013, 0.85)
      break
    case 'arc':
      layer(0, 0.35, 0.36, 3040, 217, 0.93, 0.009, 3.3, 95)
      layer(0.014, 0.24, 0.21, 688, 77, 0.28, 0.004, 3.1, 316)
      break
    case 'flame':
      layer(0, 0.46, 0.57, 820, 142, 1, 0.036, 2.5)
      layer(0, 0.31, 0.32, 98, 48, 0.48)
      break
    case 'pistol':
    case 'revolver':
    case 'automatic':
    case 'shotgun':
      layer(0, 0.21, 0.41, id === 'shotgun' ? 109 : 178, 42, 0.25, 0.001, 5)
      layer(0, 0.16, 0.32, 3600, 216, 1, 0.001, 6)
      spring(0.037, 0.52)
      break
    case 'door':
    case 'drawer':
    case 'cabinet':
    case 'creak':
      if (id === 'door' || id === 'creak') layer(0.071, 0.61, 0.087, 390, 280, 0.33, 0.056, 1.6, 80)
      else layer(0.04, 0.31, 0.17, 380, 740, 1, 0.038)
      knock(0, id === 'drawer' ? 326 : 166, 0.78)
      break
    case 'glass':
      for (let i = 0; i < 8; i++) layer(0.017 * i, 0.22, 0.077, 2110 + i * 272, 1830 + i * 262, 0.46)
      break
    default:
      return null
  }
  const buffer = context.createBuffer(1, end, hz)
  buffer.getChannelData(0).set(work.subarray(0, end))
  return buffer
}

// Blend the tail into the head once, then native looping needs neither timers nor drift correction.
function splice(buffer) {
  const n = Math.floor(buffer.sampleRate * 0.19),
    start = buffer.length - n
  if (start < n) return 0
  for (let i = 0; i < buffer.numberOfChannels; i++) {
    const channel = buffer.getChannelData(i)
    for (let k = 0; k < n; k++) {
      const a = (Math.PI * 0.5 * k) / n
      channel[start + k] = channel[start + k] * Math.cos(a) + channel[k] * Math.sin(a)
    }
  }
  return n / buffer.sampleRate
}

export function createPulse() {
  let context,
    limiter,
    ambient,
    combatBus,
    master,
    listener,
    occlusion,
    intact = false
  let volume = 0.86,
    music = 0.74,
    paused = false,
    mix = 0,
    update = 0,
    queued = ''
  const sheets = {},
    local = new Map(),
    active = new Set(),
    recent = new Map()
  function levels() {
    if (!context) return
    const t = context.currentTime
    master.gain.setTargetAtTime(paused ? 0 : volume, t, 0.05)
    ambient.gain.setTargetAtTime(music * (1.04 - 0.89 * mix), t, 0.24)
    combatBus.gain.setTargetAtTime(music * 0.32 * mix, t, 0.18)
  }
  async function fetchTrack(name, bus) {
    try {
      const r = await fetch(new URL('./audio/' + name + '.mp3', import.meta.url))
      if (!r.ok) return
      const b = await context.decodeAudioData(await r.arrayBuffer())
      if (!bus) {
        sheets[name] = b
        return
      }
      const s = context.createBufferSource()
      s.buffer = b
      s.loop = true
      s.loopStart = splice(b)
      s.connect(bus)
      s.start()
    } catch {
      /* Silent music stem or procedural transient until this session ends. */
    }
  }
  function unlock() {
    try {
      if (!context) {
        const AC = window.AudioContext || window.webkitAudioContext
        if (!AC) return
        context = new AC({ latencyHint: 'interactive' })
        limiter = context.createDynamicsCompressor()
        limiter.threshold.value = -13
        limiter.ratio.value = 5
        limiter.knee.value = 12
        limiter.attack.value = 0.004
        limiter.release.value = 0.17
        master = context.createGain()
        master.gain.value = 0
        master.connect(limiter).connect(context.destination)
        ambient = context.createGain()
        combatBus = context.createGain()
        ambient.gain.value = combatBus.gain.value = 0
        ambient.connect(master)
        combatBus.connect(master)
        levels()
        fetchTrack('flat')
        fetchTrack('iron')
        fetchTrack('radiator', ambient)
        fetchTrack('piston', combatBus)
      }
      if (context.state !== 'running') context.resume().catch(() => {})
    } catch {
      /* Audio is optional on embedded browsers. */
    }
  }
  function sound(id, pos, level = 1) {
    // Stop new effects in the inventory. Confirm the
    // last fitting, when play resumes and iOS has actually unlocked the device.
    if (context && paused && ['rack', 'implant', 'equip'].includes(id)) queued = id
    if (!context || paused || volume <= 0 || level <= 0 || context.state !== 'running') return
    const t = context.currentTime
    if (active.size >= 24 || t - (recent.get(id) ?? -1) < 0.037) return
    recent.set(id, t)
    if (!local.has(id)) local.set(id, bake(context, id))
    const raw = local.get(id),
      cut = cuts[id],
      sample = cut && sheets[cut[0]]
    if (!raw && !sample) return
    let pan = 0,
      amount = level * (0.94 + Math.random() * 0.11),
      frequency = 16500
    if (listener && Number.isFinite(pos?.x) && Number.isFinite(pos?.z)) {
      const dx = pos.x - listener.x,
        dz = pos.z - listener.z,
        d = Math.hypot(dx, dz)
      const side = (dx * Math.cos(listener.yaw) - dz * Math.sin(listener.yaw)) / Math.max(0.1, d)
      pan = clamp(side * (intact ? 0.93 : 0.57), -0.96, 0.96)
      frequency = intact ? 15800 : 4300
      if (!intact && side < 0) {
        amount *= 1 + 0.39 * side
        frequency += 2200 * side
      }
      amount /= 1 + 0.17 * d + 0.033 * d * d
      if (d > 0.45 && occlusion && !occlusion(listener.x, listener.z, pos.x, pos.z)) {
        amount *= 0.5
        frequency = 790
      }
    }
    if (amount < 0.003) return
    const gain = context.createGain(),
      filter = context.createBiquadFilter()
    gain.gain.value = amount
    filter.type = 'lowpass'
    filter.frequency.value = frequency
    filter.Q.value = 0.33
    filter.connect(gain)
    const stereo = context.createStereoPanner?.()
    if (stereo) {
      stereo.pan.value = pan
      gain.connect(stereo)
      stereo.connect(master)
    } else gain.connect(master)
    active.add(gain)
    let playing = 0
    const rate = 0.956 + Math.random() * 0.088
    function play(buffer, start, duration, amplitude, speed = 1) {
      const source = context.createBufferSource(),
        env = context.createGain()
      const len = Math.min(duration, buffer.duration - start),
        end = t + len / (rate * speed)
      source.buffer = buffer
      source.playbackRate.value = rate * speed
      env.gain.setValueAtTime(0, t)
      env.gain.linearRampToValueAtTime(amplitude, t + 0.001)
      env.gain.setValueAtTime(amplitude, Math.max(t + 0.002, end - 0.047))
      env.gain.linearRampToValueAtTime(0, end)
      source.connect(env)
      env.connect(filter)
      playing++
      source.onended = () => {
        source.disconnect()
        env.disconnect()
        if (!--playing) {
          filter.disconnect()
          gain.disconnect()
          stereo?.disconnect()
          active.delete(gain)
        }
      }
      source.start(t, start, len)
    }
    if (raw) play(raw, 0, raw.duration, sample ? 0.54 : 1)
    if (sample) play(sample, cut[1], cut[2], cut[3], cut[4])
  }
  function tick(dt, p, combat, has, clear) {
    listener = p
    intact = has('ear')
    occlusion = clear
    if (queued && !paused && context?.state === 'running') {
      sound(queued)
      queued = ''
    }
    const target = clamp(combat)
    mix += (target - mix) * (1 - Math.exp(-dt * (target > mix ? 4 : 0.78)))
    update -= dt
    if (update <= 0) {
      update = 0.08
      levels()
    }
  }
  function set(v, m) {
    volume = clamp(v)
    music = clamp(m)
    levels()
  }
  function pause(b) {
    paused = b
    levels()
    if (!context) return
    if (b) context.suspend().catch(() => {})
    else if (context.state !== 'running') context.resume().catch(() => {})
  }
  return { unlock, set, pause, sound, tick }
}
