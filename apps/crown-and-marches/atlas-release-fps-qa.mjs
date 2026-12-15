// Crown-only temporary WebKit release floor (owner decision 123).
export const TARGET_FPS = 55;
export const minReleaseFps = engine => engine === 'webkit' ? 30 : TARGET_FPS;
export function fpsReceipt(engine, ...rates) {
  const minimumFps = minReleaseFps(engine);
  return {minimumFps, targetFps:TARGET_FPS, metTarget:rates.every(r=>r>=TARGET_FPS)};
}
export function integrationTimingPass(engine, m) {
  return m.fps>=minReleaseFps(engine) && m.p95<=30;
}
export function cameraTimingPass(engine, m) {
  const floor=minReleaseFps(engine);
  return !(m.fps<floor || m.p95>33.3 || m.rafFps<floor || !Number.isFinite(m.rafP95) || m.rafP95>33.3);
}
export function continuousMotionPass(engine, m) {
  return !m.errors.length && m.frames.length===60 && m.restored && m.advanced===60 &&
    Number.isFinite(m.p95) && cameraTimingPass(engine,m);
}
