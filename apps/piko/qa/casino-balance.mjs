// From the repository root: node apps/piko/qa/casino-balance.mjs 300
// Arguments: games per scenario, comma-separated seats, policies, seed offset, optional action budget for stress runs.
// First seat follows the policy; the starting player rotates. Separate streams
// keep the odds, wheels and player choices from perturbing the initial deal.
import assert from 'node:assert/strict';
import { create, act, valid, power, quote, sideAction, decide, reels } from '../rules.js';
const rng = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const policies = [
  'plain',
  'open',
  'owner',
  'rich',
  'stack',
  'sleeper',
  'late',
  'pass',
  'self',
  'favorite',
  'outside',
  'slot0',
  'slot1',
  'slot2',
  'rush0',
  'rush1',
  'rush2',
  'pot0',
  'pot1',
  'pot2',
  'table0',
  'table1',
  'table2',
  'mixed',
];
const trials = Number(process.argv[2] || 300);
const sizes = (process.argv[3] || '2,3,4,5,6').split(',').map(Number);
const budget = Number(process.argv[6] || 8000);
const offset = Number(process.argv[5] || 0);
function simulation(n, policy, seed) {
  const cards = rng(seed * 8191 + 1),
    choices = rng(seed * 1013 + 11),
    wheels = rng(seed * 257 + 229),
    bets = rng(seed * 379 + 907);
  Math.random = cards;
  const g = create(n, n, generator(n, seed));
  const p = g.players[0],
    tier = Number(policy.slice(-1));
  const out = {
    timeout: 0,
    wins: 0,
    turns: 0,
    score: 0,
    spins: 0,
    cash: 0,
    prizes: 0,
    locks: 0,
    spent: 0,
    used: 0,
    bets: 0,
    won: 0,
    refunds: 0,
    paid: 0,
    net: 0,
  };
  let last = 0;
  const played = Array(n).fill(0);
  const wheelsFor = Array.from({ length: n }, (_, i) => rng(seed * 697 + (i + 1) * 47));
  const side = Array.from({ length: n }, (_, i) => rng(seed * 2741 + (i + 1) * 9121));
  function bet(target, cap = 10) {
    if (p.dream?.bet != null || p.score < 2 || target < 0) return;
    const offer = quote(g, 0, target);
    if (!offer) return;
    const stake = Math.min(offer.limit, Math.floor(p.score / 2), cap);
    assert(sideAction(g, { type: 'bet', target, stake, odds: offer.odds, bankNo: g.bankNo }, 0));
    out.bets++;
    out.spent += stake;
  }
  function spin() {
    Math.random = wheels;
    assert(act(g, { type: 'spin', tier }, 0));
    record(tier);
  }
  function record(tier) {
    const r = g.spin.result;
    last = g.bankNo;
    out.spins++;
    out.cash += ((r === 0 ? 1 : -1) * reels[tier].cost) / 2;
    out.prizes += Number(r > 0);
    out.locks += Number(r === 4);
  }
  for (let guard = 0; guard < budget && g.winner < 0; guard++) {
    const t = g.turn,
      owner = g.owner,
      left = n - g.passed.length,
      old = g.bankNo;
    if (p.score >= 2 && p.dream?.bet == null) {
      if (policy === 'stack' && owner < 0) {
        const next = g.players
          .map((q, i) => ({ i, count: q.hand.length }))
          .slice(1)
          .sort((a, b) => b.count - a.count)[0];
        if (next.count >= 8) bet(next.i);
      }
      if (policy === 'lock' && owner === 0 && p.hand.some((id) => power(id) === 4)) bet(0);
      if (policy === 'open' && owner < 0) bet(1 + Math.floor(bets() * (n - 1)), 1);
      if (policy === 'owner' && owner > 0) bet(owner, 2);
      if (policy === 'sleeper' && g.passed.includes(0)) bet(owner, 2);
      if (policy === 'late' && left === 2 && owner > 0 && g.passed.includes(0)) bet(owner);
      if (policy === 'self' && owner === 0) bet(0);
      if ((policy === 'favorite' || policy === 'outside') && owner >= 0) {
        const offers = g.players
          .map((_, i) => ({ i, odds: quote(g, 0, i)?.odds }))
          .filter((x) => x.i !== 0 && x.odds)
          .sort((a, b) => a.odds - b.odds);
        if (policy === 'favorite' && offers[0]?.odds <= 1.5) bet(offers[0].i);
        if (policy === 'outside' && offers.at(-1)?.odds >= 4) bet(offers.at(-1).i);
      }
      if (policy === 'rich' && owner >= 0) {
        const order = g.players
          .map((q, i) => ({ i, count: q.hand.length }))
          .filter((x) => x.i !== 0 && !g.passed.includes(x.i))
          .sort((a, b) => b.count - a.count);
        if (order[0]?.count >= 8) bet(order[0].i);
      }
    }
    if (policy.startsWith('allrush')) {
      for (let j = 0; j < n && g.winner < 0; j++)
        if (g.players[j].score >= reels[tier].cost && !g.spun.includes(j)) {
          Math.random = j ? wheelsFor[j] : wheels;
          assert(act(g, { type: 'spin', tier }, j));
          if (!j) record(tier);
        }
      if (g.winner >= 0) break;
    } else if (policy.startsWith('table') || policy === 'mixed') {
      const mix = policy === 'mixed';
      const q = g.players[t];
      if (mix && g.bank && q.score >= 2 && q.dream?.bet == null && side[t]() < 0.32) {
        const offer = quote(g, t, owner);
        assert(sideAction(g, { type: 'bet', stake: 1, target: owner, bankNo: old, odds: offer.odds }, t));
        if (!t) {
          out.bets++;
          out.spent++;
        }
      }
      if (played[t] !== old && g.drawn && !g.spun.includes(t)) {
        played[t] = old;
        const type = mix ? Math.floor(side[t]() * 3) : tier;
        if (q.score >= reels[type].cost && (!mix || side[t]() < 0.42)) {
          Math.random = t ? wheelsFor[t] : wheels;
          assert(act(g, { type: 'spin', tier: type }));
          if (!t) record(type);
          if (g.winner >= 0) break;
        }
      }
    } else if (Number.isInteger(tier) && p.score >= reels[tier].cost && !g.spun.includes(0)) {
      const held = p.hand.some((id) => power(id) === 4);
      const urgent = owner === 0 && g.bank >= 12 && !g.used && !held;
      if (
        policy.startsWith('rush') ||
        (policy.startsWith('slot') && last !== old && t === 0 && g.drawn) ||
        (policy.startsWith('pot') && urgent && last !== old)
      )
        spin();
      if (g.winner >= 0) break;
    }
    Math.random = choices;
    const prior = g.bought;
    // Isolate casino decisions, keeping the regular draw, set and power AI.
    if (policy !== 'bots' && policy !== 'lock') g.bought = true;
    const a = decide(g);
    g.bought = prior;
    if (t === 0 && policy === 'pass' && a.type === 'end' && left === 2 && owner > 0) bet(owner);

    if (t === 0 && a.type === 'use' && power(a.id) >= 4 && power(a.id) <= 7) out.used++;
    Math.random = cards;
    assert(act(g, a));
    if ((g.bankNo !== old || g.winner >= 0) && p.reward?.bet != null) {
      if (p.reward.refund) out.refunds++;
      else {
        out.paid++;
        out.won += Number(p.reward.net > 0);
        out.net += p.reward.net / 2;
      }
    }
  }
  if (g.winner < 0 && process.argv[6]) out.timeout = 1;
  else assert(g.winner >= 0 && g.players[g.winner].score >= 100);
  assert(valid(g));
  out.turns = g.number;
  out.wins = Number(!g.winner);
  out.score = p.score / 2;
  return out;
}
function generator(n, seed) {
  return Array.from({ length: n }, (_, i) => (i === seed % n ? 6 : 1));
}
const selected = process.argv[4] && process.argv[4] !== 'all' ? process.argv[4].split(',') : policies;
assert(
  Number.isInteger(trials) &&
    trials > 0 &&
    Number.isInteger(offset) &&
    offset >= 0 &&
    Number.isInteger(budget) &&
    budget > 0
);
assert(sizes.every((n) => Number.isInteger(n) && n >= 2 && n <= 6));
assert(
  selected.every(
    (p) => policies.includes(p) || ['bots', 'lock', 'allrush0', 'allrush1', 'allrush2'].includes(p)
  )
);
const original = Math.random;
try {
  for (const n of sizes)
    for (const policy of selected) {
      if (n === 2 && ['sleeper', 'late'].includes(policy)) continue;
      const sums = {};
      let low = 0,
        high = 0;
      for (let i = 1; i <= trials; i++) {
        const r = simulation(n, policy, i + offset);
        for (const key in r) sums[key] = (sums[key] || 0) + r[key];
        low = Math.min(low, r.net);
        high = Math.max(high, r.net);
      }
      const stats = {};
      for (const k in sums) stats[k] = +(sums[k] / trials).toFixed(3);
      console.log(
        JSON.stringify({
          n,
          policy,
          trials,
          offset,
          ...stats,
          win: +((100 * sums.wins) / trials).toFixed(1),
          low,
          high,
        })
      );
    }
} finally {
  Math.random = original;
}
