import { test } from 'node:test';
import assert from 'node:assert/strict';
import { create, valid, match, decide, act, power, family, ink, current } from './rules.js';

function turn(h = [0, 1], n = 2) {
  const g = create(n, 1, [6, ...Array(n - 1).fill(3)]);
  g.drawn = true;
  g.players[0].hand = h.slice();
  return g;
}
test('111 physical cards, exact 16 per ink, 8 per family and 15 specials', () => {
  for (let n = 2; n <= 6; n++) {
    const g = create(n, n, [...Array(n - 1).fill(1), 4]);
    assert(valid(g));
    assert.equal(g.turn, n - 1);
    assert(g.players.every((p) => p.hand.length === 6));
    assert.equal(g.market.length, 3);
    const ids = Array.from({ length: 111 }, (_, i) => i);
    for (let j = 0; j < 6; j++) assert.equal(ids.filter((i) => ink(i) === j).length, 16);
    for (let j = 0; j < 12; j++) {
      const list = ids.filter((i) => family(i) === j);
      assert.equal(list.length, 8);
      assert.equal(new Set(list.map(ink)).size, 6);
    }
    assert.equal(ids.filter((i) => power(i) >= 0).length, 15);
    const picked = g.market[1];
    assert(!act(g, { type: 'end' }));
    assert(act(g, { type: 'take', id: picked }));
    assert(!act(g, { type: 'take' }));
    assert(current(g).hand.includes(picked));
    assert.equal(g.market.length, 2);
    assert(valid(g));
    act(g, { type: 'end' });
    act(g, { type: 'take' });
    assert.equal(current(g).hand.length, 8);
    assert(valid(g));
    g.deck[0] = picked;
    assert(!valid(g));
  }
});
test('half point precision and the more valuable reading of the same pair', () => {
  for (let n = 2; n <= 4; n++) {
    const a = [0, 1, 2, 3].slice(0, n),
      b = [0, 13, 20, 27].slice(0, n);
    assert.equal(match(a).value, [0, 0, 4, 10, 18][n]);
    assert.equal(match(b).value, match(a).value / 2);
  }
  assert.equal(match([0, 6]).value, 4);
  for (const ids of [[1], [0, 0], [0, 8], [0, 1, 8], [1, 2, 3, 4, 5], [96, 97]]) assert.equal(match(ids), null);
});
test('pass survives a takeover and reverse, then everyone is eligible for the next pot', () => {
  const g = turn([0, 1, 2, 3], 4);
  assert(act(g, { type: 'set', ids: [0, 1] }));
  assert(!act(g, { type: 'set', ids: [2, 3] }));
  act(g, { type: 'end' });
  current(g).hand = [4, 5, 6];
  g.drawn = true;
  act(g, { type: 'set', ids: [4, 5, 6] });
  assert.equal(g.bank, 14);
  const end = () => {
    g.drawn = true;
    act(g, { type: 'end' });
  };
  end();
  end();
  current(g).hand = [97];
  g.drawn = true;
  act(g, { type: 'use', id: 97 });
  end();
  assert.equal(g.turn, 0);
  assert.deepEqual(g.passed, [2, 3]);
  assert.equal(g.bank, 14);
  current(g).hand = [15, 14];
  g.drawn = true;
  assert(act(g, { type: 'set', ids: [15, 14] }));
  end();
  assert.equal(g.turn, 1);
  end();
  assert.equal(g.players[0].score, 18);
  assert(!g.bank);
  assert.equal(g.turn, 0);
  assert.deepEqual(g.passed, []);
  assert.equal(g.discard.length, 8);
});
test('open market holds the remaining batch across turns and refills after the third pick', () => {
  const g = create(2, 2, [5, 1]);
  const row = g.market.slice(),
    left = g.deck.length;
  for (let i = 0; i < 3; i++) {
    assert(act(g, { type: 'take', id: row[i] }));
    assert(act(g, { type: 'end' }));
    if (i < 2) assert.deepEqual(g.market, row.slice(i + 1));
  }
  assert.equal(g.deck.length, left - 3);
  assert.equal(g.market.length, 3);
  assert(valid(g));
});
test('shop, lock, victory with a fractional pot and no second purchase', () => {
  const g = turn([0, 13, 20]);
  current(g).score = 103 - 8;
  assert(act(g, { type: 'buy', k: 4 }));
  assert.equal(current(g).score, 87);
  assert(!act(g, { type: 'buy', k: 5 }));
  assert(!act(g, { type: 'use', id: 111 }));
  g.bank = 8;
  g.owner = 1;
  act(g, { type: 'set', ids: [0, 13, 20] });
  assert(act(g, { type: 'use', id: 111 }));
  assert.equal(current(g).score, 100);
  assert.equal(g.winner, 0);
  assert(!act(g, { type: 'end' }));
  assert(!g.discard.includes(111));
});
test('shield blocks exactly one attack, swap removes its cost and target is random', () => {
  const g = turn([96, 98, 11]);
  g.players[1].shield = true;
  g.players[1].hand = [20];
  assert(act(g, { type: 'use', id: 96, target: 1 }));
  assert.equal(g.players[1].shield, false);
  assert.deepEqual(current(g).hand, [98, 11]);
  assert(!act(g, { type: 'use', id: 98, give: 11, target: 1 }));
  g.used = false;
  assert(!act(g, { type: 'use', id: 98, give: 98, target: 1 }));
  assert(act(g, { type: 'use', id: 98, give: 11, target: 1 }));
  assert.deepEqual(current(g).hand, [20]);
  assert.deepEqual(g.players[1].hand, [11]);
  current(g).hand.push(96);
  g.used = false;
  act(g, { type: 'use', id: 96, target: 1 });
  assert.deepEqual(current(g).hand, [20, 11]);
});
test('search, bonus, shield, bomb, recycling and empty piles', () => {
  const g = turn([114, 99, 112, 113]);
  g.deck = [];
  g.discard = [52, 53];
  assert(act(g, { type: 'use', id: 114, find: 53 }));
  g.used = false;
  assert(act(g, { type: 'use', id: 99 }));
  assert.deepEqual(current(g).hand, [112, 113, 53, 52]);
  g.used = false;
  assert(act(g, { type: 'use', id: 112 }));
  assert(current(g).shield);
  g.used = false;
  g.bank = 14;
  g.owner = 1;
  g.pot = [1, 2];
  assert(act(g, { type: 'use', id: 113 }));
  assert(!g.bank);
  assert(!g.pot.length);
  assert(!current(g).score);
  g.drawn = false;
  g.market = [];
  g.deck = [];
  g.discard = [];
  assert(act(g, { type: 'end' }));
});
test('bots can complete full games from all table sizes with conservation after every action', () => {
  const random = Math.random;
  let seed = 43;
  Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  try {
    for (let n = 2; n <= 6; n++)
      for (let i = 0; i < 25; i++) {
        const g = create(n, 1, [6, ...Array(n - 1).fill(1)]);
        for (let a = 0; a < 1200 && g.winner === -1; a++) {
          const action = decide(g);
          assert(act(g, action), JSON.stringify(action));
          assert(valid(g));
        }
        assert(g.winner >= 0);
        assert(g.players[g.winner].score >= 100);
      }
  } finally {
    Math.random = random;
  }
});
