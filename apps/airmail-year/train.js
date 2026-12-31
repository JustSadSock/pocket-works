// The continuous score and the foley have separate transports. Page turns never restart the music.
const score = new Audio('./assets/journey.mp3');
score.preload = 'none';
score.loop = true;
let enabled = false, cinema = false, cue, fade;
const silence = () => {
  cancelAnimationFrame(fade);
  score.pause();
  cue?.pause();
};
function transport() {
  if (!enabled || cinema || document.hidden) { silence(); return; }
  if (!score.paused) return;
  score.volume = 0;
  score.play().then(() => {
    cancelAnimationFrame(fade);
    const start = performance.now();
    const ramp = now => {
      const p = Math.min(1, Math.max(0,(now-start)/580));
      score.volume = p * .82;
      if (p < 1 && !score.paused) fade = requestAnimationFrame(ramp);
    };
    fade = requestAnimationFrame(ramp);
  }).catch(err => {
    if (err.name !== 'AbortError' && enabled && !cinema && !document.hidden)
      window.dispatchEvent(new Event('score-unavailable'));
  });
}
export function watchFilm(active) { cinema = active; transport(); }
export function play(kind, loud) {
  enabled = loud;
  transport();
  if (!enabled || document.hidden || cinema || kind === 'resume') return;
  const clip = kind === 'end' ? 'stamp' : kind === 'paper' ? 'slide' : 'turn';
  cue?.pause();
  cue = new Audio('./assets/' + clip + '.mp3');
  cue.volume = .43;
  cue.play().catch(() => {});
}
document.addEventListener('visibilitychange',transport);
window.addEventListener('pagehide',silence);
window.addEventListener('pageshow',transport);
