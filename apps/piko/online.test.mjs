import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { decide, quote, valid } from './rules.js';
import { roomCode } from './online.js';
// Import the JS-compatible, immutable Worker source even on Node versions
// without built-in TypeScript support.
const source = await readFile(new URL('./server/module.ts', import.meta.url), 'utf8');
const { default: room } = await import(
  'data:text/javascript;base64,' + Buffer.from(source).toString('base64')
);
const people = Array.from({ length: 7 }, (_, i) => ({ id: 'id' + i, name: 'Гость · Лис', verified: false }));
function setup(n, play = true) {
  const { state: s } = room.createRoom({ player: people[0] });
  const join = (i) => room.onJoin({ state: s, player: people[i] });
  for (let i = 1; i < n; i++) join(i);
  const send = (i, a) => room.onMessage({ state: s, player: people[i], payload: { rev: s.rev, ...a } });
  const view = (i) => room.viewForPlayer({ state: structuredClone(s), player: people[i] });
  const leave = (i) => room.onLeave({ state: s, player: people[i] });
  if (play) send(0, { type: 'start' });
  return { s, join, leave, send, view };
}
test('local engine is identical, invitations accept only valid rooms', async () => {
  assert.equal(
    source.split('// BEGIN SHARED RULES\n')[1],
    await readFile(new URL('./rules.js', import.meta.url), 'utf8')
  );
  assert.equal(
    roomCode('https://example.org/apps/piko/?room=dEFabC00-1234-1234-1234-abcdef123456'),
    'DEFABC00'
  );
  assert.equal(roomCode(' 42ff00da '), '42FF00DA');
  assert.equal(roomCode('890ZCDEF'), '');
});
test('seats expose the verified profile reference without any artwork or guest-supplied ID', () => {
  const accountId = '11111111-1111-4111-8111-111111111111';
  const player = { ...people[0], verified: true, accountId, avatar: 'wave', artwork: 'private' };
  const { state } = room.createRoom({ player });
  room.onJoin({ state, player: { ...people[1], accountId, avatar: 'wave' } });
  const { seats } = room.viewForPlayer({ state, player });
  assert.deepEqual(seats[0].profile, { id: accountId, avatar: 'wave' });
  assert.equal(seats[1].profile, null);
});
test('only the two people exchanging cards get private receipts', () => {
  const { send, view, s } = setup(3);
  const g = s.game,
    i = g.turn,
    j = (i + 1) % 3,
    other = (i + 2) % 3;
  g.players[i].hand = [98, 1];
  g.players[j].hand = [30];
  g.drawn = true;
  send(i, { type: 'use', id: 98, target: j, give: 1 });
  assert.deepEqual(view(other).game.fx, { seq: 1, actor: i, k: 2, target: j, blocked: false });
  assert.equal(view(other).game.players[i].receipts, undefined);
  assert.equal(view(other).game.players[j].receipts, undefined);
  assert.equal(view(j).game.players[j].receipts.length, 2);
  assert.equal(view(i).game.players[i].receipts.length, 1);
});
test('bell reaches the whole table outside the turn, with no replay, spam or stale moves', () => {
  const { send, view, s } = setup(3);
  const i = s.game.turn,
    j = (i + 1) % 3,
    rev = s.rev;
  const before = structuredClone(s.game);
  assert(view(i).game.casino);
  assert.deepEqual(send(j, { type: 'ring', seat: i }).events, [{ type: 'state' }]);
  for (let n = 0; n < 3; n++) assert.deepEqual(view(n).bell, { n: 1, seat: j });
  send(i, { type: 'ring' });
  assert.equal(s.bell.n, 1);
  s.bell.time -= 4000;
  send(j, { type: 'ring' });
  assert.equal(s.bell.n, 1);
  send(i, { type: 'ring' });
  assert.equal(s.bell.n, 2);
  assert.deepEqual(s.game, before);
  assert.equal(s.rev, rev);
  send(i, { type: 'take', rev });
  assert(s.game.drawn);
});
test('capacity, host transfer and closed table', () => {
  const { s, join, leave, send, view } = setup(6, false);
  assert.throws(() => join(6), /room_full/);
  assert.throws(() => send(2, { type: 'start' }), /host_only/);
  assert.equal(new Set(view(1).seats.map((q) => q.name)).size, 6);
  leave(0);
  assert(view(1).host);
  send(1, { type: 'start' });
  assert.equal(s.game.players.length, 5);
  assert.throws(() => join(6), /room_in_progress/);
});
test('no hidden cards, draw order, forgeable targets, duplicate or out of turn actions', () => {
  const { s, send, view } = setup(2);
  const i = s.game.turn,
    j = 1 - i;
  assert.throws(() => send(j, { type: 'take' }), /illegal_move/);
  const rev = s.rev;
  assert.deepEqual(send(i, { type: 'take' }).events, [{ type: 'state' }]);
  assert.throws(() => send(i, { type: 'take' }), /illegal_move/);
  assert.throws(() => send(i, { type: 'end', rev }), /stale_move/);
  for (const bad of [
    { type: 'set', ids: '22' },
    { type: 'set', ids: [-1, 1] },
    { type: 'use', id: 96, target: 'constructor' },
    { type: 'buy', k: 4 },
  ])
    assert.throws(() => send(i, bad), /illegal_move/);
  assert.equal(view(j).game.players[i].count, 8);
  assert.equal(view(j).game.players[i].hand, undefined);
  assert.equal(view(i).game.players[j].hand, undefined);
  assert.equal(view(j).game.deck, undefined);
  assert.deepEqual(view(j).game.choices, []);
  assert.deepEqual(send(j, { type: 'sync' }).events, [{ type: 'state', to: people[j].id }]);
  assert.equal(s.rev, rev + 1);
  s.game.players[i].score = 10;
  s.game.players[i].hand.push(114);
  s.game.serial = 1;
  const sorted = s.game.deck.slice().sort((a, b) => a - b);
  assert.deepEqual(view(i).game.choices, sorted);
  assert.deepEqual(view(j).game.choices, []);
  send(i, { type: 'use', id: 114, find: sorted[0] });
  assert(!('find' in view(j).effect));
  assert(view(i).game.players[i].hand.includes(sorted[0]));
  assert.deepEqual(view(i).game.choices, []);
  assert(valid(s.game));
});
test('absence lasts one turn, reconnect retains hand, explicit departure becomes a bot', () => {
  const { s, send, view, leave } = setup(3);
  const me = s.game.turn,
    other = (me + 1) % 3;
  assert.throws(() => send(other, { type: 'standIn' }), /seat_online/);
  s.seats[me].seen -= 66000;
  send(other, { type: 'standIn' });
  assert.equal(s.game.number, 2);
  send(me, { type: 'sync' });
  assert(view(other).seats[me].online);
  assert.deepEqual(view(me).game.players[me].hand, s.game.players[me].hand);
  const next = s.game.turn;
  leave(next);
  assert(s.game.players[next].bot);
  send(me, { type: 'standIn' });
  assert.equal(s.game.number, 3);
  assert.throws(() => view(next), /not_in_room/);
});
test('real server games with 2 through 6 seats reach the same winner and support replay', () => {
  for (let n = 2; n <= 6; n++) {
    const { s, send, view } = setup(n);
    for (let k = 0; k < 2000 && s.game.winner < 0; k++) {
      send(s.game.turn, decide(s.game));
      assert(valid(s.game));
    }
    assert.equal(s.phase, 'finished');
    for (let i = 0; i < n; i++) assert.equal(view(i).game.winner, s.game.winner);
    send(1, { type: 'lobby' });
    send(0, { type: 'start' });
    assert.equal(s.match, 2);
    assert.equal(s.game.number, 1);
    assert.equal(s.game.players.length, n);
  }
});

test('Room credits the public and private halves once, before a same-turn spin', () => {
  const { s, send, view } = setup(3),
    g = s.game,
    i = g.turn;
  g.drawn = true;
  g.players[i].score = 3.5;
  g.players[i].hand = [0, 13, 20];
  send(i, { type: 'set', ids: [0, 13, 20] });
  for (let n = 0; n < 3; n++) {
    const state = view(n);
    assert(state.split);
    assert.equal(state.game.players[i].score, 6);
    assert.equal(state.game.bank, 2.5);
  }
  send(i, { type: 'spin', tier: 0, result: 4 });
  assert.equal(g.players[i].score, g.spin.result === 0 ? 10 : 2);
  assert.equal(g.bank, 2.5);
});

test('Casino is server-authoritative and a spin cannot be replayed', () => {
  const { s, send, view } = setup(2);
  const g = s.game,
    i = g.turn;
  g.drawn = true;
  g.players[i].score = 30;
  for (const a of [
    { type: 'buy', k: 4 },
    { type: 'spin', tier: 3 },
    { type: 'spin', tier: -1 },
  ])
    assert.throws(() => send(i, a), /illegal_move/);
  send(i, { type: 'spin', tier: 0, result: 4 });
  assert.notEqual(g.spin.result, 4);
  assert.deepEqual(view(1 - i).game.spin, g.spin);
  assert.throws(() => send(i, { type: 'spin', tier: 0 }), /illegal_move/);
  assert(valid(g));
});

test('Reactive powers belong to the authenticated seat and do not consume the current draw', () => {
  const { s, send, view } = setup(3),
    g = s.game,
    i = g.turn,
    j = (i + 1) % 3,
    l = (j + 1) % 3;
  g.players[j].hand = [97, 114];
  g.players[i].hand = [99];
  g.players[l].hand = [96];
  assert(view(j).game.choices.length);
  send(j, { type: 'use', id: 97, actor: i });
  assert.equal(g.fx.actor, j);
  assert.equal(g.direction, -1);
  assert(!g.drawn && !g.used);
  assert.equal(g.turn, i);
  assert(!view(j).game.choices.length);
  assert.throws(() => send(j, { type: 'use', id: 114, find: g.deck[0] }), /illegal_move/);
  send(i, { type: 'use', id: 99 });
  assert(g.used);
  assert(!g.drawn);
  send(l, { type: 'use', id: 96, target: i });
  assert.equal(g.fx.actor, l);
  send(i, { type: 'take' });
  send(i, { type: 'end' });
  assert.equal(g.turn, l);
  assert(view(j).game.choices.length);
});

test('private safe survives sync, pass and stand-in, rejects forged and stale moves', () => {
  const { s, send, view } = setup(3);
  const g = s.game,
    i = g.turn,
    j = (i + 1) % 3;
  const id = g.players[j].hand[0],
    rev = s.rev;
  send(j, { type: 'safe', id });
  assert(valid(g));
  send(j, { type: 'sync' });
  assert.equal(view(j).game.players[j].safe, id);
  assert(!('safe' in view(i).game.players[j]));
  assert.equal(view(i).game.players[j].count, 5);
  assert(!('id' in view(i).effect));
  assert.equal(g.turn, i);
  assert.throws(() => send(j, { type: 'safe', id: null, rev }), /stale_move/);
  for (const bad of [id, -1, undefined, '1', g.players[i].hand[0]])
    assert.throws(() => send(j, { type: 'safe', id: bad }), /illegal_move/);
  assert.throws(() => send(i, { type: 'safe', id: null, target: j }), /illegal_move/);
  g.turn = j;
  s.seats[j].seen = 0;
  send(i, { type: 'standIn' });
  assert.equal(g.players[j].safe, id);
  g.bank = 2;
  g.owner = i;
  g.passed = [j];
  assert.throws(() => send(j, { type: 'safe', id: null }), /illegal_move/);
  g.passed = [];
  send(j, { type: 'safe', id: null });
  assert(g.players[j].hand.includes(id));
  assert(valid(g));
});

test('bets and fishing are private, survive sync and do not invalidate simultaneous main moves', () => {
  const { s, send, view } = setup(4),
    g = s.game,
    i = g.turn,
    j = (i + 1) % 4,
    k = (i + 2) % 4;
  const rev = s.rev,
    base = { match: s.match, bankNo: g.bankNo };
  const bet = { ...base, type: 'bet', target: i, stake: 1, odds: quote(g, j, i).odds };
  assert.throws(() => send(j, { ...bet, odds: 80 }), /illegal_move/);
  assert.throws(() => send(j, { ...bet, stake: 5 }), /illegal_move/);
  assert.throws(() => send(j, { ...bet, match: 0 }), /illegal_move/);
  assert.deepEqual(send(j, bet).events, [{ type: 'state' }]);
  assert.equal(view(k).game.players[j].score, 0);
  assert.equal(view(j).game.players[j].dream.stake, 1);
  assert.equal(view(j).game.players[j].dream.odds, bet.odds);
  assert.equal(s.rev, rev);
  assert.throws(() => send(j, bet), /illegal_move/);
  send(i, { type: 'take', rev });
  assert(g.drawn);
  assert.equal(view(j).game.players[j].dream.bet, i);
  assert(!('dream' in view(k).game.players[j]));
  Object.assign(g, { owner: i, bank: 6, passed: [j] });
  assert.throws(() => send(k, { ...base, type: 'cast' }), /illegal_move/);
  const before = s.rev;
  send(j, { ...base, type: 'cast', rev });
  const bite = view(j).game.players[j].dream.bite;
  assert(bite > 0);
  assert(!('dream' in view(i).game.players[j]));
  send(j, { type: 'sync' });
  assert.equal(view(j).game.players[j].dream.bite, bite);
  assert.throws(() => send(j, { ...base, type: 'hook', bite: 0 }), /illegal_move/);
  send(j, { ...base, type: 'hook', bite, now: bite + 100 });
  assert.equal(g.players[j].dream.fish, -1);
  assert.equal(s.rev, before);
  send(i, { type: 'end', rev: before });
  assert.notEqual(g.turn, i);
});

test('large online stakes are bounded by public odds and the real wallet', () => {
  const { s, send, view } = setup(4);
  const g = s.game,
    i = g.turn,
    j = (i + 1) % 4;
  Object.assign(g, { owner: i, bank: 6 });
  g.players[j].score = 22;
  const bet = { type: 'bet', match: s.match, bankNo: g.bankNo, target: i, odds: 2, stake: 8 };
  assert.throws(() => send(j, { ...bet, stake: 9 }), /illegal_move/);
  send(j, bet);
  assert.equal(view(j).game.players[j].dream.stake, 8);
  assert.equal(view(i).game.players[j].score, 6);
  assert.throws(() => send(j, bet), /illegal_move/);
});

test('off-turn spins charge only the sender, keep the active draw and reject replay', (t) => {
  const { s, send, view } = setup(3),
    g = s.game,
    i = g.turn,
    j = (i + 1) % 3;
  const spin = { type: 'spin', tier: 2, index: i, result: 0 };
  assert.throws(() => send(j, spin), /illegal_move/);
  g.players[i].score = g.players[j].score = 20;
  const prev = s.rev;
  t.mock.method(Math, 'random', () => 0.92);
  send(j, spin);
  assert.equal(g.spin.actor, j);
  assert.equal(g.spin.result, 4);
  assert.equal(g.players[j].score, 10);
  assert.equal(g.players[i].score, 20);
  assert.equal(g.turn, i);
  assert(!g.drawn);
  assert(!g.bought);
  assert.equal(view(j).game.players[j].hand.length, 7);
  assert.equal(view(i).game.players[j].hand, undefined);
  assert.throws(() => send(j, { ...spin, rev: prev }), /stale_move/);
  assert.throws(() => send(j, spin), /illegal_move/);
  send(i, { type: 'take' });
  send(i, spin);
  assert.equal(g.spin.actor, i);
  assert.equal(g.players[i].score, 10);
  assert.equal(g.players[j].score, 10);
  assert(valid(g));
});

test('real hook count determines private rewards. Only the owner may spend a pearl once per turn', (t) => {
  const { s, send, view } = setup(3),
    g = s.game,
    i = g.turn,
    j = (i + 1) % 3,
    k = (i + 2) % 3;
  Object.assign(g, { bank: 8, owner: i, passed: [j], serial: 1 });
  const seat = g.players[j];
  seat.dream = { count: 89 };
  const cast = { type: 'cast', match: s.match, bankNo: g.bankNo };
  send(j, cast);
  const bite = seat.dream.bite;
  t.mock.method(Date, 'now', () => bite + 200);
  send(j, { ...cast, type: 'hook', bite, count: 9000 });
  assert.equal(seat.dream.count, 90);
  g.players[i].hand.push(111);
  send(i, { type: 'use', id: 111 });
  assert.equal(seat.pearls, 1);
  assert.equal(view(j).game.players[j].landed, 90);
  assert.equal(view(j).game.players[j].biggest, 90);
  assert.equal(view(j).game.players[j].reward.fish, 3);
  assert(!('landed' in view(k).game.players[j]));
  assert(!('biggest' in view(k).game.players[j]));
  assert.deepEqual(view(j).game.players[j].reward.gifts, [5, 7, 4]);
  assert.equal(view(k).game.players[j].reward, undefined);
  assert.throws(() => send(j, { type: 'pearl', id: g.market[0] }), /illegal_move/);
  send(i, { type: 'take' });
  send(i, { type: 'end' });
  const id = g.market[0];
  assert.throws(() => send(k, { type: 'pearl', id, index: j }), /illegal_move/);
  send(j, { type: 'pearl', id });
  assert.equal(seat.pearls, 0);
  assert(seat.hand.includes(id));
  assert(!g.drawn);
  assert.throws(() => send(j, { type: 'pearl', id: g.market[0] }), /illegal_move/);
  assert(valid(g));
});

test('public hands price all seats like the server. Draws invalidate stale bets without charging', () => {
  for (let n = 2; n <= 6; n++) {
    const { s, send, view } = setup(n),
      g = s.game;
    const t = g.turn,
      j = (t + 1) % n;
    const ticket = {
      type: 'bet',
      match: s.match,
      bankNo: g.bankNo,
      target: t,
      odds: quote(g, j, t).odds,
      stake: 1,
    };
    send(t, { type: 'take' });
    assert.throws(() => send(j, ticket), /illegal_move/);
    assert.equal(g.players[j].score, 2);
    for (let i = 0; i < n; i++) {
      const publicGame = view(i).game;
      for (let k = 0; k < n; k++) {
        assert.deepEqual(quote(publicGame, i, k), quote(g, i, k));
        if (i !== k) assert.equal(publicGame.players[k].hand, undefined);
      }
    }
    send(j, { ...ticket, odds: quote(view(j).game, j, t).odds });
    assert.equal(g.players[j].score, 0);
    g.players[j].score = 20;
    send(j, { type: 'spin', tier: 0 });
    send(t, { type: 'end' });
    assert.throws(() => send(j, { type: 'spin', tier: 1 }), /illegal_move/);
    assert(valid(g));
  }
});

test('only the host can fill the table, joining humans never replace or get removed as bots', () => {
  const { s, send, join, leave, view } = setup(1, false);
  assert.equal(view(0).botSeats, true);
  assert.throws(() => send(0, { type: 'removeBot' }), /illegal_move/);
  assert.throws(() => send(0, { type: 'start' }), /waiting/);
  send(0, { type: 'addBot', id: 'forged', profile: { id: 'forged' } });
  const added = view(0).seats[1];
  assert(added.bot && !added.profile && !added.online);
  join(1);
  assert.equal(view(1).me, 1);
  assert.deepEqual(view(1).seats[2], added);
  assert.throws(() => send(1, { type: 'addBot' }), /host_only/);
  assert.throws(() => send(1, { type: 'removeBot' }), /host_only/);
  const rev = s.rev;
  send(0, { type: 'removeBot', index: 1 });
  assert.equal(view(1).me, 1);
  assert.throws(() => send(0, { type: 'removeBot', rev }), /stale_move/);
  assert.throws(() => send(0, { type: 'removeBot' }), /illegal_move/);
  for (let i = 0; i < 4; i++) send(0, { type: 'addBot' });
  assert.equal(new Set(s.seats.map((q) => q.name)).size, 6);
  assert.throws(() => send(0, { type: 'addBot' }), /room_full/);
  assert.throws(() => join(2), /room_full/);
  leave(0);
  assert(view(1).host);
  send(1, { type: 'addBot' });
  send(1, { type: 'start' });
  assert.throws(() => send(1, { type: 'removeBot' }), /illegal_move/);
  assert.throws(() => send(1, { type: 'addBot' }), /illegal_move/);
  assert.equal(view(1).game.players.filter((p) => p.bot).length, 5);
  assert.throws(() => room.viewForPlayer({ state: s, player: { id: null } }), /not_in_room/);
});
test('manual expressions use a real sender, are rate limited and never take a turn', (t) => {
  let now = 100000;
  t.mock.method(Date, 'now', () => now);
  const { s, view, send } = setup(4);
  const { match, rev } = s,
    i = s.game.turn,
    j = (i + 1) % 4;
  const request = { type: 'cheer', match, seat: i, face: 0 };
  const before = structuredClone(s.game);
  for (const face of [-1, 6, 1.5, '1', null])
    assert.throws(() => send(j, { ...request, face }), /illegal_move/);
  send(j, { ...request, match: 0 });
  assert.equal(view(i).cheer, null);
  for (let face = 0; face < 6; face++) {
    const result = send(j, { ...request, face });
    assert.deepEqual(result.events, [{ type: 'state' }]);
    send(j, { ...request, face: 4 });
    assert.deepEqual(view(i).cheer, { n: face + 1, seat: j, face });
    assert.equal(s.rev, rev);
    assert.deepEqual(s.game, before);
    now += 2000;
  }
  send(i, { type: 'take', rev });
  assert(s.game.drawn);
});
test('a second client can wake a bot once per action, never force a play or advance a person', (t) => {
  let now = 100000;
  t.mock.method(Date, 'now', () => now);
  const { s, send, view } = setup(2, false);
  send(0, { type: 'addBot' });
  send(0, { type: 'start' });
  const g = s.game;
  while (g.turn !== 2) {
    send(g.turn, { type: 'take' });
    send(g.turn, { type: 'end' });
  }
  const { rev, match, botAt } = s;
  const wake = { type: 'botStep', match, rev, ids: [0, 1], index: 0 };
  assert(botAt > now);
  assert.throws(() => send(0, { type: 'standIn' }), /illegal_move/);
  send(0, wake);
  assert.equal(s.rev, rev);
  now = botAt + 10;
  send(1, { ...wake, match: 0 });
  assert.equal(s.rev, rev);
  send(1, wake);
  assert.equal(s.effect.index, 2);
  assert.equal(s.effect.type, 'take');
  assert(g.drawn);
  assert.equal(view(1).game.players[2].hand, undefined);
  assert(!('id' in view(1).effect));
  now += 5000;
  send(0, wake);
  assert.equal(s.rev, rev + 1);
  for (let k = 0; k < 8 && g.turn === 2; k++) {
    now += 5000;
    send(1, { type: 'botStep', match });
  }
  assert(!g.players[g.turn].bot);
  const current = s.rev;
  send(0, { type: 'botStep', match });
  assert.equal(s.rev, current);
  assert.equal(s.botAt, null);
});
test('all 15 mixed table compositions finish and keep their invited personalities on replay', (t) => {
  let now = 100000;
  t.mock.method(Date, 'now', () => now);
  let seed = 137;
  t.mock.method(Math, 'random', () => (seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let n = 2; n <= 6; n++)
    for (let people = 1; people < n; people++) {
      const { s, send, view } = setup(people, false);
      for (let i = people; i < n; i++) send(0, { type: 'addBot' });
      const bots = view(0).seats.filter((x) => x.bot);
      assert.equal(new Set(bots.map((b) => b.style)).size, n - people);
      send(0, { type: 'start' });
      const g = s.game;
      assert.deepEqual(
        g.players.filter((q) => q.bot).map((q) => q.style),
        bots.map((q) => q.style)
      );
      for (let k = 0; g.winner < 0 && k < 2200; k++) {
        if (g.players[g.turn].bot) {
          assert(s.botAt > 0);
          now = s.botAt + 10;
          send(0, { type: 'botStep', match: s.match });
        } else send(g.turn, decide(g));
        assert(valid(g));
      }
      assert.equal(s.phase, 'finished');
      for (let j = 0; j < people; j++) assert.equal(view(j).game.winner, g.winner);
      send(0, { type: 'lobby' });
      assert.deepEqual(
        view(0).seats.filter((x) => x.bot),
        bots
      );
      send(0, { type: 'start' });
      assert.equal(s.match, 2);
      assert.equal(view(0).cheer, null);
    }
});

test('v14: a public pivot neither reveals nor rerolls the private catch', (t) => {
  const { s, send, view } = setup(4),
    g = s.game,
    i = g.turn,
    j = (i + 1) % 4,
    k = (i + 2) % 4;
  Object.assign(g, { bank: 8, owner: i, passed: [j], serial: 1 });
  const rev = s.rev,
    base = { bankNo: g.bankNo, match: s.match };
  send(k, { ...base, type: 'shore', out: true });
  assert(!view(j).game.players[k].facing);
  send(j, { ...base, type: 'shore', out: true });
  assert(view(k).game.players[j].facing);
  send(j, { ...base, type: 'cast' });
  const bite = view(j).game.players[j].dream.bite;
  t.mock.method(Date, 'now', () => bite + 200);
  t.mock.method(Math, 'random', () => 0.01);
  const hook = { ...base, type: 'hook', bite, catch: { kind: 'card', key: 4 }, basket: { fish: 100 } };
  send(j, hook);
  assert.deepEqual(view(j).game.players[j].dream.catch, { kind: 'card', key: 5 });
  assert.throws(() => send(j, hook), /illegal_move/);
  send(j, { type: 'sync' });
  for (const key of ['dream', 'dry', 'species', 'divedUp', 'salvaged', 'reward'])
    assert(!Object.hasOwn(view(k).game.players[j], key));
  assert.equal(s.rev, rev);
  g.players[i].hand.push(111);
  send(i, { type: 'use', id: 111 });
  const result = view(j).game.players[j];
  assert.equal(result.hand.length, 7);
  assert.deepEqual(result.reward.gifts, [5]);
  assert(!result.facing);
  assert.throws(() => send(j, hook), /illegal_move/);
  assert(valid(g));
});
