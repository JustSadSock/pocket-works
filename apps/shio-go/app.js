import { dial, displayStones } from './ruling.js';
import { carriage, listenToRail } from './carriage.js';
import { createClock, charge, nextTurn, clockText, variation, tally } from './match.js';
import { difference, installHold, swings } from './moments.js';
import { desk, neutralBox } from './desk.js';
import { folio } from './folio.js';
import { arrange, frameFit, startLayout, layoutStep } from './table.js';
import { journal, recordAnalysis, restoreAnalysis } from './journal.js';
import { vault } from './vault.js';
import { school } from './school.js';
import { study, position as beforePly } from './study.js';
import { installMobileRuntime } from '../../shared/mobile-runtime.js';
import { createWorkshopMode } from '../../shared/workshop-mode.js';
import { PocketNet } from '../../shared/capabilities/net.js';
import * as Go from './go-engine.js';
import { suggestDeadGroups } from './dead-groups.js';
import { resetBowls, syncBowls, returning, fitBowls } from './bowls.js';
import { camera, paint, locate, pointName, onChartReady, preview, specimens } from './board.js';
import { evaluatePly, best, stop, reserveMove, engineInfo } from './bot.js';
import { sound, unlock, hush, volume, voiceContext } from './sound.js';

installMobileRuntime();
const $ = (id) => document.getElementById(id),
  root = $('root'),
  sheet = $('sheet');
const key = 'pocket-works:shio-go:state',
  levels = ['calm', 'steady', 'sharp', 'beginner'],
  names = ['Ученик', 'Клуб', 'Мастер', 'Новичок'];
const zoom = { k: 1, x: 0, y: 0 };
let opt = {
    size: 9,
    level: 3,
    handicap: 0,
    komi: -1,
    minutes: 0,
    periods: 0,
    seconds: 30,
    color: 1,
    theme: 2,
    mood: 0,
    yaw: 0,
    pitch: 29,
    sun: 222,
    dark: matchMedia('(prefers-color-scheme: dark)').matches,

    three: true,
    coords: true,
    confirm: true,
    sound: true,
    motion: true,
    intro: true,
    haptics: true,
    immersive: true,
    pieces: 1,
    fittings: 0,
    gain: 70,
    music: 2,
    musicGain: 32,
    learned: 0,
  },
  save = null,
  archive = [];
let plan = null,
  lines = [[], [], []],
  slot = 0,
  clock = null,
  stamp = null,
  pulse;
let game,
  mode,
  me,
  level,
  ghost,
  task,
  failed,
  failureText,
  replay = null,
  net,
  room,
  uid,
  locked,
  offline,
  timer,
  moveId;
let analysis = null,
  compare = false,
  autoResume = false;
const storage = vault(key, toast);
try {
  const data = await storage.read();
  for (const k of Object.keys(opt)) if (typeof data.opt?.[k] === typeof opt[k]) opt[k] = data.opt[k];
  if (![9, 13, 19].includes(opt.size)) opt.size = 9;
  if (!Number.isInteger(opt.theme) || opt.theme < 0 || opt.theme > 8) opt.theme = 2;
  if (data.opt?.pitch === undefined) {
    if (data.opt?.tilt === false) opt.pitch = 0;
    if (data.opt?.theme === 1) opt.theme = 2;
  }
  opt.pitch = Math.max(0, Math.min(41, opt.pitch));
  opt.yaw = 0; // A dragged viewpoint is temporary, including in older saves.
  opt.sun %= 360;
  for (const [k, allowed] of Object.entries({
    level: [0, 1, 2, 3],
    handicap: [0, 2, 3, 4, 5, 6, 7, 8, 9],
    komi: [-1, 0.5, 3.5, 5.5, 6.5, 7.5, 9.5],
    minutes: [0, 1, 3, 5, 10, 15, 30, 60],
    periods: [0, 1, 3, 5],
    seconds: [10, 20, 30, 60],
  }))
    if (!allowed.includes(opt[k])) opt[k] = allowed[0];
  for (const k of ['pieces', 'fittings', 'mood']) if (![0, 1, 2].includes(opt[k])) opt[k] = 0;
  if (opt.mood === 1) opt.mood = 0;
  if (![1, 2].includes(opt.color)) opt.color = 1;
  if (data.save && Go.hydrateGame(data.save.game) && ['bot', 'local'].includes(data.save.mode))
    save = data.save;
  if (Array.isArray(data.archive))
    archive = data.archive.filter((a) => Go.hydrateGame(a?.game)?.result).slice(0, 16);
} catch {
  toast('Не удалось прочитать сохранение');
}
if (opt.gain < 1 || opt.gain > 100) opt.gain = 70;
if (![0, 1, 2].includes(opt.music)) opt.music = 2;
if (opt.musicGain < 1 || opt.musicGain > 100) opt.musicGain = 32;
const titles = ['У ворот', 'Туман над рекой', 'Старый зал', 'Гавань', 'Дождь на воде', 'Первый снег'];
const tracks = ['gate', 'mist', 'hall', 'harbor', 'rain', 'snow'];
let musicEl,
  bus,
  musicContext,
  index = 0,
  musicPaused = false,
  allowed = false;
function updatePlayer() {
  const label = $('track');
  if (!label) return;
  label.textContent = titles[index];
  sheet
    .querySelectorAll('.playlist button')
    .forEach((b, i) => b.setAttribute('aria-pressed', String(i === index)));
  const pause = $('pauseTrack');
  const off = musicPaused || !opt.music || (game && opt.music === 1);
  pause.setAttribute('aria-label', off ? 'Воспроизвести' : 'Пауза');
  pause.innerHTML = off ? '▶' : 'Ⅱ';
}
// Use the existing music mixer, including mute, pause and background rules.
let cadence, ending, endingLoad, cadenceGain, recoverMusic;
function mixMusic() {
  const level = (opt.musicGain / 100) * (game ? 0.56 : 1);
  if (bus) {
    const gain = bus.gain,
      now = musicContext.currentTime;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(recoverMusic ? level * 0.23 : level, now, recoverMusic ? 0.08 : 0.2);
  } else if (musicEl) musicEl.volume = level;
}
function stopEnding() {
  if (recoverMusic) {
    clearTimeout(recoverMusic);
    recoverMusic = null;
    mixMusic();
  }
  if (ending) {
    ending.stop();
    ending = null;
  }
}
function cadenceAtEnd() {
  if (
    !cadence ||
    !bus ||
    !allowed ||
    musicPaused ||
    opt.music !== 2 ||
    document.hidden ||
    musicContext.state !== 'running'
  )
    return false;
  stopEnding();
  // Leave the streaming context connected only to its media element.
  // One-shot sounds use a separate output with an independent music level.
  const ctx = voiceContext();
  if (ctx?.state !== 'running') return false;
  const player = ctx.createBufferSource(),
    gain = ctx.createGain();
  player.buffer = cadence;
  cadenceGain = gain.gain;
  cadenceGain.value = opt.musicGain * 0.009;
  player.connect(gain).connect(ctx.destination);
  recoverMusic = setTimeout(() => {
    recoverMusic = null;
    mixMusic();
  }, 2250);
  mixMusic();
  player.onended = () => {
    if (ending === player) ending = null;
  };
  ending = player;
  player.start(ctx.currentTime + 0.14);
  return true;
}
function music() {
  updatePlayer();
  if (musicPaused || !allowed || document.hidden || opt.music === 0 || (game && opt.music === 1)) {
    stopEnding();
    musicEl?.pause();
    return;
  }
  if (!musicEl) {
    musicEl = new Audio();
    musicEl.preload = 'none';
    musicEl.onended = nextTrack;
    if (window.AudioContext) {
      try {
        musicContext = new AudioContext();
        const source = musicContext.createMediaElementSource(musicEl);
        bus = musicContext.createGain();
        bus.gain.value = 0;
        source.connect(bus).connect(musicContext.destination);
      } catch {
        bus = null;
      }
    }
  }
  if (musicContext?.state === 'suspended') musicContext.resume().catch(() => {});
  if (bus && !endingLoad && opt.music === 2) {
    const ctx = voiceContext();
    endingLoad = fetch('./assets/cadence.mp3')
      .then((r) => r.arrayBuffer())
      .then((b) => ctx.decodeAudioData(b))
      .then((track) => {
        cadence = track;
      })
      .catch(() => {
        endingLoad = null;
      });
  }
  if (ending && game?.phase !== 'finished') stopEnding();
  if (ending) cadenceGain.setTargetAtTime(opt.musicGain * 0.009, ending.context.currentTime, 0.04);
  mixMusic();
  if (musicEl.dataset.track !== tracks[index]) {
    musicEl.dataset.track = tracks[index];
    musicEl.src = './assets/' + tracks[index] + '.mp3';
  }
  if (musicEl.paused)
    musicEl.play().catch((error) => {
      if (error.name === 'AbortError') return;
      if (error.name === 'NotAllowedError') allowed = false;
      else toast('Аудио недоступно');
    });
}
function nextTrack() {
  index = (index + 1) % tracks.length;
  music();
}
function musicControl(action, value) {
  stopEnding();
  if (!opt.music || (game && opt.music === 1)) {
    opt.music = 2;
    highlight(sheet.querySelector('[data-field=music]'), 2);
    persist();
    musicPaused = false;
  } else musicPaused = action === 'pause-track' ? !musicPaused : false;
  if (action === 'next-track') index = (index + 1) % tracks.length;
  if (action === 'prev-track') index = (index + tracks.length - 1) % tracks.length;
  if (action === 'choose') index = Number(value);
  if (bus && musicEl?.dataset.track !== tracks[index]) {
    bus.gain.cancelScheduledValues(musicContext.currentTime);
    bus.gain.setValueAtTime(0, musicContext.currentTime);
  }
  music();
}
for (const event of ['pointerup', 'keydown', 'click'])
  document.addEventListener(
    event,
    () => {
      if (!allowed || musicContext?.state === 'suspended') {
        allowed = true;
        music();
      }
    },
    { capture: true },
  );
document.addEventListener('visibilitychange', music);
window.addEventListener('pagehide', () => musicEl?.pause());
window.addEventListener('pageshow', music);

volume(opt.gain);
function appearance() {
  const html = document.documentElement;
  html.classList.toggle('quiet', !opt.motion);
  html.classList.toggle('night', opt.dark);
  html.dataset.mood = opt.mood;
  html.dataset.sleep = document.hidden;
  html.dataset.material = ['slate', 'ash', 'walnut', 'marble', 'ebony', 'cherry', 'maple', 'jade', 'basalt'][
    opt.theme
  ];
  html.style.setProperty('--surface', 'url(./assets/' + html.dataset.material + '.webp)');
  html.style.setProperty('--lamp-x', 50 + 43 * Math.cos((opt.sun * Math.PI) / 180) + '%');
  html.style.setProperty('--lamp-y', 50 + 43 * Math.sin((opt.sun * Math.PI) / 180) + '%');
  document.querySelector('meta[name=theme-color]').content = opt.dark ? '#101a19' : '#253e34';
}
appearance();
const animate = () => opt.motion && !matchMedia('(prefers-reduced-motion: reduce)').matches;
function enter(node, dy = 5, delay = 0) {
  if (!node || !animate()) return;
  node.animate(
    [
      { opacity: 0.35, translate: '0 ' + dy + 'px' },
      { opacity: 1, translate: '0 0' },
    ],
    { duration: 215, delay, fill: 'backwards', easing: 'cubic-bezier(.18,.75,.28,1)' },
  );
}
function persist() {
  storage.write({ opt, save, archive });
}
const workshopButton = $('workshop');
workshopButton.addEventListener('click', () => sheet.close());
createWorkshopMode({
  appName: 'Go',
  version: Go.BUILD,
  cachePrefix: 'shio-go-',
  storageNamespace: 'pocket-works:shio-go',
  async onReset() {
    await storage.reset();
    try {
      sessionStorage.removeItem(key + ':net');
    } catch {}
    location.reload();
  },
});
function toast(msg) {
  $('toast')?.remove();
  const out = document.createElement('output');
  out.id = 'toast';
  out.setAttribute('role', 'status');
  (sheet.open ? sheet : document.body).append(out);
  out.textContent = msg;
  // Keep notices out of the score, the move annotation and the scrolling paper.
  if (out.showPopover) {
    out.popover = 'manual';
    out.showPopover();
  }
  enter(out, 4);
  setTimeout(() => {
    if (!animate() || !out.isConnected) return out.remove();
    out.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160 }).onfinish = () => out.remove();
  }, 3000);
}
function fx(type, source, delay = 0, strength = 1, fill = 0) {
  if (!opt.sound) return;
  const board = $('goban');
  let x = innerWidth / 2;
  if (source?.getBoundingClientRect) {
    const r = source.getBoundingClientRect();
    if (r.width) x = r.left + r.width / 2;
  } else if (board?.view && Number.isFinite(source?.x)) {
    x = board.getBoundingClientRect().left + board.view.point(source.x, source.y).x;
  }
  sound(type, opt.pieces, opt.theme, 1.65 * (x / innerWidth - 0.5), delay, strength, fill);
}
let idle;
function wake() {
  root.classList.remove('immersed');
  clearTimeout(idle);
  if (plan || !opt.immersive || !root.classList.contains('live')) return;
  idle = setTimeout(() => {
    if (
      !sheet.open &&
      !document.hidden &&
      game?.phase === 'playing' &&
      !ghost &&
      !failed &&
      !offline &&
      !root.querySelector('.turning, header :focus-visible')
    )
      root.classList.add('immersed');
  }, 16000);
}
for (const event of ['pointermove', 'pointerdown', 'keydown', 'focusin', 'visibilitychange'])
  document.addEventListener(event, wake, { capture: true, passive: true });
sheet.addEventListener('close', wake);
document.addEventListener(
  'pointerdown',
  (e) => {
    if (opt.sound) {
      const key = e.target.closest?.(
        '#tray button:enabled,.live .controls button:enabled,#sheet[data-solid] header button,#sheet[data-solid] .studyTabs button',
      );
      const ready = unlock();
      if (key && key.dataset.do !== 'field' && e.isPrimary && e.button === 0) {
        const start = performance.now();
        ready?.then(() => {
          if (performance.now() - start < 105) fx('button', key);
        });
      }
    }
  },
  { passive: true },
);
// Do not leave a suspended mobile worker holding the board and heap.
document.addEventListener('visibilitychange', () => {
  document.documentElement.dataset.sleep = document.hidden;
  if (document.hidden) {
    hush();
    stopEnding();
  } else redraw();
  if (document.hidden) freezeClock();
  else runClock();
  if (document.hidden) {
    if (branch?.playing) {
      stopLine();
      render();
    }
    hush();
    autoResume = analysis && !analysis.paused && !analysis.error;
    if (analysis) register();
    analysis?.pause();
    cancel();
  } else if (analysis) {
    if (autoResume) {
      analysis.resume();
      updateStudy();
    }
    autoResume = false;
  } else if (botTurn() && !failed && !task) {
    think(false);
  } else if (game && mode === 'bot' && !task) {
    render();
  }
});
const btn = (action, label, cls = '', disabled = false) =>
  '<button data-native-press data-do="' +
  action +
  '" class="' +
  cls +
  '" ' +
  (disabled ? 'disabled' : '') +
  '>' +
  label +
  '</button>';
function navIcon(path, label) {
  return (
    '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="' +
    path +
    '"/></svg><span>' +
    label +
    '</span>'
  );
}
const exit =
  '<a href="../../" aria-label="Pocket Works">' +
  navIcon('M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z', 'Pocket Works') +
  '</a>';
const disk = (c) => '<i class="disk c' + c + '"></i>';
function choices(k, items, values = items.map((_, i) => i)) {
  const index = values.findIndex((v) => v === Number(opt[k]));
  return (
    '<div class="choices" data-field="' +
    k +
    '" style="--count:' +
    items.length +
    ';--active:' +
    Math.max(0, index) +
    '">' +
    items.map((s, i) => btn('set:' + k + ':' + values[i], s, index === i ? 'on' : '')).join('') +
    '</div>'
  );
}
function highlight(group, index) {
  group.style.setProperty('--active', index);
  Array.from(group.children).forEach((button, i) => {
    button.classList.toggle('on', i === index);
    button.setAttribute('aria-pressed', String(i === index));
  });
}
let slide;
sheet.addEventListener('pointerdown', (e) => {
  const group = e.target.closest('.choices');
  if (!group || group.dataset.field === 'theme' || !e.isPrimary || e.button !== 0) return;
  slide = {
    group,
    x: e.clientX,
    id: e.pointerId,
    start: Array.from(group.children).findIndex((b) => b.classList.contains('on')),
  };
});
sheet.addEventListener('pointermove', (e) => {
  if (!slide || e.pointerId !== slide.id) return;
  const g = slide.group;
  if (!slide.active && Math.abs(e.clientX - slide.x) < 5) return;
  if (!slide.active) {
    g.setPointerCapture(e.pointerId);
    slide.active = true;
  }
  const b = g.getBoundingClientRect();
  const f = Math.max(
    0,
    Math.min(g.children.length - 1, ((e.clientX - b.x) * g.children.length) / b.width - 0.5),
  );
  slide.index = Math.round(f);
  highlight(g, slide.index);
  g.style.setProperty('--active', f);
});
sheet.addEventListener('pointerup', (e) => {
  if (slide && slide.id === e.pointerId) {
    const q = slide;
    slide = null;
    if (q.active) q.group.children[q.index].click();
  }
});
sheet.addEventListener('pointercancel', () => {
  if (slide?.active) highlight(slide.group, slide.start);
  slide = null;
});

function measureHeader(header) {
  if (!header || !animate()) return;
  return new Map(
    [...header.children]
      .filter((button) => !button.inert)
      .map((button) => [button.dataset.do ?? 'exit', { button, box: button.getBoundingClientRect() }]),
  );
}
function moveHeader(before, header) {
  if (!before || !animate()) return;
  const current = measureHeader(header);
  for (const [key, { button, box }] of current) {
    const old = before.get(key);
    if (!old) {
      enter(button, -4, 80);
      continue;
    }
    const dx = old.box.left + old.box.width / 2 - box.left - box.width / 2;
    if (Math.abs(dx) > 0.5)
      button.animate([{ translate: dx + 'px 0' }, { translate: '0 0' }], {
        duration: 300,
        easing: 'cubic-bezier(.25,.6,.28,1)',
      });
    before.delete(key);
  }
  const parent = header.getBoundingClientRect();
  for (const { button, box } of before.values()) {
    if (!box.width) continue;
    button.inert = true;
    button.removeAttribute('data-do');
    button.removeAttribute('id');
    button.setAttribute('aria-hidden', 'true');
    Object.assign(button.style, {
      position: 'absolute',
      pointerEvents: 'none',
      left: box.x - parent.x + 'px',
      top: box.y - parent.y + 'px',
      width: box.width + 'px',
      margin: '0',
    });
    header.append(button);
    const fade = button.animate([{ opacity: 1 }, { opacity: 0, translate: '0 -4px' }], { duration: 110 });
    fade.onfinish = fade.oncancel = () => button.remove();
  }
}
// Capture the previous frame only when switching between independent scenes.
function changeScene() {
  if (!animate()) return;
  const source = $('scene3d');
  if (!source || !document.documentElement.classList.contains('glTable')) {
    enter(root, 0);
    return;
  }
  const felt = $('felt');
  felt.querySelector('.pastTable')?.remove();
  const frame = document.createElement('canvas');
  frame.className = 'pastTable';
  frame.width = source.width;
  frame.height = source.height;
  const ctx = frame.getContext('2d', { alpha: false });
  if (!ctx) return;
  ctx.drawImage(source, 0, 0);
  felt.append(frame);
  const fade = frame.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: 310,
    easing: 'cubic-bezier(.33,0,.2,1)',
  });
  fade.onfinish = fade.oncancel = () => frame.remove();
}

function leaveBanner(panel) {
  if (!animate() || !panel || panel.classList.contains('onTable')) return;
  const box = panel.getBoundingClientRect();
  const copy = panel.cloneNode(true);
  copy.classList.add('departing');
  copy.setAttribute('aria-hidden', 'true');
  copy.removeAttribute('aria-live');
  for (const label of copy.querySelectorAll('[id]')) label.removeAttribute('id');
  Object.assign(copy.style, {
    position: 'fixed',
    pointerEvents: 'none',
    top: box.y + 'px',
    left: box.x + 'px',
    width: box.width + 'px',
    height: box.height + 'px',
    margin: '0',
    textAlign: 'center',
    lineHeight: '1.25',
  });
  $('playSurface').append(copy);
  const exit = copy.animate(
    [{ opacity: getComputedStyle(panel).opacity }, { opacity: 0, translate: '0 -9px' }],
    { duration: 155, easing: 'ease-in' },
  );
  exit.onfinish = exit.oncancel = () => copy.remove();
}

function turnPage(previous) {
  if (!previous || !animate()) return;
  const next = sheet.getBoundingClientRect();
  // A track toggle or a refreshed list must not restart the whole menu.
  if (
    previous.title === sheet.querySelector('h2')?.textContent &&
    Math.abs(previous.box.height - next.height) < 2 &&
    Math.abs(previous.box.width - next.width) < 2
  )
    return;
  const ratio = (a, b) => Math.min(1.08, Math.max(0.9, a / b));
  const options = { duration: 245, easing: 'cubic-bezier(.2,.68,.26,1)' };
  sheet.pageMotion?.cancel();
  sheet.pageMotion = sheet.animate(
    [
      {
        scale: ratio(previous.box.width, next.width) + ' ' + ratio(previous.box.height, next.height),
        opacity: 0.72,
      },
      { scale: '1 1', opacity: 1 },
    ],
    options,
  );
  for (const section of sheet.children) {
    if (section.tagName === 'HEADER') continue;
    section.animate(
      [
        { opacity: 0, translate: '0 7px' },
        { opacity: 1, translate: '0 0' },
      ],
      options,
    );
  }
}

// The focused DOM element can outlive its pointer and even the last dialog.
// Only intentional keyboard navigation needs an extra locator on a carved key.
const htmlRoot = document.documentElement;
document.addEventListener(
  'keydown',
  (e) => {
    if (['Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key))
      htmlRoot.dataset.keys = 'true';
  },
  true,
);
function pointerSource(e) {
  const touch = e.pointerType === 'touch';
  if (touch !== htmlRoot.hasAttribute('data-touch')) htmlRoot.toggleAttribute('data-touch', touch);
  if (e.type === 'pointerdown') delete htmlRoot.dataset.keys;
}
for (const event of ['pointerover', 'pointerdown']) document.addEventListener(event, pointerSource, true);
const travel = desk(sheet, root, animate, () => renderer3d);
// A new interaction takes precedence over the last part of a turn.
function finishTurn(settled = false) {
  if (!sheet.pageTurn) return;
  sheet.pageTurn.outgoing.remove();
  sheet.pageTurn.heading.style.opacity = '';
  sheet.pageTurn = null;
  delete sheet.dataset.turning;
  if (settled) fx('leafRest', sheet);
  else travel.refresh();
}
sheet.finishTurn = finishTurn;
for (const event of ['pointerdown', 'keydown', 'wheel', 'click', 'cancel'])
  sheet.addEventListener(event, () => finishTurn(), true);
window.addEventListener('resize', () => finishTurn());
function captureLesson() {
  if (!renderer3d || !sheet.dataset.solid) return;
  try {
    return sheet.impression?.(sheet);
  } catch (error) {
    // A device can lose its graphics context between the tap and the first frame.
    console.warn('Go: page capture unavailable', error);
  }
}
function popup(title, body, lessonPage = false) {
  haltReel();
  finishTurn();
  const oldTitle = sheet.querySelector('h2')?.textContent;
  const turning =
    lessonPage && sheet.open && animate() && sheet.hasAttribute('data-school') && oldTitle !== title;
  const before = turning && captureLesson();
  const previous =
    sheet.open && animate()
      ? { box: sheet.getBoundingClientRect(), title: sheet.querySelector('h2')?.textContent }
      : null;
  if (branch?.playing) {
    stopLine();
    render();
  }
  $('toast')?.remove();
  const decision = body.startsWith('<div class="verdict">');
  sheet.setAttribute('aria-labelledby', 'sheetTitle');
  sheet.innerHTML =
    '<header><h2 id="sheetTitle">' +
    title +
    '</h2>' +
    (decision ? '' : btn('close', 'Закрыть')) +
    '</header>' +
    body;
  for (const button of sheet.querySelectorAll('.choices button'))
    button.setAttribute('aria-pressed', String(button.classList.contains('on')));
  const station = sheet.querySelector('.options')
    ? 1
    : sheet.querySelector('.album,.studyTabs,.exercise,.recordLeaf')
      ? -1
      : 0;
  const wasStation = !!sheet.dataset.station;
  const tabs = sheet.querySelector('.studyTabs:not(.narrow)');
  if (tabs) {
    for (const button of tabs.children)
      button.setAttribute('aria-pressed', String(button.classList.contains('selected')));
    if (!sheet.querySelector('.album')) {
      // Bind the tab row to the cover. Only the paper underneath it scrolls.
      const leaf = document.createElement('div');
      leaf.className = 'recordLeaf';
      while (tabs.nextSibling) leaf.append(tabs.nextSibling);
      tabs.after(leaf);
    }
  }
  sheet.toggleAttribute('data-school', !!sheet.querySelector('.syllabus,.manual,#problem'));
  sheet.classList.toggle('slip', !station);
  if (!station && !decision) {
    const close = sheet.querySelector('header button');
    close.classList.add('leaveSlip');
    sheet.append(close);
  }
  if (station === 1) sheet.querySelector('header').append(sheet.querySelector('.rack'));
  if (!sheet.open) sheet.showModal();
  travel.open(station);
  sheet.scrollTop = 0;
  if (turning) {
    const leaf = sheet.querySelector('.recordLeaf');
    const reverse = leaf.classList.contains('syllabus');
    // The problem is populated by the lesson immediately after popup returns.
    queueMicrotask(() => {
      if (!sheet.open || !leaf.isConnected || !animate()) return;
      travel.refresh();
      const after = before && captureLesson();
      const duration = reverse ? 530 : 580;
      if (after) {
        const heading = sheet.querySelector('h2');
        const outgoing = heading.cloneNode(false);
        outgoing.removeAttribute('id');
        outgoing.setAttribute('aria-hidden', 'true');
        outgoing.textContent = oldTitle;
        outgoing.style.cssText = 'position:absolute;pointer-events:none';
        heading.after(outgoing);
        sheet.pageTurn = { before, after, reverse, duration, outgoing, heading };
        sheet.dataset.turning = '';
        travel.refresh();
      } else {
        leaf.animate([
          { clipPath: reverse ? 'inset(0 100% 0 0)' : 'inset(0 0 0 100%)' },
          { clipPath: 'inset(0)' },
        ], { duration: 330, easing: 'ease-out' });
      }
      fx('leaf', sheet);
      if (!after)
        sheet.querySelector('h2').animate(
          [{ opacity: 0, translate: '0 3px' }, { opacity: 1, translate: 'none' }],
          { duration: 260, delay: 85, fill: 'backwards' },
        );
    });
  }
  if (!station && !wasStation) turnPage(previous);
}
function cancel() {
  task?.abort();
  task = null;
  stop();
}
function disconnect(leave) {
  clearTimeout(timer);
  if (net) {
    const conn = net;
    net = null;
    if (leave) {
      try {
        conn.leaveRoom();
      } catch {
        conn.roomId = null;
        conn.persist();
      }
    }
    conn.close();
  }
  room = null;
  offline = locked = false;
}
sheet.onclose = () => {
  finishTurn();
  if ($('goban')?.clockLayout) redraw();
  $('toast')?.remove();
};
const menuView = { yaw: 0, pitch: 29 };
let pendingFrame = 0;
function redraw() {
  if (pendingFrame) return;
  pendingFrame = requestAnimationFrame(() => {
    pendingFrame = 0;
    const board = $('goban');
    // The landing loop already paints the keys. A second pass here would
    // briefly show the stone at rest between two frames of its flight.
    if (!board?.dropping || board.classList.contains('turning')) draw();
    if (board)
      fitBowls({
        ...opt,
        ...board.orbit,
        moving:
          !!board.orbit ||
          board.classList.contains('turning') ||
          (sheet.open && document.activeElement === $('sun')),
      });
  });
}
function compactTable(stage) {
  return stage.clientWidth < 620 || stage.clientHeight < 460;
}
for (const event of ['resize', 'scroll'])
  window.visualViewport?.addEventListener(event, () => {
    if ($('code')) redraw();
  });
const stageObserver = new ResizeObserver(() => {
  if ($('table')) redraw();
});
let mapOn = false,
  mapAmount = 0,
  mapFrame = 0;
function resetMap() {
  cancelAnimationFrame(mapFrame);
  mapOn = false;
  mapAmount = 0;
}
function toggleMap() {
  mapOn = !mapOn;
  const b = root.querySelector('[data-do="field"]');
  b.setAttribute('aria-pressed', String(mapOn));
  if (mapOn && analysis && !branch) {
    const row = analysis.rows[replay - 1];
    preparePreview(row);
    toast(
      !row
        ? 'Выберите разобранный ход'
        : row.beforeMap && !(compare ? row.bestMap : row.playedMap)
          ? 'После двух пасов доступен итоговый счёт'
          : 'KataGo · цвет метки показывает, чьи шансы занять точку выросли',
    );
  } else if (mapOn) toast('Ромбы — влияние камней, без подсчёта очков');
  cancelAnimationFrame(mapFrame);
  const began = performance.now(),
    from = mapAmount;
  function step(t) {
    const f = animate() ? Math.min(1, (t - began) / 245) : 1;
    mapAmount = from + (Number(mapOn) - from) * f * (2 - f);
    draw();
    if (f < 1) mapFrame = requestAnimationFrame(step);
  }
  step(began);
}
function home() {
  haltReel(true);
  if ($('goban')?.openingAt != null) finishOpening($('goban'));
  releaseComparison();
  mapRequest?.controller.abort();
  if ($('goban')) changeScene();
  freezeClock();
  clock = null;
  lines = [[], [], []];
  slot = 0;
  plan = null;
  if (analysis) register();
  cancelCamera();
  clearTimeout(idle);
  unzoom();
  exitLine();
  resetBowls();
  resetMap();
  if (analysis) analysis.pause();
  else cancel();
  analysis = null;
  compare = false;
  disconnect(false);
  sheet.close();
  game = null;
  ghost = null;
  replay = null;
  failed = false;
  root.className = 'home';
  root.innerHTML =
    exit +
    btn('reset-view', '↺', 'home-reset') +
    '<div class="arch" id="table"><canvas id="still" aria-hidden="true"></canvas><div id="tray" role="group" aria-label="Главное меню"><section class="menu">' +
    (save
      ? btn(
          'continue',
          'Продолжить · ' + save.game.size + '×' + save.game.size + ' · ход ' + (save.game.moves.length + 1),
          'resume',
        )
      : '') +
    btn('bot', 'С компьютером', 'battle') +
    '<div class="duel">' +
    btn('local', 'Вдвоём') +
    btn('online', 'Онлайн') +
    '</div>' +
    '<footer>' +
    btn('archive', navIcon('M3 4h18v16H3z M8 4v16 M16 4v16 M3 9h18 M3 15h18', 'Партии')) +
    btn('rules', navIcon('M2 5Q7 3 12 6Q17 3 22 5v14Q17 17 12 20Q7 17 2 19z M12 6v14', 'Школа го')) +
    btn('settings', navIcon('M4 7h4m4 0h8M4 17h8m4 0h4 M8 4v6h4V4z M12 14v6h4v-6z', 'Настройки')) +
    '</footer></section></div></div>';
  music();
  draw();
  attachBoard($('table'));
  stageObserver.observe($('table'));
  root.querySelector('.home-reset').setAttribute('aria-label', 'Сбросить ракурс');
  publish();
}
const levelNotes = [
  'KataGo выбирает из нескольких ходов',
  'KataGo проверяет ответ соперника',
  'KataGo просчитывает продолжения',
  'Для первых партий',
];
function matchField(k, label, values, format) {
  return (
    '<label>' +
    label +
    '<select data-rule="' +
    k +
    '">' +
    values
      .map(
        (v) =>
          '<option value="' + v + '" ' + (v === opt[k] ? 'selected' : '') + '>' + format(v) + '</option>',
      )
      .join('') +
    '</select></label>'
  );
}
const compensation = () => (opt.komi === -1 ? (opt.handicap ? 0.5 : 6.5) : opt.komi);
const decimal = (v) => String(v).replace('.', ',');
function matchSummary() {
  const tags = [];
  if (mode === 'bot' && opt.color === 2) tags.push('Вы за белых');
  if (opt.handicap) tags.push('Фора ' + opt.handicap);
  if (opt.komi !== -1) tags.push('Коми ' + decimal(compensation()));
  if (opt.minutes) tags.push(opt.minutes + ' мин');
  if (opt.periods) tags.push(opt.periods + ' × ' + opt.seconds + ' с');
  return tags.join(' · ');
}
function matchOptions() {
  return (
    '<div class="matchFields">' +
    matchField('handicap', 'Фора чёрных', [0, 2, 3, 4, 5, 6, 7, 8, 9], (v) => v || 'Нет') +
    matchField('komi', 'Коми белым', [-1, 0.5, 3.5, 5.5, 6.5, 7.5, 9.5], (v) =>
      v < 0 ? 'Авто' : decimal(v),
    ) +
    matchField('minutes', 'На игрока', [0, 1, 3, 5, 10, 15, 30, 60], (v) => (v ? v + ' мин' : 'Без лимита')) +
    matchField('periods', 'Бёёми · периоды', [0, 1, 3, 5], (v) => v || 'Нет') +
    matchField('seconds', 'На период', [10, 20, 30, 60], (v) => v + ' сек') +
    '</div><small>Бёёми даёт время на каждый ход после окончания основного времени.</small>'
  );
}
// Move a tray along the surface until it clears the near rail, then
// let the new tray settle. Keep the board's old framing until the swap.
function exchange(make, drawer = false) {
  const tray = $('tray');
  if (!tray) return;
  if (tray.exchanging) {
    tray.next = make;
    return;
  }
  const run = animate();
  tray.exchanging = true;
  tray.inert = true;
  const begin = performance.now(),
    out = drawer ? 126 : 175,
    back = drawer ? 256 : 355;
  let swapped = false;
  function step() {
    if (!tray.isConnected) return;
    const t = run ? performance.now() - begin : out + back;
    if (t >= out && !swapped) {
      swapped = true;
      tray.was = tray.offsetHeight;
      const next = tray.next || make;
      tray.next = null;
      next(tray);
      if (run) fx('drawer', null, 0, 0.45);
    }
    const u = Math.min(1, Math.max(0, (t - out) / back));
    tray.shift = swapped ? (1 - u) ** 3 : (t / out) ** 2;
    tray.blend = u * u * (3 - 2 * u);
    if (u === 1) {
      tray.inert = false;
      tray.was = null;
      tray.exchanging = false;
      if (tray.next) {
        const next = tray.next;
        tray.next = null;
        return exchange(next, true);
      }
    }
    draw();
    if (u < 1) requestAnimationFrame(step);
  }
  step();
}
function backToTray() {
  if ($('matchCase')?.dataset.room === 'replace') return lobby();
  if (net && !game) disconnect(true);
  exchange((tray) => {
    tray.innerHTML = tray.main;
    tray.setAttribute('aria-label', 'Главное меню');
    delete tray.dataset.match;
    tray.main = null;
  });
}
function changeStrength(delta) {
  const order = [3, 0, 1, 2];
  const i = order.indexOf(opt.level);
  const level = order[Math.max(0, Math.min(3, i + delta))];
  if (level === opt.level) return;
  opt.level = level;
  tunePanel();
  fx('latch', $('knob'));
  persist();
  redraw();
}
function tunePanel() {
  const panel = $('matchCase');
  if (!panel) return;
  for (const b of panel.querySelectorAll('[data-do^="set:"]')) {
    const [, field, v] = b.dataset.do.split(':');
    b.setAttribute('aria-pressed', String(opt[field] === Number(v)));
  }
  if (!$('knob')) return;
  const i = [3, 0, 1, 2].indexOf(opt.level);
  $('knob').setAttribute('aria-valuenow', i + 1);
  $('knob').setAttribute('aria-valuetext', names[opt.level]);
  $('knob').title = levelNotes[opt.level];
  panel.style.setProperty('--rotation', -117 + i * 78 + 'deg');
  $('levelName').textContent = names[opt.level];
  panel.querySelector('[data-do=weaker]').disabled = i === 0;
  panel.querySelector('[data-do=stronger]').disabled = i === 3;
}
function bindKnob(knob) {
  let drag;
  knob.onkeydown = (e) => {
    const delta = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, Home: -3, End: 3 }[e.key];
    if (delta) {
      e.preventDefault();
      changeStrength(delta);
    }
  };
  knob.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    const b = knob.getBoundingClientRect();
    const cx = b.left + b.width / 2,
      cy = b.top + b.height / 2;
    drag = {
      x: e.clientX,
      y: e.clientY,
      id: e.pointerId,
      cx,
      cy,
      angle: Math.atan2(e.clientY - cy, e.clientX - cx),
      round: Math.hypot(e.clientX - cx, e.clientY - cy) > b.width * 0.22,
    };
    knob.setPointerCapture(e.pointerId);
  };
  knob.onpointermove = (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const angle = Math.atan2(e.clientY - drag.cy, e.clientX - drag.cx);
    const arc = angle - drag.angle;
    const d = drag.round
      ? Math.atan2(Math.sin(arc), Math.cos(arc)) * 16
      : e.clientX - drag.x + drag.y - e.clientY;
    if (Math.abs(d) < 14) return;
    drag.angle = angle;
    drag.moved = true;
    drag.x = e.clientX;
    drag.y = e.clientY;
    changeStrength(Math.sign(d));
  };
  knob.onpointerup = (e) => {
    if (drag?.id === e.pointerId && !drag.moved) changeStrength(opt.level === 2 ? -3 : 1);
    drag = null;
  };
  knob.onpointercancel = () => (drag = null);
}
function sizeRail() {
  return (
    '<div class="rackSize" role="group" aria-label="Размер доски">' +
    [9, 13, 19].map((n) => btn('set:size:' + n, n + ' × ' + n)).join('') +
    '</div>'
  );
}
function bindSizeRail(tray) {
  tunePanel();
  const rail = tray.querySelector('.rackSize');
  let sliding = null;
  rail.onpointerdown = (e) => {
    if (e.isPrimary) sliding = { x: e.clientX, id: e.pointerId };
  };
  rail.onpointermove = (e) => {
    if (!sliding || sliding.id !== e.pointerId || Math.abs(sliding.x - e.clientX) < 5) return;
    rail.setPointerCapture(e.pointerId);
    const b = document.elementFromPoint(e.clientX, e.clientY)?.closest('.rackSize button');
    if (b && b.getAttribute('aria-pressed') !== 'true') b.click();
  };
  rail.onpointerup = rail.onpointercancel = () => (sliding = null);
}
function setup() {
  const ai = mode === 'bot',
    back = !!$('tray').dataset.match;
  exchange((tray) => {
    tray.main ??= tray.innerHTML;
    tray.dataset.match = mode;
    const modeTitle = ai ? 'С компьютером' : 'Вдвоём';
    tray.setAttribute('aria-label', modeTitle);
    const note = matchSummary().replace(/^Вы за белых( · )?/, '');
    const h = (ai ? 316 : 210) + (note ? 27 : 0);
    tray.innerHTML =
      '<section id="matchCase" style="aspect-ratio:400/' +
      h +
      '" data-height="' +
      h +
      '">' +
      '<div class="caseHead">' +
      btn('case-back', '‹ Назад') +
      '<strong>' +
      modeTitle +
      '</strong>' +
      btn('advanced', 'Правила ›') +
      '</div>' +
      sizeRail() +
      (ai
        ? '<div class="caseRivals"><div class="dialControl"><button id="knob" role="slider" aria-label="Сложность KataGo" aria-valuemin="1" aria-valuemax="4"></button><span>Соперник</span><div>' +
          btn('weaker', '‹') +
          '<strong id="levelName"></strong>' +
          btn('stronger', '›') +
          '</div></div>' +
          '<div class="seatControl"><span>Мой цвет</span><div>' +
          btn('set:color:1', disk(1)) +
          btn('set:color:2', disk(2)) +
          '</div></div></div>'
        : '') +
      (note ? '<div class="caseSummary">' + note + '</div>' : '') +
      btn('start', 'Начать партию', 'primary') +
      '</section>';
    if (ai) {
      const panel = $('matchCase');
      for (const [action, text] of [
        ['weaker', 'Проще'],
        ['stronger', 'Сложнее'],
        ['set:color:1', 'Чёрные'],
        ['set:color:2', 'Белые'],
      ])
        panel.querySelector('[data-do="' + action + '"]').setAttribute('aria-label', text);
      bindKnob($('knob'));
    }
    bindSizeRail(tray);
  }, back);
}
function advanced() {
  exchange((tray) => {
    tray.dataset.match = 'rules';
    tray.setAttribute('aria-label', 'Правила и время');
    tray.innerHTML =
      '<section id="ruleCase"><strong>Правила и время</strong>' +
      matchOptions() +
      '<p class="ruleSummary"></p><footer>' +
      btn('standard', 'Сбросить', 'standard') +
      btn('setup-back', 'Готово', 'primary') +
      '</footer></section>';
    const sync = () => {
      tray.querySelector('.ruleSummary').textContent =
        (opt.handicap ? 'Первый ход белых' : 'Первый ход чёрных') + ' · коми ' + decimal(compensation());
      tray.querySelector('[data-rule=seconds]').parentElement.hidden = !opt.periods;
      tray.querySelector('[data-rule=minutes] option').textContent = opt.periods ? '0 мин' : 'Без лимита';
    };
    sync();
    for (const sel of tray.querySelectorAll('[data-rule]'))
      sel.onchange = () => {
        opt[sel.dataset.rule] = Number(sel.value);
        sync();
        persist();
        fx('latch', sel);
        redraw();
      };
  }, true);
}
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || sheet.open || !$('tray')?.dataset.match) return;
  e.preventDefault();
  if ($('ruleCase')) setup();
  else backToTray();
});
function settings() {
  const toggle = (k, v) =>
    '<button class="row switch" data-do="toggle:' +
    k +
    '" role="switch" aria-checked="' +
    (k === 'three' && unavailable ? false : opt[k]) +
    '">' +
    v +
    '<i aria-hidden="true"></i></button>';
  const tab = (id, label) =>
    '<button role="tab" id="option-' +
    id +
    '" data-do="tab:' +
    id +
    '" aria-controls="pane-' +
    id +
    '" aria-selected="' +
    (id === 'view') +
    '">' +
    label +
    '</button>';
  const pane = (id, left, right) =>
    '<div role="tabpanel" id="pane-' +
    id +
    '" aria-labelledby="option-' +
    id +
    '" ' +
    (id === 'view' ? '' : 'hidden') +
    '><section>' +
    left +
    '</section><section>' +
    right +
    '</section></div>';
  popup(
    'Настройки',
    '<nav class="rack" role="tablist" aria-label="Настройки">' +
      tab('view', 'Вид') +
      tab('audio', 'Звук') +
      tab('game', 'Игра') +
      '</nav><div class="options">' +
      pane(
        'view',
        '<div class="sampleHeader"><h3>Доска</h3>' +
          btn('studio', 'Посмотреть в 3D', 'studioLink') +
          '</div>' +
          '<div class="samples">' +
          choices('theme', [
            'Сланец',
            'Ясень',
            'Орех',
            'Мрамор',
            'Эбен',
            'Вишня',
            'Клён',
            'Нефрит',
            'Базальт',
          ]) +
          '</div>' +
          '<canvas class="sample" id="sample" aria-label="Пример доски и фишек"></canvas><h3>Фишки</h3>' +
          choices('pieces', ['Башни', 'Камни', 'Кристаллы']) +
          '<div class="keyFinish"><h3>Вставки на кнопках</h3>' +
          choices('fittings', ['Заклёпки', 'Ромбы', 'Камни']) +
          '</div>',
        '<h3>Оформление</h3>' +
          choices('dark', ['День', 'Ночь'], [0, 1]) +
          '<h3>Ракурс</h3>' +
          choices('pitch', ['Сверху', 'Лёгкий', 'Объём'], [0, 16, 29]) +
          '<h3>Освещение</h3>' +
          choices('mood', ['Ровное', 'Огонь'], [0, 2]) +
          '<h3>Направление света</h3><input id="sun" type="range" min="0" max="360" aria-label="Направление света" value="' +
          opt.sun +
          '">' +
          toggle('three', '3D-стол'),
      ) +
      pane(
        'audio',
        '<h3>Музыка</h3>' +
          choices('music', ['Выкл', 'В меню', 'Всегда']) +
          '<div class="sound-line"><input type="range" id="musicGain" min="1" max="100" aria-label="Громкость музыки" value="' +
          opt.musicGain +
          '"><output id="musicLevel">' +
          opt.musicGain +
          '%</output></div>' +
          '<div class="tune"><output id="track" aria-label="Мелодия"></output>' +
          '<button data-do="prev-track" aria-label="Предыдущая мелодия">❮</button><button id="pauseTrack" data-do="pause-track">Ⅱ</button><button data-do="next-track" aria-label="Следующая мелодия">❯</button></div>' +
          '<div class="playlist">' +
          titles
            .map((t, i) => '<button data-do="song:' + i + '"><span>0' + (i + 1) + '</span>' + t + '</button>')
            .join('') +
          '</div>',
        '<h3>Звук стола</h3>' +
          toggle('sound', 'Эффекты') +
          '<div id="effects" ' +
          (opt.sound ? '' : 'hidden') +
          '><div class="sound-line"><input type="range" aria-label="Громкость" min="1" max="100" id="gain" value="' +
          opt.gain +
          '"><output id="percent">' +
          opt.gain +
          '%</output></div>' +
          '<div class="listenKeys">' +
          btn('listen', '<canvas id="timbre" aria-hidden="true"></canvas><span>Послушать</span>') +
          '</div></div><small>Музыка и эффекты · OpenAI Sound</small>',
      ) +
      pane(
        'game',
        '<h3>За доской</h3>' +
          toggle('confirm', 'Подтверждать ход') +
          toggle('coords', 'Координаты') +
          (navigator.vibrate ? toggle('haptics', 'Отклик при наведении') : '') +
          toggle('immersive', 'Скрывать меню при паузе') +
          '<h3>Движение</h3>' +
          toggle('motion', 'Анимация') +
          toggle('intro', 'Начало партии'),
        '<h3>Сохранение</h3><div class="caseNotes"><div class="backup"><span id="storageStatus"></span><button data-do="backup">Скачать копию</button></div></div>',
      ) +
      '</div>',
  );
  const tabs = [...sheet.querySelectorAll('[role=tab]')];
  const move = carriage(sheet.querySelector('.options'), travel.refresh, fx, animate);
  const selectTab = (next) => {
    const prior = tabs.find((b) => b.tabIndex === 0);
    move(
      $(prior.getAttribute('aria-controls')),
      $(next.getAttribute('aria-controls')),
      Math.sign(tabs.indexOf(next) - tabs.indexOf(prior)),
      () => {
        for (const b of tabs) {
          const on = b === next;
          b.tabIndex = on ? 0 : -1;
          b.setAttribute('aria-selected', String(on));
          $(b.getAttribute('aria-controls')).hidden = !on;
        }
        if (next === tabs[0]) preview($('sample'), opt);
        if (next === tabs[1]) preview($('timbre'), opt);
      },
      next,
    );
  };
  for (const [i, b] of tabs.entries()) {
    b.tabIndex = i ? -1 : 0;
    b.onclick = () => selectTab(b);
    b.onkeydown = (e) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
      e.preventDefault();
      const next =
        e.key === 'Home'
          ? 0
          : e.key === 'End'
            ? tabs.length - 1
            : (i + (e.key === 'ArrowLeft' ? -1 : 1) + tabs.length) % tabs.length;
      tabs[next].focus();
      selectTab(tabs[next]);
    };
  }
  specimens(sheet, opt);
  const status = $('storageStatus');
  status.textContent = 'Сохранение · ' + storage.report();
  navigator.storage
    ?.estimate?.()
    .then(({ usage, quota }) => {
      if (Number.isFinite(usage) && quota)
        status.textContent +=
          ' · Сайт использует ' + Math.ceil(usage / 1048576) + ' из ~' + Math.round(quota / 1048576) + ' МБ';
    })
    .catch(() => {});
  sheet.querySelector('.caseNotes').append(workshopButton);
  for (const slider of sheet.querySelectorAll('input[type=range]')) {
    const fill = () =>
      slider.style.setProperty(
        '--fill',
        (100 * (slider.value - slider.min)) / (slider.max - slider.min) + '%',
      );
    fill();
    slider.addEventListener('input', fill);
    listenToRail(slider, fx);
  }
  updatePlayer();

  $('musicGain').oninput = (e) => {
    opt.musicGain = Number(e.target.value);
    $('musicLevel').textContent = opt.musicGain + '%';
    music();
    persist();
  };
  $('sun').oninput = (e) => {
    opt.sun = Number(e.target.value);
    appearance();
    redraw();
    preview($('sample'), opt);
  };
  $('sun').onchange = () => {
    fitBowls(opt);
    persist();
  };

  preview($('sample'), opt);

  travel.refresh();
  if ($('gain')) {
    $('gain').oninput = (e) => {
      opt.gain = Number(e.target.value);
      volume(opt.gain);
      $('percent').textContent = opt.gain + '%';
      persist();
    };
  }
}
const notebook = journal({ records: () => archive, opt, popup, btn, persist, fx, sheet });
const course = school({ opt, popup: (title, body) => popup(title, body, true), fx, persist, btn, redraw });
function clockFace() {
  if (!clock || replay !== null) return '';
  return (
    '<div class="matchClocks' +
    (game.phase === 'playing' ? '' : ' spent') +
    '">' +
    [1, 2]
      .map(
        (c) =>
          '<span class="' +
          (game.turn === c ? 'ticking' : '') +
          '">' +
          disk(c) +
          '<b id="clock' +
          c +
          '">' +
          clockText(clock[c]) +
          '</b></span>',
      )
      .join('') +
    '</div>'
  );
}
// The animator samples the same monotonic timestamp as debit(), without
// charging time, changing a save or waking the match timer.
function elapsedSinceDebit(now) {
  return stamp === null ? 0 : Math.max(0, now - stamp);
}
function debit() {
  if (stamp === null || !clock || game?.phase !== 'playing') return true;
  const now = performance.now(),
    elapsed = now - stamp;
  stamp = now;
  if (charge(clock, game.turn, elapsed)) return true;
  clearInterval(pulse);
  stamp = null;
  cancel();
  sheet.close();
  game.result = { winner: 3 - game.turn, timeout: game.turn, margin: null, black: null, white: null };
  game.phase = 'finished';
  commit();
  return false;
}
function freezeClock() {
  clearInterval(pulse);
  if (!debit()) return;
  stamp = null;
  if (clock && save?.id === moveId) persist();
}
function runClock() {
  clearInterval(pulse);
  if (
    startFlight ||
    $('goban')?.openingAt != null ||
    !clock ||
    document.hidden ||
    game?.phase !== 'playing' ||
    replay !== null
  ) {
    stamp = null;
    return;
  }
  stamp = performance.now();
  pulse = setInterval(() => {
    if (!debit()) return;
    const side = clock[game.turn],
      el = $('clock' + game.turn);
    if (el) {
      const text = clockText(side);
      if (el.textContent !== text) {
        el.textContent = text;
        if ($('goban')?.clockLayout) redraw();
      }
      el.classList.toggle(
        'urgent',
        (!side.main && side.periods === 1 && side.left <= 10000) || (!side.periods && side.main <= 10000),
      );
    }
  }, 150);
}
window.addEventListener('pagehide', freezeClock);
window.addEventListener('pageshow', () => {
  if (stamp === null) runClock();
});
let startFlight = false;
function finishOpening(el) {
  el.openingAt = null;
  el.joined = false;
  el.pickDuringMove = null;
  el.arrived?.();
  el.arrived = null;
  root.classList.remove('arranging');
  root.style.removeProperty('--arrival');
  if (clock && stamp === null) runClock();
}
function skipOpening(e) {
  const el = $('goban');
  if (el?.openingAt == null) return;
  if (e.target === el && e.type === 'pointerdown')
    el.firstAim = el.pickDuringMove ? (el.pickDuringMove(e) ?? { miss: true }) : locate(el, game.size, e);
  finishOpening(el);
  redraw();
}
for (const event of ['keydown', 'pointerdown', 'wheel'])
  root.addEventListener(event, skipOpening, { capture: true, passive: true });
function start() {
  if (ending) {
    stopEnding();
    music();
  }
  cancel();
  sheet.close();
  ghost = null;
  failed = false;
  replay = null;
  me = mode === 'bot' ? opt.color : 0;
  level = opt.level;
  moveId = Date.now();
  render.last = 0;
  clock = createClock(opt.minutes, opt.periods, opt.seconds);
  lines = [[], [], []];
  slot = 0;
  game = Go.createGame({ size: opt.size, handicap: opt.handicap, komi: compensation() });
  startFlight = opt.intro && animate();
  commit();
  startFlight = false;
}
function placementDelay() {
  return animate() ? ($('goban')?.snapshot?.target?.x != null ? 0.12 : 0.282) : 0;
}
function commit(cue) {
  if (cue) {
    lines = [[], [], []];
    slot = 0;
  }
  runClock();
  plan = null;
  ghost = null;
  failed = false;
  if (game.phase === 'scoring' && cue === 'pass' && mode !== 'online') game.dead = suggestDeadGroups(game);
  if (game.phase === 'finished') {
    stop(true);
    if (!archive.some((a) => a.id === moveId)) {
      const recorded = Go.serializeGame(game, false);
      archive.unshift({ id: moveId, date: Date.now(), game: recorded, me: me || 0, fixed: !!me });
      archive.length = Math.min(16, archive.length);
      if (!cadenceAtEnd()) fx('end');
    }
    if (mode !== 'online') save = null;
  } else {
    if (cue) {
      const landing = cue === 'take' || cue === 1 || cue === 2;
      fx(
        cue === 'take' && !animate() ? 'clink' : cue,
        landing ? game.lastMove : null,
        landing ? placementDelay() : 0,
      );
    }
    if (mode !== 'online')
      save = { game: Go.serializeGame(game, false), mode, me, level, id: moveId, clock, lines, slot };
  }
  persist();
  if (botTurn() && !task) think(false);
  else render();
}
const botTurn = () => !plan && game?.phase === 'playing' && mode === 'bot' && game.turn !== me;
async function think(hint) {
  const ticket = new AbortController();
  task = ticket;
  failureText = undefined;
  failed = false;
  render();
  try {
    const [m] = await Promise.all([
      best(game, hint ? 'sharp' : levels[level], ticket.signal),
      $('goban')?.opened,
      !hint && animate() && game.lastMove && !game.lastMove.pass
        ? new Promise((resolve) => setTimeout(resolve, game.lastMove.captured?.length ? 810 : 385))
        : null,
    ]);
    if (ticket !== task) return;
    task = null;
    if (hint) {
      ghost = m.pass ? null : { x: m.x, y: m.y };
      render();
      const label = m.tactical ? 'Совет локального бота' : 'Совет';
      toast(label + ' · ' + (m.pass ? 'пас' : pointName(game.size, m.x, m.y)));
    } else {
      act(m.pass ? 'pass' : 'place', m);
      if (m.tactical) toast('KataGo недоступна · ход резерва');
    }
  } catch (error) {
    if (task !== ticket) return;
    task = null;
    failed = !hint;
    const reason = 'Не удалось выбрать ход';
    failureText = reason;
    render();
    if (hint) toast(reason);
  }
}
// A variation has its own board, ko history and prisoners. It never reaches commit or PocketNet.
const letters = ['А', 'Б', 'В'];
function saveLine() {
  if (!plan) return;
  lines[slot] = plan.moves.slice(game.moves.length).map((m) => (m.pass ? -1 : m.y * game.size + m.x));
  if (mode !== 'online' && save?.id === moveId) {
    save.lines = lines;
    save.slot = slot;
    persist();
  }
}
function switchLine(i, copy = false) {
  if (![0, 1, 2].includes(i)) return;
  const line = copy && !lines[i].length ? lines[slot].slice() : lines[i];
  try {
    plan = variation(game, line);
  } catch (err) {
    toast(err.message);
    return;
  }
  slot = i;
  ghost = null;
  saveLine();
  sheet.close();
  resetBowls();
  render.last = plan.moves.length;
  render();
}
function lineShelf() {
  const rows = lines
    .map((line, i) => {
      const trail = line
        .slice(0, 5)
        .map(
          (v, j) =>
            disk(j % 2 ? 3 - game.turn : game.turn) +
            (v < 0 ? 'Пас' : pointName(game.size, v % game.size, Math.floor(v / game.size))),
        )
        .join(' ');
      return (
        '<section>' +
        btn(
          'slot:' + i,
          '<strong>' +
            letters[i] +
            '</strong><span>' +
            (trail || 'Новая ветка') +
            (line.length > 5 ? ' …' : '') +
            '</span><small>' +
            (slot === i ? '✓ ' : '') +
            line.length +
            '</small>',
          i === slot ? 'selected' : '',
        ) +
        (slot !== i && !line.length && lines[slot].length ? btn('fork:' + i, 'Копия ' + letters[slot]) : '') +
        '</section>'
      );
    })
    .join('');
  popup(
    'Ветки плана',
    '<div class="lineShelf">' + rows + '<p>Ветки сохраняются до следующего хода в партии.</p></div>',
  );
}
function tryPlan(type, p) {
  const g = plan;
  if (type === 'place') {
    const r = Go.playMove(g, p.x, p.y);
    if (!r.legal) {
      toast(r.reason);
      fx('bad');
      return;
    }
    fx(r.captured.length ? 'take' : r.color, p, placementDelay());
  } else if (type === 'pass') {
    Go.passTurn(g);
    fx('pass');
  } else if (type === 'undo') {
    if (g.moves.length <= game.moves.length) return;
    Go.undo(g);
    if (g.moves.length === game.moves.length) plan = Go.cloneGame(game);
    fx('undo');
  } else if (type === 'plan-reset' || type === 'plan-exit') {
    plan = type === 'plan-reset' ? Go.cloneGame(game) : null;
    resetBowls();
  } else return;
  saveLine();
  ghost = null;
  render();
}
function act(type, p = {}) {
  if (!debit()) return;
  if (plan) return tryPlan(type, p);
  if (mode === 'online') {
    if (locked || offline) return;
    try {
      net.sendGame({ type, x: p.x, y: p.y, rev: room.rev });
      locked = true;
      render();
      return;
    } catch {
      toast('Нет связи с комнатой');
      return;
    }
  }
  const c = game.turn;
  let cue;
  if (type === 'place') {
    const r = Go.playMove(game, p.x, p.y);
    if (!r.legal) {
      toast(r.reason);
      fx('bad');
      return;
    }
    cue = r.captured.length ? 'take' : c;
  }
  if (type === 'pass') {
    Go.passTurn(game);
    cue = 'pass';
  }
  if (type === 'resume') Go.resumeFromScoring(game);
  if (type === 'mark') Go.toggleDeadGroup(game, p.x, p.y);
  if (type === 'accept') Go.finishScoring(game);
  if (type === 'resign') Go.resignGame(game, me || c);
  if (type === 'undo') {
    cancel();
    Go.undo(game, mode === 'bot' && !botTurn() ? 2 : 1);
    cue = 'undo';
  }
  if (type === 'place' || type === 'pass') nextTurn(clock, c);
  commit(cue);
}
function result(g) {
  const r = g.result;
  return (
    Go.colorName(r.winner) +
    (r.timeout ? ' · победа по времени' : r.resigned ? ' · сдача соперника' : ' +' + decimal(r.margin))
  );
}
function player(c) {
  const g = plan || game;
  const title =
    mode === 'local' || replay !== null
      ? Go.colorName(c)
      : c === me
        ? 'Вы'
        : mode === 'online'
          ? 'Соперник'
          : names[level];
  return (
    '<span class="player ' +
    (g.turn === c && g.phase === 'playing' && replay === null ? 'active' : '') +
    '">' +
    disk(c) +
    '<span class="playerTitle">' +
    title +
    '</span>' +
    '<small>×' +
    g.captures[c] +
    '</small></span>'
  );
}
window.render_game_to_text = () =>
  JSON.stringify({
    ...window.__AI_TEST_STATE__,
    playback: film.playing,
    episode: film.frames?.[film.index] ?? null,
    renderer: document.documentElement.classList.contains('glTable') ? 'WebGL2' : 'Canvas',
    zoom: zoom.k,
    yaw: ($('goban') || $('table'))?.orbit?.yaw ?? opt.yaw,
    pitch: ($('goban') || $('table'))?.orbit?.pitch ?? $('goban')?.pose?.pitch ?? opt.pitch,
    scoreVisibility: $('goban')?.scoreLayout?.amount,
    matchSetup: $('tray')?.dataset.match
      ? { panel: $('tray').dataset.match, size: opt.size, color: opt.color, level: opt.level }
      : null,
    gridIntervals: $('still')?.ruling?.half * 2 || undefined,
    tableMoving:
      !!$('still')?.ruling?.active ||
      !!$('tray')?.exchanging ||
      !!$('goban')?.shift ||
      $('goban')?.openingAt != null,
  });
function publish() {
  window.__AI_TEST_STATE__ = {
    phase: game?.phase || 'home',
    mode,
    size: game?.size,
    ply: game?.moves.length,
    turn: game?.turn,
    planning: plan ? { slot, steps: plan.moves.length - game.moves.length, turn: plan.turn } : null,
    handicap: game?.handicap,
    komi: game?.komi,
    thinking: !!task,
    engine: mode === 'bot' ? engineInfo : null,
    failed,
    failureText,
    replay,
  };
}
onChartReady((theme) => {
  if (theme === opt.theme) redraw();
});
function exhibition(el) {
  const sample = (el.dial ??= dial(opt.size));
  const ruling = (el.ruling = sample(opt.size, animate()));
  if (ruling.active) redraw();
  return { size: opt.size, board: [], ruling, display: displayStones(ruling) };
}

// Both objects use the same tabletop coordinates in CSS pixels. The canvas
// rasterizes the board, while the browser projects the accessible menu keys.
function menuLimit(stage) {
  return stage.clientWidth < stage.clientHeight ? 5.5 : 11;
}
function homeLayout(view) {
  const stage = $('table'),
    tray = $('tray'),
    canvas = $('still');
  const W = stage.clientWidth,
    H = stage.clientHeight;
  const compact = compactTable(stage);
  if (compact) {
    const limit = menuLimit(stage);
    view.yaw = Math.min(limit, Math.max(-limit, ((view.yaw + 540) % 360) - 180));
  }
  const wide = (W > H * 1.04 && W >= 460) || !compact;
  const wideDesk = wide && !compact && W >= 940;
  const factor = wideDesk ? Math.min(1.5, (W - 54) / (H * 1.065)) : 1;
  tray.style.setProperty('--key-scale', factor);
  const width = wide
    ? Math.min(460 * factor, Math.max(242, Math.min(W * 0.423, H * (compact ? 0.64 : 0.467) * factor)))
    : Math.min(435, W * 0.883);
  tray.style.width = width + 'px';
  const height = tray.was ? tray.was + (tray.offsetHeight - tray.was) * tray.blend : tray.offsetHeight;
  const depart = tray.shift || 0;
  const gap = Math.min(48, width * 0.106);
  const side = wide
    ? Math.min(530 * factor, W - width - gap - 24, H * (compact ? 0.715 : 0.512) * factor)
    : Math.max(96, Math.min(W * 0.802, 530, H * 1.08 - height - gap));
  const bx = wide ? -(width + gap) / 2 : 0,
    by = wide ? 0 : -(height + gap) / 2;
  const tx = wide ? (side + gap) / 2 : 0,
    ty = wide ? 0 : (side + gap) / 2;
  const radius = Math.max(
    Math.hypot(Math.abs(bx) + side / 2, Math.abs(by) + side / 2),
    Math.hypot(Math.abs(tx) + width / 2, Math.abs(ty) + height / 2),
  );
  const w = Math.ceil(radius * 2.13);
  const layout = { span: side / w, offsetX: bx / w, offsetY: by / w };
  const lens = camera(w, 9, { ...view, layout });
  // Track the keys on narrow screens without changing focal length or scale.
  const corners = [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ];
  function bounds(cx, cy, a, b) {
    return corners.map(([i, j]) => lens.project(cx + (i * a) / 2, cy + (j * b) / 2));
  }
  const keys = bounds(tx, ty, width, height),
    all = keys.concat(bounds(bx, by, side, side));
  function frame(axis, limit) {
    const values = all.map((p) => (p[axis] - w / 2) * fit);
    const menu = keys.map((p) => (p[axis] - w / 2) * fit);
    const low = 12 - Math.min(...values),
      high = limit - (wideDesk && axis === 'y' ? 30 : 12) - Math.max(...values);
    const center = low <= high ? Math.min(high, Math.max(low, limit / 2)) : (low + high) / 2;
    const min = 12 - Math.min(...menu),
      max = limit - 12 - Math.max(...menu);
    return min > max ? (min + max) / 2 : Math.max(min, Math.min(max, center));
  }
  const extent = (axis) => Math.max(...all.map((p) => p[axis])) - Math.min(...all.map((p) => p[axis]));
  const fit = frameFit(stage, wideDesk ? Math.min(1, (H - 52) / extent('y'), (W - 32) / extent('x')) : 1);
  // CSS rounds the projected width to 1/64 px. A key's physical size
  // must not be re-derived from that rounded value on every camera frame.
  canvas.keyDensity = 10 / side;
  canvas.style.width = w * fit + 'px';
  let y = frame('y', H);
  const x = frame('x', W);
  // A mobile keyboard can cover the lower part of the layout viewport.
  // Pan the *entire* table to keep the inlaid input and join key visible.
  const field = $('code');
  let keyboard = false;
  if (field && document.activeElement === field && window.visualViewport) {
    const top = visualViewport.offsetTop - stage.getBoundingClientRect().top;
    const bottom = top + visualViewport.height;
    if (bottom < H - 1 || top > 0) {
      keyboard = true;
      const row = bounds(tx, ty + width * 0.67 - height / 2, width * 0.9, width * 0.21);
      const ys = row.map((p) => (p.y - w / 2) * fit);
      y = Math.max(top + 12 - Math.min(...ys), Math.min(y, bottom - 16 - Math.max(...ys)));
    }
  }
  const lift = Math.sin((view.pitch * Math.PI) / 180);
  const angle = (view.yaw * Math.PI) / 180;
  const lamp = (opt.sun * Math.PI) / 180;
  tray.style.setProperty('--cast-x', -Math.cos(lamp) * 0.53 + 'px');
  tray.style.setProperty('--cast-y', -Math.sin(lamp) * 0.53 + 'px');
  tray.style.setProperty('--key-light', opt.sun + 90 + 'deg');
  tray.style.setProperty('--along', Math.sin(angle) * lift + 'px');
  tray.style.setProperty('--across', Math.cos(angle) * lift + 'px');
  root.toggleAttribute('data-keyboard', keyboard);
  canvas.style.left = tray.style.left = x + 'px';
  canvas.style.top = tray.style.top = y + 'px';
  const sx = tx + (wide ? depart * W : 0),
    sy = ty + (wide ? 0 : depart * H);
  layout.tx = sx;
  layout.ty = sy;
  tray.style.transform =
    lens.matrix.replace('perspective(', 'scale(' + fit + ') perspective(') +
    ' translate(' +
    sx +
    'px,' +
    sy +
    'px)' +
    (tray.dataset.match && renderer3d && opt.three
      ? ' translateZ(' +
        ((width * (['rules', 'online'].includes(tray.dataset.match) ? 17 : 24)) / 400 - 0.089 * side) /
          (1 + (lift * w) / (2 * lens.focal)) +
        'px)'
      : '');
  return layout;
}
// Project the felt from the same pivot as the board, down at the foot of its bevel.
let renderer3d,
  launching = false,
  unavailable = false;
function drop3d() {
  renderer3d?.close();
  renderer3d = null;
  const notebookView = root.querySelector('aside[data-bound]');
  if (notebookView) {
    delete notebookView.dataset.bound;
    notebookView.style.transform = '';
  }
  document.documentElement.classList.remove('glTable', 'warming');
}
function fallback3d(error) {
  if (sheet.pageTurn) finishTurn(true);
  console.warn('Go 3D', error);
  unavailable = true;
  drop3d();
  if (sheet.hasAttribute('data-school') && $('problem')) course.resize();
  redraw();
  sheet.querySelector('[data-do="toggle:three"]')?.setAttribute('aria-checked', 'false');
  toast('3D недоступно. Включена обычная доска.');
}
for (const event of ['pointerdown', 'pointerup', 'pointercancel', 'pointerover', 'pointerout']) {
  document.addEventListener(
    event,
    (e) => {
      if (renderer3d && e.target.closest?.('#tray button,.live .controls button,.turnKeys button')) redraw();
    },
    true,
  );
}
function render3d(...args) {
  let result;
  if (!opt.three) {
    if (renderer3d) drop3d();
    return;
  }
  if (unavailable) return;
  if (!renderer3d && !launching) {
    launching = true;
    document.documentElement.classList.add('warming');
    import('./live.js')
      .then((mod) => mod.liveTable(fallback3d, args))
      .then((instance) => {
        renderer3d = instance;
        launching = false;
        if (opt.three && !unavailable) redraw();
        else drop3d();
      })
      .catch((err) => {
        launching = false;
        fallback3d(err);
      });
  }
  try {
    // Measure the hit targets in their final (untranslated) positions
    // before placing the meshes, even on the very first WebGL frame.
    if (renderer3d) document.documentElement.classList.add('glTable');
    result = renderer3d?.render(...args);
  } catch (err) {
    fallback3d(err);
  }
  document.documentElement.classList.toggle('glTable', !!result);
  if (!launching) document.documentElement.classList.remove('warming');
  return result;
}
function scene(el, view) {
  const transitioning = layoutStep(el, view.pitch, animate());
  if (transitioning != null) redraw();
  if (transitioning != null || el.scorePitch != null)
    view = { ...view, pitch: transitioning ?? el.scorePitch };
  const orbit = (el.id === 'still' ? $('table') : el)?.orbit;
  if (orbit) view = { ...view, ...orbit };
  const layout = el.id === 'still' ? homeLayout(view) : null;
  const fixed = el.id === 'goban' && root.classList.contains('live');
  let opening = 1;
  if (fixed && el.openingAt != null) {
    opening = animate() ? Math.min(1, (performance.now() - el.openingAt) / (el.joined ? 1480 : 1160)) : 1;
    if (opening === 1) finishOpening(el);
    else {
      if (el.joined) {
        const u = Math.max(0, Math.min(1, (opening - 0.73) / 0.24));
        root.classList.add('arranging');
        root.style.setProperty('--arrival', u * u * (3 - 2 * u));
        if (opening > 0.76 && !el.docked) {
          el.docked = true;
          fx('dock', null, 0, 0.32);
        }
      } else {
        const sweep = opening * opening * (3 - 2 * opening);
        view = { ...view, pitch: view.pitch - Math.min(view.pitch, 6) * (1 - sweep), opening };
      }
      redraw();
    }
  }
  let span = fixed ? arrange(el, view, zoom, !!renderer3d && opt.three) : undefined;
  if (el.scoreLayout && game?.result) {
    el.scoreLayout.winner = game.result.winner;
    if (el.victory != null && animate()) {
      const t = Math.min(1, (performance.now() - el.victory) / 1450);
      el.scoreLayout.celebration = t;
      el.scoreLayout.accent = Math.sin(Math.PI * t) ** 2;
      if (t < 1) redraw();
      else el.victory = null;
    }
  }
  const rect = neutralBox(el),
    w = rect.width;
  if (!layout && !fixed) {
    // Pull back only as far as needed on the first diagonal. Do not pump the
    // camera at each quadrant of an uninterrupted drag.
    const a = (view.yaw * Math.PI) / 180;
    const fit = 0.977 / (Math.abs(Math.cos(a)) + Math.abs(Math.sin(a)));
    if (el.classList.contains('turning')) el.orbitSpan = Math.min(el.orbitSpan ?? 1, fit);
    span = el.orbitSpan ?? fit;
  }
  const lens = camera(w, 9, { ...view, layout, span, tabletop: fixed });
  if (opt.mood === 2) {
    const angle = ((opt.sun + view.yaw) * Math.PI) / 180;
    $('playSurface').style.setProperty('--fire-x', 50 + 48 * Math.cos(angle) + '%');
    $('playSurface').style.setProperty('--fire-y', 50 + 48 * Math.sin(angle) + '%');
  }
  const plane = $('felt').firstElementChild;
  plane.style.left = rect.left + w / 2 + 'px';
  plane.style.top = rect.top + lens.cy + lens.thick + 'px';
  plane.style.transform = lens.matrix;
  const review =
    branch && el.id === 'goban'
      ? { line: branch.moves.slice(0, branch.step) }
      : analysis && replay && film.frames?.[film.index]?.phase !== 'before'
        ? {
            actual: game.moves[replay - 1],
            best: analysis.rows[replay - 1]?.best,
            preview: compare,
            holding: heldComparison,
            index: replay,
            delta: forecast(analysis.rows[replay - 1]),
          }
        : null;
  return {
    ...opt,
    ...view,
    tabletop: fixed,
    opening,
    reviewing: replay !== null,
    seat: me,
    reaching: el.reaching,
    takeBack: el.takeBack,
    numbers: el.id === 'goban' && plan ? plan.moves.slice(game.moves.length) : null,
    liberties: el.held,
    clock,
    adjudicating: fixed && game?.phase === 'scoring',
    victor: fixed ? game?.result?.winner : null,
    extinguish: fixed && game?.phase === 'finished' && !game.result?.winner,
    countTime: el.countTime,
    elapsedSinceDebit,
    render3d,
    redraw,
    ease: animate(),
    returning: el.id === 'goban' ? returning() : null,
    moving: !!orbit,
    layout,
    span,
    review,
    field:
      el.id === 'goban' && (replay !== null || (mode !== 'online' && game?.phase === 'playing'))
        ? mapAmount
        : 0,
    preparing: !!layout && opt.three && !unavailable && !renderer3d,
    lightAngle: opt.sun,
    sun: (opt.sun + view.yaw) % 360,
  };
}
function draw() {
  if ($('still')) paint($('still'), exhibition($('still')), scene($('still'), menuView), null, false);
  if (!$('goban') || !game) return;
  const g = currentPosition();
  paint(
    $('goban'),
    g,
    scene($('goban'), opt),
    ghost,
    replay === null && (game.phase === 'scoring' || game.result?.black != null),
  );
}
window.addEventListener('resize', () => {
  redraw();
  if (sheet.open && $('practice')) notebook.draw();
  if (sheet.open && $('problem')) course.resize();
  if (sheet.open && $('sample')) {
    preview($('sample'), opt);
    preview($('timbre'), opt);
  }
});
// Direct manipulation is shared by the menu and every position, including replay.

let cameraFrame = 0;
function cancelCamera() {
  cancelAnimationFrame(cameraFrame);
  cameraFrame = 0;
}
function glide(view, yaw, pitch, duration, reset = false) {
  cancelCamera();
  const start = performance.now(),
    from = { yaw: view.yaw, pitch: view.pitch, ...zoom };
  const delta = ((yaw - from.yaw + 540) % 360) - 180;
  function step() {
    const u = animate() ? Math.min(1, (performance.now() - start) / duration) : 1;
    const f = 1 - (1 - u) ** 3;
    view.yaw = (360 + from.yaw + delta * f) % 360;
    view.pitch = from.pitch + (pitch - from.pitch) * f;
    if (reset)
      Object.assign(zoom, { k: 1 + (from.k - 1) * (1 - f), x: from.x * (1 - f), y: from.y * (1 - f) });
    if (u < 1) cameraFrame = requestAnimationFrame(step);
    else {
      cameraFrame = 0;
      view.yaw = (yaw + 360) % 360;
      view.pitch = pitch;
      if (view === opt) persist();
    }
    redraw();
  }
  step();
}
function unzoom() {
  cancelCamera();
  Object.assign(zoom, { k: 1, x: 0, y: 0 });
}
function attachBoard(el, select, n) {
  let press,
    hold,
    suppressClick = false;
  if (!select)
    el.addEventListener(
      'click',
      (e) => {
        if (!suppressClick || !e.detail) return;
        e.stopPropagation();
        e.preventDefault();
        suppressClick = false;
      },
      true,
    );
  // Keep inspection angles out of the match, settings and persisted camera.
  const resting = () => (el.id === 'table' ? menuView : { yaw: opt.yaw, pitch: el.scorePitch ?? opt.pitch });
  const current = () => el.orbit || resting();
  const releaseOrbit = () => {
    if (!el.orbit) return;
    const from = { ...el.orbit },
      target = resting();
    const delta = ((target.yaw - from.yaw + 540) % 360) - 180;
    const start = performance.now(),
      duration = 285 + Math.min(170, Math.abs(delta) * 1.75);
    const span = el.orbitSpan;
    const minimum = el.orbitFit;
    const returnStep = () => {
      if (!el.isConnected || !el.orbit) return;
      const t = animate() ? Math.min(1, (performance.now() - start) / duration) : 1;
      // Fast approach and a soft stop. No overshoot, even across zero degrees.
      const f = 1 - (1 + 4 * t) * (1 - t) ** 4;
      el.orbit.yaw = (360 + from.yaw + delta * f) % 360;
      el.orbit.pitch = from.pitch + (target.pitch - from.pitch) * f;
      if (span) {
        const a = (el.orbit.yaw * Math.PI) / 180;
        const fit = 0.977 / (Math.abs(Math.cos(a)) + Math.abs(Math.sin(a)));
        el.orbitSpan = Math.min(fit, span + (fit - span) * f);
      }
      if (minimum != null) {
        const remaining = Math.max(1, Math.abs(delta) / 46) * (1 - f);
        el.orbitFit = minimum + (1.06 - minimum) * Math.max(0, 1 - remaining);
      }
      if (t < 1) el.returnFrame = requestAnimationFrame(returnStep);
      else {
        el.orbit = null;
        el.orbitSpan = null;
        el.orbitFit = null;
        el.returnFrame = 0;
      }
      redraw();
    };
    cancelAnimationFrame(el.returnFrame);
    returnStep();
  };
  let buzz = 0;
  const paintAim = (e) => {
    let p = locate(el, n, e);
    const old = press.aim;
    if (old && p && (old.x !== p.x || old.y !== p.y)) {
      // A little slack at the halfway line keeps the target under a resting finger.
      const a = el.view.point(old.x, old.y),
        b = el.view.point(p.x, p.y),
        box = el.getBoundingClientRect();
      const dx = b.x - a.x,
        dy = b.y - a.y;
      if (
        (e.clientX - box.left - a.x) * dx + (((e.clientY - box.top) * box.width) / box.height - a.y) * dy <
        0.6 * (dx * dx + dy * dy)
      )
        p = old;
      if (
        p !== old &&
        e.pointerType === 'touch' &&
        opt.haptics &&
        navigator.vibrate &&
        performance.now() - buzz > 58
      ) {
        buzz = performance.now();
        try {
          navigator.vibrate(6);
        } catch {}
      }
    }
    if (p && old && p.x === old.x && p.y === old.y) return;
    press.aim = p;
    ghost = p ? { ...p, drag: true } : null;
    draw();
  };
  function finish(e, cancelled) {
    if (!press || e.pointerId !== press.id) return;
    clearTimeout(hold);
    const q = press;
    press = null;
    el.classList.remove('turning');
    releaseOrbit();
    if (q.mode === 'group') {
      el.held = null;
      draw();
      return;
    }
    if (q.mode === 'turn') return;
    if (!select) return;
    ghost = q.prior;
    if (q.mode === 'aim') draw();
    if (!cancelled) {
      let p = locate(el, n, e);
      if (p && q.mode === 'aim') p = q.aim;
      else if (q.firstAim && Math.hypot(q.x - e.clientX, q.y - e.clientY) < 5)
        p = q.firstAim.miss ? null : q.firstAim;
      let cautious = false;
      if (p && !q.mode && n >= 13 && e.pointerType === 'touch' && !opt.confirm && !q.firstAim) {
        const a = el.view.point(p.x, p.y),
          b = el.getBoundingClientRect();
        const dx = e.clientX - b.left - a.x,
          dy = ((e.clientY - b.top) * b.width) / b.height - a.y;
        cautious = Math.hypot(dx, dy / el.view.tilt) > 0.41 * el.view.s * a.scale;
      }
      select(p, q.mode === 'aim', cautious);
    }
  }
  // Zoom about the pointer. A crop only lasts until a point is chosen, so
  // the confirmation keys always return into view.
  const touches = new Map();
  let pinch;
  const canZoom = () =>
    select && root.classList.contains('live') && game?.phase === 'playing' && (!ghost || ghost.drag);
  function magnify(scale, cx, cy, dx = 0, dy = 0) {
    const r = el.getBoundingClientRect();
    const next = Math.min(2.4, Math.max(1, scale));
    const k = next / zoom.k - 1;
    zoom.x += k * (r.x + r.width / 2 - cx) + dx;
    zoom.y += k * (r.y + r.height / 2 - cy) + dy;
    zoom.k = next;
    redraw();
  }
  function fingers() {
    const [a, b] = touches.values();
    return {
      x: (a.clientX + b.clientX) / 2,
      y: (a.clientY + b.clientY) / 2,
      d: Math.max(5, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)),
    };
  }
  let wheelGoal;
  if (select) {
    el.onwheel = (e) => {
      if (!canZoom()) return;
      e.preventDefault();
      const start = performance.now(),
        from = zoom.k;
      const goal = Math.min(
        2.4,
        Math.max(1, ((cameraFrame && wheelGoal) || from) * Math.exp(-0.0015 * e.deltaY)),
      );
      cancelCamera();
      wheelGoal = goal;
      function roll() {
        const t = animate() ? Math.min(1, (performance.now() - start) / 145) : 1;
        magnify(goal + (from - goal) * (1 - t) ** 3, e.clientX, e.clientY);
        if (t < 1) cameraFrame = requestAnimationFrame(roll);
        else {
          cameraFrame = 0;
          wheelGoal = null;
        }
      }
      roll();
    };
    el.addEventListener(
      'pointerdown',
      (e) => {
        if (e.pointerType !== 'touch') return;
        touches.set(e.pointerId, e);
        if (touches.size >= 2) {
          clearTimeout(hold);
          if (press?.mode === 'aim') {
            ghost = press.prior;
            draw();
          }
          if (press?.mode === 'group') {
            el.held = null;
            draw();
          }
          press = null;
          el.classList.remove('turning');
          el.setPointerCapture(e.pointerId);
          releaseOrbit();
          pinch = canZoom() ? fingers() : null;
          e.stopImmediatePropagation();
        }
      },
      true,
    );
    el.addEventListener(
      'pointermove',
      (e) => {
        if (!touches.has(e.pointerId)) return;
        touches.set(e.pointerId, e);
        if (!pinch || touches.size < 2) return;
        const pair = fingers();
        magnify((zoom.k * pair.d) / pinch.d, pinch.x, pinch.y, pair.x - pinch.x, pair.y - pinch.y);
        pinch = pair;
        e.stopImmediatePropagation();
      },
      true,
    );
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
      el.addEventListener(
        event,
        (e) => {
          touches.delete(e.pointerId);
          if (touches.size < 2) pinch = null;
        },
        true,
      );
  }
  el.onpointerdown = (e) => {
    suppressClick = false;
    if (!select && e.target.closest('#matchCase,#ruleCase')) return;
    cancelCamera();
    wheelGoal = null;
    if (press || !e.isPrimary || e.button !== 0) return;
    cancelAnimationFrame(el.returnFrame);
    const r = el.getBoundingClientRect(),
      view = current();
    press = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      w: select ? r.width : Math.min(r.width, r.height * 1.3),
      firstAim: el.firstAim,
      panX: zoom.x,
      panY: zoom.y,
      cx: r.x + r.width / 2,
      cy: r.y + r.height / 2,
      yaw: view.yaw,
      pitch: view.pitch,
      prior: ghost,
    };
    el.firstAim = null;
    // Preserve native clicks until a drag actually starts on a key.
    if (select || !e.target.closest('button')) el.setPointerCapture(e.pointerId);
    if (select && (replay !== null || (game?.phase === 'playing' && !task && !locked && !offline)))
      hold = setTimeout(
        () => {
          if (press && el.isConnected && !press.mode) {
            const p = locate(el, n, e),
              g = currentPosition();
            if (p && g.board[p.y * n + p.x]) {
              press.mode = 'group';
              el.held = Go.getGroup(g.board, n, p.x, p.y);
              const group = el.held,
                start = performance.now();
              const reveal = () => {
                if (!el.isConnected || el.held !== group) return;
                const moving = animate(),
                  elapsed = performance.now() - start;
                if (!moving || !group.lastFrame || elapsed - group.lastFrame >= 32) {
                  const t = moving ? Math.min(1, elapsed / 175) : 1;
                  group.depth = 1 - (1 - t) ** 3;
                  group.phase = moving ? (elapsed * Math.PI) / 1650 : 0;
                  group.lastFrame = elapsed;
                  draw();
                }
                if (moving) requestAnimationFrame(reveal);
              };
              reveal();
              return;
            }
            if (replay !== null) return;
            press.mode = 'aim';
            paintAim(e);
          }
        },
        n >= 13 ? 215 : 300,
      );
  };
  el.onpointermove = (e) => {
    if (!press || e.pointerId !== press.id) return;
    if (press.mode === 'group') return;
    if (press.mode === 'aim') {
      paintAim(e);
      return;
    }
    const dx = e.clientX - press.x,
      dy = e.clientY - press.y;
    if (!press.mode) {
      if (Math.hypot(dx, dy) < (e.pointerType === 'mouse' ? 5 : 9)) return;
      clearTimeout(hold);
      if (!select) {
        suppressClick = true;
        el.setPointerCapture(e.pointerId);
      }
      press.mode = 'turn';
      el.classList.add('turning');
    }
    if (select && zoom.k > 1) {
      zoom.x = press.panX + dx;
      zoom.y = press.panY + dy;
      redraw();
      return;
    }
    // Grab the near and far edges from opposite sides of the spindle.
    const direction = press.y < press.cy - press.w * 0.075 ? 1 : -1;
    const view = (el.orbit ??= { yaw: press.yaw, pitch: press.pitch });
    const compact = !select && compactTable(el);
    if (compact) {
      // Map a short sweep to the available arc. Consume overscroll here
      // so reversing a finger or letting go never has to unwind a hidden turn.
      const limit = menuLimit(el);
      const delta = (direction * (e.clientX - (press.lastX ?? press.x)) * limit * 4) / press.w;
      view.yaw = Math.max(-limit, Math.min(limit, ((view.yaw + 540) % 360) - 180 + delta));
      press.lastX = e.clientX;
    } else view.yaw = (press.yaw + ((direction * dx) / press.w) * 175 + 3600) % 360;
    const tilt = (direction * (e.clientY - (press.lastY ?? press.y)) * 72) / press.w;
    view.pitch = Math.max(select ? 0 : 23, Math.min(41, view.pitch + tilt));
    press.lastY = e.clientY;
    redraw();
  };
  el.onpointerup = (e) => finish(e, false);
  el.onpointercancel = (e) => finish(e, true);
  el.onlostpointercapture = (e) => {
    if (e.target === el) finish(e, true);
  };
  el.oncontextmenu = (e) => e.preventDefault();
}
function cameraHeader() {
  return (
    btn('home', navIcon('M10 5l-7 7 7 7M4 12h17', 'Меню')) +
    exit +
    (replay !== null || (mode !== 'online' && game.phase === 'playing')
      ? '<button data-do="field" aria-pressed="' +
        mapOn +
        '" aria-label="' +
        (analysis && !branch ? 'Изменение территории по оценке KataGo' : 'Карта влияния') +
        '" title="Карта"><svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 2 2 8l10 6 10-6zM2 12l10 6 10-6M2 16l10 6 10-6"/></svg><span>' +
        (analysis && !branch ? 'Территория' : 'Влияние') +
        '</span></button>'
      : '') +
    (replay === null &&
    game.phase === 'playing' &&
    !task &&
    !failed &&
    !locked &&
    !offline &&
    (plan || !me || me === game.turn)
      ? '<button class="planKey" data-do="' +
        (plan ? 'branches' : 'plan') +
        '" aria-pressed="' +
        !!plan +
        '" aria-label="' +
        (plan ? 'Ветки плана' : 'Планировать ходы') +
        '">' +
        navIcon(
          'M5 19v-7c0-5 12-1 12-7M14 5l3-3 3 3M5 12l5-6M6 6h4v4',
          plan ? 'План ' + letters[slot] + ' ▾' : 'План',
        ) +
        '</button>'
      : '') +
    btn('reset-view', '<span aria-hidden="true">↺</span>', 'reset') +
    btn('settings', 'Настройки')
  );
}
function resetView() {
  const stage = $('goban') || $('table');
  if (stage?.orbit) {
    cancelAnimationFrame(stage.returnFrame);
    Object.assign($('goban') ? opt : menuView, stage.orbit);
    stage.orbit = null;
    stage.orbitFit = null;
  }
  const el = $('goban');
  if (el) {
    el.orbitSpan = null;
    if (el.scorePitch != null) opt.pitch = el.scorePitch;
    delete el.scorePitch;
  }
  glide($('still') ? menuView : opt, 0, 29, 375, true);
}

// Review owns one timer. It never asks the engine for invented plies:
// an episode uses the recorded board, the move and a known alternative.
const film = { timer: 0, frames: null, index: 0, playing: false, returnTo: null };
function highlights() {
  return swings(analysis.rows)
    .sort((a, b) => b.swing - a.swing)
    .slice(0, 3)
    .sort((a, b) => a.i - b.i);
}
function reelHead() {
  return '<div class="transport"><button data-do="reel" id="playRecord"></button><button data-do="episodes" id="episodes"></button></div>';
}
function reflectReel() {
  if (!$('playRecord') || !analysis || branch) return;
  const player = $('playRecord'),
    episodes = $('episodes'),
    still = film.frames?.[film.index];
  const events = film.frames ? film.frames.filter((f) => f.phase === 'move') : highlights();
  player.dataset.playing = String(film.playing);
  player.setAttribute(
    'aria-label',
    film.playing ? 'Приостановить показ' : still ? 'Продолжить показ моментов' : 'Воспроизвести партию',
  );
  player.setAttribute('aria-pressed', String(film.playing));
  player.disabled = !game.moves.length;
  const label = still ? '×  ' + still.n + ' / ' + events.length : 'Моменты';
  episodes.hidden = events.length === 0;
  if (episodes.textContent !== label) episodes.textContent = label;
  episodes.disabled = !events.length;
  episodes.title = still
    ? 'Завершить показ моментов'
    : events.length
      ? 'Показать переломные ходы'
      : 'В оценённых ходах пока нет резких перемен';
  episodes.setAttribute('aria-label', episodes.title);
  episodes.setAttribute('aria-pressed', String(!!still));
  const h = root.querySelector('aside h2');
  const text = still
    ? (still.phase === 'best' ? 'Вариант ' : still.phase === 'before' ? 'До хода ' : 'Ход ') + (still.i + 1)
    : 'Ход ' + replay + ' / ' + game.moves.length;
  if (h.textContent !== text) h.textContent = text;
  const rail = $('brassRail');
  if (rail) {
    const n = game.moves.length || 1;
    rail.style.setProperty('--ply', (100 * replay) / n + '%');
    const marks = events.map((e) => '<i style="left:' + (100 * (e.i + 1)) / n + '%"></i>').join('');
    if (rail.dataset.marks !== marks) {
      rail.innerHTML = marks;
      rail.dataset.marks = marks;
    }
  }
  root.classList.toggle('beforeMoment', still?.phase === 'before');
}
function haltReel(exit = false) {
  clearTimeout(film.timer);
  film.playing = false;
  if (exit) film.frames = null;
  reflectReel();
}
function advanceRecord(first = false) {
  if (!film.playing || document.hidden || sheet.open || !analysis || branch || replay == null)
    return haltReel();
  let end = false,
    wait = 1220,
    soundMove;
  compare = false;
  if (film.frames) {
    if (!first) film.index++;
    const f = film.frames[film.index];
    replay = f.phase === 'before' ? f.i : f.i + 1;
    compare = f.phase === 'best';
    if (f.phase === 'move') soundMove = game.moves[f.i];
    wait = { before: 1350, move: 2400, best: 2800 }[f.phase];
    end = film.index === film.frames.length - 1;
  } else {
    replay = first && replay === game.moves.length ? 0 : Math.min(replay + 1, game.moves.length);
    soundMove = game.moves[replay - 1];
    if (soundMove?.captured?.length) wait = 1820;
    end = replay === game.moves.length;
  }
  if (end) film.playing = false;
  render();
  if (soundMove) fx(soundMove.pass ? 'pass' : soundMove.color, soundMove, 0.085, 0.38);
  if (!end) film.timer = setTimeout(() => advanceRecord(false), wait);
}
function toggleReel(episodes) {
  if (!analysis || branch || replay === null) return;
  if (!episodes && film.playing) return haltReel();
  stopLine();
  haltReel();
  if (episodes) {
    if (film.frames) {
      film.frames = null;
      replay = film.returnTo;
      compare = false;
      render();
      return;
    }
    const events = highlights();
    if (!events.length) return;
    film.frames = events.flatMap(({ i, r }, index) => {
      const same = r.actual.pass ? r.best.pass : r.best.x === r.actual.x && r.best.y === r.actual.y;
      return (same ? ['before', 'move'] : ['before', 'move', 'best']).map((phase) => ({
        i,
        phase,
        n: index + 1,
      }));
    });
    film.returnTo = replay;
    film.index = 0;
  }
  film.playing = true;
  if (film.frames && !episodes && film.index < film.frames.length - 1) {
    reflectReel();
    film.timer = setTimeout(() => advanceRecord(false), 750);
  } else {
    film.index = 0;
    advanceRecord(true);
  }
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) haltReel();
});
window.addEventListener('pagehide', () => haltReel());
document.addEventListener(
  'pointerdown',
  (e) => {
    if (film.playing && !e.target.closest?.('[data-do="reel"],[data-do="episodes"]')) haltReel();
  },
  true,
);
document.addEventListener('keydown', (e) => {
  if (replay === null || sheet.open || branch || !analysis) return;
  if (e.key === 'Escape' && film.frames) {
    toggleReel(true);
    return;
  }
  if (film.playing && !e.target.closest?.('[data-do="reel"],[data-do="episodes"]')) haltReel();
});

function graph() {
  const n = game.moves.length;
  return (
    '<div class="timeline"><div id="plot">' +
    analysis.chart() +
    '</div><div id="brassRail" aria-hidden="true"></div><i id="needle" style="left:' +
    (100 * replay) / (n || 1) +
    '%"></i><input type="range" aria-label="Номер хода" min="0" id="ply" max="' +
    n +
    '" value="' +
    replay +
    '"></div>'
  );
}
function render() {
  releaseComparison();
  unzoom();
  const g = plan || game,
    online = mode === 'online',
    n = g.size,
    playing = !!plan || g.phase === 'playing',
    counting = !plan && g.phase === 'scoring';
  const blocked = locked || offline || !!task || (!plan && me && me !== g.turn) || failed;
  let title,
    info = '',
    controls = '';
  const taken = g.moves.at(-1)?.captured?.length;
  const plaque = replay === null && !playing && !offline;
  const totals =
    replay === null && !playing && (counting || g.result?.black != null) ? Go.scoreGame(g) : null;
  const score = () =>
    '<span class="sum">' +
    disk(1) +
    '<b id="sum1">' +
    totals.black +
    '</b></span><i>·</i><span class="sum">' +
    disk(2) +
    '<b id="sum2">' +
    decimal(totals.white) +
    '</b></span>';
  if (replay !== null) {
    analysis.select(replay);
    title = 'Ход ' + replay + ' / ' + g.moves.length;
    controls =
      '<div class="turnKeys">' +
      btn('prev', '‹ Назад', '', !replay) +
      btn('next', 'Далее ›', '', replay === g.moves.length) +
      btn('line-open', 'Варианты', 'seeLine', !analysis.rows[replay - 1]) +
      '<button class="export" data-do="sgf" aria-label="Скачать SGF" title="Скачать SGF"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg></button></div>';
  } else if (plan && !offline) {
    const steps = g.moves.length - game.moves.length;
    const over = g.phase === 'scoring';
    title = 'План · ' + (over ? 'Два паса' : Go.colorName(g.turn));
    controls =
      (ghost
        ? btn('place', 'План ' + letters[slot] + ' · ' + pointName(n, ghost.x, ghost.y), 'primary')
        : btn('plan-exit', 'К партии' + (steps ? ' · +' + steps : ''), 'primary')) +
      '<div>' +
      (ghost
        ? btn('clear', 'Снять выбор')
        : btn('undo', 'Назад', '', !steps) + btn('pass', 'Пас', '', over)) +
      (ghost ? btn('plan-exit', 'К партии') : btn('plan-reset', 'Сначала', '', !steps)) +
      '</div>';
  } else if (playing) {
    title = offline
      ? 'Нет связи'
      : locked
        ? 'Отправка…'
        : failed
          ? 'Расчёт прерван'
          : task
            ? botTurn()
              ? 'KataGo думает…'
              : 'Ищу ход…'
            : me
              ? g.turn === me
                ? 'Ваш ход'
                : 'Ход соперника'
              : 'Ходят ' + Go.colorName(g.turn).toLowerCase();
    info =
      'Ход ' +
      (g.moves.length + 1) +
      ' · ' +
      (g.passes
        ? 'Пас соперника'
        : taken
          ? 'Снято камней: ' + taken
          : n + ' × ' + n + ' · коми ' + decimal(g.komi));
    if (offline) info = 'Восстанавливаем соединение…';
    else if (failed) info = failureText + ' · ход ' + (g.moves.length + 1);
    controls =
      (failed
        ? btn('retry', 'Повторить расчёт', 'primary')
        : ghost
          ? btn('place', 'Поставить · ' + pointName(n, ghost.x, ghost.y), 'primary', blocked)
          : btn('pass', 'Пас', 'primary', blocked)) +
      '<div>' +
      (ghost
        ? btn('clear', 'Снять выбор')
        : online
          ? ''
          : btn('undo', 'Отменить', '', g.moves.length <= (me && me !== (g.handicap ? 2 : 1) ? 1 : 0)) +
            (failed
              ? btn('reserve', 'Запасной ход')
              : mode === 'bot'
                ? btn('hint', 'Совет', '', blocked)
                : '')) +
      btn('resign', 'Сдаться', '', locked || offline) +
      '</div>';
  } else if (counting) {
    title = score();
    info = 'Касанием отметьте мёртвые группы';
    const voted = online && room.votes.includes(me);
    controls =
      btn('accept', voted ? 'Ждём соперника' : 'Принять счёт', 'primary', voted || locked || offline) +
      btn('resume', 'Продолжить игру', '', locked || offline);
  } else {
    const victor = g.result.winner === 1 ? 'Победа чёрных' : 'Победа белых';
    title = totals ? score() : victor;
    info = g.result.timeout
      ? 'Время истекло'
      : g.result.resigned
        ? 'Соперник сдался'
        : victor + ' · +' + decimal(g.result.margin);
    controls =
      (g.moves.length || online
        ? btn('review', 'Разобрать партию', 'primary')
        : btn('home', 'В меню', 'primary')) +
      '<div>' +
      btn('outcome', 'Итоги') +
      btn(online ? 'home' : 'start', online ? 'В меню' : 'Ещё раз') +
      '</div>';
  }
  if (branch) {
    title = 'Варианты · ход ' + replay;
    controls = '';
  }
  const prior = $('goban');
  const lastView = prior?.snapshot;
  const entering = !lastView;
  const previousTitle = root.querySelector('aside h2')?.textContent;
  const previousAction = root.querySelector('.controls button')?.dataset.do;
  stageObserver.disconnect();
  const live = replay === null;
  const differentScene = !!$('still') || (!!lastView && (lastView.reviewPly === null) !== live);
  const variantChange = !live && root.classList.contains('variants') !== !!branch;
  const joined = !!(startFlight && $('still') && renderer3d?.begin(g.size));
  if (differentScene && !joined) changeScene();
  if (live && !plaque) leaveBanner(root.querySelector('.scorePlate'));
  const headerBefore = live && !differentScene && measureHeader(root.querySelector('header'));
  root.className = live
    ? playing && !failed && !offline
      ? 'play live'
      : 'play live notice'
    : branch
      ? 'play studying variants'
      : 'play studying';
  root.innerHTML =
    '<header>' +
    cameraHeader() +
    '</header>' +
    clockFace() +
    (replay !== null ? '' : '<div class="players">' + player(1) + player(2) + '</div>') +
    '<canvas id="goban" tabindex="0" aria-label="Доска го. Стрелки для выбора, Enter для хода"></canvas><aside>' +
    '<section aria-live="polite"><h2>' +
    title +
    '</h2>' +
    (analysis && !branch ? reelHead() : '') +
    '<small>' +
    info +
    '</small></section>' +
    (branch
      ? lineUI()
      : analysis
        ? '<div class="history"><div class="balance"><span><i class="disk c1"></i><b id="blackOdds"></b></span><span><i class="disk c2"></i><b id="whiteOdds"></b></span></div>' +
          graph() +
          '</div><div id="eval">' +
          analysis.panel(replay, compare) +
          '</div>'
        : '') +
    '<div class="controls">' +
    controls +
    '</div></aside>';
  if (plaque) {
    const panel = root.querySelector('aside section');
    panel.className = 'scorePlate';
    if (g.result) panel.dataset.winner = g.result.winner;
    panel.dataset.finish = [1, 2, 4, 5, 6].includes(opt.theme) ? 'wood' : 'slate';
    if (totals) {
      panel.setAttribute('aria-live', 'off');
      panel
        .querySelector('h2')
        .setAttribute('aria-label', 'Чёрные ' + totals.black + ', белые ' + totals.white);
    }
  }
  if (live && playing && !failed && !offline) {
    const main = root.querySelector('.controls>.primary');
    if (!plan && (task || locked || (me && g.turn !== me))) main.textContent = title;
    main.insertAdjacentHTML('afterbegin', disk(g.turn));
    main.title = title;
    if (!plan && g.passes && !task && !ghost && !locked && (!me || g.turn === me))
      main.replaceChildren(main.firstChild, document.createTextNode('Пас и подсчёт'));
  }
  wake();
  const scoring = counting && !lastView?.counting && replay === null;
  if (live) {
    const board = $('goban');
    if (startFlight) {
      board.openingAt = performance.now();
      board.joined = joined;
      board.opened = new Promise((resolve) => {
        board.arrived = resolve;
      });
      if (joined) fx('drawer', null, 0, 0.52);
    } else if (playing && prior?.openingAt != null) {
      board.openingAt = prior.openingAt;
      board.joined = prior.joined;
      board.docked = prior.docked;
      board.opened = prior.opened;
      board.arrived = prior.arrived;
    }
    const kind = g.result ? 'end' : totals ? 'count' : root.classList.contains('notice') ? 'notice' : 'play';
    startLayout(
      board,
      prior,
      kind,
      g.result ? Math.min(opt.pitch, 16) : totals ? Math.min(opt.pitch, 9) : undefined,
      animate(),
    );
    if (scoring && animate()) board.countTime = 0;
    if (plaque && g.result && lastView && !lastView.finished && animate()) board.victory = performance.now();
    if (animate() && prior?.markers && !scoring && g.size * g.size === prior.markers.radii.length) {
      board.markerChange = { start: performance.now(), from: prior.markers };
    }
  }
  if (entering) music();
  root.querySelector('.reset').setAttribute('aria-label', 'Сбросить ракурс');
  // A WebGL flight paints its own first frame synchronously. Drawing
  // the destination before that would submit the same scene up to three
  // times and briefly put an airborne stone at its final intersection.
  if (!live && renderer3d && animate() && (entering || differentScene))
    root.querySelector('aside').arriving = performance.now();
  const changed = g.moves.length !== render.last;
  const placing = g.lastMove && !g.lastMove.pass && changed && g.moves.length > render.last;
  const flight = animate() && live && playing && (placing || ghost);
  if (!flight || !document.documentElement.classList.contains('glTable')) draw();
  // Compiling materials for the first game is outside the camera timeline.
  if (startFlight && $('goban').openingAt != null) $('goban').openingAt = performance.now();
  publish();
  const el = $('goban');

  if (ghost && !ghost.drag) ghost.from = lastView?.target;

  const position = currentPosition();
  el.snapshot = {
    target: ghost ? { x: ghost.x, y: ghost.y } : null,
    position: position.board.slice(),
    reviewPly: replay,
    finished: !!g.result,
    counting,
    get pitch() {
      return el.scorePitch ?? opt.pitch;
    },
  };
  const rewinding =
    lastView &&
    (branch ||
      (replay !== null && lastView.reviewPly !== null && replay !== lastView.reviewPly) ||
      (replay === null && g.moves.length < render.last));
  if (differentScene && !joined) {
    enter(root.querySelector('header'), -5, 50);
    if (live) enter(root.querySelector('.players'), 0, 65);
  } else if (live && !joined) moveHeader(headerBefore, root.querySelector('header'));
  if (!live && !root.querySelector('aside').arriving && (entering || differentScene || variantChange))
    enter(root.querySelector(branch ? '.lineCompare' : 'aside'), 0, 0);
  else if (
    live &&
    root.classList.contains('notice') &&
    !el.scoreLayout &&
    (!plaque || !el.shift) &&
    !prior?.pose?.banner
  )
    enter(root.querySelector('aside section'), -10, el.shift ? 220 : 0);
  else if (!live && previousTitle !== root.querySelector('aside h2').textContent)
    enter(root.querySelector('aside section'), 2);
  if (live && !renderer3d && previousAction !== root.querySelector('.controls button')?.dataset.do)
    enter(root.querySelector('.controls'), 0);
  if (analysis && !branch) readChance();
  el.updatePile = () => {
    if (renderer3d && el.isConnected && replay === null && !el.dropping) draw();
  };
  if (replay === null) {
    el.reaching = animate() && placing && !lastView?.target;
    syncBowls(plan ? 'plan-' + moveId : moveId, g, opt, animate(), fx, draw, el.reaching ? 282 : 120);
    if (renderer3d && changed && !flight) draw();
  }
  if (flight || (animate() && (scoring || rewinding))) {
    const selection = ghost;
    el.takeBack = !!(
      rewinding &&
      live &&
      !plan &&
      lastView?.reviewPly === null &&
      g.moves.length < render.last
    );
    const duration = el.takeBack
      ? 480
      : rewinding
        ? 205
        : scoring
          ? 3200
          : selection
            ? 295
            : el.reaching
              ? 440
              : 355;
    const started = performance.now();
    const settlingPly = replay;
    function settle(time) {
      el.dropping = false;
      if (replay !== settlingPly || !el.isConnected || ghost !== selection) return;
      if (el.classList.contains('turning') && !scoring) return;
      const t = animate() ? Math.max(0, Math.min(1, (time - started) / duration)) : 1;
      if (scoring) {
        el.countTime = t;
        const counted = tally(totals, t);
        const note = root.querySelector('.scorePlate small');
        const message = t < 0.88 ? 'Камни и территория' : t < 1 ? 'Коми белых +' + decimal(g.komi) : info;
        if (note && note.textContent !== message) note.textContent = message;
        for (const [id, value] of [
          ['sum1', counted.black],
          ['sum2', counted.white],
        ]) {
          const node = $(id);
          if (node && node.textContent !== decimal(value)) node.textContent = decimal(value);
        }
      }
      paint(
        el,
        position,
        scene(el, opt),
        selection,
        scoring,
        scoring ? 1 : t,
        rewinding ? lastView.position : null,
      );
      if (t < 1) {
        el.dropping = true;
        requestAnimationFrame(settle);
      }
    }
    settle(started);
  }
  render.last = g.moves.length;
  function select(p, aimed = false, cautious = false) {
    if (zoom.k > 1 && p) {
      unzoom();
      redraw();
    }
    if (!p) return;
    if (branch) return;
    if (analysis) {
      const row = analysis.rows[replay - 1];
      const other = compare ? row?.actual : row?.best;
      if (
        other &&
        (row.actual.x !== row.best.x || row.actual.y !== row.best.y) &&
        other.x === p.x &&
        other.y === p.y
      ) {
        compare = !compare;
        render();
      }
      return;
    }
    if (locked || offline) return;
    if (counting) {
      if (g.board[p.y * n + p.x]) act('mark', p);
      return;
    }
    if (!playing || blocked) return;
    const check = Go.inspectMove(g, p.x, p.y);
    if (!check.legal) {
      toast(check.reason);
      fx('bad');
      draw();
      return;
    }
    if (opt.confirm || cautious) {
      if (aimed) el.snapshot.target = p;
      ghost = p;
      render();
    } else act('place', p);
  }

  attachBoard(el, select, n);
  el.onkeydown = (e) => {
    if (e.shiftKey && e.key.startsWith('Arrow')) {
      e.preventDefault();
      opt.yaw = (opt.yaw + 360 + 5 * ((e.key === 'ArrowLeft') - (e.key === 'ArrowRight'))) % 360;
      opt.pitch = Math.max(
        0,
        Math.min(41, opt.pitch + 3 * ((e.key === 'ArrowUp') - (e.key === 'ArrowDown'))),
      );
      redraw();
      persist();
      return;
    }
    if (!playing || blocked || replay !== null) return;
    if (e.key === 'Enter' && ghost) {
      root.querySelector('[data-do=place]')?.click();
      return;
    }
    if (!e.key.startsWith('Arrow')) return;
    e.preventDefault();
    const { x, y } = ghost || { x: n >> 1, y: n >> 1 },
      clamp = (v) => Math.max(0, Math.min(n - 1, v));
    ghost = {
      x: clamp(x + (e.key === 'ArrowRight') - (e.key === 'ArrowLeft')),
      y: clamp(y + (e.key === 'ArrowDown') - (e.key === 'ArrowUp')),
    };
    render();
    $('goban').focus();
  };
  const slider = $('ply');
  if (slider) {
    slider.oninput = () => {
      haltReel(true);
      releaseComparison();
      compare = false;
      stopLine();
      replay = Number(slider.value);
      analysis.select(replay);
      $('needle').style.left = (100 * replay) / (g.moves.length || 1) + '%';
      root.querySelector('aside h2').textContent = 'Ход ' + replay + ' / ' + g.moves.length;
      root.querySelector('[data-do=prev]').disabled = !replay;
      root.querySelector('[data-do=next]').disabled = replay === g.moves.length;
      el.snapshot.position = Go.boardAt(g, replay);
      el.snapshot.reviewPly = replay;
      updateStudy();
      publish();
      redraw();
    };
    slider.onchange = slider.oninput;
    // A native thumb has an inset track and the projected paper is a
    // trapezoid. Measure the two sides at the finger's height instead.
    // Keep the range for keyboard and accessibility actions.
    const track = slider.parentElement;
    const corners = [
      [0, 0],
      [100, 0],
      [0, 100],
      [100, 100],
    ].map(([left, top]) => {
      const mark = document.createElement('i');
      mark.className = 'paperEdge';
      mark.style.left = left + '%';
      mark.style.top = top + '%';
      mark.setAttribute('aria-hidden', 'true');
      track.append(mark);
      return mark;
    });
    let drag;
    const seek = (e, first = false) => {
      let value;
      if (first) {
        const index = [...$('brassRail').children].findIndex((m) => {
          const r = m.getBoundingClientRect();
          return (
            Math.abs(e.clientX - r.x - r.width / 2) <= 8 && Math.abs(e.clientY - r.y - r.height / 2) <= 12
          );
        });
        if (index >= 0) {
          const list = film.frames ? film.frames.filter((f) => f.phase === 'move') : highlights();
          if (list[index]) {
            value = list[index].i + 1;
            fx('latch', slider, 0, 0.32);
          }
        }
      }
      if (value == null) {
        const [a, b, c, d] = corners.map((m) => m.getBoundingClientRect());
        const at = (p, q) => p.x + ((q.x - p.x) * (e.clientY - p.y)) / (q.y - p.y || 1);
        const left = at(a, c),
          right = at(b, d);
        if (right <= left) return;
        value = Math.round(g.moves.length * Math.min(1, Math.max(0, (e.clientX - left) / (right - left))));
      }
      if (first || value !== replay) {
        slider.value = String(value);
        slider.oninput();
      }
    };
    track.onpointerdown = (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      e.preventDefault();
      track.setPointerCapture(e.pointerId);
      drag = { id: e.pointerId, x: e.clientX, moved: false };
      if (e.pointerType === 'mouse') slider.focus({ preventScroll: true });
      seek(e, true);
    };
    track.onpointermove = (e) => {
      if (e.pointerId !== drag?.id || (!drag.moved && Math.abs(e.clientX - drag.x) < 3)) return;
      drag.moved = true;
      seek(e);
    };
    track.onpointerup =
      track.onpointercancel =
      track.onlostpointercapture =
        (e) => {
          if (drag?.id === e.pointerId) drag = null;
        };
  }
}
let code = new URLSearchParams(location.search).get('room') || '';
function client() {
  return new PocketNet({
    serverUrl: location.origin + '/pocketnet',
    name: 'Игрок',
    storage: {
      getItem: () => sessionStorage.getItem(key + ':net'),
      setItem: (_, v) => sessionStorage.setItem(key + ':net', v),
    },
  });
}
// The online room uses the same tray and camera as local and bot games.
// Keep the real input in the projected face for native paste, caret and IME.
function invitation(page, title, height, controls, mount) {
  const tray = $('tray');
  if (!tray) return;
  exchange((target) => {
    target.main ??= target.innerHTML;
    target.dataset.match = 'online';
    target.setAttribute('aria-label', title);
    target.innerHTML =
      '<section id="matchCase" data-room="' +
      page +
      '" data-height="' +
      height +
      '" style="aspect-ratio:400/' +
      height +
      '"><div class="caseHead">' +
      btn('case-back', '‹ Назад') +
      '<strong>' +
      title +
      '</strong></div>' +
      controls +
      '</section>';
    mount?.(target);
  }, tray.dataset.match === 'online');
}
function lobby(error = '') {
  const saved = client().roomId;
  invitation(
    'lobby',
    'Онлайн',
    saved ? 380 : 314,
    sizeRail() +
      btn('create', disk(1) + 'Создать комнату', 'roomKey create') +
      '<div class="invitationNote"><span>По приглашению</span><span role="alert" id="codeError"></span></div>' +
      '<input id="code" aria-label="Код комнаты" aria-describedby="codeError" maxlength="36" placeholder="Код комнаты" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go">' +
      btn('join', disk(2) + 'Войти', 'roomKey joinRoom') +
      (saved ? btn('return', 'Вернуться', 'roomKey resumeRoom') : ''),
    (tray) => {
      bindSizeRail(tray);
      const field = $('code'),
        warning = $('codeError');
      if (saved) tray.querySelector('.resumeRoom').textContent += ' · ' + saved.slice(0, 8).toUpperCase();
      // Keep the keyboard and the target in place until a tap is complete.
      tray.querySelector('.joinRoom').onpointerdown = (e) => {
        if (document.activeElement === field && e.isPrimary && e.button === 0) e.preventDefault();
      };
      warning.textContent = error;
      field.value = code;
      field.onfocus = field.onblur = redraw;
      field.oninput = () => {
        code = field.value;
        field.removeAttribute('aria-invalid');
        if (warning.textContent) {
          warning.textContent = '';
          redraw();
        }
      };
      field.onkeydown = (e) => {
        if (e.key === 'Enter' && !e.isComposing) {
          e.preventDefault();
          tray.querySelector('[data-do="join"]').click();
        }
      };
    },
  );
}
function connecting(label) {
  invitation(
    'connecting',
    'Онлайн',
    210,
    '<div class="roomMessage" role="status">' + disk(1) + disk(2) + '<p>' + label + '</p></div>',
  );
}
function waiting(short) {
  invitation(
    'ticket',
    'Ждём соперника',
    248,
    '<p class="roomCaption">Передайте код второму игроку</p><output class="roomCode" data-selectable aria-label="Код комнаты"></output>' +
      btn('copy', 'Копировать код', 'roomKey copy'),
    (tray) => (tray.querySelector('.roomCode').textContent = short),
  );
}
function networkError(message) {
  disconnect(false);
  if (game || !$('tray')) home();
  lobby(message);
}
async function connect(op) {
  const target = code.trim();
  disconnect(false);
  const c = (net = client());
  if (op !== 'return') c.roomId = null;
  connecting('Соединение с PocketNet…');
  timer = setTimeout(() => {
    if (net === c) networkError('Нет ответа от сервера');
  }, 15000);
  function sync(state) {
    if (net !== c) return;
    clearTimeout(timer);
    offline = locked = false;
    const old = room;
    room = state;
    me = state.seats.indexOf(uid) + 1;
    if (state.phase === 'lobby') {
      const short = c.roomId.slice(0, 8).toUpperCase();
      waiting(short);
      return;
    }
    if (!game || state.phase !== old?.phase) sheet.close();
    const fresh = state.game.moves.length > (old?.game.moves.length ?? Infinity);
    if (state.rev !== old?.rev) {
      lines = [[], [], []];
      slot = 0;
    }
    game = Go.hydrateGame(state.game);
    game.hashes = state.game.hashes;
    moveId = c.roomId;
    const m = game.moves.at(-1);
    commit(fresh ? (m.pass ? 'pass' : m.captured?.length ? 'take' : m.color) : null);
  }
  c.on('connected', (e) => {
    uid = e.player.id;
  });
  c.on('room_joined', (e) => {
    if (e.gameId === 'shio-go') sync(e.state);
    else if (net === c) {
      disconnect(true);
      networkError('Это комната другой игры');
    }
  });
  c.on('game_event', (e) => {
    if (e.event.type === 'state') sync(e.event.payload);
  });
  c.on('disconnected', () => {
    if (net === c) {
      offline = true;
      if (game) {
        if (plan) {
          plan = null;
          ghost = null;
        }
        render();
      } else connecting('Восстанавливаем соединение…');
    }
  });
  c.on('room_closed', () => {
    if (net === c) networkError('Комната закрыта');
  });
  c.on('error', (e) => {
    if (net === c)
      networkError(
        e.code === 'room_full'
          ? 'Комната занята'
          : e.code === 'room_not_found'
            ? 'Комната не найдена'
            : 'Ошибка PocketNet. Попробуйте снова.',
      );
  });
  try {
    await c.connect();
    if (net !== c) {
      c.close();
      return;
    }
    if (op === 'create') c.createRoom('shio-go', { size: opt.size });
    if (op === 'join') c.joinRoom(target.toLowerCase());
  } catch {
    if (net === c) networkError('Не удалось подключиться к PocketNet');
  }
}
let heldComparison = false,
  mapRequest;
const releaseComparison = installHold(
  root,
  (key) => {
    if (!analysis || branch || !replay) return;
    haltReel(true);
    const state = { was: compare, key, index: replay, owner: analysis };
    heldComparison = true;
    compare = !compare;
    const row = analysis.rows[replay - 1];
    key.setAttribute('aria-pressed', String(compare));
    root.querySelector('.moveView').classList.add('heldComparison');
    key.dataset.caption = compare ? 'Вариант' : 'В партии';
    redraw();
    preparePreview(row);
    return state;
  },
  ({ was, key, index, owner }) => {
    heldComparison = false;
    if (analysis !== owner || index !== replay) return;
    compare = was;
    key.setAttribute('aria-pressed', String(was));
    delete key.dataset.caption;
    root.querySelector('.moveView')?.classList.remove('heldComparison');
    redraw();
    setTimeout(() => {
      if (owner === analysis && !heldComparison) updateStudy();
    }, 70);
  },
);
// Positions are cheap to recompute on demand. Keep arrays out of the save file.
function preparePreview(row) {
  if (
    !row ||
    row.beforeMap ||
    !replay ||
    branch ||
    (!compare && !mapOn && !heldComparison) ||
    mapRequest?.row === row
  )
    return;
  mapRequest?.controller.abort();
  const controller = new AbortController(),
    index = replay,
    owner = analysis;
  const req = (mapRequest = { row, controller });
  evaluatePly(beforePly(game, index - 1), game.moves[index - 1], controller.signal)
    .then((fresh) => {
      if (controller.signal.aborted || owner !== analysis) return;
      if (
        fresh.best.x === row.best.x &&
        fresh.best.y === row.best.y &&
        !!fresh.best.pass === !!row.best.pass
      ) {
        row.beforeMap = fresh.beforeMap;
        row.bestMap = fresh.bestMap;
        row.playedMap = fresh.playedMap;
      }
      if (index === replay) redraw();
    })
    .catch(() => {
      if (!controller.signal.aborted && owner === analysis && replay === index)
        toast('Карта территории недоступна');
    })
    .finally(() => {
      if (mapRequest === req) mapRequest = null;
    });
}
function forecast(row) {
  if (!row || !row.beforeMap || branch || (!mapOn && !compare && !heldComparison)) return null;
  return difference(row.beforeMap, compare ? row.bestMap : row.playedMap);
}

function readChance() {
  reflectReel();
  preparePreview(analysis.rows[replay - 1]);
  root.querySelector('[data-do=line-open]').disabled = !analysis.rows[replay - 1];
  const r = analysis.rows[Math.max(0, replay - 1)];
  const v = replay ? r?.after : r?.before;
  const black = r ? Math.round(10 * (r.color === 1 ? v : 100 - v)) : null;
  const pct = (t) => (t / 10).toFixed(1).replace('.', ',') + '%';
  $('blackOdds').textContent = r ? pct(black) : '…';
  $('whiteOdds').textContent = r ? pct(1000 - black) : '…';
  $('needle').hidden = !r;
  if (r) $('needle').style.top = black / 10 + '%';
  $('ply').setAttribute(
    'aria-valuetext',
    'Ход ' +
      replay +
      (r ? ', чёрные ' + pct(black) + ', белые ' + pct(1000 - black) : ', ' + analysis.status),
  );
}
function updateStudy(completed) {
  if (
    completed &&
    (root.querySelector('#eval button:active') ||
      (sheet.open && $('report') && sheet.querySelector(':active')))
  ) {
    setTimeout(() => updateStudy(completed), 250);
    return;
  }
  if (!analysis) return;
  if (
    analysis.error ||
    (completed && (analysis.count() % 5 === 0 || analysis.count() === analysis.rows.length))
  )
    register();
  if ($('plot')) {
    if (completed) $('plot').innerHTML = analysis.chart();
    readChance();
    if (completed === replay) redraw();
  }
  if ($('eval') && !heldComparison) {
    const panel = analysis.panel(replay, compare);
    if ($('eval').innerHTML !== panel) $('eval').innerHTML = panel;
  }
  if (sheet.open && $('report')) {
    const report = $('report');
    const focused = report.contains(document.activeElement) ? document.activeElement : null;
    const scroll = report.scrollTop,
      open = sheet.querySelector('details')?.open;
    report.innerHTML = analysis.report();
    if (open) sheet.querySelector('details').open = true;
    if (focused) {
      const key = focused.dataset.do;
      const next = key ? report.querySelector('[data-do="' + key + '"]') : report.querySelector('summary');
      next?.focus({ preventScroll: true });
    }
    report.scrollTop = scroll;
  }
}
let branch = null,
  branchTimer,
  lineRequest;
function stopLine() {
  clearTimeout(branchTimer);
  lineRequest?.abort();
  lineRequest = null;
  if (branch) branch.playing = false;
}
function exitLine() {
  stopLine();
  branch = null;
}
function branchPosition() {
  const alt = beforePly(game, replay - 1);
  for (const step of branch.moves.slice(0, branch.step)) {
    if (step.pass) Go.passTurn(alt);
    else Go.playMove(alt, step.x, step.y);
  }
  return alt;
}
function lineUI() {
  const { row, kind, step, moves, playing } = branch;
  const same = row.actual.pass ? row.best.pass : row.actual.x === row.best.x && row.actual.y === row.best.y;
  const name = (m) => (m.pass ? 'Пас' : pointName(game.size, m.x, m.y));
  function tab(key, label, m, chance) {
    const percent = chance.toFixed(1).replace('.', ',') + '%';
    return (
      '<button data-do="line-side:' +
      key +
      '" aria-pressed="' +
      (kind === key) +
      '"><span>' +
      label +
      ' · ' +
      name(m) +
      '</span><b>' +
      percent +
      '</b></button>'
    );
  }
  const tabs = same
    ? tab('best', 'Лучший ход', row.best, row.bestForecast)
    : tab('played', 'Сыграно', row.actual, row.playedForecast) +
      tab('best', 'Лучший', row.best, row.bestForecast);
  const nodes = moves
    .map((m, j) => {
      const side = j % 2 ? 3 - row.color : row.color;
      return (
        '<button data-do="line-at:' +
        (j + 1) +
        '" aria-pressed="' +
        (step === j + 1) +
        '" aria-label="' +
        (j + 1) +
        '. ' +
        Go.colorName(side) +
        ' · ' +
        name(m) +
        '"><i class="disk c' +
        side +
        '">' +
        (j + 1) +
        '</i>' +
        name(m) +
        '</button>'
      );
    })
    .join('');
  const end = step === moves.length;
  const label = playing ? 'Пауза' : end ? 'Повторить' : 'Воспроизвести';
  const icon = playing
    ? '<path d="M8 6v12m8-12v12" stroke-width="3"/>'
    : end
      ? '<path d="M4 10a8 8 0 1 1 1 6M4 4v6h6"/>'
      : '<path d="M8 5v14l11-7z" fill="currentColor"/>';
  return (
    '<div class="lineCompare"><div class="lineHead"><button data-do="line-close" aria-label="Вернуться к разбору"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 5l-7 7 7 7"/></svg>Разбор</button><strong>Ход ' +
    replay +
    ' из ' +
    game.moves.length +
    '</strong></div>' +
    '<div class="lineLabel">Шанс победы ' +
    (row.color === 1 ? 'чёрных' : 'белых') +
    (row.playedLine.length > 1 && row.bestLine.length > 1 ? ' после ответа' : '') +
    '</div>' +
    '<div class="lineTabs">' +
    tabs +
    '</div><div class="lineSteps"><button data-do="line-play" aria-label="' +
    label +
    '" title="' +
    label +
    '"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">' +
    icon +
    '</svg></button>' +
    nodes +
    '</div></div>'
  );
}
function stepLine(step, play) {
  stopLine();
  branch.step = step;
  branch.playing = play && step < branch.moves.length;
  render();
  if (step) fx(branch.moves[step - 1].pass ? 'pass' : step % 2 ? branch.row.color : 3 - branch.row.color);
  if (branch.playing) branchTimer = setTimeout(() => stepLine(step + 1, true), step ? 1280 : 620);
}
function pickLine(row, kind) {
  if (row.actual.pass ? row.best.pass : row.actual.x === row.best.x && row.actual.y === row.best.y)
    kind = 'best';
  branch = { row, kind, moves: kind === 'best' ? row.bestLine : row.playedLine };
  stepLine(0, animate());
}
async function openLine() {
  const r = analysis?.rows[replay - 1];
  if (!r || lineRequest) return;
  if (r.bestLine) return pickLine(r, 'best');
  // Older archives contain the summary only. Re-evaluate this one position on demand.
  const req = (lineRequest = new AbortController()),
    index = replay,
    owner = analysis;
  toast('KataGo рассчитывает варианты…');
  try {
    const row = await evaluatePly(beforePly(game, index - 1), game.moves[index - 1], req.signal);
    if (!req.signal.aborted && owner === analysis && index === replay && !sheet.open) {
      $('toast')?.remove();
      pickLine(row, 'best');
    }
  } catch {
    if (!req.signal.aborted) toast('Не удалось рассчитать варианты. Попробуйте ещё раз.');
  } finally {
    if (lineRequest === req) lineRequest = null;
  }
}

function currentPosition() {
  if (plan) return plan;
  if (branch) return branchPosition();
  if (replay === null) return game;
  const row = analysis?.rows[replay - 1];
  if (compare && row) {
    const alt = beforePly(game, replay - 1);
    if (row.best.pass) Go.passTurn(alt);
    else Go.playMove(alt, row.best.x, row.best.y);
    return alt;
  }
  return { ...game, board: Go.boardAt(game, replay), lastMove: game.moves[replay - 1] };
}
function register() {
  if (
    recordAnalysis(
      archive.find((r) => r.id === moveId),
      analysis.rows,
    )
  )
    persist();
}
function review() {
  haltReel(true);
  mapRequest?.controller.abort();
  resetBowls();
  resetMap();
  if (net) disconnect(true);
  if (game.history.length !== game.moves.length + 1) {
    game = Go.hydrateGame(Go.serializeGame(game, false));
  }
  analysis?.pause();
  compare = false;
  analysis = study(
    game,
    updateStudy,
    restoreAnalysis(
      archive.find((r) => r.id === moveId),
      game,
    ),
  );
  register();
  replay = game.moves.length;
  travel.reset();
  sheet.close();
  render();
}
async function showFolio() {
  const date = archive.find((r) => r.id === moveId)?.date ?? Date.now();
  const title = 'Go-' + game.size + '-' + game.moves.length + '.png';
  const fromReport = sheet.open && $('report');
  const offset = fromReport ? fromReport.scrollTop : 0;
  popup(
    'Итоги партии',
    '<div class="printTray' +
      (fromReport ? ' recordLeaf' : '') +
      '"><canvas id="keepsake" role="img"></canvas><div class="folioActions">' +
      btn('save-card', 'Готовим…', 'primary', true) +
      btn('sgf', 'Скачать SGF') +
      (fromReport ? btn('report', 'К отчёту') : '') +
      '</div></div>',
  );
  if (fromReport) {
    // Carry the reading position on the return key, not in the saved game.
    const back = sheet.querySelector('[data-do="report"]');
    back.dataset.offset = offset;
    back.dataset.expanded = fromReport.querySelector('details').open;
  }
  const tile = $('keepsake'),
    saveButton = sheet.querySelector('[data-do="save-card"]');
  tile.setAttribute('aria-label', result(game) + ' · Ходов ' + game.moves.length);
  try {
    const blob = await folio(tile, game, opt, date);
    saveButton.disabled = false;
    saveButton.textContent = 'Сохранить PNG';
    saveButton.onclick = () => {
      const a = document.createElement('a');
      const url = URL.createObjectURL(blob);
      a.href = url;
      a.download = title;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    };
  } catch {
    const error = document.createElement('p');
    error.setAttribute('role', 'alert');
    error.textContent = 'Не удалось подготовить изображение. Запись партии доступна в SGF.';
    tile.replaceWith(error);
    saveButton.remove();
  }
}
function download() {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([Go.toSgf(game)], { type: 'application/x-go-sgf' }));
  a.download = 'Go-' + game.size + '-' + game.moveNumber + '.sgf';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function ask(title, action, label) {
  let note = '',
    detail = '',
    back = 'Отмена';
  if (action === 'finish') {
    const s = Go.scoreGame(game);
    const side = (color, value) =>
      '<span aria-label="' +
      Go.colorName(color) +
      ' ' +
      decimal(value) +
      '">' +
      disk(color) +
      decimal(value) +
      '</span>';
    detail = '<div class="finalPair">' + side(1, s.black) + '<em>·</em>' + side(2, s.white) + '</div>';
    note =
      mode === 'online'
        ? 'Подтвердите счёт со своей стороны.'
        : Go.colorName(s.winner) + ' +' + decimal(s.margin);
    label = 'Завершить';
    back = 'К разметке';
  } else if (action === 'give') {
    const seat = me || game.turn;
    detail = '<div class="surrender" aria-hidden="true">' + disk(seat) + disk(seat) + '</div>';
    note = 'Победа достанется ' + (seat === 1 ? 'белым' : 'чёрным') + '.';
    back = 'Продолжить';
  } else if (action === 'new') {
    note = 'Текущее сохранение будет заменено.';
    detail = '<div class="newPair" aria-hidden="true">' + disk(1) + disk(2) + '</div>';
  } else if (action === 'park') {
    note = 'Вы сможете вернуться в эту комнату через «Онлайн».';
    label = 'В меню';
    back = 'К партии';
  } else if (action === 'reserve-now') {
    note = 'Этот ход выберет упрощённый бот. На следующем ходу снова запустится KataGo.';
    label = 'Сделать ход';
  }
  const cancelKey = btn('close', back).replace('<button ', '<button autofocus ');
  popup(
    title,
    '<div class="verdict">' +
      detail +
      (note ? '<p>' + note + '</p>' : '') +
      '<div class="confirmKeys">' +
      cancelKey +
      btn(action, label, 'primary') +
      '</div></div>',
  );
}
document.addEventListener('click', async (e) => {
  const value = e.target.closest('[data-do]')?.dataset.do;
  if (!value) return;
  const [a, k, v] = value.split(':');
  if (a === 'reel' || a === 'episodes') return toggleReel(a === 'episodes');
  if (film.frames || film.playing)
    haltReel(['prev', 'next', 'jump', 'pivot', 'compare', 'line-open', 'load', 'picture'].includes(a));
  if (a === 'case-back') return backToTray();
  if (a === 'weaker' || a === 'stronger') return changeStrength(a === 'weaker' ? -1 : 1);
  if (a === 'advanced') return advanced();
  if (a === 'setup-back') return setup();
  if (a === 'standard') {
    Object.assign(opt, { color: 1, komi: -1, handicap: 0, minutes: 0, periods: 0, seconds: 30 });
    persist();
    return setup();
  }
  if (a === 'close') {
    if (travel.back()) return;
    if (net && !game) disconnect(true);
    sheet.close();
    return;
  }
  if (
    a === 'plan' &&
    !plan &&
    game?.phase === 'playing' &&
    replay === null &&
    !task &&
    !locked &&
    !offline &&
    (!me || me === game.turn)
  ) {
    switchLine(slot);
    toast('План ' + letters[slot] + ' · нажмите сверху для выбора ветки');
    return;
  }
  if (plan && a === 'branches') {
    lineShelf();
    return;
  }
  if (plan && (a === 'fork' || a === 'slot')) {
    switchLine(Number(k), a === 'fork');
    return;
  }
  if (a === 'plan-reset' || a === 'plan-exit') {
    if (plan) tryPlan(a);
    return;
  }
  if (a === 'reset-view') {
    resetView();
    return;
  }
  if (['next-track', 'prev-track', 'pause-track'].includes(a)) {
    musicControl(a);
    return;
  }
  if (['song', 'prev-track', 'next-track', 'pause-track'].includes(a))
    fx('transport', e.target.closest('button'));
  if (a === 'song') musicControl('choose', k);
  if (a === 'settings') settings();
  if (a === 'studio') {
    const d = document.createElement('dialog');
    d.id = 'studio';
    d.setAttribute('aria-label', 'Предпросмотр 3D-стола');
    d.innerHTML = `<div class="studioBar"><button>‹ Назад</button><strong>3D-стол</strong><button class="homeView" aria-label="Сбросить ракурс">↺</button></div>
    <canvas tabindex="0" aria-label="Вращайте стол перетаскиванием или стрелками. Приближайте щипком или колесом"></canvas>
    <p role="status">Подготовка стола…</p>
    <div class="studioBar"><div>${[9, 13, 19].map((n) => '<button data-n="' + n + '">' + n + '×' + n + '</button>').join('')}</div>
    <label>Свет<input type="range" aria-label="Свет" min="0" max="360"></label></div>
    <span aria-live="polite"></span><button data-key="0">Сменить доску</button><button data-key="1">Сменить фишки</button>`;
    document.body.append(d);
    d.querySelector('button').onclick = () => d.close();
    d.addEventListener('close', () => d.remove(), { once: true });
    listenToRail(d.querySelector('input[type=range]'), fx);
    d.showModal();
    try {
      const { studio } = await import('./studio.js');
      if (d.open) {
        const position = $('goban') && game ? currentPosition() : null;
        const snapshot = position
          ? { size: position.size, board: Array.from(position.board), captures: { ...position.captures } }
          : null;
        if (snapshot && replay !== null) {
          // During analysis use the captures at the displayed move, including a branch.
          const count = { 1: 0, 2: 0 };
          for (const m of game.moves.slice(0, branch || compare ? Math.max(0, replay - 1) : replay))
            count[m.color] += m.captured?.length || 0;
          const extra = branch ? branch.step : compare ? 1 : 0;
          if (extra) for (const m of position.moves.slice(-extra)) count[m.color] += m.captured?.length || 0;
          snapshot.captures = count;
        }
        await studio(d, opt, snapshot, (style) => {
          if (opt.sound) sound(1, style, opt.theme);
        });
      }
    } catch (err) {
      console.warn('Go 3D', err);
      const p = d.querySelector('p');
      p.hidden = false;
      p.textContent = 'Не удалось открыть 3D-стол. Проверьте поддержку WebGL 2 и загрузку материалов.';
      d.querySelector('.homeView').hidden = true;
      d.querySelector('canvas').hidden = true;
      d.querySelector('.studioBar:last-of-type').remove();
      d.querySelectorAll('[data-key]').forEach((el) => el.remove());
    }
    return;
  }
  if (a === 'listen') {
    await unlock();
    if (opt.sound && sheet.open) {
      fx('demo');
      if (animate())
        $('timbre')?.animate(
          [
            { filter: 'brightness(1)' },
            { filter: 'brightness(1.22)', offset: 0.06 },
            { filter: 'brightness(1)', offset: 0.26 },
            { filter: 'brightness(1.16)', offset: 0.39 },
            { filter: 'brightness(1)' },
          ],
          { duration: 960 },
        );
    }
  }
  if (a === 'field') {
    toggleMap();
    fx(mapOn ? 'latch' : 'release', e.target.closest('button'));
  }
  // The coach belongs to another volume. Exchange both bindings together,
  // including the live WebGL surface and the type in the native dialog.
  if (a === 'train' && sheet.hasAttribute('data-school') && animate()) {
    fx('leaf', sheet);
    if (document.startViewTransition) {
      const cover = sheet.querySelector('.syllabus');
      htmlRoot.dataset.bookTransfer = '';
      const change = document.startViewTransition(() => {
        if (sheet.open && cover?.isConnected) notebook.action(a, k);
      });
      change.finished.finally(() => delete htmlRoot.dataset.bookTransfer);
    } else {
      notebook.action(a, k);
      sheet.querySelector('.recordLeaf')?.animate(
        [{ translate: '0 12px', opacity: 0 }, { translate: 'none', opacity: 1 }],
        { duration: 290, easing: 'ease-out' },
      );
    }
    return;
  }
  notebook.action(a, k);
  course.action(a, k);
  if (a === 'backup') {
    const link = document.createElement('a');
    link.download = 'Go.json';
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify({ opt, save, archive })], { type: 'application/json' }),
    );
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 15000);
  }
  if (a === 'line-open') return openLine();
  if (a === 'line-close') {
    exitLine();
    render();
    return;
  }
  if (a === 'line-side') return pickLine(branch.row, k);
  if (a === 'line-at') return stepLine(Number(k), false);
  if (a === 'line-play') {
    if (branch.playing) {
      stopLine();
      render();
    } else if (branch.step === branch.moves.length) stepLine(0, true);
    else stepLine(branch.step + 1, true);
    return;
  }
  if (a === 'report') {
    const back = e.target.closest('[data-do]').dataset;
    popup(
      'Разбор · KataGo',
      '<div id="report" class="recordLeaf">' +
        analysis.report() +
        '</div>' +
        (game.result ? btn('outcome', 'Итоги партии', 'pressKey') : ''),
    );
    if (back.expanded === 'true') $('report').querySelector('details').open = true;
    if (back.offset) $('report').scrollTop = Number(back.offset);
  }
  if (a === 'jump' || a === 'pivot') {
    // Native close fires on a later frame. Return the camera before
    // measuring the new position, just as when opening a saved game.
    travel.reset();
    sheet.close();
    replay = Number(k);
    compare = false;
    if (a === 'pivot' && !mapOn) {
      mapOn = true;
      mapAmount = 1;
    }
    render();
  }
  if (a === 'study-run') {
    if (analysis.paused || analysis.error) analysis.resume();
    else {
      analysis.pause();
      register();
    }
    updateStudy();
  }
  if (a === 'compare' && analysis && !branch) {
    compare = !compare;
    render();
  }
  if (a === 'set') {
    const changed = Number(opt[k]) !== Number(v);
    opt[k] = k === 'dark' ? v === '1' : Number(v);
    if (k === 'pitch') opt.yaw = 0;
    persist();
    const group = e.target.closest('.choices');
    if (group) highlight(group, Array.from(group.children).indexOf(e.target.closest('button')));
    if (k === 'music') {
      musicPaused = false;
      music();
    }
    if (changed && k === 'pieces') fx('land', e.target.closest('button'));
    else if (changed) fx(k === 'theme' ? 'dock' : 'slide', e.target.closest('button'));
    if (k === 'size' && changed && $('still')) {
      tunePanel();
      draw();
    }
    if (k !== 'size' && $('matchCase')) {
      tunePanel();
      redraw();
    }
    if (k === 'fittings') {
      redraw();
      travel.refresh();
    }
    if (['dark', 'pitch', 'theme', 'pieces', 'mood'].includes(k)) {
      appearance();
      preview($('sample'), opt);
      draw();
      fitBowls(opt);
    }
  }
  if (a === 'toggle') {
    opt[k] = k === 'three' && unavailable ? true : !opt[k];
    if (k === 'immersive') wake();
    if (k === 'three') unavailable = false;
    persist();
    appearance();
    if (k === 'sound') {
      if (opt.sound) {
        const start = performance.now();
        unlock()?.then(() => {
          if (opt.sound && performance.now() - start < 160) fx('latch', e.target);
        });
      } else hush();
    } else fx(opt[k] ? 'latch' : 'release', e.target.closest('button'));
    e.target.closest('button').setAttribute('aria-checked', String(opt[k]));
    $('effects').hidden = !opt.sound;
    if (k === 'sound' && opt.sound) preview($('timbre'), opt);
    draw();
    if (k === 'three') {
      fitBowls(opt);
      travel.refresh();
    }
  }
  if (a === 'bot' || a === 'local') {
    mode = a;
    setup();
  }
  if (a === 'online') {
    mode = a;
    lobby();
  }
  if (['join', 'return', 'create'].includes(a)) {
    // Validate before offering to give up an existing seat.
    if (a === 'join' && !/^(?:[a-f0-9]{8}|[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})$/i.test(code.trim())) {
      $('code').setAttribute('aria-invalid', 'true');
      $('codeError').textContent = 'Введите 8 символов кода комнаты';
      redraw();
      $('code').focus();
      return;
    }
    $('code')?.blur();
    if (a !== 'return' && client().roomId)
      invitation(
        'replace',
        'Сменить комнату?',
        214,
        '<p class="roomCaption">Место в прежней комнате освободится.</p>' +
          btn('online', 'Отмена', 'roomKey stay') +
          btn('replace:' + a, a === 'create' ? 'Создать новую' : 'Перейти', 'roomKey switchRoom'),
      );
    else connect(a);
  }
  if (a === 'replace') {
    const old = (net = client());
    connecting('Выход из комнаты…');
    timer = setTimeout(() => {
      if (net === old) networkError('Нет ответа от сервера');
    }, 15000);
    old.on('room_joined', () => {
      if (net === old) {
        disconnect(true);
        connect(k);
      }
    });
    old.on('error', () => {
      if (net === old) {
        disconnect(false);
        connect(k);
      }
    });
    try {
      await old.connect();
    } catch {
      if (net === old) networkError('Нет связи с сервером');
    }
  }
  if (a === 'copy' && net?.roomId) {
    try {
      await navigator.clipboard.writeText(net.roomId.slice(0, 8).toUpperCase());
      toast('Код скопирован');
    } catch {
      toast('Выделите код для копирования');
    }
  }
  if (a === 'start') {
    if (save) ask('Заменить начатую партию?', 'new', 'Заменить');
    else start();
  }
  if (a === 'new') start();
  if (a === 'continue') {
    ({ mode, me, level, id: moveId } = save);
    clock = save.clock || null;
    if (clock) {
      clock.initial ??= Math.max(opt.minutes * 60000, clock[1].main, clock[2].main);
      clock.initialPeriods ??= Math.max(opt.periods, clock[1].periods, clock[2].periods);
    }
    lines =
      Array.isArray(save.lines) && save.lines.length === 3 && save.lines.every(Array.isArray)
        ? save.lines
        : [[], [], []];
    slot = [0, 1, 2].includes(save.slot) ? save.slot : 0;
    game = Go.hydrateGame(save.game);
    commit();
  }
  if (a === 'home') {
    if (net && game.phase !== 'finished') {
      ask('Вернуться в меню?', 'park', 'Сохранить место и выйти');
      return;
    }
    if (net) disconnect(true);
    home();
  }
  if (a === 'park') home();
  if (a === 'place' && ghost) {
    const r = Go.inspectMove(plan || game, ghost.x, ghost.y);
    if (r.legal) act('place', ghost);
    else {
      fx('bad');
      toast(r.reason);
    }
  }
  if (a === 'clear') {
    ghost = null;
    render();
  }
  if (a === 'reserve' && failed && botTurn()) {
    ask('Запасной ход', 'reserve-now', 'Сделать ход');
  }
  if (a === 'reserve-now' && failed && botTurn()) {
    sheet.close();
    const m = reserveMove(game);
    act(m.pass ? 'pass' : 'place', m);
  }
  if (a === 'hint' || a === 'retry') think(a === 'hint');
  if (['resume', 'pass', 'undo'].includes(a)) act(a);
  if (a === 'accept') ask('Завершить подсчёт?', 'finish', 'Подтвердить');
  if (a === 'finish') {
    sheet.close();
    act('accept');
  }
  if (a === 'resign') ask('Сдать партию?', 'give', 'Сдаться');
  if (a === 'give') {
    sheet.close();
    cancel();
    if (game.phase === 'playing') act('resign');
  }
  if (a === 'review') review();
  if (a === 'prev' || a === 'next') {
    compare = false;
    stopLine();
    replay += a === 'prev' ? -1 : 1;
    render();
  }
  if (a === 'sgf') download();
  if (a === 'outcome' && game?.result) showFolio();
  if (a === 'load' || a === 'picture') {
    moveId = archive[k].id;
    me = archive[k].me || 0;
    game = Go.hydrateGame(archive[k].game);
    mode = 'archive';
    review();
  }
});
sheet.oncancel = () => {
  if (net && !game) disconnect(true);
};
home();
if (code) {
  mode = 'online';
  lobby();
}
