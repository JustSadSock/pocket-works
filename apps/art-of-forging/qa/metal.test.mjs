import test from 'node:test';
import assert from 'node:assert/strict';
import { createMetal, step, work, measure, coolOnRack } from '../metal.js';

const stock = (material = 'iron') => createMetal(material, 220, 30, 14);
function ready(material = 'iron', seconds = 5) {
  const m = stock(material);
  step(m, seconds, { station: 'fire' });
  return m;
}
function near(a, b, eps = 1e-8) {
  assert.ok(Math.abs(a - b) < eps, a + ' != ' + b);
}
function surface(m) {
  return m.sections.map(({ x, z, h, w, skew, cup }) => [x, z, h, w, skew, cup]);
}
test('Local load leaves the far profile intact; concentrated and distributed blows diverge', () => {
  const a = ready(),
    b = structuredClone(a);
  for (let i = 0; i < 5; i++) {
    work(a, { u: 0.25 });
    work(b, { u: (i + 0.5) / 5 });
  }
  assert.ok(a.sections[10].h < b.sections[10].h);
  near(a.sections[36].h, 14);
  assert.ok(a.sections[36].h > b.sections[36].h);
  assert.notDeepEqual(surface(a), surface(b));
});
test('Heat source position, blast and improved hearth alter heat field without changing geometry', () => {
  const a = stock(),
    b = stock(),
    c = stock(),
    blank = surface(a);
  step(a, 3, { station: 'fire', focus: 0 });
  step(b, 3, { station: 'fire', focus: 0, blast: true });
  step(c, 3, { station: 'fire', focus: 0, upgrade: true });
  assert.ok(a.sections[0].t > a.sections[40].t + 500);
  assert.ok(b.sections[0].t > a.sections[0].t);
  assert.ok(c.sections[40].t > a.sections[40].t);
  assert.deepEqual(surface(a), blank);
  const { maxTemp, minTemp } = measure(a);
  step(a, 2, { station: 'anvil' });
  assert.ok(measure(a).maxTemp < maxTemp && measure(a).minTemp > minTemp);
});
test('Cold and overheated work damage local sections; reheating does not erase defects', () => {
  const cold = stock(),
    hot = ready();
  const c = work(cold, {}),
    h = work(hot, {});
  assert.ok(h.change > c.change * 10);
  assert.ok(c.damage > h.damage);
  const defects = measure(cold).damage;
  step(cold, 5, { station: 'fire' });
  near(measure(cold).damage, defects);
  step(hot, 18, { station: 'fire', blast: true });
  assert.ok(measure(hot).damage > 0.05);
});
test('Faces direct flow into length, width, and a cupped profile', () => {
  const peen = ready(),
    round = ready(),
    hammer = ready(),
    sledge = ready();
  work(peen, { tool: 'peen' });
  work(round, { tool: 'round' });
  work(hammer, {});
  work(sledge, { tool: 'sledge' });
  assert.ok(measure(peen).length > measure(round).length);
  assert.ok(measure(peen).maxWidth < measure(round).maxWidth);
  assert.ok(round.sections[20].cup > hammer.sections[20].cup);
  assert.ok(measure(sledge).minHeight < measure(hammer).minHeight);
});
test('Mirrored impacts and opposite horn supports give mirrored intrinsic geometry', () => {
  for (const support of ['face', 'horn']) {
    const a = ready(),
      b = ready();
    for (let i = 0; i < 4; i++)
      for (const [m, flip] of [
        [a, false],
        [b, true],
      ]) {
        work(m, { u: 0.44, v: 0.72, angle: 0.42, support, flip });
      }
    for (const [i, s] of a.sections.entries()) {
      const t = b.sections[i];
      near(s.x, t.x);
      near(s.z, -t.z);
      near(s.skew, -t.skew);
      near(s.h, t.h);
    }
    assert.ok(Math.abs(measure(a).bend) > 1);
    if (support === 'horn') {
      const bend = measure(a).bend;
      assert.ok(bend > 65);
      work(a, { u: 0.44, support: 'reverse' });
      assert.ok(measure(a).bend < bend - 10);
    }
  }
});
test('Rapid bath cooling changes hardening and stress according to alloy', () => {
  const steel = ready('steel'),
    copper = ready('copper');
  const before = surface(steel);
  for (const m of [steel, copper]) {
    step(m, 2.5, { station: 'water' });
    assert.ok(measure(m).temp < 50);
    assert.ok(measure(m).stress > 0.08);
  }
  assert.deepEqual(before, surface(steel));
  assert.ok(measure(steel).hard > 0.72);
  near(measure(copper).hard, 0.17);
});
test('Abrasives remove measurable mass, buffing improves finish, stamping stores its material coordinates', () => {
  const m = stock(),
    before = measure(m);
  work(m, { tool: 'file' });
  const filed = measure(m);
  assert.ok(filed.weight < before.weight && filed.height < before.height);
  near(filed.length, before.length);
  work(m, { tool: 'buff' });
  assert.ok(measure(m).polish > filed.polish);
  work(m, { tool: 'stamp', u: 0.25, v: 0.75, flip: true });
  assert.deepEqual(m.stamps, [{ u: 0.25, v: -0.75, flip: true }]);
  assert.ok(measure(m).marked);
});
test('JSON roundtrip preserves deformation, history, heat and deterministic continuation', () => {
  const m = ready('steel');
  work(m, { u: 0.43, v: 0.24, support: 'horn' });
  work(m, { u: 0.25, v: 0.25, tool: 'stamp' });
  const restored = JSON.parse(JSON.stringify(m));
  for (const s of [m, restored]) {
    step(s, 0.25, { station: 'anvil' });
    work(s, { u: 0.66, v: -0.5, tool: 'peen' });
  }
  assert.deepEqual(restored, m);
});
test('Mixed long sessions retain positive dimensions and conserve volume including measured losses', () => {
  const m = ready('copper'),
    original = measure(m);
  for (let i = 0; i < 400; i++) {
    if (i % 20 === 0) step(m, 2, { station: 'fire' });
    work(m, {
      tool: ['hammer', 'peen', 'sledge', 'round', 'file', 'buff', 'stamp'][i % 7],
      v: Math.sin(i),
      u: ((i * 19) % 17) / 16,
      support: ['horn', 'reverse', 'face', 'face'][i % 4],
      power: 1,
    });
  }
  near(measure(m).volume + m.removed, original.volume, 1e-6);
  assert.equal(m.history.length, 128);
  for (const s of m.sections) {
    assert.ok(Object.values(s).every(Number.isFinite));
    assert.ok(s.w > 0 && s.h > 0 && s.volume > 0);
    assert.ok(1 - Math.abs(s.skew) - Math.abs(s.cup) > 0);
  }
});

test('Cold copper yields earlier but work hardens between repeated impacts', () => {
  const copper = stock('copper'),
    iron = stock();
  const first = work(copper, {}),
    second = work(copper, {});
  assert.ok(first.change > work(iron, {}).change * 5);
  assert.ok(second.change < first.change);
  assert.ok(copper.sections[20].hard > copper.sections[0].hard);
});
test('A saturated bend preserves a remote fold, but reversing releases curvature', () => {
  const m = ready();
  for (let i = 0; i < 14; i++) work(m, { u: 0.12 + (0.76 * (i % 7)) / 6, support: 'horn' });
  const remote = m.sections[4].bend;
  work(m, { u: 0.82, support: 'horn' });
  near(m.sections[4].bend, remote);
  assert.ok(measure(m).bend < 261);
  const before = measure(m).bend;
  work(m, { u: 0.5, support: 'reverse' });
  assert.ok(measure(m).bend < before - 10);
});

test('time on the rack preserves shape and differs from a water quench', () => {
  const air = ready('steel', 7);
  const bath = structuredClone(air);
  const before = surface(air);
  assert.ok(coolOnRack(air) > 0);
  assert.ok(measure(air).maxTemp < 50);
  assert.deepEqual(surface(air), before);
  step(bath, 8, { station: 'water' });
  assert.ok(measure(bath).hard > measure(air).hard);
  assert.ok(measure(bath).stress > measure(air).stress);
  assert.equal(coolOnRack(air), 0);
});
