import { swings } from './moments.js';
import { hashBoard } from './go-engine.js';
import { pointName } from './board.js';
import { evaluatePly } from './bot.js';

const label = (size, m) => (m.pass ? 'Пас' : pointName(size, m.x, m.y));
const side = (c) => (c === 1 ? 'Чёрные' : 'Белые');
const fmt = (x) => x.toFixed(1).replace('.', ',');

const glyph = { played: '<i class="playedDot"></i>', best: '<i class="bestStar">✦</i>' };
function medallion(rows, color) {
  const m = metrics(rows, color);
  return (
    '<span class="medal"><i class="disk c' +
    color +
    '"></i>' +
    side(color) +
    '<strong style="--rating:' +
    (m?.score ?? 0) +
    '%">' +
    (m?.score ?? '–') +
    '</strong></span>'
  );
}
// Keep gaps for positions KataGo has not evaluated yet.
function chart(rows) {
  const x = (i) => (400 * i) / (rows.length || 1);
  const black = (r, v) => (r.color === 1 ? v : 100 - v);
  let start = 0,
    edge = '',
    areas = '';
  // A continuous run uses one ivory base and one black silhouette to avoid seams.
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (!r) continue;
    if (!edge) {
      start = x(i);
      edge = 'M' + start + ' ' + black(r, r.before);
    }
    const prev = rows[i - 1];
    const a = prev ? black(prev, prev.after) : black(r, r.before);
    const b = black(r, r.after);
    edge += 'C' + x(i + 0.34) + ' ' + a + ' ' + x(i + 0.66) + ' ' + b + ' ' + x(i + 1) + ' ' + b;
    if (!rows[i + 1]) {
      areas +=
        '<path fill="#f7e7c6" d="M' +
        start +
        ' 0H' +
        x(i + 1) +
        'V100H' +
        start +
        'Z"/><path fill="#191918" d="' +
        edge +
        'V0H' +
        start +
        'Z"/>';
      edge = '';
    }
  }
  return '<svg viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true">' + areas + '</svg>';
}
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
export function study(game, update, saved) {
  const record = JSON.stringify([game.size, game.komi, game.handicap, game.moves]);
  const rows = saved ?? (lastRecord === record ? lastRows : Array(game.moves.length).fill(null));
  lastRecord = record;
  lastRows = rows;
  let cursor = 0,
    worker,
    error = false,
    failedPly = 0,
    paused = false;
  const api = {
    rows,
    get error() {
      return error;
    },
    get status() {
      if (error)
        return (
          {
            download: 'Модель недоступна',
            binary: 'Модель повреждена',
            model: 'Ошибка модели',
            worker: 'KataGo не запустился',
            timeout: 'Превышено время',
            illegal: 'Проверьте запись',
            search: 'Ошибка расчёта',
          }[error] || 'Ошибка разбора'
        );
      return paused
        ? 'На паузе'
        : api.count() === rows.length
          ? 'Готово'
          : api.count()
            ? 'Анализ'
            : 'Запуск KataGo';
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

    panel(ply, preview) {
      const r = rows[ply - 1],
        actual = game.moves[ply - 1],
        count = api.count(),
        done = count === rows.length;
      const same = r && (r.actual.pass ? r.best.pass : r.actual.x === r.best.x && r.actual.y === r.best.y);
      const comparing = preview && Number.isFinite(r?.bestForecast) && Number.isFinite(r?.playedForecast);
      const before = comparing ? r.playedForecast : r?.before;
      const after = comparing ? r.bestForecast : r?.after;
      const tone = comparing ? 'good' : !r ? 'pending' : r.loss <= 3 ? 'good' : r.loss < 10 ? 'fair' : 'miss';
      const grade = !r
        ? actual
          ? error
            ? 'Нет оценки'
            : paused
              ? 'Пауза'
              : 'Расчёт…'
          : 'Начало'
        : same
          ? 'Лучший'
          : r.loss <= 3
            ? 'Точно'
            : r.loss < 10
              ? 'Неточность'
              : 'Ошибка';
      return (
        '<div class="moveView ' +
        tone +
        '"><div class="movePair"><span class="actual">' +
        (actual
          ? (same || preview ? glyph.best : glyph.played) +
            (preview ? 'Вариант' : 'Ход') +
            ' <b>' +
            label(game.size, preview ? r.best : actual) +
            '</b>'
          : 'До первого хода') +
        '</span>' +
        (r && !same
          ? '<button class="bestMove" title="Нажмите для сравнения или удерживайте для просмотра" aria-pressed="' +
            preview +
            '" data-do="compare">' +
            (preview ? glyph.played : glyph.best) +
            (preview ? 'Вернуть' : 'Лучше') +
            ' <b>' +
            label(game.size, preview ? r.actual : r.best) +
            '</b></button>'
          : '') +
        '<span class="quality" title="Потеря шанса против лучшего проверенного хода">' +
        (comparing ? 'Лучше' : grade) +
        (r && r.loss >= 0.05 ? '<small>' + (comparing ? '+' : '−') + fmt(r.loss) + ' п. п.</small>' : '') +
        '</span></div>' +
        (error
          ? '<div class="studyError" role="alert">' + api.status + ' · ход ' + failedPly + '</div>'
          : r
            ? '<div class="odds"><small>' +
              (comparing ? 'С ответом' : preview ? 'В партии' : side(r.color)) +
              '</small><span>' +
              fmt(before) +
              '%</span><i style="--old:' +
              before +
              '%;--now:' +
              after +
              '%"></i><b>' +
              fmt(after) +
              '%</b></div>'
            : '') +
        '</div>' +
        '<div class="reviewFoot"><button data-do="report" aria-label="Оценки игроков и список ходов">' +
        medallion(rows, 1) +
        medallion(rows, 2) +
        '<span>›</span></button>' +
        (done
          ? ''
          : '<button data-do="study-run" aria-label="' +
            (error ? 'Повторить' : paused ? 'Продолжить' : 'Пауза') +
            '">' +
            (error ? '↻' : paused ? '▶' : 'Ⅱ') +
            '') +
        '<span class="studyMeter" role="status"><small class="progressNote">' +
        (error ? 'Повторить' : api.status) +
        ' <b>' +
        count +
        '/' +
        rows.length +
        '</b></small>' +
        '<progress aria-label="Разобрано ходов" value="' +
        count +
        '" max="' +
        Math.max(1, rows.length) +
        '"></progress></span>' +
        (done ? '' : '</button>') +
        '</div>'
      );
    },
    chart: () => chart(rows),
    report() {
      const count = api.count();
      const cards = [1, 2]
        .map((c) => {
          const m = metrics(rows, c);
          return (
            '<div class="rating">' +
            medallion(rows, c) +
            (m
              ? [
                  [m.quality, 'Качество'],
                  [m.close, 'Точные'],
                  [m.steady, 'Без ошибок'],
                ]
                  .map(
                    ([v, name]) =>
                      '<div class="metric">' +
                      name +
                      '<b>' +
                      Math.round(v) +
                      (name === 'Качество' ? '' : '%') +
                      '</b><i style="--value:' +
                      v +
                      '%"></i></div>',
                  )
                  .join('') +
                '<small>' +
                m.count +
                ' ход. · −' +
                fmt(m.loss) +
                ' п. п. в среднем</small>'
              : '<small>Пока нет ходов</small>') +
            '</div>'
          );
        })
        .join('');
      const events = swings(rows);
      const highlights = events.length
        ? '<section class="highlights"><h3>Переломные ходы</h3>' +
          events
            .map(
              ({ i, r }) =>
                '<button data-do="pivot:' +
                (i + 1) +
                '"><span class="disk c' +
                r.color +
                '"></span><span>Ход ' +
                (i + 1) +
                '</span><b>' +
                label(game.size, r.actual) +
                '</b><i>' +
                Math.round(r.before) +
                '% → ' +
                Math.round(r.after) +
                '%</i>›</button>',
            )
            .join('') +
          '</section>'
        : '';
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
        '</div>' +
        highlights +
        '<details><summary>Как считается оценка</summary><p>Локальная сеть KataGo оценивает позицию до и после хода со стороны ходившего. Ничья даёт половину. Это прогноз сети, а не результат партии.</p><p>Сравниваем сыгранный ход, пас и три кандидата сети с учётом захватов и спасений. Для каждого проверяем до двух ответов соперника. Берём худшую оценку после ответа. Лучший вариант имеет наибольшую из этих оценок. Переломные ходы отмечаем, когда шанс игрока падает минимум на 12 п. п. или он теряет лидерство с падением от 6 п. п. Близкие ходы объединяем. Удерживайте «Лучше», чтобы временно увидеть другой вариант. Метки на свободных точках показывают, в чью пользу изменился прогноз территории KataGo по сравнению с позицией до хода. Крупнее метка — сильнее изменение. Высота каждой заливки показывает шанс победы соответствующего цвета. Точка отмечает выбранный ход. Нефритовый камень показывает вариант KataGo. Точными считаются ходы с потерей не более 3 п. п. Потеря — отставание от него в процентных пунктах. Два паса оцениваются по площади на доске без ручной разметки. В «Вариантах» второй камень показывает худший для ходившего из проверенных ответов. Проценты сравнивают позиции после этого ответа или после окончания игры. Третий камень — вероятное продолжение по приоритетам сети с учётом захватов и спасений. Он не влияет на оценку. Поиск ограничен.</p><p>60% оценки даёт среднее качество (100 минус 4 за каждый потерянный пункт, минимум 0). Ещё 25% — доля ходов с потерей до 3 пунктов включительно. 15% — доля ходов с потерей меньше 10 пунктов. Учитываем только проверенные ходы, включая пасы.</p></details>' +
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
        failedPly = i + 1;
        if (game.history[i]?.length !== game.size ** 2) throw Error('illegal');
        const r = await evaluatePly(position(game, i), game.moves[i], control.signal);
        if (control.signal.aborted) return;
        rows[i] = r;
        update(i + 1);
        await new Promise((resolve) => setTimeout(resolve, 35));
      }
    } catch (reason) {
      if (!control.signal.aborted) {
        error = reason.message || 'unknown';
        update();
      }
    } finally {
      if (worker === control) worker = null;
    }
  }
  return api;
}
