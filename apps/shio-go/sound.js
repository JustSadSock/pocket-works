let context,
  bank,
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
export function unlock() {
  if (!window.AudioContext) return;
  if (!context) {
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = level;
    master.connect(context.destination);
  }
  context.resume().catch(() => {});
  const load = async (name) => {
    const response = await fetch('./assets/' + name + '.wav');
    return context.decodeAudioData(await response.arrayBuffer());
  };
  loading ??= Promise.all([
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
export function sound(kind, style) {
  if (!bank || document.hidden) return;
  function strike(rate, volume, delay = 0, bowl = false, low = 12500, chime = false, sample = null) {
    if (voices.length >= 5) voices.shift().stop();
    const v = context.createBufferSource(),
      filter = context.createBiquadFilter(),
      gain = context.createGain();
    v.buffer = sample || (chime ? bell : bank);
    v.playbackRate.value = rate * (0.97 + Math.random() * 0.06);
    filter.frequency.value = low;
    v.connect(filter).connect(gain).connect(master);
    const t = context.currentTime + delay;
    gain.gain.setValueAtTime(volume * (0.94 + Math.random() * 0.06), t);
    gain.gain.setTargetAtTime(
      0,
      t + (sample ? 0.22 : chime ? 1.4 : bowl ? 0.26 : 0.105) / rate,
      chime ? 0.15 : 0.023,
    );
    voices.push(v);
    v.onended = () => (voices = voices.filter((x) => x !== v));
    if (chime || sample) v.start(t);
    else v.start(t, bowl ? 1.73 : 0.037, bowl ? 0.48 : 0.23);
  }
  function place(rate, gain, delay = 0) {
    const sample = style === 0 ? tower : style === 2 ? crystal : null;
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
  if (kind === 'demo') {
    hush();
    place(0.82, 0.64);
    place(1.08, 0.6, 0.34);
    strike(0.94, 0.5, 0.69, true);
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
  } else if (kind === 'clink') {
    strike(0.88 + Math.random() * 0.23, 0.37, 0, true, 6900);
    strike(1.05 + Math.random() * 0.18, 0.14, 0.059, true, 4300);
  } else if (kind === 'land') {
    place(0.93, 0.39);
  } else place(kind === 1 ? 0.83 : 1.06, 0.66);
}
