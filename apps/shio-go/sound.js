let context,
  bank,
  contacts,
  paper,
  kit,
  bell,
  tower,
  crystal,
  master,
  level = 0.7,
  loading,
  voices = [];
export function volume(value) {
  level = value / 100;
  if (master) master.gain.setTargetAtTime(level, context.currentTime, 0.015);
}
export function voiceContext() {
  if (!window.AudioContext) return;
  if (!context) {
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = level;
    master.connect(context.destination);
  }
  context.resume().catch(() => {});
  return context;
}
export function unlock() {
  if (!voiceContext()) return;
  const load = async (name) => {
    const response = await fetch('./assets/' + name + '.wav');
    return context.decodeAudioData(await response.arrayBuffer());
  };
  loading ??= Promise.all([
    load('kit')
      .then((b) => (kit = b))
      .catch(() => {}),
    load('page')
      .then((b) => (paper = b))
      .catch(() => {}),
    load('contacts')
      .then((b) => (contacts = b))
      .catch(() => {}),
    load('stones').then((b) => (bank = b)),
    load('tower')
      .then((b) => (tower = b))
      .catch(() => {}),
    load('crystal')
      .then((b) => (crystal = b))
      .catch(() => {}),
    load('bell').then((b) => (bell = b)),
  ]).catch(() => {
    loading = null;
  });
  return loading;
}
export function hush() {
  for (const v of voices) v.stop();
  voices = [];
}
let timbre = 0;
const previous = new Map();
export function sound(kind, style, theme = 2, pan = 0, offset = 0, strength = 1, fill = 0) {
  const hard = [0, 8].includes(theme),
    bright = [3, 7].includes(theme);
  function contact(first, count, rate, gain, delay = 0) {
    const last = previous.get(first);
    const slot =
      last === undefined
        ? first + Math.floor(Math.random() * count)
        : first + ((last - first + 1 + Math.floor(Math.random() * (count - 1))) % count);
    previous.set(first, slot);
    strike(rate, gain, delay, false, 10400, false, null, slot);
  }
  if (!bank || document.hidden) return;
  function strike(
    rate,
    volume,
    delay = 0,
    bowl = false,
    low = 12500,
    chime = false,
    sample = null,
    slot = -1,
    cut = -1,
  ) {
    if (voices.length >= 8) voices.shift().stop();
    const v = context.createBufferSource(),
      filter = context.createBiquadFilter(),
      gain = context.createGain();
    v.buffer = slot >= 0 ? contacts : sample || (chime ? bell : bank);
    v.playbackRate.value = rate * (0.97 + Math.random() * 0.06);
    // The wooden takes contain a second, low thud. Physics supplies the bounce.
    const woodCup = slot >= 14 && slot <= 16;
    if (woodCup || bowl) {
      filter.type = 'highpass';
      filter.Q.value = -3;
      filter.frequency.value = 720;
    } else filter.frequency.value = low;
    v.connect(filter).connect(gain);
    if (pan && context.createStereoPanner) {
      const stereo = context.createStereoPanner();
      stereo.pan.value = Math.max(-0.76, Math.min(0.76, pan));
      gain.connect(stereo).connect(master);
    } else gain.connect(master);
    const t = context.currentTime + delay + offset;
    gain.gain.setValueAtTime(volume * (0.94 + Math.random() * 0.06), t);
    const short = woodCup || bowl;
    const damping = slot >= 14 || bowl ? 1 - 0.52 * fill : 1;
    const sustain =
      cut >= 0
        ? cut >= 11
          ? 0.25
          : 0.095
        : short
          ? 0.041
          : slot >= 0
            ? 0.275
            : sample
              ? 0.22
              : chime
                ? 1.4
                : 0.105;
    gain.gain.setTargetAtTime(
      0,
      t + (sustain * damping) / rate,
      short ? 0.005 : chime ? 0.15 : 0.023 * damping,
    );
    voices.push(v);
    v.onended = () => (voices = voices.filter((x) => x !== v));
    if (cut >= 0) v.start(t, cut * 0.28, 0.28);
    else if (short) v.start(t, woodCup ? slot * 0.36 : 1.73, 0.085);
    else if (slot >= 0) v.start(t, slot * 0.36, 0.36);
    else if (chime || sample) v.start(t);
    else v.start(t, 0.037, 0.23);
  }
  function place(rate, gain, delay = 0) {
    const sample = style === 0 ? tower : style === 2 ? crystal : null;
    if (contacts) {
      const pitch = [0.97, 1.08, 0.96, 1, 0.85, 1.02, 1.14, 0.91, 0.88][theme] ?? 1;
      contact(
        hard ? 2 : bright ? 5 : 0,
        hard ? 3 : bright ? 4 : 2,
        pitch * Math.sqrt(rate),
        gain * (sample ? 0.48 : 0.91),
        delay,
      );
      if (sample) strike(Math.sqrt(rate), gain * 0.66, delay, false, 9100, false, sample);
      return;
    }
    // Change contact hardness and resonance independently without repeating the last attack.
    timbre = (timbre + 1 + Math.floor(Math.random() * 4)) % 5;
    const [speed, level, cutoff] = [
      [0.96, 0.94, 7300],
      [1.03, 0.97, 10500],
      [0.99, 1, 12200],
      [1.06, 0.91, 8800],
      [0.94, 1, 9800],
    ][timbre];
    strike((sample ? Math.sqrt(rate) : rate) * speed, gain * level, delay, false, cutoff, false, sample);
    if (timbre === 1 || timbre === 3)
      strike(0.55 * speed, gain * 0.15, delay + 0.012, false, 1400, false, sample);
  }
  function bowl(delay = 0, rim = false) {
    const resonance = strength * (1 - 0.39 * fill);
    const tone = [1.14, 1.09, 1, 1.25, 0.94, 1.04, 1.12, 1.22, 1.09][theme] ?? 1;
    const speed = tone * (rim ? 1.15 : 1) * (0.95 + 0.1 * strength + 0.055 * fill);
    if (!contacts) strike(1.4 * speed, 0.24 * resonance, delay, true);
    else if (hard || bright) contact(17, 2, speed, 0.185 * resonance, delay);
    else contact(14, 3, 1.47 * speed, 0.265 * resonance, delay);
  }
  // Individual dry attacks and the friction just before the catch engages.
  // All sounds use the same master bus, spatialisation and voice cap.
  function part(start, n, speed, amplitude, delay = 0, low = 7300) {
    if (!kit) return;
    const id = 'kit' + start;
    const slot = start + (((previous.get(id) ?? -1) + 1 + Math.floor(Math.random() * (n - 1))) % n);
    previous.set(id, slot - start);
    strike(speed, amplitude * strength, delay, false, low, false, kit, -1, slot);
  }
  if (kind === 'notch') {
    part(0, 4, 1.28, 0.043, 0, 4100);
  } else if (kind === 'stop') {
    part(5, 4, 1.2, 0.071, 0, 4000);
  } else if (kind === 'latch' || kind === 'release') {
    const on = kind === 'latch';
    part(1, 4, on ? 1.08 : 0.88, 0.095);
    part(5, 4, on ? 1.1 : 0.94, 0.08, 0.052, 4300);
  } else if (kind === 'slide') {
    part(11, 2, 1.24, 0.025, 0, 4800);
    part(5, 4, 1.04, 0.077, 0.092);
  } else if (kind === 'drawer') {
    part(9, 2, 0.96, 0.09);
    part(11, 2, 0.76, 0.052, 0.025, 6500);
  } else if (kind === 'dock') {
    part(5, 4, 0.86, 0.093, 0, 3500);
  } else if (kind === 'transport') {
    part(1, 4, 0.93, 0.086);
  } else if (kind === 'leafRest') {
    part(5, 4, 0.86, 0.034, 0, 1800);
  } else if (kind === 'leaf') {
    if (!paper) return;
    if (voices.length >= 8) voices.shift().stop();
    const v = context.createBufferSource(),
      gain = context.createGain();
    v.buffer = paper;
    v.playbackRate.value = 0.97 + Math.random() * 0.09;
    gain.gain.value = 0.25;
    v.connect(gain).connect(master);
    voices.push(v);
    v.onended = () => (voices = voices.filter((x) => x !== v));
    v.start(context.currentTime + offset, 0.16);
  } else if (kind === 'button') {
    if (contacts) contact(9, 5, 0.96, 0.23);
    else strike(0.77, 0.13);
  } else if (kind === 'demo') {
    hush();
    place(0.82, 0.64);
    place(1.08, 0.6, 0.34);
    bowl(0.69);
    if (bell) strike(0.64, 0.38, 1.18, false, 5500, true);
  } else if (kind === 'bad') strike(0.6, 0.43, 0, false, 900);
  else if (kind === 'undo') {
    strike(0.95, 0.23);
    strike(0.72, 0.3, 0.075);
  } else if (kind === 'pass') strike(0.53, 0.4, 0, false, 2600);
  else if (kind === 'end') {
    strike(0.7, 0.42);
    strike(1.18, 0.32, 0.19);
    if (bell) strike(0.64, 0.38, 0.31, false, 5500, true);
    else strike(0.78, 0.24, 0.36, true);
  } else if (kind === 'take') {
    place(0.9, 0.5);
  } else if (kind === 'rattle') {
    // Short, higher stone-on-stone contact with the vessel mostly damped.
    if (contacts)
      contact(17, 2, 1.31 + 0.1 * fill + 0.14 * strength + (style === 2 ? 0.12 : 0), 0.158 * strength);
    else strike(1.68, 0.18 * strength, 0, true);
    if (fill < 0.75 && strength > 0.54) bowl(0.011);
  } else if (kind === 'clink' || kind === 'rim') {
    bowl(0, kind === 'rim');
  } else if (kind === 'land') {
    place(0.93, 0.39);
  } else place(kind === 1 ? 0.83 : 1.06, 0.66);
}
