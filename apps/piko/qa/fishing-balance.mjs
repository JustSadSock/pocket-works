// Reproduce from the repository root with node apps/piko/qa/fishing-balance.mjs 100.
// Same seeds for all policies. The first seat is the test player, the starting
// turn rotates. Separate random streams keep casts from changing the deck.
import assert from 'node:assert/strict';
import { create, act, decide, valid, sets, sideAction, reason, power } from '../rules.js';

const random = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const best = (h) => sets(h)[0]?.value || 0;
function move(g, fold) {
  const p = g.players[g.turn];
  if (p.pearls && !g.dived && g.market.length) {
    const choices = g.market
      .map((id) => ({ id, gain: best([...p.hand, id]) }))
      .sort((a, b) => b.gain - a.gain);
    if (choices[0].gain > best(p.hand) || g.drawn) return { type: 'pearl', id: choices[0].id };
  }
  // Use a won lock immediately after playing a set if still available.
  const lock = p.hand.find((id) => power(id) === 4);
  if (lock != null && !reason(g, lock)) return { type: 'use', id: lock };
  if (
    fold &&
    g.turn === 0 &&
    g.drawn &&
    !g.played &&
    g.owner >= 0 &&
    g.passed.length < g.players.length - 2 &&
    g.players[g.owner].score + g.bank < 100 &&
    p.score + best(p.hand) / 2 < 100
  )
    return { type: 'end' };
  return decide(g);
}
function play(n, seed, pace, policy) {
  const deck = random(seed * 8191 + 1),
    clock = random(seed * 577 + 3);
  const anglers = Array.from({ length: n }, (_, i) => random(seed * 997 + (i + 1) * 6151));
  Math.random = deck;
  const g = create(
    n,
    n,
    Array.from({ length: n }, (_, i) => (i === seed % n ? 6 : 1))
  );
  const next = Array(n).fill(0);
  const out = {
    wins: 0,
    turns: 0,
    allCoins: 0,
    total: 0,
    catches: 0,
    banks: 0,
    coins: 0,
    pearls: 0,
    gifts: 0,
    peak: 0,
  };
  let time = 10000;
  for (let guard = 0; guard < 1200 && g.winner < 0; guard++) {
    const a = move(g, policy === 'fold');
    // Most of a turn is spent choosing the draw and what to play.
    const elapsed =
      pace * 1000 * (0.7 + clock() * 0.6) * (a.type === 'take' ? 0.47 : a.type === 'end' ? 0.35 : 0.18);
    for (const i of g.passed) {
      if (policy === 'none' || (policy === 'solo' && i !== 0)) continue;
      const p = g.players[i],
        bankNo = g.bankNo,
        rng = anglers[i];
      Math.random = rng;
      if (!next[i]) next[i] = time + 1300;
      while (next[i] <= time + elapsed) {
        const bite = p.dream?.bite;
        assert(sideAction(g, bite ? { type: 'hook', bite, bankNo } : { type: 'cast', bankNo }, i, next[i]));
        // 88% success. A miss needs a new cast. Human reaction and recast time.
        next[i] = bite
          ? next[i] + 600 + rng() * 500
          : p.dream.bite + (rng() < 0.88 ? 240 + rng() * 440 : 1620);
      }
    }
    Math.random = deck;
    time += elapsed;
    const bank = g.bankNo;
    assert(act(g, a));
    if (g.bankNo !== bank || g.winner >= 0) {
      next.fill(0);
      for (const [i, p] of g.players.entries()) {
        const r = p.reward;
        if (!r?.count) continue;
        out.allCoins += r.fish / 2;
        out.peak = Math.max(out.peak, r.count);
        if (i !== 0) continue;
        out.banks++;
        out.catches += r.count;
        out.coins += r.fish / 2;
        out.pearls += r.pearls || 0;
        out.gifts += r.gifts.length;
      }
    }
  }
  assert(g.winner >= 0 && g.players[g.winner].score >= 100 && valid(g));
  out.wins = Number(g.winner === 0);
  out.turns = g.number;
  out.total = g.players.reduce((sum, p) => sum + p.score / 2, 0);
  return out;
}
const trials = Number(process.argv[2] || 100);
const offset = Number(process.argv[6] || 0);
const orig = Math.random;
try {
  for (const n of (process.argv[3] || '2,3,4,5,6').split(',').map(Number))
    for (const pace of (process.argv[4] || '6,15,45').split(',').map(Number))
      for (const policy of (process.argv[5] || 'none,solo,all,fold').split(',')) {
        if (
          (n === 2 || policy === 'none') &&
          (pace !== Number((process.argv[4] || '6').split(',')[0]) || (n === 2 && policy !== 'none'))
        )
          continue;
        const total = {};
        let peak = 0;
        for (let k = 1; k <= trials; k++) {
          const r = play(n, k + offset, pace, policy);
          for (const key in r) total[key] = (total[key] || 0) + r[key];
          peak = Math.max(peak, r.peak);
        }
        const avg = (k) => +(total[k] / trials).toFixed(3);
        console.log(
          JSON.stringify({
            n,
            pace,
            policy,
            trials,
            offset,
            win: +((100 * total.wins) / trials).toFixed(1),
            turns: avg('turns'),
            fishShare: +((100 * total.allCoins) / total.total).toFixed(2),
            coins: avg('coins'),
            banks: avg('banks'),
            catches: avg('catches'),
            pearls: avg('pearls'),
            gifts: avg('gifts'),
            peak,
          })
        );
      }
} finally {
  Math.random = orig;
}
