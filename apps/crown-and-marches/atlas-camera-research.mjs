// Localhost-only diagnostic switches. Never enabled by default or on deployed hosts.
const MODES = new Set(['baseline','no-install-finish','no-viewport-query','camera-unthrottle']);
export function readCameraResearchMode(loc) {
  if (!loc || !['localhost','127.0.0.1'].includes(loc.hostname)) return null;
  const p = new URLSearchParams(loc.search);
  const mode = p.get('camera-research');
  return p.get('atlas-review') === '1' && MODES.has(mode) ? mode : null;
}
export const cameraResearchMode = readCameraResearchMode(globalThis.location);
export function researchEnabled(mode) { return cameraResearchMode === mode; }
export function cameraChanged(last, next) {
  return !last || last.x !== next.x || last.y !== next.y || last.zoom !== next.zoom;
}
export function cameraSnapshot(cam) { return {x:cam.x,y:cam.y,zoom:cam.zoom}; }
export function researchMapAllowed({speed,battle,elapsed,genesis,previous,current,enabled}) {
  return !speed || !!battle || elapsed>75 || (enabled && genesis && cameraChanged(previous,current));
}
const events=[];
export function cameraResearchEvent(type, data) {
  if (!cameraResearchMode) return;
  if(events.length===2048)events.shift();
  events.push({type,at:performance.now(),...data});
}
export function cameraResearchReport({clear=false}={}) {
  const result={mode:cameraResearchMode,events:events.slice()};
  if(clear)events.length=0;
  return result;
}
