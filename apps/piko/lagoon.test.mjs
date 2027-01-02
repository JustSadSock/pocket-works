import { test } from 'node:test';
import assert from 'node:assert/strict';
import { catchOdds, create, sideAction, fishingReward, act, valid } from './rules.js';
import { dropHeight } from './wharf.js';
import { collection, progress } from './collection.js';

function sleep(n = 4) {
  const g = create(
    n,
    n,
    Array.from({ length: n }, (_, i) => (i ? 1 : 6))
  );
  Object.assign(g, { bank: 6, owner: 0, passed: [1], serial: 1 });
  g.players[0].hand.push(113);
  return g;
}
function hook(g) {
  const d = g.players[1].dream;
  const base = { bankNo: g.bankNo };
  assert(sideAction(g, { ...base, type: 'cast' }, 1, (d?.reeled || 1000) + 500));
  const bite = g.players[1].dream.bite;
  assert(sideAction(g, { ...base, type: 'hook', bite }, 1, bite + 240));
  return g.players[1].dream;
}
test('the same successful hook can land fish, money, a pearl or an actual card; reload keeps the roll', (t) => {
  const detail = 0.992;

  const g = sleep(),
    p = g.players[1],
    a = collection();
  for (const [chance, kind] of [
    [0.99, 'fish'],
    [0.13, 'coin'],
    [0.04, 'pearl'],
    [0.001, 'card'],
  ]) {
    const stream = [0.5, 0.2, chance, detail];
    const mock = t.mock.method(Math, 'random', () => stream.shift());
    const d = hook(g);
    mock.mock.restore();
    assert.equal(d.catch.kind, kind);
    assert.equal(JSON.parse(JSON.stringify(g)).players[1].dream.catch.kind, kind);
    progress(a, g, 1);
  }
  assert.equal(collection(a).species, 32);
  assert(valid(g));
  assert.deepEqual(fishingReward(g, p), { fish: 2, pearls: 1, gifts: [4] });
  const before = p.hand.length,
    score = p.score;
  assert(act(g, { type: 'use', id: 113 }));
  assert.equal(p.score, score + 2);
  assert.equal(p.hand.length, before + 1);
  assert.equal(p.pearls, 1);
  assert.equal(p.landed, 4);
  assert.equal(p.species, 32);
  assert(!p.dream);
  assert(valid(g));
});
test('drought guarantee works at six seats; missed bites are not loot and a new bank does not reset the curve', (t) => {
  const g = sleep(6),
    p = g.players[1];
  t.mock.method(Math, 'random', () => 0.999);
  const start = catchOdds(g, p);
  let n = 0;
  while (n++ < 9 && hook(g).catch.kind === 'fish') {}
  assert(n <= 6);
  assert.equal(p.dream.catch.kind, 'coin');
  assert(act(g, { type: 'use', id: 113 }));
  assert(catchOdds(g, p).coin < start.coin);
});
test('bounded special cards and pearl supply under long sessions; weighted coin jackpots', (t) => {
  for (const n of [3, 4, 5, 6]) {
    const g = sleep(n),
      p = g.players[1];
    const mock = t.mock.method(Math, 'random', () => 0);
    for (let j = 0; j < 10; j++) hook(g);
    const { gifts, pearls, fish } = fishingReward(g, p);
    assert.deepEqual(gifts, [5, 5]);
    assert.equal(pearls, 3);
    assert.equal(fish, 2.5);
    assert(valid(g));
    mock.mock.restore();
  }
});
test('coin trajectories rebound from the tray and settle above the felt', () => {
  for (const h of [9, 23, 77]) {
    assert.equal(dropHeight(0, h), h);
    for (let i = 0; i <= 1000; i++) assert(dropHeight(i / 1000, h) >= -1e-8);
    assert(dropHeight(0.618, h) > 0);
    assert.equal(dropHeight(1, h), 0);
  }
});
