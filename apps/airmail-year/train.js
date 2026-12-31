let ctx, group;
export function play(kind, enabled) {
  if (group && ctx) {
    group.gain.setTargetAtTime(0, ctx.currentTime, .009);
    group = null;
  }
  if (!enabled || document.hidden) return;
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  try {
    ctx ??= new Audio();
    ctx.resume().catch(() => {});
    group = ctx.createGain();
    group.connect(ctx.destination);
    const at = ctx.currentTime;
    function burst(delay, hz, seconds, peak, q) {
      const length = seconds * (.94 + Math.random() * .12);
      const sound = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate);
      const samples = sound.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      const source = ctx.createBufferSource(), band = ctx.createBiquadFilter(), env = ctx.createGain();
      source.buffer = sound;
      band.type = 'bandpass';
      band.Q.value = q;
      band.frequency.value = hz * (.965 + Math.random() * .07);
      env.gain.setValueAtTime(0, at + delay);
      env.gain.linearRampToValueAtTime(peak, at + delay + length * .13);
      env.gain.exponentialRampToValueAtTime(.0001, at + delay + length);
      source.connect(band).connect(env).connect(group);
      source.start(at + delay);
    }
    burst(0, 2400, .18, .07, .75);
    burst(.04, 960, .22, .085, 1);
    if (kind !== 'paper') {
      for (const t of [.11, .235]) {
        burst(t, 180, .19, .44, 2.1);
        burst(t, 570, .067, .105, 1.2);
      }
    }
    if (kind === 'end') burst(.48, 490, .35, .15, .9);
  } catch { /* Sound is optional on older web views. */ }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) play('', false); });
