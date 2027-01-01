// Short modal impacts. Each excitation is generated at contact time; the
// scheduler keeps the dominant hits when several bodies land together.
const materials = {
  bed: {
    modes: [
      [224, 1],
      [367, 0.56],
      [779, 0.29],
    ],
    filter: 1650,
    tail: 0.081,
  },
  rail: {
    modes: [
      [412, 0.95],
      [696, 0.8],
      [1240, 0.44],
      [2195, 0.18],
    ],
    filter: 2760,
    tail: 0.124,
  },
  die: {
    modes: [
      [1190, 0.71],
      [1820, 0.84],
      [3112, 0.53],
      [4650, 0.2],
    ],
    filter: 4300,
    tail: 0.095,
  },
}
export function strikeBus() {
  let audio,
    master,
    noise,
    enabled = false,
    starts = []
  function unlock(on) {
    enabled = on
    if (!on) {
      if (master) {
        master.gain.cancelScheduledValues(audio.currentTime)
        master.gain.setTargetAtTime(0, audio.currentTime, 0.004)
      }
      return
    }
    try {
      if (!window.AudioContext) return
      if (!audio) {
        audio = new AudioContext()
        master = audio.createGain()
        const limiter = audio.createDynamicsCompressor()
        limiter.threshold.value = -14
        limiter.knee.value = 8
        limiter.ratio.value = 6
        limiter.attack.value = 0.002
        limiter.release.value = 0.09
        master.connect(limiter)
        // A few quiet, damped reflections give the short transients some space.
        const room = audio.createBiquadFilter()
        room.type = 'lowpass'
        room.frequency.value = 3200
        master.connect(room)
        for (const [time, level] of [[0.013, 0.13], [0.023, 0.08], [0.039, 0.045]]) {
          const echo = audio.createDelay(0.06)
          echo.delayTime.value = time
          const send = audio.createGain()
          send.gain.value = level
          room.connect(echo)
          echo.connect(send)
          send.connect(limiter)
        }
        limiter.connect(audio.destination)
        noise = audio.createBuffer(1, Math.ceil(audio.sampleRate * 0.28), audio.sampleRate)
        const samples = noise.getChannelData(0)
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
      }
      if (audio.state !== 'running') audio.resume().catch(() => {})
      master.gain.setTargetAtTime(0.87, audio.currentTime, 0.004)
    } catch {
      enabled = false
    }
  }
  function play(events) {
    if (!enabled || !audio || document.hidden || !events.length) return
    const now = audio.currentTime
    starts = starts.filter((t) => now - t < 0.085)
    for (const hit of events.sort((a, b) => b.speed - a.speed).slice(0, 3)) {
      if (starts.length >= 8) break
      const t = now + Math.random() * 0.003
      starts.push(t)
      const material = materials[hit.type]
      const pitch = (0.975 + 0.05 * Math.random()) / hit.size
      const energy = Math.min(1, (hit.speed / 25) ** 0.82)
      const gain = (0.019 + 0.225 * energy) * (hit.type === 'die' ? 0.72 : 1)
      const duration = material.tail * hit.size * (0.64 + 0.54 * energy) * (0.95 + 0.1 * Math.random())
      const pan = audio.createStereoPanner?.() || audio.createGain()
      if (pan.pan) pan.pan.value = Math.min(0.88, Math.max(-0.88, hit.pan * 0.8))
      pan.connect(master)
      function excite(node, level, length, to = pan) {
        const amp = audio.createGain()
        amp.gain.setValueAtTime(0.00001, t)
        amp.gain.linearRampToValueAtTime(gain * level, t + 0.0009)
        amp.gain.exponentialRampToValueAtTime(0.00001, t + length)
        node.connect(amp)
        amp.connect(to)
        if (node.buffer) node.start(t, Math.random() * 0.16)
        else node.start(t)
        node.stop(t + length + 0.002)
      }
      const source = audio.createBufferSource(),
        filter = audio.createBiquadFilter()
      source.buffer = noise
      filter.type = 'bandpass'
      filter.Q.value = 0.63
      filter.frequency.value = material.filter * pitch * (0.68 + energy * 0.74)
      filter.connect(pan)
      excite(source, 1.9, duration * 0.56, filter)
      for (const [frequency, weight] of material.modes) {
        const mode = audio.createOscillator()
        const hz = frequency * pitch
        mode.frequency.setValueAtTime(hz * 1.05, t)
        mode.frequency.exponentialRampToValueAtTime(hz, t + 0.012)
        excite(mode, weight * 0.82, duration * (0.6 + 0.4 * weight))
      }
    }
  }
  return { unlock, play }
}
