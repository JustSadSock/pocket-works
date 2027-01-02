import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  mascotAnimals,
  mascotHats,
  mascotClothes,
  mascotFaces,
  mascotAccessories,
  safeMascot,
  mascotSecret,
  pikoAchievements,
} from '../../shared/capabilities/maskot.js';
import { zamazkaAchievements } from '../../shared/capabilities/zamazka-achievements.js';
import { canticaAchievements } from '../../shared/capabilities/cantica-achievements.js';
import { blockiesAchievements } from '../../shared/capabilities/blockies-achievements.js';
import { appearance, basicLook } from './looks.js';
import { solid, dispose } from './studio.js';
import { pose } from './effects.js';
import { faces } from './rules.js';

test('all guest and bot looks are distinct base outfits and follow seats across devices', () => {
  const keys = new Set();
  const u = { screen: 'play', profile: { account: 'a', animal: 'cat', hat: 'helmet' }, profiles: new Map() };
  const seats = Array.from({ length: 6 }, (_, i) => ({ bot: false, style: 5 - i }));
  for (const bot of [true, false]) {
    for (let i = 0; i < 6; i++) {
      const item = basicLook(i, bot);
      const base = safeMascot(item);
      for (const [slot, v] of Object.entries(base)) assert.equal(item[slot], v);
      keys.add(item.key);
      seats[i].bot = bot;
      for (const me of [0, 1, 5]) {
        u.net = { seats, me };
        assert.equal(appearance(u, i), basicLook(i, bot, seats[i].style));
      }
    }
  }
  assert.equal(keys.size, 12);
  seats[1].profile = { id: 'a' };
  u.net.me = 1;
  assert.equal(appearance(u, 1), u.profile);
  const b = { account: 'b', accessory: 'tiny-guardian' };
  seats[2].profile = { id: 'b' };
  u.profiles.set('b', b);
  assert.equal(appearance(u, 2), b);
  seats[2].bot = true;
  assert.equal(appearance(u, 2).source, 'basic');
  u.net = null;
  u.humans = 2;
  assert.equal(appearance(u, 0), u.profile);
  assert.equal(appearance(u, 1), basicLook(1));
  assert.equal(appearance(u, 2), basicLook(2, true));
});

function signature(node) {
  const h = createHash('sha256');
  node.updateMatrixWorld();
  node.traverseVisible((obj) => {
    if (!obj.geometry) return;
    const { position, color } = obj.geometry.attributes;
    assert(position.array.every(Number.isFinite));
    assert(obj.matrixWorld.elements.every(Number.isFinite));
    h.update(position.array);
    h.update(color.array);
  });
  return h.digest('hex');
}
test('every wearable in the current MASKOT catalog has distinct sculpted geometry or paint', () => {
  const slots = {
    animal: mascotAnimals,
    hat: mascotHats,
    clothes: mascotClothes,
    face: mascotFaces,
    accessory: mascotAccessories,
  };
  const rewards = [
    ...pikoAchievements,
    ...zamazkaAchievements,
    ...canticaAchievements,
    ...blockiesAchievements,
  ];
  for (const [slot, standard] of Object.entries(slots)) {
    const items = new Set(standard.map(([v]) => v));
    for (const a of rewards) if (a.slot === slot) items.add(a.item);
    for (const kit of Object.values(mascotSecret)) if (kit[slot]) items.add(kit[slot]);
    const seen = new Map();
    for (const item of items) {
      const mesh = solid(
        { kind: 'friend', seat: 0, mini: true, look: { ...safeMascot({}), [slot]: item } },
        []
      );
      const shape = signature(mesh);
      assert(!seen.has(shape), slot + ' ' + item + ' matches ' + seen.get(shape));
      seen.set(shape, item);
      dispose(mesh);
    }
  }
});

test('expressions animate in place, including after sleep and consecutive gestures', () => {
  const look = { ...basicLook(0), accessory: 'piko-whale' };
  const o = { kind: 'friend', seat: 0, look };
  o.mesh = solid(o, []);
  const rig = o.mesh.userData.rig;
  pose(o, 1200, null, 1234, 1);
  assert(rig.bubble.visible);
  const neutral = rig.setFace(-1);
  const initial = signature(o.mesh),
    gestures = new Set();
  for (let i = 0; i < faces.length; i++) {
    pose(o, 1200, null, 1234, 1, 0, 0, i, 0.5);
    assert(!rig.bubble.visible);
    assert(!neutral.root.visible);
    assert.equal(o.mesh.userData.rig, rig);
    gestures.add(signature(rig.setFace(i).root));
    assert(rig.paws.some((p) => p.position.z > 42));
    const preview = solid({ kind: 'reaction', face: i, look }, []);
    assert.equal(preview.userData.portrait.rig.look, look);
    dispose(preview);
  }
  assert.equal(gestures.size, 6);
  pose(o, 1200, null, 1234, 1);
  assert(neutral.root.visible);
  assert.equal(signature(o.mesh), initial);
  assert.equal(
    neutral.root.parent.children.filter((n) => n.isGroup && !rig.ears.includes(n) && n !== rig.hat).length,
    2
  );
  dispose(o.mesh);
});
