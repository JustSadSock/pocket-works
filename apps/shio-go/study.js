import { hashBoard } from './go-engine.js';
import { pointName } from './board.js';
import { evaluatePly } from './bot.js';

const label = (size, m) => (m.pass ? 'Пас' : pointName(size, m.x, m.y));
const side = (c) => (c === 1 ? 'Чёрные' : 'Белые');
const fmt = (x) => x.toFixed(1).replace('.', ',');

export function metrics(rows, color) {
  const seen = rows.filter((r) => r?.color === color);
  if (!seen.length) return null;
  const average = (fn) => seen.reduce((s, r) => s + fn(r), 0) / seen.length;
  const loss = average((r) => r.loss);
  const close = average((r) => Number(r.loss <= 3)) * 100;
  const steady = average((r) => Number(r.loss < 10)) * 100;
  const quality = average((r) => Math.max(0, 100 - 4 * r.loss));
  return {
    count: seen.length,
    loss,
    close,
    steady,
    quality,
    score: Math.round(0.6 * quality + 0.25 * close + 0.15 * steady),
  };
}

export function position(g, index) {
  const board = Uint8Array.from(g.history[index]);
  const history = g.history.slice(Math.max(0, index - 2), index + 1);
  const moves = g.moves.slice(Math.max(0, index - 5), index);
  // On resumption the consecutive pass count goes back to zero.
  let p = 0;
  for (let j = index - 1; j >= 0 && g.moves[j].pass; j--) p++;
  return {
    size: g.size,
    komi: g.komi,
    board,
    history,
    hashes: history.map(hashBoard),
    moves,
    moveNumber: index,
    turn: g.moves[index].color,
    passes: p % 2,
    phase: 'playing',
    dead: [],
    lastMove: moves.at(-1),
    captures: { 1: 0, 2: 0 },
  };
}
let lastRecord, lastRows;
export function study(game, update) {
  const record = JSON.stringify([game.size, game.komi, game.moves]);
  const rows = lastRecord === record ? lastRows : Array(game.moves.length).fill(null);
  lastRecord = record;
  lastRows = rows;
  let cursor = 0,
    worker,
    error = false,
    paused = false;
  const api = {
    rows,
    get error() {
      return error;
    },
    get paused() {
      return paused;
    },
    select(ply) {
      cursor = Math.max(0, ply - 1);
      run();
    },
    pause() {
      paused = true;
      worker?.abort();
      worker = null;
    },
    resume() {
      paused = false;
      error = false;
      run();
    },
    count: () => rows.filter(Boolean).length,
    summary() {
      return [1, 2]
        .map((c) => {
          const m = metrics(rows, c);
          return side(c) + ' ' + (m ? m.score + '/100' : '—');
        })
        .join(' · ');
    },
    panel(ply, preview) {
      const r = rows[ply - 1],
        count = api.count(),
        done = count === rows.length;
      const status = error ? 'Расчёт прерван' : paused ? 'Пауза' : done ? 'Готово' : 'Считаю';
      let line = r
        ? '<b>' +
          side(r.color) +
          ' · ' +
          label(game.size, r.actual) +
          '</b> · ' +
          (r.loss === 0 ? 'Лучший из проверенных' : 'Потеря ' + fmt(r.loss) + ' п. п.')
        : '';
      if (!ply) line = 'Начальная позиция';
      if (preview && r)
        line =
          '<b>' +
          side(r.color) +
          ' · ' +
          label(game.size, r.best) +
          '</b> вместо ' +
          label(game.size, r.actual);
      return (
        '<div class="evalLine">' +
        line +
        '</div>' +
        (r
          ? '<div class="evalLine">' +
            (preview
              ? 'Партия / вариант · ' + fmt(r.playedForecast) + '% / ' + fmt(r.bestForecast) + '%'
              : 'Шанс на победу · ' + fmt(r.before) + ' → ' + fmt(r.after) + '%') +
            '</div>'
          : '') +
        '<div class="evalActions">' +
        (r && r.loss > 0
          ? '<button data-do="compare">' +
            (preview ? 'Вернуть ход' : 'Лучший · ' + label(game.size, r.best)) +
            '</button>'
          : '') +
        '<button data-do="report">Оценки · ' +
        count +
        '/' +
        rows.length +
        '</button>' +
        (done
          ? ''
          : '<button data-do="study-run">' +
            (error ? 'Повторить' : paused ? 'Продолжить' : 'Пауза') +
            '</button>') +
        '</div>' +
        '<small>' +
        (done ? api.summary() : status + ' · KataGo · ' + count + '/' + rows.length) +
        '</small>'
      );
    },
    report() {
      const count = api.count();
      const cards = [1, 2]
        .map((c) => {
          const m = metrics(rows, c);
          return (
            '<div class="rating"><h3>' +
            side(c) +
            '</h3>' +
            (m
              ? '<strong>' +
                m.score +
                '<small> / 100</small></strong><p>Ходов · ' +
                m.count +
                '<br>В среднем · ' +
                fmt(m.loss) +
                ' п. п.</p><p>Качество · ' +
                fmt(m.quality) +
                '<br>В пределах 3 п. п. · ' +
                Math.round(m.close) +
                '%<br>Потеря меньше 10 п. п. · ' +
                Math.round(m.steady) +
                '%</p>'
              : 'Нет оценённых ходов') +
            '</div>'
          );
        })
        .join('');
      const graph = rows
        .map((r, i) =>
          r
            ? '<i style="height:' + (r.color === 1 ? r.after : 100 - r.after) + '%"></i>'
            : '<i class="pending"></i>',
        )
        .join('');
      const entries = rows
        .map(
          (r, i) =>
            '<button class="record" data-do="jump:' +
            (i + 1) +
            '"><span>' +
            (i + 1) +
            ' · ' +
            side(game.moves[i].color) +
            '</span><b>' +
            label(game.size, game.moves[i]) +
            '</b><span>' +
            (r ? label(game.size, r.best) : '…') +
            '</span><span class="' +
            (r?.loss >= 10 ? 'severe' : '') +
            '">' +
            (r ? fmt(r.loss) : '…') +
            '</span></button>',
        )
        .join('');
      return (
        '<p>' +
        (count === rows.length ? 'Итог' : 'Предварительно') +
        ' · ' +
        count +
        ' из ' +
        rows.length +
        ' ходов</p><div class="ratings">' +
        cards +
        '</div><h3>Шанс чёрных · 0–100%</h3><div class="curve">' +
        graph +
        '</div>' +
        '<details><summary>Как считается оценка</summary><p>Локальная сеть KataGo оценивает позицию до и после хода со стороны ходившего. Ничья даёт половину. Это прогноз сети, а не результат партии.</p><p>Сравниваем сыгранный ход, пас и три кандидата сети с учётом захватов и спасений. Для каждого проверяем до двух ответов соперника. Берём худшую оценку после ответа. Лучший вариант имеет наибольшую из этих оценок. Потеря — отставание от него в процентных пунктах. Два паса оцениваются по площади на доске без ручной разметки. Поиск ограничен.</p><p>60% оценки даёт среднее качество (100 минус 4 за каждый потерянный пункт, минимум 0). Ещё 25% — доля ходов с потерей до 3 пунктов включительно. 15% — доля ходов с потерей меньше 10 пунктов. Учитываем только проверенные ходы, включая пасы.</p></details>' +
        '<div class="record legend"><span>Ход</span><span>Сыгран</span><span>Лучший</span><span>− п. п.</span></div>' +
        entries
      );
    },
  };
  async function run() {
    if (worker || paused || error || document.hidden || !rows.includes(null)) return;
    const control = (worker = new AbortController());
    try {
      while (!control.signal.aborted) {
        const i = rows[cursor] ? rows.indexOf(null) : cursor;
        if (i < 0 || !rows.length) break;
        const r = await evaluatePly(position(game, i), game.moves[i], control.signal);
        if (control.signal.aborted) return;
        rows[i] = r;
        update(i + 1);
        await new Promise((resolve) => setTimeout(resolve, 35));
      }
    } catch {
      if (!control.signal.aborted) {
        error = true;
        update();
      }
    } finally {
      if (worker === control) worker = null;
    }
  }
  return api;
}
