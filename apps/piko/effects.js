import * as T from './assets/table.min.js';
import { solid, canvas, dispose } from './studio.js';
import { card } from './print.js';
import { gold, white, navy } from './art.js';

const pi = Math.PI;
const clamp = (n) => Math.max(0, Math.min(1, n));
const smooth = (n) => clamp(n) ** 2 * (3 - 2 * clamp(n));
const lerp = (a, b, n) => a + (b - a) * n;

export function pose(o, elapsed, mood) {
  const rig = o.mesh.userData.rig;
  const t = clamp(elapsed / 1200),
    beat = Math.sin(t * pi),
    jump = beat ** 2,
    sad = mood === 'loss',
    wave = mood === 'wave',
    idle = mood === 'idle';
  const amp = idle ? 0.27 : 1;
  const swing = beat * Math.sin(t * pi * (sad ? 7 : 4)) * amp;
  const lift = jump * amp;
  const nod = o.passed ? 0.34 : 0;
  rig.head.rotation.set(-nod + lift * (sad ? 0.36 : idle ? -0.5 : 0.14), swing * 0.155, swing * 0.34);
  rig.head.position.z = (o.passed ? 69 : 78) + lift * (sad ? -6 : 11);
  rig.eyes.scale.z = o.passed ? 0.13 : 1 - 0.93 * Math.max(0, 1 - Math.abs(t - 0.38) / 0.09);
  rig.paws.forEach((paw, j) => {
    const high = wave && j === 1;
    paw.rotation.x = -lift * (high ? 1.6 : 0.41);
    paw.rotation.y = high ? swing * 0.8 : 0;
    paw.position.z = 41 + lift * (high ? 49 : sad ? 14 : 7);
    paw.position.x = (j ? 1 : -1) * (42 + (high ? 16 * lift + swing * 9 : 3 * lift));
  });
  for (const { leaf, a } of rig.leaves) {
    leaf.rotation.x = 1.72 + (o.passed ? 0.36 : 0) + lift * (idle ? 0.75 : sad ? 0.4 : -0.12);
    leaf.position.z = (o.passed ? 27 : 56) - a * a * 2 + lift * (sad ? -13 : 10) + swing * a * 2;
    leaf.position.x = a * ((o.passed ? 5 : 14) + lift * 2);
  }
}
function caption(g, me) {
  const { actor, target, k, blocked } = g.fx;
  const who = actor === me ? 'Вы' : g.players[actor].name,
    other = g.players[target]?.name;
  if (blocked) return target === me ? 'Ваш щит отразил атаку · ' + who : other + ' · Щит отразил атаку';
  if (k === 0)
    return target === me
      ? who + ' крадёт у вас карту'
      : actor === me
        ? 'Вы крадёте карту · ' + other
        : who + ' крадёт карту · ' + other;
  if (k === 2)
    return target === me
      ? who + ' меняется с вами'
      : actor === me
        ? 'Обмен · Вы и ' + other
        : 'Обмен · ' + who + ' и ' + other;
  return (
    who +
    ' · ' +
    [
      '',
      'Разворот хода',
      '',
      'Ещё одна карта',
      'Банк под замком',
      'Щит поднят',
      'Банк взорван',
      'Поиск в колоде',
    ][k]
  );
}

// A public performance uses the action and seat numbers only. Moving cards
// are blank-backed on both sides, including when the camera is rotated.
export function performanceFor(scene, g, me, pieces, reduce, fast) {
  const { actor, target, k, blocked } = g.fx;
  const root = new T.Group();
  scene.add(root);
  const anchor = (name, fallback) => {
    const item = pieces.get(name)?.end;
    return item ? { x: item.x, y: item.y, z: item.z } : fallback;
  };
  const seat = (i) => {
    const f = anchor('friend' + i, null);
    return f ? { x: f.x, y: f.y - 82, z: 90 } : { x: 0, y: -173, z: 85 };
  };
  const from = seat(actor),
    other = seat(target),
    deck = anchor('stock', { x: -133, y: 40, z: 36 }),
    bank = anchor('pot', { x: 0, y: 208, z: 36 });
  const add = (obj) => {
    root.add(obj);
    return obj;
  };
  function paper(id = -1) {
    const face = (n) => canvas(200, 280, (c) => card(c, n), 1.35);
    return add(
      solid({ kind: 'card', w: 84, h: 117.6, d: 2.4, r: 7, pic: face(id), back: face(-1), edge: '#e5cd9f' })
    );
  }
  const hero = paper(k < 4 ? 96 + k : 111 + k - 4);
  const label = caption(g, me);
  const actions = [];
  function part(geo, color, parent = root) {
    const obj = new T.Mesh(geo, new T.MeshPhongMaterial({ color, shininess: 64 }));
    obj.castShadow = true;
    parent.add(obj);
    return obj;
  }
  // The arc bows toward the centre for outside seats. A short trail
  // follows the card, so its direction is legible even between adjacent hands.
  function transfer(a, b, lane, start = 0.18, end = 0.9) {
    const obj = paper();
    const center = (a.x + b.x) * 0.5;
    const widePair = Math.abs(a.y - b.y) < 105;
    const bow = (widePair ? 0 : lane) - center * 0.47;
    const trail = Array.from({ length: 7 }, (_, i) =>
      part(new T.SphereGeometry(6 - i * 0.6, 10, 7), i % 2 ? white : lane > 0 ? gold : '#36e8df')
    );
    const place = (mesh, p) => {
      const arch = Math.sin(pi * p);
      const x = lerp(a.x, b.x, p) + bow * arch;
      mesh.position.set(
        x,
        lerp(a.y, b.y, p) - (widePair ? (lane < 0 ? 259 : 134) : 0) * arch,
        lerp(a.z, b.z, p) + arch * (widePair ? 76 : 133)
      );
    };
    actions.push((t) => {
      const phase = (t - start) / (end - start);
      const p = smooth(phase);
      place(obj, p);
      obj.rotation.set(0.87, 0.32 * Math.sin(pi * p), lane * 0.002 * Math.sin(pi * p));
      obj.scale.setScalar(0.78 * smooth(phase * 5) * (1 - smooth((phase - 0.8) * 5)));
      trail.forEach((dot, i) => {
        const r = reduce ? 0.78 - i * 0.1 : phase - 0.05 - i * 0.023;
        place(dot, smooth(r));
        dot.scale.setScalar(Math.sin(pi * clamp(r)));
      });
    });
  }
  if (!reduce || blocked || k === 0 || k === 2) {
    if (blocked || k === 5) {
      const center = blocked ? other : from;
      if (blocked) {
        const shield = paper(112);
        actions.push((t) => {
          shield.position.set(center.x, center.y - 8, center.z + 25);
          shield.rotation.x = 0.81;
          shield.scale.setScalar(0.8 * smooth((t - 0.18) * 6) * (1 - smooth((t - 0.78) * 6)));
        });
      }
      for (let i = 0; i < 3; i++) {
        const ring = part(new T.TorusGeometry(58, 4 - i * 0.65, 8, 36), i === 1 ? white : '#38caf5');
        actions.push((t) => {
          const p = clamp((t - 0.12 - i * 0.08) / 0.55);
          ring.rotation.x = 0.65 + p * 0.64;
          ring.position.set(center.x, center.y, center.z + 30 * p);
          ring.scale.setScalar(1.5 * Math.sin(p * pi));
        });
      }
    } else if (k === 0 || k === 2 || k === 3 || k === 7) {
      transfer(k === 0 || k === 2 ? other : deck, from, k === 2 ? 69 : 55, k === 7 ? 0.4 : 0.18);
      if (k === 2) transfer(from, other, -69);
      if (k === 7) {
        const glass = add(new T.Group());
        part(new T.TorusGeometry(27, 5, 8, 32), gold, glass);
        part(new T.RoundedBoxGeometry(10, 35, 9, 2, 3), navy, glass).position.y = -43;
        actions.push((t) => {
          glass.position.set(deck.x + Math.sin(t * 15) * 31, deck.y, deck.z + 68);
          glass.rotation.set(0.44, 0, 0.55);
          glass.scale.setScalar(Math.sin(pi * clamp(t / 0.66)));
        });
      }
    } else if (k === 1) {
      for (const s of [0, pi]) {
        const arrow = add(new T.Group());
        part(new T.TorusGeometry(110, 5, 7, 35, 1.76), gold, arrow);
        const tip = part(new T.CylinderGeometry(0, 15, 25, 3), gold, arrow);
        tip.position.set(110 * Math.cos(1.76), 110 * Math.sin(1.76), 0);
        tip.rotation.z = 1.76;
        actions.push((t) => {
          arrow.position.set(0, 39, 119);
          arrow.rotation.set(0.28, 0, s - g.direction * smooth(t) * pi * 2);
          arrow.scale.setScalar(Math.min(1, Math.sin(t * pi) * 3));
        });
      }
    } else if (k === 4) {
      const lock = add(new T.Group());
      const hoop = part(new T.TorusGeometry(20, 5, 8, 30), white, lock);
      part(new T.RoundedBoxGeometry(61, 41, 12, 3, 6), gold, lock);
      part(new T.SphereGeometry(6, 10, 8), navy, lock).position.z = 6;
      actions.push((t) => {
        lock.position.set(bank.x, bank.y - 10, bank.z + 62);
        lock.rotation.x = 0.85;
        lock.scale.setScalar(Math.min(1, Math.sin(t * pi) * 3));
        hoop.position.y = 43 - 26 * smooth((t - 0.38) * 9);
      });
    } else if (k === 6) {
      for (let j = 0; j < 19; j++) {
        const shard = part(
          new T.RoundedBoxGeometry(8, 14, 6, 2, 2),
          [gold, '#ee4241', white, '#f79829'][j % 4]
        );
        const a = j * 2.4;
        actions.push((t) => {
          const p = clamp((t - 0.2) / 0.68),
            r = 138 * p;
          shard.position.set(
            bank.x + r * Math.cos(a),
            bank.y + r * Math.sin(a),
            bank.z + Math.sin(p * pi) * (80 + 35 * (j % 3))
          );
          shard.rotation.set(a + p * 9, p * 7, a);
          shard.scale.setScalar(Math.sin(pi * p));
        });
      }
    }
  }
  return {
    label,
    dispose: () => dispose(root),
    draw(elapsed) {
      const t = reduce ? 0.48 : clamp(elapsed / (fast ? 1090 : 2030));
      const enter = smooth(t / 0.24),
        out = smooth((t - 0.78) / 0.22);
      const end = k === 6 || k === 4 ? bank : k === 0 || k === 2 ? other : from;
      hero.position.set(
        lerp(from.x, 0, enter) + out * end.x,
        lerp(from.y, 51, enter) + out * (end.y - 51),
        lerp(from.z, 144, enter) + out * (end.z - 144)
      );
      if ([0, 2, 3, 7].includes(k)) {
        const drift = smooth((t - 0.2) * 6) * (1 - out);
        hero.position.y += drift * 62;
        hero.position.z -= drift * 72;
      }
      hero.rotation.set(0.83, (1 - enter) * pi, -0.09 + 0.09 * Math.sin(t * pi * 2));
      hero.scale.setScalar((0.25 + 0.75 * enter) * (1 - out) * (1 - 0.24 * smooth((t - 0.23) * 6)));
      for (const update of actions) update(t);
      return reduce ? elapsed < 1400 : t < 1;
    },
  };
}
