import {
  families,
  colors,
  powers,
  detail,
  price,
  fmt,
  title,
  family,
  power,
  ink,
  match,
  sets,
  current,
  available,
  canTake,
  reason,
  names,
} from './rules.js';
import { brush, navy, white, gold, inks, shades, draw } from './art.js';
import { card, coin, key, die, maple, type, logo } from './print.js';
const red = '#e94745',
  green = '#126e65',
  light = '#fff2c9',
  blue = '#214d64';
const swatch = ['#ffb94a', '#65bdf9', '#ff8375', '#f9d635', '#c7a0ff', '#6fe8b2'];
const rules = [
  [
    'До 50 очков',
    'Соберите 50 очков раньше остальных.',
    'Каждый получает 6 карт. Начинает тот,',
    'кто выбросил больше всех на кубике.',
    '',
    'Возьмите 2 карты из колоды или',
    '1 открытую карту с рынка. Затем можно',
    'сыграть один набор, купить одну особую',
    'карту и применить одну особую карту.',
    'Порядок выбираете вы.',
  ],
  [
    'Собрать набор',
    'Нажмите на 2–4 карты с общей темой',
    'или цветом. Нажмите ещё раз, чтобы',
    'вернуть карту. Цвет дублирует знак.',
    '',
    'Карт                      2          3          4',
    'Одна тема           2          5          9',
    'Один цвет           1         2,5       4,5',
    '',
    'При двойном совпадении важнее тема.',
  ],
  [
    'Перехват',
    'Очки за набор попадают в общий банк.',
    'Последний сыгранный набор делает',
    'вас владельцем всего банка.',
    '',
    'Если каждый соперник завершит ход',
    'без нового набора, заберите банк.',
    'Любой новый набор перехватит его.',
    '',
    'Карты банка уходят в отбой. Пустую',
    'колоду пополняют из отбоя.',
  ],
  [
    'Особые карты',
    'Вор берёт случайную карту соперника.',
    'Обмен отдаёт вашу за случайную чужую.',
    'Бонус даёт карту из колоды.',
    'Реверс меняет направление ходов.',
    '',
    'В лавке очки можно потратить на замок,',
    'щит, бомбу или поиск. Купленная карта',
    'остаётся в руке до применения. Щит',
    'действует до первого нападения.',
  ],
];
const reverse = (c) => card(c, -1);
export function layout(u, W, H) {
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
    return put(id, x, y, w, w * 1.4, (c) => card(c, idx), {
      kind: k,
      tw: 200,
      th: 280,
      ratio: 1.65,
      d: 1.9,
      r: w * 0.085,
      reverse,
      cmd,
      tag: 'tile' + idx,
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
      tag: 'coin' + half,
      d: w * 0.14,
      r: w * 0.5,
      edge: half ? '#a0b1ba' : '#d78317',
      ...extra,
    });
  }
  function dice(id, x, y, w, roll, extra = {}) {
    put(id, x, y, w, w, (c) => die(c, roll?.value || 5), {
      tw: 100,
      th: 100,
      kind: 'die',
      r: w * 0.14,
      d: w,
      roll,
      tag: 'die' + roll?.value,
      a: -0.25,
      ...extra,
    });
  }
  function top(inGame = false) {
    if (!inGame)
      btn('home', '‹   Pocket Works', Math.max(85, W * 0.08), 38, 137, 39, 'exit', light, 15, {
        z: 1,
        base: 0,
        d: 6,
      });
    else btn('pause', 'Меню', 55, 36, 76, 40, 'pause', light, 15, { z: 1, base: 0, d: 6 });
    if (!inGame)
      btn('audio', u.settings.sound ? 'Звук вкл' : 'Звук выкл', W - 66, 38, 99, 39, 'audio', light, 14, {
        z: 1,
        base: 0,
        d: 6,
      });
  }
  function board(id, x, y, w, h, extra = {}) {
    put(id, x, y, w, h, maple, { kind: 'tray', d: 11, r: 19, edge: '#995027', ...extra });
  }
  function panel(title, h = 455, w = 358) {
    w = Math.min(w, W - 24);
    h = Math.min(h, H - 24);
    const y = cy - h / 2;
    if (W > 650) {
      tile('side-a', 40, mid - w / 2 - 91, cy - 93, 117, null, { a: -0.31 });
      tile('side-b', 16, mid + w / 2 + 103, cy + 80, 129, null, { a: 0.25 });
      dice('cube', mid + w / 2 + 78, cy - 91, 52);
      chip('loose', mid - w / 2 - 82, cy + 83, 39);
    }
    board('board', mid, cy, w, h);
    text('headline', title, mid, y + 42, w - 42, 26, navy, 12);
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
  if (s === 'menu') {
    top();
    if (u.recovery) text('lost', 'Не удалось прочитать сохранение', mid, H - 19, W - 42, 14);
    const resumed = g && g.winner < 0;
    const scale = Math.min(wide ? 1.1 : 1.02, (H - 82) / (wide ? 420 : 595), W / (wide ? 760 : 390));
    const x = wide ? W * 0.27 : mid,
      y = wide ? cy : cy - 114 * scale;
    const mx = wide ? W * 0.746 : mid,
      my = wide ? cy + 18 : cy + 188 * scale;
    const poses = [
      [-87, 12, -0.33, 1],
      [86, 12, 0.34, 2],
      [0, -23, -0.055, 3],
    ];
    const hero = [49, 16, 0];
    poses.forEach(([dx, dy, a, z], i) =>
      tile('hero' + i, hero[i], x + dx * scale, y + dy * scale, 137 * scale, 'fan', {
        z: z * 3,
        a,
        delay: i * 50,
        label: 'Сменить картинки',
        tag: 'cover' + i + u.fan,
        paint: (c) => card(c, [hero, [88, 56, 12], [34, 67, 29]][u.fan][i]),
      })
    );
    put('logo', x, y + 119 * scale, 320 * scale, 120 * scale, logo, { tw: 360, th: 135, z: 20, a: -0.048 });
    dice('cube', x - 138 * scale, y + 60 * scale, 46 * scale, u.toy, {
      cmd: 'toss',
      label: 'Бросить кубик',
      z: 22,
    });
    chip('loose', x + 136 * scale, y + 65 * scale, 46 * scale, 23, false, { a: 0.19 });
    chip('loose2', x + 157 * scale, y + 91 * scale, 37 * scale, 31);
    chip('loose3', x - 115 * scale, y - 119 * scale, 37 * scale, 1);
    chip('loose4', x + 112 * scale, y - 113 * scale, 29 * scale, 1);
    const tw = Math.min(wide ? W * 0.435 : W - 42, 390);
    const h = (resumed ? 228 : 169) * scale;
    board('board', mx, my, tw, h);
    const iw = tw - 42,
      hh = 52 * scale;
    btn(
      'primary',
      resumed ? 'Продолжить' : 'Играть',
      mx,
      my - h / 2 + 51 * scale,
      iw,
      60 * scale,
      resumed ? 'resume' : 'setup',
      red,
      25 * scale
    );
    if (resumed) btn('new', 'Новая партия', mx, my + 2 * scale, iw, hh, 'setup', light, 18);
    for (let i = 0; i < 2; i++)
      btn(
        'sub' + i,
        ['Как играть', 'Настройки'][i],
        mx + ((i ? 1 : -1) * (iw + 12)) / 4,
        my + h / 2 - 46 * scale,
        (iw - 12) / 2,
        hh,
        i ? 'settings' : 'help',
        white,
        16
      );
  } else if (s === 'setup') {
    const { y, w } = panel('За столом', 468);
    for (let j = 0; j < 2; j++) {
      const yy = y + 120 + j * 102;
      text('which' + j, j ? 'Людей за экраном' : 'Всего игроков', mid, yy - 43, w, 17, navy, 13);
      btn('less' + j, '−', mid - w / 2 + 31, yy, 62, 51, 'less' + j, light, 26);
      text('value' + j, String(j ? u.humans : u.count), mid, yy, w - 145, 36, navy, 12);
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
      put(
        'pawn' + i,
        x,
        y + 322,
        38,
        38,
        (c) => {
          const { dot, box } = brush(c);
          dot(19, 19, 18, swatch[i]);
          if (i >= u.humans) {
            box(7, 10, 24, 18, 5, navy, null);
            dot(14, 19, 2.5, white);
            dot(24, 19, 2.5, white);
          } else {
            dot(19, 14, 6, navy);
            box(10, 21, 18, 8, 4, navy, null);
          }
        },
        { d: 6, z: 12, r: 19, kind: 'key', base: 11, tag: 'pawn' + i + u.humans }
      );
    }
    text('aim', 'До 50 очков  ·  6 карт на старте', mid, y + 366, w, 15, navy, 12);
    pair('set', ['Назад', 'Кубик!'], ['menu', g && g.winner < 0 ? 'confirm' : 'start'], y + 417, w);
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
      dice('roll' + i, x, yy, 48, u.rolls[i], { z: 14, base: 11, delay: i * 52 });
      text('who' + i, q.name + (u.rolling ? '' : '  ' + g.rolls[i]), x, yy + 43, dx - 4, 16, navy, 12);
    });
    text('first', u.rolling ? 'Бросаем кубик…' : 'Первый ход · ' + p.name, mid, y + 311, w, 20, navy, 12);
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
    const { y, w } = panel('Передайте экран', 366);
    for (let i = -1; i <= 1; i++)
      tile('secret' + i, -1, mid + i * 42, y + 133, 75, null, { a: i * 0.18, d: 2, z: 17 + i * 2, base: 11 });
    text('name', p.name, mid, y + 222, w, 29, navy, 12);
    text('private', 'Остальные могут отвернуться', mid, y + 258, w, 16, navy, 12);
    btn('reveal', 'Открыть руку', mid, y + 312, w, 52, 'play', red, 20);
  } else if (s === 'play') {
    gameplay();
  } else if (s === 'pause' || s === 'settings' || s === 'win') {
    const win = s === 'win',
      pause = s === 'pause';
    const { y, w } = panel(
      win ? 'Победа · ' + g.players[g.winner].name : pause ? 'Пауза' : 'Настройки',
      win ? 470 - 26 * (6 - g.players.length) : 427
    );
    if (win) {
      const scores = g.players.slice().sort((a, b) => b.score - a.score);
      scores.forEach((q, i) => {
        const yy = y + 88 + i * 33;
        text('rank' + i, i + 1 + '.  ' + q.name, mid - 65, yy, 138, 19, navy, 12);
        text('score' + i, fmt(q.score), mid + 84, yy, 78, 20, navy, 12);
      });
      chip('prize', mid + 30, y + 88, 30, 14);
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
      btn('rematch', 'Ещё партию', mid, y + 345 - offset, w, 51, 'start', red, 20);
      pair('leave', ['В меню', 'Pocket Works'], ['menu', 'exit'], y + 411 - offset, w, light);
    } else {
      const lines = pause
        ? [
            ['Продолжить', 'play'],
            ['Как играть', 'help'],
            ['Настройки', 'settings'],
            ['В меню', 'menu'],
            ['Pocket Works', 'exit'],
          ]
        : [
            ['Эффекты  ·  ' + (u.settings.sound ? 'вкл' : 'выкл'), 'sound'],
            ['Музыка  ·  ' + (u.settings.music ? 'вкл' : 'выкл'), 'music'],
            ['Боты  ·  ' + (u.settings.fast ? 'быстро' : 'обычно'), 'speed'],
            ['Мастерская Pocket Works', 'workshop'],
            ['Назад', 'return'],
          ];
      lines.forEach(([label, cmd], i) =>
        btn(
          'option' + i,
          label,
          mid,
          y + 104 + i * 66,
          w,
          50,
          cmd,
          pause && !i ? red : i === 4 ? light : white,
          18
        )
      );
    }
  } else if (s === 'help' || s === 'history') {
    const help = s === 'help',
      lines = help ? rules[u.page].slice(1) : g.log.slice(u.page * 10, u.page * 10 + 10);
    const short = help ? 0 : Math.max(0, 9 - lines.length) * 26;
    const { y, w } = panel(help ? rules[u.page][0] : 'Ходы за столом', 508 - short, 417);
    if (!lines.length) lines.push('Здесь появятся ходы игроков.');
    lines.forEach((line, i) => text('line' + i, line, mid, y + 88 + i * 29, w - 6, 16, navy, 13));
    const n = help ? rules.length : Math.ceil(g.log.length / 10);
    if (n > 1) pager(n, u.page, y + 395 - short, w);
    btn('close', 'Назад', mid, y + 457 - short, w, 51, help ? 'return' : 'play', light);
  } else if (s === 'shop') {
    const { y, w } = panel('Лавка', 524, 406);
    text('balance', u.notice || 'Ваш счёт  ·  ' + fmt(p.score), mid, y + 79, w, 19, navy, 12);
    for (let k = 4; k < 8; k++) {
      const yy = y + 143 + 89 * (k - 4),
        afford = p.score >= price[k];
      const action = afford ? 'buy' + k : 'cost' + k;
      btn(
        'buy' + k,
        fmt(price[k]) + ' очк.',
        mid + w / 2 - 40,
        yy,
        79,
        48,
        action,
        afford ? gold : '#d7b893',
        16,
        { label: 'Купить ' + powers[k] + ' за ' + fmt(price[k]) }
      );
      tile('store' + k, 111 + k - 4, mid - w / 2 + 23, yy, 44, action, { z: 14, base: 11, a: -0.05 });
      const ww = w - 145;
      text('exp' + k, powers[k], mid - 16, yy - 14, ww, 19, navy, 12);
      const desc = ['Забрать свой банк', 'Защита от атаки', 'Обнулить банк', 'Карта на выбор'][k - 4];
      text('short' + k, desc, mid - 16, yy + 13, ww, 14, navy, 12);
    }
    btn('close', 'Назад', mid, y + 473, w, 50, 'play');
  } else if (s === 'buy') {
    const { y, w } = panel(powers[u.k], 387);
    tile('store' + u.k, 111 + u.k - 4, mid, y + 146, 96, null, { z: 14, base: 11 });
    text('effect', detail[u.k], mid, y + 248, w, 16, navy, 12);
    text('newscore', 'Останется очков · ' + fmt(p.score - price[u.k]), mid, y + 281, w, 16, navy, 12);
    pair('buy', ['Отмена', 'Купить за ' + fmt(price[u.k])], ['shop', 'purchase'], y + 335, w);
  } else if (s === 'target') {
    const { y, w } = panel('Кого выбрать?', 458);
    const choices = g.players.map((q, i) => ({ q, i })).filter((a) => a.q !== p && a.q.hand.length);
    choices.forEach(({ q, i }, j) =>
      btn(
        'victim' + i,
        q.name + (q.shield ? ' · Щит' : '') + '  ·  Карт ' + q.hand.length,
        mid,
        y + 95 + 61 * j,
        w,
        47,
        'target' + i
      )
    );
    btn('close', 'Отмена', mid, y + 405, w, 48, 'play', light);
  } else if (s === 'search' || s === 'give') {
    const search = s === 'search';
    const pool = (search ? (g.deck.length ? g.deck : g.discard) : p.hand.filter((i) => i !== u.selected[0]))
      .slice()
      .sort((a, b) => a - b);
    const { y, w } = panel(search ? 'Взять из колоды' : 'Что отдать?', 526, 447);
    const dx = w / 4,
      ww = Math.min(79, dx - 6);
    pool.slice(u.page * 8, u.page * 8 + 8).forEach((id, j) => {
      tile('choice' + id, id, mid + ((j % 4) - 1.5) * dx, y + 137 + 135 * Math.floor(j / 4), ww, 'choice' + id, {
        z: 14,
        base: 11,
      });
    });
    if (pool.length > 8) pager(Math.ceil(pool.length / 8), u.page, y + 386, w);
    btn('close', 'Отмена', mid, y + 472, w, 50, 'play', light);
  }
  return list;
  function gameplay() {
    const bot = p.bot,
      take = !g.drawn && canTake(g),
      selected = u.selected,
      m = match(selected);
    const chosen = selected[0],
      special = chosen >= 96,
      hand = bot ? [] : p.hand;
    const pageSize = W >= 730 ? 9 : 8,
      pages = Math.ceil(hand.length / pageSize);
    const page = Math.min(u.handPage, Math.max(0, pages - 1));
    const cards = hand.slice(page * pageSize, page * pageSize + pageSize);
    const human = !bot,
      hasSet = sets(hand)[0],
      hint = take
        ? available(g) > 1
          ? 'Возьмите 2 из колоды или 1 с рынка'
          : available(g)
            ? 'Возьмите карту из колоды или с рынка'
            : 'Возьмите одну карту с рынка'
        : !g.played && hasSet
          ? 'Выберите 2–4 карты одной темы или цвета'
          : 'Можно завершить ход';
    const size = Math.min(1, H / 690);
    top(true);
    text('turn', p.name + '  ·  Ход ' + g.number, mid, 36, W - 214, 19, white);
    btn('history', 'Ходы', W - 55, 36, 76, 40, 'history', light, 15, { z: 1, d: 6, base: 0 });
    // Player tabs encircle the bank. In a six-seat game they use two rows.
    const cols = W < 605 && g.players.length > 3 ? 3 : g.players.length;
    const tw = Math.min(132, (W - 27) / cols);
    const rows = Math.ceil(g.players.length / cols);
    g.players.forEach((q, i) => {
      const x = mid + ((i % cols) - (Math.min(cols, g.players.length - cols * Math.floor(i / cols)) - 1) / 2) * tw;
      const y = 87 + Math.floor(i / cols) * 48;
      const active = i === g.turn,
        own = i === g.owner,
        ww = tw - 6;
      put(
        'tab' + i,
        x,
        y,
        ww,
        42,
        (c) => {
          const { box, dot } = brush(c);
          box(0, 0, ww, 42, 10, active ? white : '#145c59', null);
          dot(13, 13, 5, swatch[i]);
          type(
            c,
            q.name + (q.shield ? ' +Щ' : '') + (active ? (g.direction === 1 ? ' ›' : ' ‹') : ''),
            ww / 2 + 4,
            12,
            14,
            active ? navy : white,
            ww - 25
          );
          type(
            c,
            fmt(q.score) + ' / 50    ·    ' + q.hand.length + ' к.',
            ww / 2,
            30,
            12,
            active ? navy : white,
            ww - 9
          );
          if (own) box(2, 2, ww - 4, 38, 8, null, gold, 3);
        },
        {
          kind: 'key',
          d: 5,
          z: 1,
          r: 10,
          edge: '#104944',
          tag: [q.name, own, active, q.shield, g.direction, q.hand.length, q.score].join(),
        }
      );
    });
    const topY = 114 + (rows - 1) * 48,
      bottom = H - 45;
    const twoRows = H >= 730 && W < 590 && cards.length >= 6;
    const hw = Math.min(
      twoRows ? Math.min(84, (H - 505) / 3.1) : 97,
      102 * size,
      (W - 36) / Math.min(4.15, Math.max(1, cards.length))
    );
    const hy = H - 98 - hw * 0.68;
    const rowStep = twoRows ? hw * 1.36 : 0;
    const hintY = hy - hw * 0.69 - rowStep - 37;
    const poolH = hintY - topY - 8;
    const compact = wide || poolH < 196;
    const marketY = compact ? topY + poolH * 0.44 : topY + poolH * 0.63;
    const marketW = compact ? W * 0.67 : W - 36;
    const dw = Math.min(marketW / 4.25, (compact ? poolH - 59 : poolH * 0.68 - 56) / 1.4, 123);
    const center = compact ? W * 0.36 : mid;
    const bankX = compact ? W * 0.832 : mid + (g.bank ? W * 0.15 : 0),
      bankY = compact ? marketY - (g.bank ? poolH * 0.18 : 0) : topY + poolH * 0.157;
    const bw = compact ? Math.min(W * 0.27, 210) : Math.min(W * (g.bank ? 0.59 : 0.76), 316),
      bh = compact ? Math.min(99, poolH * 0.45) : Math.min(76, poolH * 0.25);
    put(
      'pot',
      bankX,
      bankY,
      bw,
      bh,
      (c) => {
        const { box } = brush(c);
        box(0, 0, bw, bh, 14, '#174f50', null);
        box(4, 4, bw - 8, bh - 8, 11, null, '#eacf81', 1.5);
        type(c, 'Банк  ' + fmt(g.bank), bw * 0.61, bh * 0.35, Math.min(23, bh * 0.37), gold, bw * 0.69);
        type(
          c,
          g.owner < 0
            ? 'Свободен'
            : g.players[g.owner].name + '  ·  ' + g.passed.length + '/' + (g.players.length - 1),
          bw * 0.61,
          bh * 0.71,
          Math.min(15, bh * 0.26),
          white,
          bw * 0.66
        );
      },
      {
        kind: 'tray',
        d: 8,
        r: 14,
        tag: 'pot' + g.bank + g.owner + g.passed.length,
        edge: '#0d4345',
        cmd: 'history',
        label: 'Банк ' + fmt(g.bank) + '. История ходов',
      }
    );
    const cw = Math.min(bw * 0.19, bh * 0.55, 43);
    if (g.bank) {
      const pile = g.pot.slice(-(g.lastSize || 2)),
        lw = Math.min(63, compact ? (poolH * 0.35) / 1.4 : bh * 0.68);
      const px = compact ? bankX : bankX - bw / 2 - W * 0.164,
        py = compact ? bankY + bh / 2 + lw * 0.79 + 4 : bankY;
      pile.forEach((id, i) => {
        const j = i - (pile.length - 1) / 2;
        tile('card' + id, id, px + j * lw * 0.38, py, lw, null, {
          z: 2 + i * 2.15,
          a: j * 0.13,
          from: { x: mid, y: hy, z: 23, k: 1.5 },
          ms: 440,
        });
      });
    }
    if (!g.bank) chip('symbol', bankX - bw * 0.32, bankY, cw, 9, false, { base: 8 });
    for (let j = 0; j < Math.min(7, Math.ceil(g.bank / 2)); j++) {
      chip(
        'cash' + j,
        bankX - bw * 0.32 + Math.sin(j) * 2,
        bankY - j * 1.7,
        cw,
        9 + j * cw * 0.145,
        !!(g.bank % 2 && j === Math.min(6, Math.ceil(g.bank / 2) - 1)),
        {
          base: 8,
          delay: j * 34,
          from: { x: bankX - bw * 0.32, y: bankY - 24, z: 100, k: 1 },
          to: { x: mid, y: 86 },
        }
      );
    }
    const step = dw * 1.085,
      deckX = center - step * 1.58;
    if (available(g)) {
      for (let i = 0; i < 4; i++)
        tile('stock' + i, -1, deckX + i * 0.7, marketY + 5 - i * 2, dw, null, { d: 2, z: i * 2 });
      tile('stock', -1, deckX + 3, marketY - 4, dw, take && human ? 'deck' : null, {
        z: 9,
        d: 2.2,
        label: 'Взять ' + Math.min(2, available(g)) + ' из колоды',
      });
    }
    text(
      'stockLabel',
      available(g) ? '×' + Math.min(2, available(g)) + ' · ' + available(g) : 'Пусто',
      deckX,
      marketY + dw * 0.7 + 15,
      dw,
      15,
      white
    );
    const from = { x: deckX, y: marketY, z: 20, k: 0.91 };
    for (let i = 0; i < g.market.length; i++) {
      const id = g.market[i];
      tile('card' + id, id, center + (i - 0.45) * step, marketY, dw, take && human ? 'market' + id : null, {
        from,
        flip: true,
        label: 'С рынка · ' + title(id),
      });
    }
    text('marketLabel', 'Рынок  ·  1 карта', center + 0.55 * step, marketY + dw * 0.7 + 15, dw * 3, 15, white);
    const message =
      u.notice ||
      (bot
        ? g.log[0] || 'Ход соперника'
        : special
          ? reason(g, chosen) || detail[power(chosen)]
          : selected.length
            ? m
              ? m.label + '  ·  +' + fmt(m.value) + ' в банк'
              : title(chosen)
            : hint);
    put(
      'prompt',
      mid,
      hintY + 4,
      W - 30,
      29,
      (c) => {
        c.shadowColor = '#07352f';
        c.shadowBlur = 5;
        c.shadowOffsetY = 2;
        type(c, message, (W - 30) / 2, 15, 17, white, W - 34);
      },
      { tag: message, z: 10 }
    );
    const first = twoRows ? Math.ceil(cards.length / 2) : cards.length;
    cards.forEach((id, i) => {
      const second = i >= first,
        count = second ? cards.length - first : first;
      const dx = Math.min(hw * 1.06, (W - 34 - hw) / Math.max(1, count - 1));
      const j = (i % first) - (count - 1) / 2,
        up = selected.includes(id),
        x = mid + j * dx;
      const y = hy - (second ? 0 : rowStep) + j * j * 0.48 - (up ? 15 : 0);
      const o = tile('card' + id, id, x, y, hw, 'pick' + id, {
        z: 2 + i * 2.5 + (up ? 0.28 : 0),
        a: j * (twoRows ? 0.02 : 0.029),
        from,
        delay: i * 27,
        flip: true,
        drag: true,
        hit: i % first < count - 1 ? Math.min(hw, dx + 2) : hw,
        label: (up ? 'Вернуть · ' : '') + title(id),
      });
      if (up)
        put(
          'mark' + id,
          x - hw * 0.27,
          y - hw * 0.55,
          25,
          25,
          (c) => {
            const { dot, line } = brush(c);
            dot(12, 12, 12, navy);
            line('M6 12l4 5 9 -10', white, 3);
          },
          { z: o.z + 2.03 }
        );
    });
    if (bot) {
      const n = Math.min(p.hand.length, 8);
      for (let i = 0; i < n; i++)
        tile('bot' + i, -1, mid + (i - (n - 1) / 2) * 38, hy, 69, null, {
          a: (i - (n - 1) / 2) * 0.045,
          z: i * 2.2,
          d: 2,
          from,
        });
      text('wait', 'Ходит ' + p.name + '…', mid, bottom, W - 60, 20);
      return;
    }
    if (!hand.length) text('empty', 'Рука пуста', mid, hy, W - 64, 18);
    const aw = Math.min(W - 26, 640);
    board('rail', mid, bottom, aw, 72);
    const inner = aw - 24,
      segment = Math.min(91, inner * 0.26);
    if (pages > 1) {
      btn(
        'another',
        '› ' + (page + 1) + '/' + pages,
        mid - inner / 2 + segment / 2,
        bottom,
        segment,
        45,
        'page',
        white,
        16
      );
    } else
      btn(
        'sort',
        u.order ? 'По теме' : 'По цвету',
        mid - inner / 2 + segment / 2,
        bottom,
        segment,
        45,
        'sort',
        light,
        14
      );
    const right = mid + inner / 2 - segment / 2;
    if (selected.length) btn('clear', 'Снять', right, bottom, segment, 45, 'clear', white, 15);
    else btn('shop', g.bought ? 'Куплено' : 'Лавка', right, bottom, segment, 45, 'shop', light, 15);
    const centerWidth = inner - 2 * segment - 14;
    if (take)
      btn(
        'draw',
        available(g) ? 'Взять ×' + Math.min(2, available(g)) : 'Выбрать',
        mid,
        bottom,
        centerWidth,
        47,
        'deck',
        red,
        17
      );
    else if (special) btn('use', powers[power(chosen)], mid, bottom, centerWidth, 47, 'power', gold, 17);
    else if (m) btn('set', 'Играть +' + fmt(m.value), mid, bottom, centerWidth, 47, 'set', red, 17);
    else btn('end', 'Завершить', mid, bottom, centerWidth, 47, 'end', green, 16);
  }
}
