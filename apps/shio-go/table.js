import { camera } from './board.js';

// Keep the last displayed pose, including any partially completed move.
// Positions are computed by arrange(), never by moving the DOM over WebGL.
const ease = (t) => t * t * (3 - 2 * t);
export function startLayout(el, previous, kind, pitch, animated) {
  el.scorePitch = pitch;
  el.stageKind = kind;
  if (!animated || !previous?.pose) return;
  if (previous.stageKind === kind) {
    el.shift = previous.shift;
    return;
  }
  el.shift = {
    pose: previous.pose,
    start: performance.now(),
    duration: kind === 'end' ? 1020 : kind === 'count' ? 680 : kind === 'play' ? 420 : 360,
  };
}
export function layoutStep(el, pitch, animated) {
  const shift = el.shift;
  if (!shift) return;
  const t = (performance.now() - shift.start) / shift.duration;
  if (!animated || t >= 1 || shift.pose.W !== innerWidth || shift.pose.H !== innerHeight || el.orbit) {
    el.shift = null;
    return;
  }
  shift.mix = ease(Math.max(0, t));
  const start = shift.pose.pitch;
  return start + ((el.scorePitch ?? pitch) - start) * shift.mix;
}

// Hold the widest framing reached by this gesture. A moving diagonal
// should not zoom in and out twice per half-turn. Release eases it home.
export function frameFit(el, fit) {
  if (!el.orbit) return fit;
  if (el.classList.contains('turning')) el.orbitFit = Math.min(el.orbitFit ?? fit, fit);
  return Math.min(fit, el.orbitFit ?? fit);
}

// World coordinates in CSS pixels at the default zoom, relative to the board.
// Project the rim at its actual height. The capture counts face the reader.
export function arrange(el, view, zoom, live) {
  const root = el.parentElement,
    keys = root.querySelector('.controls'),
    header = root.querySelector('header');
  const style = getComputedStyle(root);
  const clocks = root.querySelector('.matchClocks');
  const room =
    root.clientHeight - header.offsetTop - header.offsetHeight - parseFloat(style.paddingBottom) - 5;
  const width = root.clientWidth - parseFloat(style.paddingLeft) * 2;
  const landscape = width > room * 1.14;
  const physical =
    clocks &&
    live &&
    zoom.k === 1 &&
    (landscape
      ? room >= 500 && width >= 850
      : width >= 560
        ? room >= width + 12
        : width >= 354 && room >= width + 368);
  clocks?.classList.toggle('onTable', !!physical);
  el.clockLayout = null;
  el.scoreLayout = null;
  const plate = root.querySelector('.scorePlate');
  const tableScore =
    live &&
    (plate?.querySelector('#sum1') || plate?.dataset.winner) &&
    landscape &&
    width >= 760 &&
    room >= 415;
  plate?.classList.toggle('onTable', !!tableScore);
  const old = el.shift?.pose;
  const blend = (name, value) => (old ? old[name] + (value - old[name]) * el.shift.mix : value);
  const roomForScore = blend('roomForScore', tableScore ? 1 : 0);
  const banner = blend(
    'banner',
    !tableScore && root.classList.contains('notice')
      ? root.querySelector('aside section').offsetHeight + 5
      : 0,
  );
  const pad = parseFloat(style.paddingLeft);
  const top =
    header.offsetTop + header.offsetHeight + (physical ? 0 : clocks?.offsetHeight || 0) + 5 + banner;
  if (plate) {
    if (el.shift && !tableScore && !old.banner) {
      const q = ease(Math.max(0, (el.shift.mix - 0.43) / 0.57));
      plate.style.opacity = String(q);
      plate.style.translate = '0 ' + -12 * (1 - q) + 'px';
    } else {
      plate.style.opacity = '';
      plate.style.translate = '';
    }
  }
  const W = root.clientWidth - 2 * pad,
    H = root.clientHeight - top - parseFloat(style.paddingBottom);
  const wide = W > H * 1.14 && W >= 485;
  const strip = !wide && W >= 560 && H < W + 265;
  const tight = wide ? H < 244 : !strip && H - W < 158;
  const compact = wide ? H < 325 : !strip && H - W < 215;
  root.classList.toggle('compactKeys', compact);
  root.classList.toggle('noCups', tight);
  const kw = wide
    ? Math.max(210, Math.min(416, W * 0.35))
    : strip
      ? Math.min(410, W * 0.56)
      : Math.min(W * 0.89, 420);
  keys.style.width = kw + 'px';
  const kh = blend('kh', keys.offsetHeight);
  const gap = Math.min(56, Math.max(20, W * 0.042));
  const side = wide
    ? Math.min(H - 10, W - kw - gap)
    : Math.min(W - 6, Math.max(180, H - kh - (strip ? 34 : tight ? 56 : 94)));
  const diameter = wide
    ? Math.min(kw * 0.49, (H - kh - 42) * 0.91)
    : strip
      ? Math.min((W - kw) * 0.45, kh * 0.91)
      : Math.min(148, side * 0.36, Math.max(72, H - side - kh - 55));
  const show = !tight && diameter >= 64;
  root.classList.toggle('noCups', !show);
  const row = show ? diameter + 34 : 43;
  const panelX = wide ? side / 2 + gap + kw / 2 : 0;
  const clockWidth = physical ? Math.min(wide ? kw * 0.87 : side * 0.72, wide ? 344 : 282) : 0;
  const boardDepth = kw * 0.257;
  const scoreRoom = (boardDepth + kw * 0.094) * roomForScore;
  const shift = (physical && wide ? clockWidth * 0.175 + 25 : 0) + scoreRoom * 0.46;
  const panelY = wide ? shift + (show ? row / 2 + 10 : 0) : side / 2 + kh / 2 + Math.max(28, side * 0.055);
  const bowlY = wide
    ? shift - (kh + 26) / 2 - 12
    : strip
      ? panelY - 10
      : -side / 2 - (show ? diameter / 2 + 42 : 33);
  const spread = wide ? kw * 0.26 : strip ? kw / 2 + diameter * 0.65 : side * 0.254;
  const a = (view.yaw * Math.PI) / 180;
  const w = (side * (Math.abs(Math.cos(a)) + Math.abs(Math.sin(a)))) / 0.977;
  const span = side / w;
  const cam = camera(w, 9, { ...view, span, tabletop: true });
  const points = [];
  // The CSS ground plane and the projected bottom edge of the board coincide.
  const project = (x, y, z = 0) => {
    const p = cam.project(x, y, z);
    return { x: p.x - w / 2, y: p.y - cam.cy, scale: p.scale };
  };
  const include = (p, r = 0, extra = 0) => {
    points.push([p.x - r, p.y - r], [p.x + r, p.y + r + extra]);
  };
  for (const i of [-1, 1])
    for (const j of [-1, 1]) {
      const corner = project((i * side) / 2, (j * side) / 2);
      points.push([corner.x, corner.y - cam.thick], [corner.x, corner.y + 9]);
      include(project(panelX + (i * kw) / 2, panelY + (j * kh) / 2), 7, 7);
    }
  // Keep each moving rim and its label on the same projected plane.
  const slide = (sign) => {
    const t = Math.max(0, Math.min(1, ((view.opening ?? 1) - (sign > 0 ? 0.09 : 0)) / 0.77));
    return sign * diameter * 0.38 * (1 - t) ** 3;
  };
  const cups = [-1, 1].map((sign) => {
    const x = panelX + sign * spread + slide(sign);
    if (!show) {
      return null;
    }
    const rim = project(x, bowlY, 0.94 * 0.443 * diameter);
    rim.size = diameter * rim.scale;
    rim.y += 0.12 * cam.sinPitch * rim.size;
    const fixed = project(x - slide(sign), bowlY, 0.94 * 0.443 * diameter);
    fixed.y += 0.12 * cam.sinPitch * diameter * fixed.scale;
    include(fixed, diameter * fixed.scale * 0.49, 18);
    return rim;
  });
  el.cupLayout = show
    ? [-1, 1].map((sign) => ({
        cx: (10 * (panelX + sign * spread + slide(sign))) / side,
        cz: (10 * bowlY) / side,
        r: (4.43 * diameter) / side,
      }))
    : null;
  const text = tableScore
    ? {
        black: plate.querySelector('#sum1')?.textContent,
        white: plate.querySelector('#sum2')?.textContent,
        result: plate.querySelector('#sum1') ? null : plate.querySelector('h2').textContent,
        note: plate.querySelector('small').textContent,
      }
    : old?.text;
  const finale = blend('finale', el.stageKind === 'end' ? 1 : 0);
  el.pose = { kh, banner, roomForScore, finale, text, pitch: view.pitch, W: innerWidth, H: innerHeight };
  if (tableScore || (roomForScore > 0 && text && live)) {
    const y = bowlY - diameter * 0.48 - boardDepth / 2 - kw * 0.102;
    const factor = 10 / side;
    for (const i of [-1, 1])
      for (const j of [-1, 1]) {
        // Reserve space continuously as the plaque is lowered, so a short
        // screen never snaps to the final zoom before the plaque arrives.
        const edge = y + j * boardDepth * 0.5;
        include(
          project(panelX + i * kw * 0.5, bowlY + (edge - bowlY) * roomForScore, kw * 0.055 * roomForScore),
          7,
          5,
        );
      }
    el.scoreLayout = {
      x: panelX * factor,
      z: y * factor,
      width: kw * factor,
      ...text,
      amount: ease(Math.max(0, Math.min(1, (roomForScore - 0.24) / 0.76))),
    };
  }
  if (physical) {
    const x = wide ? panelX : 0;
    const y =
      (strip ? -side / 2 - 20 - side * 0.069 : bowlY - diameter / 2 - (wide ? 54 : 42)) -
      clockWidth * 0.26 -
      scoreRoom;
    for (const i of [-1, 1])
      for (const j of [-1, 1]) {
        include(project(x + i * clockWidth * 0.5, y + j * clockWidth * 0.24, 0), 6, 10);
        include(project(x + i * clockWidth * 0.325, y - clockWidth * 0.09, clockWidth * 0.665), 8, 8);
      }
    el.clockLayout = { x: (x * 10) / side, z: (y * 10) / side, width: (clockWidth * 10) / side };
  }
  const bounds = [0, 1].map((axis) => {
    const values = points.map((p) => p[axis]);
    return { lo: Math.min(...values), hi: Math.max(...values) };
  });
  let fit = Math.min(
    1.06,
    (W - 7) / (bounds[0].hi - bounds[0].lo),
    (H - (show ? 8 : 38)) / (bounds[1].hi - bounds[1].lo),
  );
  fit = frameFit(el, fit) * (1 - 0.045 * finale);
  let cx = pad + (W - (bounds[0].lo + bounds[0].hi) * fit) / 2;
  let cy = top + (H - (bounds[1].lo + bounds[1].hi) * fit) / 2 + (show ? 0 : 17);
  root.classList.toggle('magnified', zoom.k > 1);
  const reach = side * fit * (zoom.k - 1) * 0.55;
  zoom.x = Math.min(reach, Math.max(-reach, zoom.x));
  zoom.y = Math.min(reach, Math.max(-reach, zoom.y));
  cx += zoom.x;
  cy += zoom.y;
  fit *= zoom.k;
  el.keyDensity = 10 / side;
  el.style.width = w * fit + 'px';
  el.style.left = cx - (w * fit) / 2 + 'px';
  el.style.top = cy - (cam.cy + cam.thick) * fit + 'px';
  keys.style.left = cx + 'px';
  keys.style.top = cy + 'px';
  keys.style.transform =
    cam.matrix.replace('perspective(', 'scale(' + fit + ') perspective(') +
    ' translate(' +
    panelX +
    'px,' +
    panelY +
    'px)';
  const players = root.querySelector('.players');
  players.style.top = !show ? top + 'px' : '';
  for (const [i, label] of [...players.children].entries()) {
    const p = cups[i];
    if (show) {
      label.style.left = cx + p.x * fit + 'px';
      label.style.top = cy + p.y * fit + 'px';
      label.style.width = label.style.height = p.size * fit + 'px';
    } else label.removeAttribute('style');
  }
  return span;
}
