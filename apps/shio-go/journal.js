import { metrics, position } from './study.js';
import { getNeighbors, getGroup, hydrateGame, inspectMove, playMove, passTurn } from './go-engine.js';
import { paint, locate, pointName } from './board.js';
import { evaluatePly } from './bot.js';

function consequence(g, p) {
  if (p.pass) return g.passes ? 'Второй пас переводит игру к подсчёту.' : 'Пас передаёт ход сопернику.';
  const n = g.size,
    test = inspectMove(g, p.x, p.y);
  if (!test.legal) return '';
  if (test.captured.length) return 'Снято камней — ' + test.captured.length + '.';
  const allies = new Set();
  let saves = false,
    threat = false;
  for (const q of getNeighbors(n, p.x, p.y)) {
    const before = getGroup(g.board, n, q.x, q.y);
    if (!before.color) continue;
    if (before.color === g.turn) {
      allies.add(Math.min(...before.stones.map((s) => s.x + s.y * n)));
      if (before.liberties.length === 1 && test.ownLiberties > 1) saves = true;
    } else if (getGroup(test.board, n, q.x, q.y).liberties.length === 1) threat = true;
  }
  if (saves) return 'Группа вышла из атари.';
  if (threat) return 'У соседней группы соперника осталась одна свобода.';
  if (allies.size > 1) return 'Ход соединяет ваши группы.';
  return '';
}
const side = (c) => (c === 1 ? 'Чёрные' : 'Белые');
const label = (n, p) => (p.pass ? 'Пас' : pointName(n, p.x, p.y));
const pct = (n) => Math.round(n) + '%';
const date = (r) => new Date(r.date).toLocaleDateString('ru', { day: 'numeric', month: 'short' });
const own = (r) => r.me === 1 || r.me === 2;
const encode = (n, p) => (p.pass ? -1 : p.x + n * p.y);
const decode = (n, i) => (i < 0 ? { pass: true } : { x: i % n, y: Math.floor(i / n) });

// Keep partial rows for resuming. Only complete analyses contribute to player statistics.
export function recordAnalysis(record, rows) {
  if (!record || record.insights || !rows.some(Boolean)) return false;
  const partial = rows.some((r) => !r);
  const packed = rows.map((r) =>
    !r
      ? null
      : [
          encode(record.game.size, r.best),
          +r.before.toFixed(4),
          +r.after.toFixed(4),
          r.loss,
          ...(r.bestLine
            ? [
                r.playedForecast,
                r.bestForecast,
                ...[r.playedLine, r.bestLine].flatMap((line) =>
                  [1, 2].map((i) => (line[i] ? encode(record.game.size, line[i]) : -2)),
                ),
              ]
            : []),
        ],
  );
  if (partial) {
    if (record.pending?.filter(Boolean).length >= rows.filter(Boolean).length) return false;
    record.pending = packed;
    return true;
  }
  delete record.pending;
  record.evals = packed;
  record.insights = [1, 2].map((c) => {
    const m = metrics(rows, c);
    if (!m) return null;
    const phases = [[], [], []],
      challenges = [];
    rows.forEach((r, i) => {
      if (r.color !== c) return;
      phases[Math.floor((3 * i) / rows.length)].push(r.loss);
      if (r.loss > 3)
        challenges.push([
          i,
          encode(record.game.size, r.best),
          +r.loss.toFixed(2),
          +r.bestForecast.toFixed(3),
        ]);
    });
    return { ...m, phases: phases.map((p) => [p.length, p.filter((v) => v <= 3).length]), challenges };
  });
  return true;
}
export function restoreAnalysis(record, game) {
  const data = record?.evals ?? record?.pending;
  if (
    !Array.isArray(data) ||
    data.length !== game.moves.length ||
    !data.every(
      (r) =>
        (r === null && data === record?.pending) ||
        (Array.isArray(r) &&
          (r.length === 4 ||
            (r.length === 10 &&
              r.slice(4, 6).every((v) => v >= 0 && v <= 100) &&
              r.slice(6).every((v) => Number.isInteger(v) && v >= -2 && v < game.size ** 2))) &&
          r.every(Number.isFinite) &&
          Number.isInteger(r[0]) &&
          r[0] >= -1 &&
          r[0] < game.size * game.size),
    )
  )
    return null;
  return data.map((entry, i) => {
    if (!entry) return null;
    const [b, before, after, loss, playedForecast, bestForecast, ...tail] = entry;
    return {
      ...(tail.length
        ? {
            playedForecast,
            bestForecast,
            playedLine: [
              game.moves[i],
              ...tail
                .slice(0, 2)
                .filter((v) => v !== -2)
                .map((v) => decode(game.size, v)),
            ],
            bestLine: [
              decode(game.size, b),
              ...tail
                .slice(2)
                .filter((v) => v !== -2)
                .map((v) => decode(game.size, v)),
            ],
          }
        : {}),
      best: decode(game.size, b),
      actual: game.moves[i],
      color: game.moves[i].color,
      before,
      after,
      loss,
    };
  });
}
export function journal({ records, opt, popup, btn, persist, fx, sheet }) {
  let task,
    controller,
    filter = 0;
  const items = () => records().filter((r) => !filter || r.game.size === filter);
  const stats = (r) => own(r) && r.insights?.[r.me - 1];
  const exercises = () =>
    items()
      .flatMap((r) =>
        (stats(r)?.challenges || []).map(([i, b, loss, target]) => ({
          r,
          i,
          b,
          loss,
          target,
          done: r.solved?.includes(i),
        })),
      )
      .sort((a, b) => Number(!!a.done) - Number(!!b.done) || b.loss - a.loss);
  const nav = (page) =>
    '<div class="studyTabs">' +
    [
      ['archive', 'Партии'],
      ['progress', 'Прогресс'],
      ['train', 'Тренер'],
    ]
      .map(([action, title]) => btn(action, title, page === action ? 'selected' : ''))
      .join('') +
    '</div>';
  const sizes = () =>
    '<div class="studyTabs narrow">' +
    [0, 9, 13, 19]
      .map((n) => btn('scope:' + n, n ? n + '×' + n : 'Все', filter === n ? 'selected' : ''))
      .join('') +
    '</div>';
  function history() {
    const games = records();
    popup(
      'Партии',
      nav('archive') +
        (games.length
          ? games
              .map((r, i) => {
                const n = r.game.size;
                return (
                  '<div class="match">' +
                  btn(
                    'load:' + i,
                    '<b>' +
                      n +
                      '×' +
                      n +
                      '</b><span>' +
                      side(r.game.result.winner) +
                      ' победили<small>' +
                      date(r) +
                      ' · ' +
                      (r.insights ? 'Разобрано' : 'Разобрать') +
                      '</small></span>›',
                    'matchLink',
                  ) +
                  (r.fixed
                    ? '<span class="mySide">Вы · ' + side(r.me).toLowerCase() + '</span>'
                    : '<label>Я играл<select aria-label="Мой цвет в партии ' +
                      (i + 1) +
                      '" data-side="' +
                      i +
                      '">' +
                      [0, 1, 2]
                        .map(
                          (c) =>
                            '<option value="' +
                            c +
                            '" ' +
                            ((r.me || 0) === c ? 'selected' : '') +
                            '>' +
                            (c ? side(c) : 'Выбрать') +
                            '</option>',
                        )
                        .join('') +
                      '</select></label>') +
                  '</div>'
                );
              })
              .join('') +
            '<p class="fine">Последние 16 партий. Выберите свой цвет для совместных и старых записей. Для тренировки откройте партию и дождитесь завершения разбора.</p>'
          : '<p>Завершите первую партию, чтобы сохранить её здесь.</p>' + btn('close', 'В меню', 'primary')),
    );
    sheet.querySelectorAll('[data-side]').forEach(
      (el) =>
        (el.onchange = () => {
          games[+el.dataset.side].me = +el.value;
          persist();
        }),
    );
  }
  const empty = () =>
    '<p>Для выбранного размера пока нет разобранных партий с вашим цветом. Завершите партию, выберите свой цвет в архиве и дождитесь полного разбора.</p>' +
    btn('archive', 'Открыть партии', 'primary');
  function progress() {
    const list = items().filter(own).reverse(),
      scored = list.filter(stats);
    const wins = list.filter((r) => r.game.result.winner === r.me).length;
    const total = scored.reduce((s, r) => s + stats(r).count, 0);
    const avg = scored.reduce((s, r) => s + stats(r).close * stats(r).count, 0) / total;
    let body =
      '<div class="figures"><div><b>' +
      list.length +
      '</b>Партий</div><div><b>' +
      (list.length ? wins + ' / ' + list.length : '—') +
      '</b>Побед</div><div><b>' +
      (total ? pct(avg) : '—') +
      '</b>Точность</div></div>';
    if (!total) body += empty();
    else {
      const phases = ['Начало', 'Середина', 'Конец'].map((name, i) => {
        let count = 0,
          good = 0;
        for (const r of scored) {
          const [n, g] = stats(r).phases[i];
          count += n;
          good += g;
        }
        return { name, count, good, value: count ? (100 * good) / count : 0 };
      });
      body +=
        '<h3>Точность по партиям</h3><div class="trend">' +
        scored
          .map((r) => {
            const value = stats(r).close,
              win = r.game.result.winner === r.me;
            return btn(
              'load:' + records().indexOf(r),
              '<i style="height:' + value + '%"></i><small>' + (win ? 'В' : 'П') + '</small>',
              'bar ' + (win ? 'won' : 'lost'),
            ).replace(
              '<button',
              '<button aria-label="' +
                date(r) +
                ', ' +
                pct(value) +
                ', ' +
                (win ? 'победа' : 'поражение') +
                '" title="' +
                date(r) +
                ' · ' +
                pct(value) +
                '"',
            );
          })
          .join('') +
        '</div><div class="spread"><small>' +
        date(scored[0]) +
        '</small><small>В · победа &nbsp; П · поражение</small><small>' +
        (scored.length > 1 ? date(scored.at(-1)) : '') +
        '</small></div>';
      const ranked = phases.filter((p) => p.count >= 5).sort((a, b) => b.value - a.value);
      body +=
        '<h3>Этапы партии</h3>' +
        phases
          .map(
            (p) =>
              '<div class="phase"><span>' +
              p.name +
              '</span><div><i style="width:' +
              p.value +
              '%"></i></div><b>' +
              (p.count ? pct(p.value) : '—') +
              '</b></div>',
          )
          .join('');
      if (ranked.length > 1 && Math.round(ranked[0].value) > Math.round(ranked.at(-1).value))
        body +=
          '<p>Самая высокая точность на этапе «' +
          ranked[0].name +
          '», самая низкая — на этапе «' +
          ranked.at(-1).name +
          '»' +
          '.</p>';
      body +=
        '<p class="fine">По архиву последних 16 партий. Проверено ходов — ' +
        total +
        '. Партий с разбором — ' +
        scored.length +
        '. Точность — доля ходов с потерей до 3 п. п. Для сравнения делим каждую партию на три части по числу ходов. Нажмите столбец для разбора.</p>';
    }
    popup('Мой прогресс', nav('progress') + sizes() + body);
  }
  function train() {
    const tasks = exercises(),
      done = tasks.filter((t) => t.done).length;
    popup(
      'Тренер',
      nav('train') +
        sizes() +
        (tasks.length
          ? '<p>Найдите ход KataGo в позиции из своей партии.</p><div class="spread"><b>Решено ' +
            done +
            ' из ' +
            tasks.length +
            '</b><span>' +
            pct((100 * done) / tasks.length) +
            '</span></div><div class="meter"><i style="width:' +
            (100 * done) / tasks.length +
            '%"></i></div>' +
            tasks
              .map(({ r, i, loss, done }, j) =>
                btn(
                  'drill:' + j,
                  '<span>' +
                    r.game.size +
                    '×' +
                    r.game.size +
                    ' · ' +
                    date(r) +
                    '</span><b>Ход ' +
                    (i + 1) +
                    '</b><small>' +
                    (done ? '✓ Решено' : '−' + loss.toFixed(1).replace('.', ',') + ' п. п.') +
                    '</small>',
                  'drillRow',
                ),
              )
              .join('')
          : items().some(stats)
            ? '<p>В проверенных партиях нет ваших ходов с потерей больше 3 п. п. Новые задачи появятся после разбора других партий.</p>' +
              btn('archive', 'К партиям')
            : empty()),
    );
  }
  function draw() {
    const el = document.getElementById('practice');
    if (!el || !task) return;
    const t = task;
    paint(
      el,
      t.game,
      {
        ...opt,
        yaw: 0,
        pitch: 12,
        coords: true,
        review: t.reveal ? { actual: t.actual, best: t.best } : null,
      },
      t.pick?.pass ? null : t.pick,
      false,
    );
  }
  function choose(p) {
    const t = task;
    if (!p || t.reveal || controller) return;
    const test = p.pass ? { legal: true } : inspectMove(t.game, p.x, p.y);
    if (!test.legal) {
      t.pick = null;
      draw();
      const button = document.getElementById('checkPick');
      button.disabled = true;
      button.textContent = 'Проверить';
      document.getElementById('coachNote').textContent = test.reason;
      return;
    }
    t.pick = p;
    draw();
    const check = document.getElementById('checkPick');
    check.disabled = false;
    check.textContent = 'Проверить · ' + label(t.game.size, p);
    document.getElementById('coachNote').textContent = 'Можно изменить выбор.';
  }
  function drill(t) {
    if (!t) return train();
    const g = hydrateGame(t.r.game);
    task = {
      ...t,
      reveal: false,
      game: position(g, t.i),
      actual: g.moves[t.i],
      best: decode(g.size, t.b),
      pick: null,
    };
    popup(
      'Ход ' + (t.i + 1),
      '<div class="exercise"><canvas id="practice" tabindex="0" aria-label="Выберите ход на доске"></canvas><section><h3>' +
        side(task.game.turn) +
        ' · ' +
        g.size +
        '×' +
        g.size +
        '</h3><p id="coachNote" aria-live="polite">Найдите лучший ход в этой позиции.</p><div id="practiceKeys"><button id="checkPick" data-do="checkPick" disabled class="primary">Проверить</button>' +
        btn('pickPass', 'Пас') +
        '</div><div id="assist">' +
        btn('solution', 'Показать') +
        btn('train', 'К задачам') +
        '</div></section></div>',
    );
    const el = document.getElementById('practice');
    let last;
    function track(e, drag) {
      if (task.reveal || controller) return;
      const p = locate(el, g.size, e);
      if (p) {
        last = p;
        choose({ ...p, drag });
      } else if (!drag && task.pick) {
        task.pick.drag = false;
        draw();
      }
    }
    el.onpointerdown = (e) => {
      if (e.isPrimary && e.button === 0) {
        el.setPointerCapture(e.pointerId);
        track(e, true);
      }
    };
    el.onpointermove = (e) => {
      if (el.hasPointerCapture(e.pointerId)) track(e, true);
    };
    el.onpointerup = (e) => {
      if (e.isPrimary) track(e, false);
    };
    el.onpointercancel = () => {
      if (task.pick) {
        task.pick.drag = false;
        draw();
      }
    };
    el.onkeydown = (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        check();
        return;
      }
      if (!e.key.startsWith('Arrow')) return;
      e.preventDefault();
      const mid = Math.floor(g.size / 2);
      last ??= { x: mid, y: mid };
      const key = e.key;
      last = {
        x: Math.max(0, Math.min(g.size - 1, last.x + (key === 'ArrowRight') - (key === 'ArrowLeft'))),
        y: Math.max(0, Math.min(g.size - 1, last.y + (key === 'ArrowDown') - (key === 'ArrowUp'))),
      };
      choose(last);
    };
    draw();
  }
  function reveal(solved, alternate = false) {
    const t = task,
      n = t.game.size;
    const chosen = alternate ? t.pick : t.best;
    const effect = consequence(t.game, chosen);
    t.pick = null;
    t.reveal = true;
    if (chosen.pass) passTurn(t.game);
    else playMove(t.game, chosen.x, chosen.y);
    if (alternate) t.best = chosen;
    if (solved) {
      const solvedList = (t.r.solved ??= []);
      if (!solvedList.includes(t.i)) {
        solvedList.push(t.i);
        persist();
      }
      fx(t.r.me);
    }
    draw();
    document.getElementById('coachNote').textContent =
      (solved ? (alternate ? 'Ваш вариант не слабее. ' : 'Верно! ') : 'Решение KataGo · ') +
      label(n, chosen) +
      '. В партии — ' +
      label(n, t.actual) +
      ' с потерей ' +
      t.loss.toFixed(1).replace('.', ',') +
      ' п. п. ' +
      effect;
    document.getElementById('practiceKeys').innerHTML =
      btn('again', 'Ещё раз') + btn('nextDrill', 'Дальше', 'primary');
    document.getElementById('assist').innerHTML = btn('train', 'К задачам');
  }
  async function check() {
    const t = task;
    if (!t?.pick || controller || t.reveal) return;
    const n = t.game.size,
      code = encode(n, t.pick),
      note = document.getElementById('coachNote');
    if (code === t.b) return reveal(true);
    if (code === encode(n, t.actual)) {
      note.textContent = 'Это ход из партии. Попробуйте другой вариант.';
      return;
    }
    const job = (controller = new AbortController());
    note.textContent = 'KataGo проверяет вариант…';
    const checkButton = document.getElementById('checkPick');
    checkButton.disabled = true;
    try {
      const answer = await evaluatePly(t.game, t.pick, job.signal);
      if (job.signal.aborted || task !== t) return;
      const loss = t.target - answer.playedForecast;
      if (loss <= 0.001) return reveal(true, true);
      note.textContent =
        'Уступает варианту KataGo на ' +
        (loss < 0.1 ? 'менее 0,1' : loss.toFixed(1).replace('.', ',')) +
        ' п. п. Попробуйте ещё.';
    } catch {
      if (!job.signal.aborted) note.textContent = 'Не удалось проверить ход. Повторите или откройте решение.';
    } finally {
      if (controller === job) controller = null;
      checkButton.disabled = false;
    }
  }
  function cancel() {
    controller?.abort();
    controller = null;
  }
  sheet.addEventListener('close', cancel);
  return {
    draw,
    action(a, k) {
      if (a === 'checkPick') return check();
      if (a === 'pickPass') return choose({ pass: true });
      cancel();
      if (a === 'scope') {
        filter = +k;
        return sheet.querySelector('[data-do="progress"].selected') ? progress() : train();
      }
      if (a === 'archive') {
        filter = 0;
        history();
      }
      if (a === 'train') train();
      if (a === 'progress') progress();
      if (a === 'drill') drill(exercises()[+k]);
      if (a === 'again') drill(task);
      if (a === 'nextDrill') {
        const all = exercises(),
          rest = all.filter((t) => t.r !== task.r || t.i !== task.i);
        drill(rest.find((t) => !t.done));
      }
      if (a === 'solution') reveal(false);
    },
  };
}
