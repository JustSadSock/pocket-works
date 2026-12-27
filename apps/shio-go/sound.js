let context,
  bank,
  loading,
  voices = [];
export function unlock() {
  if (!window.AudioContext) return;
  context ??= new AudioContext();
  context.resume().catch(() => {});
  loading ??= fetch('./assets/stones.wav')
    .then((r) => r.arrayBuffer())
    .then((a) => context.decodeAudioData(a))
    .then((b) => (bank = b))
    .catch(() => {
      loading = null;
    });
}
export function hush() {
  for (const v of voices) v.stop();
  voices = [];
}
export function sound(kind) {
  if (!bank || document.hidden) return;
  function strike(rate, volume, delay = 0, bowl = false, low = 12500) {
    if (voices.length >= 5) voices.shift().stop();
    const v = context.createBufferSource(),
      filter = context.createBiquadFilter(),
      gain = context.createGain();
    v.buffer = bank;
    v.playbackRate.value = rate * (0.97 + Math.random() * 0.06);
    filter.frequency.value = low;
    v.connect(filter).connect(gain).connect(context.destination);
    const t = context.currentTime + delay;
    gain.gain.setValueAtTime(volume * (0.94 + Math.random() * 0.06), t);
    gain.gain.setTargetAtTime(0, t + (bowl ? 0.26 : 0.105) / rate, 0.023);
    voices.push(v);
    v.onended = () => (voices = voices.filter((x) => x !== v));
    v.start(t, bowl ? 1.73 : 0.037, bowl ? 0.48 : 0.23);
  }
  if (kind === 'bad') strike(0.6, 0.43, 0, false, 900);
  else if (kind === 'undo') {
    strike(0.95, 0.23);
    strike(0.72, 0.3, 0.075);
  } else if (kind === 'pass') strike(0.53, 0.4, 0, false, 2600);
  else if (kind === 'end') {
    strike(0.7, 0.42);
    strike(1.18, 0.32, 0.19);
    strike(0.78, 0.24, 0.36, true);
  } else if (kind === 'take') {
    strike(0.9, 0.5);
    strike(1, 0.49, 0.085, true);
  } else strike(kind === 1 ? 0.83 : 1.06, 0.51);
}
