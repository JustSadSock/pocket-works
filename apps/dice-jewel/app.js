import { installMobileRuntime } from '../../shared/mobile-runtime.js'
import { createVersionedStore } from '../../shared/capabilities/storage.js'
import { createWorkshopMode } from '../../shared/workshop-mode.js'
import { dice } from './geometry.js'
import { starter, valid, clone, randomize, stones, metals, scripts, styles, finishes } from './stone.js'
import { drawDie, canvasSize } from './render.js'
import { createStage, drawSet, tap } from './stage.js'
import { glb } from './export.js'
import { icon, shapes } from './icons.js'

// serviceWorker.register('./sw.js') is owned by shared/update-manager.js.
installMobileRuntime()
const $ = (id) => document.getElementById(id)
const find = (selector) => [...document.querySelectorAll(selector)]
const main = document.querySelector('main')
const model = $('model'),
  sheet = $('sheet'),
  content = $('content')
let noticeTimer
function notify(text) {
  $('notice').textContent = text
  clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => ($('notice').textContent = ''), 2300)
}
function validSet(set) {
  return Array.isArray(set) && set.length === 7 && set.every(valid)
}
const identity = { storageNamespace: 'pocket-works:dice-jewel' }
const store = createVersionedStore({
  namespace: identity.storageNamespace,
  version: 1,
  defaults: {
    selected: 6,
    set: dice.map((_, i) => ({ ...starter, seed: starter.seed + i * 37 })),
    collection: [],
    linked: true,
    sound: true,
  },
  validate: (s) =>
    validSet(s?.set) &&
    Number.isInteger(s.selected) &&
    !!dice[s.selected] &&
    typeof s.linked === 'boolean' &&
    typeof s.sound === 'boolean' &&
    Array.isArray(s.collection) &&
    s.collection.every((p) => typeof p?.name === 'string' && validSet(p.set)),
  onError: () => notify('Не удалось прочитать хранилище устройства'),
})
const state = { ...store.getAll(), all: false, split: false }
const past = [],
  future = []
let tab = 0,
  liveEdit = null,
  thumbnailFrame
const current = () => state.set[state.selected]
function save() {
  const { selected, set, collection, linked, sound, throws } = state
  const ok = store.replace({ selected, set, collection, linked, sound, throws })
  if (!ok) notify('Память недоступна. Изменения останутся до закрытия.')
  return ok
}
createWorkshopMode({
  appName: 'Огранка',
  version: '0.2.0',
  cachePrefix: 'dice-jewel-',
  ...identity,
  onReset() {
    store.reset()
    location.reload()
  },
})
$('workshop').addEventListener('click', () => sheet.close())
function sound(kind = 'click') {
  if (state.sound) tap(kind, state.selected)
}
const stage = createStage(model, state, select)
const pressed = (button, yes) => button.setAttribute('aria-pressed', String(yes))
const setIcon = (element, name) => {
  element.innerHTML = icon(name)
}
for (const el of find('[data-i]')) setIcon(el, el.dataset.i)
dice.forEach((name, i) => {
  const item = document.createElement('button')
  item.innerHTML = '<canvas aria-hidden="true"></canvas>' + name
  item.onclick = () => select(i)
  $('rack').append(item)
})
function choices(id, field, names, markup) {
  names.forEach((name, i) => {
    const button = document.createElement('button')
    button.dataset.option = field
    button.dataset.value = i
    button.title = name
    button.setAttribute('aria-label', name)
    button.innerHTML = markup ? markup(i, name) : name
    button.onclick = () => {
      if (current()[field] === i && (!state.linked || state.set.every((d) => d[field] === i))) return
      checkpoint()
      change({ [field]: i })
      refresh()
      if (field === 'style') stage.reset(0.65)
      if (field === 'setting') stage.reset(0.23)
      sound(field === 'style' ? 'build' : 'click')
    }
    $(id).append(button)
  })
}
choices('variants', 'style', styles, (i, n) => shapes[i] + n)
choices(
  'stones',
  'stone',
  stones.map((s) => s[0]),
  (i) => {
    const [, a, b, c, d] = stones[i]
    return (
      '<i style="background:radial-gradient(circle at 34% 24%,' +
      d +
      ',' +
      c +
      ' 15%,' +
      b +
      ' 50%,' +
      a +
      ')"></i>'
    )
  },
)
choices(
  'metals',
  'metal',
  metals.map((s) => s[0]),
  (i) => {
    const [, a, b, c, d] = metals[i]
    return '<i style="background:linear-gradient(130deg,' + [a, c, d, b, c, a].join(',') + ')"></i>'
  },
)
const inserts = [
  'M18 3 33 30H3Zm0 8 9 16H9Z',
  'M18 3 33 30H3ZM25 21a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
  'M18 3 33 30H3Zm0 8 3 8 7 2-7 2-3 6-3-6-7-2 7-2Z',
]
choices(
  'settings',
  'setting',
  ['Грань', 'Камея', 'Звезда'],
  (i, n) =>
    '<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.5"><path d="' +
    inserts[i] +
    '"/></svg>' +
    n,
)
$('grain').onclick = () => {
  checkpoint()
  const seed = Math.floor(Math.random() * 990000)
  state.set.forEach((d, i) => {
    if (state.linked || i === state.selected) d.seed = seed + 37 * i
  })
  refresh()
  sound()
}
choices('finishes', 'finish', finishes)
choices('scripts', 'font', scripts, (i, n) => '<b>20</b>' + n)
choices('inks', 'ink', ['В тон оправе', 'Слоновая кость', 'Тушь'])
function thumbnails() {
  thumbnailFrame = 0
  find('#rack button').forEach((button, i) => {
    const canvas = button.firstChild
    const key = JSON.stringify(state.set[i])
    if (key === canvas.dataset.key) return
    canvas.dataset.key = key
    drawDie(canvasSize(canvas, 64, 64, 2), i, state.set[i], 32, 31, 30, undefined, 0, true)
  })
}
function refresh(write = true) {
  const d = current()
  pressed($('group'), state.all)
  pressed($('spread'), state.split)
  $('group').lastElementChild.textContent = state.all ? dice[state.selected] : 'Все 7'
  $('spread').lastElementChild.textContent = state.split ? 'Собрать' : 'Разобрать'
  $('spread').hidden = state.all
  $('scope').children[1].textContent = state.linked ? 'Весь набор' : 'Только ' + dice[state.selected]
  setIcon($('scope').firstElementChild, state.linked ? 'link' : 'mark')
  $('shuffle').lastElementChild.textContent = state.linked
    ? 'Случайный набор'
    : 'Случайная ' + dice[state.selected]
  $('metalLabel').textContent = metals[d.metal][0]
  $('stoneLabel').textContent = stones[d.stone][0]
  $('grain').disabled = d.finish === 2
  $('undo').disabled = !past.length
  $('redo').disabled = !future.length
  find('[data-tab]').forEach((btn, i) => pressed(btn, i === tab))
  find('.page').forEach((el, i) => (el.hidden = i !== tab))
  find('#rack button').forEach((btn, i) => pressed(btn, !state.all && i === state.selected))
  find('[data-option]').forEach((el) => pressed(el, d[el.dataset.option] === Number(el.dataset.value)))
  for (const input of find('input[type=range]')) {
    input.value = d[input.dataset.field]
    input.style.setProperty('--pct', (100 * (input.value - input.min)) / (input.max - input.min) + '%')
    input.nextElementSibling.textContent = input.value + '%'
  }
  if (!thumbnailFrame) thumbnailFrame = requestAnimationFrame(thumbnails)
  stage.request()
  if (write) save()
}
function select(i) {
  state.selected = i
  state.all = false
  stage.reset()
  refresh()
  sound()
}
function checkpoint(set = state.set) {
  past.push(clone(set))
  if (past.length > 64) past.shift()
  future.length = 0
}
function change(patch) {
  state.set.forEach((d, i) => {
    if (state.linked || i === state.selected) Object.assign(d, patch)
  })
}
function restore(source, target) {
  if (!source.length) return
  target.push(state.set)
  state.set = source.pop()
  stage.reset(0.25)
  refresh()
  sound()
}
$('undo').onclick = () => restore(past, future)
$('redo').onclick = () => restore(future, past)
find('[data-tab]').forEach(
  (button, i) =>
    (button.onclick = () => {
      tab = i
      refresh(false)
    }),
)
for (const input of find('input[type=range]')) {
  input.oninput = () => {
    if (!liveEdit) {
      liveEdit = clone(state.set)
      checkpoint(liveEdit)
    }
    change({ [input.dataset.field]: Number(input.value) })
    refresh(false)
  }
  input.onchange = () => {
    liveEdit = null
    save()
    sound()
  }
  input.onpointercancel = () => {
    if (!liveEdit) return
    state.set = past.pop()
    liveEdit = null
    refresh()
  }
}
$('shuffle').onclick = () => {
  checkpoint()
  const d = randomize(current())
  change(d)
  if (state.linked) state.set.forEach((p, i) => (p.seed = (p.seed + 37 * i) % 1000000))
  stage.reset(1.48)
  refresh()
  sound('build')
}
$('group').onclick = () => {
  state.all = !state.all
  state.split = false
  stage.reset(0.18)
  refresh(false)
}
$('spread').onclick = () => {
  state.split = !state.split
  refresh(false)
  sound('open')
}
function focusMode(on) {
  main.classList.toggle('focus', on)
  let btn = $('showcase')
  btn.title = on ? 'К редактору' : 'На весь экран'
  btn.setAttribute('aria-label', btn.title)
  setIcon(btn, on ? 'shrink' : 'expand')
}
$('showcase').onclick = () => focusMode(!main.classList.contains('focus'))
document.addEventListener('keydown', (e) => {
  if (sheet.open || main.hidden) return
  if (e.key === 'Escape') focusMode(false)
  if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') {
    e.preventDefault()
    if (e.shiftKey) $('redo').click()
    else $('undo').click()
  }
})
function show(title, menu = false) {
  $('heading').textContent = title
  $('workshop').hidden = !menu
  content.replaceChildren()
  if (!sheet.open) sheet.showModal()
}
function option(text, action, active) {
  const button = document.createElement('button')
  button.className = 'menuitem'
  button.textContent = text
  button.onclick = action
  if (active !== undefined) {
    pressed(button, active)
    if (active) button.insertAdjacentHTML('beforeend', icon('check'))
  }
  content.append(button)
  return button
}
$('close').onclick = () => sheet.close()
sheet.onclick = (e) => {
  if (e.target !== sheet) return
  const r = sheet.getBoundingClientRect()
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) sheet.close()
}
$('scope').onclick = () => {
  show('Что изменить?')
  for (const linked of [true, false])
    option(
      linked ? 'Весь набор' : 'Только ' + dice[state.selected],
      () => {
        state.linked = linked
        if (!linked) state.all = false
        refresh()
        sheet.close()
      },
      state.linked === linked,
    )
}
function saveDialog() {
  show('Сохранить набор')
  content.innerHTML =
    '<form><canvas aria-hidden="true"></canvas><input required maxlength="36" aria-label="Название набора" autocomplete="off"><button class="primary">Сохранить</button></form>'
  const input = content.querySelector('input')
  input.value = stones[current().stone][0] + ' · ' + (state.collection.length + 1)
  input.onfocus = () => input.select()
  input.oninput = () => input.setCustomValidity('')
  const canvas = content.querySelector('canvas')
  drawSet(canvasSize(canvas, 360, 236, 2), state.set, 360, 236)
  content.firstChild.onsubmit = (e) => {
    e.preventDefault()
    const name = input.value.trim()
    if (!name) {
      input.setCustomValidity('Введите название')
      input.reportValidity()
      return
    }
    state.collection.unshift({ name, set: clone(state.set) })
    if (!save()) {
      state.collection.shift()
      input.setCustomValidity('Не удалось сохранить. Проверьте свободное место.')
      input.reportValidity()
      return
    }
    sheet.close()
    sound('build')
    notify('Набор в коллекции')
  }
}
$('save').onclick = saveDialog
function library() {
  show('Коллекция')
  if (!state.collection.length) {
    content.innerHTML = '<p>Здесь появятся ваши наборы. Сохраните первый, чтобы вернуться к нему позже.</p>'
    option('Сохранить текущий набор', saveDialog).className = 'primary'
  }
  for (const entry of state.collection) {
    const row = document.createElement('div')
    row.className = 'saved'
    row.innerHTML = '<button><canvas></canvas><span></span></button><button>' + icon('trash') + '</button>'
    row.querySelector('span').textContent = entry.name
    row.lastChild.setAttribute('aria-label', 'Удалить ' + entry.name)
    content.append(row)
    drawDie(
      canvasSize(row.querySelector('canvas'), 60, 68, 2),
      6,
      entry.set[6],
      30,
      33,
      27,
      undefined,
      0,
      true,
    )
    row.firstChild.onclick = () => {
      checkpoint()
      state.set = clone(entry.set)
      state.all = true
      state.split = false
      sheet.close()
      stage.reset()
      refresh()
      sound('build')
    }
    row.lastChild.onclick = () => {
      show('Удалить набор?')
      const text = document.createElement('p')
      text.textContent = '«' + entry.name + '» исчезнет из коллекции на этом устройстве.'
      content.append(text)
      option('Удалить', () => {
        const i = state.collection.indexOf(entry)
        state.collection.splice(i, 1)
        if (!save()) state.collection.splice(i, 0, entry)
        library()
      }).classList.add('danger')
      option('Отмена', library)
    }
  }
}
$('library').onclick = library
async function download(extension) {
  sheet.close()
  const file =
    'ogranka-' + (state.all ? 'set' : dice[state.selected].replace('%', 'percent')) + '.' + extension
  try {
    notify('Подготовка файла…')
    const blob =
      extension === 'glb'
        ? await glb(clone(state))
        : await new Promise((resolve) => stage.photo().toBlob(resolve))
    if (!blob) throw Error('Export')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = file
    document.body.append(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(a.href), 60000)
    notify('Файл ' + extension.toUpperCase() + ' готов')
  } catch {
    notify('Не удалось создать файл')
  }
}
$('more').onclick = () => {
  show('Огранка', true)
  for (const type of ['glb', 'png']) {
    option('Скачать ' + type.toUpperCase() + ' · ' + (state.all ? 'весь набор' : dice[state.selected]), () =>
      download(type),
    ).insertAdjacentHTML('beforeend', icon('download'))
  }
  option('Вернуть исходный ракурс', () => {
    stage.reset(0.2)
    sheet.close()
  })
  const audio = option('', () => {
    state.sound = !state.sound
    audio.textContent = label()
    save()
    sound('open')
  })
  const label = () => (state.sound ? 'Звук включён' : 'Звук выключен')
  audio.textContent = label()
  option('Как пользоваться', () => {
    show('Как пользоваться')
    content.innerHTML =
      '<p>Вращайте кость пальцем или стрелками. Кнопка «Разобрать» отделит грани от сердцевины. В режиме «Все 7» коснитесь нужной кости.</p><p>По умолчанию правки меняют весь набор. Нажмите «Весь набор», чтобы редактировать только выбранную кость. Случайная генерация учитывает этот выбор.</p><p>Закладка сохраняет копию на этом устройстве. В меню можно скачать снимок PNG или 3D-модель GLB с отдельными вставками.</p><p>На «Столе» можно собрать бросок из своих костей. Форма влияет на вероятность выпадения граней. Допуски для печати не рассчитываются.</p>'
  })
}
let table
$('toTable').onclick = async () => {
  const btn = $('toTable')
  btn.disabled = true
  btn.setAttribute('aria-busy', 'true')
  const loading = setTimeout(() => notify('Готовим стол…'), 180)
  try {
    if (!table) {
      const { createTable } = await import('./table.js')
      table = await createTable({ state, save, show, option, sound, main })
    }
    clearTimeout(loading)
    $('notice').textContent = ''
    table.open()
  } catch {
    main.hidden = false
    $('table').hidden = true
    clearTimeout(loading)
    notify('Стол не загрузился. Повторите попытку.')
  } finally {
    btn.disabled = false
    btn.removeAttribute('aria-busy')
  }
}
window.addEventListener('pagehide', save)
window.__AI_TEST_STATE__ = () => ({
  selected: dice[state.selected],
  set: clone(state.set),
  all: state.all,
  split: state.split,
  linked: state.linked,
  collection: state.collection.length,
  table: table?.inspect() || null,
})
refresh(false)
