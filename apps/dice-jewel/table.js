import { dice } from './geometry.js'
import { icon } from './icons.js'
import { canvasSize, drawDie } from './render.js'
import { makeView } from './table-view.js'
import { strikeBus } from './strike.js'
import { LIMIT, STEP, prepare, pool, tray, lineup, throwDice, receipt, notation } from './toss.js'

const $ = (id) => document.getElementById(id)
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const countOf = (a) => a.reduce((s, n) => s + n, 0)
const blank = () => dice.map(() => 0)
const good = (a) =>
  Array.isArray(a) && a.length === 7 && a.every((n) => Number.isInteger(n) && n >= 0) && countOf(a) <= LIMIT
function goodEntry(entry) {
  return (
    good(entry?.counts) &&
    countOf(entry.counts) > 0 &&
    Number.isInteger(entry.total) &&
    typeof entry.pair === 'boolean' &&
    Array.isArray(entry.rolls) &&
    entry.rolls.length === countOf(entry.counts) &&
    entry.rolls.every(
      (r) =>
        r && Number.isInteger(r.i) && !!dice[r.i] && Number.isInteger(r.value) && /^\d\d?$/.test(r.label),
    ) &&
    entry.counts.every((n, i) => entry.rolls.filter((r) => r.i === i).length === n) &&
    (!entry.pair || (entry.rolls.length === 2 && entry.counts[3] === 1 && entry.counts[4] === 1))
  )
}
function reading(r, pair) {
  return String(pair || r.i === 4 ? r.label : r.value)
}
function describeResult(result) {
  if (result.pair)
    return (
      'D100 · ' +
      result.rolls.find((r) => r.i === 4).label +
      ' и ' +
      result.rolls.find((r) => r.i === 3).label
    )
  if (result.rolls.length === 1) return dice[result.rolls[0].i] + (result.rolls[0].bottom ? ' · снизу' : '')
  if (result.rolls.length > 9) return titleFor(result.rolls.length) + ' · подробнее'
  return result.rolls.map((r) => reading(r, false)).join(' + ')
}
function titleFor(n) {
  const noun = n === 1 ? 'кость' : n >= 2 && n <= 4 ? 'кости' : 'костей'
  return n + ' ' + noun
}

export async function createTable({ state, show, option, sound, save, main }) {
  await prepare()
  const panel = $('table'),
    field = $('tray'),
    hand = $('hand'),
    sheet = $('sheet')
  const bus = strikeBus()
  const view = makeView($('felt'), $('shadows'), $('bodies'), paint)
  let counts = good(state.throws?.counts) ? state.throws.counts.slice() : null
  let history = Array.isArray(state.throws?.history)
    ? state.throws.history.filter(goodEntry).slice(0, 24)
    : []
  let pair = !!state.throws?.pair && counts?.[3] === 1 && counts[4] === 1 && countOf(counts) === 2
  let models = [],
    bodies = [],
    area,
    markers = [],
    result = null,
    selectedAtOpen
  let simulation = null,
    frame = 0,
    previous = 0,
    carry = 0,
    drag = null
  let contacts = {},
    setupKey = ''
  const steps = []
  function persist() {
    state.throws = { counts: counts.slice(), pair, history }
    save()
  }
  function displaySound() {
    const btn = $('tableSound')
    btn.innerHTML = icon(state.sound ? 'speaker' : 'muted')
    btn.title = state.sound ? 'Выключить звук' : 'Включить звук'
    btn.setAttribute('aria-label', btn.title)
    btn.setAttribute('aria-pressed', String(state.sound))
  }
  function refresh() {
    const active = !!simulation
    const count = countOf(counts)
    const notationText = notation(counts, pair)
    for (const [i, step] of steps.entries()) {
      step.count.textContent = counts[i] || '+'
      step.column.classList.toggle('chosen', !!counts[i])
      step.add.setAttribute('aria-label', 'Добавить ' + dice[i] + ', выбрано ' + counts[i])
      step.add.disabled = active || count >= LIMIT
      step.sub.disabled = active || !counts[i]
    }
    $('seven').disabled = $('percent').disabled = $('rollLog').disabled = $('tableHelp').disabled = active
    $('empty').disabled = active || !count
    $('roll').disabled = active || !count
    $('rollTitle').textContent = active ? 'В движении…' : result ? 'Ещё раз' : 'Бросить'
    $('amount').textContent = count ? titleFor(count) : ''
    $('percent').setAttribute('aria-pressed', String(pair))
    $('details').hidden = !result
    $('prompt').hidden = !!result
    $('prompt').textContent = active
      ? 'Кости катятся…'
      : !count
        ? 'Выберите кости внизу'
        : count === LIMIT
          ? 'Выбрано 20 из 20'
          : notationText
    $('prompt').classList.toggle('compact', notationText.length > 22)
    $('prompt').title = notationText
    if (!result) $('readings').replaceChildren()
    $('trayMessage').textContent = !count
      ? 'Нажмите на кость, чтобы добавить её'
      : !active && !result && !history.length && count <= 7
        ? 'Бросьте свайпом по сукну'
        : ''
    if (result) {
      $('sum').textContent = String(result.total)
      $('terms').textContent = describeResult(result)
      $('details').setAttribute('aria-label', 'Итог ' + result.total + '. Показать результаты по костям')
    }
  }
  function areaNow() {
    return tray(models.length, field.clientWidth / Math.max(1, field.clientHeight))
  }
  function paint() {
    if (panel.hidden || !area) return
    markers = view.render(bodies, area) || []
    if (result) labels()
  }
  function labels() {
    const host = $('readings')
    host.replaceChildren()
    const w = field.clientWidth,
      h = field.clientHeight,
      placed = []
    const compact = markers.length > 10 || w < 350 || h < 320
    host.classList.toggle('small', compact)
    const half = compact ? 11 : 14
    for (const m of markers) {
      let best = Infinity,
        point
      for (const angle of [0, -0.75, 0.75, Math.PI, -2.39, 2.39, -1.57, 1.57]) {
        const r = m.radius * 0.88 + half * 0.58
        const x = Math.min(w - half - 4, Math.max(half + 4, m.x + r * Math.sin(angle)))
        const y = Math.min(h - half - 4, Math.max(half + 4, m.y + r * Math.cos(angle)))
        const cost =
          Math.abs(angle) * 0.09 +
          placed.reduce((s, p) => s + Math.max(0, half * 2 + 2 - Math.hypot(x - p.x, y - p.y)) * 12, 0) +
          markers.reduce(
            (s, p) => s + Math.max(0, p.radius * 0.82 + half * 0.5 - Math.hypot(x - p.x, y - p.y)),
            0,
          )
        if (cost < best) {
          best = cost
          point = { x, y }
        }
      }
      placed.push(point)
      const chip = document.createElement('span')
      chip.style.left = point.x + 'px'
      chip.style.top = point.y + 'px'
      chip.textContent = reading(result.rolls[bodies.indexOf(m.id)], result.pair)
      host.append(chip)
    }
  }
  function reset() {
    endDrag()
    models = pool(state.set, counts)
    area = areaNow()
    result = null
    contacts = {}
    bodies = lineup(models, area)
    refresh()
    paint()
  }
  function applyCounts(next, d100 = false) {
    if (simulation || !good(next)) return
    counts = next
    pair = d100
    reset()
    persist()
    sound('click')
  }
  for (const [i, label] of dice.entries()) {
    const column = document.createElement('div')
    column.innerHTML =
      '<button class="addDie"><canvas aria-hidden="true"></canvas><span>' +
      label +
      '</span><b></b></button><button class="removeDie" aria-label="Убрать ' +
      label +
      '">' +
      icon('minus') +
      '</button>'
    const add = column.firstChild,
      sub = column.lastChild
    add.title = 'Добавить ' + label
    sub.title = 'Убрать ' + label
    add.onclick = () => applyCounts(counts.map((n, j) => n + (i === j)))
    sub.onclick = () => applyCounts(counts.map((n, j) => n - (i === j)))
    hand.append(column)
    steps.push({ column, add, sub, count: add.lastChild })
  }
  $('seven').onclick = () => applyCounts(dice.map(() => 1))
  $('percent').onclick = () => applyCounts([0, 0, 0, 1, 1, 0, 0], true)
  $('empty').onclick = () => applyCounts(blank())
  $('tableSound').onclick = () => {
    state.sound = !state.sound
    displaySound()
    bus.unlock(state.sound)
    persist()
    if (state.sound) sound()
  }
  function open() {
    const selection = state.all ? 'all' : state.selected
    if (!counts || !countOf(counts) || (selectedAtOpen !== undefined && selection !== selectedAtOpen)) {
      counts = dice.map((_, i) => Number(state.all || i === state.selected))
      pair = false
    }
    selectedAtOpen = selection
    panel.hidden = false
    main.hidden = true
    const key = JSON.stringify(state.set)
    if (key !== setupKey) {
      view.clear()
      for (const [i, step] of steps.entries()) {
        const canvas = step.add.firstChild
        drawDie(canvasSize(canvas, 64, 64, 2), i, state.set[i], 32, 31, 30, undefined, 0, true)
      }
      setupKey = key
    }
    displaySound()
    reset()
    $('leaveTable').focus({ preventScroll: true })
  }
  function leave() {
    bus.unlock(false)
    cancelAnimationFrame(frame)
    frame = 0
    simulation?.release()
    simulation = null
    endDrag()
    panel.hidden = true
    main.hidden = false
    $('toTable').focus({ preventScroll: true })
  }
  function details(entry, focus) {
    show(entry.pair ? 'Процентный бросок' : 'Итог · ' + entry.total)
    const list = document.createElement('div')
    list.className = 'results'
    entry.rolls.forEach((r, j) => {
      const row = document.createElement('div')
      const mark = r.bottom ? ' · снизу' : ''
      const value = r.i === 3 && r.label === '0' && !entry.pair ? '0 → 10' : r.label
      row.textContent = dice[r.i] + mark
      const num = document.createElement('b')
      num.textContent = value
      row.append(num)
      if (j === focus) row.className = 'chosen'
      list.append(row)
    })
    const sum = document.createElement('div')
    sum.textContent = entry.pair ? 'D100' : 'Сумма'
    const total = document.createElement('b')
    total.textContent = entry.total
    sum.append(total)
    list.append(sum)
    $('content').append(list)
    if (focus !== undefined) list.children[focus].scrollIntoView({ block: 'nearest' })
  }
  $('details').onclick = () => details(result)
  $('rollLog').onclick = () => {
    show('История бросков')
    if (!history.length) {
      $('content').innerHTML = '<p>Бросьте кости. Здесь сохранятся 24 последних результата.</p>'
      return
    }
    for (const entry of history) {
      const row = option(notation(entry.counts, entry.pair), () => {
        details(entry)
        option('Взять такой же состав', () => {
          sheet.close()
          applyCounts(entry.counts.slice(), entry.pair)
        })
      })
      const num = document.createElement('b')
      num.textContent = entry.total
      num.style.marginLeft = 'auto'
      row.append(num)
    }
  }
  $('tableHelp').onclick = () => {
    show('Как бросать')
    $('content').innerHTML =
      '<p>Нажимайте на кости, чтобы добавить их. Минус убирает одну. Одновременно можно бросить до 20 костей.</p><p>Нажмите «Бросить» или смахните по столу. Направление и скорость свайпа влияют на бросок. Нажмите на итог или на остановившуюся кость, чтобы увидеть подробности.</p><p>Считается самая обращённая вверх грань с цифрой. У пирамидальной D4 читается нижняя. У кристалла D4 читается верхняя.</p><p>На отдельной D10 ноль означает 10, на D% две цифры обозначают десятки от 00 до 90. Нажмите D100 для совместного чтения пары. В этом режиме 00 и 0 дают 100.</p><p>Форма влияет на ход броска. У вытянутых костей и крупных срезов шансы граней могут отличаться.</p>'
  }
  function settle() {
    result = { ...receipt(bodies, pair), counts: counts.slice() }
    history.unshift(result)
    history = history.slice(0, 24)
    simulation = null
    refresh()
    labels()
    persist()
    if (!reduced.matches)
      $('sum').animate(
        [
          { transform: 'scale(.78)', opacity: 0.1 },
          { transform: 'scale(1)', opacity: 1 },
        ],
        { duration: 245, easing: 'ease-out' },
      )
  }
  function fail() {
    simulation?.release()
    simulation = null
    reset()
    $('trayMessage').textContent = 'Не удалось бросить. Попробуйте ещё раз.'
  }
  function animate(now) {
    frame = 0
    if (!simulation || document.hidden) return
    const impacts = []
    const impact = (hit) => {
      contacts[hit.type] = (contacts[hit.type] || 0) + 1
      impacts.push(hit)
    }
    try {
      if (reduced.matches) {
        for (let k = 0; k < 60 && !simulation.done; k++) simulation.step(impact)
        if (simulation.done) {
          paint()
          settle()
          if (state.sound) bus.play(impacts.slice(-2))
          return
        }
      } else {
        carry += Math.min(0.067, Math.max(0, (now - previous) / 1000))
        while (carry >= STEP && !simulation.done) {
          simulation.step(impact)
          carry -= STEP
        }
        paint()
        if (state.sound) bus.play(impacts)
        if (simulation.done) {
          settle()
          return
        }
      }
      previous = now
      frame = requestAnimationFrame(animate)
    } catch {
      fail()
    }
  }
  function launch(aim) {
    if (simulation || !models.length || panel.hidden || sheet.open) return
    endDrag()
    bus.unlock(state.sound)
    try {
      area = areaNow()
      contacts = {}
      simulation = throwDice(models, area, aim)
      bodies = simulation.bodies
      result = null
      carry = 0
      refresh()
      previous = performance.now()
      frame = requestAnimationFrame(animate)
    } catch {
      fail()
    }
  }
  $('roll').onclick = () => launch()
  $('leaveTable').onclick = leave
  const arrow = $('aim')
  function endDrag() {
    drag = null
    arrow.setAttribute('hidden', '')
  }
  field.onpointerdown = (e) => {
    if (simulation || !models.length || drag || e.button !== 0) return
    const rect = field.getBoundingClientRect()
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      started: e.timeStamp,
      left: rect.left,
      top: rect.top,
    }
    field.setPointerCapture(e.pointerId)
  }
  field.onpointermove = (e) => {
    if (!drag || drag.id !== e.pointerId) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    const length = Math.hypot(dx, dy)
    arrow.toggleAttribute('hidden', length < 20)
    if (length < 20) return
    const x = drag.x - drag.left,
      y = drag.y - drag.top
    arrow.firstChild.setAttribute(
      'd',
      'M' +
        x +
        ' ' +
        y +
        'l' +
        dx +
        ' ' +
        dy +
        'm' +
        ((-dx - dy * 0.58) * 12) / length +
        ' ' +
        ((-dy + dx * 0.58) * 12) / length +
        'L' +
        (x + dx) +
        ' ' +
        (y + dy) +
        'l' +
        ((-dx + dy * 0.58) * 12) / length +
        ' ' +
        ((-dy - dx * 0.58) * 12) / length,
    )
  }
  field.onpointerup = (e) => {
    if (!drag || e.pointerId !== drag.id) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y,
      len = Math.hypot(dx, dy)
    const speed = 10 + Math.min(19, (len * 17) / Math.max(70, e.timeStamp - drag.started))
    const x = e.clientX - drag.left,
      y = e.clientY - drag.top
    endDrag()
    if (len >= 28) launch([(speed * dx) / len, (-speed * dy) / len])
    else if (result && len < 10) {
      const labelIndex = [...$('readings').children].findIndex(
        (el) => Math.hypot(el.offsetLeft - x, el.offsetTop - y) < 17,
      )
      const hit =
        markers[labelIndex] ||
        markers
          .slice()
          .reverse()
          .find((m) => Math.hypot(x - m.x, y - m.y) <= m.radius * 1.1)
      if (hit) details(result, bodies.indexOf(hit.id))
    }
  }
  field.onlostpointercapture = field.onpointercancel = endDrag
  document.addEventListener('keydown', (e) => {
    if (panel.hidden || sheet.open) return
    if (e.key === 'Escape') leave()
    if (e.code === 'Space' && e.target === document.body) {
      e.preventDefault()
      launch()
    }
  })
  document.addEventListener('visibilitychange', () => {
    if (panel.hidden) return
    if (document.hidden) {
      cancelAnimationFrame(frame)
      frame = 0
      bus.unlock(false)
      endDrag()
    } else if (simulation) {
      previous = performance.now()
      bus.unlock(state.sound)
      frame = requestAnimationFrame(animate)
    } else paint()
  })
  new ResizeObserver(() => {
    if (panel.hidden || simulation) return
    if (result) paint()
    else reset()
  }).observe(field)
  return {
    open,
    inspect: () => ({
      visible: !panel.hidden,
      counts: counts?.slice(),
      pair,
      engine: view.mode,
      rolling: !!simulation,
      contacts: { ...contacts },
      result,
      history: history.length,
    }),
  }
}
