import { harbour } from './wharf.js';
import { chapters, tabs, tabColors, pageText, cover, printPage } from './notebook.js';
import { pikoAchievements } from '../../shared/capabilities/maskot.js';
import { backs, unlocked, collection } from './collection.js';
import { appearance } from './profile.js';
import {
  powers,
  faces,
  character,
  quote,
  rateText,
  reels,
  MOLT,
  fmt,
  title,
  power,
  match,
  sets,
  current,
  available,
  canTake,
} from './rules.js';
import { navy, white, gold } from './art.js';
import { card, coin, key, maple, type, enamel, ticket } from './print.js';
const red = '#e94745',
  green = '#126e65',
  light = '#fff2c9',
  blue = '#214d64';
const swatch = ['#ffb94a', '#65bdf9', '#ff8375', '#f9d635', '#c7a0ff', '#6fe8b2'];

// Seat names are arbitrary nicknames and cannot be declined reliably.
// Keep messages readable for both old saves and live PocketNet rooms.
export function eventText(line) {
  if (!line) return line;
  return line
    .replace(/^(.+) меняется с (.+)$/, 'Обмен · $1 ↔ $2')
    .replace(/^(.+) забирает карту у (.+)$/, 'Кража · $2 → $1')
    .replace(/^От (.+) получено · (.+)$/, '$1 → вы · $2')
    .replace(/^(.+) забирает (?:в обмен )?(.+)$/, 'Вы → $1 · $2');
}
export function layout(u, W, H) {
  const album = u.album || collection();
  const reverse = (c) => card(c, -1, album.skin);
  const list = [],
    wide = W / H > 1.15,
    g = u.g,
    mid = W / 2,
    cy = H / 2,
    p = g && current(g),
    s = u.screen;
  function put(id, x, y, w, h, paint, options = {}) {
    const o = { id, x, y, w, h, paint, r: 0, d: 0, z: 0, a: 0, kind: 'ink', tag: id, ...options };
    list.push(o);
    return o;
  }
  function text(id, str, x, y, w, size = 17, color = white, z = 1) {
    return put(id, x, y, w, size * 1.55, (c) => type(c, str, w / 2, size * 0.81, size, color, w), {
      tag: str + color + size,
      z,
    });
  }
  function btn(id, label, x, y, w, h, cmd = id, col = white, sz = 18, opts = {}) {
    const fg = col === red || col === green || col === blue ? white : navy;
    return put(id, x, y, w, h, (c) => key(c, w, h, label, col, sz, fg), {
      kind: 'key',
      z: 13,
      d: 9,
      base: 11,
      r: Math.min(14, h * 0.29),
      cmd,
      top: col,
      label,
      edge:
        col === red
          ? '#a63334'
          : col === green
            ? '#164b46'
            : col === blue
              ? '#163449'
              : col === gold
                ? '#cc7624'
                : '#c79963',
      tag: label + col + sz,
      ...opts,
    });
  }
  function tile(id, idx, x, y, w, cmd, opts = {}) {
    const k = idx < 0 ? 'deck' : 'card';
    return put(id, x, y, w, w * 1.4, (c) => card(c, idx, album.skin), {
      kind: k,
      tw: 200,
      th: 280,
      ratio: 1.65,
      d: 1.9,
      r: w * 0.085,
      reverse,
      cmd,
      tag: 'tile' + album.skin + ':' + idx + (opts.raised ? 'up' : ''),
      label: idx < 0 ? 'Взять из колоды' : title(idx),
      edge: '#d6bf98',
      ...opts,
    });
  }
  function chip(id, x, y, w, z = 0, half = false, extra = {}) {
    put(id, x, y, w, w, (c) => coin(c, half), {
      tw: 100,
      th: 100,
      ratio: 1.4,
      z,
      kind: 'coin',
      half,
      tag: 'coin' + half,
      d: w * 0.14,
      r: w * 0.5,
      edge: half === 0.25 || half === 0.75 ? '#b26944' : half ? '#a0b1ba' : '#d78317',
      ...extra,
    });
  }
  function dice(id, x, y, w, roll, extra = {}) {
    put(id, x, y, w, w, null, {
      tw: 100,
      th: 100,
      kind: 'die',
      r: w * 0.14,
      d: w,
      roll,
      tag: 'die',
      a: -0.25,
      ...extra,
    });
  }
  function board(id, x, y, w, h, extra = {}) {
    put(id, x, y, w, h, maple, { kind: 'tray', d: 11, r: 19, edge: '#995027', ...extra });
  }
  function pocketBook(x, y, z, w, pitch = 0) {
    return put('notebook', x, y, w, w * 1.18, cover, {
      kind: 'notebook',
      d: 9,
      r: 6,
      cmd: 'help',
      label: 'Блокнот',
      tw: 86,
      th: 103,
      z,
      pitch,
      a: -0.091,
      tag: 'notes' + album.fresh,
      unread: album.fresh,
    });
  }
  function panel(title, h = 455, w = 358) {
    w = Math.min(w, W - 24);
    h = Math.min(h, H - 24);
    const y = cy - h / 2;
    if ((s === 'shop' && g?.casino) || s === 'bets') {
      put('board', mid, cy, w, h, enamel, {
        kind: 'tray',
        d: 11,
        r: 23,
        edge: '#882e32',
        top: '#ffc557',
        arcade: true,
        tag: 'enamel',
      });
      if (title) prop('marquee', 'marquee', mid, y + 43, 14, w - 37, 55, 0, { title, tag: title });
    } else {
      board('board', mid, cy, w, h);
      text('headline', title, mid, y + 42, w - 42, 26, navy, 12);
    }
    return { y, w: w - 42, h };
  }
  function pair(id, labels, cmds, y, w, col = red) {
    const a = (w - 12) / 2;
    labels.forEach((t, i) =>
      btn(id + i, t, mid + ((i ? 1 : -1) * (a + 12)) / 2, y, a, 50, cmds[i], i ? col : white, 17)
    );
  }
  function pager(n, page, y, w, base = 11) {
    const opt = { z: base + 1, base, d: 6 };
    btn('prev', '‹', mid - w / 2 + 25, y, 50, 39, 'prev', white, 27, opt);
    text('count', page + 1 + '  /  ' + n, mid, y, w - 125, 16, base ? navy : white, base + 1);
    btn('next', '›', mid + w / 2 - 25, y, 50, 39, 'next', white, 27, opt);
  }
  const resumed = g && g.winner < 0;
  const net = u.net;
  const split = !net || net.split;
  const price = net?.price ?? [0, 0, 0, 0, 8, 4, 6, 6];
  const live =
    !!g &&
    !['menu', 'setup', 'confirm', 'online', 'join', 'connecting', 'lobby'].includes(s) &&
    (!['settings', 'help'].includes(s) || ['play', 'pause', 'shop', 'bets', 'fish'].includes(u.returnTo));
  const viewer = live ? (net?.me ?? u.interrupt ?? (p.bot ? 0 : g.turn)) : 0;
  const players = live ? g.players : null;
  // Extra tabletop goes to seats, hand racks and the two side stations.
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const aspect = W / H;
  const fold = wide ? 0 : clamp01((aspect - 0.515) / 0.405);
  const spread = wide ? clamp01((aspect - 1.46) / 0.58) : 0;
  const band = wide ? Math.min(1260, W) : Math.min(390 + fold * 325, Math.max(W, aspect * 810));
  const seats = players ? players.length - 1 : Math.max(1, u.count - 1);
  const play = s === 'play';
  const hero = s === 'menu';
  const cHeight = wide ? 591 : 810 + fold * 20;
  const focal = wide ? 965 : 1270;
  const fit = Math.min(H / cHeight, W / (wide ? 870 : 397));
  const shore = wide ? -359 : -445;
  const view = {
    cx: 0,
    shore,
    tilt: wide ? 0.764 : 0.708,
    d: focal,
    f: focal * fit,
    aim: wide ? 53 : 13,
    center: wide ? -9 : 14 * fold,
    yaw: 0,
    screen: s,
    viewer,
    look: appearance(u, viewer),
    span: band,
    wide,
  };
  const street = {
    x: wide ? 359 + spread * 95 : 169 + fold * 94,
    y: wide ? 83 : 221 - fold * 35,
    k: wide ? 0.43 : 0.373,
  };
  function machines(seat) {
    harbour({
      u,
      W,
      H,
      view,
      street,
      seat,
      props: { list, prop, chip, btn, text, bar, tile, pocketBook, white, light, green, gold, blue, navy },
    });
  }
  function prop(id, kind, x, y, z, w, h, d, attrs = {}) {
    return put(id, x, y, w, h, null, { kind, z, d, ...attrs });
  }
  function bar(id, x, y, z, w, h, d, edge, tint, attrs = {}) {
    prop(id, 'stand', x, y, z, w, h, d, { edge, tint, tag: id + edge + tint, ...attrs });
  }
  function sign(id, lines, x, y, z, w, h, sz, options = {}) {
    const { color = '#165c59', fg = white } = options;
    const obj = put(
      id,
      x,
      y,
      w,
      h,
      (c) => {
        c.fillStyle = color;
        c.fillRect(0, 0, w, h);
        lines.forEach((str, i) =>
          type(
            c,
            str,
            w / 2,
            h * (lines.length > 1 ? (i ? 0.72 : 0.3) : 0.52),
            i ? sz * 0.83 : sz,
            i ? options.small || fg : fg,
            w - 11
          )
        );
      },
      {
        kind: 'key',
        r: Math.min(10, h * 0.27),
        d: 9,
        z,
        edge: '#69381e',
        top: options.trim || '#f9be6a',
        tag: [id, ...lines, color, fg, sz, options.trim, options.small].join(),
        ...options,
      }
    );
    return obj;
  }
  const friends = players
    ? Array.from({ length: seats }, (_, i) => (viewer + i + 1) % players.length)
    : Array.from({ length: seats }, (_, i) => [0, 2, 1, 3, 4][i]);
  const step = wide
    ? Math.min(238, (band - 146) / seats)
    : Math.min(hero ? 198 : 208, Math.min(472 + fold * 243, band * 1.19) / seats);
  for (let j = 0; j < seats; j++) {
    const index = friends[j],
      q = players?.[index],
      n = j - (seats - 1) / 2;
    const f = Math.min(hero ? (wide ? 0.76 : 1.21) : wide ? 0.695 : 0.816 - fold * 0.028, step / 151);
    const x = n * step,
      y = (wide ? 367 : hero ? 490 : 488 + fold * 11) - (wide ? 0.00023 : 0.00132 - fold * 0.00108) * x * x;
    const a = x / (wide ? 915 : 675),
      on = q && index === g.turn;
    const look = appearance(u, index),
      passed = g?.passed.includes(index) && live;
    prop('friend' + index, 'friend', x, y, 0, 140, 140, 0, {
      seat: index,
      bot: q?.bot,
      style: q?.style,
      look,
      passed: passed && !q?.facing,
      facing: !!q?.facing,
      yaw: q?.facing ? Math.PI : 0,
      cmd: play || hero ? 'wave' + index : null,
      label: 'Поприветствовать · ' + (q?.name || look?.nick || 'Пико'),
      count: q ? 0 : 5,
      total: q?.hand.length,
      active: on,
      scale: f,
      a,
      tag: [index, !!q, q?.bot, q?.style, look?.key].join(),
      delay: j * 35,
    });
    if (q?.facing)
      prop('rod' + index, 'pole', x + 25 * f, y + 66 * f, 69 * f, 120, 50, 0, {
        pitch: 0.58,
        a: -1.18,
        scale: f * 0.74,
      });
    if (q) {
      const ww = Math.min(wide ? 151 : 154, step * 0.92);

      const yy = y - 119 * f;
      const count = q.hand.length;
      for (let h = 0; h < count; h++) {
        const r = h - (count - 1) / 2,
          dx = r * Math.min(14, 83 / Math.max(1, count - 1)),
          dy = 69 + 1.65 * r;
        tile(
          'back' + index + '-' + h,
          -1,
          x + f * (dx * Math.cos(a) - dy * Math.sin(a)),
          y - f * (dy * Math.cos(a) + dx * Math.sin(a)),
          41,
          null,
          {
            kind: 'card',
            ratio: 0.55,
            d: 1.35,
            seat: index,
            hiddenHand: true,
            first: h === 0,
            last: h === count - 1,
            scale: f,
            z: f * (46 - dx * dx * 0.004),
            pitch: passed ? 1.53 : 1.24,
            yaw: -a,
            a: dx * 0.008,
          }
        );
      }
      const sx = x - Math.sin(a) * 69 * f,
        coins = q.score ? ww * 0.315 : 0;
      if (coins) money(index, q.score, sx - (ww - coins) * 0.5, yy - 3, 4, coins);

      const col = passed ? '#685d70' : on ? gold : '#144959';
      sign(
        'seat' + index,
        [
          q.name + (q.shield ? ' +Щ' : '') + (on ? ' ●' : ''),
          (net && !net.seats[index].online ? (q.bot ? 'Бот · ' : 'Нет связи · ') : '') +
            fmt(q.score) +
            ' · ' +
            q.hand.length +
            ' к.',
        ],
        sx + coins * 0.5,
        yy,
        17,
        ww - coins,
        wide ? 40 : 45,
        wide ? 16 : 17,
        {
          pitch: 0.96,
          cmd: play ? 'wallet' + index : null,
          label: q.name + (passed ? ' · Пас' : ''),
          yaw: -a * 0.76,
          color: col,
          fg: on ? navy : white,
          trim: g.owner === index ? gold : swatch[index],
        }
      );
    }
  }

  function money(index, amount, x, y, z, w) {
    const cmd = play ? 'wallet' + index : null;
    if (view.cashier && u.payout && u.reelResult?.actor === index && u.reelResult.result === 0) {
      amount -= reels[u.reelResult.tier].cost * 2;
      if (amount <= 0) return;
    }
    prop('money' + index, 'purse', x, y, z, w, 29, 7, {
      amount,
      seat: index,
      cmd,
      label: players[index].name + ' · ' + fmt(amount),
      tag: 'purse' + amount,
    });
  }
  function merchant(y) {
    prop('merchant', 'friend', mid - 90, y + 122, 24, 140, 140, 0, {
      mini: true,
      seat: 8,
      shopkeeper: true,
      look: { animal: 'fox', color: '#ef743f', clothes: 'vest', face: 'glasses', hat: 'beret' },
      scale: 0.591,
      pitch: -1.12,
      cmd: 'wave8',
      label: 'Поздороваться с продавцом',
    });
  }
  if (s === 'menu') {
    Object.assign(
      view,
      wide
        ? { tilt: 0.99, d: 925, f: (950 + spread * 87) * fit, aim: 66, center: -34, yaw: -0.065 }
        : { tilt: 0.997, d: 1030, f: (1070 + fold * 95) * fit, aim: 62, center: -22, yaw: -0.032 }
    );
    const x = wide ? -178 - spread * 49 : 0,
      y = wide ? -6 : 147;
    const poses = [
      [-88, 38, -0.3, 0.2],
      [89, 38, 0.31, -0.21],
      [0, -4, -0.045, 0],
    ];
    poses.forEach(([dx, dy, a, yaw], i) => {
      const id = [
        [49, 16, 0],
        [88, 56, 12],
        [34, 67, 29],
      ][u.fan][i];
      tile('hero' + i, id, x + dx, y + dy, 125, 'fan', {
        z: i === 2 ? 131 : 126,
        d: 3.2,
        a,
        pitch: 1.35,
        yaw,
        delay: i * 58,
        label: 'Сменить картинки',
      });
    });
    bar('rack', x, y - 9, 0, 317, 93, 24, '#793624', '#ed9947');
    bar('ledge', x, y - 48, 21, 320, 20, 21, '#9a4321', '#ffc553');
    prop('title', 'title', x, y - 65, 61, 312, 88, 0, {
      scale: 0.92,
      pitch: 1.33,
      cmd: 'fan',
      label: 'Сменить картинки',
    });
    bar('titleFoot', x, y - 68, 0, 308, 39, 25, '#843a24', '#e79745');
    const mx = wide ? 170 + spread * 49 : 0,
      my = wide ? -88 : -238;
    const tw = wide ? 302 + spread * 46 : 278 + fold * 89;
    const h = 184;
    const angle = wide ? 0.54 : 0.46;
    const front = wide ? my : my + 9;
    const z = Math.sin(angle) * h * 0.5 + 4;
    function mount() {
      const o = list.at(-1);
      o.mount = 'buttons';
      return o;
    }
    view.buttons = { x: mx, y: front, z, pitch: angle };
    board('board', 0, 0, tw, h, { frame: true });
    mount();
    btn(
      'primary',
      resumed ? 'Продолжить' : 'За одним экраном',
      0,
      -h * 0.5 + 40,
      tw - 31,
      50,
      resumed ? 'resume' : 'setup',
      red,
      21
    );
    mount();
    if (resumed) {
      btn('new', 'Новая партия', -(tw - 25) / 4, 2, (tw - 39) / 2, 40, 'setup', light, 15);
      mount();
    }
    btn(
      'online',
      u.savedRoom ? 'К столу онлайн' : 'Онлайн',
      resumed ? (tw - 25) / 4 : 0,
      2,
      resumed ? (tw - 39) / 2 : tw - 31,
      41,
      'online',
      gold,
      resumed ? 15 : 20
    );
    mount();
    for (let i = 0; i < 2; i++) {
      btn(
        'sub' + i,
        [album.fresh ? '       Блокнот ★' : '       Блокнот', 'Настройки       '][i],
        ((i ? 1 : -1) * (tw - 25)) / 4,
        h * 0.5 - 36,
        (tw - 39) / 2,
        42,
        i ? 'settings' : 'help',
        white,
        13
      );
      mount();
      if (!i) {
        pocketBook(-(tw - 25) / 4 - (tw - 39) * 0.164, h * 0.5 - 35, 24, 28);
        mount();
      } else {
        prop('settingsDial', 'switch', (tw - 25) / 4 + (tw - 39) * 0.16, h * 0.5 - 35, 24, 103, 49, 10, {
          scale: 0.27,
          cmd: 'settings',
          label: 'Настройки',
          on: u.settings.sound,
        });
        mount();
      }
    }
    bar('block', mx, front + h * 0.27, 0, tw - 26, h * 0.25, z + h * 0.074, '#9f4d24', '#db8945');
    btn('home', '‹  Pocket Works', mx - 63, wide ? -218 : -346, 122, 35, 'exit', light, 14, {
      d: 9,
      z: 7,
      pitch: 0.38,
    });
    btn(
      'audio',
      u.settings.sound ? 'Звук вкл' : 'Звук выкл',
      mx + 70,
      wide ? -218 : -346,
      105,
      35,
      'audio',
      light,
      14,
      { d: 9, z: 7, pitch: 0.38 }
    );
    dice('cube', x - 121, y - 145, 45, u.toy, { cmd: 'toss', label: 'Бросить кубик', z: 0.1 });
    for (let j = 0; j < 5; j++)
      chip('gold' + j, x + 117 + Math.cos(j) * 1.2, y - 143, 41, j * 5.8, false, {
        cmd: 'flipCoin',
        label: 'Подбросить монеты',
      });
    prop('bell', 'bell', x + 54, y - 144, 0, 64, 64, 56, { cmd: 'ring', label: 'Позвонить', scale: 0.81 });
    prop('aquarium', 'aquarium', x - 27, y - 147, 0, 96, 86, 0, {
      types: album.species,
      scale: 0.85,
      tag: 'bowl' + album.species,
      cmd: 'bowl',
      label: 'Аквариум · ' + (album.species.toString(2).split('1').length - 1),
    });
    if (!u.recovery && wide && !u.bowl)
      btn('orbit', 'Обзор', x - 26, y - 202, 77, 29, 'orbit', light, 13, { z: 6, pitch: 0.32, d: 9 });
    if (!wide && !u.bowl && !u.recovery)
      Object.assign(
        list.find((o) => o.id === 'title'),
        { cmd: 'orbit', label: 'Обзор стола' }
      );
    if (u.recovery) sign('lost', ['Не удалось прочитать сохранение'], x, y - 159, 10, 264, 29, 13);
  } else if (s === 'online' || s === 'join') {
    const keypad = s === 'join';
    const { y, w } = panel(keypad ? 'Код комнаты' : 'Онлайн', keypad ? 510 : 421);
    if (keypad) {
      btn('code', u.code.padEnd(8, '·').split('').join(' '), mid, y + 99, w, 55, 'code', blue, 25, {
        label: 'Ввести код или ссылку',
      });
      for (let i = 0; i < 16; i++) {
        const key = i.toString(16).toUpperCase();
        btn(
          'digit' + key,
          key,
          mid + (((i % 4) - 1.5) * w) / 4,
          y + 163 + Math.floor(i / 4) * 54,
          w / 4 - 8,
          45,
          'digit' + key,
          i < 10 ? white : light,
          21
        );
      }
      btn('erase', 'Стереть', mid + w / 4, y + 381, w / 2 - 9, 43, 'erase', light, 16);
      btn('paste', 'Вставить', mid - w / 4, y + 381, w / 2 - 9, 43, 'paste', light, 16);
      text('tip', u.notice || '8 знаков из приглашения', mid, y + 422, w, 15, navy, 12);
      pair('join', ['Назад', 'Войти'], ['online', 'connect'], y + 462, w);
    } else if (u.savedRoom) {
      text('saved', 'Комната  ·  ' + u.savedRoom, mid, y + 109, w, 25, navy, 12);
      text('tip', u.notice || 'Ваше место сохранено', mid, y + 158, w, 16, navy, 12);
      btn('rejoin', 'Вернуться за стол', mid, y + 221, w, 56, 'rejoin', red, 20);
      btn('forget', 'Забыть комнату', mid, y + 293, w, 47, 'forget', white, 17);
      btn('back', 'В меню', mid, y + 362, w, 48, 'menu', light);
    } else {
      text('nameLabel', 'Имя гостя', mid, y + 87, w, 17, navy, 12);
      btn(
        'name',
        (u.name || 'Имя игрока') + (u.editing === 'name' ? ' |' : ''),
        mid,
        y + 132,
        w,
        53,
        'name',
        white,
        21,
        { label: 'Изменить имя' }
      );
      text('tip', u.notice || '2–6 игроков  ·  С Pocket ID — имя профиля', mid, y + 187, w, 16, navy, 12);
      const invited = u.code.length === 8;
      btn(
        'make',
        invited ? 'Войти  ·  ' + u.code : 'Создать комнату',
        mid,
        y + 237,
        w,
        55,
        invited ? 'connect' : 'createRoom',
        red,
        20
      );
      btn('join', invited ? 'Другой код' : 'Войти по коду', mid, y + 306, w, 51, 'join', gold, 18);
      btn('back', 'В меню', mid, y + 368, w, 46, 'menu', light);
    }
  } else if (s === 'connecting') {
    const { y, w } = panel('Онлайн', 265);
    for (let i = 0; i < 3; i++)
      prop('joining' + i, 'marker', mid + (i - 1) * 52, y + 102, 14, 40, 40, 9, {
        tint: swatch[i],
        delay: i * 95,
      });
    text('status', u.connection, mid, y + 156, w, 17, navy, 12);
    btn('cancel', 'Отмена', mid, y + 212, w, 49, 'cancelNet', light);
  } else if (s === 'lobby') {
    const manage = net.botSeats && net.host;
    const { y, w } = panel('Комната', manage ? 540 : 506, 375);
    const bots = net.seats.filter((q) => q.bot).length;
    const ready = net.seats.filter((q) => q.online || q.bot).length;
    btn('copy', net.code.split('').join(' '), mid, y + 94, w, 57, 'copy', blue, 27, {
      label: 'Скопировать код ' + net.code,
    });
    text('inviteHint', u.notice || 'Нажмите на код, чтобы скопировать', mid, y + 148, w, 15, navy, 12);
    if (net.signed) pair('send', ['Ссылка', 'Друзья'], ['link', 'friends'], y + 193, w, gold);
    else btn('link', 'Скопировать ссылку', mid, y + 193, w, 49, 'link', gold, 18);
    for (let i = 0; i < 6; i++) {
      const seat = net.seats[i],
        x = mid + ((i % 2) - 0.5) * (w / 2 + 6),
        yy = y + 252 + Math.floor(i / 2) * 49;
      prop('pawn' + i, 'marker', x - w / 4 + 20, yy, 13, 31, 31, 8, {
        seat: i,
        tint: seat ? swatch[i] : '#bf8855',
        look: seat ? appearance(u, i) : null,
        bot: !!seat?.bot,
        tag: 'seat' + i + !!seat + !!seat?.bot + appearance(u, i)?.key,
        delay: 35 * i,
      });
      text(
        'player' + i,
        seat ? seat.name : 'Свободно',
        x + 17,
        yy - (seat ? 9 : 0),
        w / 2 - 46,
        seat ? 17 : 14,
        seat ? navy : '#774927',
        12
      );
      if (seat)
        text(
          'who' + i,
          seat.bot
            ? 'Бот · ' + character(seat, i).title
            : !seat.online
              ? 'Нет связи'
              : i === net.me
                ? 'Это вы'
                : seat.guest
                  ? 'Гость'
                  : 'Pocket ID',
          x + 17,
          yy + 11,
          w / 2 - 46,
          13,
          green,
          12
        );
    }
    const canStart = net.host && ready > 1;
    if (manage) {
      const add = net.seats.length < 6,
        remove = bots > 0;
      btn(
        'removeBot',
        '−',
        mid - w / 2 + 32,
        y + 409,
        64,
        48,
        remove && !u.sending ? 'removeBot' : null,
        remove ? light : '#d6ad83',
        28,
        { label: 'Убрать бота' }
      );
      text('botTotal', 'Боты  ·  ' + bots, mid, y + 408, w - 146, 21, navy, 14);
      btn(
        'addBot',
        '+',
        mid + w / 2 - 32,
        y + 409,
        64,
        48,
        add && !u.sending ? 'addBot' : null,
        add ? green : '#d6ad83',
        28,
        { label: 'Добавить бота' }
      );
    } else
      text(
        'ready',
        u.sending
          ? 'Начинаем…'
          : ready < 2
            ? 'Ждём ещё одного игрока'
            : net.host
              ? 'За столом  ·  ' + net.seats.length + ' из 6'
              : 'Ведущий скоро начнёт партию',
        mid,
        y + 407,
        w,
        16,
        navy,
        12
      );
    const base = y + (manage ? 486 : 457);
    if (canStart) pair('room', ['Выйти', 'Начать'], ['depart', 'netStart'], base, w);
    else btn('depart', 'Выйти', mid, base, w, 49, 'depart', light);
  } else if (s === 'depart' || s === 'forget') {
    const { y, w } = panel(s === 'forget' ? 'Забыть комнату?' : 'Выйти из комнаты?', 254);
    text(
      'warning',
      s === 'forget'
        ? 'Вы потеряете доступ к месту.'
        : net.game?.winner < 0
          ? 'Ваше место займёт бот'
          : 'Вы покинете этот стол.',
      mid,
      y + 101,
      w,
      17,
      navy,
      12
    );
    text(
      'warning2',
      s === 'forget'
        ? 'Партия продолжится без вас.'
        : net.game?.winner < 0
          ? 'до конца партии.'
          : 'Локальная игра сохранится.',
      mid,
      y + 130,
      w,
      17,
      navy,
      12
    );
    pair('leave', ['Отмена', s === 'forget' ? 'Забыть' : 'Выйти'], ['stay', 'leaveRoom'], y + 199, w);
  } else if (s === 'setup') {
    const { y, w } = panel('За столом', 468);
    for (let j = 0; j < 2; j++) {
      const yy = y + 124 + j * 102;
      text('which' + j, j ? 'Людей за экраном' : 'Всего игроков', mid, yy - 46, w, 17, navy, 13);
      btn('less' + j, '−', mid - w / 2 + 31, yy, 62, 51, 'less' + j, light, 26);
      dice('value' + j, mid, yy, 38, null, {
        z: 14,
        cmd: 'more' + j,
        label: String(j ? u.humans : u.count),
        face: j ? u.humans : u.count,
        a: 0,
      });
      btn('more' + j, '+', mid + w / 2 - 31, yy, 62, 51, 'more' + j, light, 26);
    }
    const bots = u.count - u.humans;
    text(
      'robots',
      bots ? 'Боты за столом  ·  ' + bots : 'Передавайте экран по кругу',
      mid,
      y + 279,
      w,
      17,
      navy,
      12
    );
    for (let i = 0; i < u.count; i++) {
      const x = mid + (i - (u.count - 1) / 2) * 44;
      prop('pawn' + i, 'marker', x, y + 322, 12, 37, 37, 8, {
        seat: i,
        tint: swatch[i],
        bot: i >= u.humans,
        look: appearance(u, i),
        cmd: 'human' + i,
        label: 'Людей за экраном · ' + (i + 1),
        tag: 'pawn' + i + u.humans + appearance(u, i)?.key,
      });
    }
    text('aim', 'До 50 очков  ·  6 карт на старте', mid, y + 366, w, 15, navy, 12);
    pair('set', ['Назад', 'Кубик!'], ['menu', g && g.winner < 0 ? 'confirm' : 'start'], y + 417, w);
  } else if (s === 'molt') {
    const { y, w } = panel('Линька', 390);
    tile('molt', MOLT, mid, y + 155, 104, 'use', { z: 17 });
    const n = players[viewer].hand.length - 1;
    text('moltInfo', 'Заменить руку · ' + n + ' → ' + n, mid, y + 270, w, 18, navy, 13);

    for (const confirm of [false, true]) {
      btn(
        confirm ? 'acceptMolt' : 'cancelMolt',
        '',
        mid + ((confirm ? 1 : -1) * (w + 12)) / 4,
        y + 335,
        (w - 12) / 2,
        50,
        confirm ? 'use' : 'play',
        confirm ? green : light,
        17,
        { label: confirm ? 'Заменить' : 'Отмена', mark: confirm ? 'check' : 'cross' }
      );
    }
  } else if (s === 'confirm' || s === 'burn') {
    const burn = s === 'burn',
      { y, w } = panel(burn ? 'Взорвать банк?' : 'Начать заново?', 248);
    text(
      'warning',
      burn ? 'Все ' + fmt(g.bank) + ' очк. сгорят.' : 'Текущая партия и её счёт',
      mid,
      y + 98,
      w,
      18,
      navy,
      12
    );
    text('warning2', burn ? 'Карты уйдут в отбой.' : 'будут потеряны.', mid, y + 126, w, 18, navy, 12);
    pair(
      'confirm',
      ['Отмена', burn ? 'Взорвать' : 'Начать'],
      burn ? ['play', 'use'] : ['setup', 'start'],
      y + 197,
      w
    );
  } else if (s === 'roll') {
    const { y, w } = panel('Кто начинает?', 416, Math.min(W - 22, 490));
    const count = g.players.length,
      cols = count <= 3 ? count : 3,
      dx = Math.min(110, w / cols);
    g.players.forEach((q, i) => {
      const x = mid + ((i % cols) - (Math.min(cols, count - cols * Math.floor(i / cols)) - 1) / 2) * dx;
      const yy = y + (count < 4 ? 172 : 113) + Math.floor(i / cols) * 110;
      dice('roll' + i, x, yy, 48, u.rolls[i], {
        cmd: u.rolling ? 'skip' : 'begin',
        label: 'Кубик · ' + q.name,
        z: 14,
        base: 11,
        delay: i * 52,
      });
      text('who' + i, q.name + (u.rolling ? '' : '  ' + g.rolls[i]), x, yy + 43, dx - 4, 16, navy, 12);
    });
    const first = g.rolls.indexOf(Math.max(...g.rolls));
    text(
      'first',
      u.rolling ? 'Бросаем кубик…' : 'Первый ход · ' + g.players[first].name,
      mid,
      y + 311,
      w,
      20,
      navy,
      12
    );
    btn(
      'deal',
      u.rolling ? 'Пропустить' : 'Раздать карты',
      mid,
      y + 364,
      w,
      52,
      u.rolling ? 'skip' : 'begin',
      red,
      20
    );
  } else if (s === 'pass') {
    const rest = u.interrupt == null && g.passed.includes(u.justPassed) && !players[u.justPassed].bot;
    const { y, w } = panel('Передайте экран', rest ? 463 : 366);
    if (rest) {
      text('dreamName', players[u.justPassed].name + ' · до конца банка', mid, y + 366, w, 16, navy, 13);
      chip('afterPass0', mid - w * 0.31, y + 410, 53, 14, false, {
        cmd: 'dreamBet' + u.justPassed,
        label: 'Ставки',
      });
      prop('afterPass1', 'pole', mid + w * 0.16, y + 414, 17, 140, 44, 1, {
        cmd: 'dreamFish' + u.justPassed,
        label: 'Рыбалка',
        pitch: 0.16,
      });
    }
    for (let i = -1; i <= 1; i++)
      tile('secret' + i, -1, mid + i * 42, y + 133, 75, 'play', {
        label: 'Открыть руку',
        a: i * 0.18,
        d: 2,
        z: 17 + i * 2,
        base: 11,
      });
    text('name', players[viewer].name, mid, y + 222, w, 29, navy, 12);
    text('private', 'Остальные могут отвернуться', mid, y + 258, w, 16, navy, 12);
    btn('reveal', 'Открыть руку', mid, y + 312, w, 52, 'play', red, 20);
  } else if (s === 'play') {
    gameplay();
  } else if (s === 'pause' || s === 'settings' || s === 'win') {
    const win = s === 'win',
      pause = s === 'pause';
    const { y, w } = panel(
      win
        ? 'Победа · ' + g.players[g.winner].name
        : pause
          ? net
            ? 'Онлайн  ·  ' + net.code
            : 'Пауза'
          : 'Настройки',
      win ? 470 - 26 * (6 - g.players.length) : 427
    );
    if (win) {
      const scores = g.players.slice().sort((a, b) => b.score - a.score);
      scores.forEach((q, i) => {
        const yy = y + 88 + i * 33;
        text('rank' + i, i + 1 + '.  ' + q.name, mid - 65, yy, 138, 19, navy, 12);
        text('score' + i, fmt(q.score), mid + 109, yy, 66, 20, navy, 12);
      });
      const winner = appearance(u, g.winner);
      prop('champion', 'friend', mid + 41, y + 164, 24, 140, 140, 0, {
        seat: 7,
        look: winner,
        mini: true,
        scale: 0.345,
        pitch: -1.15,
        cmd: 'dance',
        label: 'Танец победителя',
        tag: 'dance' + winner.key,
      });
      const offset = 26 * (6 - scores.length);
      for (let j = 0; j < 9; j++) {
        const z = 12 + (j % 2) * 6;
        chip('prize' + j, mid + (j - 4) * 32, y + 291 - offset - (j % 2) * 6, 36, z, false, {
          base: 11,
          a: j * 0.47,
          delay: 55 * j,
          from: { x: mid + (j - 4) * 32, y: y + 215 - offset, z: z + 118, k: 0.94 },
        });
      }
      btn(
        'rematch',
        net ? 'В комнату' : 'Ещё партию',
        mid,
        y + 345 - offset,
        w,
        51,
        net ? 'rematch' : 'start',
        red,
        20
      );
      pair(
        'leave',
        ['В меню', 'Pocket Works'],
        [net ? 'leaveRoom' : 'menu', 'exit'],
        y + 411 - offset,
        w,
        light
      );
    } else {
      const lines = pause
        ? [
            ['Продолжить', 'play'],
            ['Блокнот', 'help'],
            ['Настройки', 'settings'],
            net ? ['Выйти из комнаты', 'depart'] : ['В меню', 'menu'],
            ['Pocket Works', 'exit'],
          ]
        : [
            ['Эффекты  ·  ' + (u.settings.sound ? 'вкл' : 'выкл'), 'sound'],
            ['Музыка  ·  ' + (u.settings.music ? 'вкл' : 'выкл'), 'music'],
            net
              ? ['К партии онлайн', 'play']
              : ['Боты  ·  ' + (u.settings.fast ? 'быстро' : 'обычно'), 'speed'],
            ['Мастерская Pocket Works', 'workshop'],
            ['Назад', 'return'],
          ];
      lines.forEach(([label, cmd], i) => {
        const yy = y + 104 + i * 66;
        if (['sound', 'music', 'speed'].includes(cmd)) {
          const on = u.settings[cmd === 'speed' ? 'fast' : cmd];
          prop('switch' + cmd, 'switch', mid + 86, yy, 18, 103, 49, 10, { cmd, label, on });
          text('option' + i, label, mid - 60, yy, 155, 17, navy, 14);
        } else if (cmd === 'help') {
          pocketBook(mid - 80, yy, 18, 42);
          text('option' + i, label, mid + 26, yy, 131, 19, navy, 14);
          list.at(-1).cmd = cmd;
          list.at(-1).label = label;
        } else btn('option' + i, label, mid, yy, w, 50, cmd, pause && !i ? red : i === 4 ? light : white, 18);
      });
    }
  } else if (s === 'help') {
    const pages = chapters(net, g, u.count),
      page = pages[u.page],
      group = pages.filter((p) => p.tab === page.tab);
    const w = Math.min(W - 20, 418),
      h = 546,
      y = cy - h / 2,
      x = mid + 10,
      inner = w - 44;
    prop('board', 'notebook', mid, cy, 0, w, h, 14, { open: true, tag: 'book' });
    const opt = { z: 19, d: 7, r: 9, base: 19 };
    tabs.forEach((title, i) => {
      const active = page.tab === i;
      const xx = x + ((i - 2) * inner) / 5;
      const tint = active
        ? tabColors[i]
        : ['#98ded0', '#ffbca8', '#dac0fd', '#acdafa', album.fresh ? gold : '#ffc2cc'][i];
      put(
        'bookmark' + i,
        xx,
        y + (active ? 38 : 42),
        inner / 5 - 3,
        45,
        (c, w, h) => key(c, w, h, title, tint, 15, active ? white : navy),
        {
          ...opt,
          kind: 'key',
          edge: tabColors[i],
          top: tint,
          tag: 'tab' + i + active + tint,
          cmd: 'chapter' + i,
          label: title,
        }
      );
    });
    put(
      'leaf' + page.key,
      x,
      cy + 1,
      inner,
      404,
      (c, w, h) => printPage(c, w, h, page, group.indexOf(page), group.length, u.bookFocus, u.bookTier),
      {
        kind: 'leaf',
        z: 21,
        d: 1.6,
        r: 6,
        edge: '#f1d594',
        tag: page.key + '-' + page.title + '-' + g?.arcade + '-' + u.bookFocus + '-' + u.bookTier,
        label: pageText(page),
      }
    );
    if (page.key === 'wardrobe') {
      const pick =
        u.fitting ??
        Math.max(
          0,
          pikoAchievements.findIndex((a) => a.id === u.latest)
        );
      const a = pikoAchievements[pick],
        owned = u.profile?.owned;
      const look = { ...appearance(u, viewer), [a.slot]: a.item };
      prop('mannequin', 'friend', x, cy + 7, 29, 140, 140, 0, {
        mini: true,
        seat: 9,
        look,
        scale: 0.565,
        pitch: -1.05,
        tag: 'fitting' + pick + '-' + look.key,
        cmd: 'wave9',
        label: 'Примерить · ' + a.reward,
      });
      text('reward', a.reward, x, cy + 21, inner - 8, 20, navy, 26);
      text('task', a.detail, x, cy + 47, inner - 12, 16, navy, 26);
      pikoAchievements.forEach((prize, i) => {
        const earned = owned?.includes(prize.id);
        btn(
          'try' + i,
          earned ? '✓' : String(i + 1),
          x + (i - 2) * inner * 0.184,
          cy + 90,
          inner * 0.158,
          41,
          'tryOn' + i,
          i === pick ? gold : earned ? green : light,
          17,
          { ...opt, z: 26, base: 23, label: prize.name + ' · ' + prize.reward }
        );
      });
      text(
        'earned',
        owned?.includes(a.id)
          ? 'В гардеробе  ✓'
          : owned
            ? 'Ещё не получено'
            : u.profile
              ? 'Профиль недоступен'
              : 'Для наград нужен Pocket ID',
        x,
        cy + 133,
        inner,
        17,
        owned?.includes(a.id) ? green : '#903658',
        24
      );
      text('wardrobeHint', 'Профиль → Коллекция → Пико', x, cy + 158, inner - 15, 15, navy, 24);
    } else if (page.key === 'album') {
      const pick = u.sample ?? album.skin,
        owns = unlocked(album, pick);
      backs.forEach(([name, goal], i) => {
        const xx = x + ((i % 3) - 1) * inner * 0.29,
          yy = cy - 92 + Math.floor(i / 3) * 109;
        const selected = pick === i;
        const size = selected ? 67 : 56;
        const free = unlocked(album, i);
        put('swatch' + i, xx, yy, size, size * 1.4, (c) => card(c, -1, i), {
          kind: 'card',
          reverse,
          tw: 200,
          th: 280,
          ratio: 1.3,
          d: 3,
          r: 5,
          edge: selected ? '#ffbd2b' : '#ceb898',
          a: selected ? -0.09 : 0,
          z: selected ? 32 : 25,
          cmd: 'sample' + i,
          label: name + ' · ' + goal,
          tag: 'swatch' + i + selected,
        });
        if (!free || album.skin === i)
          text('lock' + i, free ? '✓' : '●', xx + size * 0.64, yy + 24, 20, 18, free ? green : '#b78f6b', 34);
      });
      text('printName', backs[pick][0], x, cy + 87, inner, 21, navy, 24);
      text('goal', backs[pick][1], x, cy + 111, inner - 5, 16, owns ? green : navy, 24);
      if (owns && album.skin !== pick)
        btn('wear', 'Надеть', x, cy + 151, inner - 44, 43, 'wear', green, 18, { ...opt, z: 26, base: 24 });
      else
        text(
          'status',
          owns ? 'На колоде' : 'Пока закрыто',
          x,
          cy + 151,
          inner - 16,
          19,
          owns ? green : '#903658',
          24
        );
    } else if (page.key === 'whale') {
      prop('whale', 'whale', x, cy - 35, 27, 84, 73, 0, {
        scale: 1.86,
        royal: album.record >= 90,
        tag: 'plush' + (album.record >= 90),
        cmd: 'whale',
        label: 'Плюх',
      });
      text('record', 'Рекорд за банк  ·  ' + album.record, x, cy + 46, inner - 6, 21, navy, 24);
      text(
        'petRule',
        '10 рыбок — китёнок на столе',
        x,
        cy + 78,
        inner - 6,
        16,
        album.record >= 10 ? green : navy,
        24
      );
      text(
        'crownRule',
        '90 рыбок — золотая корона',
        x,
        cy + 101,
        inner - 6,
        16,
        album.record >= 90 ? green : navy,
        24
      );
      if (album.record >= 10)
        btn(
          'companion',
          album.companion ? 'Отпустить в бухту' : 'Вернуть на стол',
          x,
          cy + 151,
          inner - 44,
          43,
          'companion',
          green,
          17,
          { ...opt, z: 26, base: 24 }
        );
      else text('invite', 'Поймайте 10 рыбок за один банк', x, cy + 150, inner, 16, green, 24);
    }
    const yy = y + h - 36;
    btn('prev', '‹', x - inner / 2 + 31, yy, 62, 45, 'prev', gold, 30, opt);
    btn('next', '›', x + inner / 2 - 31, yy, 62, 45, 'next', gold, 30, opt);
    btn('close', 'Закрыть', x, yy, inner - 140, 45, 'return', green, 18, opt);
  } else if (s === 'history') {
    const lines = g.log.slice(u.page * 10, u.page * 10 + 10).map(eventText);
    const short = Math.max(0, 9 - lines.length) * 26;
    const { y, w } = panel('Ходы за столом', 508 - short, 417);
    if (!lines.length) lines.push('Здесь появятся ходы игроков.');
    lines.forEach((line, i) => text('line' + i, line, mid, y + 88 + i * 29, w - 6, 16, navy, 13));
    const n = Math.ceil(g.log.length / 10);
    if (n > 1) pager(n, u.page, y + 395 - short, w);
    btn('close', 'Назад', mid, y + 457 - short, w, 51, 'play', light);
  } else if (['pearl', 'inspect', 'give', 'search', 'target'].includes(s)) {
    // Keep the same card identities and touch the objects at their source.
    view.direct = true;
    const targets = s === 'target',
      market = s === 'pearl',
      audit = s === 'inspect',
      search = s === 'search';
    const pile = audit
      ? g.pot.slice(-(g.lastSize || 2))
      : market
        ? g.market
        : targets
          ? []
          : (search
              ? g.deck.length
                ? g.deck
                : g.discard
              : players[viewer].hand.filter((id) => id !== u.selected[0])
            )
              .slice()
              .sort((a, b) => a - b);
    const page = search || s === 'give' ? u.page : 0;
    const cards = pile.slice(8 * page, 8 * page + 8);
    const cols = search || s === 'give' ? 4 : audit && cards.length === 4 && !wide ? 2 : cards.length;
    const rows = targets ? 0 : Math.ceil(cards.length / cols);
    const x = targets
      ? 0
      : market
        ? wide
          ? -139 - spread * 52
          : 12
        : audit
          ? wide
            ? 162 + spread * 34
            : -10
          : search
            ? wide
              ? -239
              : -50
            : 0;
    const y = targets
      ? wide
        ? 305
        : 405
      : audit
        ? wide
          ? 54
          : 155
        : market
          ? wide
            ? 76
            : g.bank
              ? 25
              : 78
          : search
            ? 25
            : -145;
    const distance = targets ? 765 : 609;
    const zone = targets ? Math.min(band + 105, seats * step + 108) : Math.max(248, cols * 89 + 60);
    const height = targets ? 302 : rows * 137 + 131;
    const z = targets ? 65 : rows > 1 ? 199 : 164;
    Object.assign(view, {
      cx: x,
      center: y,
      aim: z,
      d: distance,
      tilt: targets ? 1.04 : 0.64,
      f: distance * Math.min(W / zone, H / height),
      yaw: 0,
    });
    gameplay();
    const old = new Map(list.map((o) => [o.id, o]));
    for (const o of list) {
      o.cmd = null;
      o.drag = false;
    }
    if (targets) {
      for (const [i, q] of players.entries()) {
        if (i === viewer || g.passed.includes(i) || !q.hand.length) continue;
        for (const id of ['friend' + i, 'seat' + i]) {
          const piece = old.get(id);
          if (!piece) continue;
          piece.cmd = 'target' + i;
          piece.label = 'Выбрать · ' + q.name;
        }
      }
    } else {
      // An expanding pair of brass rails holds the actual cards above the hand.
      for (let row = 0; row < rows; row++) {
        const offset = ((rows - 1) / 2 - row) * 121 - 54;
        bar(
          'display' + row,
          x,
          y + offset * 0.815 - 2,
          z + offset * 0.58 - 6,
          cols * 86,
          14,
          8,
          '#8f401e',
          '#ffa630'
        );
      }
      cards.forEach((id, j) => {
        const width = 78;
        const src = old.get('card' + id);
        const col = (j % cols) - (Math.min(cols, cards.length - Math.floor(j / cols) * cols) - 1) / 2;
        const dy = ((rows - 1) / 2 - Math.floor(j / cols)) * 121;
        const cmd = market ? 'dive' + id : audit ? 'play' : 'choice' + id;
        if (src) list.splice(list.indexOf(src), 1);
        tile('card' + id, id, x + col * 86, y + dy * 0.815, width, cmd, {
          z: z + dy * 0.58,
          pitch: 0.63,
          a: 0.018 * col,
          delay: j * 21,
          from: { x: old.get('stock')?.x ?? x, y: old.get('stock')?.y ?? y, z: 32, k: 0.8 },
          flip: search,
          label: audit ? 'Вернуться · ' + title(id) : title(id),
        });
      });
    }
    const above = targets ? 0 : rows * 60 + 23;
    if (!targets)
      sign(
        'headline',
        [
          audit
            ? players[g.owner].name + ' · +' + fmt(match(pile).value)
            : market
              ? 'За жемчужину'
              : search
                ? 'Из колоды'
                : 'Что отдать?',
        ],
        x,
        y + above * 0.815,
        z + above * 0.58,
        203,
        33,
        16,
        { pitch: 0.64 }
      );
    const depth = targets ? 103 : rows * 60 + 27;
    const line = targets ? y - 131 : y - depth * 0.815;
    const base = targets ? 75 : z - depth * 0.58;
    btn(
      'close',
      targets ? 'Отмена' : audit ? '‹ Стол' : 'Отмена',
      x,
      line,
      targets ? 126 : 102,
      39,
      'play',
      light,
      17,
      { pitch: targets ? 1 : 0.64, z: base }
    );
    if (pile.length > 8)
      for (const dir of [-1, 1]) {
        const cmd = dir < 0 ? 'prev' : 'next';
        btn(cmd, dir < 0 ? '‹' : '›', x + dir * 103, line, 64, 42, cmd, gold, 24, { z: base, pitch: 0.64 });
      }
  } else if (s === 'wallet') {
    const q = players[u.purse],
      amount = q.score;
    const { y, w } = panel(q.bot ? q.name + ' · ' + character(q, u.purse).title : q.name, 452, 405);
    text('balance', fmt(amount) + ' / 50', mid, y + 85, w, 24, navy, 13);
    const n = Math.ceil(amount / 2);
    const columns = Math.max(10, Math.ceil(n / 5)),
      step = Math.min(31, w / columns);
    for (let i = 0; i < n; i++) {
      chip(
        'saving' + i,
        mid + ((i % columns) - (Math.min(columns, n) - 1) / 2) * step,
        y + 127 + 31 * Math.floor(i / columns),
        step * 0.94,
        14,
        i === n - 1 ? (amount % 2) / 2 : 0,
        { cmd: 'flipCoin', label: 'Подбросить', delay: i * 9 }
      );
    }
    const count = q.hand.length;
    for (let i = 0; i < count; i++) {
      const dx = (i - (count - 1) / 2) * Math.min(31, (w - 48) / Math.max(1, count - 1));
      tile('sleeve' + i, -1, mid + dx, y + 313 + dx * dx * 0.00065, 45, null, {
        kind: 'card',
        ratio: 0.55,
        z: 14 + 2 * i,
        a: dx * 0.002,
      });
    }
    text('number', 'Карт · ' + count, mid, y + 367, w, 17, navy, 13);

    if (!net && u.humans > 1 && !q.bot && u.purse !== g.turn && g.passed.includes(u.purse))
      pair('sleep', ['К столу', 'Казино'], ['play', 'casinoSeat' + u.purse], y + 412, w, gold);
    else if (
      !net &&
      u.interrupt == null &&
      u.purse !== g.turn &&
      !q.bot &&
      u.humans > 1 &&
      !g.passed.includes(u.purse)
    ) {
      for (const [i, label] of ['Назад', 'Казино', 'Карты'].entries())
        btn(
          'seat' + i,
          label,
          mid + ((i - 1) * w) / 3,
          y + 412,
          w / 3 - 5,
          42,
          ['play', 'casinoSeat' + u.purse, 'interrupt' + u.purse][i],
          i === 1 ? gold : white,
          15
        );
    } else btn('close', 'К столу', mid, y + 412, w, 42, 'play', green);
  } else if (s === 'journal') {
    const you = players[viewer],
      look = appearance(u, viewer);
    const { y, w } = panel(look?.nick || you.name, 464, 409);
    prop('miniature', 'friend', mid + 68, y + 153, 24, 140, 140, 0, {
      mini: true,
      seat: viewer,
      look,
      scale: 0.51,
      pitch: -0.94,
      tag: 'mini' + viewer + look?.key,
      cmd: 'wave' + viewer,
      label: 'Помахать лапой',
    });
    prop('portrait', 'marker', mid - 57, y + 107, 24, 38, 38, 9, {
      seat: viewer,
      scale: 2.3,
      tint: swatch[viewer],
      look,
      tag: 'picture' + viewer + look?.key,
    });
    text('personal', 'Мои обмены и кражи', mid, y + 183, w, 19, navy, 13);
    const lines = you.receipts?.length
      ? you.receipts.map(eventText)
      : ['У вас пока никто не забирал карты.', 'Здесь будут видны и полученные карты.'];
    lines.forEach((str, i) => text('receipt' + i, str, mid, y + 213 + i * 29, w, 16, navy, 13));
    pair('journal', ['К столу', 'Все ходы'], ['play', 'history'], y + 413, w, green);
  } else if (s === 'shop' && g.casino) {
    machines(u.casinoSeat ?? viewer);
  } else if (s === 'bets') {
    const seat = u.casinoSeat,
      mine = players[seat],
      d = mine.dream || {};
    const locked = d.bet != null;
    const picked = d.bet ?? u.guess;
    view.ticket = picked;
    const { y, w } = panel(
      locked ? 'Ставка принята' : picked == null ? 'Кто возьмёт банк?' : 'Ваша ставка',
      556,
      408
    );
    const bank = g.bank ? 'Банк ' + fmt(g.bank) + '  ·  ' + players[g.owner].name : 'Следующий банк';
    pocketBook(mid + w / 2 - 19, y + 94, 19, 35);
    let hint = bank;
    if (g.arcade && picked != null && !g.passed.includes(picked)) {
      if (locked ? d.self : picked === seat) hint = 'Свой Замок — возврат ставки';
      else if (
        locked
          ? d.closeAt === g.pot.length
          : picked === g.owner && !g.passed.includes(seat) && players.length - g.passed.length === 2
      )
        hint = 'Пас сейчас — возврат ставки';
    }
    text('betInfo', hint, mid - 12, y + 94, w - 60, 18, white, 15);
    const targetsIndex = (i) => players.slice(0, i).filter((_, j) => !g.passed.includes(j)).length;
    function face(i, x, yy, size, cmd) {
      const look = appearance(u, i);
      prop('bettor' + i, 'marker', x, yy, 23, size, size, 8, {
        seat: i,
        w: 44,
        h: 44,
        look,
        tint: swatch[i],
        scale: size / 44,
        tag: 'b' + i + look?.key + size,
        ticketRow: cmd ? targetsIndex(i) : null,
        cmd,
        label: players[i].name,
      });
    }
    const exitTicket = () => {
      if (g.passed.includes(seat))
        pair('leaveBet', ['К столу', 'Рыбалка'], ['exitCasino', 'fish'], y + 501, w, blue);
      else btn('close', 'Назад', mid, y + 501, w, 48, 'backCasino', green);
    };
    if (!g.wagers || (locked && !d.stake)) {
      text(
        'legacy',
        locked ? 'Прогноз · ' + players[d.bet].name : 'Ставки за монеты — в новой комнате',
        mid,
        y + 275,
        w,
        18,
        white,
        14
      );
      exitTicket();
    } else if (picked == null) {
      const targets = players.map((q, i) => i).filter((i) => !g.passed.includes(i));
      targets.forEach((i, j) => {
        const cols = targets.length > 4 ? 3 : 2;
        const rows = Math.ceil(targets.length / cols);
        const x =
          mid +
          (((j % cols) - (Math.min(cols, targets.length - Math.floor(j / cols) * cols) - 1) / 2) * w) / cols;
        const yy = y + 235 + (Math.floor(j / cols) - (rows - 1) / 2) * 149;
        const cmd = 'guess' + i;
        const name = players[i].name + (i === seat ? ' · я' : '');
        const rate = rateText(quote(g, seat, i).odds);
        face(i, x, yy, rows === 1 ? 103 : 78, cmd);
        sign('rate' + i, [name, rate], x, yy + (rows === 1 ? 86 : 67), 20, w / cols - 8, 49, 17, {
          cmd,
          label: name + ' ' + rate,
          color: i === g.owner ? green : blue,
          fg: white,
          small: gold,
          ticketRow: j,
          d: 4,
        });
      });
      text(
        'wallet',
        u.notice ||
          'У вас  ' + fmt(mine.score) + (mine.score < 2 ? '   ·   минимум 1' : '   ·   одна ставка на банк'),
        mid,
        y + 441,
        w,
        17,
        white,
        13
      );
      exitTicket();
    } else {
      const offer = locked ? d : quote(g, seat, picked);
      const stake = locked ? d.stake : u.stake;
      const amount = stake * 2;
      const payout = amount * offer.odds;
      const enough = mine.score >= amount;
      const player = players[picked].name + (picked === seat ? '  ·  я' : '');
      put('stub', mid, y + 152, w, 70, ticket, {
        kind: 'key',
        r: 12,
        z: 13,
        d: 6,
        top: gold,
        edge: '#864022',
      });
      if (locked)
        prop('escrow', 'platter', mid, y + 274, 10, Math.min(305, w - 6), 91, 6, { tint: '#136961' });
      face(
        picked,
        locked ? mid - 99 : mid - w / 2 + 39,
        y + (locked ? 274 : 152),
        64,
        locked ? null : 'reselect'
      );
      text('selection', player, mid - (locked ? 45 : 10), y + 152, w - (locked ? 110 : 172), 20, navy, 22);
      sign('rate', [rateText(offer.odds)], mid + w / 2 - 55, y + 152, 20, 87, 43, 19, {
        color: blue,
        fg: gold,
      });
      const money = fmt(mine.score);
      text(
        'wallet',
        locked
          ? 'Осталось  ' + money
          : 'У вас  ' + money + (enough ? '   →   ' + fmt(mine.score - amount) : '   ·   минимум 1'),
        mid,
        y + 207,
        w,
        17,
        white,
        14
      );
      const max = locked ? stake : Math.min(offer.limit, Math.floor(mine.score / 2));
      const cx = mid - (locked ? 1 : 30),
        yy = y + 265;
      if (!locked) {
        for (const side of [-1, 1]) {
          const more = side > 0;
          const enabled = more ? stake < max : stake > 1;
          const cmd = more ? 'stakeMore' : 'stakeLess';
          btn(
            cmd,
            more ? '+' : '−',
            mid + side * (w / 2 - 33),
            yy,
            61,
            59,
            enabled ? cmd : null,
            enabled ? gold : '#8da89e',
            32,
            { label: more ? 'Прибавить монету' : 'Убрать монету' }
          );
        }
        const picks = [1, 2, 5].filter((n) => n < max);
        if (max > 0) picks.push(max);
        const step = Math.min(105, w / picks.length);
        picks.forEach((n, j) => {
          const x = mid + (j - (picks.length - 1) / 2) * step;
          prop('quick' + n, 'poker', x, y + 335, 19, 50, 50, 6, {
            chips: n,
            active: stake === n,
            tag: 'poker' + n + (stake === n),
            cmd: 'stake' + n,
            label: 'Ставка ' + n,
          });
        });
      }
      const stackY = locked ? y + 280 : yy + 12;
      const diam = locked ? 51 : 42;
      const count = enough || locked ? stake : 0;
      for (let j = 0; j < count; j++) {
        const col = count > 5 ? Math.floor(j / 5) : 0;
        const dx = count > 5 ? (col - 0.5) * diam : 0;
        chip(
          'wager' + j,
          cx + dx,
          stackY - (j % 5) * 3,
          diam,
          (locked ? 22 : 18) + (j % 5) * diam * 0.148,
          false,
          {
            delay: j * (locked ? 37 : 22),
            stakeCoin: true,
            stakeTarget: !locked && enough,
            cmd: !locked && enough && j === count - 1 ? 'placeBet' : null,
            label: 'Поставить ' + stake + ' · ' + player,
            booked: locked,
            from: { x: mid + w * 0.25, y: y + 209, z: 85, scale: 0.55 },
            ms: locked ? 570 : 395,
          }
        );
      }
      text(
        'stakeTotal',
        String(stake),
        mid + (locked ? 99 : 42),
        locked ? y + 274 : yy,
        65,
        39,
        gold,
        locked ? 26 : 18
      );
      if (locked) text('debited', 'Списано  −' + stake, mid, y + 333, w, 18, white, 14);
      else if (!max) text('emptyWallet', 'Сначала заработайте монету', mid, y + 331, w, 17, white, 14);
      const out = g.passed.includes(picked);
      sign(
        'possible',
        out
          ? ['Игрок спасовал', 'Возврат, если банк сгорит']
          : ['Выплата  ' + fmt(payout), 'Прибыль  +' + fmt(payout - amount) + '     ·     Риск  −' + stake],
        mid,
        y + 411,
        14,
        w,
        84,
        23,
        { fg: gold, color: out ? '#672942' : '#203357', small: white, trim: '#ffbd53' }
      );
      if (locked) exitTicket();
      else if (enough)
        pair(
          'betAction',
          ['Назад', u.sending ? '•••' : 'Поставить ' + stake],
          ['reselect', 'placeBet'],
          y + 501,
          w,
          red
        );
      else btn('backBet', 'Назад', mid, y + 501, w, 48, 'reselect', green);
    }
  } else if (s === 'fish') {
    const seat = u.casinoSeat,
      d = players[seat].dream || {};
    const state = u.biteState,
      look = appearance(u, seat),
      pitch = wide ? 0.87 : 0.965;
    prop('angler', 'friend', 0, shore + 65, 0, 140, 140, 0, {
      seat,
      look,
      scale: 0.8,
      tag: 'seat' + look.key,
      a: 0,
      ms: 650,
    });
    const f = H * (wide ? 0.94 : 0.746),
      d0 = 312 / Math.cos(pitch);
    const half = Math.min(194, ((W / 2) * 233) / f);
    Object.assign(view, {
      tilt: pitch,
      yaw: Math.PI,
      f,
      d: d0,
      center: shore - Math.sin(pitch) * d0,
      aim: -175,
      look,
      eye: true,
    });
    const cmd = state === 'wait' || state === 'bite' ? 'hook' : 'cast';
    const label =
      state === 'bite'
        ? 'Подсечь!'
        : state === 'wait'
          ? 'Ждём клёва'
          : state === 'idle'
            ? 'Забросить'
            : 'Ещё заброс';
    prop('cast', 'pond', 0, shore, 0, 1, 1, 0, {
      state,
      look,
      half,
      cmd,
      label,
      tag: look.key + ':pond',
      yaw: Math.PI,
      fish: d.fish,
      count: d.count || 0,
      catch: d.catch,
      seq: d.seq,
      aim: u.castPoint,
      basket: d.basket,
      species: d.basket?.species || 0,
      school: (d.count || 0) % 6,
    });
    // These plates are nailed to the jetty, in front of the bucket and rod.
    const slope = (0.423 * H) / f,
      dep = 198 / (Math.cos(pitch) + slope * Math.sin(pitch));
    const y = shore - dep * (Math.sin(pitch) - slope * Math.cos(pitch));
    const k = (dep / f) * (wide ? 1.19 : 1);
    for (const [i, cmd, label] of [
      [-1, 'exitCasino', '‹ Стол'],
      [1, 'bets', 'Ставки'],
    ]) {
      const w = Math.min(105, W * 0.25);
      btn(
        'fishExit' + i,
        label,
        (-i * w * 0.54 - (wide ? 0 : 21)) * k,
        y,
        w,
        43,
        cmd,
        i < 0 ? white : gold,
        18,
        { base: 0, z: -65, yaw: Math.PI, pitch: 0.4, scale: k, d: 4 }
      );
    }
  } else if (s === 'shop' || s === 'buy') {
    const { y, w } = panel('', 528, 396);
    prop('stripes', 'awning', mid, y + 16, 28, w + 40, 34, 7);

    merchant(y);
    sign('counter', ['Лавка чудес'], mid + 48, y + 56, 16, w * 0.58, 35, 20, { fg: light });
    const status = g.bought ? 'Продано' : !g.drawn && canTake(g) ? 'Сначала ход' : fmt(p.score) + ' / 50';
    text('balance', u.notice || status, mid + 48, y + 91, w * 0.55, 18, navy, 12);
    bar('till', mid, y + 112, 12, w, 11, 12, '#8a4027', '#eea555');
    if (s === 'shop') {
      for (let k = 4; k < 8; k++) {
        const x = mid + ((k % 2 ? 1 : -1) * w) / 4,
          yy = y + 179 + 170 * Math.floor((k - 4) / 2);
        const afford = p.score >= price[k] && !g.bought && (g.drawn || !canTake(g));
        const action = afford ? 'buy' + k : 'cost' + k;
        if (k % 2 === 0) bar('shelf' + k, mid, yy + 59, 12, w, 9, 9, '#9c522b', '#fcac4f');
        tile('store' + k, 111 + k - 4, x, yy + 7, 72, action, {
          z: 20,
          base: 11,
          pitch: 0.13,
          a: k % 2 ? 0.055 : -0.055,
        });

        chip('price' + k, x - w / 4 + 22, yy + 96, 29, 15, false, { cmd: action, label: powers[k] });
        btn(
          'buy' + k,
          powers[k] + ' · ' + fmt(price[k]),
          x + 17,
          yy + 96,
          w / 2 - 48,
          37,
          action,
          afford ? gold : light,
          16,
          { label: 'Купить ' + powers[k] + ' за ' + fmt(price[k]) }
        );
      }
      btn('close', 'К столу', mid, y + 488, w, 42, 'play', green);
    } else {
      const total = price[u.k] / 2;
      tile('store' + u.k, 111 + u.k - 4, mid, y + 222, 122, null, { z: 21, base: 11, pitch: 0.062 });
      bar('shelf', mid, y + 313, 12, w, 11, 10, '#934b2b', '#fcad4f');

      for (let i = 0; i < total; i++) {
        chip('pay' + i, mid + 39 * (i - (total - 1) * 0.5), y + 383, 36, 16, false, {
          delay: 55 * i,
          from: { x: mid + 43, y: y + 94, z: 46, k: 0.5 },
        });
      }
      text('newscore', fmt(p.score) + '   →   ' + fmt(p.score - price[u.k]), mid, y + 425, w, 21, navy, 12);
      pair('buyConfirm', ['Отмена', 'Купить за ' + fmt(price[u.k])], ['shop', 'purchase'], y + 479, w);
    }
  }
  if (s === 'bets')
    prop('gull', 'gull', mid - 143, cy - 286, 29, 60, 56, 0, {
      cmd: 'greetGull',
      label: 'Позвать чайку',
      booked: players[u.casinoSeat ?? viewer]?.dream?.bet != null,
    });
  if (!hero && !play && s !== 'fish' && !view.cashier && !view.direct) {
    const tray = list.find((o) => o.id === 'board');
    const notes = ['help', 'journal', 'history'].includes(s);
    const tableBook = live && notes && u.returnTo !== 'shop' && u.returnTo !== 'bets';
    const cashier = s === 'bets' || (notes && live && ['shop', 'bets'].includes(u.returnTo));
    const rail = live && ['pass', 'pause', 'settings', 'depart'].includes(s);
    const who = s === 'wallet' ? list.find((o) => o.id === 'friend' + u.purse) : null;
    const tilt = s === 'roll' ? 0 : notes ? 0.34 : cashier ? 0.37 : 0.41;
    const k = cashier ? 0.404 : notes ? (live ? 0.45 : 0.54) : s === 'wallet' ? 0.51 : live ? 0.59 : 0.78;
    const x = cashier
      ? street.x
      : tableBook
        ? wide
          ? -299
          : 66
        : who
          ? who.x
          : rail
            ? wide
              ? -93
              : 0
            : wide && !live
              ? 129
              : 0;
    const y0 = cashier
      ? street.y - 33
      : tableBook
        ? wide
          ? -61
          : -172
        : who
          ? who.y - 163
          : rail
            ? -144
            : live
              ? -96
              : -92;
    const lift = live ? (cashier ? 57 : rail ? 105 : 104) : 0;
    const z0 = lift + (tray.h * 0.5 * Math.sin(tilt) + 8) * k;
    const distance = 1010 * k;
    const cover = Math.min((W - 34) / tray.w, (H - 49) / tray.h);
    Object.assign(view, {
      tilt: tilt + 0.35,
      d: distance,
      f: 1010 * cover,
      center: y0,
      cx: x,
      aim: z0 + 15 * k,
      yaw: s === 'help' ? -0.024 : cashier ? 0 : -0.042,
    });
    view.buttons = {
      x,
      y: y0,
      z: z0,
      pitch: tilt,
      k,
      source: cashier
        ? 'stallSlot'
        : s === 'wallet'
          ? 'money' + u.purse
          : notes
            ? 'notebook'
            : s === 'roll'
              ? 'cube'
              : s === 'setup' || s === 'online'
                ? 'primary'
                : rail
                  ? 'pause'
                  : 'board',
    };
    if ((s === 'journal' || s === 'history') && tray.kind === 'tray') {
      Object.assign(tray, { kind: 'notebook', open: true, tag: 'ledger', paint: null, d: 14 });
      for (const o of list.slice(list.indexOf(tray) + 1)) o.z += 10;
    }
    const start = list.indexOf(tray);
    for (const o of list.slice(start)) {
      o.mount = 'buttons';
      o.x -= mid;
      o.y -= cy;
      if (o.from) {
        o.from.x -= mid;
        o.from.y -= cy;
      }
      if (o.kind === 'tray') o.frame = true;
    }
    if (lift || tilt)
      for (const side of [-1, 1]) {
        const dx = (tray.w * 0.5 - 29) * k * side;
        bar('leg' + side, x + dx, y0 + 10, 0, 14, 20, z0 - 14, '#793d25', '#d69550');
        bar('foot' + side, x + dx, y0, 0, 24, tray.h * 0.46 * k, 8, '#7b432a', '#ed9844');
      }
  }
  if (live && !play && s !== 'roll' && !view.direct) {
    // Keep the public table laid out behind the easel. Never leave
    // any private face from the previous turn visible during handoff.
    const start = list.length;
    gameplay();
    const publicPieces = list
      .splice(start)
      .filter((o) =>
        o.drag
          ? !u.handoff &&
            [
              'shop',
              'buy',
              'give',
              'target',
              'search',
              'burn',
              'molt',
              'inspect',
              'wallet',
              'journal',
            ].includes(s)
          : /^(pot|coffer|symbol|cash|card|stock|market|stall|cabinet|arcadeTag|vault|bell|money)/.test(o.id)
      );
    for (const o of publicPieces) {
      o.cmd = null;
      list.push(o);
    }
  }
  // Keep the hand and its selection in place underneath the wheel.
  if (play && (!net || net.cheer !== undefined)) {
    const look = appearance(u, viewer);
    const x = wide ? 12 : -159 - fold * 72,
      y = wide ? 161 : g.bank ? -60 : -33;
    if (!u.wheel)
      prop('moods', 'reaction', x, y, 10, 60, 60, 10, {
        pitch: 0.57,
        scale: 0.83,
        face: 6,
        look,
        seat: viewer,
        tag: 'moods' + viewer + look.key,
        cmd: 'emotions',
        label: 'Колесо эмоций',
      });
    else {
      for (const o of list) o.cmd = null;
      const pitch = view.tilt,
        cs = Math.cos(pitch),
        sn = Math.sin(pitch);
      const k = wide ? 1.07 : 1;
      const centerY = wide ? -87 : -131,
        centerZ = wide ? 162 : 198;
      const from = { x, y, z: 38, k: 0.16 };
      prop('moodWheel', 'wheel', 0, centerY, centerZ, 244, 244, 0, {
        pitch,
        scale: k,
        from,
      });
      faces.forEach((label, face) => {
        const a = (face * Math.PI) / 3;
        const dy = 73 * k * Math.cos(a);
        prop(
          'mood' + face,
          'reaction',
          73 * k * Math.sin(a),
          centerY + dy * cs - 19 * sn,
          centerZ + dy * sn + 19 * cs,
          60,
          60,
          0,
          {
            face,
            label,
            cmd: 'cheer' + face,
            from,
            scale: 1.04 * k,
            pitch,
            delay: face * 24,
            look,
            seat: viewer,
            tag: 'mood' + face + look.key,
          }
        );
      });
      btn('moodCancel', '×', 0, centerY - 19 * sn, 52 * k, 52 * k, 'emotions', red, 31, {
        z: centerZ + 19 * cs - 4,
        pitch,
        r: 25,
        label: 'Закрыть эмоции',
        from,
      });
    }
  }
  if (play && g.passed.includes(viewer)) {
    const look = appearance(u, viewer);
    prop('angler', 'friend', 0, shore + 65, -146, 140, 140, 0, {
      seat: viewer,
      passed: true,
      look,
      scale: 0.8,
      tag: 'seat' + look.key,
      a: Math.PI,
    });
  }
  if (play && u.vault) {
    view.cx = wide ? 56 : 8;
    view.center = wide ? -116 : -194;
    view.aim = wide ? 51 : 46;
    view.d = wide ? 847 : 916;
    view.f = wide ? Math.min(W * 1.04, H * 1.85) : Math.min(W * 2.31, H * 1.72);
    view.tilt = 0.91;
  }
  if (hero && u.bowl) {
    const tank = list.find((o) => o.id === 'aquarium');
    Object.assign(view, {
      cx: tank.x,
      center: tank.y,
      aim: 42,
      // Keep the near shelf below the sight line to the foot of the tank.
      d: 146,
      f: Math.min(W * 1.22, H * 0.94),
      tilt: 1.04,
      yaw: 0.015,
    });
    for (const o of list) if (o !== tank) o.cmd = null;
    btn('backBowl', '‹ Стол', tank.x, tank.y - 42, 48, 15, 'bowl', white, 8, {
      pitch: 0.97,
      z: 9,
      d: 3,
      ratio: 10,
    });
    btn(
      'sizes',
      album.species.toString(2).split('1').length - 1 + ' / 6',
      tank.x,
      tank.y + 6,
      39,
      15,
      'bowl',
      green,
      9,
      { pitch: 1.23, z: 84, d: 3, ratio: 10 }
    );
  }
  return { list, view };
  function gameplay() {
    const bot = viewer !== g.turn || (!net && p.bot),
      take = !g.drawn && canTake(g),
      selected = u.selected,
      m = match(selected);
    const chosen = selected[0],
      special = chosen >= 96,
      hand =
        net || u.interrupt != null || !bot || players.filter((q) => !q.bot).length === 1
          ? players[viewer].hand.filter((id) => s !== 'shop' || id !== u.prizeId)
          : [];
    const pageSize = W >= 730 ? 9 : 8,
      pages = Math.ceil(hand.length / pageSize);
    const page = Math.min(u.handPage, Math.max(0, pages - 1));
    const cards = hand.slice(page * pageSize, page * pageSize + pageSize);
    const choosing = play && !u.vault && !bot && !take && !special && !g.played;
    const example = choosing && !selected.length ? sets(cards)[0]?.ids : [];
    const bankX = wide ? 162 + spread * 34 : -10,
      bankY = wide ? 159 : 263,
      bw = wide ? 175 + spread * 30 : 202 + fold * 56;
    const label =
      g.owner < 0
        ? 'Свободен'
        : g.players[g.owner].name + ' · ' + g.passed.length + '/' + (g.players.length - 1);
    if (!net || net.bell !== undefined)
      prop(
        'bell',
        'bell',
        wide ? -366 - spread * 88 : -162 - fold * 72,
        wide ? (players[viewer].pearls ? 42 : 23) : bankY - 8 - fold * 17,
        0,
        66,
        66,
        56,
        {
          cmd: 'ring',
          label: 'Позвонить всем',
        }
      );
    btn(
      'pause',
      'Меню',
      wide ? -330 - spread * 70 : -168 - fold * 72,
      wide ? -191 : 171,
      wide ? 82 : 60 + fold * 31,
      41,
      'pause',
      light,
      15,
      {
        pitch: 0.46,
        d: 13,
        z: 11,
        a: -0.14,
      }
    );
    if (g.casino) {
      if (!view.cashier && s !== 'bets') machines(viewer);
    } else
      put(
        'stall',
        wide ? 351 : 160,
        wide ? 71 : 221,
        sw,
        64,
        (c, w, h) => {
          c.fillStyle = '#154951';
          c.fillRect(0, 0, w, h);
          type(c, 'Лавка', w / 2, h / 2, 17, white, w - 6);
        },
        {
          kind: 'stall',
          d: 64,
          tw: sw - 12,
          th: 22,
          a: 0.117,
          cmd: bot ? null : 'shop',
          label: 'Лавка особых карт',
        }
      );
    const you = players[viewer];
    const width = wide ? 539 + spread * 92 : 290 + fold * 167;
    const py = wide ? -204 : -319;
    bar('rail', 0, py - 23, 0, width + 9, 95, 15, '#874023', '#e69e51');
    const bottom = py - 46;
    const unread = net ? u.unread : you.unread;
    const canRead = u.interrupt != null || net || !bot || players.filter((q) => !q.bot).length === 1;
    const look = appearance(u, viewer);
    if (canRead)
      prop('myToken', 'marker', -width / 2 + 20, py, 30, 38, 38, 8, {
        pitch: 0.79,
        seat: viewer,
        look,
        unread,
        tint: swatch[viewer],
        tag: 'token' + viewer + look?.key + !!unread,
        cmd: 'journal',
        label: (unread ? 'Новое · ' : '') + 'Мои обмены и кражи',
      });
    const score = fmt(you.score) + ' / 50';
    const x0 = canRead ? 19 : 0;
    const space = width - (canRead ? 44 : 6);
    const status =
      u.notice || u.receipt || (u.sending ? '•••' : !canRead ? p.name : you.name + '    ' + score);
    const savings = you.score && canRead ? 60 : 0;
    if (savings) money(viewer, you.score, x0 + space / 2 - 74, py + 2, 15, savings - 3);
    sign('prompt', [status], x0 - 21 - savings / 2, py, 29, space - 43 - savings, 40, wide ? 19 : 17, {
      pitch: 0.79,
      cmd: canRead ? 'wallet' + viewer : null,
      label: status,
      color: '#154755',
      fg: u.notice ? light : white,
      trim: !bot ? gold : '#f9be6a',
    });
    const dirX = x0 + space / 2 - 20;
    put(
      'direction',
      dirX,
      py,
      36,
      36,
      (c, w, h) => {
        c.translate(w / 2, h / 2);
        if (you.shield) {
          c.fillStyle = '#46cbff';
          c.beginPath();
          c.moveTo(0, -13);
          c.lineTo(11, -8);
          c.quadraticCurveTo(11, 8, 0, 13);
          c.quadraticCurveTo(-11, 8, -11, -8);
          c.fill();
          c.strokeStyle = white;
          c.lineWidth = 2.6;
          c.beginPath();
          c.moveTo(-5, -1);
          c.lineTo(-1, 3);
          c.lineTo(6, -5);
          c.stroke();
          return;
        }
        c.scale(g.direction, 1);
        c.strokeStyle = gold;
        c.lineWidth = 3.6;
        c.lineCap = 'round';
        c.beginPath();
        c.arc(0, 0, 10, 0.24, Math.PI * 1.82);
        c.stroke();
        c.beginPath();
        c.moveTo(10, -14);
        c.lineTo(12, 0);
        c.lineTo(0, -6);
        c.fillStyle = gold;
        c.fill();
      },
      {
        pitch: 0.79,
        z: 30,
        d: 8,
        r: 17,
        edge: '#784125',
        top: navy,
        kind: 'key',
        tag: 'dir' + g.direction + you.shield,
        tw: 36,
        th: 36,
      }
    );
    sign('pot', ['Банк  ' + fmt(g.bank), label], bankX + 26, bankY, 23, bw - 58, 58, 22, {
      pitch: 0.86,
      color: '#104950',
      fg: gold,
      small: white,
      cmd: 'history',
      label: 'Банк ' + fmt(g.bank) + '. История ходов',
    });
    bar('coffer', bankX, bankY, 0, bw, 65, 12, '#793624', '#e7a451');
    const position = (i) => {
      const seat = list.find((o) => o.id === 'friend' + i);
      return seat ? { x: seat.x, y: seat.y - 70, z: 62 } : { x: 0, y: py, z: 88 };
    };
    const cx = bankX - bw / 2 + 31;
    const coins = Math.min(8, Math.ceil(g.bank / 2));
    for (let i = 0; i < Math.max(1, coins); i++)
      chip(
        coins ? 'cash' + i : 'symbol',
        cx + 1.6 * Math.cos(i),
        bankY - 3,
        43,
        12 + i * 6.05,
        i === coins - 1 ? (g.bank % 2) / 2 : 0,
        {
          cmd: play && coins && i === coins - 1 ? 'bankCoin' : null,
          label: 'Закрутить монету',
          base: 12,
          delay: i * 35,
          from: { x: cx, y: bankY, z: 140, k: 1 },
          to: position(g.owner),
        }
      );
    if (g.bank) {
      const pile = g.pot.slice(-(g.lastSize || 2));
      const size = wide ? 58 + spread * 6 : 57 + fold * 7;
      const setY = wide ? 54 : 160;
      const length = pile.length * (size + 5 + fold * 13);
      bar('potRest', bankX, setY + 26, 0, length, 11, 21, '#9e572a', '#f1b350');
      bar('potLip', bankX, setY - 39, 0, length, 5, 5, '#9e572a', '#f8c55e');
      pile.forEach((id, i) => {
        const j = i - (pile.length - 1) / 2;
        tile('card' + id, id, bankX + j * (size + 5 + fold * 13), setY, size, 'inspect', {
          z: 15,
          pitch: 0.32,
          a: j * 0.035,
          label: 'Набор · ' + title(id),
          // On resume all the prints leave one seat at once. Separate the
          // layers until the fan has opened, then land flush in the rack.
          from: { ...position(g.owner), z: 124 + i * 4, k: 1.5 },
        });
      });
    }
    const dw = wide ? 73 + spread * 6 : g.bank ? 68 + fold * 3 : 83 + fold * 10,
      step = dw * 1.117 + fold * 21 + spread * 12;
    const center = wide ? -154 - spread * 50 : 0,
      marketY = wide ? 76 : g.bank ? 25 : 78,
      deckX = center - 1.55 * step;
    const left = available(g);
    if (left)
      tile('stock', -1, deckX, marketY, dw, take && !bot ? 'deck' : null, {
        z: 0,
        d: Math.min(32, 3 + left * 0.354),
        cue: play && take && !bot ? 'draw' : null,
        layers: Math.ceil(Math.min(14, left / 5)),
        a: -0.043,
        label: 'Взять ' + Math.min(2, left) + ' из колоды',
      });
    const from = { x: deckX, y: marketY, z: 35, k: 1 };
    g.market.forEach((id, i) => {
      tile(
        'card' + id,
        id,
        center + (i - 0.39 + (3 - g.market.length) / 2) * step,
        marketY + (i === 1 ? 1 : -1),
        dw,
        take && !bot ? 'market' + id : null,
        {
          from,
          flip: true,
          to: bot ? position(g.turn) : null,
          a: [-0.054, 0.023, 0.068][i],
          cue: play && take && !bot ? 'draw' : null,
          beat: 1 + i,
          label: 'С рынка · ' + title(id),
        }
      );
    });
    const stampY = wide ? 167 : g.bank ? 89 : 181;
    sign(
      'stockLabel',
      [left ? '×' + Math.min(2, left) + ' · ' + left : 'Пусто'],
      deckX + (wide ? -82 : g.bank ? -25 : 56),
      wide ? 134 : g.bank ? 101 : stampY,
      4,
      wide ? 70 : 79,
      29,
      16,
      {
        pitch: 0.29,
      }
    );
    sign(
      'marketLabel',
      ['Рынок   ' + '●'.repeat(g.market.length) + '○'.repeat(3 - g.market.length)],
      center + 0.66 * step,
      stampY,
      4,
      g.bank && !wide ? 111 : 151,
      29,
      15,
      { pitch: 0.29 }
    );
    if (play && canRead && !u.vault) {
      const x = wide ? -331 - spread * 74 : -151 - fold * 70;
      if (album.companion && album.record >= 10)
        prop('whale', 'whale', wide ? 326 + spread * 65 : x + 5, wide ? -221 : -213, 3, 84, 73, 0, {
          cmd: 'whale',
          label: 'Плюх',
          scale: wide ? 0.74 : 0.69,
          royal: album.record >= 90,
          tag: 'plush' + (album.record >= 90),
        });
      if (you.pearls) {
        const yy = wide ? -111 : -115;
        const ready = !bot && !g.dived && !!g.market.length;
        prop('shell', 'shell', x, yy, 4, 72, 60, 0, {
          cmd: 'shell',
          label: 'Жемчуг · ' + you.pearls,
          ready,
          tag: 'shell' + ready,
          scale: wide ? 0.74 : 0.82,
        });
        sign('pearlCount', ['×' + you.pearls], x, yy - 28, 13, 42, 24, 15, {
          pitch: 0.62,
          cmd: 'shell',
          label: 'Жемчуг · ' + you.pearls,
        });
      }
    }
    const vault = canRead && (!net || 'safe' in you);
    const access = vault && !g.passed.includes(viewer);
    const stored = you.safe;
    if (vault) {
      const x = wide ? 333 + spread * 69 : 136 + fold * 86,
        y = wide ? (view.cashier || s === 'bets' ? -245 : -124) : -131 - fold * 5;
      const pitch = Math.PI / 2,
        yaw = wide ? -0.33 : -0.24;
      const scale = wide ? 1.17 + spread * 0.18 : 0.91 + fold * 0.25;
      const z = 42 * scale;
      prop('vault', 'vault', x, y, z - 24, 63, 79, 48, {
        pitch,
        yaw,
        scale,
        stored,
        open: !!u.vault,
        fast: u.settings.fast,
        cmd: access && (stored != null || hand.length) ? 'vault' : null,
        label: u.vault ? 'Закрыть сейф' : stored == null ? 'Открыть пустой сейф' : 'Открыть сейф с картой',
      });
      if (play && stored != null) {
        const depth = (u.vault ? 15 : 6) * scale;
        tile(
          'card' + stored,
          stored,
          x + depth * Math.sin(yaw),
          y - depth * Math.cos(yaw),
          38 * scale,
          u.vault ? 'withdraw' : null,
          {
            z: z - 0.95,
            pitch,
            yaw,
            inVault: true,
            transient: true,
            label: 'В руку · ' + title(stored),
          }
        );
      }
    }
    if (play)
      pocketBook(
        wide ? -340 - spread * 82 : 136 + fold * 74,
        wide ? (you.pearls ? -51 : -91) : -245,
        wide ? 34 : 30,
        wide ? (you.pearls ? 55 : 65) : 49 + fold * 12,
        0.93
      );
    const rows = !wide && cards.length >= 5;
    const first = rows ? Math.ceil(cards.length / 2) : cards.length;
    const hw = wide ? 74 + spread * 5 : rows ? 66 + fold * 3 : 73 + fold * 12;
    const inset = !wide ? (you.pearls || (album.companion && album.record >= 10) ? 5 : 23) : 0;
    const handWidth = wide ? 598 + spread * 96 : 295 + fold * 140 - (inset === 5 ? 71 : 46);
    const pitch = wide ? 0.93 : 0.987;
    for (let row = 0; row < (rows ? 2 : 1); row++) {
      const count = row ? cards.length - first : first;
      const spacing = Math.min(
        hw * 1.042 + fold * 16 + spread * 12,
        (handWidth - hw) / Math.max(1, count - 1)
      );
      const hy = wide ? -112 : rows ? -130 - row * 119 : -186;
      if (count) {
        const len = Math.min(handWidth + 2, (count - 1) * spacing + hw + 20);
        bar('rack' + row, -inset, hy - 24, 0, len, 32, 12, '#883e21', '#f0af5b');
        bar('lip' + row, -inset, hy - 38, 10, len + 2, 7, 9, '#863f29', '#ffc15f');
      }
      for (let j = 0; j < count; j++) {
        const idx = row * first + j,
          id = cards[idx],
          n = j - (count - 1) / 2,
          up = selected.includes(id);
        const x = n * spacing - inset,
          y = hy - n * n * 0.98 - (spacing < hw ? j * 2.2 : 0);
        const z = hw * 0.7 * Math.sin(pitch) + 11 + (up ? 17 : 0) + n * n * 0.39;
        tile(
          'card' + id,
          id,
          x,
          y + (up ? 4 : 0),
          hw,
          u.vault
            ? 'store' + id
            : bot && (!g.casino || id < 96 || g.passed.includes(viewer))
              ? null
              : 'pick' + id,
          {
            z,
            pitch,
            a: n * 0.044,
            from,
            delay: idx * 22,
            flip: true,
            cue:
              choosing && !up && (selected.length ? match([...selected, id]) : example?.includes(id))
                ? 'match' + selected.join('-')
                : null,
            beat: idx * 0.36,
            drag: true,
            raised: up,
            hit: j < count - 1 ? Math.min(hw, spacing) : hw,
            label: (u.vault ? 'В сейф · ' : up ? 'Вернуть · ' : '') + title(id),
          }
        );
      }
    }
    if (!hand.length && !bot) sign('empty', ['Рука пуста'], 0, -115, 15, 161, 45, 18, { pitch: 0.6 });
    if (bot && !net && !hand.length && !canRead && !g.passed.includes(viewer)) {
      sign('wait', ['•••'], 0, bottom, 19, width - 20, 37, 17, { pitch: 0.3 });
      return;
    }
    const inner = width - 10,
      segment = wide ? 130 + spread * 18 : 77 + fold * 49,
      right = (inner - segment) / 2;
    const actionKey = (id, label, x, w, cmd = id, col = white, sz = 15) =>
      btn(id, label, x, bottom, w, 37, cmd, col, sz, { z: 19, d: 12, pitch: 0.19 });
    if (g.bankNo && g.passed.includes(viewer)) {
      const extra = net && !net.seats[g.turn].online && !(net.botSeats && p.bot);
      const size = (inner - (extra ? 94 : 5)) / 2;
      prop('predict', 'poker', -inner / 2 + size / 2, bottom, 17, 50, 50, 6, {
        cmd: 'dreamBet' + viewer,
        label: 'Ставки',
        chips: '×',
        pitch: 0.31,
        active: true,
      });
      prop('catch', 'pole', -inner / 2 + size * 1.5 - 26, bottom, 18, 146, 48, 0, {
        scale: Math.min(1.27, size / 144),
        pitch: 0.25,
        cmd: 'dreamFish' + viewer,
        label: 'Рыбалка',
      });
      if (extra) actionKey('standIn', 'Ход бота', inner / 2 - 41, 82, 'standIn');
      return;
    }
    if (pages > 1) actionKey('another', '› ' + (page + 1) + '/' + pages, -right, segment, 'page');
    else actionKey('sort', u.order ? 'По теме' : 'По цвету', -right, segment, 'sort', light, 14);

    if (u.vault) {
      if (stored != null) actionKey('retrieve', 'В руку', 0, inner - 2 * segment - 14, 'withdraw', gold);
      else sign('deposit', ['В сейф'], 0, bottom, 19, inner - 2 * segment - 14, 37, 16, { pitch: 0.25 });
      actionKey('shut', 'Закрыть', right, segment, 'vault', green);
      return;
    }
    if (bot && u.interrupt != null && !special) {
      actionKey('handBack', 'Вернуть экран', (segment + 8) / 2, inner - segment - 8, 'returnHand', green);
      return;
    }
    if (bot && !special) {
      if (net && !net.seats[g.turn].online && !(net.botSeats && p.bot))
        actionKey(
          'standIn',
          p.bot ? 'Ход бота' : 'Бот за ' + p.name,
          (segment + 8) / 2,
          inner - segment - 8,
          'standIn',
          gold,
          16
        );
      else
        sign('wait', [p.name + '  •••'], (segment + 8) / 2, bottom, 19, inner - segment - 8, 37, 17, {
          pitch: 0.25,
        });
      return;
    }
    if (selected.length) actionKey('clear', 'Снять', right, segment);
    else actionKey('history', 'Ходы', right, segment, 'history', light);
    const cw = inner - 2 * segment - 14;
    if (take && !special)
      actionKey('draw', left ? 'Взять ×' + Math.min(2, left) : 'Выбрать', 0, cw, 'deck', red, 17);
    else if (special) actionKey('use', powers[power(chosen)], 0, cw, 'power', gold, 17);
    else if (m) {
      const share = '+' + fmt(m.value / 2);
      actionKey('set', split ? share + '  /  ' + share : '+' + fmt(m.value), 0, cw, 'set', red, 16);
    } else actionKey('end', g.bank && g.owner !== g.turn ? 'Пас' : 'Завершить', 0, cw, 'end', green, 15);
  }
}
