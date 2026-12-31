// The Art of Forging · all samples are synthesized locally in this module.
const random = (a, b) => a + (b - a) * Math.random();
const unit = (x) => Math.max(0, Math.min(1, x));
const noise = () => Math.random() * 2 - 1;
const tau = Math.PI * 2;
const pitch = (n) => 440 * 2 ** ((n - 69) / 12);

// Sum damped resonators by recurrence. Decay is the time for a 60 dB fall.
// No bank of long-lived OscillatorNodes in a burst of closely spaced hits.
function mode(samples, rate, hz, strength, decay, delay = 0) {
  if (hz > rate * 0.46) return;
  const r = Math.exp(-6.91 / (rate * decay)),
    w = (tau * hz) / rate;
  const a = 2 * r * Math.cos(w),
    b = r * r;
  const start = Math.round(delay * rate),
    stop = Math.min(samples.length, start + Math.ceil(rate * decay));
  let prev = 0,
    y = strength * Math.sin(w);
  for (let i = start; i < stop; i++) {
    samples[i] += y;
    const next = a * y - b * prev;
    prev = y;
    y = next;
  }
}

// Airborne dust, friction and short collisions excite several spectral bands.
function grit(samples, rate, start, span, strength, cutoff, attack = 0.08) {
  const a = 1 - Math.exp((-tau * cutoff) / rate);
  let z = 0,
    low = 0;
  const offset = Math.floor(rate * start),
    n = Math.floor(span * rate);
  for (let i = 0; i < n && i + offset < samples.length; i++) {
    z += a * (noise() - z);
    low += a * 0.18 * (z - low);
    const q = i / n;
    samples[offset + i] += (z - low) * strength * Math.min(1, q / attack) * (1 - q) * (1 - q);
  }
}

function impact(x, sr, { tool, power, t, h, support, u, material }) {
  const heat = unit((t - 85) / (material === 'copper' ? 730 : 1060));
  const heavy = tool === 'sledge',
    narrow = tool === 'peen' || tool === 'stamp';
  const edge = Math.abs(2 * u - 1),
    thickness = Math.min(2.4, Math.max(0.24, h / 11));
  const mass = heavy ? 1.32 : narrow ? 0.76 : tool === 'round' ? 0.88 : 1;
  const force = 0.205 + 0.735 * Math.sqrt(power);
  const brightness = (1 - 0.49 * heat) * (narrow ? 1.24 : heavy ? 0.84 : 1);
  const overhang = support !== 'face';
  const hardness = material === 'steel' ? 1.09 : material === 'copper' ? 0.76 : 1;
  const barPitch = hardness * (1 - 0.12 * heat) * thickness ** 0.23 * random(0.978, 1.022);
  const ring = (1 - 0.54 * heat) * hardness * random(0.92, 1.09);
  const foot = force * mass;
  // Contact and stump. The leading edge lasts only a few milliseconds.
  grit(x, sr, 0, 0.013 * mass, 0.76 * force * (0.43 + brightness), 10700 * brightness, 0.013);
  grit(x, sr, 0.001, 0.037 * mass, 0.64 * foot, 1520 / mass, 0.022);
  mode(x, sr, random(101, 108), 0.21 * foot, 0.157 * mass, 0.001);
  mode(x, sr, random(204, 212), 0.16 * foot, 0.117, 0.0018);
  mode(x, sr, 405 / mass, 0.14 * force, 0.062);
  // Anvil. The two sides couple to different modes at the horn.
  const anvil = overhang ? 1.168 : 1;
  const fundamental = anvil * random(0.996, 1.004);
  for (const [hz, g, decay] of [
    [641, 0.071, 0.28],
    [1096, 0.063, 0.19],
    [1575, 0.088, 0.34],
    [2974, 0.128, 0.44],
    [3277, 0.089, 0.29],
    [4283, 0.126, 0.52],
    [4291, 0.056, 0.34],
    [5051, 0.091, 0.27],
    [6428, 0.058, 0.32],
  ]) {
    const level = (hz > 1800 ? brightness : 0.84) * force * (overhang ? 0.84 : 1);
    mode(
      x,
      sr,
      hz * fundamental,
      g * level * random(0.84, 1.16),
      decay * (0.72 + 0.48 * ring),
      random(0, 0.00045),
    );
  }
  // Position on the bar changes coupling independently for each partial.
  for (const [i, hz] of [468, 1277, 2468, 3919, 6028].entries()) {
    const coupling = 0.22 + 0.78 * Math.abs(Math.cos((i + 1) * Math.PI * u));
    mode(
      x,
      sr,
      hz * barPitch,
      force * coupling * (0.131 - i * 0.007) * hardness,
      (0.47 - 0.047 * i) * ring * (1 + edge * 0.34),
    );
  }
  // Recontact of tongs, small scale settling on the face.
  const bounce = random(0.026, 0.082) * mass;
  const release = random(0.44, 1.21) * force * (1 - 0.36 * heat);
  const rattle = tool === 'stamp' ? 1.35 : narrow ? 1.22 : 1;
  grit(x, sr, bounce, 0.019, 0.32 * release, 7800);
  for (const f of [4283, 5051, 6428]) {
    mode(x, sr, f * fundamental, 0.056 * release * rattle, 0.21 * ring, bounce);
  }
  // Small secondary rattles are sparse compared with the solid first contact.
  if (Math.random() < 0.4 || tool === 'stamp') {
    const d = bounce + random(0.031, 0.092);
    grit(x, sr, d, 0.011, 0.12 * release, 6800);
    mode(x, sr, 6428 * fundamental, 0.035 * release, 0.22, d);
    mode(x, sr, 5028 * fundamental, 0.024 * release, 0.12, d);
  }
  mode(x, sr, 3150 * barPitch, 0.034 * force, 0.14 * ring, bounce);
  grit(x, sr, bounce, 0.009, 0.105 * force, 5100);
  for (let i = 0; i < heat * power * 6; i++) {
    const d = random(0.048, 0.22);
    grit(x, sr, d, 0.004, 0.042, 7120);
    mode(x, sr, random(2100, 6300), 0.009, 0.022, d);
  }
}

function friction(x, sr, file, power, h, speed, dir) {
  const span = random(0.147, 0.186),
    rate = (file ? random(118, 152) : random(21, 36)) * (0.64 + speed * 0.73);
  const gain = (0.45 + 0.55 * power) * (0.68 + 0.39 * speed) * (file ? (dir > 0 ? 0.75 : 1) : 0.63);
  grit(x, sr, 0, span, gain * 0.29, file ? 3180 : 1280, 0.27);
  // A slightly irregular train of tooth contacts accelerates then slows.
  for (let t = 0; t < span; t += random(0.88, 1.11) / (rate * (0.54 + Math.sin((Math.PI * t) / span)))) {
    const level = gain * Math.sin((Math.PI * t) / span) * random(0.52, 1);
    grit(x, sr, t, file ? 0.007 : 0.034, level * 0.26, file ? 6800 : 1940);
    if (file) {
      mode(x, sr, 765 + 0.5 * h, 0.088 * level, 0.036, t);
      mode(x, sr, 1720 + Math.min(h, 35) * 17, 0.105 * level, 0.034, t);
      mode(x, sr, random(3840, 4120), 0.058 * level, 0.047, t);
    }
  }
  mode(x, sr, random(264, 303), 0.031 * gain, 0.135);
}

// Three original twelve-bar phrases, in 6/8. Each row holds bass, two
// plucked chord tones and a separate pipe line in eighth-note time.
const tunes = [
  [
    [38, 57, 65, [69, 0, 72, 74, 0, 76]],
    [41, 57, 60, [77, 0, 0, 76, 72, 0]],
    [36, 55, 64, [67, 0, 69, 72, 0, 64]],
    [43, 59, 62, [67, 0, 0, 0, 0, 0]],
    [38, 53, 57, [69, 0, 72, 74, 76, 77]],
    [45, 60, 64, [76, 0, 72, 69, 0, 0]],
    [43, 59, 62, [71, 0, 74, 76, 0, 74]],
    [38, 57, 65, [74, 0, 0, 0, 0, 0]],
    [34, 53, 62, []],
    [36, 55, 64, []],
    [38, 57, 62, []],
    [0, 0, 0, []],
  ],
  [
    [43, 58, 62, [74, 0, 70, 69, 0, 67]],
    [38, 53, 57, [65, 0, 0, 0, 69, 0]],
    [41, 57, 60, [72, 0, 69, 67, 65, 64]],
    [36, 55, 64, [67, 0, 0, 0, 0, 0]],
    [43, 58, 62, [74, 0, 77, 76, 0, 74]],
    [41, 57, 60, [72, 0, 69, 72, 0, 0]],
    [45, 60, 64, [76, 0, 72, 69, 0, 72]],
    [38, 53, 57, [74, 0, 0, 0, 0, 0]],
    [43, 58, 62, []],
    [45, 57, 64, []],
    [38, 53, 62, []],
    [0, 0, 0, []],
  ],
  [
    [38, 57, 62, [65, 0, 64, 62, 0, 0]],
    [41, 57, 60, [69, 0, 0, 67, 0, 65]],
    [43, 59, 62, [67, 0, 69, 71, 0, 74]],
    [36, 55, 64, [72, 0, 0, 0, 0, 0]],
    [38, 57, 65, [77, 0, 76, 74, 0, 72]],
    [41, 57, 60, [69, 0, 72, 77, 0, 0]],
    [36, 55, 64, [76, 0, 74, 72, 0, 67]],
    [43, 59, 62, [71, 0, 69, 67, 0, 0]],
    [34, 58, 62, [65, 0, 0, 0, 0, 0]],
    [45, 60, 64, [64, 0, 0, 0, 0, 0]],
    [38, 53, 57, [62, 0, 0, 0, 0, 0]],
    [0, 0, 0, []],
  ],
];
function strings(x, sr, f, level) {
  const pluck = random(0.142, 0.278);
  for (let i = 1; i <= 12; i++) {
    const gain = (Math.sin(i * Math.PI * pluck) * level) / i;
    mode(x, sr, i * f * Math.sqrt(1 + 0.000067 * i * i), gain, 2.32 / (1 + 0.12 * i * i), i * 0.00013);
  }
  grit(x, sr, 0, 0.042, level * 0.37, 2600, 0.04);
  mode(x, sr, 202, 0.23 * level, 0.13);
}
function pipe(x, sr, f, level) {
  let phase = 0,
    wind = 0;
  const length = x.length / sr;
  for (let i = 0; i < x.length; i++) {
    const t = i / sr;
    const env = Math.min(1, t / 0.085, (length - t) / 0.165);
    const vib = Math.sin(t * 31.2) * Math.min(1, t / 0.4);
    phase += ((tau * f) / sr) * (1 + 0.004 * vib - 0.025 * Math.exp(-t * 57));
    wind += 0.29 * (noise() - wind);
    x[i] =
      env *
      level *
      (Math.sin(phase) + 0.2 * Math.sin(phase * 2) + 0.095 * Math.sin(phase * 3) + 0.16 * wind) *
      (0.83 + 0.11 * vib + 0.06 * Math.sin(t * 14));
  }
}

export class Sound {
  constructor() {
    this.volume = 0.78;
    this.music = 0.42;
    this.station = 'book';
    this.day = 1;
    this.heat = 0;
    this.beat = 0;
    this.voices = new Set();
    this.lastCue = {};
    this.previousTune = null;
  }

  start() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context || this.unavailable) return;
    if (!this.ctx) {
      try {
        this.ctx = new Context({ latencyHint: 'interactive' });
        this.setup();
      } catch {
        // An incomplete audio implementation must not block input or rendering.
        this.unavailable = true;
        this.ctx?.close?.().catch(() => {});
        this.ctx = null;
        return;
      }
    }
    this.pause(false);
  }

  setup() {
    const c = this.ctx;
    this.sr = c.sampleRate;
    this.master = c.createGain();
    this.master.gain.value = 0.84;
    this.master.connect(c.destination);
    const limiter = c.createDynamicsCompressor();
    limiter.threshold.value = -9;
    limiter.knee.value = 7;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.13;
    limiter.connect(this.master);
    this.fx = c.createGain();
    this.score = c.createGain();
    this.fx.gain.value = this.volume;
    this.score.gain.value = this.music;
    const room = c.createConvolver();
    const ir = c.createBuffer(2, Math.round(this.sr * 0.57), this.sr);
    for (let ch = 0; ch < 2; ch++) {
      const a = ir.getChannelData(ch);
      let z = 0;
      for (let i = 0; i < a.length; i++) {
        const t = i / this.sr;
        z += 0.34 * (noise() - z);
        if (t > 0.019) a[i] = z * 0.045 * Math.exp(-12 * t);
      }
      for (const [time, g] of [
        [0.009, 0.4],
        [0.016, -0.25],
        [0.024, 0.2],
        [0.035, 0.156],
        [0.055, -0.126],
      ]) {
        a[Math.round(this.sr * (time + random(0, 0.003)))] = g;
      }
    }
    room.normalize = false;
    room.buffer = ir;
    room.connect(limiter);
    for (const bus of [this.fx, this.score]) {
      bus.connect(limiter);
      const send = c.createGain();
      send.gain.value = bus === this.fx ? 0.36 : 0.63;
      bus.connect(send).connect(room);
    }
    this.wind = this.bed(198, 0.64, -0.57);
    this.coals = this.bed(640, 0.81, -0.39);
    this.boil = this.bed(3600, 0.63, 0.38);
    this.bass = this.bed(107, 0.78, -0.19);
    this.nextBeat = c.currentTime + 0.065;
    this.nextCoal = c.currentTime + 0.18;
    this.nextBird = c.currentTime + random(5, 17);
    this.pulse();
    this.clock = setInterval(() => this.pulse(), 135);
  }

  pause(paused) {
    if (!this.ctx) return;
    if (paused) {
      clearInterval(this.clock);
      this.clock = null;
      this.ctx.suspend().catch(() => {});
    } else {
      if (!this.clock) this.clock = setInterval(() => this.pulse(), 135);
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    }
  }

  set(volume, music) {
    this.volume = unit(volume);
    this.music = unit(music);
    if (!this.ctx) return;
    this.fx.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.014);
    this.score.gain.setTargetAtTime(this.music, this.ctx.currentTime, 0.032);
  }

  locate(source, pan, bus) {
    if (!this.ctx.createStereoPanner) return source.connect(bus);
    const p = this.ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    source.connect(p).connect(bus);
  }

  bed(freq, Q, pan) {
    const c = this.ctx;
    const source = c.createBufferSource();
    const filter = c.createBiquadFilter();
    const level = c.createGain();
    level.gain.value = 0;
    source.buffer = c.createBuffer(1, Math.round(this.sr * random(1.4, 2.3)), this.sr);
    const x = source.buffer.getChannelData(0);
    for (let i = 0; i < x.length; i++) x[i] = noise();
    source.loop = true;
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = Q;
    source.connect(filter).connect(level);
    this.locate(level, pan, this.fx);
    source.start();
    return level.gain;
  }

  ambience(station, blast, temp, day) {
    const entering = station !== this.station;
    this.station = station;
    if (this.ctx && this.volume && station === 'fire' && blast && !this.blast) {
      this.play(0.58, -0.45, this.ctx.currentTime, (x, s) => {
        grit(x, s, 0, 0.51, 0.39, 955, 0.22);
        grit(x, s, 0.149, 0.28, 0.09, 3970, 0.21);
        mode(x, s, 132, 0.086, 0.153);
        mode(x, s, 178, 0.049, 0.27, 0.117);
      });
    }
    this.blast = !!blast;
    this.heat = unit((temp - 74) / 880);
    this.day = Math.max(1, Math.floor(day || 1));
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const fire = station === 'fire';
    this.wind.setTargetAtTime(0.061 + 0.022 * Math.sin(now * 0.39), now, 0.42);
    this.coals.setTargetAtTime((fire ? (blast ? 0.183 : 0.102) : 0.032) * random(0.86, 1.14), now, 0.16);
    this.bass.setTargetAtTime(fire ? (blast ? 0.69 : 0.33) : 0.13, now, 0.17);
    this.boil.setTargetAtTime(station === 'water' ? 0.29 * Math.sqrt(this.heat) : 0, now, 0.092);
    if (entering && station === 'water' && this.volume) {
      this.play(0.74, 0.39, now, (x, s) => {
        grit(x, s, 0, 0.4, 0.41, 1340);
        grit(x, s, 0, 0.7, 0.56 * this.heat, 5500);
        for (let i = 0; i < 19; i++)
          mode(x, s, random(370, 1040), random(0.016, 0.054), 0.04, random(0.02, 0.52));
      });
    }
  }

  play(span, pan, when, write, bus = this.fx) {
    if (this.voices.size >= 28) return;
    const c = this.ctx;
    const voice = c.createBufferSource();
    voice.buffer = c.createBuffer(1, Math.ceil(span * this.sr), this.sr);
    write(voice.buffer.getChannelData(0), this.sr);
    this.locate(voice, pan, bus);
    this.voices.add(voice);
    voice.onended = () => this.voices.delete(voice);
    voice.start(Math.max(c.currentTime, when));
  }

  hit({
    speed = 1,
    dir = -1,
    tool = 'hammer',
    power = 0.65,
    t = 20,
    h = 12,
    support = 'face',
    u = 0.5,
    material = 'iron',
  } = {}) {
    if (!this.ctx || !this.volume) return;
    const now = this.ctx.currentTime;
    const file = tool === 'file',
      stroke = file || tool === 'buff';
    if (now - this.lastHit < (stroke ? 0.095 : 0.042)) return;
    this.lastHit = now;
    this.play(stroke ? 0.43 : 0.87, (u - 0.5) * 0.88, now, (x, s) => {
      if (stroke) friction(x, s, file, unit(power), h, speed, dir);
      else impact(x, s, { tool, power: unit(power), t, h, support, u, material });
    });
  }

  cue(name) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastCue[name] < 0.087) return;
    this.lastCue[name] = now;
    if (name === 'sell' && this.music) {
      for (const [i, n] of [50, 57, 65, 69, 74].entries()) this.note(n, now + 0.075 * i, 0.17);
    }
    if (!this.volume) return;
    this.play(0.66, random(-0.16, 0.16), now, (x, s) => {
      if (name === 'tongs') {
        grit(x, s, 0.01, 0.14, 0.18, 1760);
        grit(x, s, 0.21, 0.15, 0.11, 920);
        for (const [f, a] of [
          [519, 0.082],
          [1337, 0.054],
          [2760, 0.035],
        ]) {
          mode(x, s, f, a, 0.12, 0.018);
          mode(x, s, f * 0.96, a * 0.75, 0.19, 0.3);
        }
      } else if (name === 'move') {
        for (const d of [0, 0.24]) {
          grit(x, s, d, 0.19, 0.31, 870, 0.045);
          grit(x, s, d + 0.032, 0.145, 0.08, 4100);
          mode(x, s, random(119, 146), 0.123, 0.16, d);
        }
      } else if (name === 'open') {
        for (const d of [0, 0.053, 0.12]) grit(x, s, d, 0.18, 0.08, random(2000, 5500), 0.31);
        mode(x, s, 152, 0.065, 0.12, 0.205);
      } else if (name === 'buy' || name === 'sell') {
        for (const d of name === 'buy' ? [0, 0.087] : [0, 0.067, 0.131, 0.23, 0.26]) {
          const f = random(2090, 2850);
          mode(x, s, f, 0.083, 0.203, d);
          mode(x, s, f * 2.31, 0.043, 0.12, d);
          grit(x, s, d, 0.021, 0.18, 5500);
        }
      } else if (name === 'error') {
        for (const d of [0, 0.105]) {
          mode(x, s, 136, 0.145, 0.115, d);
          mode(x, s, 331, 0.092, 0.063, d);
          grit(x, s, d, 0.094, 0.23, 971);
        }
      } else {
        const fit = name === 'fit';
        grit(x, s, 0, 0.165, 0.18, fit ? 1560 : 3710);
        for (const d of [0, fit ? 0.142 : 0.055]) {
          mode(x, s, random(1197, 1291), 0.073, 0.14, d);
          mode(x, s, random(3960, 4102), 0.04, 0.094, d);
          mode(x, s, random(529, 552), 0.046, 0.12, d);
          grit(x, s, d, 0.016, 0.17, 4320);
        }
        if (fit) mode(x, s, 231, 0.185, 0.19, 0.14);
      }
    });
  }

  note(n, time, gain, duration = 0) {
    const f = pitch(n) * random(0.998, 1.002);
    this.play(
      duration || 2.36,
      duration ? 0.25 : n < 50 ? -0.14 : -0.33,
      time,
      (x, s) => (duration ? pipe(x, s, f, gain) : strings(x, s, f, gain)),
      this.score,
    );
  }

  phrase(time) {
    const eighth = this.beat % 6;
    const measure = Math.floor(this.beat / 6);
    if (eighth === 0 && measure % 12 === 0) {
      let index = (this.day - 1 + Math.floor(measure / 12)) % tunes.length;
      if (index === this.previousTune) index = (index + 1) % tunes.length;
      this.tune = tunes[index];
      this.previousTune = index;
    }
    const [bass, inner, high, melody] = this.tune[measure % 12];
    this.beat++;
    const quiet = time - this.lastHit < 2.2 || this.station === 'fire';
    const beat = [0.326, 0.356, 0.411][this.previousTune];
    if (this.music && bass) {
      const delay = time + random(0, 0.016);
      const level = (quiet ? 0.55 : 1) * random(0.9, 1.1);
      if (!eighth) this.note(bass, delay, 0.18 * level);
      if (eighth === 2 || (eighth === 5 && !quiet && measure % 3)) this.note(inner, delay, 0.087 * level);
      if (eighth === 3) this.note(high, delay, 0.119 * level);
      if (melody[eighth] && !quiet) {
        let n = 1;
        while (eighth + n < 6 && !melody[eighth + n]) n++;
        const pipeVoice = this.station === 'inspect' || this.station === 'book' || measure % 12 >= 4;
        this.note(
          melody[eighth],
          delay + 0.027,
          level * (pipeVoice ? 0.055 : 0.101),
          pipeVoice ? beat * n + 0.046 : 0,
        );
      }
    }
    return beat * (eighth === 5 ? 1.045 : 1);
  }

  pulse() {
    const now = this.ctx.currentTime;
    this.nextBeat = Math.max(now, this.nextBeat);
    while (this.nextBeat < now + 0.38) this.nextBeat += this.phrase(this.nextBeat);
    if (!this.volume) return;
    if (now >= this.nextCoal) {
      const near = this.station === 'fire';
      this.nextCoal = now + random(0.043, 0.46) * (near ? (this.blast ? 0.47 : 0.83) : 1.84);
      const level = random(0.31, 1) * (near ? 1 : 0.38);
      this.play(0.18, random(-0.66, -0.19), now, (x, s) => {
        for (let i = 0; i < 3; i++) {
          const d = i * random(0.008, 0.047);
          grit(x, s, d, random(0.007, 0.046), (level * 0.245) / (i + 1), random(1800, 6400), 0.015);
          mode(x, s, random(340, 845), (level * 0.058) / (i + 1), 0.049, d);
        }
      });
    }
    if (now >= this.nextBird) {
      this.nextBird = now + random(17, 45);
      this.play(0.82, 0.76, now, (x, s) => {
        for (const [d, f] of [
          [0, 2170],
          [0.21, 2620],
          [0.31, 2410],
          [0.51, 1980],
        ]) {
          for (let i = 0; i < s * 0.119; i++) {
            const t = i / s;
            x[Math.round(d * s) + i] =
              0.009 * Math.sin((Math.PI * t) / 0.119) ** 2 * Math.sin(tau * (f * t - 1710 * t * t));
          }
        }
      });
    }
  }
}
