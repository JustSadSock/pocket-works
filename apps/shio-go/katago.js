// Independent browser inference and search for KataGo g170 b6c96 (model
// version 8, inputs V7). The network consumes planar features at native size.
import { getGroup, inspectMove, playMove, passTurn, scoreGame } from './go-engine.js';

const FLOATS = 1028451;
const index = (p, n) => p.y * n + p.x;

function groups(board, n, visit) {
  const seen = new Uint8Array(board.length);
  for (let i = 0; i < board.length; i++) {
    if (!board[i] || seen[i]) continue;
    const group = getGroup(board, n, i % n, Math.floor(i / n));
    for (const p of group.stones) seen[index(p, n)] = 1;
    visit(group, i);
  }
}

// Bounded straight ladder reader. Follow forced extensions until the chain
// escapes, is captured or branches into an ambiguous fight.
function caught(board, n, target, defender, attack) {
  let state = { phase: 'playing', size: n, board, hashes: [] };
  for (let step = 0; step < 2 * n; step++) {
    const hit = inspectMove(state, attack.x, attack.y, 3 - defender);
    if (!hit.legal) return false;
    if (!hit.board[target]) return true;
    const atari = getGroup(hit.board, n, target % n, Math.floor(target / n));
    if (atari.liberties.length !== 1 || hit.ownLiberties === 1) return false;
    const [p] = atari.liberties;
    state.board = hit.board;
    const extend = inspectMove(state, p.x, p.y, defender);
    if (!extend.legal || extend.ownLiberties === 1) return true;
    if (extend.ownLiberties > 2 || extend.captured.length) return false;
    state.board = extend.board;
    const libs = getGroup(state.board, n, p.x, p.y).liberties;
    // Empty intersections do not have groups. Follow the more open point.
    const open = (q) =>
      [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ].filter(([dx, dy]) => {
        const x = q.x + dx,
          y = q.y + dy;
        return x >= 0 && x < n && y >= 0 && y < n && !state.board[y * n + x];
      }).length;
    attack = open(libs[0]) >= open(libs[1]) ? libs[0] : libs[1];
  }
  return false;
}
function encode(game, x, f) {
  const { size: n, turn, board, moves } = game,
    area = n * n;
  x.fill(0);
  f.fill(0);
  x.fill(1, 0, area);
  const owner = scoreGame(game).ownership;
  for (let i = 0; i < area; i++) {
    if (board[i]) x[(board[i] === turn ? 1 : 2) * area + i] = 1;
    const side = board[i] || owner[i];
    if (side) x[(side === turn ? 18 : 19) * area + i] = 1;
  }
  const last = moves.at(-1);
  if (last?.captured?.length === 1) {
    const [p] = last.captured;
    if (inspectMove(game, p.x, p.y).reason?.startsWith('Ко:')) x[6 * area + index(p, n)] = 1;
  }
  for (let j = 0; j < 5 && j < moves.length; j++) {
    const p = moves.at(-1 - j);
    if (p.pass) f[j] = 1;
    else x[(9 + j) * area + index(p, n)] = 1;
  }
  for (let j = 0; j < 3; j++) {
    const b = j === 0 ? board : game.history.at(-1 - j);
    if (!b) continue;
    groups(b, n, ({ liberties, stones, color }, target) => {
      const count = liberties.length;
      if (count > 3) return;
      if (j === 0) for (const p of stones) x[(count + 2) * area + index(p, n)] = 1;
      let trapped = false;
      if (count === 1) {
        const [p] = liberties;
        const extension = inspectMove({ phase: 'playing', size: n, board: b, hashes: [] }, p.x, p.y, color);
        trapped = !extension.legal || extension.ownLiberties === 1;
      } else if (count === 2) {
        for (const p of liberties)
          if (caught(b, n, target, color, p)) {
            trapped = true;
            if (!j && color !== turn) x[17 * area + index(p, n)] = 1;
          }
      }
      if (trapped) for (const p of stones) x[(14 + j) * area + index(p, n)] = 1;
    });
  }
  // Simple ko, no suicide, area scoring, no tax.
  const komi = turn === 2 ? game.komi : -game.komi;
  f[5] = komi / 20;
  f[14] = game.passes ? 1 : 0;
  const d = komi - (2 * Math.floor((komi - 1) / 2) + 1);
  f[18] = d < 0.5 ? d : d < 1.5 ? 1 - d : d - 2;
}

export async function createNetwork(code, weights) {
  if (weights.byteLength !== FLOATS * 4) throw Error('binary');
  const { instance } = await WebAssembly.instantiate(code);
  const e = instance.exports,
    heap = e.memory.buffer;
  new Uint8Array(heap, e.weights(), weights.byteLength).set(new Uint8Array(weights));
  const features = new Float32Array(heap, e.features(), 19);
  return (game, map = false) => {
    const area = game.size ** 2;
    encode(game, new Float32Array(heap, e.inputs(), 22 * area), features);
    if (e.evaluate(game.size) !== FLOATS) throw Error('model');
    const logits = new Float32Array(heap, e.outputs(), area + 4);
    if (!logits.every(Number.isFinite)) throw Error('model');
    const [win, loss, draw] = logits.slice(area + 1);
    const max = Math.max(win, loss, draw);
    const w = Math.exp(win - max),
      l = Math.exp(loss - max);
    let ownership;
    if (map && e.ownership) {
      const points = new Float32Array(heap, e.ownership(), area);
      const sign = game.turn === 1 ? 1 : -1;
      ownership = Int8Array.from(points, (v) => Math.round(100 * sign * Math.tanh(v)));
    }
    return { ownership, policy: logits.slice(0, area + 1), value: (w - l) / (w + l + Math.exp(draw - max)) };
  };
}

// Each node's value is always from the side to move at that node.
function expand(node, net, map = false) {
  const g = node.game;
  if (g.phase !== 'playing') {
    node.edges = [];
    return scoreGame(g).winner === g.turn ? 1 : -1;
  }
  const { policy, value, ownership } = net(g, map),
    n = g.size;
  if (map) node.ownership = ownership;
  const edges = [];
  const urgent = new Set();
  groups(g.board, n, ({ liberties }) => {
    if (liberties.length === 1) urgent.add(index(liberties[0], n));
  });
  for (let i = 0; i < n * n; i++) {
    if (g.board[i]) continue;
    const x = i % n,
      y = Math.floor(i / n),
      m = inspectMove(g, x, y);
    if (!m.legal) continue;
    const rescue = urgent.has(i) && m.ownLiberties > 1;
    const bonus = m.captured.length ? 1.2 : rescue ? 1 : 0;
    edges.push({ move: { x, y }, logit: policy[i] + bonus });
  }
  edges.push({ move: { pass: true }, logit: policy[n * n] - (g.moveNumber < n * n * 0.3 ? 12 : 0) });
  edges.sort((a, b) => b.logit - a.logit);
  const peak = edges[0].logit;
  let sum = 0;
  for (const edge of edges) sum += edge.prior = Math.exp(edge.logit - peak);
  for (const edge of edges) edge.prior /= sum;
  node.edges = edges;
  return value;
}
function descend(parent, move) {
  const g = parent.game;
  const next = {
    ...g,
    moves: g.moves.slice(-5),
    hashes: g.hashes.slice(-2),
    history: g.history.slice(-3),
    captures: { ...g.captures },
  };
  if (move.pass) passTurn(next);
  else playMove(next, move.x, move.y);
  return { game: next, visits: 0, sum: 0 };
}
function select(node) {
  let best = -Infinity,
    pick;
  const explore = 1.35 * Math.sqrt(node.visits);
  for (const edge of node.edges) {
    const child = edge.child;
    const q = child ? -child.sum / child.visits : node.sum / node.visits - 0.12;
    const score = q + (explore * edge.prior) / (1 + (child?.visits || 0));
    if (score > best) {
      pick = edge;
      best = score;
    }
  }
  return pick;
}
export function search(game, level, net) {
  const root = { game, visits: 0, sum: 0 };
  const [cap, ms] = level === 'sharp' ? [64, 1850] : level === 'steady' ? [12, 650] : [1, 0];
  const end = performance.now() + ms;
  do {
    let node = root;
    const path = [node];
    while (node.edges?.length) {
      const edge = select(node);
      node = edge.child ??= descend(node, edge.move);
      path.push(node);
    }
    let value = expand(node, net);
    for (let i = path.length - 1; i >= 0; i--) {
      path[i].sum += value;
      path[i].visits++;
      value = -value;
    }
  } while (root.visits < cap && performance.now() < end);
  const choices = root.edges;
  if (level === 'calm') {
    const pool = choices.slice(0, 5).filter((e) => e.prior >= choices[0].prior * 0.08);
    let r = Math.random() * pool.reduce((s, e) => s + Math.sqrt(e.prior), 0);
    for (const edge of pool) if ((r -= Math.sqrt(edge.prior)) <= 0) return { move: edge.move, visits: 1 };
  }
  choices.sort((a, b) => (b.child?.visits || 0) - (a.child?.visits || 0));
  return { move: choices[0].move, visits: root.visits };
}

// All candidates get the same reply budget, including the move actually played.
export function evaluateMove(game, actual, net) {
  const steps = evaluateSteps(game, actual, net);
  let result;
  do result = steps.next();
  while (!result.done);
  return result.value;
}

// On browsers unable to start a module worker offline, yield between inferences.
export function* evaluateSteps(game, actual, net) {
  const root = { game };
  const before = expand(root, net, true);
  yield;
  const same = (a, b) => (a.pass && b.pass) || (!a.pass && !b.pass && a.x === b.x && a.y === b.y);
  const played = root.edges.find((e) => same(e.move, actual));
  if (!played) throw Error('illegal replay');
  const candidates = new Set([played, ...root.edges.slice(0, 3), root.edges.find((e) => e.move.pass)]);
  let best, actualScore, after, playedLine, playedMap;
  for (const { move } of candidates) {
    const node = descend(root, move);
    const raw = -expand(node, net, true);
    yield;
    let value = raw;
    // Preserve the exact reply that determined the minimax score. The third
    // move is the top policy continuation, not another searched ply.
    let line = [move];
    for (const edge of node.edges.slice(0, 2)) {
      const reply = descend(node, edge.move);
      const score = expand(reply, net);
      yield;
      if (line.length > 1 && score >= value) continue;
      value = score;
      line = [move, edge.move];
      if (reply.edges.length) line.push(reply.edges[0].move);
    }
    if (move === played.move) {
      actualScore = value;
      playedLine = line;
      after = raw;
      playedMap = node.ownership;
    }
    if (!best || value > best.value) best = { move, value, line, map: node.ownership };
  }
  return {
    color: game.turn,
    actual: played.move,
    beforeMap: root.ownership,
    playedMap,
    bestMap: best.map,
    best: best.move,
    playedLine,
    bestLine: best.line,
    before: 50 * (1 + before),
    after: 50 * (1 + after),
    loss: 50 * (best.value - actualScore),
    playedForecast: 50 * (1 + actualScore),
    bestForecast: 50 * (1 + best.value),
  };
}
