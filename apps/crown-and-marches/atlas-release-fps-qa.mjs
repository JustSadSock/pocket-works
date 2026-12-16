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

// Owner-approved, version- and scenario-specific release exception (PR #1575).
// Keep the original target visible; this is not a new WebKit-wide threshold.
export function legacyHybridLatencyReceipt({version,engine,full,route,p95}) {
  const target=33.3;
  const exception=version==='0.8.1' && engine==='webkit' && full===false && route==='zoom-stop';
  const ceiling=exception?34:target;
  const passed=Number.isFinite(p95) && p95<=ceiling+1e-9;
  return {target,ceiling,p95,passed,approvedDeviation:passed&&p95>target&&exception};
}
