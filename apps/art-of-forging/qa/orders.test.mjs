import test from 'node:test';
import assert from 'node:assert/strict';
import { orders, grade } from '../orders.js';
import { createMetal, work, step } from '../metal.js';

const catalogue = new Map();
for (const rep of [0, 4, 6, 10, 13])
  for (let day = 1; day <= 50; day++) {
    for (const o of orders(day, rep)) if (!catalogue.has(o.id)) catalogue.set(o.id, o);
  }

const blank = (o) => createMetal(o.material, o.length, o.width, o.height);
test('Reproducible rotating commissions, affordable starter and prestige gates', () => {
  for (let day = 1; day <= 80; day++) {
    const rep = day % 17,
      book = orders(day, rep);
    assert.deepEqual(book, JSON.parse(JSON.stringify(orders(day, rep))));
    assert.equal(new Set(book.map((o) => o.id)).size, 4);
    assert.equal(book[0].material, 'iron');
    assert.ok(book.every((o) => o.reputation <= rep));
  }
  assert.ok(catalogue.size >= 20);
  assert.equal(orders()[0].id, 'chest');
  assert.notEqual(orders()[0].length, orders(6)[0].length);
});

test('An untouched blank has no resale exploit, even with fittings', () => {
  for (const o of catalogue.values()) {
    const m = blank(o);
    assert.equal(grade(o, m, o.fitting).accepted, false, o.id);
    step(m, 6, { station: 'fire' });
    step(m, 3, { station: 'water' });
    for (let i = 0; i < 7; i++) work(m, { tool: 'buff', u: i / 6 });
    work(m, { tool: 'stamp' });
    const g = grade(o, m, o.fitting);
    assert.ok(!g.accepted && g.pay <= 3 && !g.rep, o.id);
  }
});

// Representative player input traces, never imported by the game. Negative
// coordinates here mean using the reverse horn. Each operation resolves
// against the same simulated material, without editing the result directly.
const face = {
  chest: [0.1, 0.25, 0.4, 0.6, 0.75, 0.9],
  slide: [0.06, 0.2, 0.3, 0.45, 0.55, 0.7, 0.8, 0.94],
  latch: [0.72, 0.85, 0.86, 0.95, 1, 0.99],
  shim: [0.25, 0.54, 0.65, 0.74, 0.8, 0.8, 0.95, 1, 0.99, 0.94],
  strap: [0, 0.05, 0.15, 0.25, 0.75, 0.85, 0.95, 1],
  shovel: [0.48, 0.58, 0.66, 0.72, 0.79, 0.76, 0.82, 0.88, 0.94, 0.95, 1, 0.98, 1],
  rib: Array.from({ length: 12 }, (_, i) => (i + 0.5) / 12),
  tongue: [0, 0, 0.02, 0.05, 0.12, 0.13, 0.2, 0.23, 0.3, 0.36, 0.4, 0.48, 0.52, 0.56],
  spine: [0.1, 0.25, 0.4, 0.6, 0.75, 0.9],
  crest: [0.28, 0.38, 0.4, 0.45, 0.5, 0.5, 0.5, 0.55, 0.6, 0.62, 0.72],
  brow: [0.44, 0.52, 0.5, 0.58],
  crown: [0, 0.05, 0.15, 0.25, 0.75, 0.85, 0.95, 1],
  hinge: [0, 0, 0.1, 0.05, 0.1, 0.36, 0.46, 0.5, 0.54, 0.64, 0.9, 0.95, 0.9, 1, 1],
  harp: [0.46, 0.58, 0.72, 0.76, 0.83, 0.9, 0.96, 1, 1],
};
const curved = {
  shelf: [0.5, 0.5, 0.5, 0.5],
  hook: [0.68, 0.72, 0.76, 0.8, 0.84, 0.88, 0.89, 0.95, 0.96],
  handle: [0.14, 0.26, 0.38, 0.5, 0.62, 0.74, 0.86],
  shoe: [0.12, 0.26, 0.34, 0.4, 0.5, 0.6, 0.66, 0.74, 0.88],
  brace: [0.13, 0.26, 0.38, 0.5, 0.62, 0.74, 0.87],
  scroll: [0.09, 0.2, 0.25, 0.4, -0.6, -0.75, -0.8, -0.91],
  brow: [0.13, 0.26, 0.38, 0.5, 0.62, 0.74, 0.87],
  crown: [0.12, 0.22, 0.34, 0.45, 0.55, 0.66, 0.78, 0.88],
  harp: [0.25, 0.5, 0.6, 0.74, 0.85],
};

function trial(
  o,
  { hot = true, quench = true, finish = true, mark = true, mirror = false, clustered = false } = {},
) {
  const m = blank(o);
  if (hot) step(m, 5, { station: 'fire' });
  function strike(u, power = 0.56, support = 'face', tool = 'hammer') {
    work(m, { u: clustered ? 0.5 : u, power, support, tool });
    step(m, 0.43, { station: 'anvil' });
  }
  for (const u of face[o.id] || []) strike(u);
  for (const u of curved[o.id] || []) strike(Math.abs(u), 0.62, u > 0 !== mirror ? 'horn' : 'reverse');
  if (quench) step(m, 2.5, { station: 'water' });
  if (finish && o.finish) for (let i = 0; i < 6; i++) strike((i + 0.5) / 6, 0.67, 'face', 'buff');
  if (mark && o.stamp) strike(0.5, 0.7, 'face', 'stamp');
  return m;
}

test('Every design is attainable and profitable using actual controls', () => {
  const cost = { iron: 6, steel: 12, copper: 15 };
  for (const o of catalogue.values()) {
    const m = trial(o),
      g = grade(o, m, o.fitting);
    assert.ok(g.score >= 75, o.id + ' scored ' + g.score);
    assert.ok(g.pay > cost[o.material] + 3 + (o.fitting ? 4 : 0), o.id);
    assert.ok(g.rep > 0 && g.rep <= 4);
    assert.ok(g.rows.every((r) => r.score >= 0 && r.score <= 100 && r.detail));
    assert.deepEqual(g, grade(o, JSON.parse(JSON.stringify(m)), o.fitting));
    m.history.length = 0;
    assert.deepEqual(g, grade(o, m, o.fitting));
  }
});

test('Distributed hot work beats equal numbers of cold or concentrated blows', () => {
  const o = catalogue.get('chest');
  const ideal = grade(o, trial(o));
  assert.ok(ideal.score >= 90);
  assert.ok(ideal.score > grade(o, trial(o, { hot: false })).score + 35);
  assert.ok(ideal.score > grade(o, trial(o, { clustered: true })).score + 30);
});

test('Arc chirality is free but the bend distribution matters, including an S shape', () => {
  for (const id of ['shoe', 'scroll', 'shelf']) {
    const o = catalogue.get(id);
    const normal = grade(o, trial(o)),
      mirror = grade(o, trial(o, { mirror: true }));
    assert.equal(normal.score, mirror.score);
    assert.ok(normal.score > grade(o, trial(o, { clustered: true })).score || id === 'shelf');
  }
});

test('Heat treatment, fittings, alloy, polishing and makers mark have measurable value', () => {
  const o = catalogue.get('brow'),
    ideal = grade(o, trial(o), o.fitting).score;
  assert.ok(ideal > grade(o, trial(o), 'wood').score);
  for (const option of ['finish', 'mark', 'quench']) {
    assert.ok(ideal > grade(o, trial(o, { [option]: false }), o.fitting).score, option);
  }
  assert.ok(ideal > grade(o, trial({ ...o, material: 'iron' }), o.fitting).score);
});
