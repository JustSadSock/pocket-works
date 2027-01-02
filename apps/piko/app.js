import { stops } from './reels.js';
import { collection, progress, unlocked } from './collection.js';
import { profiles } from './profile.js';
import { installMobileRuntime } from '../../shared/mobile-runtime.js';
import { createWorkshopMode } from '../../shared/workshop-mode.js';
import {
  create,
  faces,
  botReaction,
  sideAction,
  quote,
  powers,
  fishingReward,
  fishingGoal,
  catchOdds,
  BITE_MS,
  valid,
  act,
  decide,
  match,
  MOLT,
  reels,
  canTake,
  available,
  power,
  ink,
  reason,
  current,
  title,
  fmt,
} from './rules.js';
import { capture, movement } from './motion.js';
import { createTable, toss } from './table.js';
import { layout, eventText } from './layout.js';
import { chapters, bookCard } from './notebook.js';
import { play, configure, unlock } from './sound.js';
import { rooms, roomCode } from './online.js';

installMobileRuntime();
const prefix = 'pocket-works:piko',
  output = document.querySelector('output'),
  nav = document.querySelector('nav');
const el = document.querySelector('canvas');
const editor = document.querySelector('#entry');
const u = {
  album: collection(),
  g: null,
  net: null,
  code: '',
  name: '',
  screen: 'menu',
  count: 3,
  humans: 1,
  fan: 0,
  page: 0,
  handPage: 0,
  selected: [],
  settings: { music: true, sound: true, fast: false },
};
let usableWidth,
  usableHeight,
  W,
  H,
  table,
  items = [],
  pending,
  noticeTimer,
  pointer,
  failed = false;
let localGame,
  loadSeats,
  waitUntil = 0;
const viewer = () => u.net?.me ?? u.interrupt ?? (current(u.g).bot ? 0 : u.g.turn);
const ownHand = () => u.g.players[viewer()].hand;
const network = rooms({
  state: receive,
  awarded(id) {
    if (!u.net?.signed || !id?.startsWith('piko.')) return;
    u.latest = id;
    u.album.fresh = true;
    if (u.screen === 'help') u.fitting = null;
    play('pay');
    u.reloadProfile?.();
  },
  status(message) {
    u.connection = message;
    goto('connecting');
  },
  failure(message) {
    offline();
    goto(u.code && !u.savedRoom ? 'join' : 'online');
    notice(message);
  },
  rejected(message) {
    u.sending = false;
    goto(u.net.game ? 'play' : 'lobby');
    notice(message);
  },
});
const workshop = createWorkshopMode({
  appName: 'Пико',
  version: '1.17.0',
  cachePrefix: 'piko-',
  storageNamespace: 'pocket-works:piko',
  onReset() {
    network.shutdown(true);
    localStorage.removeItem(prefix);
    localStorage.removeItem(prefix + ':album');
    location.reload();
  },
});
function keepAlbum() {
  try {
    localStorage.setItem(prefix + ':album', JSON.stringify(u.album));
  } catch {
    u.notice = 'Нет места для коллекции';
  }
}
function save() {
  const { settings, count, humans } = u;
  const g = u.net ? localGame : u.g;
  try {
    localStorage.setItem(prefix, JSON.stringify({ g, settings, count, humans, name: u.name }));
  } catch {
    if (!failed) {
      failed = true;
      u.notice = 'Нет места для сохранения';
    }
  }
}
function restore() {
  try {
    u.album = collection(JSON.parse(localStorage.getItem(prefix + ':album')));
  } catch {
    u.album = collection();
  }
  try {
    const v = JSON.parse(localStorage.getItem(prefix));
    if (!v) return;
    if (typeof v.name === 'string') u.name = v.name.slice(0, 14);
    if (v.g && !valid(v.g)) throw Error();
    // Older saves could leave the turn with a player who had already passed.
    if (v.g?.bank && v.g.passed.includes(v.g.turn)) {
      const g = v.g;
      do {
        g.turn = (g.turn + g.direction + g.players.length) % g.players.length;
      } while (g.passed.includes(g.turn) || g.turn === g.owner);
      g.drawn = g.bought = g.played = g.used = false;
      g.number++;
    }
    if (v.g) {
      u.g = v.g;
      u.g.bankNo ??= 1;
      u.g.highStakes = true;
      u.g.arcade = true;
      u.g.angling = true;
      // A saved haul already shown at the v1.9 rate is honoured until settlement.
      u.g.cove ??= !u.g.players.some((p) => p.dream?.count);
      u.g.tide ??= !u.g.players.some((p) => p.dream?.count);
      u.g.spun ??= u.g.bought ? [u.g.turn] : [];
      if (!u.g.wagers) {
        for (const q of u.g.players) if (q.dream?.bet != null) q.dream.legacy = true;
        u.g.wagers = true;
      }
      if (!u.g.casino) {
        u.g.deck.splice(Math.floor(Math.random() * (u.g.deck.length + 1)), 0, MOLT);
        u.g.casino = true;
      }
    }
    if (Number.isInteger(v.count) && v.count >= 2 && v.count <= 6) u.count = v.count;
    if (Number.isInteger(v.humans) && v.humans >= 1 && v.humans <= u.count) u.humans = v.humans;
    for (const key in u.settings)
      if (typeof v.settings?.[key] === 'boolean') u.settings[key] = v.settings[key];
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
    zIndex: o.cmd === 'withdraw' ? 100001 : Math.round((1 - depth) * 100000),
  });
}
const atCasino = () => ['shop', 'bets', 'fish'].includes(u.screen) && !!u.g?.bankNo;
let biteTimer;
function updateFishing() {
  clearTimeout(biteTimer);
  if (u.screen !== 'fish') return;
  const d = u.g.players[u.casinoSeat].dream || {};
  const now = Date.now() + (u.net?.offset || 0);
  const ms = d.bite - now;
  const phase = d.bite
    ? ms > 0
      ? 'wait'
      : ms >= -BITE_MS
        ? 'bite'
        : 'miss'
    : d.fish == null
      ? 'idle'
      : d.fish < 0
        ? 'miss'
        : 'land';
  if (phase === 'bite' && u.biteState !== 'bite') {
    play('bite');
    navigator.vibrate?.([40, 30, 60]);
  }
  u.biteState = phase;
  if (phase === 'wait' || phase === 'bite')
    biteTimer = setTimeout(refresh, Math.max(10, ms + (phase === 'bite' ? BITE_MS : 0) + 5));
}
function sideFeedback(d, previous) {
  if (!d || d.seq === previous?.seq) return;
  if (d.bet !== previous?.bet) play('coin');
  else if (d.bite) play('cast', 0.2);
  else if (d.fish >= 0) {
    play('catch');
    const p = u.g.players[u.casinoSeat];
    const before = previous?.count
      ? fishingReward(u.g, { ...p, dream: previous }, previous.count)
      : { fish: 0, pearls: 0, gifts: [] };
    const after = fishingReward(u.g, { ...p, dream: d }, d.count);
    if (after.gifts.length > before.gifts.length || after.pearls > before.pearls) play('pay', 0.25);
    else if (after.fish > before.fish) play('coin', 0.31);
    table.wave(u.casinoSeat);
  } else play('back');
}
function sendSide(type) {
  const g = u.g,
    seat = u.casinoSeat,
    prev = g.players[seat].dream;
  const a = { type, bankNo: g.bankNo, match: u.net?.match };
  if (type === 'bet') {
    if (prev?.bet != null || u.guess == null || !g.wagers) return;
    Object.assign(a, { target: u.guess, stake: u.stake, odds: u.odds });
  }
  if (type === 'hook') a.bite = prev?.bite;
  if (type === 'cast' && !u.castPoint) u.castPoint = { x: 0, y: 384 };
  if (type === 'cast' && prev?.reeled && Date.now() + (u.net?.offset || 0) < prev.reeled + 480)
    return table.nudge('cast');
  if (u.net) {
    u.sending = true;
    network.send(a);
    if (type === 'bet') refresh();
    return;
  }
  const before = { ...prev };
  if (!sideAction(g, a, seat)) return table.nudge('board');
  sideFeedback(g.players[seat].dream, before);
  save();
  refresh();
}
function openCasino(screen, seat) {
  u.casinoSeat = seat;
  u.handoff = privacy() && (seat !== u.g.turn || u.screen === 'pass');
  u.guess = u.tier = null;
  u.stake = 1;
  u.biteState = 'idle';
  play('key');
  goto(screen);
}
function exitCasino() {
  goto(u.handoff && privacy() ? 'pass' : 'play');
}
function award(g, i) {
  const r = g.players[i]?.reward;
  if (!r) return;
  if (r.amount) {
    play('coin', 0.3);
    table.award(i, r.amount);
  }
  if (r.net == null) {
    u.receipt = r.amount === 2 ? 'Ставка +1' : r.amount ? 'Улов +0,5' : 'Ставка не сыграла';
  } else {
    const bet = r.refund
      ? 'Возврат ставки'
      : r.bet == null
        ? ''
        : 'Ставка ' + (r.net > 0 ? '+' : '−') + fmt(Math.abs(r.net));
    u.receipt = [
      bet,
      r.fish ? 'Улов +' + fmt(r.fish) : '',
      r.pearls ? 'Жемчуг +' + r.pearls : '',
      ...(r.gifts || []).map((k) => powers[k]),
    ]
      .filter(Boolean)
      .join(' · ');
    if (r.net < 0) play('no');
  }
  clearTimeout(u.receiptTimer);
  u.receiptTimer = setTimeout(() => {
    u.receipt = null;
    if (u.screen === 'play') refresh();
  }, 3300);
}
function refresh() {
  if (progress(u.album, u.g, u.net?.me)) keepAlbum();
  updateFishing();
  if (u.screen === 'bets' && u.guess != null && u.g.players[u.casinoSeat].dream?.bet == null) {
    const offer = quote(u.g, u.casinoSeat, u.guess);
    if (!offer || offer.odds !== u.odds || u.stake > offer.limit) {
      u.guess = null;
      u.notice = 'Расклад изменился. Выберите игрока';
    }
  }
  const active = document.activeElement?.dataset?.piece;
  if (u.album.fresh && u.screen === 'help' && chapters(u.net)[u.page]?.tab === 4) {
    u.album.fresh = false;
    keepAlbum();
  }
  const { list, view } = layout(u, usableWidth, usableHeight);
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
    if (o.cmd === 'friends') b.dataset.socialInvite = '';
    b.setAttribute('aria-label', o.label);
    if (o.id === 'primary') b.id = 'primary-action';
    o.node = b;
    if (o.id === 'vault') b.setAttribute('aria-expanded', String(!!u.vault));
    if (o.drag) b.setAttribute('aria-pressed', u.selected.includes(+o.cmd.slice(4)));
    b.addEventListener('click', (ev) => {
      if (o.cmd === 'exit') {
        // WebKit can deliver a compatibility click to a link that appeared
        // underneath the finger after pointerup. Only follow a deliberate tap.
        if (ev.detail !== 0 && exitDown !== o) ev.preventDefault();
        exitDown = null;
        return;
      }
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
    eventText(u.notice) ||
    (u.screen === 'play'
      ? current(g).name + ' · Банк ' + fmt(g.bank) + ' · ' + (eventText(g.log[0]) || 'Начало партии')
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
  const css = getComputedStyle(el.parentElement);
  const [top, right, bottom, left] = ['Top', 'Right', 'Bottom', 'Left'].map(
    (side) => parseFloat(css['padding' + side]) || 0
  );
  const vw = w - left - right,
    vh = h - top - bottom;
  if (vw < 1 || vh < 1) return;
  const aspect = vw / vh;
  const scale = aspect > 1.15 ? Math.min(vh / 578, vw / 760) : Math.min(vw / 390, vh / 636);
  const width = Math.round(w / scale),
    height = Math.round(h / scale);
  const sw = (width * vw) / w,
    sh = (height * vh) / h;
  const ox = (left * width) / w,
    oy = (top * height) / h;
  if (
    width === W &&
    height === H &&
    sw === usableWidth &&
    sh === usableHeight &&
    ox === u.offsetX &&
    oy === u.offsetY &&
    u.dpr === devicePixelRatio
  )
    return;
  u.offsetX = ox;
  u.offsetY = oy;
  u.dpr = devicePixelRatio;
  usableWidth = sw;
  usableHeight = sh;
  W = width;
  H = height;
  if (u.g)
    u.handPage = Math.min(
      u.handPage,
      Math.floor(Math.max(0, ownHand().length - 1) / (usableWidth >= 730 ? 9 : 8))
    );
  table.resize(W, H, { sw, sh, ox, oy });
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
  } else if (
    (u.screen === 'play' || atCasino()) &&
    !u.payout &&
    !u.handoff &&
    current(u.g).bot &&
    u.interrupt == null &&
    !u.vault &&
    !u.selected.length &&
    !u.sending &&
    (!u.net || (u.net.host && !u.net.botSeats))
  ) {
    pending = setTimeout(
      () => {
        pending = null;
        if ((u.screen === 'play' || atCasino()) && !document.hidden)
          commit(u.net ? { type: 'standIn' } : decide(u.g));
      },
      Math.max(atCasino() ? 2100 : u.settings.fast ? 250 : 790, waitUntil - performance.now())
    );
  }
}
function clear() {
  u.vault = false;
  u.selected = [];
  u.give = null;
  u.target = null;
  u.notice = '';
  clearTimeout(noticeTimer);
}
function goto(screen) {
  if (screen !== 'play') u.wheel = false;
  if (screen !== 'shop' && u.payout) {
    clearTimeout(payoutTimer);
    u.spinning = false;
    u.payout = null;
    u.prizeId = null;
  }
  if (screen === 'menu' || screen === 'roll') {
    u.interrupt = null;
    u.receipt = null;
    u.justPassed = null;
  }
  if (!['shop', 'bets', 'fish', 'buy'].includes(screen)) {
    u.casinoSeat = null;
    u.handoff = false;
  }
  editor.blur();
  clearTimeout(pending);
  pending = null;
  pointer = null;
  if (!['target', 'burn', 'give', 'search', 'molt'].includes(screen)) clear();
  u.page = 0;
  if (u.net?.game?.cove && u.g?.passed.includes(u.net.me) && (screen === 'fish') !== (u.screen === 'fish'))
    network.send({ type: 'shore', out: screen === 'fish', bankNo: u.g.bankNo, match: u.net.match });
  u.screen = screen;
  refresh();
}
function notice(str, bad = true) {
  if (bad) play('no');
  clearTimeout(noticeTimer);
  u.notice = str;
  noticeTimer = setTimeout(() => {
    u.notice = '';
    if (['play', 'shop', 'online', 'join', 'lobby'].includes(u.screen)) refresh();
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
const privacy = () => !u.net && u.g.players.filter((p) => !p.bot).length > 1 && !current(u.g).bot;
function begin() {
  u.handPage = 0;
  goto(privacy() ? 'pass' : 'play');
}
function commit(a, spinSeat) {
  if (u.net) {
    if (u.sending) return;
    u.sending = true;
    network.send({ ...a, rev: u.net.rev });
    refresh();
    return;
  }
  const g = u.g,
    bot = current(g).bot,
    manualSpin = a.type === 'spin' && spinSeat != null,
    observer = manualSpin ? spinSeat : viewer(),
    before = capture(g, observer),
    bank = g.bank,
    previousOwner = g.owner,
    oldHand = ownHand().slice(),
    actor = manualSpin
      ? observer
      : a.type === 'safe' || (a.type === 'use' && u.selected.length)
        ? viewer()
        : g.turn,
    line = act(g, a, actor);
  if (a.type === 'safe') a = { ...a, index: actor };
  if (!line) {
    notice('Действие недоступно');
    return;
  }
  if (performance.now() - lastBotCheer > 5500) {
    const reaction = botReaction(g, actor, a, previousOwner);
    if (reaction) {
      showCheer(reaction.seat, reaction.face);
      lastBotCheer = performance.now();
    }
  }
  if (manualSpin) {
    save();
    if (!u.handoff) showNew(oldHand);
    return revealSpin(before, g, { ...a, index: actor });
  }
  table.move(movement(before, g, a, u.settings.fast));
  clear();
  effects(a, bank && !g.bank);
  if (a.type === 'use') animatePower(g);
  if (a.type === 'end') {
    u.order = false;
    u.handPage = 0;
  } else if (!bot || a.type === 'use' || a.type === 'safe') showNew(oldHand);
  save();
  if (g.winner >= 0) {
    goto('win');
    play('coin', 0.61);
    return;
  }
  if (a.type === 'use' && u.interrupt != null) {
    u.interrupt = null;
    u.handPage = 0;
    goto(current(g).bot ? 'play' : 'pass');
    return;
  }
  if (bank && !g.bank && u.humans === 1) award(g, 0);
  if (a.type === 'end' && !bot) u.justPassed = null;
  if (a.type === 'end' && !bot && g.passed.includes(actor)) {
    u.justPassed = actor;
    waitUntil = performance.now() + 5100;
  }
  if (a.type === 'end' && privacy()) {
    goto('pass');
    return;
  }
  if (bot && atCasino() && !(bank && !g.bank) && (u.screen !== 'fish' || g.passed.includes(u.casinoSeat))) {
    return refresh();
  }
  if (u.screen !== 'play') goto('play');
  else refresh();
}

let payoutTimer;
function revealSpin(before, g, a) {
  clearTimeout(payoutTimer);
  u.spinning = true;
  u.casinoSeat = before.me;
  // A remote spin can replace g.spin before the wheels have stopped.
  const result = (u.reelResult = { ...g.spin });
  u.payout = movement(before, g, a, u.settings.fast);
  u.prizeId = result.result > 0 ? g.players[before.me].hand.find((id) => !before.hand.includes(id)) : null;
  const ms = matchMedia('(prefers-reduced-motion: reduce)').matches ? 150 : u.settings.fast ? 1150 : 2100;
  u.spinMs = ms;
  goto('shop');
  spinSound(ms);
  payoutTimer = setTimeout(() => {
    u.spinning = false;
    if (u.screen !== 'shop' || u.reelResult !== result || !u.payout) return;
    play(result.result >= 0 ? 'pay' : 'no');
    if (g.winner >= 0) {
      u.payout = null;
      u.prizeId = null;
      goto('win');
    } else refresh();
  }, ms);
}
function spinSound(ms) {
  if (ms < 200) return;
  play('key');
  play('coin', ms * 0.000098, 1.2);
  play('roll', ms * 0.000172, 1.35);
  play('roll', ms * 0.00041, 1.12);
  for (let j = 0; j < 3; j++) play('key', (ms * stops[j]) / 1000, 0.83 + j * 0.16);
}
function animatePower(g) {
  const { actor, target, blocked } = g.fx;
  if (target != null && !blocked) {
    if (u.net) {
      if ([actor, target].includes(u.net.me)) u.unread = true;
    } else for (const index of [actor, target]) g.players[index].unread = true;
  }
  waitUntil = performance.now() + (u.settings.fast ? 1140 : 2080);
  clearTimeout(pending);
  pending = null;
  table.animate(g, viewer(), u.settings.fast);
}
function effects(a, paid) {
  if (a.type === 'safe' && a.index === viewer()) {
    play('lift', 0, 0.91);
    play('key', u.settings.fast ? 0.48 : 0.83, 0.74);
    waitUntil = performance.now() + (u.settings.fast ? 510 : 910);
  }
  if (a.type === 'set') {
    waitUntil = performance.now() + (u.settings.fast ? 560 : 1280);
    play('play');
    play('coin', u.settings.fast ? 0.39 : 0.76);
    navigator.vibrate?.(14);
  }
  if (a.type === 'take' || a.type === 'pearl') {
    if (a.type === 'pearl') play('catch');
    play(a.market || a.id != null ? 'lift' : 'deal');
  }
  if (a.type === 'spin') {
    spinSound(u.settings.fast ? 1150 : 2100);
    waitUntil = performance.now() + (u.settings.fast ? 1210 : 2180);
  }
  if (a.type === 'buy') play('coin');
  if (a.type === 'use') {
    const k = a.power ?? power(a.id);
    play(
      ['lift', 'back', 'deal', 'tap', 'key', 'coin', 'no', 'special', 'deal'][k],
      0,
      [1.14, 0.82, 1.05, 1.1, 0.83, 0.79, 0.69, 0.92, 0.88][k]
    );
    const rate = u.settings.fast ? 0.54 : 1;
    if (u.g.fx?.blocked) play('key', rate * 0.99, 1.32);
    else {
      if (k === 2 || k === 0) play('play', rate * 0.68);
      if (k === 2) play('deal', rate * 1.25);
      if (k === 1) play('lift', rate * 0.18, 0.81);
      if (k === 4) play('key', rate * 0.78, 0.69);
      if (k === 6) play('special', rate * 0.49, 0.63);
      if (k === 5) play('key', rate * 0.58, 1.2);
      if (k === 8) play('deal', rate * 0.81, 1.22);
    }
  }
  if (paid && (a.power ?? power(a.id ?? 0)) !== 6)
    play('pay', (a.power ?? power(a.id ?? 0)) === 4 ? (u.settings.fast ? 0.45 : 0.83) : 0.09);
  if (a.type === 'end') play('key');
}
function showNew(oldHand) {
  const h = ownHand(),
    idx = h.findLastIndex((id) => !oldHand.includes(id));
  u.handPage = Math.floor(
    (idx >= 0 ? idx : Math.min(u.handPage * (usableWidth >= 730 ? 9 : 8), Math.max(0, h.length - 1))) /
      (usableWidth >= 730 ? 9 : 8)
  );
}
const handOrder = (a, b) => (u.order ? ink(a) - ink(b) || a - b : a - b);
function offline() {
  if (u.net) u.g = localGame;
  u.net = null;
  u.sending = false;
  u.savedRoom = roomCode(network.saved?.roomId);
  u.order = u.sorted = false;
}
function receive(next, joined) {
  const old = u.net,
    g = next.game;
  if (!joined && old?.game && old.match === next.match && next.cheer && next.cheer.n > (old.cheer?.n || 0)) {
    old.cheer = next.cheer;
    showCheer(next.cheer.seat, next.cheer.face);
  }
  if (!joined && old?.game && next.bell && next.bell.n > (old.bell?.n || 0)) {
    old.bell = next.bell;
    chime(next.bell.seat);
  }
  if (!old) localGame = u.g;
  next.offset = next.serverTime ? next.serverTime - Date.now() : 0;
  if (!joined && old && next.rev === old.rev) {
    let coinsChanged = false;
    if (g && old.game) {
      for (const [i, q] of g.players.entries()) {
        if (!!old.game.players[i].facing !== !!q.facing) {
          old.game.players[i].facing = q.facing;
          coinsChanged = true;
        }
        if (old.game.players[i].score === q.score) continue;
        old.game.players[i].score = q.score;
        coinsChanged = true;
      }
    }
    if (g && old.game && g.players[next.me].dream?.seq !== old.game.players[next.me].dream?.seq) {
      const me = old.game.players[next.me],
        d = g.players[next.me].dream;
      sideFeedback(d, me.dream);
      me.dream = d;
      me.dry = g.players[next.me].dry;
      old.offset = next.offset;
      u.sending = false;
      return refresh();
    }
    if (
      coinsChanged ||
      old.host !== next.host ||
      next.seats.some((q, i) => q.online !== old.seats[i].online)
    ) {
      old.host = next.host;
      old.seats = next.seats;
      refresh();
    }
    return;
  }
  pointer = null;
  table.press(null);
  table.drag(null);
  u.sending = false;
  u.net = next;
  if (!g || joined || !old?.game) u.unread = !!g?.players[next.me].receipts?.length;
  loadSeats?.(next.seats, joined || (!!g && !old?.game));
  u.g = g;
  u.savedRoom = next.code;
  u.code = '';
  if (!g) {
    if (old && next.seats.length > old.seats.length) play('coin');
    if (old && next.seats.length < old.seats.length) play('back');
    if (u.screen === 'depart' && old?.phase === 'lobby') return refresh();
    return goto('lobby');
  }

  if (
    !joined &&
    old?.game &&
    next.effect?.type === 'spin' &&
    next.effect.index === next.me &&
    next.rev === old.rev + 1
  ) {
    const before = capture(old.game, next.me);
    showNew(before.hand);
    return revealSpin(before, g, next.effect);
  }
  if (!joined && old?.game && next.effect && next.rev === old.rev + 1)
    table.move(
      movement(
        capture(old.game, next.me),
        g,
        { ...next.effect, id: next.effect.index === next.me ? u.selected[0] : undefined },
        u.settings.fast
      )
    );
  if (!joined && old?.game && g.fx && g.fx.seq !== old.game.fx?.seq) {
    animatePower(g);
    if (next.effect?.type !== 'use') effects({ type: 'use', power: g.fx.k }, false);
  }
  if (g.winner >= 0) {
    if (old?.phase !== 'finished') play('pay');
    return goto('win');
  }
  if (!joined && old?.phase === 'lobby') {
    u.order = u.sorted = false;
    u.handPage = 0;
    u.rolls = g.rolls.map((face) => toss(face));
    u.rolling = true;
    play('roll', 0.22);
    return goto('roll');
  }
  if (joined || !old?.game) {
    u.handPage = 0;
    return goto('play');
  }
  if (old.game.bankNo && g.bankNo !== old.game.bankNo) award(g, next.me);
  if (u.sorted) ownHand().sort(handOrder);
  showNew(old.game.players[old.me].hand);
  const a = next.effect;
  if (a?.type === 'take') a.count = Math.min(2, available(old.game));
  if (a) effects(a, old.game.bank && !g.bank);
  if (atCasino() && !u.payout && a?.index !== next.me) {
    if (old.game.bankNo !== g.bankNo || (u.screen === 'fish' && !g.passed.includes(next.me)))
      return goto('play');
    return refresh();
  }
  if (a?.type === 'safe' && a.index !== next.me && next.rev === old.rev + 1) return refresh();
  if (u.screen === 'play' && u.vault && a?.index !== next.me && !g.passed.includes(next.me)) return refresh();
  if (u.screen === 'shop' && u.payout) return refresh();
  if (a?.type === 'spin' && a.index !== next.me) return refresh();
  if (
    a?.index !== next.me &&
    g.casino &&
    ['play', 'target', 'give', 'molt', 'burn', 'search'].includes(u.screen) &&
    u.selected[0] >= 96 &&
    ownHand().includes(u.selected[0]) &&
    !reason(g, u.selected[0], next.me) &&
    (u.give == null || ownHand().includes(u.give))
  )
    return refresh();
  if (['settings', 'pause', 'help', 'history', 'depart', 'roll'].includes(u.screen)) {
    refresh();
    return;
  }
  if (!a && g.turn === next.me) return refresh();
  goto('play');
}
function edit(field) {
  const name = field === 'name';
  editor.hidden = false;
  editor.maxLength = name ? 14 : 512;
  editor.setAttribute('aria-label', name ? 'Ваше имя' : 'Код или ссылка');
  editor.value = u[field];
  u.editing = field;
  editor.focus({ preventScroll: true });
  editor.select();
  refresh();
}
editor.addEventListener('input', () => {
  if (u.editing === 'name') u.name = editor.value;
  if (u.editing === 'code')
    u.code =
      roomCode(editor.value) ||
      editor.value
        .toUpperCase()
        .replace(/[^A-F0-9]/g, '')
        .slice(0, 8);
  refresh();
});
editor.addEventListener('blur', () => {
  u.editing = null;
  editor.hidden = true;
  u.name = u.name.trim() || 'Игрок';
  save();
  if (table) refresh();
});
editor.addEventListener('keydown', (e) => {
  if (['Enter', 'Escape'].includes(e.key)) {
    e.preventDefault();
    const join = u.editing === 'code' && e.key === 'Enter';
    editor.blur();
    if (join) action('connect');
  }
});
function paste(text) {
  const code = roomCode(text);
  if (!code) return notice('Нужен код из 8 знаков или ссылка');
  u.code = code;
  clear();
  refresh();
}
document.addEventListener('paste', (e) => {
  if (u.screen === 'join' && !u.editing) {
    e.preventDefault();
    paste(e.clipboardData?.getData('text'));
  }
});
async function copyInvite(link) {
  const url = new URL('./', location.href);
  url.searchParams.set('room', u.net.code);
  const text = link ? url.href : u.net.code;
  try {
    await navigator.clipboard.writeText(text);
    if (u.screen === 'lobby') notice(link ? 'Ссылка скопирована' : 'Код скопирован', false);
  } catch {
    if (u.screen === 'lobby') notice('Передайте другу код над этой строкой');
  }
}
function netAction(cmd) {
  switch (cmd) {
    case 'online':
      if (u.screen === 'join') u.code = '';
      goto('online');
      break;
    case 'join':
      u.code = '';
      goto('join');
      break;
    case 'code':
    case 'name':
      edit(cmd);
      break;
    case 'erase':
      u.code = u.code.slice(0, -1);
      clear();
      refresh();
      break;
    case 'paste':
      if (navigator.clipboard?.readText)
        navigator.clipboard
          .readText()
          .then((text) => {
            if (u.screen === 'join') paste(text);
          })
          .catch(() => {
            if (u.screen === 'join') notice('Нажмите на код и вставьте из буфера');
          });
      else edit('code');
      break;
    case 'copy':
    case 'link':
      void copyInvite(cmd === 'link');
      break;
    case 'friends':
      if (window.PocketSocial) window.PocketSocial.open(network.roomId, 'piko');
      else notice('Отправьте ссылку на комнату');
      break;
    case 'rejoin':
      network.resume();
      break;
    case 'createRoom':
    case 'connect':
      if (cmd === 'connect' && !roomCode(u.code)) {
        notice('Введите все 8 знаков');
        return true;
      }
      save();
      network.connect({ name: u.name, code: cmd === 'connect' ? u.code : null });
      break;
    case 'cancelNet':
      network.shutdown();
      offline();
      goto('online');
      break;
    case 'addBot':
    case 'removeBot':
      if (u.net?.host && u.net.botSeats && u.screen === 'lobby') commit({ type: cmd });
      break;
    case 'netStart':
      commit({ type: 'start' });
      break;
    case 'standIn':
      commit({ type: 'standIn' });
      break;
    case 'rematch':
      commit({ type: 'lobby' });
      break;
    case 'depart':
    case 'forget':
      u.beforeExit = u.screen;
      goto(cmd);
      break;
    case 'stay':
      goto(u.beforeExit);
      break;
    case 'leaveRoom':
      network.shutdown(true);
      offline();
      goto(u.screen === 'forget' ? 'online' : 'menu');
      break;
    default:
      if (!cmd.startsWith('digit')) return false;
      if (u.code.length < 8) u.code += cmd.at(-1);
      clear();
      refresh();
  }
  play('key');
  return true;
}
function use(find) {
  commit({ type: 'use', id: u.selected[0], target: u.target, give: u.give, find });
}
function rejectCard(id, hints) {
  play('no', 0, 0.89);
  navigator.vibrate?.(12);
  table.nudge(id, hints);
}
let lastRing = -Infinity,
  lastRoom;
function chime(seat) {
  table.ring(seat);
  play('bell');
}
function openNotes() {
  const s = u.screen;
  const focus = s === 'play' ? u.selected[0] : null;
  const card = bookCard(focus);
  const key =
    s === 'shop'
      ? 'odds'
      : s === 'bets'
        ? 'bets'
        : s === 'fish'
          ? 'fish'
          : u.vault
            ? 'safe'
            : card >= 0
              ? 'power' + card
              : focus != null
                ? 'set'
                : 'start';
  u.fitting = null;
  u.sample = u.album.skin;
  u.bookFocus = card >= 0 ? power(focus) : null;
  u.bookTier = s === 'shop' ? u.tier : null;
  u.bookBank = u.g?.bankNo;
  u.returnTo = s;
  clearTimeout(pending);
  pending = null;
  u.screen = 'help';
  u.page = Math.max(
    0,
    chapters(u.net).findIndex((p) => p.key === key)
  );
  play('lift');
  refresh();
}
function closeNotes() {
  play('back');
  const next = u.returnTo;
  if (['shop', 'bets', 'fish'].includes(next) && u.bookBank !== u.g?.bankNo) return exitCasino();
  if (next === 'play' && u.net) {
    const me = u.net.me;
    if (
      u.g.passed.includes(me) ||
      u.selected.some((id) => !ownHand().includes(id)) ||
      (u.selected.length && u.selected[0] < 96 && me !== u.g.turn)
    )
      clear();
  }
  u.screen = next;
  u.page = 0;
  refresh();
}
let lastCheer = -Infinity,
  lastBotCheer = -Infinity;
function showCheer(seat, face) {
  if (u.screen !== 'play' || !faces[face]) return;
  table.emote(seat, face);
  play(['catch', 'coin', 'bite', 'no', 'back', 'key'][face], 0, 0.56);
}
function action(cmd) {
  if (cmd === 'emotions') {
    if (u.screen !== 'play') return;
    u.wheel = !u.wheel;
    play(u.wheel ? 'lift' : 'back');
    return refresh();
  }
  if (cmd.startsWith('cheer') && u.wheel) {
    const face = Number(cmd.slice(5));
    if (!faces[face]) return;
    if (u.net && performance.now() - lastCheer < 1950) {
      table.nudge('mood' + face);
      play('no', 0, 0.4);
      return;
    }
    u.wheel = false;
    refresh();
    if (u.net) {
      lastCheer = performance.now();
      network.send({ type: 'cheer', match: u.net.match, face });
    } else showCheer(viewer(), face);
    return;
  }

  if (cmd === 'ring') {
    if (lastRoom === u.net?.code && performance.now() - lastRing < (u.net ? 6000 : 1250)) {
      table.nudge('bell');
      return;
    }
    lastRing = performance.now();
    lastRoom = u.net?.code;
    if (u.net) network.send({ type: 'ring' });
    else chime(u.g?.turn);
    return;
  }
  if (cmd === 'bankCoin') {
    table.flick(items.find((o) => o.cmd === cmd)?.id, 60, 110);
    play('coin');
    return;
  }
  if (cmd === 'flipCoin') {
    table.flipCoins();
    play('pay');
    return;
  }

  if (u.spinning) return;
  if (u.editing) editor.blur();
  if (u.sending && !['cancelNet', 'stay'].includes(cmd)) return;
  if (netAction(cmd)) return;
  const { g, screen: s } = u,
    p = g && current(g),
    id = Number(cmd.match(/\d+$/)?.[0]),
    sel = u.selected;

  if (cmd === 'bowl') {
    u.bowl = !u.bowl;
    play('bite');
    return refresh();
  }
  if (cmd === 'whale') {
    table.breach();
    play('catch');
    return;
  }
  if (cmd === 'help') return openNotes();
  if (s === 'help' && cmd.startsWith('tryOn')) {
    u.fitting = id;
    play('lift');
    return refresh();
  }
  if (s === 'help' && cmd.startsWith('sample')) {
    u.sample = id;
    play('lift');
    return refresh();
  }
  if (s === 'help' && (cmd === 'wear' || cmd === 'companion')) {
    if (cmd === 'wear' && unlocked(u.album, u.sample)) u.album.skin = u.sample;
    if (cmd === 'companion' && u.album.record >= 10) u.album.companion = !u.album.companion;
    keepAlbum();
    play('coin');
    return refresh();
  }
  if (s === 'help' && cmd === 'return') return closeNotes();
  if (s === 'help' && cmd.startsWith('chapter')) {
    const ix = chapters(u.net).findIndex((p) => p.tab === id);
    if (ix === u.page) {
      table.nudge('bookmark' + id);
      return;
    }
    u.page = ix;
    play('lift');
    return refresh();
  }
  if (cmd.startsWith('casinoSeat')) return openCasino('shop', id);
  if (cmd.startsWith('dreamBet')) return openCasino('bets', id);
  if (cmd.startsWith('dreamFish')) return openCasino('fish', id);
  if (cmd === 'exitCasino') return exitCasino();
  if (cmd === 'backCasino') {
    u.guess = null;
    return goto('shop');
  }
  if (cmd === 'bets' || cmd === 'fish') {
    play('tap');
    return goto(cmd);
  }
  if (cmd === 'reselect') {
    u.guess = null;
    play('back');
    return refresh();
  }
  if (cmd.startsWith('guess')) {
    const offer = quote(g, u.casinoSeat, id);
    if (!offer) return;
    u.guess = id;
    u.notice = '';
    u.stake = 1;
    u.odds = offer.odds;
    play('tap');
    return refresh();
  }
  if (cmd.startsWith('stake')) {
    const q = quote(g, u.casinoSeat, u.guess);
    const mine = g.players[u.casinoSeat];
    if (!q || mine.dream?.bet != null) return;
    const max = Math.min(q.limit, Math.floor(mine.score / 2));
    const next =
      cmd === 'stakeMax' ? max : cmd === 'stakeLess' ? u.stake - 1 : cmd === 'stakeMore' ? u.stake + 1 : id;
    if (!Number.isInteger(next) || next < 1 || next > max || u.stake === next) return;
    const diff = next - u.stake;
    u.stake = next;
    play('coin', 0, 0.86 + 0.05 * next);
    if (Math.abs(diff) > 1) play('coin', 0.095, diff > 0 ? 1.21 : 0.75);
    return refresh();
  }
  if (cmd === 'placeBet') return sendSide('bet');
  if (cmd === 'hook' || cmd === 'cast') return sendSide(cmd);
  if (cmd === 'vault') {
    const open = !u.vault;
    clearTimeout(pending);
    pending = null;
    clear();
    u.vault = open;
    play('key', 0, open ? 1.22 : 0.78);
    refresh();
    return;
  }
  if (cmd === 'withdraw' || cmd.startsWith('store'))
    return commit({ type: 'safe', id: cmd === 'withdraw' ? null : id });
  if (cmd.startsWith('interrupt')) {
    u.interrupt = id;
    u.handPage = 0;
    goto('pass');
    return;
  }
  if (cmd === 'returnHand') {
    u.interrupt = null;
    u.handPage = 0;
    goto(current(g).bot ? 'play' : 'pass');
    return;
  }
  if (cmd === 'collect') {
    if (u.reelResult?.result >= 0) play(u.reelResult.result ? 'lift' : 'coin');
    if (u.payout && !u.handoff && (u.prizeId == null || ownHand().includes(u.prizeId))) table.move(u.payout);
    u.payout = null;
    u.prizeId = null;
    exitCasino();
    return;
  }
  if (cmd === 'greetGull') {
    table.gull();
    play('lift', 0, 1.38);
    play('lift', 0.2, 1.62);
    return;
  }
  if (cmd.startsWith('tier')) {
    u.tier = id;
    play('key');
    refresh();
    return;
  }
  if (cmd === 'spin' && s === 'shop' && u.tier != null && !u.payout)
    return commit({ type: 'spin', tier: u.tier }, u.casinoSeat);
  if (cmd.startsWith('wallet')) {
    u.purse = id;
    play('coin');
    goto('wallet');
    return;
  }
  if (cmd === 'dance') {
    table.dance();
    play('catch');
    return;
  }
  if (cmd.startsWith('wave')) {
    table.wave(id);
    play('tap', 0, 1 + id * 0.045);
    return;
  }
  if (
    ['journal', 'inspect', 'menu', 'setup', 'pause', 'play', 'confirm', 'settings', 'history'].includes(cmd)
  ) {
    if (cmd === 'journal') {
      if (u.net) u.unread = false;
      else {
        g.players[viewer()].unread = false;
        save();
      }
    }
    if (cmd === 'settings') u.returnTo = s;
    play(cmd === 'menu' || cmd === 'play' ? 'back' : 'key');
    goto(cmd);
    return;
  }
  if (s === 'setup' && cmd.startsWith('human')) {
    u.humans = id + 1;
    play('key');
    save();
    return refresh();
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
        ? chapters(u.net).length
        : s === 'history'
          ? Math.ceil(g.log.length / 10)
          : s === 'search'
            ? Math.ceil((g.deck.length || g.discard.length) / 8)
            : Math.ceil((ownHand().length - 1) / 8);
    u.page = (u.page + (cmd === 'prev' ? -1 : 1) + count) % count;
    play('lift');
    refresh();
    return;
  }
  if (cmd === 'shell') {
    if (viewer() !== g.turn) return notice('Жемчуг можно потратить в свой ход', false);
    if (g.dived) return notice('Одна жемчужина за ход', false);
    if (!g.market.length) return notice('Рынок пуст', false);
    play('lift');
    return goto('pearl');
  }
  if (s === 'pearl' && cmd.startsWith('dive')) return commit({ type: 'pearl', id });
  if (cmd.startsWith('market')) return commit({ type: 'take', id });
  if (cmd.startsWith('cost'))
    return notice(
      g.bought
        ? 'Покупка уже сделана'
        : !g.drawn && canTake(g)
          ? 'Сначала возьмите карты'
          : 'Не хватает очков · ' + fmt((u.net ? (u.net.price?.[id] ?? [8, 4, 6, 6][id - 4]) : 0) - p.score)
    );
  if (cmd.startsWith('buy')) {
    u.k = id;
    goto('buy');
    table.wave(8);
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
    } else if (!g.drawn && canTake(g) && (id < 96 || !g.casino)) {
      return rejectCard('card' + id, true);
    } else if (id >= 96) {
      if (g.casino && reason(g, id, viewer())) return notice(reason(g, id, viewer()));
      clearTimeout(pending);
      pending = null;
      u.selected = [id];
      play('lift');
    } else if (g.played) {
      return rejectCard('card' + id);
    } else if (sel[0] >= 96 || !sel.length) {
      u.selected = [id];
      play('lift');
    } else if (match([...sel, id])) {
      sel.push(id);
      play('lift', 0, 1 + sel.length * 0.04);
    } else {
      return rejectCard('card' + id, true);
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
      u.toy = table.roll();
      play('roll', 0.39);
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
      if (!available(g)) rejectCard('draw', true);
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
      u.sorted = true;
      ownHand().sort(handOrder);
      play('deal');
      save();
      refresh();
      break;
    case 'page':
      u.handPage = (u.handPage + 1) % Math.ceil(ownHand().length / (usableWidth >= 730 ? 9 : 8));
      play('lift');
      refresh();
      break;
    case 'shop':
      if (g.bankNo) return openCasino('shop', viewer());
      u.tier = null;
      u.prizeId = null;
      u.payout = null;
      play('key');
      goto('shop');
      break;
    case 'purchase':
      commit({ type: 'buy', k: u.k });
      break;
    case 'power': {
      const k = power(sel[0]),
        why = reason(g, sel[0], viewer());
      if (why) return notice(why);
      if (k === 0) goto('target');
      else if (k === 2) goto('give');
      else if (k === 7) goto('search');
      else if (k === 8) goto('molt');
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
  if (u.bowl) return action('bowl');
  if (u.wheel) return action('emotions');
  if (u.screen === 'help') return closeNotes();
  if (u.vault) return action('vault');
  if (u.spinning) return;
  if (u.screen === 'shop' && u.payout) return action('collect');
  if (atCasino() && !u.sending) {
    if (u.screen === 'bets' && u.guess != null && u.g.players[u.casinoSeat].dream?.bet == null)
      return action('reselect');
    return u.screen === 'shop' || u.screen === 'fish' ? exitCasino() : action('backCasino');
  }
  if (u.interrupt != null && ['play', 'pass'].includes(u.screen)) return action('returnHand');
  if (u.screen === 'connecting') return action('cancelNet');
  if (u.sending) return;
  if (u.screen === 'depart' || u.screen === 'forget') return action('stay');
  if (u.screen === 'lobby') return action('depart');
  if (u.net && u.screen === 'win') return action('leaveRoom');
  if (u.net && u.screen === 'roll') return begin();
  const dest = {
    join: 'online',
    menu: null,
    play: 'pause',
    pearl: 'play',
    help: u.returnTo,
    settings: u.returnTo,
    shop: 'play',
    buy: 'shop',
    target: 'play',
    search: 'play',
    give: 'play',
    history: 'play',
    inspect: 'play',
    journal: 'play',
    wallet: 'play',
    pause: 'play',
    confirm: 'setup',
    burn: 'play',
    molt: 'play',
    pass: 'menu',
  };
  if (u.screen === 'play' && u.selected.length) action('clear');
  else if (u.screen !== 'menu') goto(dest[u.screen] || 'menu');
}
function pick(e) {
  const box = el.getBoundingClientRect();
  return table.pick(((e.clientX - box.left) * W) / box.width, ((e.clientY - box.top) * H) / box.height);
}
// A touch generates a compatibility mouse event after the 3D key is
// released. Keep it from taking focus back from the native text editor.
nav.addEventListener('mousedown', (e) => {
  if (u.editing) e.preventDefault();
});
let exitDown = null;
nav.addEventListener('pointerdown', (e) => {
  exitDown = null;
  if (pointer || e.button !== 0) return;
  const o = pick(e) || items.find((o) => o.id === e.target.dataset.piece);
  if (!o) {
    if (u.wheel) return action('emotions');
    pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, orbit: true, leaf: u.screen === 'help' };
    nav.setPointerCapture(e.pointerId);
    return;
  }
  if (o.cmd === 'exit') {
    exitDown = o;
    return;
  }
  if (u.editing || o.cmd === 'name' || o.cmd === 'code') e.preventDefault();
  unlock();
  pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, o, down: performance.now() };
  e.target.setPointerCapture(e.pointerId);
  table.press(o.id);
});
nav.addEventListener('pointerleave', () => table.point(null, 0, 0));
nav.addEventListener('pointermove', (e) => {
  if (!pointer && e.pointerType === 'mouse') {
    const r = el.getBoundingClientRect();
    table.point(
      e.target.dataset.piece,
      (2 * (e.clientX - r.left)) / r.width - 1,
      (2 * (e.clientY - r.top)) / r.height - 1
    );
  }
  if (pointer?.id !== e.pointerId) return;
  if (pointer.leaf) return;
  if (pointer.orbit) {
    table.look(
      ((e.clientX - pointer.x) * W) / el.clientWidth,
      ((e.clientY - pointer.y) * H) / el.clientHeight
    );
    return;
  }
  if (pointer.o.kind === 'purse' || ['flipCoin', 'bankCoin'].includes(pointer.o.cmd)) {
    const dx = e.clientX - pointer.x;
    if (Math.abs(dx) > 9 || pointer.flicked) {
      if (!pointer.flicked) play('coin', 0, 1.14);
      pointer.flicked = true;
      table.flick(pointer.o.id, dx, performance.now() - pointer.down);
      return;
    }
  }
  if (pointer.o.kind === 'friend' && pointer.o.id.startsWith('friend')) {
    const dx = e.clientX - pointer.x,
      dy = e.clientY - pointer.y;
    if (Math.hypot(dx, dy) > 6 || pointer.stroking) {
      if (!pointer.stroking) {
        play('tap', 0, 1.35);
        play('catch', 0.19, 1.22);
      }
      pointer.stroking = true;
      table.stroke(pointer.o.seat, dx);
    }
    return;
  }
  if (!pointer.o.drag && !pointer.o.insert && !pointer.o.stakeTarget) return;
  const dx = e.clientX - pointer.x,
    dy = e.clientY - pointer.y;
  if (Math.hypot(dx, dy) > 7) pointer.dragging = true;
  if (pointer.dragging) table.drag(pointer.o.id, (dx * W) / el.clientWidth, (dy * H) / el.clientHeight);
});
function release(e) {
  if (!pointer || pointer.id !== e.pointerId) return;
  if (pointer.leaf) {
    const dx = e.clientX - pointer.x,
      dy = e.clientY - pointer.y;
    pointer = null;
    if (e.type === 'pointerup' && Math.abs(dx) > Math.max(32, Math.abs(dy) * 1.3))
      action(dx < 0 ? 'next' : 'prev');
    return;
  }
  if (pointer.orbit) {
    pointer = null;
    table.look();
    return;
  }
  const { x, y, o, dragging, stroking, flicked } = pointer;
  const hit = document.elementFromPoint(e.clientX, e.clientY)?.dataset.piece === o.id;
  pointer = null;
  table.press(null);
  table.drag(null);
  if (stroking || flicked) return;
  if (e.type !== 'pointerup') {
    refresh();
    return;
  }
  if (o.kind === 'pond' && u.screen === 'fish') {
    if (o.cmd === 'cast') {
      const r = el.getBoundingClientRect();
      u.castPoint = table.aim((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    }
    return action(o.cmd);
  }
  if (o.stakeTarget && dragging) {
    const ticket = items.find((v) => v.id === 'bettor' + u.guess)?.node?.getBoundingClientRect();
    if (
      ticket &&
      Math.abs(e.clientX - ticket.x - ticket.width / 2) < ticket.width * 0.85 &&
      Math.abs(e.clientY - ticket.y - ticket.height / 2) < ticket.height * 0.9
    )
      return action(o.cmd);
    return refresh();
  }
  if (o.insert && dragging) {
    const slot = items.find((v) => v.id === o.insert)?.node?.getBoundingClientRect();
    if (
      slot &&
      e.clientX >= slot.left - 14 &&
      e.clientX <= slot.right + 14 &&
      e.clientY > slot.top - 14 &&
      e.clientY < slot.bottom + 28
    )
      return action(o.cmd);
    return refresh();
  }
  if (dragging) {
    const safe = items.find((item) => item.id === 'vault' && item.cmd)?.node?.getBoundingClientRect();
    if (
      safe &&
      e.clientX >= safe.left &&
      e.clientX <= safe.right &&
      e.clientY >= safe.top &&
      e.clientY <= safe.bottom
    )
      return action('store' + o.id.slice(4));
    if (u.vault) return refresh();
    if (
      (e.clientY - y < -24 && !u.selected.includes(+o.cmd.slice(4))) ||
      (e.clientY - y > 24 && u.selected.includes(+o.cmd.slice(4)))
    )
      action(o.cmd);
    else refresh();
  } else if (hit || Math.hypot(e.clientX - x, e.clientY - y) < 10) action(o.cmd);
}
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
  nav.addEventListener(event, release);
document.addEventListener('keydown', (e) => {
  if (document.querySelector('.is-open')) return;
  if (e.target === editor) return;
  if (u.screen === 'join' && !e.metaKey && !e.ctrlKey) {
    if (/^[a-f0-9]$/i.test(e.key)) return action('digit' + e.key.toUpperCase());
    if (e.key === 'Backspace') return action('erase');
    if (e.key === 'Enter') {
      e.preventDefault();
      return action('connect');
    }
  }
  unlock();
  if (u.screen === 'help' && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
    e.preventDefault();
    return action(e.key === 'ArrowLeft' ? 'prev' : 'next');
  }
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
    if (
      u.g &&
      [
        'play',
        'give',
        'target',
        'journal',
        'search',
        'burn',
        'molt',
        'wallet',
        'shop',
        'bets',
        'fish',
        'buy',
        'inspect',
      ].includes(u.screen === 'help' ? u.returnTo : u.screen) &&
      privacy()
    )
      goto('pass');
    else if (table) refresh();
  } else schedule();
});
function debug() {
  const { screen, g } = u,
    visible = screen === 'play';
  return JSON.stringify({
    screen,
    album: u.album,
    webgl: table.webgl,
    camera: table.debug(),
    notebook: screen === 'help' ? chapters(u.net)[u.page].key : undefined,
    emotions: !!u.wheel,
    avatar: u.profile?.source || 'guest',
    coordinates: 'CSS px from upper left, x right, y down',
    notice: u.notice,
    online: u.net && {
      bell: u.net.bell,
      cheer: u.net.cheer,
      botSeats: u.net.botSeats,
      code: u.net.code,
      seat: u.net.me,
      host: u.net.host,
      rev: u.net.rev,
      seats: u.net.seats,
      sending: !!u.sending,
    },
    game: g && {
      turn: g.turn,
      round: g.number,
      winner: g.winner,
      bank: fmt(g.bank),
      owner: g.owner,
      passed: g.passed,
      scores: g.players.map((q) => fmt(q.score)),
      pearls: g.players.map((p) => p.pearls || 0),
      market: g.market.map(title),
      spin: g.spin,
      casino: atCasino()
        ? {
            seat: u.casinoSeat,
            selected: u.tier,
            guess: u.guess,
            bet: g.players[u.casinoSeat].dream?.bet,
            stake: g.players[u.casinoSeat].dream?.stake ?? (u.guess != null ? u.stake : null),
            odds: g.players[u.casinoSeat].dream?.odds ?? (u.guess != null ? u.odds : null),
            fish: u.screen === 'fish' ? u.biteState : null,
            catch: g.players[u.casinoSeat].dream?.catch,
            catchReward: fishingReward(g, g.players[u.casinoSeat]),
            goal: g.cove
              ? catchOdds(g, g.players[u.casinoSeat])
              : g.angling
                ? fishingGoal(g, g.players[u.casinoSeat])
                : undefined,
            landed: g.players[u.casinoSeat].landed || 0,
            catches: g.players[u.casinoSeat].dream?.count || 0,
          }
        : undefined,
      bankNo: g.bankNo,
      hand: visible && (u.net || !current(g).bot || u.interrupt != null) ? ownHand().map(title) : [],
      safe:
        visible && items.some((o) => o.id === 'vault')
          ? {
              open: !!u.vault,
              card: g.players[viewer()].safe == null ? null : title(g.players[viewer()].safe),
            }
          : undefined,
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
  if (!u.name) u.name = ['Лис', 'Кит', 'Мак', 'Луч', 'Сова', 'Туча'][Math.floor(Math.random() * 6)];
  const url = new URL(location.href);
  u.code = roomCode(url.searchParams.get('room'));
  if (u.code) {
    url.searchParams.delete('room');
    history.replaceState(null, '', url);
    u.screen = 'online';
  }
  u.savedRoom = roomCode(network.saved?.roomId);
  configure(u.settings);
  await Promise.all([
    document.fonts.load('900 22px Nunito', 'Пико'),
    document.fonts.load('900 22px Nunito', 'Pocket 50'),
  ]);
  table = createTable(el, project);
  window.render_game_to_text = debug;
  window.advanceTime = (ms) => table.advance(ms);
  size();
  loadSeats = profiles(u, () => {
    if (!pointer && table) refresh();
  });
  if (u.savedRoom && (!u.code || u.code === u.savedRoom)) network.resume();
  const observer = new ResizeObserver(size);
  observer.observe(el);
  observer.observe(el.parentElement);
  window.addEventListener('resize', size);
  window.visualViewport?.addEventListener('resize', size);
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
  output.innerHTML =
    'Не удалось открыть стол. <a href="./">Повторить</a> · <a href="../../">Pocket Works</a>';
  console.error(err);
});
