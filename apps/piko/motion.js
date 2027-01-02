import { power } from './rules.js';

// Only the viewer has stable private IDs. Other seats expose numbered slots.
export function capture(g, me) {
  return {
    me,
    actor: g.turn,
    hand: [...g.players[me].hand],
    counts: g.players.map((q) => q.hand.length),
    market: [...g.market],
    scores: g.players.map((q) => q.score),
    bank: g.bank,
    owner: g.owner,
  };
}
export function movement(before, g, a, fast) {
  const { me, counts, hand, market } = before;
  const actor = a.index ?? (a.type === 'use' ? g.fx.actor : before.actor);
  const now = g.players[me].hand;
  const added = now.filter((id) => !hand.includes(id));
  const lost = hand.filter((id) => !now.includes(id));
  const card = (id) => 'card' + id;
  const back = (i, n) => 'back' + i + '-' + n;
  const tail = (i) => back(i, counts[i] - 1);
  const routes = new Map();
  if (before.bank && !g.bank) {
    const k = a.type === 'use' ? g.fx.k : null;
    if (k === 6) routes.bomb = { fast };
    else if (g.players[before.owner]?.score > before.scores[before.owner]) {
      routes.deposit = 'money' + before.owner;
      routes.collect = { previous: before.scores[before.owner], fast, locked: k === 4 };
    }
  }
  function fly(to, source, delay = 0, ms = 635, lane = 0) {
    const speed = fast ? 0.55 : 1;
    routes.set(to, { source, delay: delay * speed, ms: ms * speed, lane });
  }
  const receive = (i, n = 0) => (i === me ? card(added[n]) : back(i, g.players[i].hand.length - 1 - n));
  if (before.bank && !g.bank && g.players[me].reward?.gifts?.length)
    added.forEach((id, j) => fly(card(id), 'shell', 275 + j * 190, 675, j - 1));
  if (a.type === 'safe' && actor === me) {
    if (added.length) fly(card(added[0]), card(added[0]), 0, 490);
    if (lost.length) fly(card(lost[0]), card(lost[0]), added.length ? 110 : 0, 480);
    if (added.length && lost.length) {
      routes.get(card(added[0])).bend = -39;
      routes.get(card(lost[0])).bend = 39;
    }
  } else if (a.type === 'take' || a.type === 'pearl') {
    const picked = market.find((id) => !g.market.includes(id));
    const n = g.players[actor].hand.length - counts[actor];
    for (let j = 0; j < n; j++) fly(receive(actor, j), picked != null ? card(picked) : 'stock', j * 115);
    for (const id of g.market) if (!market.includes(id)) fly(card(id), 'stock', 145, 530);
  } else if (a.type === 'set') {
    const amount = g.players[actor].score - before.scores[actor];
    if (amount > 0) routes.split = { amount, actor, fast };
    g.pot
      .slice(-g.lastSize)
      .forEach((id, j) =>
        fly(card(id), actor === me ? card(id) : back(actor, counts[actor] - 1 - j), 55 * j, 620)
      );
  } else if (a.type === 'spin' && g.spin?.result > 0) {
    fly(receive(actor), actor === me ? 'prizeCard' : 'stallSlot', actor === me ? 0 : 1300, 690);
  } else if (a.type === 'buy') {
    fly(receive(actor), actor === me ? 'store' + power(added[0]) : 'stall', 100, 735);
  } else if (a.type === 'use') {
    const { k, target, blocked } = g.fx;
    const used = a.id ?? lost.find((id) => power(id) === k);
    routes.hero = actor === me ? card(used) : tail(actor);
    if (blocked) return routes;
    if (k === 0 || k === 2) {
      fly(receive(actor), target === me ? card(lost[0]) : tail(target), 340, 1300, 1);
      if (k === 2)
        fly(
          receive(target),
          actor === me ? card(lost.find((id) => id !== used)) : back(actor, counts[actor] - 2),
          385,
          1300,
          -1
        );
    }
    if (k === 8) {
      const n = g.players[actor].hand.length;
      for (let i = 0; i < n; i++)
        fly(receive(actor, i), 'stock', 710 + i * Math.min(38, 420 / Math.max(1, n - 1)), 705);
      routes.moltSpeed = fast ? 0.55 : 1;
      routes.molt =
        actor === me
          ? lost.filter((id) => id !== used).map(card)
          : Array.from({ length: n }, (_, j) => back(actor, j));
    }
    if (k === 3 || k === 7) fly(receive(actor), 'stock', k === 7 ? 790 : 375, 920, 1);
  }
  // Resolve physical seats while original slot numbers still exist. The only
  // card identities here are the same public and private ones the viewer
  // already sees. Each hand can carry two independent objects at a time.
  let sequence = 0;
  for (const [dest, r] of routes) {
    const source = r.source;
    const backSeat = (name) => (name?.startsWith('back') ? Number(name.split('-')[0].slice(4)) : null);
    const send = backSeat(source) ?? (lost.some((id) => card(id) === source) ? me : null);
    const receive = backSeat(dest) ?? (added.some((id) => card(id) === dest) ? me : null);
    if ((send == null && receive == null) || a.type === 'safe') continue;
    const side = (sequence % 2 ? -1 : 1) * (send === me && a.type === 'set' ? -1 : 1);
    const pair = a.type === 'use' && g.fx.k === 2;
    r.grip = { send, receive, side, other: pair ? side : receive === me ? -side : side, lane: r.lane };
    const speed = fast ? 0.55 : 1;
    if (a.type === 'set') r.delay = speed * ((sequence % 2) * 65 + Math.floor(sequence / 2) * 205);
    if (a.type === 'take' && receive === me) r.grip.other = sequence % 2 ? -1 : 1;
    if (a.type === 'use' && g.fx.k === 8) {
      r.bend = -62;
      if (sequence >= 2) r.grip = null;
    }
    sequence++;
  }
  return routes;
}
