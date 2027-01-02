import { collection, progress, unlocked } from './collection.js';
import { capture, movement } from './motion.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  create,
  haul,
  fishingReward,
  fishingGoal,
  sideAction,
  quote,
  BITE_MS,
  MOLT,
  reels,
  wheels,
  prize,
  symbols,
  valid,
  match,
  decide,
  act,
  power,
  family,
  ink,
  current,
} from './rules.js';

function turn(h = [0, 1], n = 2) {
  const g = create(n, 1, [6, ...Array(n - 1).fill(3)]);
  g.players.forEach((q) => (q.score = 0));
  g.drawn = true;
  g.players[0].hand = h.slice();
  return g;
}
test('112 physical cards, exact 16 per ink, 8 per family and 16 specials', () => {
  for (let n = 2; n <= 6; n++) {
    const g = create(n, n, [...Array(n - 1).fill(1), 4]);
    assert(valid(g));
    assert.equal(g.turn, n - 1);
    assert(g.players.every((p) => p.hand.length === 6));
    assert.equal(g.market.length, 3);
    const ids = [...g.deck, ...g.market, ...g.players.flatMap((q) => q.hand)];
    assert.equal(ids.length, 112);
    for (let j = 0; j < 6; j++) assert.equal(ids.filter((i) => ink(i) === j).length, 16);
    for (let j = 0; j < 12; j++) {
      const list = ids.filter((i) => family(i) === j);
      assert.equal(list.length, 8);
      assert.equal(new Set(list.map(ink)).size, 6);
    }
    assert.equal(ids.filter((i) => power(i) >= 0).length, 16);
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
  for (const ids of [[1], [0, 0], [0, 8], [0, 1, 8], [1, 2, 3, 4, 5], [96, 97]])
    assert.equal(match(ids), null);
});
test('pass survives a takeover and reverse, then everyone is eligible for the next pot', () => {
  const g = turn([0, 1, 2, 3], 4);
  assert(act(g, { type: 'set', ids: [0, 1] }));
  assert(!act(g, { type: 'set', ids: [2, 3] }));
  act(g, { type: 'end' });
  current(g).hand = [4, 5, 6];
  g.drawn = true;
  act(g, { type: 'set', ids: [4, 5, 6] });
  assert.equal(g.bank, 7);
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
  assert.equal(g.bank, 7);
  current(g).hand = [15, 14];
  g.drawn = true;
  assert(act(g, { type: 'set', ids: [15, 14] }));
  end();
  assert.equal(g.turn, 1);
  end();
  assert.equal(g.players[0].score, 13);
  assert.equal(g.players[1].score, 5);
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

test('Each wheel charges its exact price and respects the joint limit', () => {
  for (let tier = 0; tier < 3; tier++) {
    const g = turn([1, 2]);
    current(g).score = reels[tier].cost - 0.5;
    assert(!act(g, { type: 'spin', tier }));
    current(g).score = 20;
    assert(act(g, { type: 'spin', tier }));
    assert(!act(g, { type: 'spin', tier: 0 }));
    assert.equal(current(g).score, 20 + (g.spin.result === 0 ? 1 : -1) * reels[tier].cost);
  }
});
test('Molt is deck only, draws before discarding, preserves count and retires casino cards', () => {
  const g = turn([MOLT, 1, 2, 111]);
  g.deck = [3];
  g.discard = [4, 5];
  assert(act(g, { type: 'use', id: MOLT }));
  assert.deepEqual(current(g).hand.sort(), [3, 4, 5]);
  assert.deepEqual(g.discard, [1, 2, MOLT]);
  assert(g.used);
  const empty = turn([MOLT]);
  assert(!act(empty, { type: 'use', id: MOLT }));
  const low = turn([MOLT, 1, 2]);
  low.deck = [3];
  assert(!act(low, { type: 'use', id: MOLT }));
  assert.deepEqual(current(low).hand, [MOLT, 1, 2]);
});
test('lock wins with a fractional pot', () => {
  const g = turn([0, 13, 20, 111]);
  current(g).score = 87;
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

test('Every exchange lands in one actual hand slot from each point of view', () => {
  const g = turn([98, 16, 17], 3);
  g.players[1].hand = [30];
  g.players[2].hand = [52];
  const views = g.players.map((_, me) => capture(g, me));
  const action = { type: 'use', id: 98, target: 1, give: 16 };
  assert(act(g, action));
  const routes = views.map((v) => movement(v, g, { type: 'use' }, false));
  assert.equal(routes[0].hero, 'card98');
  assert.equal(routes[0].get('card30').source, 'back1-0');
  assert.equal(routes[0].get('back1-0').source, 'card16');
  assert.equal(routes[1].get('card16').source, 'back0-1');
  assert.equal(routes[1].get('back0-1').source, 'card30');
  assert.equal(routes[2].get('back1-0').source, 'back0-1');
  assert.equal(routes[2].get('back0-1').source, 'back1-0');
  for (const route of routes) assert.equal(route.size, 2);
});
test('Picking the third market card moves it into the hand and refills from stock', () => {
  const g = create(2, 2, [6, 1]);
  g.discard.push(...g.market.splice(1));
  const picked = g.market[0];
  const before = capture(g, 0),
    other = capture(g, 1);
  const take = { type: 'take', id: picked };
  assert(act(g, take));
  for (const [view, to] of [
    [before, 'card' + picked],
    [other, 'back0-6'],
  ]) {
    const routes = movement(view, g, { type: 'take' }, true);
    assert.equal(routes.get(to).source, 'card' + picked);
    assert(valid(g));
    for (const id of g.market) assert.equal(routes.get('card' + id).source, 'stock');
  }
});

test('Only the bank is at risk, all six rewards split exactly and the private share can win instantly', () => {
  for (const ids of [
    [0, 1],
    [0, 1, 2],
    [0, 1, 2, 3],
    [0, 13],
    [0, 13, 20],
    [0, 13, 20, 27],
  ]) {
    const g = turn([...ids, 113]);
    const share = match(ids).value / 2;
    assert(act(g, { type: 'set', ids }));
    assert.equal(g.bank, share);
    assert.equal(current(g).score, share);
    assert(act(g, { type: 'use', id: 113 }));
    assert.equal(g.bank, 0);
    assert.equal(current(g).score, share);
    const win = turn(ids);
    current(win).score = 100 - share;
    assert(act(win, { type: 'set', ids }));
    assert.equal(win.winner, 0);
    assert.equal(current(win).score, 100);
    assert(!act(win, { type: 'end' }));
  }
  const saved = create(3, 1, [6, 1, 2]);
  saved.players[1].score = 2.5;
  saved.bank = 4.5;
  saved.owner = 2;
  assert(valid(JSON.parse(JSON.stringify(saved))));
  saved.bank = 4.25;
  assert(!valid(saved));
});

test('one safe per player, exact ownership and conservation across swaps and restores', () => {
  const g = create(2, 2, [6, 1]);
  const p = current(g);
  delete p.safe; // v1.3 local save
  assert(valid(g));
  const [a, b] = p.hand;
  assert(!act(g, { type: 'safe', id: null }));
  assert(!act(g, { type: 'safe', id: g.players[1].hand[0] }));
  assert(act(g, { type: 'safe', id: a }));
  assert(!act(g, { type: 'safe', id: a }));
  assert.equal(p.safe, a);
  assert(!p.hand.includes(a));
  assert(valid(JSON.parse(JSON.stringify(g))));
  assert(act(g, { type: 'safe', id: b }));
  assert.equal(p.safe, b);
  assert(p.hand.includes(a));
  assert(!p.hand.includes(b));
  assert.equal(p.hand.length, 5);
  assert(valid(g));
  p.hand.push(b);
  assert(!valid(g));
  p.hand.pop();
  assert(act(g, { type: 'safe', id: null }));
  assert.equal(p.hand.length, 6);
  assert(valid(g));
  assert(!g.drawn && !g.used && !g.played && !g.bought);
});
test('protected cards never enter theft, either side of exchange, or a set', () => {
  for (const id of [96, 98]) {
    const g = turn([id, 1, 0]);
    g.players[1].hand = [96, 12];
    assert(act(g, { type: 'safe', id: 0 }));
    assert(!act(g, { type: 'set', ids: [0, 1] }));
    assert(act(g, { type: 'safe', id: 96 }, 1));
    assert(!act(g, { type: 'use', id: 96, target: 0 }, 1));
    if (id === 98) assert(!act(g, { type: 'use', id, target: 1, give: 0 }));
    assert(act(g, { type: 'use', id, target: 1, give: 1 }));
    assert.equal(current(g).safe, 0);
    assert.equal(g.players[1].safe, 96);
    assert(current(g).hand.includes(12));
    assert.deepEqual(g.players[1].hand, id === 98 ? [1] : []);
  }
  const g = turn([96, 98, 1]);
  g.players[1].hand = [0];
  assert(act(g, { type: 'safe', id: 0 }, 1));
  for (const id of [96, 98]) assert(!act(g, { type: 'use', id, target: 1, give: 1 }));
  assert(!g.used);
});
test('Molt replaces only loose cards and never retires the protected prize', () => {
  const g = turn([MOLT, 111, 0, 1]);
  g.deck = [2, 3];
  assert(act(g, { type: 'safe', id: 111 }));
  assert(act(g, { type: 'use', id: MOLT }));
  assert.deepEqual(current(g).hand, [3, 2]);
  assert.equal(current(g).safe, 111);
  assert(act(g, { type: 'safe', id: null }));
  assert.deepEqual(current(g).hand, [3, 2, 111]);
  assert(g.used);
});

function bet(g, actor, target, stake = 1) {
  return { type: 'bet', stake, bankNo: g.bankNo, target, odds: quote(g, actor, target)?.odds };
}
test('paid bet works before a bank, on the move, and after passing. Intercepts do not reset bets', () => {
  const g = create(4, 4, [6, 3, 2, 1]);
  const wager = (i, target) => sideAction(g, { ...bet(g, i, target), bankNo: 1 }, i);
  assert.equal(g.players[1].score, 2);
  assert(wager(1, 1));
  assert.equal(g.players[1].score, 0);
  assert(!wager(1, 0));
  assert(!wager(2, 9));
  assert(!g.drawn && !g.bought && !g.used && g.owner === -1);
  g.drawn = true;
  g.players[0].hand = [0, 1];
  assert(act(g, { type: 'set', ids: [0, 1] }));
  assert(wager(0, 1));
  assert(act(g, { type: 'end' }));
  g.drawn = true;
  g.players[1].hand = [8, 9];
  assert(act(g, { type: 'set', ids: [8, 9] }));
  assert(act(g, { type: 'end' }));
  g.drawn = true;
  assert(act(g, { type: 'end' }));
  assert(g.passed.includes(2));
  assert(!wager(3, 2));
  assert(wager(2, 1));
  assert(wager(3, 0));
  for (let k = 0; k < 2; k++) {
    g.drawn = true;
    assert(act(g, { type: 'end' }));
  }
  assert.equal(g.bankNo, 2);
  assert.deepEqual(
    g.players.map((q) => q.score),
    [8.5, 10.5, 5, 0]
  );
  assert(!g.players.some((q) => q.dream));
  assert(!wager(0, 1));
  assert(sideAction(g, bet(g, 0, 1), 0));
});
test('fishing needs a pass, a real bite and a single valid hook. No farming. Catch paid independently', () => {
  for (const burn of [true, false]) {
    const g = turn([burn ? 113 : 111], 4);
    Object.assign(g, { bank: 10, owner: 0, passed: [1, 2] });
    const cast = (i, now) => sideAction(g, { type: 'cast', bankNo: 1 }, i, now);
    const hook = (i, bite, delta) => sideAction(g, { type: 'hook', bankNo: 1, bite }, i, bite + delta);
    assert(!cast(0, 1000));
    assert(!cast(3, 1000));
    const ticket = bet(g, 1, 0);
    const rewards = [0];
    for (const i of g.passed) {
      if (i === 1) {
        g.players[i].score = 2;
        assert(sideAction(g, bet(g, i, 0), i));
      }
      const q = g.players[i];
      for (const [idx, dt] of [-1, BITE_MS + 1, 400, 900].entries()) {
        const now = 1000 + idx * 9000;
        assert(cast(i, now));
        const at = q.dream.bite;
        assert(!cast(i, now + 100));
        assert(!hook(i, at + 1, dt));
        assert(hook(i, at, dt));
        assert(!hook(i, at, dt));
        assert.equal(q.dream.fish >= 0, idx >= 2);
      }
      assert.equal(q.dream.count, 2);
      rewards[i] = fishingReward(g, q).fish;
      assert.equal(q.score, 0);
    }
    assert(act(g, { type: 'use', id: burn ? 113 : 111 }));
    assert.deepEqual(
      g.players.map((q) => q.score),
      [burn ? 0 : 10, rewards[1] + (burn ? 2 : 2 * ticket.odds), rewards[2], 0]
    );
    assert.equal(g.bank, 0);
    assert.equal(g.bankNo, 2);
    assert(!cast(1, 100000));
  }
});
test('the bank payout is credited before side rewards at the finish line', () => {
  const g = turn([111], 3);
  Object.assign(g, { owner: 0, bank: 4, passed: [1] });
  g.players[0].score = 96;
  g.players[1].score = 99;
  assert(sideAction(g, bet(g, 1, 0), 1));
  assert(act(g, { type: 'use', id: 111 }));
  assert.equal(g.winner, 0);
  assert.equal(g.players[1].score, 104);
  assert(!sideAction(g, bet(g, 0, 1), 0));
});

test('fixed ticket debits immediately, rejects stale prices, invalid stakes, duplicates and overspending', () => {
  const g = create(4, 4, [6, 3, 2, 1]);
  const p = g.players[1];
  const offer = bet(g, 1, 0);
  for (const stake of [null, undefined, -1, 0, 0.25, '1', NaN, Infinity, 2, 20]) {
    assert(!sideAction(g, { ...offer, stake }, 1));
    assert.equal(p.score, 2);
    assert(!p.dream);
  }
  Object.assign(g, { owner: 0, bank: 3 });
  assert(!sideAction(g, offer, 1));
  p.score = 6;
  assert(!sideAction(g, bet(g, 1, 1, 5), 1));
  assert(sideAction(g, bet(g, 1, 0, 3), 1));
  assert.equal(p.score, 0);
  assert(!sideAction(g, bet(g, 1, 0), 1));
  assert.equal(g.bank, 3);
  g.passed = [1, 2];
  assert.equal(quote(g, 1, 0).odds, 1.25);
  assert.equal(p.dream.odds, 2);
  g.players[0].hand.push(111);
  assert(act(g, { type: 'use', id: 111 }));
  assert.equal(p.score, 12);
  assert.equal(p.reward.net, 6);
});
test('every quote fits quarter coins, with bounded profit and no hidden-hand inputs', () => {
  for (let n = 2; n <= 6; n++) {
    const g = create(n, n, [6, ...Array(n - 1).fill(1)]);
    for (const owner of [-1, 0]) {
      g.owner = owner;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          const { odds, limit } = quote(g, i, j);
          assert(odds > 1 && Number.isInteger(odds * 4));
          assert(limit >= 1 && limit <= 10 && limit * (odds - 1) <= (n >= 5 ? 5 : 8));
          if (i === j) assert(limit <= 4 && odds <= 2.25);
        }
    }
  }
});
test('a player can win from the ticket. Unresolved stakes are refunded on instant victory', () => {
  const g = turn([111], 3);
  Object.assign(g, { owner: 0, bank: 6 });
  g.players[1].score = 99;
  assert(sideAction(g, bet(g, 1, 0), 1));
  assert(act(g, { type: 'use', id: 111 }));
  assert.equal(g.winner, 1);
  const h = turn([0, 1]);
  h.players[0].score = 98;
  h.players[1].score = 6;
  assert(sideAction(h, bet(h, 1, 0, 3), 1));
  assert(act(h, { type: 'set', ids: [0, 1] }));
  assert.equal(h.winner, 0);
  assert.equal(h.players[1].score, 6);
  assert(h.players[1].reward.refund);
  assert(!h.players[1].dream);
});

test('v11 tickets and limits survive serialization, and pay exactly once', () => {
  const g = create(4, 4, [6, 3, 2, 1]);
  Object.assign(g, { owner: 0, bank: 5 });
  delete g.arcade;
  const p = g.players[1];
  p.score = 26;
  assert.equal(quote(g, 1, 0).limit, 10);
  assert.equal(quote(g, 1, 2).limit, 4);
  assert(!sideAction(g, bet(g, 1, 0, 11), 1));
  assert(sideAction(g, bet(g, 1, 0, 10), 1));
  assert.equal(p.score, 6);
  const h = JSON.parse(JSON.stringify(g));
  assert(valid(h));
  h.passed = [1, 2];
  assert.equal(quote(h, 3, 0).limit, 3);
  assert.equal(quote(h, 0, 0).limit, 4);
  h.players[0].hand.push(111);
  assert(act(h, { type: 'use', id: 111 }));
  assert.equal(h.players[1].score, 46);
  assert.equal(h.players[1].reward.net, 20);
  assert(!h.players[1].dream);
  delete h.highStakes;
  assert.equal(quote(h, 1, 0).limit, 1);
});

test('spins belong to each seat including sleepers and reset only at the next bank', () => {
  const g = create(4, 4, [6, 1, 2, 3]);
  g.players.forEach((p) => (p.score = 20));
  g.passed = [2];
  g.owner = 3;
  g.bank = 2;
  g.pot = g.deck.splice(-2);
  const spin = { type: 'spin', tier: 1 };
  assert(!act(g, { type: 'spin', tier: 9 }, 1));
  const hand = g.players[0].hand.slice();
  for (const seat of [2, 1, 3, 0]) {
    assert(act(g, spin, seat));
    assert.equal(g.turn, 0);
    assert.equal(g.spin.actor, seat);
    assert.equal(g.drawn, false);
    assert.equal(g.bought, seat === 0);
    assert.deepEqual(g.passed, [2]);
    assert.equal(g.bank, 2);
    assert.equal(g.players[seat].score, g.spin.result === 0 ? 26 : 14);
    assert(!act(g, spin, seat));
    if (seat !== 0) assert.deepEqual(g.players[0].hand, hand);
  }
  assert(valid(g));
  assert(act(g, { type: 'take' }));
  assert(!act(g, spin));
  assert(act(g, { type: 'end' }));
  assert.equal(g.turn, 1);
  assert(g.bought);
  assert(!act(g, spin, 2));
  assert(!act(g, { type: 'spin', tier: 0 }));
  assert(act(g, { type: 'take' }));
  assert(act(g, { type: 'end' }));
  assert.equal(g.bankNo, 2);
  assert.deepEqual(g.spun, []);
  assert(act(g, spin, 2));
  assert(valid(g));
});
test('an off-turn jackpot ends the race for the spinner and refunds unresolved tickets', (t) => {
  const g = create(3, 3, [6, 2, 1]);
  g.players[1].score = 98;
  assert(sideAction(g, bet(g, 2, 0), 2));
  t.mock.method(Math, 'random', () => 0.52);
  assert(act(g, { type: 'spin', tier: 0 }, 1));
  assert.equal(g.spin.result, 0);
  assert.equal(g.winner, 1);
  assert.equal(g.players[2].score, 2);
  assert(!act(g, { type: 'take' }));
});

test('fishing scales beyond ninety, with quarter coins, pearls and unique cards per seat', () => {
  const g = create(4, 4, [6, 5, 4, 3]);
  Object.assign(g, { bank: 10, owner: 0, passed: [1, 2] });
  const [p, a, b] = g.players;
  p.hand.push(111);
  g.serial = 1;
  a.dream = { count: 96 };
  b.dream = { count: 20 };
  const safe = (a.safe = a.hand.pop());
  assert(act(g, { type: 'use', id: 111 }));
  assert.equal(a.score, 5);
  assert.equal(b.score, 4);
  assert.equal(a.pearls, 1);
  assert.equal(b.pearls, 1);
  assert.deepEqual(a.hand.slice(-3).map(power), [5, 7, 4]);
  assert.equal(power(b.hand.at(-1)), 5);
  assert.equal(a.safe, safe);
  assert.equal(a.reward.fish, 3);
  assert.equal(b.reward.fish, 2);
  assert(valid(g));
  assert.equal(a.landed, 96);
  assert.equal(b.landed, 20);
  assert(!a.dream);
});
test('v10 rewards stay valid in pinned rooms and during a saved bank', () => {
  const g = turn([111], 3);
  Object.assign(g, { owner: 0, bank: 4, passed: [1], tide: false, serial: 1 });
  const q = g.players[1];
  q.dream = { count: 20 };
  assert.deepEqual(fishingReward(g, q), { fish: 4.5, pearls: 2, gifts: [5] });
  assert(act(g, { type: 'use', id: 111 }));
  assert.equal(q.score, 4.5);
  assert.equal(g.tide, true);
  assert.equal(haul(0).fish, 0);
  assert.equal(haul(1).fish, 1);
  assert.equal(haul(96, false).fish, 1);
  for (let n = 1; n <= 500; n++) {
    assert(haul(n).fish >= haul(n - 1).fish);
    assert(Number.isInteger(haul(n).fish * 2));
  }
  assert.equal(haul(120).pearls, 4);
});
test('earned catch survives a bomb or the final set and can never override the original winner', () => {
  for (const burn of [true, false]) {
    const g = turn([113, 0, 1], 3);
    Object.assign(g, { owner: 0, bank: 4, passed: [1], serial: 1 });
    g.players[0].score = 98;
    g.players[1].score = 99;
    g.players[1].dream = { count: 20 };
    assert(act(g, burn ? { type: 'use', id: 113 } : { type: 'set', ids: [0, 1] }));
    assert.equal(g.players[1].score, 101);
    assert.equal(g.winner, burn ? 1 : 0);
  }
});
test('pearl takes the last market card and refills the row without spending the draw', () => {
  const g = create(2, 2, [6, 1]),
    p = g.players[0],
    id = g.market[0];
  g.discard.push(...g.market.splice(1));
  assert(!act(g, { type: 'pearl', id }));
  p.pearls = 2;
  assert(!act(g, { type: 'pearl', id: g.deck[0] }));
  assert(act(g, { type: 'pearl', id }));
  assert(p.hand.includes(id));
  assert.equal(p.pearls, 1);
  assert.equal(g.market.length, 3);
  assert(!g.drawn);
  assert(act(g, { type: 'take' }));
  assert(!act(g, { type: 'pearl', id: g.market[0] }));
  assert(act(g, { type: 'end' }));
  assert(!g.dived);
  assert(valid(g));
});
test('collection ignores bots and remote seats and survives reconnect without duplicate unlocks', () => {
  const g = create(3, 2, [6, 4, 2]),
    a = collection({ skin: 5 });
  assert.equal(a.skin, 0);
  g.players[2].reward = { count: 100 };
  assert(!progress(a, g));
  g.players[1].dream = { count: 96 };
  assert(!progress(a, g, 0));
  assert(progress(a, g, 1));
  assert(unlocked(a, 3) && unlocked(a, 5));
  assert(!unlocked(a, 4));
  assert(!progress(a, g, 1));
  assert.equal(collection({ ...a, skin: 5 }).skin, 5);
});

test('first catch always pays; quarter checkpoints and rare prizes cannot be farmed across banks', () => {
  const g = create(3, 3, [6, 3, 1]),
    p = g.players[1];
  const settle = (count) => {
    const id = 111 + 4 * g.serial++;
    g.players[0].hand.push(id);
    Object.assign(g, { used: false, bank: 2, owner: 0, passed: [1], turn: 0 });
    p.dream = { count };
    const preview = fishingReward(g, p);
    const score = p.score;
    assert(act(g, { type: 'use', id }));
    const { fish, gifts, pearls } = p.reward;
    assert.deepEqual({ fish, gifts, pearls }, preview);
    assert.equal(p.score, score + fish);
    assert(valid(g));
    return [fish / 2, pearls, gifts];
  };
  assert.deepEqual(settle(1), [0.5, 0, []]);
  assert.deepEqual(settle(1), [0.25, 0, []]);
  assert.deepEqual(settle(9), [0.5, 0, []]);
  assert.equal(fishingGoal(g, p).progress, 11);
  assert.deepEqual(settle(1), [0.5, 1, []]);
  assert.deepEqual(settle(8), [0.25, 0, [5]]);
  assert.equal(fishingGoal(g, p).progress, 0);
  assert.deepEqual(settle(44), [0.75, 0, []]);
  assert.deepEqual(settle(45), [0.25, 0, [7]]);
  assert.deepEqual(settle(90), [0.5, 0, [4]]);
  assert.deepEqual(settle(90), [0.5, 0, []]);
  assert.equal(p.landed, 289);
  assert.equal(p.biggest, 90);
  assert.equal(p.pearls, 1);
  assert.equal(fishingGoal(g, p).at, 480);
});
test('no catch pays nothing; extending a bank can never reduce an earned reward', () => {
  const g = create(4, 4, [6, 1, 2, 3]);
  for (const landed of [0, 1, 12, 20, 44, 48, 77, 125, 380]) {
    const p = { landed, biggest: Math.floor(landed / 2) };
    let last = fishingReward(g, p, 0);
    assert.deepEqual(last, { fish: 0, pearls: 0, gifts: [] });
    for (let n = 1; n <= 500; n++) {
      const r = fishingReward(g, p, n);
      assert(Number.isInteger(r.fish * 2) && r.fish >= last.fish);
      assert(r.gifts.length >= last.gifts.length && r.pearls >= last.pearls);
      last = r;
    }
    assert(last.fish <= 5);
  }
});

test('all 15 pay tables: exact intervals, prices, rarity and old rooms', () => {
  for (let n = 2; n <= 6; n++) {
    const g = create(n, n, [6, ...Array(n - 1).fill(1)]);
    for (let tier = 0; tier < 3; tier++) {
      const counts = symbols.map(() => 0);
      for (let x = 0; x < 20000; x++) counts[symbols.indexOf(prize(tier, x / 20000, g))]++;
      const { cost, weights } = wheels(g)[tier];
      assert.deepEqual(
        counts,
        weights.map((w) => w * 1000)
      );
      assert.equal(cost, [4, 6, 10][tier]);
      assert.equal(weights[0], [n >= 5 ? 7 : 6, 4, 2][tier]);
      assert.equal(weights[5], [0, 1, Math.min(n, 4)][tier]);
      assert.equal(
        weights[1],
        [
          [7, 7, 8],
          [6, 6, 7],
          [5, 5, 6],
          [4, 5, 6],
          [4, 4, 5],
        ][n - 2][tier]
      );
    }
    delete g.arcade;
    assert.deepEqual(
      wheels(g).map((r) => r.weights[0]),
      [9, 5, 2]
    );
    assert.equal(prize(2, 0.72, g), 4);
    assert.equal(quote(g, 1, 0).odds, [1.75, 2.5, 3.5, 4, 4][n - 2]);
  }
});

test('closing by lock or an immediate decisive pass cannot print coins', () => {
  for (const id of [111, 113]) {
    const g = turn([id], 3);
    Object.assign(g, { owner: 0, bank: 4, passed: [1], spun: [1, 0], bought: true });
    g.players[0].score = g.players[1].score = 10;
    const bystander = bet(g, 1, 0);
    assert(sideAction(g, bet(g, 0, 0), 0));
    assert(sideAction(g, bystander, 1));
    assert(act(g, { type: 'use', id }));
    assert.equal(g.players[0].score, id === 111 ? 14 : 10);
    assert(g.players[0].reward.refund);
    assert.equal(g.players[1].score, id === 111 ? 8 + 2 * bystander.odds : 10);
    assert.deepEqual(g.spun, []);
    assert(!g.bought);
    assert(act(g, { type: 'spin', tier: 0 }, 1));
  }
  for (const active of [true, false]) {
    const g = turn([0, 1], 3);
    Object.assign(g, { owner: 1, bank: 4, passed: active ? [2] : [] });
    g.players[0].score = 10;
    const ticket = bet(g, 0, 1);
    assert(sideAction(g, ticket, 0));
    if (!active) g.passed.push(2);
    assert(act(g, { type: 'end' }));
    assert.equal(g.players[0].reward.refund, active);
    assert.equal(g.players[0].score, active ? 10 : 8 + 2 * ticket.odds);
  }
});

test('a new combination restores risk and pays the fixed price after a counter', () => {
  const g = turn([0, 1]);
  Object.assign(g, { owner: 1, bank: 4 });
  g.players[0].score = 10;
  g.players[1].hand = [8, 9];
  const ticket = bet(g, 0, 1);
  assert(sideAction(g, ticket, 0));
  for (const ids of [
    [0, 1],
    [8, 9],
  ]) {
    g.drawn = true;
    assert(act(g, { type: 'set', ids }));
    assert(act(g, { type: 'end' }));
  }
  g.drawn = true;
  assert(act(g, { type: 'end' }));
  assert.equal(g.players[0].reward.net, 2 * (ticket.odds - 1));
  assert.equal(g.players[0].reward.refund, false);
});
