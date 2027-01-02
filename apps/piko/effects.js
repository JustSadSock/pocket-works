import { MOLT } from './rules.js';
import * as T from './assets/table.min.js';
import { solid, canvas, dispose } from './studio.js';
import { card } from './print.js';
import { gold, white, navy } from './art.js';

const pi = Math.PI;
const clamp = (n) => Math.max(0, Math.min(1, n));
const smooth = (n) => clamp(n) ** 2 * (3 - 2 * clamp(n));
const lerp = (a, b, n) => a + (b - a) * n;

const gestures = ['laugh', 'love', 'startle', 'steam', 'loss', 'cool'];

const up = new T.Vector3(0, 0, 1);
const reachVector = new T.Vector3();

export function pose(o, elapsed, mood, clock, sleep, gazeX = 0, gazeY = 0, face = -1, phase = 0) {
  const rig = o.mesh.userData.rig || o.mesh.userData.portrait.rig;
  const seat = o.seat ?? 0;
  const acting = face >= 0;
  const t = acting ? phase : clamp(elapsed / 1200);
  if (acting) mood = gestures[face];
  const hold = acting ? smooth(Math.min(t * 6, (1 - t) * 6)) : 0;
  sleep *= 1 - hold;
  const beat = Math.sin(t * pi),
    jump = acting ? hold : beat ** 2,
    sad = mood === 'loss',
    wave = mood === 'wave',
    idle = mood === 'idle';
  const amp = idle ? 0.27 : 1;
  const swing = beat * Math.sin(t * pi * (sad ? 7 : 4)) * amp * (acting ? 0.56 : 1);
  const lift = jump * amp;
  const tick = t * pi;
  const bounce = Math.sin(tick * 9);
  const breath = 0.5 - 0.5 * Math.cos(clock * 0.00285 + seat * 2);
  const nod = sleep * (0.21 - 0.1 * breath);
  const awake = (1 - sleep) * (1 - jump);
  const cycle = clock * 0.001 + seat * 1.9;
  const turn = awake * (Math.sin(cycle * 1.27) * 0.057 + gazeX * 0.14);
  const blink = (clock + seat * 827) % (3541 + seat * 229);
  const blinkScale = 1 - 0.94 * awake * Math.max(0, 1 - Math.abs(blink - 126) / 116);
  const sway = Math.sin(cycle * 1.92) * awake;
  rig.head.rotation.set(
    -0.16 +
      nod +
      awake * (0.036 * Math.sin(cycle * 2.1) + gazeY * 0.068) +
      lift * (sad ? 0.25 : idle ? -0.5 : -0.13),
    swing * 0.155 + 0.23 * sleep + 0.047 * sway,
    swing * 0.34 + turn
  );
  rig.head.position.z = 78 + awake * 3.2 * breath - sleep * (14 - 6 * breath) + lift * (sad ? -6 : 9);
  if (mood === 'laugh') rig.head.position.z += 8 * lift * bounce;
  if (mood === 'steam') rig.head.rotation.z += lift * 0.17 * Math.sin(tick * 14);
  if (mood === 'cool') rig.head.rotation.y += lift * 0.32;
  if (mood === 'love') rig.head.rotation.y -= lift * (0.19 + 0.09 * bounce);
  if (mood === 'startle') rig.head.position.z += lift * 12 * Math.exp(-((t - 0.22) ** 2) / 0.012);
  // Secondary motion lags the nod. The pin, ribbons and brim move with their hat.
  rig.ears.forEach((ear, i) => {
    const flick = Math.max(0, Math.cos(cycle * 1.25 + i * 1.6)) ** 28 * Math.sin(cycle * 15 + i);
    ear.rotation.z = 0;
    ear.rotation.y =
      (i ? 1 : -1) * (0.1 + sleep * 0.52 + awake * 0.2 * flick + lift * (sad ? 0.55 : 0.15 * bounce));
    ear.rotation.x = sleep * 0.48 + 0.1 * sway + lift * 0.19 * Math.cos(tick * 8 + i);
  });
  if (rig.hat) {
    rig.hat.rotation.y = -0.06 * sway - 0.16 * swing;
    rig.hat.rotation.x = lift * 0.09 * Math.cos(tick * 8);
  }
  if (rig.pet) {
    rig.pet.position.z = 87 + 4 * Math.cos(cycle * 2.4) + lift * (9 + 6 * Math.cos(tick * 8));
    rig.pet.rotation.y = 0.13 * Math.cos(cycle * 2.3) + swing * 0.6;
    rig.pet.rotation.z = turn + 0.17 * sway;
  }
  const { eyes, mouth, tears } = rig.setFace(
    face >= 0 ? face : mood === 'yawn' && jump > 0.06 ? 2 : mood === 'win' && jump > 0.1 ? 0 : -1
  );
  mouth.scale.x = 1;
  rig.gaze = eyes;
  o.handsBusy = jump;
  rig.head.position.y = 0;
  eyes.scale.z = acting
    ? 0.16 + hold * (0.84 + (face === 1 ? 0.18 * bounce : 0))
    : blinkScale * (1 - sleep * 0.93) * (1 - 0.93 * Math.max(0, 1 - Math.abs(t - 0.38) / 0.09));
  eyes.position.x = awake * gazeX * 2;
  mouth.scale.z = acting ? 0.1 + hold * (0.9 + ([0, 2, 4].includes(face) ? 0.27 * bounce : 0)) : 1;
  if (tears) tears.scale.z = hold * (1 + 0.32 * bounce);
  if (rig.bubble) {
    rig.bubble.visible = sleep > 0.01;
    rig.bubble.position.set(18 + 5 * breath, -69, 106 + breath * 8);
    rig.bubble.scale.setScalar(sleep * (0.23 + breath * 1.05));
    rig.dreams.forEach((z, i) => {
      const r = (clock / 2380 + i * 0.5 + o.seat * 0.13) % 1;
      z.visible = sleep > 0.01;
      z.position.set(39 + Math.sin(r * pi) * 14, -49, 129 + 52 * r);
      z.rotation.set(-0.54, -0.21 + 0.45 * r, 0.1);
      z.scale.setScalar(sleep * (0.7 + r) * Math.sin(pi * r));
    });
  }
  rig.paws.forEach((paw, j) => {
    const s = j ? 1 : -1;
    const hug = mood === 'love',
      salute = mood === 'cool' && j;
    const high = (wave && j) || ['startle', 'laugh', 'steam'].includes(mood) || salute;
    const reach = high || hug || (acting && sad);
    paw.rotation.x = -lift * (reach ? 1.18 : 0.41);
    paw.rotation.y = high ? swing * 0.8 : 0;
    paw.position.z =
      (o.mesh.userData.portrait ? 59 : 41) +
      awake * (2.7 * breath + s * sway) -
      sleep * 12 +
      lift *
        (salute
          ? 61
          : high
            ? (o.mesh.userData.portrait ? 37 : 49) + s * 9 * bounce
            : hug
              ? 22
              : acting && sad
                ? o.mesh.userData.portrait
                  ? 20
                  : 38
                : sad
                  ? 14
                  : 7);
    paw.position.y = -34 - lift * (reach ? 19 : 0);
    paw.position.x = s * (42 + (hug ? -27 : high ? 16 : acting && sad ? -9 : 3) * lift + swing * 9);
  });
  // Body language has a lower priority than a real grip. The same rig
  // can nod or twitch while a paw is still busy holding the last coin.
  const nudge = (index, x, y, z, tilt = 0) => {
    const paw = rig.paws[index];
    paw.position.x += x;
    paw.position.y += y;
    paw.position.z += z;
    paw.rotation.y += tilt;
  };
  const personality = o.bot ? (o.style ?? seat) : -1;
  const pulse = Math.sin(8 * pi * t);
  if (mood === 'stroke') {
    rig.head.rotation.y += lift * 0.22;
    rig.head.rotation.x -= lift * 0.28;
    rig.head.position.z += 4 * lift;
    eyes.scale.z *= 1 - 0.92 * lift;
    rig.ears.forEach((ear, i) => (ear.rotation.z += (i ? 1 : -1) * 0.6 * lift));
    for (const j of [0, 1]) nudge(j, (j ? -1 : 1) * 13 * lift, -14 * lift, (19 + 4 * bounce) * lift);
  } else if (mood === 'yawn') {
    rig.head.rotation.x -= 0.36 * lift;
    eyes.scale.z *= 1 - lift * 0.96;
    mouth.scale.set(1 - lift * 0.38, 1, 1 + lift * 1.15);
    nudge(1, -30 * lift, -27 * lift, 58 * lift);
  } else if (mood === 'stretch') {
    for (const j of [0, 1]) nudge(j, (j ? 1 : -1) * 27 * lift, 1, 70 * lift);
    rig.head.rotation.y += 0.27 * lift;
    rig.head.rotation.x -= 0.15 * lift;
  } else if (mood === 'win' || mood === 'jackpot') {
    const beat = lift * (0.5 - 0.5 * Math.cos(tick * 6));
    rig.head.position.z += 13 * beat;
    rig.head.rotation.y += lift * 0.22 * Math.sin(tick * 5);
    for (const j of [0, 1])
      nudge(j, (j ? 1 : -1) * 13 * lift, -9 * lift, lift * (36 + 19 * (j ? pulse : -pulse)) + 24 * beat);
  } else if (!acting && (idle || mood === 'turn' || mood === 'sneak')) {
    const f = jump * (1 - sleep);
    switch (mood === 'sneak' ? 0 : personality) {
      case 0: // rub the pads before a sleight of hand
        for (const j of [0, 1]) nudge(j, (j ? -1 : 1) * 28 * f, -29 * f, (28 + (j ? 9 : -9) * pulse) * f);
        rig.head.rotation.z -= 0.21 * f;
        break;
      case 1: // count the gold
        nudge(0, -24 * f, -37 * f, (-4 + 11 * pulse) * f);
        rig.head.rotation.z -= 0.29 * f;
        rig.head.rotation.x += 0.29 * f;
        break;
      case 2:
        rig.head.position.z += f * (5 + 9 * Math.sin(tick * 5));
        for (const j of [0, 1]) nudge(j, 0, -7 * f, (16 + 12 * pulse) * f);
        break;
      case 3:
        nudge(1, 14 * f, -32 * f, (14 * pulse - 13) * f);
        rig.ears.forEach((ear, i) => (ear.rotation.x += f * 0.29 * Math.sin(tick * 6 + i)));
        break;
      case 4:
        rig.head.rotation.y -= 0.34 * f;
        nudge(0, 24 * f, -16 * f, 39 * f);
        break;
      case 5:
        rig.head.rotation.z += 0.49 * f;
        nudge(1, 11 * f, 67 * f, 19 * f);
        break;
    }
  }
  rig.paws.forEach((paw, j) => {
    const arm = rig.sleeves[j];
    reachVector
      .set(j ? 2 : -2, -9, -1)
      .applyQuaternion(paw.quaternion)
      .add(paw.position)
      .sub(arm.position);
    arm.scale.z = reachVector.length();
    arm.quaternion.setFromUnitVectors(up, reachVector.normalize());
  });
  for (const { leaf, a } of rig.leaves) {
    leaf.rotation.x = 1.72 + sway * 0.04 + (o.passed ? 0.36 : 0) + lift * (idle ? 0.75 : sad ? 0.4 : -0.12);
    leaf.position.z =
      (o.passed ? 27 : 42) + 2 * breath * awake - a * a * 2 + lift * (sad ? -13 : 10) + swing * a * 2;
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
      'Линька',
    ][k]
  );
}

// A public performance uses the action and seat numbers only. Moving cards
// are blank-backed on both sides, including when the camera is rotated.
export function performanceFor(scene, g, me, pieces, reduce, fast, source, hands) {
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
    bank = anchor('cash0', anchor('pot', { x: 0, y: 208, z: 36 }));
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

  const special = k === 8 ? MOLT : k < 4 ? 96 + k : 111 + k - 4;
  const hero = source ? add(source.mesh) : paper(special);
  const baseWidth = source?.w || 84;
  const origin = source ? { ...hero.position, k: hero.scale.x, q: hero.quaternion } : from;
  const orientation = origin.q?.clone();
  const reveal = !!source?.hiddenHand;
  if (reveal) {
    // Only the card just made public gets ink on the concealed side.
    // Keep the original back and any earned design until it actually turns.
    const map = hero.userData.reverse.map;
    map.image = canvas(200, 280, (c) => card(c, special), 1);
    map.needsUpdate = true;
    orientation.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), pi));
  }
  const label = caption(g, me);
  const actions = [];
  function part(geo, color, parent = root) {
    const obj = new T.Mesh(geo, new T.MeshPhongMaterial({ color, shininess: 64 }));
    obj.castShadow = true;
    parent.add(obj);
    return obj;
  }
  if (!reduce || blocked) {
    if (blocked || k === 5) {
      const center = blocked ? other : from;

      const shield = add(new T.Group());
      const enamel = new T.Shape();
      enamel.moveTo(0, 38);
      enamel.lineTo(34, 26);
      enamel.bezierCurveTo(34, -12, 26, -28, 0, -43);
      enamel.bezierCurveTo(-26, -28, -34, -12, -34, 26);
      enamel.closePath();
      for (const [z, s, color] of [
        [0, 1, gold],
        [4, 0.86, navy],
        [6, 0.76, '#0fc8c2'],
      ]) {
        const plate = part(
          new T.ExtrudeGeometry(enamel, {
            depth: 4,
            bevelThickness: 2,
            bevelSize: 1.7,
            bevelSegments: 2,
            curveSegments: 10,
          }),
          color,
          shield
        );
        plate.position.z = z;
        plate.scale.set(s, s, 1);
      }
      for (const sign of [-1, 1]) {
        const wing = part(new T.RoundedBoxGeometry(sign === 1 ? 30 : 17, 8, 6, 2, 2), white, shield);
        wing.rotation.z = sign * 0.79;
        wing.position.set(sign === 1 ? 5 : -10, sign === 1 ? 2 : -3, 14);
      }
      actions.push((t) => {
        const clash = clamp((t - 0.49) / 0.27);
        const kick = Math.sin(clash * 13) * (1 - clash) ** 2;
        const scale = smooth((t - 0.17) / 0.21) * (1 - smooth((t - 0.72) / 0.23));
        shield.position.set(center.x, center.y - 28 + kick * 13, center.z + 27 + kick * 10);
        shield.rotation.set(0.88 + kick * 0.33, -0.28 * (1 - scale), 0.12 + kick * 0.15);
        shield.scale.setScalar(scale * (1 - 0.16 * kick));
      });
      for (let i = 0; i < 7; i++) {
        const spark = part(new T.RoundedBoxGeometry(6, 16, 5, 2, 2), i % 2 ? white : gold);
        actions.push((t) => {
          const p = clamp((t - 0.49 - i * 0.006) / 0.28),
            a = (i * 2 * pi) / 7;
          const r = 38 + 48 * p;
          spark.rotation.set(0.87, 0, a);
          spark.position.set(
            center.x - Math.sin(a) * r,
            center.y - 25 + Math.cos(a) * r * 0.5,
            center.z + 32 + Math.cos(a) * r * 0.74
          );
          spark.scale.setScalar(Math.sin(p * pi));
        });
      }
    } else if (k === 7) {
      const glass = add(new T.Group());
      part(new T.TorusGeometry(27, 5, 8, 32), gold, glass);
      part(new T.RoundedBoxGeometry(10, 35, 9, 2, 3), navy, glass).position.y = -43;
      actions.push((t) => {
        glass.position.set(deck.x + Math.sin(t * 15) * 31, deck.y, deck.z + 68);
        glass.rotation.set(0.44, 0, 0.55);
        glass.scale.setScalar(Math.sin(pi * clamp(t / 0.66)));
      });
    } else if (k === 8) {
      for (let i = 0; i < 8; i++) {
        const wing = part(new T.SphereGeometry(1, 9, 6), i % 2 ? gold : '#46ddc1');
        actions.push((t) => {
          const a = (i * pi) / 4 + t * 4,
            swirl = Math.sin(t * pi);
          wing.position.set(
            100 * Math.cos(a) * swirl,
            68 + 82 * Math.sin(a) * swirl,
            115 + 34 * Math.sin(2 * a)
          );
          wing.rotation.set(0.55, a, 0.3);
          wing.scale.set(5 * swirl, 13 * swirl, 4 * swirl);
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
        const slap = clamp((t - 0.39) / 0.22);
        lock.position.z += 26 * (1 - smooth((t - 0.16) / 0.23)) + 10 * Math.sin(slap * 12) * (1 - slap) ** 2;
        lock.rotation.x = 0.85;
        lock.rotation.z = 0.28 * (1 - smooth(t / 0.39));
        lock.scale.setScalar(Math.min(1, Math.sin(t * pi) * 3));
        hoop.position.y = 43 - 26 * smooth((t - 0.29) * 10);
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
      const enter = smooth((t - 0.038) / 0.208),
        out = smooth((t - 0.78) / 0.22);
      const end = k === 6 || k === 4 ? bank : k === 0 || k === 2 ? other : from;
      hero.position.set(
        lerp(origin.x, 0, enter) + out * end.x,
        lerp(origin.y, 51, enter) + out * (end.y - 51),
        lerp(origin.z, 144, enter) + out * (end.z - 144)
      );
      if (blocked) {
        const strike = smooth((t - 0.25) / 0.24) * (1 - smooth((t - 0.49) / 0.23));
        const recoil = Math.sin(clamp((t - 0.49) / 0.29) * pi);
        hero.position.lerp(
          new T.Vector3(other.x + (other.x > 0 ? -38 : 38), other.y + 9, other.z + 14),
          strike
        );
        hero.position.z += recoil * 83;
        hero.position.x += recoil * 46;
      } else if ([0, 2, 3, 7].includes(k)) {
        const drift = smooth((t - 0.2) * 6) * (1 - out);
        hero.position.y += drift * 62;
        hero.position.z -= drift * 72;
      }
      hero.rotation.set(0.83, orientation ? 0 : (1 - enter) * pi, -0.09 + 0.09 * Math.sin(t * pi * 2));
      if (orientation) hero.quaternion.slerp(orientation, 1 - enter);
      hero.scale.setScalar(
        (lerp(source ? source.w * origin.k : 21, 84, enter) / baseWidth) *
          (1 - out) *
          (1 - 0.24 * smooth((t - 0.23) * 6))
      );
      if (blocked) hero.rotateZ(smooth((t - 0.49) / 0.48) * 2 * pi);
      if (reveal) hero.rotateX(pi);
      hero.userData.bend?.(0.3 * Math.sin(pi * enter));
      const grip = smooth(t / 0.034) * smooth((0.1 - t) / 0.046);
      const side = actor === me && origin.x < 0 ? -1 : 1;
      if (source) hands.edgeGrip(hero, baseWidth, baseWidth * 1.4, actor, side, grip, 4, 'special');
      hands.follow(hero.position, Math.sin(t * pi) * (blocked ? 1 : 0.61));
      for (const update of actions) update(t);
      return reduce ? elapsed < 1400 : t < 1;
    },
  };
}
