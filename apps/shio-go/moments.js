// One event per sequence of adjacent errors. Percentages always belong to
// the player who made the move, regardless of which half of the graph grew.
export function swings(rows) {
  const events = [];
  rows.forEach((r, i) => {
    if (!r) return;
    const swing = r.before - r.after,
      lead = r.before >= 50 && r.after < 50;
    if (swing < 6 || (!lead && swing < 12)) return;
    events.push({ i, lead, swing, r });
  });
  events.sort((a, b) => b.swing - a.swing);
  const best = [];
  for (const e of events) if (best.length < 4 && best.every((m) => Math.abs(m.i - e.i) > 2)) best.push(e);
  return best.sort((a, b) => a.i - b.i);
}
export function difference(first, second) {
  if (!first || !second || second.length !== first.length) return null;
  return Float32Array.from(second, (v, i) => (v - first[i]) / 200);
}
// Bring up a temporary position without replacing the button that owns
// pointer capture. A short click remains a persistent A/B switch.
export function installHold(root, begin, restore) {
  let press = null,
    eat = null;
  const end = (e) => {
    const p = press;
    if (!p || (e?.pointerId != null && p.id !== e.pointerId)) return;
    press = null;
    clearTimeout(p.timer);
    if (p.release) {
      eat = p.key;
      setTimeout(() => {
        if (eat === p.key) eat = null;
      }, 650);
      restore(p.release);
    }
  };
  root.addEventListener('pointerdown', (e) => {
    const key = e.target.closest('[data-do="compare"]');
    if (!key || !e.isPrimary || e.button !== 0) return;
    end();
    eat = null;
    const p = (press = { id: e.pointerId, key });
    key.setPointerCapture(p.id);
    p.timer = setTimeout(() => {
      if (key.isConnected && p === press) p.release = begin(key);
    }, 210);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    window.addEventListener(type, end, true);
  root.addEventListener(
    'click',
    (e) => {
      if (eat && e.detail && eat.contains(e.target)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        eat = null;
      }
    },
    true,
  );
  window.addEventListener('blur', () => end());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) end();
  });
  return () => end();
}
