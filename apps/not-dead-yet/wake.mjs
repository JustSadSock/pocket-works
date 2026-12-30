import { night, clamp, objective } from './night.mjs'
import { optics } from './optics.mjs'
import { weapons, mods } from './arms.mjs'
import { grafts, slots } from './grafts.mjs'
import { names } from './floor.mjs'
import { bodyMap } from './body-map.mjs'
import { createPulse } from './pulse.mjs'
import { types } from './nightmare.mjs'
const $ = (s) => document.getElementById(s),
  ns = 'pocket-works:not-dead-yet:v3:'
const read = (k) => {
  try {
    return JSON.parse(localStorage.getItem(ns + k))
  } catch {
    return null
  }
}
function store(k, v) {
  try {
    localStorage.setItem(ns + k, JSON.stringify(v))
    return true
  } catch {
    return false
  }
}
const touch = navigator.maxTouchPoints > 0 || matchMedia('(pointer:coarse)').matches
const options = {
  volume: 0.8,
  music: 0.7,
  sense: 1,
  quality: touch ? 0 : 1,
  calm: matchMedia('(prefers-reduced-motion:reduce)').matches,
  ...read('options'),
}
const meta = { best: 0, runs: 0, wins: 0, start: 0, ...read('meta') }
const pulse = createPulse(),
  sound = pulse.sound
pulse.set(options.volume, options.music)
const main = document.querySelector('main')
const css = $('app-skin')
const loaded = new Promise((resolve, reject) => {
  css.onload = resolve
  css.onerror = reject
})
css.href = $('night-skin').href
main.id = 'flat'
main.className = touch ? 'touch' : ''
main.innerHTML = `<canvas id="view" data-gesture-surface tabindex="0" aria-label="Квартира"></canvas>
<div id="hud" hidden><div id="stats"><b></b><small></small></div>
<div id="actions"><span id="shortcuts" hidden><kbd>T</kbd><span id="lampKey"></span><kbd>I</kbd>Тело<kbd>Esc</kbd>Пауза</span><button id="torch">Свет</button><button id="pack">Тело</button><button id="pause" aria-label="Пауза">Ⅱ</button></div>
<div id="vitals"><em>✚</em> <b></b><i></i></div><div id="rounds"><b></b> <small></small></div>
<div id="direction"></div><div id="dot"></div><div id="near"></div><div id="text" role="status"></div><div id="tags"></div>
<div id="stick" aria-label="Движение"><i></i></div>
<div id="pads"><div><button id="dash">Рывок</button><button id="forget">Забыть</button><button id="use">Действие</button><button id="next">Смена</button></div>
<div><button id="fire">Огонь</button><button id="reload">Зарядить</button></div></div></div>
<div id="panel" hidden></div>
<div id="fatal" hidden>Не удалось открыть квартиру. Нужен WebGL 2. <a href="?classic=1">Старая версия</a> · <a href="../../">Pocket Works</a></div>`
const canvas = $('view'),
  panel = $('panel'),
  hud = $('hud')
const fx = optics(canvas, options),
  { scene, camera } = fx
let game,
  phase = 'boot',
  previous = 'home',
  slot = 2,
  tab = 0,
  notice = '',
  until = 0,
  last = performance.now(),
  nextSave = 4,
  active = false,
  dirty = true
const button = (id, text, cls = '') => '<button id="' + id + '" class="' + cls + '">' + text + '</button>'
const back = button('back', 'Назад')
const exit = '<a href="../../" data-app-control>В Pocket Works</a>'
const input = { x: 0, y: 0, fire: false, run: false },
  keys = new Set(),
  stick = { x: 0, y: 0 }
let drag = null,
  finger = null,
  firing = null,
  fireOnce = false
function clearInput() {
  keys.clear()
  drag = finger = firing = null
  stick.x = stick.y = 0
  input.fire = fireOnce = false
  $('stick').firstChild.style.transform = ''
  $('fire').classList.remove('down')
}
function message(s) {
  notice = s
  until = (game?.p.time || 0) + 2.6
}
function save() {
  if (!active) return
  if (!store('run', game.save())) message('Сохранение недоступно')
  nextSave = game.p.time + 5
}
function show(mode, html = '', wide = false) {
  phase = mode
  dirty = true
  clearInput()
  panel.dataset.mode = mode
  panel.hidden = mode === 'play'
  hud.hidden = !panel.hidden
  pulse.pause(!panel.hidden, mode === 'choice' && !document.hidden)
  if (mode !== 'play') {
    if (document.pointerLockElement) document.exitPointerLock?.()
    panel.className = mode === 'home' ? 'home' : ''
    panel.innerHTML =
      mode === 'home' ? html : '<section class="sheet ' + (wide ? '' : 'compact') + '">' + html + '</section>'
    panel.scrollTop = 0
    save()
  }
}
function lock() {
  if (!touch && !document.pointerLockElement)
    try {
      canvas.requestPointerLock?.()?.catch(() => {})
    } catch {}
}
function play() {
  pulse.unlock()
  show('play')
  canvas.focus({ preventScroll: true })
  last = performance.now()
  lock()
  save()
}
function setup(data) {
  active = false
  game?.dispose()
  notice = ''
  until = 0
  game = night(
    {
      scene,
      camera,
      options,
      sound,
      message,
      choose,
      end,
      touch,
      vibrate: (n) => {
        if (touch && !options.calm) navigator.vibrate?.(n)
      },
    },
    data,
    meta.start,
  )
}
function start(data) {
  try {
    if (data) {
      const { p, world, foes } = data
      if (
        !world?.memo ||
        !Array.isArray(foes) ||
        ![p?.x, p?.z, p?.yaw, p?.pitch, p?.time, p?.hp, p?.seed].every(Number.isFinite) ||
        !weapons[p.arms?.index] ||
        p.body?.length !== slots.length ||
        !Array.isArray(p.arms.mag) ||
        !Array.isArray(p.arms.owned) ||
        !Array.isArray(p.arms.mods) ||
        !Array.isArray(p.bag) ||
        !Array.isArray(p.parts) ||
        !world.memo[world.i + ',' + world.j]
      )
        throw Error('Invalid night record')
    }
    setup(data)
  } catch (error) {
    if (data) {
      show(
        'broken',
        '<h2>Запись повреждена</h2>' + button('fresh', 'Начать заново', 'major') + button('home', 'Назад'),
      )
      return
    }
    throw error
  }
  active = true
  play()
  if (data?.p.offers) choose(game.p.offers)
  else if (!data)
    message(
      touch
        ? 'Идите к двери. Ведите пальцем для обзора.'
        : 'WASD — ходьба   /   Мышь — обзор   /   E — открыть',
    )
}
const logo = `<svg id="mast" role="img" aria-label="NOT DEAD YET" viewBox="0 0 340 288">
<defs><filter id="dust"><feTurbulence baseFrequency=".49" numOctaves="3" result="noise"/><feColorMatrix in="noise" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 5 0 0 0 -.25"/><feComposite in="SourceGraphic" operator="in"/></filter></defs>
<g fill="#ede4c8" filter="url(#dust)" font-family="Arial Black,Arial,sans-serif" font-weight="1000" font-size="128" stroke-width="4" stroke="currentColor">
<text x="0" y="93" textLength="338" lengthAdjust="spacingAndGlyphs">NOT</text><text x="0" y="189" textLength="338" lengthAdjust="spacingAndGlyphs" fill="#f54923" stroke="#f54923">DEAD</text><text x="0" y="285" textLength="338" lengthAdjust="spacingAndGlyphs">YET</text></g></svg>`
function home() {
  setup()
  const r = game.world.current,
    d = r.door[0]
  game.world.interact(d)
  game.world.tick(0.19)
  game.foes.spawn(2, 0.05, -2.83)
  game.foes.tick(0.001)
  const resume = read('run')?.p
  show(
    'home',
    '<section>' +
      logo +
      button('start', resume ? 'Продолжить' : 'Проснуться', 'major') +
      '<div class="row">' +
      (resume ? button('new', 'Заново') : '') +
      button('settings', 'Настройки') +
      button('archive', 'Архив') +
      exit +
      '</div></section>',
  )
}
function pause() {
  if (!active) return
  show(
    'pause',
    '<div id="pauseOverlay"><small>' +
      names[game.world.current.type] +
      ' · комната ' +
      game.p.rooms +
      '</small><h2>Не закрывай глаза</h2><p>Убейте Управдома и Последний час. Ищите припасы в мебели. Через пять секунд без взгляда квартира меняется.</p>' +
      button('resume', 'Продолжить', 'major') +
      '<div class="row">' +
      button('pack', 'Тело и оружие') +
      button('settings', 'Настройки') +
      button('home', 'В меню') +
      '</div></div>',
  )
}
function archive() {
  let starts = [0, ...(meta.best >= 4 ? [1] : []), ...(meta.wins ? [2, 5] : [])]
  show(
    'archive',
    '<h2>Архив ночей</h2><p>Попыток ' +
      meta.runs +
      ' · лучший счёт ' +
      meta.best +
      ' · рассветов ' +
      meta.wins +
      '</p><small>Оружие следующей ночи</small><div class="row">' +
      starts.map((i) => button('kit' + i, weapons[i].name, meta.start === i ? 'on' : '')).join('') +
      '</div><p>Четыре убийства открывают револьвер. Рассвет открывает обрез и «Плаценту».</p><div class="row"><a href="?chapter=1">Глава I · Квартира №17</a><a href="?classic=1">Версия 2.2</a></div>' +
      button('home', 'Назад'),
  )
}
function settings() {
  const range = (name, id, max = 1, min = 0) =>
    '<label class="setting">' +
    name +
    '<input type="range" data-setting="' +
    id +
    '" value="' +
    options[id] +
    '" min="' +
    min +
    '" max="' +
    max +
    '" step=".05"></label>'
  show(
    'settings',
    '<h2>Настройки</h2>' +
      range('Звук', 'volume') +
      range('Музыка', 'music') +
      range('Чувствительность', 'sense', 2.5, 0.25) +
      '<label class="setting">Разрешение<select data-setting="quality">' +
      ['Низкое', 'Среднее', 'Высокое']
        .map(
          (s, i) =>
            '<option value="' + i + '" ' + (i === options.quality ? 'selected' : '') + '>' + s + '</option>',
        )
        .join('') +
      '</select></label><label class="setting">Меньше движения<input type="checkbox" data-setting="calm" ' +
      (options.calm ? 'checked' : '') +
      '></label>' +
      '<p>' +
      (touch
        ? 'Слева ходьба и бег, справа обзор. Удерживайте огонь и ведите пальцем. Направьте прицел на дверь или предмет для действия.'
        : 'WASD · ходьба, Shift · бег, ЛКМ · огонь, E · действие, R · зарядить, 1–6 · оружие, I · тело, T · свет, F · полный экран, Esc · пауза.') +
      '</p>' +
      back,
  )
}
function description(o) {
  return (
    o.desc +
    (o.id === 'erase'
      ? touch
        ? ' Нажмите «Забыть».'
        : ' Клавиша Q.'
      : o.id === 'dash'
        ? touch
          ? ' Нажмите «Рывок».'
          : ' Пробел.'
        : '')
  )
}
function choose(list) {
  show(
    'choice',
    '<small>Выберите одну находку</small><h2>Что оставить себе?</h2><div class="choices">' +
      list
        .map(
          (o, i) =>
            '<button class="choice" id="take' +
            i +
            '"><small>' +
            { body: slots[o.slot], gun: 'Оружие', part: o.slot, aid: 'Запас' }[o.kind] +
            '</small><strong>' +
            o.name +
            '</strong><span>' +
            description(o) +
            '</span></button>',
        )
        .join('') +
      '</div>',
    true,
  )
}
function end(win) {
  const p = game.p
  active = false
  store('run', null)
  meta.best = Math.max(meta.best, p.kills)
  meta.runs++
  if (win) meta.wins++
  store('meta', meta)
  show(
    'end',
    '<small>Ночь ' +
      meta.runs +
      ' · ' +
      Math.floor(p.time / 60) +
      ' мин ' +
      Math.floor(p.time % 60) +
      ' с</small><h2>' +
      (win ? 'За окном рассвет' : 'Квартира осталась') +
      '</h2><p>' +
      (win
        ? 'Часы смолкли. В стекле — чужое лицо.'
        : 'Последний удар — ' + (types[p.attacker]?.name || 'осколок') + '.') +
      '</p><p>Убито ' +
      p.kills +
      ' · главные ' +
      p.bosses +
      '/2<br>Комнат ' +
      p.rooms +
      ' · переписано ' +
      p.shifts +
      '<br>Имплантов ' +
      p.body.filter(Boolean).length +
      ' · деталей ' +
      p.arms.mods.length +
      '</p>' +
      button('fresh', 'Ещё ночь', 'major') +
      button('home', 'В меню'),
  )
}
function inventory() {
  const p = game.p
  function list(rows) {
    return '<div class="column scroll">' + rows.join('') + '</div>'
  }
  const details = grafts.filter((o) => o.slot === slot)
  const text = details
    .map(
      (o) =>
        '<div><p><b>' +
        o.name +
        '</b> · ' +
        description(o) +
        '</p>' +
        (p.bag.includes(o.id)
          ? button('graft' + o.id, game.has(o.id) ? 'Снять' : 'Установить', game.has(o.id) ? 'on' : '')
          : '<small>Не найдено</small>') +
        '</div>',
    )
    .join('')
  const armed = p.arms
  const controls =
    '<header>' +
    button('body', 'Тело', !tab ? 'on' : '') +
    button('guns', 'Оружие', tab ? 'on' : '') +
    button('resume', 'К игре') +
    '</header>'
  const body = bodyMap(slot, p.body) + '<div class="scroll"><h2>' + slots[slot] + '</h2>' + text + '</div>'
  const guns =
    list(
      armed.owned.map((i) =>
        button('gun' + i, i + 1 + ' · ' + weapons[i].name, armed.index === i ? 'on' : ''),
      ),
    ) +
    '<div class="scroll"><p>' +
    weapons[armed.index].desc +
    '</p><small>Обвес · общий для всех стволов</small>' +
    (p.parts.length
      ? list(
          p.parts.map((id) => {
            let o = mods.find((m) => m.id === id)
            return button(
              'part' + id,
              '<span>' + o.slot + ' / ' + o.name + '<br>' + o.desc + '</span>',
              armed.mods.includes(id) ? 'on' : '',
            )
          }),
        )
      : '<p>Обыщите тумбу или убейте тварь, чтобы найти детали.</p>') +
    '</div>'
  show('inventory', controls + '<div class="halves">' + (tab ? guns : body) + '</div>', true)
}
main.addEventListener('click', (event) => {
  let b = event.target.closest('button')
  if (!b) return
  let id = b.id,
    p = game.p
  if (phase === 'play') {
    if (id === 'pause') pause()
    else if (id === 'pack') inventory()
    else if (id !== 'fire') game.action(id)
    return
  }
  if (b.dataset.slot != null) {
    slot = Number(b.dataset.slot)
    inventory()
    return
  }
  if (id === 'start') start(read('run'))
  else if (id === 'fresh') start()
  else if (id === 'resume') play()
  else if (id === 'home') home()
  else if (id === 'settings') {
    previous = phase
    settings()
  } else if (id === 'back') previous === 'pause' ? pause() : home()
  else if (id === 'new')
    show(
      'confirm',
      '<h2>Забыть эту ночь?</h2><p>Сохранённый забег будет потерян.</p>' +
        button('fresh', 'Начать заново', 'major') +
        button('home', 'Отмена'),
    )
  else if (id === 'archive') archive()
  else if (id === 'pack' || id === 'body' || id === 'guns') {
    tab = +(id === 'guns')
    inventory()
  } else if (id.startsWith('take')) {
    game.take(p.offers[+id.at(-1)])
    play()
  } else if (id.startsWith('graft')) {
    p.body[slot] = game.has(id.slice(5)) ? null : id.slice(5)
    inventory()
  } else if (id.startsWith('part')) {
    game.gun.install(id.slice(4))
    inventory()
  } else if (id.startsWith('gun')) {
    game.gun.equip(+id.at(-1))
    inventory()
  } else if (id.startsWith('kit')) {
    meta.start = +id.at(-1)
    store('meta', meta)
    archive()
  }
})
panel.oninput = (e) => {
  const k = e.target.dataset.setting
  if (!k) return
  options[k] = k === 'calm' ? e.target.checked : +e.target.value
  store('options', options)
  pulse.set(options.volume, options.music)
  if (k === 'quality') fx.resize()
  dirty = true
}
function look(dx, dy) {
  let f = options.sense * (touch ? (innerHeight > innerWidth ? 0.008 : 0.0052) : 0.0024),
    p = game.p
  p.yaw -= dx * f
  p.pitch = clamp(p.pitch - dy * f, -1.32, 1.32)
}
function control(e) {
  const b = $('stick').getBoundingClientRect(),
    x = ((e.clientX - b.left) / b.width) * 2 - 1,
    y = 1 - ((e.clientY - b.top) / b.height) * 2,
    m = Math.max(1, Math.hypot(x, y))
  stick.x = x / m
  stick.y = y / m
  $('stick').firstChild.style.transform = 'translate(' + stick.x * 65 + '%,' + -stick.y * 65 + '%)'
}
main.onpointerdown = (e) => {
  if (phase !== 'play') return
  let id = e.target.closest('[id]')?.id
  if (!['view', 'stick', 'fire'].includes(id)) return
  e.preventDefault()
  if (!document.pointerLockElement)
    try {
      e.target.setPointerCapture(e.pointerId)
    } catch {}
  if (id === 'stick') {
    finger = e.pointerId
    control(e)
    return
  }
  if (id === 'fire' || (e.pointerType === 'mouse' && e.button === 0)) {
    input.fire = fireOnce = true
    firing = e.pointerId
    $('fire').classList.add('down')
    if (e.pointerType === 'mouse') lock()
  }
  if (!drag) drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
}
document.addEventListener('pointermove', (e) => {
  if (phase !== 'play') return
  if (e.pointerId === finger) control(e)
  else if (document.pointerLockElement === canvas) look(e.movementX, e.movementY)
  else if (drag?.id === e.pointerId) {
    look(e.clientX - drag.x, e.clientY - drag.y)
    drag.x = e.clientX
    drag.y = e.clientY
  }
})
for (let ev of ['pointerup', 'pointercancel', 'lostpointercapture'])
  document.addEventListener(ev, (e) => {
    if (finger === e.pointerId) {
      finger = null
      stick.x = stick.y = 0
      $('stick').firstChild.style.transform = ''
    }
    if (firing === e.pointerId) {
      firing = null
      input.fire = false
      $('fire').classList.remove('down')
    }
    if (drag?.id === e.pointerId) drag = null
  })
canvas.oncontextmenu = (e) => e.preventDefault()
canvas.onwheel = (e) => {
  if (phase === 'play') game.action('next')
}
document.addEventListener('pointerlockchange', () => {
  const captured = document.pointerLockElement === canvas
  $('shortcuts').hidden = !captured
  for (const button of $('actions').querySelectorAll('button')) button.hidden = captured
  if (!document.pointerLockElement && phase === 'play' && !touch) pause()
})
document.addEventListener('keydown', (e) => {
  if (e.repeat) return
  let c = e.code
  if (phase === 'play') {
    keys.add(c)
    if (c === 'Escape' || c === 'KeyP') pause()
    else if (c === 'KeyI' || c === 'Tab') {
      e.preventDefault()
      inventory()
    } else if (c === 'KeyF')
      document.fullscreenElement ? document.exitFullscreen() : main.requestFullscreen?.().catch(() => {})
    else if (c.startsWith('Digit')) game.gun.equip(+c.at(-1) - 1)
    else game.action({ KeyE: 'use', KeyR: 'reload', KeyT: 'torch', KeyQ: 'forget', Space: 'dash' }[c])
  } else if (
    (phase === 'inventory' && ['KeyI', 'Escape', 'Tab'].includes(c)) ||
    (phase === 'pause' && c === 'Escape')
  ) {
    e.preventDefault()
    play()
  } else if (phase === 'settings' && c === 'Escape') $('back').click()
})
document.addEventListener('keyup', (e) => keys.delete(e.code))
addEventListener('blur', () => {
  clearInput()
  if (phase === 'play') pause()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && phase === 'play') pause()
  if (phase === 'choice') pulse.pause(true, !document.hidden)
})
addEventListener('pagehide', save)
addEventListener('resize', () => {
  fx.resize()
  dirty = true
})
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  save()
  active = false
  show('lost', '<h2>Потерян видеоконтекст</h2><a href="./">Вернуться в квартиру</a>')
})
function ui() {
  let { p, world, gun, has } = game,
    r = world.current,
    a = game.target(),
    w = p.arms.index
  const write = (el, s) => {
    if (el.textContent !== String(s)) el.textContent = s
  }
  write($('stats').firstChild, names[r.type] + '  /  ' + (p.bosses ? 'Последний час' : 'Управдом'))
  const boss = game.foes.list.find((e) => e.hp > 0 && e.type >= 8)
  write(
    $('stats').lastChild,
    boss ? types[boss.type].name : objective(p) || 'Оглянитесь · ' + types[8 + p.bosses].name,
  )
  write($('vitals').querySelector('b'), Math.ceil(p.hp))
  $('vitals').style.setProperty('--stamina', p.stamina + '%')
  write($('rounds').firstChild, gun.reloading ? '…' : w === 4 ? '∞' : p.arms.mag[w] + ' / ' + p.arms.reserve)
  write($('rounds').lastChild, weapons[w].name)
  $('dot').className = gun.hit ? 'hit' : ''
  $('dot').style.color = gun.killed ? '#ff431f' : 'white'
  write($('torch'), p.torch ? 'Фонарь ◉' : 'Фонарь ○')
  write($('lampKey'), $('torch').textContent)
  let label =
    a &&
    {
      door: a.open ? 'Закрыть дверь' : 'Открыть дверь',
      drawer: a.on ? 'Задвинуть' : 'Обыскать ящик',
      cabinet: a.on ? 'Закрыть' : 'Обыскать шкаф',
      switch: a.on ? 'Погасить свет' : 'Включить свет',
      tv: 'Телевизор',
      radio: 'Радио',
      glass: 'Разбить',
    }[a.kind]
  if (touch) write($('use'), label ? label.split(' ')[0] : 'Действие')
  write($('near'), label && !touch && p.heat < 0.4 ? 'E  /  ' + label : '')
  $('direction').style.opacity = Math.min(1, game.flash * 3)
  $('direction').style.transform = 'rotate(' + ((p.bearing || 0) + p.yaw) + 'rad)'
  write(
    $('text'),
    p.time < until && !(a && (notice.startsWith('Идите') || notice.startsWith('WASD'))) ? notice : '',
  )
  $('forget').hidden = !has('erase')
  $('dash').hidden = !has('dash')
  let rear =
    has('echo') &&
    game.foes.list.some(
      (e) => e.hp > 0 && Math.hypot(e.x - p.x, e.z - p.z) < 4 && !world.seen(e.x, e.h * 0.7, e.z),
    )
  let fresh =
    has('finderEye') && r.items.find((o) => ['cabinet', 'drawer'].includes(o.kind) && !r.m.used.includes(o.n))
  write(
    $('tags'),
    p.time - p.recallAt < 1.6
      ? 'Память · −1 комната'
      : rear
        ? 'Шорох за спиной'
        : fresh
          ? 'Есть тайник'
          : p.guard
            ? 'Щит'
            : '',
  )
}
function frame(dt, now) {
  let menu = phase === 'home'
  if (phase === 'play') {
    const axis = (a, b) => Number(keys.has(a)) - Number(keys.has(b))
    input.x = stick.x + axis('KeyD', 'KeyA')
    input.y = stick.y + axis('KeyW', 'KeyS')
    input.run = keys.has('ShiftLeft') || keys.has('ShiftRight') || Math.hypot(stick.x, stick.y) > 0.92
    for (let t = dt; t > 0 && phase === 'play'; t -= 1 / 60) {
      game.tick(Math.min(t, 1 / 60), { ...input, fire: fireOnce || input.fire })
      fireOnce = false
    }
    let { p, world, has } = game
    pulse.tick(dt, p, p.heat, has, world.clear)
    if (phase === 'play') {
      ui()
      if (p.time >= nextSave) save()
    }
  } else if (menu) {
    camera.position.set(0.28, 1.48, 0.21)
    camera.rotation.set(
      -0.065,
      (camera.aspect < 1 ? 0.15 : 0.51) + (options.calm ? 0 : Math.sin(now * 0.32) * 0.023),
      -0.028,
      'YXZ',
    )
    game.foes.tick(0.001)
  } else if (!dirty) return
  fx.draw(game, menu, now)
  dirty = false
}
let lastDraw = 0
function loop(t) {
  let dt = Math.min(0.1, (t - last) * 0.001)
  last = t
  if (!document.hidden && (phase !== 'home' || dirty || (!options.calm && t - lastDraw > 64))) {
    frame(dt, t * 0.001)
    lastDraw = t
  }
  requestAnimationFrame(loop)
}
function state() {
  let { p, world, foes } = game,
    r = world.current
  return {
    phase,
    renderer3D: true,
    coords: 'metres, +x east, +z south, yaw 0 north',
    p,
    room: r.id,
    type: r.type,
    rooms: world.rooms.size,
    doors: r.door.map(({ x, z, open }) => ({ x, z, open })),
    objects: r.items.map(({ x, y, z, kind, on }) => ({ x, y, z, kind, on })),
    target: game.target()?.kind,
    enemies: foes.save(),
  }
}
window.render_game_to_text = () => JSON.stringify(state())
window.advanceTime = (ms) => {
  for (let t = 0; t < ms; t += 1000 / 60) frame(Math.min(1 / 60, (ms - t) / 1000), performance.now() / 1000)
}
Object.defineProperty(window, '__PW_TEST_STATE__', { get: state })
if (new URLSearchParams(location.search).has('qa'))
  window.__night = {
    get game() {
      return game
    },
    fx,
    save,
    frame,
  }
await loaded
home()
fx.resize()
frame(0,performance.now()/1000)
document.body.classList.remove('loading')
requestAnimationFrame(loop)
