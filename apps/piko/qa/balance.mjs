import { decide, create, act, reels } from '../rules.js';
// Offline comparison only. Even seats consider a spin, odd seats save.
// Rows: tier, cost, then [win %, spins per game, mean turns] for 2/4/6 seats.
// Same starting seeds for all cost choices. Never import this from a client.
const trials = Number(process.argv[2] || 800);
for (const cost of [1, 1.5, 2, 2.5, 3, 4, 5, 6]) {
  for (let t = 0; t < 3; t++) {
    if ((t === 0 && cost > 2) || (t === 1 && (cost < 1.5 || cost > 4)) || (t === 2 && cost < 2.5)) continue;
    reels[t].cost = cost * 2;
    const out = [];
    for (const n of [2, 4, 6]) {
      let win = 0,
        count = 0,
        spins = 0,
        rounds = 0;
      for (let j = 0; j < trials; j++) {
        let seed = 1 + j * 617 + n * 13;
        Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        const rolls = Array(n).fill(1);
        rolls[Math.floor(Math.random() * n)] = 6;
        const g = create(n, 1, rolls);
        for (let l = 0; l < 1400 && g.winner < 0; l++) {
          let a = decide(g);
          const p = g.players[g.turn];
          if (a.type === 'spin') {
            g.bought = true;
            a = decide(g);
            g.bought = false;
          }
          if (
            g.turn % 2 === 0 &&
            a.type === 'end' &&
            !g.bought &&
            !g.used &&
            p.score >= cost * 2 &&
            p.score < 88 &&
            g.bank >= Math.max(4, cost * 2) &&
            !p.shield &&
            Math.random() < 0.54
          ) {
            a = { type: 'spin', tier: t };
            spins++;
          }
          if (!act(g, a)) throw Error(JSON.stringify(a));
        }
        if (g.winner < 0) throw Error('unfinished');
        rounds += g.number;
        win += g.winner % 2 === 0;
        count++;
      }
      out.push([+((win * 100) / count).toFixed(1), +(spins / count).toFixed(1), Math.round(rounds / count)]);
    }
    console.log(t, cost, JSON.stringify(out));
  }
}
