/**
 * Original field, score and foley stems. Offsets in seconds, measured on
 * the decoded atlas. Keep the silent guards between clips for MP3 padding.
 */
const clips = {
  latch: [[0,.31],[.41,.365]], hinge: [[.875,.389],[1.364,.471]], slam: [[1.935,.954],[2.989,.934]],
  shotgun: [[.05,2.1]], howl: [[2.30,2.90]], parry: [[5.35,.69],[6.15,.74]],
  stepWood: [[0.1, 0.445], [0.645, 0.447], [1.192, 0.345], [1.637, 0.404], [2.141, 0.287]],
  stepGrass: [[2.528, 0.545], [3.173, 0.58], [3.853, 0.54], [4.493, 0.414], [5.007, 0.556]],
  stepRoad: [[5.663, 0.485], [6.248, 0.483], [6.831, 0.42], [7.351, 0.429]],
  pickup: [[7.88, 0.654], [8.634, 0.557], [9.291, 0.516]],
  page: [[9.907, 0.82], [10.827, 0.67], [11.597, 0.915]],
  click: [[12.612, 0.292], [13.004, 0.361]],
  door: [[13.465, 0.862], [14.427, 1.025]],
  doorClose: [[15.552, 1.54], [17.192, 1.086]],
  glass: [[18.378, 1.34], [19.818, 1.203]],
  metal: [[21.121, 0.919], [22.14, 0.77]],
  wood: [[23.01, 0.689], [23.799, 1.271], [25.17, 0.857]],
  twig: [[26.127, 0.396], [26.623, 0.332], [27.055, 0.362], [27.517, 0.311]],
  empty: [[27.928, 0.208], [28.236, 0.241], [28.577, 0.22]],
  reload: [[28.897, 0.752], [29.749, 0.721], [30.57, 0.727]],
  gun: [[31.397, 1.012], [32.509, 0.963]],
  swing: [[33.572, 0.334], [34.006, 0.388]],
  hit: [[34.494, 0.619], [35.213, 0.564], [35.877, 0.528], [36.505, 0.442]],
  hurt: [[37.047, 0.567], [37.714, 0.629]],
  growl: [[38.443, 1.445], [39.988, 1.435]],
  death: [[41.523, 1.524]],
  breath: [[43.147, 1.294], [44.541, 1.411]],
  thunder: [[46.052, 7.415]],
  radio: [[53.567, 1.913], [55.58, 1.847]],
  power: [[57.527, 4.415]],
};
const volumes = {
  latch: .26, hinge: .21, slam: .78,
  stepWood: .32, stepGrass: .2, stepRoad: .29, pickup: .29, page: .24, click: .16,
  door: .43, doorClose: .5, glass: .53, metal: .44, wood: .45, twig: .28,
  shotgun: 1.16, parry: .64, howl: .78, empty: .25, reload: .34, gun: .95, swing: .4, hit: .62, hurt: .56, growl: .69,
  death: .6, breath: .23, thunder: .55, radio: .32, power: .52
};
const intervals = {growl: .14, breath: 1.51, radio: .5, power: 1, thunder: 9, page: .16};
const clamp = v => Math.min(1, Math.max(0, v));
const vary = span => 1 + (Math.random() * 2 - 1) * span;

function approach(param, value, t, fade = .04) {
  param.setTargetAtTime(value, t, fade);
}
function gain(ctx, level, to) {
  const node = ctx.createGain();
  node.gain.value = level;
  if (to) node.connect(to);
  return node;
}
function filter(ctx, hz, to) {
  const node = ctx.createBiquadFilter();
  node.type = "lowpass";
  node.frequency.value = hz;
  node.Q.value = -.4;
  if (to) node.connect(to);
  return node;
}
function spot(ctx, x, z, to) {
  const node = ctx.createPanner();
  node.panningModel = 'HRTF';
  node.distanceModel = 'inverse';
  node.refDistance = 2.6;
  node.rolloffFactor = .86;
  node.setPosition(x, 1.32, z);
  node.connect(to);
  return node;
}
// Three short wall reflections or two long open-air returns off the tree line.
function reflection(ctx, from, to, taps) {
  const sum = gain(ctx, 0, to);
  for (const [time, level, hz] of taps) {
    const delay = ctx.createDelay(.5);
    delay.delayTime.value = time;
    from.connect(delay);
    delay.connect(filter(ctx, hz, gain(ctx, level, sum)));
  }
  return sum;
}

export class Soundscape {
  constructor() {
    this.buffers = {};
    this.loops = {};
    this.voices = new Set();
    this.previous = {};
    this.last = {};
    this.nextMusic = this.nextBreath = this.nextTwig = this.nextThunder = 0;
    this.muted = this.paused = this.disposed = false;
    this.visibility = () => this.sync();
  }

  // Always call from a gesture, including the first gesture after iOS interruption.
  start() {
    if (this.disposed) return;
    if (this.ctx) { this.sync(); return this.ready; }
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    let ctx;
    try { ctx = this.ctx = new Context({ latencyHint: 'interactive' }); }
    catch { return; }
    this.master = gain(ctx, this.muted ? 0 : .9, ctx.destination);
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -12;
    limiter.knee.value = 9;
    limiter.ratio.value = 5;
    limiter.attack.value = .003;
    limiter.release.value = .24;
    limiter.connect(this.master);
    this.field = gain(ctx, 1, limiter);
    this.speaker = filter(ctx, 5400, limiter);
    this.bus = gain(ctx, 1, this.field);
    this.room = reflection(ctx, this.bus, this.field, [[.014, .2, 6300], [.031, .12, 4000], [.067, .08, 3000]]);
    this.open = reflection(ctx, this.bus, this.field, [[.117, .093, 2350], [.267, .043, 1500]]);
    this.window = filter(ctx, 12000, this.field);
    this.music = gain(ctx, 0, this.field);
    this.abort = new AbortController();
    document.addEventListener('visibilitychange', this.visibility);
    this.sync();
    this.ready = Promise.all(['foley', 'wicket', 'combat', 'sortie', 'side-a', 'pines', 'rain', 'idle', 'still', 'side-b'].map(async name => {
      try {
        const url = new URL('./sounds/' + name + '.mp3', import.meta.url);
        const res = await fetch(url, {signal: this.abort.signal});
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const buffer = await ctx.decodeAudioData(await res.arrayBuffer());
        if (this.disposed) return;
        this.buffers[name] = buffer;
        if (name.startsWith('side-')) {
          if (name === this.tapeName) this.cueTape();
          return;
        }
        if (name === 'wicket' || name === 'foley' || name === 'combat' || name === 'still' || name === 'sortie') return;
        const motor = name === 'idle';
        const pan = motor ? spot(ctx, 0, 0, this.bus) : null;
        const tone = motor ? filter(ctx, 6800, pan) : null;
        const amp = gain(ctx, 0, motor ? tone : this.window);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        source.connect(amp);
        source.start();
        this.loops[name] = {amp, pan, tone, source};
      } catch (err) {
        if (!this.disposed) console.warn('PLYUTY audio · ' + name, err);
      }
    }));
    return this.ready;
  }

  sync() {
    const ctx = this.ctx;
    if (!ctx || this.disposed || ctx.state === 'closed') return;
    if (document.hidden || this.paused) ctx.suspend().catch(() => {});
    else ctx.resume().catch(() => {});
  }

  setMuted(value) {
    this.muted = !!value;
    if (this.master && !this.disposed) approach(this.master.gain, this.muted ? 0 : .9, this.ctx.currentTime, .018);
    if (!this.muted) this.sync();
  }

  pause(value) { this.paused = !!value; this.sync(); }

  // One atlas, six independent tracks. Enter a late-loading radio call at its
  // current phrase. The aircraft and the wind can outlast any single sample.
  sortie(name, level, elapsed = 0) {
    const ctx = this.ctx, buffer = this.buffers.sortie;
    if (!ctx || !buffer || this.disposed) return;
    const [offset, duration, loop, speech] = {
      hull:[.1,8,true], air:[8.35,6,true], lines:[14.6,3], gear:[17.85,1.75],
      command:[19.9,7.5,false,true], marta:[27.7,14.3,false,true]
    }[name];
    const now = ctx.currentTime;
    const playing = this.aircraft ??= {};
    let row = playing[name];
    if (row) {
      if (level <= 0) {
        approach(row.amp.gain, 0, now, .045);
        row.source.stop(now + .25);
        delete playing[name];
      } else if (loop && Math.abs(level-row.level) > .008) {
        row.level = level;
        approach(row.amp.gain, level, now, .12);
      }
      return;
    }
    if (level <= 0 || (!loop && elapsed >= duration)) return;
    const source = ctx.createBufferSource();
    const amp = gain(ctx, 0, speech ? this.speaker : this.bus);
    row = playing[name] = {source, amp, level};
    source.buffer = buffer;
    source.connect(amp);
    approach(amp.gain, level, now, loop ? .08 : .007);
    source.onended = () => {
      amp.disconnect();
      source.disconnect();
      if (playing[name] === row) delete playing[name];
    };
    if (loop) {
      source.loop = true;
      source.loopStart = offset;
      source.loopEnd = offset + duration;
      source.start(now, offset);
    } else {
      const tail = duration - elapsed;
      approach(amp.gain, 0, now + Math.max(.01,tail-.03), .008);
      source.start(now, offset + elapsed, tail);
    }
    return now;
  }

  // Side A runs while the letter is open. Side B uses the game's countdown,
  // so a new session or a delayed download joins the transmission in progress.
  tape(side = null, offset = 0) {
    if (!this.ctx || this.disposed) return;
    const name = side ? 'side-' + side : null;
    this.tapeOffset = Math.max(0, offset);
    if (this.tapeName === name) return;
    const t = this.ctx.currentTime;
    if (this.tapeSource) {
      this.tapeSource.stop();
      this.tapeSource.disconnect();
      this.tapeSource = null;
    }
    this.tapeName = name;
    if (side) this.sortie('marta', 0);
    approach(this.field.gain, 1, t, .12);
    this.cueTape();
  }

  cueTape() {
    const buffer = this.buffers[this.tapeName];
    if (!buffer || this.tapeSource || this.tapeOffset >= buffer.duration) return;
    const ctx = this.ctx;
    const source = this.tapeSource = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(this.speaker);
    approach(this.field.gain, this.tapeName === 'side-a' ? .26 : .61, ctx.currentTime, .08);
    source.onended = () => {
      source.disconnect();
      if (source !== this.tapeSource || this.disposed) return;
      this.tapeSource = null;
      approach(this.field.gain, 1, ctx.currentTime, .22);
    };
    source.start(0, this.tapeOffset);
  }

  play(name, x, z, volume = 1, occluded = false) {
    const ctx = this.ctx;
    const wicket = name === 'latch' || name === 'hinge' || name === 'slam';
    if (wicket && !this.buffers.wicket) name = {latch:'click', hinge:'door', slam:'doorClose'}[name];
    const combat = name === 'shotgun' || name === 'parry' || name === 'howl';
    if (combat && !this.buffers.combat) name = {shotgun:'gun', parry:'metal', howl:'growl'}[name];
    const list = clips[name];
    if (!ctx || this.paused || this.muted || this.disposed || document.hidden ||
        !list || !this.buffers.foley || !(volume > 0) || !Number.isFinite(volume)) return;
    const t = ctx.currentTime;
    if (t - this.last[name] < (intervals[name] ?? .045)) return;
    if (this.voices.size >= 14) return;
    this.last[name] = t;
    const local = !(Number.isFinite(x) && Number.isFinite(z));
    const index = this.previous[name] == null ? Math.floor(Math.random() * list.length)
      : (this.previous[name] + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length;
    this.previous[name] = index;
    const [offset, duration] = list[index];
    const source = ctx.createBufferSource();
    source.buffer = (wicket && this.buffers.wicket) || (combat && this.buffers.combat) || this.buffers.foley;
    const rate = vary(.041);
    source.playbackRate.value = rate;
    const pan = local ? null : spot(ctx, x, z, this.bus);
    const tone = occluded ? filter(ctx, 980, pan || this.bus) : null;
    const level = volumes[name] * Math.min(volume, 2) * vary(.062) * (occluded ? .44 : 1);
    const amp = gain(ctx, level, tone || pan || this.bus);
    amp.gain.setTargetAtTime(0, t + Math.max(.04, duration / rate - .025), .007);
    source.connect(amp);
    this.voices.add(source);
    source.onended = () => {
      this.voices.delete(source);
      source.disconnect();
      amp.disconnect();
      pan?.disconnect();
      tone?.disconnect();
    };
    source.start(t, offset, duration);
    if (name === 'gun' || name === 'shotgun') this.duckUntil = t + (combat ? .93 : .62);
  }

  update({x = 0, z = 0, yaw = 0, indoor = false, rain = 0, threat = 0,
          health = 1, stamina = 1, generator = null}) {
    const ctx = this.ctx;
    if (!ctx || this.paused || this.disposed || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    const ear = ctx.listener;
    ear.setPosition(x, 1.55, z);
    ear.setOrientation(-Math.sin(yaw), 0, -Math.cos(yaw), 0, 1, 0);
    // The acoustic beds and adaptive score can be automated much more slowly
    // than the listener. Use the audio clock even at a reduced graphics rate.
    if (t < this.nextMix) return;
    this.nextMix = t + .045;
    const wet = clamp(rain), danger = clamp(threat);
    const duck = t < this.duckUntil ? .21 : 1;
    const shelter = indoor ? .46 : 1;
    const {pines, rain: drops, idle} = this.loops;
    approach(this.room.gain, indoor ? 1 : 0, t, .13);
    approach(this.open.gain, indoor ? 0 : 1, t, .13);
    approach(this.window.frequency, indoor ? 1180 : 16400, t, .28);
    if (pines) approach(pines.amp.gain, (.205 - .094 * wet) * shelter * duck, t, .17);
    if (drops) approach(drops.amp.gain, .295 * wet * shelter * duck, t, .27);
    if (idle) {
      const active = generator && Number.isFinite(generator.x) && Number.isFinite(generator.z);
      if (active) {
        idle.pan.setPosition(generator.x, .56, generator.z);
        approach(idle.tone.frequency, generator.occluded ? 870 : 7500, t, .14);
      }
      approach(idle.amp.gain, !active ? 0 : generator.occluded ? .19 : .38, t, active ? .8 : .15);
    }
    approach(this.music.gain, (.31 - danger * .24) * duck, t, .5);
    if (this.buffers.still && t >= this.nextMusic && danger < .32) {
      const source = ctx.createBufferSource();
      source.buffer = this.buffers.still;
      source.connect(this.music);
      source.onended = () => source.disconnect();
      source.start();
      this.nextMusic = t + 135 + Math.random() * 65;
    }
    if (!this.buffers.foley) return;
    const strain = clamp(Math.max(1 - stamina, 1 - health));
    if (strain > .36 && health > 0 && t > this.nextBreath) {
      this.play('breath', undefined, undefined, strain * 1.08);
      this.nextBreath = t + (3.82 - strain * 2) * vary(.08);
    }
    if (t > this.nextTwig) {
      const angle = Math.random() * Math.PI * 2;
      if (this.nextTwig && danger < .4) this.play('twig', x + Math.sin(angle) * 8, z + Math.cos(angle) * 8, .8, indoor);
      this.nextTwig = t + 22 + Math.random() * 47;
    }
    if (wet > .67 && t > this.nextThunder) {
      if (this.nextThunder) this.play('thunder', undefined, undefined, shelter, indoor);
      this.nextThunder = t + 16 + Math.random() * 38;
    }
  }

  dispose() {
    if (this.disposed) return;
    this.tape();
    this.disposed = true;
    this.abort?.abort();
    document.removeEventListener('visibilitychange', this.visibility);
    this.ctx?.close().catch(() => {});
    this.voices.clear();
    this.buffers = {};
    this.loops = {};
  }
}
