import { installMobileRuntime } from '../../shared/mobile-runtime.js';
import { createWorkshopMode } from '../../shared/workshop-mode.js';
import {
  create,
  valid,
  act,
  decide,
  match,
  price,
  canTake,
  available,
  power,
  ink,
  reason,
  current,
  title,
  fmt,
} from './rules.js';
import { createTable, toss } from './table.js';
import { layout } from './layout.js';
import { play, configure, unlock } from './sound.js';

installMobileRuntime();
const prefix = 'pocket-works:piko',
  output = document.querySelector('output'),
  nav = document.querySelector('nav');
const el = document.querySelector('canvas');
const u = {
  g: null,
  screen: 'menu',
  count: 3,
  humans: 1,
  fan: 0,
  page: 0,
  handPage: 0,
  selected: [],
  settings: { music: true, sound: true, fast: false },
};
let W,
  H,
  table,
  items = [],
  pending,
  noticeTimer,
  pointer,
  failed = false;
const workshop = createWorkshopMode({
  appName: 'Пико',
  version: '1.0.0',
  cachePrefix: 'piko-',
  storageNamespace: 'pocket-works:piko',
  onReset() {
    localStorage.removeItem(prefix);
    location.reload();
  },
});
function save() {
  const { g, settings, count, humans } = u;
  try {
    localStorage.setItem(prefix, JSON.stringify({ g, settings, count, humans }));
  } catch {
    if (!failed) {
      failed = true;
      u.notice = 'Нет места для сохранения';
    }
  }
}
function restore() {
  try {
    const v = JSON.parse(localStorage.getItem(prefix));
    if (!v) return;
    if (v.g && !valid(v.g)) throw Error();
    if (v.g) u.g = v.g;
    if (Number.isInteger(v.count) && v.count >= 2 && v.count <= 6) u.count = v.count;
    if (Number.isInteger(v.humans) && v.humans >= 1 && v.humans <= u.count) u.humans = v.humans;
    for (const key in u.settings) if (typeof v.settings?.[key] === 'boolean') u.settings[key] = v.settings[key];
  } catch {
    u.recovery = true;
  }
}
function project(o) {
  const { x, y, w, h, depth } = o.rect;
  if (!o.node) return;
  const hh = Math.max(33, h * 0.92, (26 * H) / el.clientHeight);
  Object.assign(o.node.style, {
    left: ((x - w * 0.465) * 100) / W + '%',
    top: ((y - hh / 2) * 100) / H + '%',
    width: (w * 0.93 * 100) / W + '%',
    height: (hh * 100) / H + '%',
    zIndex: Math.round((1 - depth) * 100000),
  });
}
function refresh() {
  const active = document.activeElement?.dataset?.piece;
  const { list, view } = layout(u, W, H);
  items = list;
  nav.replaceChildren();
  for (const o of items.filter((o) => o.cmd)) {
    const b = document.createElement(o.cmd === 'exit' ? 'a' : 'button');
    if (o.cmd === 'exit') {
      b.href = '../../';
      b.textContent = 'Pocket Works';
    }
    b.dataset.piece = o.id;
    b.dataset.action = o.cmd;
    b.setAttribute('aria-label', o.label);
    if (o.id === 'primary') b.id = 'primary-action';
    o.node = b;
    if (o.drag) b.setAttribute('aria-pressed', u.selected.includes(+o.cmd.slice(4)));
    b.addEventListener('click', (ev) => {
      if (o.cmd === 'exit') return;
      if (ev.detail === 0 || !ev.isTrusted) {
        unlock();
        action(o.cmd);
      }
    });
    nav.append(b);
    if (active === o.id) b.focus({ preventScroll: true });
  }
  table.present(items, view);
  const g = u.g;
  output.className = 'ready';
  output.textContent =
    u.notice ||
    (u.screen === 'play'
      ? current(g).name + ' · Банк ' + fmt(g.bank) + ' · ' + (g.log[0] || 'Начало партии')
      : items
          .filter((o) => o.label)
          .map((o) => o.label)
          .join(', '));
  schedule();
}
function size() {
  pointer = null;
  const { width: w, height: h } = el.getBoundingClientRect();
  if (!w || !h) return;
  const scale = w / h > 1.15 ? Math.min(h / 578, w / 760) : Math.min(w / 390, h / 636);
  const width = Math.round(w / scale),
    height = Math.round(h / scale);
  if (width === W && height === H) return;
  W = width;
  H = height;
  if (u.g)
    u.handPage = Math.min(u.handPage, Math.floor(Math.max(0, current(u.g).hand.length - 1) / (W >= 730 ? 9 : 8)));
  table.resize(W, H);
  refresh();
}
function schedule() {
  if (pending || document.hidden) return;
  if (u.screen === 'roll' && u.rolling) {
    pending = setTimeout(
      () => {
        pending = null;
        u.rolling = false;
        refresh();
      },
      matchMedia('(prefers-reduced-motion: reduce)').matches ? 80 : 1850
    );
  } else if (u.screen === 'play' && current(u.g).bot) {
    pending = setTimeout(
      () => {
        pending = null;
        if (u.screen === 'play' && !document.hidden) commit(decide(u.g));
      },
      u.settings.fast ? 250 : 790
    );
  }
}
function clear() {
  u.selected = [];
  u.give = null;
  u.target = null;
  u.notice = '';
  clearTimeout(noticeTimer);
}
function goto(screen) {
  clearTimeout(pending);
  pending = null;
  pointer = null;
  if (!['target', 'burn', 'give', 'search'].includes(screen)) clear();
  u.page = 0;
  u.screen = screen;
  refresh();
}
function notice(str, bad = true) {
  if (bad) play('no');
  clearTimeout(noticeTimer);
  u.notice = str;
  noticeTimer = setTimeout(() => {
    u.notice = '';
    if (['play', 'shop'].includes(u.screen)) refresh();
  }, 2100);
  refresh();
}
function start() {
  u.rolls = [];
  const nums = [];
  const seats = Array.from({ length: u.count }, (_, i) => i);
  // Roll until the table has a unique highest face.
  do {
    for (const i of seats) {
      u.rolls[i] = toss();
      nums[i] = u.rolls[i].value;
    }
    const high = Math.max(...nums);
    if (nums.filter((v) => v === high).length === 1) break;
  } while (true);
  u.g = create(u.count, u.humans, nums);
  u.rolling = true;
  u.order = false;
  u.handPage = 0;
  save();
  goto('roll');
  play('roll', 0.22);
}
const privacy = () => u.g.players.filter((p) => !p.bot).length > 1 && !current(u.g).bot;
function begin() {
  u.handPage = 0;
  goto(privacy() ? 'pass' : 'play');
}
function commit(a) {
  const g = u.g,
    bot = current(g).bot,
    bank = g.bank,
    oldHand = current(g).hand.slice(),
    line = act(g, a);
  if (!line) {
    notice('Действие недоступно');
    return;
  }
  clear();
  if (a.type === 'set') {
    play('play');
    play('coin', 0.29);
    navigator.vibrate?.(14);
  }
  if (a.type === 'take') {
    play(a.id == null ? 'deal' : 'lift');
  }
  if (a.type === 'buy') play('coin');
  if (a.type === 'use') {
    const k = power(a.id);
    play(
      ['lift', 'back', 'deal', 'tap', 'key', 'coin', 'no', 'special'][k],
      0,
      [1.14, 0.82, 1.05, 1.1, 0.83, 0.79, 0.69, 0.92][k]
    );
    if (k === 2) play('play', 0.16);
    if (k === 1) play('lift', 0.08, 0.81);
    if (k === 6) play('special', 0.12, 0.63);
    if (k === 5) play('key', 0.11, 1.2);
  }
  if (bank && g.bank === 0 && power(a.id ?? 0) !== 6) play('pay', 0.09);
  if (a.type === 'end') {
    play('key');
    u.order = false;
    u.handPage = 0;
  } else if (!bot) {
    const h = current(g).hand,
      idx = h.findLastIndex((id) => !oldHand.includes(id));
    u.handPage = Math.floor(
      (idx >= 0 ? idx : Math.min(u.handPage * (W >= 730 ? 9 : 8), Math.max(0, h.length - 1))) / (W >= 730 ? 9 : 8)
    );
  }
  save();
  if (g.winner >= 0) {
    goto('win');
    play('coin', 0.61);
    return;
  }
  if (a.type === 'end' && privacy()) {
    goto('pass');
    return;
  }
  if (u.screen !== 'play') goto('play');
  if (typeof line === 'string' && (a.type !== 'take' || bot)) notice(line, false);
  else refresh();
}
function use(find) {
  commit({ type: 'use', id: u.selected[0], target: u.target, give: u.give, find });
}
function action(cmd) {
  const { g, screen: s } = u,
    p = g && current(g),
    id = Number(cmd.match(/\d+$/)?.[0]),
    sel = u.selected;
  if (['menu', 'setup', 'pause', 'play', 'confirm', 'settings', 'help', 'history'].includes(cmd)) {
    if (cmd === 'settings' || cmd === 'help') u.returnTo = s;
    play(cmd === 'menu' || cmd === 'play' ? 'back' : 'key');
    goto(cmd);
    return;
  }
  if (['less0', 'more0', 'less1', 'more1'].includes(cmd)) {
    const dir = cmd.startsWith('more') ? 1 : -1;
    if (id === 0) u.count = 2 + ((u.count - 2 + dir + 5) % 5);
    u.humans = id ? 1 + ((u.humans - 1 + dir + u.count) % u.count) : Math.min(u.humans, u.count);
    play('key', 0, dir > 0 ? 1.09 : 0.91);
    save();
    refresh();
    return;
  }
  if (['music', 'sound', 'speed', 'audio'].includes(cmd)) {
    const k = cmd === 'speed' ? 'fast' : cmd === 'audio' ? 'sound' : cmd;
    u.settings[k] = !u.settings[k];
    configure(u.settings);
    save();
    play('tap');
    refresh();
    return;
  }
  if (cmd === 'next' || cmd === 'prev') {
    let count =
      s === 'help'
        ? 4
        : s === 'history'
          ? Math.ceil(g.log.length / 10)
          : s === 'search'
            ? Math.ceil((g.deck.length || g.discard.length) / 8)
            : Math.ceil((p.hand.length - 1) / 8);
    u.page = (u.page + (cmd === 'prev' ? -1 : 1) + count) % count;
    play('lift');
    refresh();
    return;
  }
  if (cmd.startsWith('market')) return commit({ type: 'take', id });
  if (cmd.startsWith('cost')) return notice('Не хватает очков · ' + fmt(price[id] - p.score));
  if (cmd.startsWith('buy')) {
    u.k = id;
    goto('buy');
    play('tap');
    return;
  }
  if (cmd.startsWith('choice')) {
    if (s === 'give') {
      u.give = id;
      goto('target');
      play('lift');
      return;
    }
    use(id);
    return;
  }
  if (cmd.startsWith('target')) {
    u.target = id;
    use();
    return;
  }
  if (cmd.startsWith('pick')) {
    clearTimeout(noticeTimer);
    u.notice = '';
    if (sel.includes(id)) {
      sel.splice(sel.indexOf(id), 1);
      play('back');
    } else if (!g.drawn && canTake(g)) {
      return notice(title(id) + ' · Сначала добор');
    } else if (id >= 96) {
      u.selected = [id];
      play('lift');
    } else if (g.played) {
      return notice('Набор уже сыгран');
    } else if (sel[0] >= 96 || !sel.length) {
      u.selected = [id];
      play('lift');
    } else if (match([...sel, id])) {
      sel.push(id);
      play('lift', 0, 1 + sel.length * 0.04);
    } else {
      return notice(sel.length === 4 ? 'В наборе максимум 4 карты' : 'Нужна общая тема или цвет');
    }
    refresh();
    return;
  }
  switch (cmd) {
    case 'return':
      play('back');
      goto(u.returnTo);
      break;
    case 'workshop':
      workshop.open();
      break;
    case 'orbit':
      play('lift');
      table.tour();
      break;
    case 'toss':
      u.toy = toss();
      play('roll', 0.21);
      refresh();
      break;
    case 'fan':
      u.fan = (u.fan + 1) % 3;
      play('deal');
      refresh();
      break;
    case 'start':
      start();
      break;
    case 'skip':
      clearTimeout(pending);
      pending = null;
      u.rolling = false;
      table.advance(2100);
      refresh();
      break;
    case 'resume':
      u.count = g.players.length;
      u.humans = g.players.filter((q) => !q.bot).length;
      play('deal');
      begin();
      break;
    case 'begin':
      play('deal');
      begin();
      break;
    case 'deck':
      if (!available(g)) notice('Выберите одну открытую карту');
      else commit({ type: 'take' });
      break;
    case 'end':
      commit({ type: 'end' });
      break;
    case 'clear':
      clear();
      play('back');
      refresh();
      break;
    case 'set':
      commit({ type: 'set', ids: sel.slice() });
      break;
    case 'sort':
      u.order = !u.order;
      p.hand.sort((a, b) => (u.order ? ink(a) - ink(b) || a - b : a - b));
      play('deal');
      save();
      refresh();
      break;
    case 'page':
      u.handPage = (u.handPage + 1) % Math.ceil(p.hand.length / (W >= 730 ? 9 : 8));
      play('lift');
      refresh();
      break;
    case 'shop':
      if (g.bought) notice('Покупка уже сделана');
      else if (!g.drawn && canTake(g)) notice('Сначала возьмите карты');
      else {
        play('key');
        goto('shop');
      }
      break;
    case 'purchase':
      commit({ type: 'buy', k: u.k });
      break;
    case 'power': {
      const k = power(sel[0]),
        why = reason(g, sel[0]);
      if (why) return notice(why);
      if (k === 0) goto('target');
      else if (k === 2) goto('give');
      else if (k === 7) goto('search');
      else if (k === 6) goto('burn');
      else use();
      break;
    }
    case 'use':
      use();
      break;
  }
}
function back() {
  const dest = {
    menu: null,
    play: 'pause',
    help: u.returnTo,
    settings: u.returnTo,
    shop: 'play',
    buy: 'shop',
    target: 'play',
    search: 'play',
    give: 'play',
    history: 'play',
    pause: 'play',
    confirm: 'setup',
    burn: 'play',
    pass: 'menu',
  };
  if (u.screen === 'play' && u.selected.length) action('clear');
  else if (u.screen !== 'menu') goto(dest[u.screen] || 'menu');
}
function pick(e) {
  const box = el.getBoundingClientRect();
  return table.pick(((e.clientX - box.left) * W) / box.width, ((e.clientY - box.top) * H) / box.height);
}
nav.addEventListener('pointerdown', (e) => {
  if (pointer || e.button !== 0) return;
  const o = pick(e) || items.find((o) => o.id === e.target.dataset.piece);
  if (!o) {
    pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, orbit: true };
    nav.setPointerCapture(e.pointerId);
    return;
  }
  if (o.cmd === 'exit') return;
  unlock();
  pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, o };
  e.target.setPointerCapture(e.pointerId);
  table.press(o.id);
});
nav.addEventListener('pointermove', (e) => {
  if (pointer?.id !== e.pointerId) return;
  if (pointer.orbit) {
    table.look(((e.clientX - pointer.x) * W) / el.clientWidth, ((e.clientY - pointer.y) * H) / el.clientHeight);
    return;
  }
  if (!pointer.o.drag) return;
  const dx = e.clientX - pointer.x,
    dy = e.clientY - pointer.y;
  if (Math.hypot(dx, dy) > 7) pointer.dragging = true;
  if (pointer.dragging) table.drag(pointer.o.id, (dx * W) / el.clientWidth, (dy * H) / el.clientHeight);
});
function release(e) {
  if (!pointer || pointer.id !== e.pointerId) return;
  if (pointer.orbit) {
    pointer = null;
    table.look();
    return;
  }
  const { x, y, o, dragging } = pointer;
  const hit = document.elementFromPoint(e.clientX, e.clientY)?.dataset.piece === o.id;
  pointer = null;
  table.press(null);
  table.drag(null);
  if (e.type !== 'pointerup') {
    refresh();
    return;
  }
  if (dragging) {
    if (
      (e.clientY - y < -24 && !u.selected.includes(+o.cmd.slice(4))) ||
      (e.clientY - y > 24 && u.selected.includes(+o.cmd.slice(4)))
    )
      action(o.cmd);
    else refresh();
  } else if (hit || Math.hypot(e.clientX - x, e.clientY - y) < 10) action(o.cmd);
}
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) nav.addEventListener(event, release);
document.addEventListener('keydown', (e) => {
  if (document.querySelector('.is-open')) return;
  unlock();
  if (e.key === 'Escape' && !document.fullscreenElement) back();
  if (e.key === 'f' && !e.repeat) {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pointer = null;
    table?.look();
    clearTimeout(pending);
    pending = null;
    if (u.g && ['play', 'give', 'target', 'search', 'burn'].includes(u.screen) && privacy()) goto('pass');
    else if (table) refresh();
  } else schedule();
});
function debug() {
  const { screen, g } = u,
    visible = screen === 'play';
  return JSON.stringify({
    screen,
    webgl: table.webgl,
    camera: table.debug(),
    coordinates: 'CSS px from upper left, x right, y down',
    notice: u.notice,
    game: g && {
      turn: g.turn,
      round: g.number,
      winner: g.winner,
      bank: fmt(g.bank),
      owner: g.owner,
      scores: g.players.map((q) => fmt(q.score)),
      market: g.market.map(title),
      hand: visible && !current(g).bot ? current(g).hand.map(title) : [],
      drawn: g.drawn,
      used: g.used,
      played: g.played,
      selected: u.selected.map(title),
      events: g.log.slice(0, 3),
    },
    actions: items
      .filter((o) => o.cmd)
      .map((o) => ({
        action: o.cmd,
        text: o.label,
        x: Math.round((o.rect.x * el.clientWidth) / W),
        y: Math.round((o.rect.y * el.clientHeight) / H),
      })),
  });
}
async function init() {
  restore();
  configure(u.settings);
  await Promise.all([
    document.fonts.load('900 22px Nunito', 'Пико'),
    document.fonts.load('900 22px Nunito', 'Pocket 50'),
  ]);
  table = createTable(el, project);
  window.render_game_to_text = debug;
  window.advanceTime = (ms) => table.advance(ms);
  size();
  new ResizeObserver(size).observe(el);
  el.addEventListener('webglcontextrestored', () => location.reload());
  el.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    output.className = '';
    output.textContent = 'Восстанавливаем стол…';
  });
}
init().catch((err) => {
  output.className = '';
  if (err.message === 'WebGL') {
    output.innerHTML =
      'Для объёмного стола нужен WebGL. Включите аппаратное ускорение и перезапустите браузер. <a href="./">Повторить</a> · <a href="../../">Pocket Works</a>';
    return;
  }
  output.innerHTML = 'Не удалось открыть стол. <a href="./">Повторить</a> · <a href="../../">Pocket Works</a>';
  console.error(err);
});
