import { getNeighbors, getGroup, legalMoves, playMove, cloneGame, inspectMove } from './go-engine.js';
const BUILD = '2.11.1';
const WORKER_URL = new URL(`./kata-worker.js?v=${BUILD}`, import.meta.url).href;
let nextRequestId = 1;
const sessions = new Set();
export let engineInfo = null;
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
      worker ??= new Worker(WORKER_URL + (refresh ? '&repair=1' : ''), { type: 'module' });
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
      // Initial model load can overlap the first GPU shader compilation.
      // Once the worker acknowledges the position, bound the search separately.
      const expire = () => finish(Error('timeout'));
      let timer = setTimeout(expire, 12000);
      rejectPending = finish;
      worker.onmessage = ({ data }) => {
        if (done || data?.id !== id) return;
        if (data.stage === 'search') {
          clearTimeout(timer);
          timer = setTimeout(expire, 7000);
          return;
        }
        finish(data.ok ? null : Error(data.error?.stage || 'worker'), data.result);
      };
      worker.onerror = (e) => {
        e.preventDefault();
        finish(Error('worker'));
      };
      worker.onmessageerror = () => finish(Error('protocol'));
      try {
        worker.postMessage({ id, payload });
      } catch {
        finish(Error('worker'));
      }
    });
  }
  function retry(reason) {
    reset();
    refresh = reason !== 'cancel';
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
// Discard failed sessions, including incompatible module workers. An aborted
// ticket must never turn into a local move on a different position.
export async function best(game, level, signal = {}) {
  if (signal.aborted) throw Error('cancel');
  const engine = session(signal);
  engineInfo = null;
  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const { move, visits, backend } = await engine.request({ game, level });
        if (signal.aborted) throw Error('cancel');
        if (!move || (!move.pass && !inspectMove(game, move.x, move.y).legal)) throw Error('protocol');
        engineInfo = { name: 'KataGo', visits, backend };
        engine.park();
        return move;
      } catch (err) {
        if (signal.aborted || err.message === 'cancel') throw err;
        engine.retry(err.message);
        if (attempt || err.message === 'timeout') {
          engineInfo = { name: 'local', reason: err.message };
          return { ...reserveMove(game), tactical: true };
        }
      }
    }
  } finally {
    engine.close();
  }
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

export async function evaluatePly(game, actual, signal) {
  const engine = session(signal);
  try {
    const result = await engine.request({ game, actual });
    engine.park();
    return result;
  } finally {
    engine.close();
  }
}
