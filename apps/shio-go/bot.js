import { getNeighbors, getGroup, legalMoves, playMove, cloneGame, inspectMove } from './go-engine.js';
import { buildSgf, chooseConsensus, gameSeed, makeReadPlan, parseGeneratedMove } from './gnugo-protocol.js';

const BUILD = '1.4.2';
const WORKER_URL = new URL(`./worker.js?v=${BUILD}`, import.meta.url).href;
let nextRequestId = 1;
const sessions = new Set();
const now = () => performance.now();
let idle, expiry;

function releaseIdle() {
  clearTimeout(expiry);
  idle?.terminate();
  idle = null;
}

// A session owns the worker exclusively. Keep one healthy worker while the
// human thinks, but never pool a failed, cancelled or timed-out instance.
function session(signal) {
  let worker = idle,
    rejectPending,
    refresh = false;
  idle = null;
  clearTimeout(expiry);
  function reset() {
    worker?.terminate();
    worker = null;
    rejectPending?.(Error('cancel'));
  }
  function close() {
    reset();
    signal?.removeEventListener?.('abort', close);
    sessions.delete(close);
  }
  function park() {
    if (!worker || signal.aborted || rejectPending) return;
    releaseIdle();
    idle = worker;
    worker = null;
    idle.onmessage = idle.onmessageerror = null;
    idle.onerror = releaseIdle;
    expiry = setTimeout(releaseIdle, 60000);
    expiry.unref?.();
  }
  sessions.add(close);
  signal?.addEventListener?.('abort', close, { once: true });
  function request(payload) {
    if (signal?.aborted) throw Error('cancel');
    try {
      worker ??= new Worker(WORKER_URL + (refresh ? '&repair=1' : ''));
    } catch {
      throw Error('worker');
    }
    const id = nextRequestId++;
    return new Promise((resolve, reject) => {
      let done = false;
      const finish = (error, result) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        rejectPending = null;
        if (error) reject(error);
        else resolve(result);
      };
      const timer = setTimeout(() => finish(Error('timeout')), 12500);
      rejectPending = finish;
      worker.onmessage = ({ data }) => {
        if (data?.id !== id) return;
        finish(data.ok ? null : Error(data.error?.stage || 'worker'), data.result);
      };
      worker.onerror = (e) => {
        e.preventDefault();
        finish(Error('worker'));
      };
      worker.onmessageerror = () => finish(Error('protocol'));
      try {
        worker.postMessage({ id, type: 'read', payload });
      } catch {
        finish(Error('worker'));
      }
    });
  }
  function retry(reason) {
    reset();
    refresh = ['loader', 'worker', 'download', 'binary', 'wasm', 'timeout'].includes(reason);
  }
  return { request, reset, retry, close, park };
}

// Count strings in immediate danger only once, even if they touch several points.
function risk(game, color) {
  const seen = new Set();
  let cost = 0;
  const n = game.size;
  game.board.forEach((c, i) => {
    if (c !== color || seen.has(i)) return;
    const group = getGroup(game.board, n, i % n, Math.floor(i / n));
    for (const p of group.stones) seen.add(p.x + p.y * n);
    if (group.liberties.length === 1) cost += group.stones.length;
  });
  return cost;
}
export function replyScore(g, choice, reply) {
  const own = g.turn,
    child = cloneGame(g);
  const hit = playMove(child, choice.x, choice.y);
  if (!hit.legal) return -Infinity;
  const threat = risk(child, own);
  const loss = reply.pass ? 0 : playMove(child, reply.x, reply.y).captured.length;
  return hit.captured.length - loss - 0.55 * threat - 0.25 * risk(child, own) + 0.25 * risk(child, 3 - own);
}
async function read(engine, game, plan) {
  const result = await engine.request({ seed: plan.seed, input: buildSgf(game, plan.transform) });
  const move = parseGeneratedMove(result.output, game.turn, game.size, plan.transform);
  if (!move || (!move.pass && !inspectMove(game, move.x, move.y).legal)) throw Error('protocol');
  return move;
}
export async function best(game, level, signal = {}) {
  const engine = session(signal);
  try {
    const result = await calculate(engine, game, level, signal);
    if (signal.aborted) throw Error('cancel');
    engine.park();
    return result;
  } finally {
    engine.close();
  }
}
async function calculate(engine, game, level, signal) {
  const seed = gameSeed(game),
    plan = makeReadPlan(level, game.size, seed),
    votes = [];
  const deadline = now() + 11000;
  for (const spec of plan) {
    if (signal.aborted) throw Error('cancel');
    try {
      votes.push({ ...spec, index: votes.length, move: await read(engine, game, spec) });
    } catch (e) {
      engine.retry(e.message);
      if (signal.aborted) throw e;
      if (votes.length) break;
      // Retry even at beginner level, with another symmetry and seed.
      const retry = { transform: (spec.transform + 1) % 8, seed: spec.seed ^ 0x1f73251 || 1 };
      try {
        votes.push({ ...retry, index: 0, move: await read(engine, game, retry) });
      } catch (again) {
        engine.reset();
        if (signal.aborted || e.message !== 'stack' || again.message !== 'stack') throw again;
        // Two independent calls exhausted the browser stack. Limit this turn
        // to an iterative local search. The next turn starts GNU Go normally.
        return { ...reserveMove(game), tactical: true };
      }
      break;
    }
    if (now() > deadline) break;
  }
  const pick = chooseConsensus(votes, level, seed);
  if (level !== 'sharp' || pick.move.pass || game.moves.length < 4) return pick.move;
  // Compare the top two patterns after an independent opponent search.
  const options = pick.alternatives.filter((o) => !o.move.pass).slice(0, 2);
  if (options.length < 2) return pick.move;
  let winner = pick.move,
    high = -Infinity;
  for (const option of options) {
    if (signal.aborted || now() > deadline) return pick.move;
    const next = cloneGame(game);
    playMove(next, option.move.x, option.move.y);
    try {
      const reply = await read(engine, next, plan.at(-1));
      const value = replyScore(game, option.move, reply) + 0.85 * option.count;
      if (value > high) {
        high = value;
        winner = option.move;
      }
    } catch {
      engine.reset();
      return pick.move;
    }
  }
  return winner;
}
// Rank legal candidates without recursive reading.
// Favor rescue and capture, then expansion. Never play inside a surrounded eye.
function rankMoves(g) {
  const own = g.turn,
    n = g.size;
  const candidates = [];
  const threatened = risk(g, own);
  for (const m of legalMoves(g)) {
    const adj = getNeighbors(n, m.x, m.y).map((p) => g.board[p.y * n + p.x]);
    if (adj.every((c) => c === own) || (m.ownLiberties === 1 && !m.captured.length)) continue;
    const rescued = threatened ? threatened - risk({ ...g, board: m.board }, own) : 0;
    const enemy = adj.filter((c) => c === 3 - own).length;
    const edge = Math.min(m.x, m.y, n - 1 - m.x, n - 1 - m.y);
    let friendly = 0,
      near = 0;
    for (let y = Math.max(0, m.y - 2); y <= Math.min(n - 1, m.y + 2); y++)
      for (let x = Math.max(0, m.x - 2); x <= Math.min(n - 1, m.x + 2); x++) {
        const c = g.board[y * n + x];
        if (c) near++;
        if (c === own) friendly++;
      }
    if (g.passes && g.moves.length > n * n * 0.48 && !m.captured.length && rescued <= 0 && !enemy) continue;
    const value =
      100 * m.captured.length +
      85 * rescued +
      enemy * 4 +
      Math.min(5, m.ownLiberties) +
      (!near ? 12 : 0) -
      friendly * 2 +
      (edge === (n === 19 ? 3 : 2) ? 7 : edge < 2 ? -7 : 2);
    if (value > 0) candidates.push({ x: m.x, y: m.y, value });
  }
  return candidates.sort((a, b) => b.value - a.value);
}

// Evaluate a bounded set of moves against a tactical reply, with the same
// capture, suicide and ko rules as the live board. Never mutate the game.
export function reserveMove(g) {
  let winner = { pass: true },
    high = -Infinity;
  for (const m of rankMoves(g).slice(0, g.size === 19 ? 4 : 8)) {
    const child = cloneGame(g);
    playMove(child, m.x, m.y);
    const reply = rankMoves(child)[0];
    const score = m.value - 0.65 * (reply?.value || 0);
    if (score > high) {
      high = score;
      winner = { x: m.x, y: m.y };
    }
  }
  return winner;
}
export function stop() {
  releaseIdle();
  for (const close of sessions) close();
}
