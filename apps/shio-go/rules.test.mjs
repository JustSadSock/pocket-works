import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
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
  assert.match(G.toSgf(g), /;B\[\];W\[\];B\[bb\]/);
});
test('A failed first reading after ply three retries once and stop releases the warm worker', async (t) => {
  const { best, stop } = await import('./bot.js');
  const g = G.createGame();
  for (const p of [
    [2, 2],
    [6, 6],
    [2, 6],
  ])
    G.playMove(g, ...p);
  const first = globalThis.Worker;
  t.after(() => {
    if (first) globalThis.Worker = first;
    else delete globalThis.Worker;
  });
  let calls = 0,
    closed = 0;
  globalThis.Worker = class {
    terminate() {
      closed++;
    }
    postMessage({ id }) {
      calls++;
      const data =
        calls === 1
          ? { id, ok: false, error: { stage: 'play' } }
          : { id, ok: true, result: { output: '(;W[ee])' } };
      queueMicrotask(() => this.onmessage({ data }));
    }
  };
  assert.deepEqual(await best(g, 'sharp'), { x: 4, y: 4 });
  assert.equal(closed, 1);
  stop();
  assert.equal(closed, 2);
  assert.equal(calls, 2);
  assert.equal(g.moves.length, 3);
});
test('Opt-in reserve captures the threatened stone, leaving the source unchanged', async () => {
  const { reserveMove } = await import('./bot.js');
  const g = G.createGame();
  for (const m of [[3, 4], [4, 4], [4, 3], null, [5, 4], null]) m ? G.playMove(g, ...m) : G.passTurn(g);
  assert.deepEqual(reserveMove(g), { x: 4, y: 5 });
  assert.equal(g.moves.length, 6);
});

test('Real GNU Go answers through ply four on one heap when growth is unavailable', async () => {
  const { createContext, runInContext } = await import('node:vm');
  const { buildSgf, parseGeneratedMove } = await import('./gnugo-protocol.js');
  const source = async (path) => readFile(new URL(path, import.meta.url));
  const binary = await source('./assets/gnugo/gnugo.wasm');
  const loader = String(await source('./assets/gnugo/gnugo.js'));
  const messages = [];
  let fetches = 0;
  const ctx = createContext({
    URL,
    TextDecoder,
    TextEncoder,
    performance,
    location: { href: 'https://example.org/apps/shio-go/worker.js' },
    importScripts: () => runInContext(loader, ctx),
    fetch: async () => {
      fetches++;
      return new Response(binary);
    },
    postMessage: (message) => messages.push(message),
  });
  runInContext(
    `
    globalThis.self=globalThis;
    globalThis.allocations=0;
    globalThis.growths=0;
    WebAssembly.Memory=class extends WebAssembly.Memory {
      constructor(config){super(config);allocations++}
      grow(){growths++;throw new RangeError('growth unavailable')}
    };
  `,
    ctx,
  );
  runInContext(String(await source('./worker.js')), ctx);
  const g = G.createGame({ size: 9 });
  for (const [x, y] of [
    [2, 2],
    [0, 0],
  ]) {
    assert.ok(G.playMove(g, x, y).legal);
    const id = g.moves.length;
    await ctx.onmessage({ data: { id, type: 'read', payload: { seed: 421, input: buildSgf(g) } } });
    const response = messages.shift();
    assert.equal(response.ok, true, response.error?.message);
    const move = parseGeneratedMove(response.result.output, g.turn, g.size);
    assert.ok(move && !move.pass && G.playMove(g, move.x, move.y).legal);
  }
  assert.equal(g.moves.length, 4);
  assert.equal(ctx.growths, 0);
  assert.equal(ctx.allocations, 1);
  assert.equal(fetches, 1);
});

test('9x9 Master at E5 recovers two stack overflows, then returns to GNU Go', async (t) => {
  const { best, stop } = await import('./bot.js');
  const g = G.createGame({ size: 9 });
  for (const point of [
    [2, 6],
    [6, 5],
    [6, 6],
    [5, 5],
    [4, 4],
  ])
    assert.ok(G.playMove(g, ...point).legal);
  const before = G.serializeGame(g);
  const original = globalThis.Worker;
  stop();
  t.after(() => {
    stop();
    if (original) globalThis.Worker = original;
    else delete globalThis.Worker;
  });
  let calls = 0;
  globalThis.Worker = class {
    terminate() {}
    postMessage({ id }) {
      calls++;
      const data =
        calls <= 2
          ? { id, ok: false, error: { stage: 'stack' } }
          : { id, ok: true, result: { output: '(;W[])' } };
      queueMicrotask(() => this.onmessage({ data }));
    }
  };
  const reply = await best(g, 'sharp');
  assert.equal(reply.tactical, true);
  assert.equal(calls, 2);
  assert.deepEqual(G.serializeGame(g), before);
  assert.ok(G.playMove(g, reply.x, reply.y).legal);
  G.passTurn(g);
  assert.deepEqual(await best(g, 'calm'), { pass: true });
  assert.equal(calls, 3);
});
