const segments = {
  bell: [0, 1.9, 0.84],
  cast: [0.36, 0.89, 1.5],
  bite: [1.54, 0.49, 1.9],
  catch: [1.55, 0.88, 2.1],
  play: [0, 0.43, 1],
  lift: [0.43, 0.42, 3],
  roll: [0.85, 0.86, 0.74],
  coin: [1.71, 0.35, 0.63],
  pay: [1.71, 1.65, 0.78],
  tap: [3.36, 0.25, 0.55],
  back: [3.61, 0.26, 0.65],
  deal: [3.87, 0.81, 1],
  no: [4.68, 0.58, 1.45],
  key: [4.68, 0.21, 1.35],
  special: [5.26, 0.72, 0.92],
};
const files = ['pieces.wav', 'patio.mp3', 'bell.wav', 'lagoon.wav'];
let ctx,
  master,
  bgm,
  active = false,
  unlocked = false;
const voices = new Set(),
  clips = [];
let firstEffect,
  pendingBell = -Infinity;
// Some WebKit builds can play a WAV but expose no Web Audio API.
let bellElement;
function prepareBell() {
  if (!window.Audio || bellElement) return;
  bellElement = new Audio('./assets/bell.wav');
  bellElement.volume = 0.58;
}
export function unlock() {
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!Context) return prepareBell();
  try {
    if (!ctx) {
      ctx = new Context();
      master = ctx.createGain();
      master.gain.value = 0.74;
      master.connect(ctx.destination);
      files.forEach(async (file, i) => {
        try {
          const res = await fetch('./assets/' + file);
          clips[i] = await ctx.decodeAudioData(await res.arrayBuffer());
          if (i === 1) music();
          else if (i === 2 && performance.now() - pendingBell < 950) play('bell');
          else if (i === 0 && firstEffect && performance.now() - firstEffect.at < 430) play(firstEffect.name);
        } catch {
          if (i === 2) {
            prepareBell();
            if (performance.now() - pendingBell < 950) play('bell');
          }
        }
      });
    }
    unlocked = true;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  } catch {
    unlocked = false;
    prepareBell();
  }
}
let sound = true;
export function configure(settings) {
  sound = settings.sound;
  active = settings.music;
  if (!sound) {
    bellElement?.pause();
    for (const s of voices) s.stop();
  }
  music();
}
function music() {
  if (!unlocked || !clips[1]) return;
  if (!active) {
    bgm?.stop();
    bgm = null;
    return;
  }
  if (bgm) return;
  bgm = ctx.createBufferSource();
  bgm.buffer = clips[1];
  bgm.loop = true;
  const gain = ctx.createGain();
  gain.gain.value = 0.22;
  bgm.connect(gain);
  gain.connect(master);
  bgm.start();
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) bellElement?.pause();
  if (!unlocked) return;
  if (document.hidden) ctx.suspend().catch(() => {});
  else ctx.resume().catch(() => {});
});
export function play(name, delay = 0, pitch = 1) {
  if (!sound || document.hidden || (voices.size >= 7 && name !== 'bell')) return;
  const clip = clips[name === 'bell' ? 2 : ['cast', 'bite', 'catch'].includes(name) ? 3 : 0];
  if (name === 'bell' && !clip && !ctx) prepareBell();
  if (name === 'bell' && !clip && bellElement) {
    bellElement.currentTime = 0;
    bellElement.play().catch(() => {});
    return;
  }
  if (!clip) {
    if (name === 'bell') pendingBell = performance.now();
    else firstEffect = { name, at: performance.now() };
    return;
  }
  const [start, duration, vol] = segments[name];
  const s = ctx.createBufferSource(),
    gain = ctx.createGain(),
    t = ctx.currentTime + delay;
  s.buffer = clip;
  s.playbackRate.value = (0.962 + Math.random() * 0.076) * pitch;
  gain.gain.setValueAtTime(vol * (0.89 + 0.1 * Math.random()), t);
  gain.gain.linearRampToValueAtTime(0, t + duration / s.playbackRate.value);
  s.connect(gain);
  gain.connect(master);
  s.start(t, start, duration);
  voices.add(s);
  s.onended = () => voices.delete(s);
}
