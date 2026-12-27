import { getGroup, playMove, cloneGame, inspectMove } from './go-engine.js';
import { buildSgf, chooseConsensus, gameSeed, makeReadPlan, parseGeneratedMove } from './gnugo-protocol.js';

const BUILD = '2.2.0';
const WORKER_URL = new URL(`./worker.js?v=${BUILD}`, import.meta.url).href;
let nextRequestId = 1;
const activeWorkers = new Set();

function now() {
  return globalThis.performance?.now?.() ?? Date.now();
}

function describeWorkerError(error) {
  if (!error) return 'worker: unknown error';
  if (typeof error === 'string') return error;
  const stage = error.stage || 'worker';
  const message = error.message || String(error);
  return `${stage}: ${message}`;
}

function requestRead(payload, timeoutMs) {
  const worker = new Worker(WORKER_URL);
  activeWorkers.add(worker);
  const id = nextRequestId++;

  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (callback) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      activeWorkers.delete(worker);
      worker.terminate();
      callback();
    };

    const timeout = setTimeout(() => {
      finish(() => reject(new Error(`timeout: GNU Go exceeded ${Math.round(timeoutMs / 1000)}s`)));
    }, timeoutMs);

    worker.onmessage = (event) => {
      if (event.data?.id !== id) return;
      const { ok, result, error } = event.data;
      finish(() => {
        if (ok) resolve(result);
        else reject(new Error(describeWorkerError(error)));
      });
    };

    worker.onerror = (event) => {
      event.preventDefault?.();
      finish(() => reject(new Error(`worker-load: ${event.message || 'classic worker failed to start'}`)));
    };

    worker.onmessageerror = () => {
      finish(() => reject(new Error('worker-message: response could not be decoded')));
    };

    worker.postMessage({ id, type: 'read', payload });
  });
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
async function read(game, plan) {
  const result = await requestRead({ seed: plan.seed, input: buildSgf(game, plan.transform) }, 12500);
  const move = parseGeneratedMove(result.output, game.turn, game.size, plan.transform);
  if (!move || (!move.pass && !inspectMove(game, move.x, move.y).legal)) throw Error('protocol');
  return move;
}
export async function best(game, level, signal) {
  const seed = gameSeed(game),
    plan = makeReadPlan(level, game.size, seed),
    votes = [];
  const deadline = now() + 11000;
  for (const spec of plan) {
    if (signal.aborted) throw Error('cancel');
    try {
      votes.push({ ...spec, index: votes.length, move: await read(game, spec) });
    } catch (e) {
      if (!votes.length) throw e;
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
      const reply = await read(next, plan.at(-1));
      const value = replyScore(game, option.move, reply) + 0.85 * option.count;
      if (value > high) {
        high = value;
        winner = option.move;
      }
    } catch {
      return pick.move;
    }
  }
  return winner;
}
export function stop() {
  for (const worker of activeWorkers) worker.terminate();
  activeWorkers.clear();
}
