import { glyph, pad } from './hands.mjs'
import { night, clamp, objective } from './night.mjs'
import { optics } from './optics.mjs'
import { weapons } from './arms.mjs'
import { grafts, slots } from './grafts.mjs'
import { names } from './floor.mjs'
import { bench, socketOf, emblem } from './bench.mjs'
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
  padScale: 1,
  aimSense: 0.62,
  floating: true,
  assist: touch,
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
main.style.setProperty('--padScale', options.padScale)
main.className = touch ? 'touch' : ''
main.innerHTML = `<canvas id="view" data-gesture-surface tabindex="0" aria-label="Квартира"></canvas>
<div id="hud" hidden>
<div id="actions"><span id="shortcuts" hidden><kbd>T</kbd><span id="lampKey">${glyph('torch')}</span><kbd>I</kbd>${glyph('pack')}<kbd>Esc</kbd>${glyph('pause')}</span>${pad('torch', 'Фонарь')}${pad('pack', 'Снаряжение')}${pad('pause', 'Пауза')}</div>
<div id="found" hidden></div><div id="vitals"><em>✚</em> <b></b><i></i></div><div id="rounds"><b></b> <small></small></div>
<div id="direction"></div><div id="dot"></div><div id="near"></div><div id="text" role="status"></div><div id="tags"></div>
<div id="stick" aria-label="Движение"><i></i></div>
<div id="pads">${pad('dash', 'Рывок')}${pad('forget', 'Забыть')}${pad('shove', 'Удар')}${pad('aim', 'Прицел')}${pad('use', 'Взаимодействие')}${pad('next', 'Смена оружия')}${pad('fire', 'Огонь')}${pad('reload', 'Перезарядка')}</div></div>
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
  partSlot = null,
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
  fireOnce = false,
  lastTap = null
function resetStick() {
  stick.x = stick.y = 0
  $('stick').style.removeProperty('left')
  $('stick').style.removeProperty('top')
  $('stick').firstChild.style.transform = ''
  $('stick').classList.remove('pressed')
}
function clearInput() {
  keys.clear()
  drag = finger = firing = null
  resetStick()
  lastTap = null
  input.fire = input.aim = fireOnce = false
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
  pulse.pause(!panel.hidden)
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
  if (!touch && !document.pointerLockElement) {
    try {
      canvas.requestPointerLock?.()?.catch(() => {})
    } catch {}
  }
}
function relativeLook(event) {
  // Pointer lock can emit window-sized deltas on capture AND on button
  // transitions. Check individual samples so a real, fast swipe can still
  // cross the full screen in the course of one frame.
  const samples = event.getCoalescedEvents?.()
  for (const e of samples?.length ? samples : [event]) {
    const { movementX: dx, movementY: dy } = e
    if (!dx && !dy) continue
    if (Math.abs(dx) > Math.max(280, innerWidth * 0.42) || Math.abs(dy) > Math.max(164, innerHeight * 0.3))
      continue
    look(dx, dy)
  }
}
function play() {
  if (phase === 'inventory') {
    const p = game.p
    p.fresh = p.fresh.filter((id) =>
      tab
        ? id !== 'gun' + p.arms.index && socketOf(id) !== partSlot
        : grafts.find((g) => g.id === id)?.slot !== slot,
    )
  }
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
      ' · ' +
      (game.p.bosses ? 'Последний час' : 'Управдом') +
      ' · ' +
      (objective(game.p) || 'Бой') +
      '</small><h2>Не закрывай глаза</h2><p>Обыскивайте мебель и подбирайте футляры. Свободный разъём заполняется сразу. Комнаты вне поля зрения меняются через пять секунд.</p>' +
      button('resume', 'Продолжить', 'major') +
      '<div class="row">' +
      button('equipment', 'Тело и оружие') +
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
    '<header><h2>Настройки</h2>' +
      back +
      '</header>' +
      range('Звук', 'volume') +
      range('Музыка', 'music') +
      range('Чувствительность', 'sense', 2.5, 0.25) +
      range('В прицеле', 'aimSense', 1, 0.25) +
      (touch
        ? range('Размер кнопок', 'padScale', 1.2, 0.9) +
          ['floating', 'assist']
            .map(
              (k, i) =>
                '<label class="setting">' +
                ['Подвижный стик', 'Доводка прицела'][i] +
                '<input type="checkbox" data-setting="' +
                k +
                '" ' +
                (options[k] ? 'checked' : '') +
                '></label>',
            )
            .join('')
        : '') +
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
        ? 'Слева ходьба и бег. Ведите пальцем по кнопке огня, чтобы целиться. Мишень включает точный прицел, кулак отталкивает врагов. Ладонь открывает двери и поднимает предметы. Двойное касание пустого места справа разворачивает на 180°.'
        : 'WASD · ходьба, Shift · бег, ЛКМ · огонь, ПКМ · прицел, V · удар, E · действие, R · зарядить, 1–6 · оружие, I · тело, T · свет, F · полный экран, Esc · пауза.') +
      '</p>',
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
function inventory(opening = false) {
  const p = game.p
  if (opening) {
    const newest = p.fresh?.[0],
      graft = grafts.find((g) => g.id === newest)
    slot = graft?.slot ?? slot
    partSlot = socketOf(newest) || null
    tab = +(!!newest && !graft)
  }
  show('inventory', bench({ p, game, tab, slot, description, touch, partSlot }), true)
}
main.addEventListener('click', (event) => {
  let b = event.target.closest('button')
  if (!b) return
  let id = b.id,
    p = game.p
  if (phase === 'play') {
    if (id === 'pause') pause()
    else if (id === 'aim') input.aim = !input.aim
    else if (id === 'pack') inventory(true)
    else if (id !== 'fire') game.action(id)
    return
  }
  const inspected = (key) => {
    p.fresh = (p.fresh || []).filter((i) => i !== key)
  }
  if (b.dataset.socket) {
    partSlot = b.dataset.socket
    inventory()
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
  else if (id === 'equipment' || id === 'pack' || id === 'body' || id === 'guns') {
    tab = +(id === 'guns')
    inventory(id === 'pack' || id === 'equipment')
  } else if (id.startsWith('graft')) {
    inspected(id.slice(5))
    sound('implant')
    p.body[slot] = game.has(id.slice(5)) ? null : id.slice(5)
    inventory()
  } else if (id.startsWith('part')) {
    partSlot = socketOf(id.slice(4))
    inspected(id.slice(4))
    game.gun.install(id.slice(4))
    inventory()
  } else if (id.startsWith('gun')) {
    inspected(id)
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
  options[k] = e.target.type === 'checkbox' ? e.target.checked : +e.target.value
  main.style.setProperty('--padScale', options.padScale)
  store('options', options)
  pulse.set(options.volume, options.music)
  if (k === 'quality') fx.resize()
  dirty = true
}
function look(dx, dy) {
  let f = options.sense * (touch ? (innerHeight > innerWidth ? 0.008 : 0.0052) : 0.0024),
    p = game.p
  f *= 1 - p.aim * (1 - options.aimSense)
  if (
    touch &&
    options.assist &&
    game.foes.list.some((e) => {
      if (e.hp <= 0 || e.illusion) return false
      const dx = e.x - p.x,
        dz = e.z - p.z
      const front = -dx * Math.sin(p.yaw) - dz * Math.cos(p.yaw)
      return (
        front > 0.3 &&
        front < 8 &&
        Math.abs(dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw)) < e.r + 0.045 * front &&
        Math.abs(1.54 + front * Math.tan(p.pitch) - 0.65 * e.h) < 0.43 * e.h &&
        game.world.clear(p.x, p.z, e.x, e.z)
      )
    })
  )
    f *= 0.71
  p.yaw -= dx * f
  p.pitch = clamp(p.pitch - dy * f, -1.32, 1.32)
}
function control(e) {
  const b = $('stick').getBoundingClientRect(),
    x = ((e.clientX - b.left) / b.width) * 2 - 1,
    y = 1 - ((e.clientY - b.top) / b.height) * 2,
    m = Math.max(1, Math.hypot(x, y))
  const scale = Math.hypot(x, y) < 0.105 ? 0 : 1 / m
  stick.x = x * scale
  stick.y = y * scale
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
  if (e.pointerType === 'mouse' && e.button === 2) input.aim = true
  const floating =
    id === 'view' &&
    touch &&
    options.floating &&
    e.clientX < innerWidth * 0.4 &&
    e.clientY > innerHeight * 0.36
  if ((id === 'stick' || floating) && finger == null) {
    const base = $('stick')
    base.classList.add('pressed')
    if (floating) {
      const radius = base.offsetWidth / 2
      base.style.left = clamp(e.clientX - radius, 3, innerWidth * 0.4 - radius) + 'px'
      base.style.top = clamp(e.clientY - radius, 1, innerHeight - 2 * radius - 2) + 'px'
    }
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
  if (!drag)
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      tap: touch && id === 'view' && e.clientX > innerWidth * 0.48,
      t: performance.now(),
      distance: 0,
    }
}
document.addEventListener('pointermove', (e) => {
  if (phase !== 'play') return
  if (e.isTrusted && e.pointerType === 'mouse' && e.button !== -1) {
    // Chorded buttons use pointermove even when the mouse has not moved.
    if (e.button === 0 && e.buttons & 1) fireOnce = true
    input.fire = !!(e.buttons & 1)
    input.aim = !!(e.buttons & 2)
    return
  }
  if (e.pointerId === finger) control(e)
  else if (document.pointerLockElement === canvas) relativeLook(e)
  else if (drag?.id === e.pointerId) {
    drag.distance += Math.hypot(e.clientX - drag.x, e.clientY - drag.y)
    look(e.clientX - drag.x, e.clientY - drag.y)
    drag.x = e.clientX
    drag.y = e.clientY
  }
})
for (let ev of ['pointerup', 'pointercancel', 'lostpointercapture'])
  document.addEventListener(ev, (e) => {
    if (finger === e.pointerId) {
      finger = null
      resetStick()
    }
    if (firing === e.pointerId) {
      firing = null
      input.fire = false
      $('fire').classList.remove('down')
    }
    if (e.pointerType === 'mouse' && ev === 'pointerup') input.aim = false
    if (drag?.id === e.pointerId) {
      if (ev === 'pointerup' && drag.tap && drag.distance < 12 && performance.now() - drag.t < 240) {
        if (lastTap && drag.t - lastTap.t < 320 && Math.hypot(drag.x - lastTap.x, drag.y - lastTap.y) < 50) {
          game.p.yaw += Math.PI
          lastTap = null
        } else lastTap = drag
      }
      drag = null
    }
  })
// Pointer events alone don't report a second mouse button during a chord.
canvas.addEventListener('mousedown', (e) => {
  if (phase !== 'play') return
  if (e.button === 2) input.aim = true
  if (e.button === 0) input.fire = fireOnce = true
})
document.addEventListener('mouseup', (e) => {
  if (e.button === 2) input.aim = false
  if (e.button === 0 && !touch) input.fire = false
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
      inventory(true)
    } else if (c === 'KeyF')
      document.fullscreenElement ? document.exitFullscreen() : main.requestFullscreen?.().catch(() => {})
    else if (c.startsWith('Digit')) game.gun.equip(+c.at(-1) - 1)
    else
      game.action(
        { KeyV: 'shove', KeyE: 'use', KeyR: 'reload', KeyT: 'torch', KeyQ: 'forget', Space: 'dash' }[c],
      )
  } else if (
    (phase === 'inventory' && ['KeyI', 'Escape', 'Tab'].includes(c)) ||
    (phase === 'pause' && c === 'Escape')
  ) {
    e.preventDefault()
    play()
  } else if (phase === 'settings' && c === 'Escape') $('back').click()
  else if (c === 'Escape' && ['archive', 'confirm', 'broken', 'end'].includes(phase)) home()
})
document.addEventListener('keyup', (e) => keys.delete(e.code))
addEventListener('blur', () => {
  clearInput()
  if (phase === 'play') pause()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && phase === 'play') pause()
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
  write($('vitals').querySelector('b'), Math.ceil(p.hp))
  $('vitals').style.setProperty('--stamina', p.stamina + '%')
  write($('rounds').firstChild, gun.reloading ? '…' : w === 4 ? '∞' : p.arms.mag[w] + ' / ' + p.arms.reserve)
  write($('rounds').lastChild, weapons[w].name)
  $('rounds').classList.toggle('empty', w !== 4 && !p.arms.mag[w] && !gun.reloading)
  $('dot').className = gun.hit ? 'hit' : ''
  $('dot').style.color = gun.killed ? '#ff431f' : 'white'
  const icon = (el, id) => {
    if (el.dataset.glyph !== id) {
      el.dataset.glyph = id
      el.innerHTML = id ? glyph(id) : ''
    }
  }
  $('torch').classList.toggle('lit', p.torch)
  $('lampKey').classList.toggle('lit', p.torch)
  $('aim').classList.toggle('down', !!input.aim)
  if ($('fire').dataset.glyph !== (w === 4 ? 'axe' : 'fire')) {
    icon($('fire'), w === 4 ? 'axe' : 'fire')
    $('fire').setAttribute('aria-label', ($('fire').title = w === 4 ? 'Рубить' : 'Огонь'))
  }
  $('aim').hidden = w === 4
  if (w === 4) input.aim = false
  $('reload').hidden = w === 4
  $('reload').classList.toggle('busy', gun.reloading)
  $('actions').classList.toggle('fresh', !!p.fresh.length)
  const found = $('found')
  found.hidden = !(p.time - p.picked < 1.5)
  if (!found.hidden) {
    if (found.dataset.item !== p.lastFind) {
      found.dataset.item = p.lastFind
      found.innerHTML = emblem(p.lastFind)
    }
    found.style.opacity = Math.min(1, (1.5 - p.time + p.picked) * 3)
  }
  const key = a?.kind || ''
  const targetIcon = key === 'loot' ? 'loot' : key
  icon($('use'), targetIcon || 'use')
  $('use').disabled = !a
  $('use').classList.toggle('available', !!a)
  const near = $('near'),
    text = key === 'loot' ? a.name : ''
  const marker = targetIcon + text
  if (near.dataset.kind !== marker) {
    near.dataset.kind = marker
    near.innerHTML = !touch && a ? '<kbd>E</kbd>' + glyph(targetIcon) : ''
    if (text) near.append(text)
  }
  near.hidden = !!gun.gesture || !a || (touch && !text) || p.heat > 0.47 || p.aim > 0.15
  $('direction').style.opacity = Math.min(1, game.flash * 3)
  $('direction').style.transform = 'rotate(' + ((p.bearing || 0) + p.yaw) + 'rad)'
  write($('text'), p.time < until ? notice : '')
  $('forget').hidden = !has('erase')
  $('dash').hidden = !has('dash')
  let rear =
    has('echo') &&
    game.foes.list.some(
      (e) => e.hp > 0 && Math.hypot(e.x - p.x, e.z - p.z) < 4 && !world.seen(e.x, e.h * 0.7, e.z),
    )
  let fresh =
    has('finderEye') && r.items.find((o) => ['cabinet', 'drawer'].includes(o.kind) && !r.m.used.includes(o.n))
  icon($('tags'), rear ? 'rear' : fresh ? 'drawer' : p.guard ? 'shield' : '')
  $('vitals').classList.toggle('weak', p.hp < 30)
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
    pulse.tick(dt, p, p.heat, has, world.clear, world)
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
    drops: (r.m.drops || []).map(({ id, x, z, kind }) => ({ id, x, z, kind })),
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
frame(0, performance.now() / 1000)
document.body.classList.remove('loading')
requestAnimationFrame(loop)
