import { turn, compose, pose, identity, dice } from './geometry.js'
import { drawDie, canvasSize } from './render.js'
const reduce = matchMedia('(prefers-reduced-motion: reduce)')
export function arrange(w, h) {
  const rows =
    w / h >= 2.62
      ? [[0, 1, 2, 3, 4, 5, 6]]
      : w / h >= 1.12
        ? [
            [2, 6, 5],
            [0, 1, 3, 4],
          ]
        : [
            [6, 5],
            [1, 2, 0],
            [3, 4],
          ]
  const radius = Math.min(w / Math.max(...rows.map((r) => r.length)), h / rows.length) * 0.433
  return rows.flatMap((row, y) =>
    row.map((i, x) => ({
      i,
      r: radius,
      x: w / 2 + (x - (row.length - 1) / 2) * radius * 2.21,
      y: h / 2 + (y - (rows.length - 1) / 2) * radius * 2.22,
    })),
  )
}
export function drawSet(c, set, w, h, orientation = identity()) {
  const spots = arrange(w, h)
  for (const { i, r, x, y } of spots)
    drawDie(c, i, set[i], x, y, r, compose(orientation, pose(i, set[i].style)))
  return spots
}
export function createStage(canvas, state, pick) {
  let drag = null,
    frame,
    open = 0,
    vx = 0,
    vy = 0,
    spin = 0,
    rotation = identity(),
    spots = [],
    previous = 0
  const request = () => {
    if (!frame && !document.hidden) frame = requestAnimationFrame(paint)
  }
  function paint(time) {
    frame = 0
    const { selected: i, set, all, split } = state
    const dt = Math.min(40, time - previous || 16)
    previous = time
    if (reduce.matches) {
      open = +split
      vx = vy = spin = 0
    }
    if (!drag) {
      rotation = compose(turn(vy * dt, vx * dt), rotation)
      const slow = Math.exp(-dt / 147)
      vx *= slow
      vy *= slow
      if (Math.abs(vx) + Math.abs(vy) < 0.00008) vx = vy = 0
    }
    open += (+split - open) * (1 - Math.exp(-dt / 100))
    if (Math.abs(+split - open) < 0.002) open = +split
    spin *= Math.exp(-dt / 110)
    if (spin < 0.002) spin = 0
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    const c = canvasSize(canvas, w, h)
    const view = compose(turn(spin * 0.24, spin, -spin * 0.09), rotation)
    if (all) {
      c.save()
      c.translate(0, 10)
      spots = drawSet(c, set, w, h - 54, view)
      c.restore()
    } else {
      const r = Math.min(w * 0.409, (h - 32) * 0.46)
      drawDie(c, i, set[i], w / 2, h / 2 - 12, r, compose(view, pose(i, set[i].style)), open)
    }
    document.getElementById('loading').hidden = true
    if (vx || vy || spin || open !== +split) request()
  }
  function move(e) {
    if (!drag || e.pointerId !== drag.id) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y,
      dt = Math.max(10, e.timeStamp - drag.time)
    const k = 3.5 / Math.max(245, Math.min(canvas.clientWidth, canvas.clientHeight))
    if (!dx && !dy) return
    drag.distance += Math.hypot(dx, dy)
    rotation = compose(turn(dy * k, dx * k), rotation)
    vx = Math.max(-0.012, Math.min(0.012, (dx * k) / dt))
    vy = Math.max(-0.012, Math.min(0.012, (dy * k) / dt))
    drag.x = e.clientX
    drag.y = e.clientY
    drag.time = e.timeStamp
    request()
  }
  canvas.onpointerdown = (e) => {
    if (drag || e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    vx = vy = spin = 0
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, distance: 0, time: e.timeStamp, start: rotation }
  }
  canvas.onpointermove = move
  canvas.onpointerup = (e) => {
    if (!drag || drag.id !== e.pointerId) return
    if (e.timeStamp - drag.time > 60 || drag.distance < 6) vx = vy = 0
    if (state.all && drag.distance < 6) {
      const rect = canvas.getBoundingClientRect()
      const hit = spots.find(
        (p) => Math.hypot(p.x - e.clientX + rect.left, p.y + 10 - e.clientY + rect.top) < p.r * 1.08,
      )
      if (hit) pick(hit.i)
    }
    drag = null
    request()
  }
  canvas.onlostpointercapture = (e) => {
    if (drag?.id === e.pointerId) {
      rotation = drag.start
      drag = null
      vx = vy = 0
      request()
    }
  }
  canvas.onkeydown = (e) => {
    const step = { ArrowLeft: [0, -0.22], ArrowRight: [0, 0.22], ArrowUp: [-0.22, 0], ArrowDown: [0.22, 0] }[
      e.key
    ]
    if (step) {
      e.preventDefault()
      rotation = compose(turn(...step), rotation)
      request()
    }
    if (e.key === 'Home') reset()
  }
  function reset(amount = 0.44) {
    drag = null
    vx = vy = 0
    spin = amount
    rotation = identity()
    request()
  }
  new ResizeObserver(request).observe(canvas)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelAnimationFrame(frame)
      frame = vx = vy = 0
      drag = null
    } else request()
  })
  return {
    request,
    reset,
    photo() {
      const photo = document.createElement('canvas')
      photo.width = 2000
      photo.height = state.all ? 1460 : 2000
      const c = photo.getContext('2d')
      c.fillStyle = '#f6f3ed'
      c.fillRect(0, 0, photo.width, photo.height)
      const i = state.selected,
        d = state.set[i]
      if (state.all) drawSet(c, state.set, photo.width, photo.height, rotation)
      else drawDie(c, i, d, 1000, 970, 875, compose(rotation, pose(i, d.style)), +state.split)
      return photo
    },
  }
}
let audio,
  last = 0
export function tap(kind, size) {
  if (!window.AudioContext || document.hidden || Date.now() - last < 65) return
  last = Date.now()
  try {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') audio.resume().catch(() => {})
    const random = () => 0.97 + Math.random() * 0.06
    const strength = kind === 'open' ? 0.78 : kind === 'click' ? 0.65 : 1
    for (let i = 0; i < (kind === 'build' ? 3 : kind === 'open' ? 2 : 1); i++) {
      const t = audio.currentTime + i * 0.072
      const pitch = (1230 - 62 * size) * random() * (1 - 0.1 * i) * strength
      const gain = audio.createGain()
      gain.gain.setValueAtTime((0.034 * strength) / (1 + i * 0.4), t)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.094 * random())
      gain.connect(audio.destination)
      const buffer = audio.createBuffer(1, Math.floor(audio.sampleRate * 0.019), audio.sampleRate)
      const samples = buffer.getChannelData(0)
      for (let j = 0; j < samples.length; j++) samples[j] = (Math.random() - 0.5) * (1 - j / samples.length)
      const noise = audio.createBufferSource()
      noise.buffer = buffer
      noise.connect(gain)
      noise.start(t)
      for (const ratio of [1, 2.37]) {
        const ring = audio.createOscillator()
        ring.frequency.value = pitch * ratio
        ring.connect(gain)
        ring.start(t)
        ring.stop(t + 0.105)
      }
    }
  } catch {
    /* Sound is optional, including in private browsing. */
  }
}
