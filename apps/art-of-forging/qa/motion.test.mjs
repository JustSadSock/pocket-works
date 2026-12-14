import test from 'node:test';
import assert from 'node:assert/strict';
import { Stroke, feedOffset } from '../motion.js';
import { createMetal, step, work } from '../metal.js';

function pass(events, hz, id = 'file', back = false) {
  const m = createMetal('iron', 205, 28, 7);
  const sample = (t) => ({ u: back ? 0.89 - 0.78 * t : 0.11 + 0.78 * t, v: 0 });
  const stroke = new Stroke(sample(0), id, 0);
  let sent = 0;
  for (let i = 1; i <= 3 * hz && !stroke.done; i++) {
    while (sent < events && (sent + 1) / events <= i / hz) stroke.feed(sample(++sent / events));
    stroke.ended = sent === events;
    stroke.advance(i / hz, (p, power) => work(m, { ...p, power, tool: id }));
  }
  assert.ok(stroke.done);
  return m;
}
test('A fast swipe covers the same sections as a dense drag at 120 Hz', () => {
  const slow = pass(144, 120),
    fast = pass(1, 8);
  assert.equal(fast.history.length, 15);
  for (const [i, s] of slow.sections.entries()) {
    assert.ok(Math.abs(s.h - fast.sections[i].h) < 1e-9);
    assert.ok(Math.abs(s.polish - fast.sections[i].polish) < 1e-9);
    if (i >= 8 && i <= 34) assert.ok(s.polish > 0.12);
  }
});
test('Return stroke cuts less, leather removes less than either file stroke', () => {
  const depth = (...args) => pass(12, 24, ...args).sections[20].h;
  assert.ok(depth('file', true) < depth('file'));
  assert.ok(depth('file') < depth('buff'));
});
test('Holding the pad still does no work, a tap makes one pass', () => {
  const st = new Stroke({ u: 0.23, v: 0 }, 'buff', 0),
    samples = [];
  for (let i = 0; i < 120; i++) st.advance(i / 60, (p) => samples.push(p));
  assert.equal(samples.length, 0);
  st.ended = true;
  for (const time of [2, 3, 4]) st.advance(time, (p) => samples.push(p));
  assert.deepEqual(samples, [{ u: 0.23, v: 0 }]);
});
test('Lifting clear of the edge never cuts a line across the gap', () => {
  const st = new Stroke({ u: 0.12, v: 0 }, 'file', 0),
    samples = [];
  st.feed({ u: 0.23, v: 0.04 });
  st.feed(null);
  st.feed({ u: 0.85, v: 0 });
  st.feed({ u: 0.96, v: 0 });
  st.ended = true;
  st.advance(1, (p) => samples.push(p.u));
  assert.ok(samples.length >= 4 && samples.every((u) => u < 0.24 || u > 0.84));
});
test('Horn feed pins the selected station before and after opposing bends', () => {
  const m = createMetal('iron', 210, 26, 8);
  step(m, 6, { station: 'fire' });
  let start = { x: 0, z: 0 };
  for (const [support, i] of [
    ['horn', 9],
    ['horn', 32],
    ['reverse', 16],
  ]) {
    const f = m.sections[i];
    const a = feedOffset(f, start, 0);
    assert.equal(a.x, start.x);
    assert.equal(a.z, start.z);
    const end = feedOffset(f, start, 1);
    assert.equal(end.x + f.x, 0);
    assert.equal(end.z + f.z, 0);
    work(m, { u: i / 40, tool: 'hammer', support, power: 0.87 });
    start = feedOffset(m.sections[i], end, 1);
    assert.equal(start.x + m.sections[i].x, 0);
    assert.equal(start.z + m.sections[i].z, 0);
  }
});
