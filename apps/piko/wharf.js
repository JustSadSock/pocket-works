// Common coordinates for folded and deployed cabinets. Keep each cabinet alive
// on its original hinge. The camera goes to the till, never the reverse.
import { fmt, reels } from './rules.js';
import { intake } from './reels.js';

export function harbour({ u, W, H, view, street, seat, props }) {
  const { g, screen: s } = u;
  const { prop, chip, btn, text, bar, tile, pocketBook, white, light, green, gold, blue, navy } = props;
  const { x, y, k } = street;
  const start = props.list.length;
  const mine = g.players[seat],
    open = s === 'shop',
    picked = u.tier;
  const result = open && u.payout && u.reelResult?.actor === seat ? u.reelResult : null;
  const ready = result && !u.spinning;
  const selected = result?.tier ?? picked;
  const playing = open && selected != null;
  const id = (j) => (j === 1 ? 'stallSlot' : 'cabinet' + j);
  const blocked = !open
    ? ''
    : mine.bot || (!g.spun && seat !== g.turn)
      ? 'Сейчас ходит другой игрок'
      : (g.spun?.includes(seat) ?? g.bought)
        ? 'Новый спин со следующим банком'
        : !g.spun && !g.drawn
          ? 'Сначала возьмите карты'
          : playing && mine.score < reels[selected].cost
            ? 'Не хватает ' + fmt(reels[selected].cost - mine.score)
            : '';
  const slotX = (selected - 1) * 125;
  const zoom = result && u.spinning;
  // The central cabinet is also the latch. Both side machines are parked
  // behind it when folded in. Physical coordinates below are in cabinet units.
  for (let j = 0; j < 3; j++) {
    const middle = j === 1,
      active = open && j === selected;
    const roll = open ? (active ? result : null) : g.spin;
    const cmd = !open ? (middle ? 'shop' : null) : result ? null : 'tier' + j;
    const cab = prop(
      id(j),
      'casino',
      open ? (j - 1) * 125 : 0,
      open ? (active ? 4 : 10) : 9,
      open ? 87 : 69,
      101,
      146,
      0,
      {
        tier: j,
        focused: active && !result,
        scale: open ? 1 : middle ? 1.41 : 0.008,
        spin: roll,
        msRoll: open ? u.spinMs : u.settings.fast ? 1150 : 2100,
        pitch: open ? 1.36 : 1.53,
        ms: 520,
        cmd,
        label: open ? ['Бухта', 'Вишня', 'Корона'][j] + ' · ' + fmt(reels[j].cost) : 'Казино',
        anchored: true,
      }
    );
    if (!open && middle) cab.z = 94;
  }
  if (!open) {
    btn('arcadeTag', 'Казино', 0, -79, 159, 43, 'shop', gold, 24, { z: 3, d: 8, pitch: 0.37 });
  } else {
    const area = zoom ? 267 : 436;
    const dist = zoom ? 475 : 700;
    Object.assign(view, {
      cx: x + k * (zoom ? slotX : 0),
      center: y - k * (zoom ? 44 : 103),
      aim: k * (zoom ? 83 : 60),
      tilt: zoom ? 1.13 : 0.766,
      yaw: 0,
      d: dist * k,
      f: dist * Math.min(W / area, H / (zoom ? 268 : 466)),
      cashier: true,
    });
    bar('till', 0, -105, 0, 402, 342, 13, '#7b3926', '#ed9849');
    prop('prizeTray', 'platter', 0, -157, 15, 363, 129, 6, { tint: '#146e68' });
    if (!result) {
      for (let j = 0; j < 3; j++) {
        const sel = selected === j;
        btn(
          'wheel' + j,
          fmt(reels[j].cost) + ' ●',
          (j - 1) * 125,
          -72,
          94,
          38,
          'tier' + j,
          sel ? gold : light,
          21,
          { z: 20, pitch: 0.36, d: 6, label: 'Автомат за ' + fmt(reels[j].cost) }
        );
      }
      const cost = playing ? reels[selected].cost / 2 : 0;
      if (playing && !blocked) {
        for (let j = 0; j < cost; j++) {
          chip('feed' + j, (j - (cost - 1) / 2) * 48, -148, 45, 26, false, {
            cmd: u.sending ? null : 'spin',
            label: 'Оплатить ' + cost + ' монет',
            insert: id(selected),
            order: j,
            from: { x: x + 108 * k, y: y - 224 * k, z: 59 * k, k: 0.08 },
            ms: 365,
            delay: j * 45,
          });
        }
      }
      text(
        'credit',
        blocked ||
          (playing
            ? fmt(mine.score) + '  →  ' + fmt(mine.score - 2 * cost)
            : 'В кошельке  ' + fmt(mine.score)),
        0,
        playing && !blocked ? -198 : -162,
        326,
        20,
        white,
        27
      );
      if (!playing && !blocked) text('costNote', 'Выберите автомат', 0, -124, 326, 20, gold, 27);
      const sleeping = g.passed.includes(seat);
      btn('backSlot', '‹ Стол', -111, -244, 94, 42, 'exitCasino', light, 18, { z: 16, d: 6, pitch: 0.26 });
      if (g.bankNo) {
        btn('betDesk', 'Ставки', 0, -244, 106, 42, 'bets', gold, 18, { z: 16, pitch: 0.26, d: 6 });
        if (sleeping)
          prop('goFish', 'pole', 90, -242, 24, 135, 46, 0, {
            cmd: 'fish',
            label: 'Рыбалка',
            scale: 0.73,
            pitch: 0.25,
          });
      }
      pocketBook(149, -153, 29, 41, 0.22);
    } else if (ready) {
      const n = result.result;
      const cmd = 'collect',
        label = 'Забрать';
      if (n > 0)
        tile('prizeCard', u.prizeId ?? 111 + n - 4, 0, -151, 76, cmd, {
          label,
          z: 28,
          dispense: id(selected),
          from: { x, y, z: 55, k: 0.03 },
          ms: 780,
        });
      if (n === 0) {
        const count = reels[result.tier].cost,
          cols = count > 5 ? count / 2 : count;
        for (let j = 0; j < count; j++) {
          const dx = (j % cols) - (cols - 1) / 2,
            row = count > 5 ? Math.floor(j / cols) - 0.5 : 0;
          chip('jackpot' + j, dx * 52, -153 - row * 49 + Math.abs(dx) * 3, 45, 26, false, {
            cmd,
            label,
            winner: seat,
            dispense: id(selected),
            delay: j * 65,
            ms: 860,
            from: { x, y, z: 67, k: 0.04 },
          });
        }
      }
      if (n < 0) text('outcome', 'Пусто', 0, -156, 244, 31, white, 27);
      btn(
        'close',
        n < 0 ? '‹ Стол' : n === 0 ? 'Забрать  +' + reels[selected].cost : 'Забрать',
        0,
        -243,
        173,
        43,
        cmd,
        green,
        19,
        { z: 16, d: 7, pitch: 0.27 }
      );
    }
    prop('gull', 'gull', -154, -144, 38, 60, 56, 0, {
      scale: 1.04,
      pitch: 0.66,
      watch: selected,
      result: ready ? result.result : null,
      cmd: result ? null : 'greetGull',
      label: 'Позвать чайку',
    });
  }
  for (const o of props.list.slice(start)) {
    o.x = x + o.x * k;
    o.y = y + o.y * k;
    o.z = (o.z + (o.d || 0) * 0.5) * k - (o.d || 0) * 0.5;
    o.scale = (o.scale || 1) * k;
    o.street = k;
    if (!o.from && !o.anchored) o.from = { x, y, z: 9, k: 0.005 };
    if (!o.anchored) o.to = { x, y, z: 8, k: 0.002 };
  }
}

// A coin thrown from the rack or the player's fingertip follows a short arc
// and is drawn into the mouth edge-on. Keep the original coin until entry.
export function feedPose(b, start, cab, t, turn, Y, T) {
  const p = new T.Vector3(intake.x, intake.y, intake.z + 11 - 19 * Math.max(0, (t - 0.8) * 5))
    .multiplyScalar(cab.scale.x)
    .applyQuaternion(cab.quaternion)
    .add(cab.position);
  const u = 1 - (1 - Math.min(1, t * 1.19)) ** 2;
  for (const a of ['x', 'y', 'z']) b[a] = start[a] + (p[a] - start[a]) * u;
  b.z += 4 * u * (1 - u) * cab.scale.x * 81;
  b.q = cab.quaternion.clone().multiply(turn(Y, Math.PI * (0.5 + 2 * (1 - u))));
  b.k = cab.scale.x * (0.23 + 0.77 * (1 - u)) * Math.min(1, (1 - t) * 6);
}
// Free flight with gravity followed by successive impacts on the baize.
// Vertical velocity after each collision is reduced by restitution.
export function dropHeight(t, h) {
  const gravity = 590,
    impact = 0.575;
  if (t <= impact) {
    const v = (0.5 * gravity * impact * impact - h) / impact;
    return h + v * t - 0.5 * gravity * t * t;
  }
  let v = (gravity * impact * 0.5 + h / impact) * 0.245;
  t -= impact;
  while (v > 1.4) {
    const period = (2 * v) / gravity;
    if (t <= period) return v * t - gravity * t * t * 0.5;
    t -= period;
    v *= 0.245;
  }
  return 0;
}
