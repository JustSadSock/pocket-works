import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from './assets/table.min.js';
import { stockGeometry } from './paper.js';
import { cardPath, coinPath, handling } from './hands.js';
import { makeHands, solid, dispose } from './studio.js';
import { basicLook } from './looks.js';
import { pose } from './effects.js';
import { capture, movement } from './motion.js';

const point = (x = 0, y = 0, z = 0, k = 1) => ({ x, y, z, k, q: new T.Quaternion() });
const near = (x, y, tol = 1e-5) => assert.ok(Math.abs(x - y) < tol, x + ' vs ' + y);
const same = (a, b) => {
  for (const key of ['x', 'y', 'z', 'k']) near(a[key], b[key]);
  near(a.q.angleTo(b.q), 0);
};

test('paper stays closed at all cut edges, unit normals, reversible after both bends', () => {
  const d = 2,
    stock = stockGeometry(68, 95, d, 6);
  const attr = (geo) => geo.attributes.position;
  const original = attr(stock.edge).array.slice();
  const n = attr(stock.front).count;
  for (const k of [0.48, -0.38, 0.002, 0]) {
    stock.bend(k);
    for (let i = 0; i < n; i += 2) {
      for (const [geo, s, idx] of [
        [stock.front, 1, i],
        [stock.back, -1, n - 2 - i],
      ]) {
        const face = attr(geo),
          edge = attr(stock.edge),
          j = i + (s > 0 ? 1 : 0);
        near(edge.getY(j), s * face.getY(idx));
        near(edge.getZ(j), s * (d / 2 + face.getZ(idx)));
        const normal = geo.attributes.normal;
        near(Math.hypot(normal.getY(idx), normal.getZ(idx)), 1);
      }
    }
  }
  assert.deepEqual(attr(stock.edge).array, original);
});

test('hands use disjoint slots during exchange without disclosing the opponents’ cards', () => {
  const g = { turn: 1, players: [{ hand: [9] }, { hand: [98, 1, 2] }, { hand: [3, 4, 5] }], market: [] };
  const before = capture(g, 0);
  g.fx = { actor: 1, target: 2, k: 2 };
  g.players[1].hand = [1, 3];
  g.players[2].hand = [2, 4, 5];
  const moves = movement(before, g, { type: 'use' }, false);
  assert.deepEqual([...moves.keys()], ['back1-1', 'back2-2']);
  const [a, b] = [...moves.values()].map((r) => r.grip);
  assert.equal(a.send, b.receive);
  assert.equal(a.receive, b.send);
  assert.notEqual(a.side, b.other);
  assert.notEqual(b.side, a.other);
  assert.equal(a.lane, -b.lane);
  g.fx.blocked = true;
  assert.equal(movement(before, g, { type: 'use' }, true).size, 0);
});

test('one continuous path at release, catch and deposit, for both directions and camera sides', () => {
  const pieces = new Map([['friend1', { end: point(110, 344, 0, 0.72) }]]);
  for (const send of [0, 1]) {
    const start = point(-66, -129, 55),
      end = point(80, 295, 36, 0.72);
    const o = { start, end, w: 61, transfer: { send, receive: 1 - send, side: -1, other: 1, lane: 1 } };
    same(cardPath(pieces, o, 0).b, start);
    same(cardPath(pieces, o, 1).b, end);
    for (const t of [0.265, 0.705]) same(cardPath(pieces, o, t - 1e-8).b, cardPath(pieces, o, t + 1e-8).b);
    same(coinPath(pieces, send, -1, start, end, 0, 29), start);
    same(coinPath(pieces, send, -1, start, end, 1, 29), end);
    for (const t of [0.64, 0.67, 0.93])
      same(
        coinPath(pieces, send, -1, start, end, t - 1e-9, 29),
        coinPath(pieces, send, -1, start, end, t + 1e-9, 29)
      );
  }
});

test('both paws close on the actual edges, track transforms, clear in reduced motion', () => {
  const scene = new T.Scene(),
    view = { look: basicLook(0) };
  const mesh = solid({ kind: 'friend', seat: 1, w: 140, h: 140, d: 0, look: basicLook(1, true), count: 0 });
  const o = { mesh, kind: 'friend', seat: 1, sleep: 0 };
  const pieces = new Map([['friend1', o]]);
  scene.add(mesh);
  mesh.position.set(34, 240, 0);
  const h = handling(scene, makeHands, dispose);
  const card = new T.Group();
  card.position.set(34, 169, 55);
  for (const delta of [0, 7]) {
    card.position.x += delta;
    pose(o, 460, 'idle', 1230, 0);
    h.start(0, true);
    for (const seat of [0, 1]) for (const side of [-1, 1]) h.edgeGrip(card, 61, 84, seat, side, 1, 2, 'give');
    h.finish(pieces, view);
    assert.equal(h.contacts.length, 4);
    for (const [j, paw] of mesh.userData.rig.paws.entries()) {
      const s = j ? 1 : -1;
      const pad = paw.localToWorld(new T.Vector3(s * 2, -18, -1));
      near(pad.x, card.position.x + s * (61 * 0.49 + 10));
      near(pad.z, card.position.z - 8);
      assert.equal(paw.userData.thumb.visible, true);
    }
  }
  h.start(0, false);
  h.finish(pieces, view);
  assert.equal(h.contacts.length, 0);
  assert.ok(!scene.children[1].visible);
  assert.ok(mesh.userData.rig.paws.every((p) => !p.userData.thumb.visible));
  dispose(scene);
});

test('lock carries bank, bomb scatters it, losing the pot cannot double-pay', () => {
  const g = {
    players: [
      { score: 20, hand: [111, 9] },
      { score: 4, hand: [7] },
    ],
    owner: 0,
    bank: 14,
    turn: 1,
    market: [4],
  };
  const before = capture(g, 0);
  g.fx = { actor: 0, k: 4 };
  g.bank = 0;
  g.players[0].hand = [9];
  g.players[0].score = 34;
  const lock = movement(before, g, { type: 'use' }, false);
  assert.equal(lock.deposit, 'money0');
  assert.equal(lock.collect.previous, 20);
  assert.ok(lock.collect.locked);
  g.fx.k = 6;
  g.players[0].score = 20;
  const blast = movement(before, g, { type: 'use' }, false);
  assert.ok(blast.bomb);
  assert.equal(blast.collect, undefined);
  assert.equal(movement(capture(g, 0), g, { type: 'end' }, false).collect, undefined);
});
