import { dial, displayStones, spacing } from './ruling.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { restore, step, stone, limit, inset, r, height } from './pile.js';
import { tally } from './match.js';
import { waxSurface } from './candles.js';
import * as G from './go-engine.js';
import { replyScore } from './bot.js';
const source = await readFile(new URL('./server/module.ts', import.meta.url), 'utf8');
const { default: server } = await import(
  'data:text/javascript;base64,' + Buffer.from(source).toString('base64')
);
test('Corner capture, suicide, ko and exact undo', () => {
  const g = G.createGame();
  for (const m of [
    [1, 0],
    [0, 0],
    [1, 1],
    [0, 2],
  ])
    G.playMove(g, ...m);
  const before = G.serializeGame(g);
  assert.equal(G.playMove(g, 0, 1).captured.length, 1);
  assert.equal(G.inspectMove(g, 0, 0).legal, false);
  G.undo(g);
  assert.deepEqual(G.serializeGame(g), before);
  const ko = G.createGame();
  for (const m of [
    [1, 0],
    [0, 0],
    [1, 2],
    [1, 1],
    [8, 8],
    [0, 2],
  ])
    G.playMove(ko, ...m);
  assert.ok(G.playMove(ko, 0, 1).legal);
  assert.match(G.inspectMove(ko, 0, 0).reason, /Ко/);
});
test('Master ranks saving an atari above ignoring it and losing a stone', () => {
  const g = G.createGame();
  for (const m of [[4, 4], [3, 4], null, [4, 3], null, [5, 4]]) m ? G.playMove(g, ...m) : G.passTurn(g);
  assert.ok(replyScore(g, { x: 4, y: 5 }, { x: 2, y: 2 }) > replyScore(g, { x: 2, y: 2 }, { x: 4, y: 5 }));
});
test('Room enforces turn, revision, mutual consent and changed dead groups', () => {
  const a = { id: 'a' },
    b = { id: 'b' };
  const { state } = server.createRoom({ player: a, payload: { size: 13 } });
  server.onJoin({ state, player: b });
  const send = (player, type, x, y, rev = state.rev) =>
    server.onMessage({ state, player, payload: { rev, type, x, y } });
  send(b, 'place', 1, 1);
  send(a, 'place', 0, 0, 0);
  assert.equal(state.game.moves.length, 0);
  send(a, 'place', 3, 3);
  send(b, 'place', 4, 4);
  send(a, 'pass');
  send(b, 'pass');
  assert.equal(state.phase, 'scoring');
  send(a, 'accept');
  send(b, 'mark', 3, 3);
  send(b, 'accept');
  send(b, 'accept');
  assert.equal(state.phase, 'scoring');
  send(a, 'accept');
  assert.equal(state.game.result.white, 175.5);
  assert.equal(state.phase, 'finished');
});
test('Resume, undo and SGF after consecutive passes', () => {
  const g = G.createGame({ size: 19 });
  G.passTurn(g);
  G.passTurn(g);
  G.resumeFromScoring(g);
  G.playMove(g, 1, 1);
  G.playMove(g, 2, 2);
  G.undo(g);
  assert.equal(g.board[20], 1);
  assert.match(G.toSgf(g), /AP\[Go:/);
  assert.match(G.toSgf(g), /;B\[\];W\[\];B\[bb\]/);
});
test('Opt-in reserve captures the threatened stone, leaving the source unchanged', async () => {
  const { reserveMove } = await import('./bot.js');
  const g = G.createGame();
  for (const m of [[3, 4], [4, 4], [4, 3], null, [5, 4], null]) m ? G.playMove(g, ...m) : G.passTurn(g);
  assert.deepEqual(reserveMove(g), { x: 4, y: 5 });
  assert.equal(g.moves.length, 6);
});

import { createNetwork, search } from './katago.js';
import { best, stop, reserveMove } from './bot.js';

const load = async (file) => readFile(new URL('./assets/kata/' + file, import.meta.url));
test('g170 scalar and SIMD kernels reproduce independent FP64 opening logits', async () => {
  const weights = await load('g170.bin');
  for (const file of ['eval.wasm', 'scalar.wasm']) {
    const evaluate = await createNetwork(await load(file), weights);
    for (const [size, peak, pass, value] of [
      [9, 40, -4.31388283, 0.07266],
      [13, 126, -3.06577264, -0.019],
      [19, 319, -3.61682125, -0.029],
    ]) {
      const output = evaluate(G.createGame({ size }));
      assert.equal(output.policy.indexOf(Math.max(...output.policy)), peak);
      assert.ok(Math.abs(output.policy.at(-1) - pass) < 0.0001);
      assert.ok(Math.abs(output.value - value) < 0.001);
    }
  }
  await assert.rejects(createNetwork(await load('eval.wasm'), weights.subarray(4)), /binary/);
});
test('KataGo resumes at E5, plays F3 and leaves the five-move save intact', async () => {
  const net = await createNetwork(await load('eval.wasm'), await load('g170.bin'));
  const g = G.createGame({ size: 9 });
  for (const p of [
    [2, 6],
    [6, 5],
    [6, 6],
    [5, 5],
    [4, 4],
  ])
    G.playMove(g, ...p);
  const before = G.serializeGame(g);
  const { move, visits } = search(g, 'steady', net);
  assert.deepEqual(move, { x: 5, y: 6 });
  assert.ok(visits >= 1 && visits <= 12);
  assert.deepEqual(G.serializeGame(g), before);
});
test('A broken model retries, reports local play and respects abort', async (t) => {
  const original = globalThis.Worker;
  t.after(() => {
    stop();
    if (original) globalThis.Worker = original;
    else delete globalThis.Worker;
  });
  const urls = [];
  globalThis.Worker = class {
    constructor(url) {
      urls.push(url);
    }
    terminate() {}
    postMessage({ id }) {
      queueMicrotask(() => this.onmessage({ data: { id, ok: false, error: { stage: 'binary' } } }));
    }
  };
  const g = G.createGame();
  assert.deepEqual(await best(g, 'sharp'), { ...reserveMove(g), tactical: true });
  assert.equal(urls.length, 2);
  assert.match(urls[1], /repair=1/);
  const controller = new AbortController();
  const pending = best(g, 'sharp', controller.signal);
  controller.abort();
  await assert.rejects(pending, /cancel/);
  assert.equal(urls.length, 3);
  assert.equal(g.moves.length, 0);
});

test('Compact roundtrip restores captures, history, ko hashes and undo on 19x19', () => {
  const game = G.createGame({ size: 19 });
  for (const [x, y] of [
    [1, 0],
    [0, 0],
    [0, 1],
    [18, 18],
    [9, 9],
  ])
    assert.equal(G.playMove(game, x, y).legal, true);
  G.passTurn(game);
  const record = G.serializeGame(game, false);
  assert.equal('history' in record, false);
  const restored = G.hydrateGame(JSON.parse(JSON.stringify(record)));
  assert.deepEqual(restored.history, game.history);
  assert.deepEqual(restored.hashes, game.hashes);
  assert.deepEqual(restored.captures, game.captures);
  G.undo(restored, 4);
  G.undo(game, 4);
  assert.deepEqual(restored, game);
});
test('Study compares a played move outside the shortlist and takes the opponent perspective', async () => {
  const { evaluateMove } = await import('./katago.js');
  const game = G.createGame();
  const net = (g) => {
    const policy = new Float32Array(82);
    policy[0] = 3;
    policy[1] = 2;
    policy[2] = 1;
    return {
      policy,
      value: g.moves.length === 0 ? 0.2 : (g.moves[0].x === 0 ? 0.6 : -0.4) * (g.turn === 1 ? 1 : -1),
    };
  };
  const result = evaluateMove(game, { x: 5, y: 5 }, net);
  assert.deepEqual(result.best, { x: 0, y: 0 });
  assert.equal(result.loss, 50);
  for (const [first, line] of [
    [result.best, result.bestLine],
    [result.actual, result.playedLine],
  ]) {
    assert.deepEqual(line[0], first);
    assert.equal(line.length, 3);
    const branch = G.cloneGame(game);
    for (const move of line)
      assert.ok((move.pass ? G.passTurn(branch) : G.playMove(branch, move.x, move.y)).legal);
  }
  assert.equal(result.bestForecast - result.playedForecast, result.loss);
  assert.equal(result.before, 60);
  assert.equal(result.after, 30);
  assert.equal(game.moves.length, 0);
});

test('Review chooses the strongest reply and stops the line at two passes', async () => {
  const { evaluateMove } = await import('./katago.js');
  const g = G.createGame();
  const result = evaluateMove(g, { x: 4, y: 4 }, (game) => {
    const policy = new Float32Array(82);
    policy[0] = 4;
    policy[1] = 3;
    return { policy, value: game.lastMove?.x === 1 ? -0.6 : 0.2 };
  });
  assert.deepEqual(result.playedLine[1], { x: 1, y: 0 });
  assert.equal(result.playedForecast, 20);
  G.passTurn(g);
  const end = evaluateMove(g, { pass: true }, () => ({ policy: new Float32Array(82), value: 0 }));
  assert.deepEqual(end.playedLine, [{ pass: true }]);
  assert.equal(g.moves.length, 1);
});

import { createClock, charge, nextTurn, clockText, variation, waxFraction } from './match.js';
import { beginner } from './bot.js';

test('Handicap is setup, not moves, survives compact storage, SGF, undo and analysis', () => {
  for (const size of [9, 13, 19])
    for (let handicap = 2; handicap <= 9; handicap++) {
      const g = G.createGame({ size, handicap });
      assert.equal(g.board.filter(Boolean).length, handicap);
      assert.equal(g.turn, 2);
      assert.equal(g.moves.length, 0);
      assert.equal(g.komi, 0.5);
      const m = G.playMove(g, 0, 0);
      assert.equal(m.legal, true);
      const saved = G.hydrateGame(G.serializeGame(g, false));
      assert.deepEqual(saved.history, g.history);
      assert.ok(G.toSgf(saved).includes('HA[' + handicap + ']AB'));
      assert.ok(G.toSgf(saved).includes('PL[W];W[aa]'));
      G.undo(saved);
      assert.deepEqual(saved, G.createGame({ size, handicap }));
    }
  const g = G.createGame({ size: 13, handicap: 3, komi: 7.5 });
  assert.equal(G.scoreGame(g).white, 7.5);
  assert.equal(G.hydrateGame(G.serializeGame(g, false)).komi, 7.5);
});
test('Byo-yomi consumes expired periods only, resets the current period, and times out at the deadline', () => {
  assert.equal(createClock(0, 0, 30), null);
  const c = createClock(1, 3, 10);
  assert.equal(charge(c, 1, 60000), true);
  assert.equal(clockText(c[1]), '3 × 10 с');
  assert.equal(charge(c, 1, 11250), true);
  assert.equal(c[1].left, 8750);
  assert.equal(c[1].periods, 2);
  nextTurn(c, 1);
  assert.equal(c[1].left, 10000);
  assert.equal(charge(c, 1, 19999), true);
  assert.equal(charge(c, 1, 1), false);
  assert.equal(clockText(c[2]), '1:00');
  assert.equal(charge(createClock(1, 0, 30), 1, 60000), false);
  assert.equal(charge(createClock(0, 3, 30), 1, 90001), false);
});
test('Separate numbered sequences handle captures, duplicates and passes', () => {
  const base = G.createGame();
  const a = variation(base, [1, 0, 9]),
    b = variation(base, [1, 0, -1, 8]);
  assert.equal(a.captures[1], 1);
  assert.equal(b.captures[1], 0);
  assert.equal(base.moves.length, 0);
  assert.throws(() => variation(base, [1, 1]));
  assert.equal(variation(base, [-1, -1]).phase, 'scoring');
});
test('Beginner makes legal local choices without loading a worker, hints or search', async () => {
  const g = G.createGame({ size: 9, handicap: 3 });
  for (let i = 0; i < 90 && g.phase === 'playing'; i++) {
    const m = i % 2 ? beginner(g, () => 0.51) : await best(g, 'beginner');
    assert.ok((m.pass ? G.passTurn(g) : G.playMove(g, m.x, m.y)).legal);
  }
});

test('Wax follows fractional seconds without mutating clocks or jumping at period boundaries', () => {
  const c = createClock(1, 2, 10);
  const snapshot = JSON.stringify(c);
  for (let i = 0; i <= 80000; i += 40) assert.equal(waxFraction(c, 1, i), (80000 - i) / 80000);
  assert.equal(JSON.stringify(c), snapshot);
  for (const ms of [59999, 1, 9999, 1, 500]) {
    const before = waxFraction(c, 1, ms);
    charge(c, 1, ms);
    assert.equal(waxFraction(c, 1), before);
    assert.equal(waxFraction(c, 2), 1);
  }
  nextTurn(c, 1);
  assert.equal(waxFraction(c, 1), 0.125);
  assert.equal(waxFraction(createClock(0, 1, 10), 1, 1250), 0.875);
  assert.equal(waxFraction(createClock(1, 0, 30), 2, 90000), 0);
});

test('Wax has a changing rim and restores exactly at a given burn depth', () => {
  const { sculpt, geometry } = waxSurface(1);
  const { position, normal } = geometry.attributes;
  const rows = geometry.parameters.points.length,
    segments = geometry.parameters.segments;
  function sample(level) {
    const radius = sculpt(level);
    assert.ok(radius > 0 && radius < 0.2);
    assert.ok(position.array.every(Number.isFinite) && normal.array.every(Number.isFinite));
    for (let i = 0; i < rows; i++) {
      const k = segments * rows + i;
      assert.equal(position.getY(i), position.getY(k));
      assert.equal(normal.getX(i), normal.getX(k));
    }
    // Subtract the mean to distinguish changing shape from simple translation.
    const peaks = Array.from({ length: segments }, (_, j) => {
      let top = -Infinity;
      for (let i = 0; i < rows; i++) top = Math.max(top, position.getY(j * rows + i));
      return top;
    });
    const avg = peaks.reduce((sum, y) => sum + y, 0) / segments;
    return peaks.map((y) => y - avg);
  }
  let previous = sample(1);
  for (const level of [0.88, 0.76, 0.62, 0.5, 0.38, 0.27]) {
    const curve = sample(level);
    assert.ok(curve.some((y, j) => Math.abs(y - previous[j]) > 0.01));
    previous = curve;
  }
  const stump = position.array.slice();
  sample(0.94);
  sample(0.27);
  assert.deepEqual(position.array, stump);
  geometry.dispose();
});

test('Area sweep counts real ownership, excludes dead stones and adds komi once', () => {
  for (const size of [9, 13, 19]) {
    const game = G.createGame({ size, komi: 3.5 });
    for (let x = 0; x < size; x++) {
      assert.ok(G.playMove(game, x, 4).legal);
      assert.ok(G.playMove(game, x, 3).legal);
    }
    G.passTurn(game);
    G.passTurn(game);
    for (const dead of [[], [4 * size + 2]]) {
      game.dead = dead;
      const result = G.scoreGame(game);
      let previous = tally(result, 0);
      for (let i = 1; i <= 100; i++) {
        const next = tally(result, i / 100);
        assert.ok(next.white >= previous.white && next.black >= previous.black);
        if (i < 90) assert.ok(Number.isInteger(next.white));
        previous = next;
      }
      assert.equal(previous.black, result.black);
      assert.equal(previous.white, result.white);
      assert.equal(tally(result, 0.895).white, result.white - game.komi);
    }
  }
});
test('Vessel resolves rim, floor and paired impacts and settles a cascade', () => {
  const pile = [],
    contact = {};
  let roll = 0,
    floor = false,
    pair = false;
  for (let frame = 0; frame < 270; frame++) {
    if (frame % 18 === 0 && pile.length < 6) pile.push(stone(pile.length));
    const impulse = step(pile, contact);
    if (impulse > 1.15) {
      if (contact.paired) pair = true;
      else floor = true;
    }
    for (const p of pile) {
      roll = Math.max(roll, Math.abs(p.tiltX), Math.abs(p.tiltZ));
      assert.ok(Math.hypot(p.x, p.y) <= inset - r + 1e-6);
      assert.ok(Number.isFinite(p.angle) && p.z >= height);
    }
  }
  assert.ok(floor && pair && roll > 0.075);
  for (const p of pile) assert.ok(Math.abs(p.vz) < 0.25);
  assert.equal(restore(99).length, limit);
  assert.deepEqual(restore(5), restore(5));
});

test('KataGo projects ownership in black coordinates in both kernels', async () => {
  const { evaluateMove } = await import('./katago.js');
  const { difference } = await import('./moments.js');
  const g = G.createGame({ size: 9 });
  for (const p of [
    [1, 1],
    [7, 7],
    [2, 1],
    [7, 6],
    [1, 2],
    [6, 7],
    [2, 2],
  ])
    G.playMove(g, ...p);
  let reference;
  for (const file of ['eval.wasm', 'scalar.wasm']) {
    const net = await createNetwork(await load(file), await load('g170.bin'));
    const before = net(g, true).ownership;
    if (reference) assert.deepEqual(before, reference);
    reference = before;
    assert.ok(before[10] > 80 && before[70] < -80);
    const result = evaluateMove(g, { x: 6, y: 6 }, net);
    assert.deepEqual(before, result.beforeMap);
    assert.equal(result.playedMap.length, 81);
    assert.equal(result.bestMap.length, 81);
    assert.ok(difference(before, result.playedMap).some((v) => v < -0.01));
    assert.equal(g.moves.length, 7);
  }
});
test('Turning points separate large swings and lead changes', async () => {
  const { swings, difference } = await import('./moments.js');
  assert.deepEqual([...difference([-100, 0, 100], [100, 0, 0])], [1, 0, -0.5]);
  assert.equal(difference([10], undefined), null);
  assert.deepEqual(
    swings([
      { before: 83, after: 70 },
      { before: 70, after: 40 },
      null,
      null,
      { before: 52, after: 46 },
      { before: 46, after: 97 },
    ]).map((m) => m.i),
    [1, 4],
  );
});

test('The cached inference fallback and SGF use the installed release', async () => {
  const config = JSON.parse(await readFile(new URL('./app.config.json', import.meta.url), 'utf8'));
  const sw = await readFile(new URL('./sw.js', import.meta.url), 'utf8');
  assert.equal(G.BUILD, config.version);
  assert.equal(config.cacheName, 'shio-go-v' + G.BUILD);
  assert.ok(sw.includes("const CACHE_NAME = '" + config.cacheName + "'"));
  assert.ok(G.toSgf(G.createGame()).includes('AP[Go:' + config.version + ']'));
});

test('Table sizes share a centre, reverse without a jump and finish on intersections', () => {
  const sample = dial(9);
  assert.equal(sample(19, true, 0).half, 4);
  const middle = sample(19, true, 333);
  assert.ok(middle.half > 4 && middle.half < 9);
  assert.deepEqual(displayStones(sample(13, true, 334)), displayStones(middle));
  for (const size of [13, 9, 19, 13, 19, 9]) {
    sample(size, true, 0);
    const state = sample(size, true, 900);
    assert.equal(state.half, (size - 1) / 2);
    assert.equal(state.active, false);
    assert.equal(state.opacity, 1);
    assert.equal(spacing(state.half), 1 / (size - 1 + (size >= 13 ? 2.14 : 2.22)));
    const points = displayStones(state);
    assert.equal(points.length, size === 9 ? 16 : 36);
    assert.equal(new Set(points.map((p) => p.x + ',' + p.y)).size, points.length);
    for (const p of points) {
      assert.ok(Number.isInteger(p.x) && Number.isInteger(p.y));
      assert.ok(Math.max(Math.abs(p.x), Math.abs(p.y)) <= state.half);
      assert.equal(p.lift, 0);
    }
  }
  assert.equal(sample(19, false, 1000).half, 9);
});
