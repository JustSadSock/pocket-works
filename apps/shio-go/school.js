import * as Go from './go-engine.js';
import { paint, locate, pointName } from './board.js';

// Compact exercises use the same move validator and scoring code as a live game.
export const lessons = [
  [
    'Первый камень',
    'Чёрные ходят первыми. Поставьте камень на центральное пересечение C3. Камни остаются на своих местах.',
    [],
    [],
    12,
    'Буквы идут слева направо, цифры снизу вверх.',
    'Теперь ход белых. Одинаковые координаты обозначают одно место при любом ракурсе.',
  ],
  [
    'Дыхание',
    'Пустые точки рядом с камнем по вертикали и горизонтали — его дыхания. Найдите последнее дыхание белого камня и займите его.',
    [7, 11, 17],
    [12],
    13,
    'Диагонали не считаются. Смотрите справа от C3.',
    'Захват! Камень без дыханий снят. Освободившуюся точку можно занять.',
  ],
  [
    'Спасение',
    'У чёрного камня осталось одно дыхание. Это атари. Продлите группу, чтобы её не сняли.',
    [12],
    [7, 11, 13],
    17,
    'Вниз от C3 есть выход.',
    'У соединённых камней общие дыхания. У этой пары их три.',
  ],
  [
    'Соединение',
    'Соедините две чёрные группы одним ходом. По диагонали связи нет.',
    [10, 11, 13, 14],
    [6, 8, 16, 18],
    12,
    'Ищите разрыв между B3 и D3.',
    'Теперь все пять камней защищают друг друга.',
  ],
  [
    'Захват группы',
    'Белые связаны по вертикали. Закройте последнее общее дыхание и снимите сразу два камня.',
    [6, 8, 11, 13, 17],
    [7, 12],
    2,
    'У края меньше соседей. Ищите ход на верхней линии.',
    'Оба белых камня сняты одним ходом.',
  ],
  [
    'Самоубийство',
    'Проверьте, что произойдёт, если сыграть в центр, окружённый белыми. Нажмите C3.',
    [],
    [7, 11, 13, 17],
    12,
    'У белых снаружи ещё есть дыхания.',
    'Такой ход запрещён. Чёрный камень не захватил бы никого и остался бы без дыханий.',
    'Самоубийство',
  ],
  [
    'Жертва или захват',
    'В центре снова нет свободных соседей. Сыграйте в C3, чтобы снять белый камень сверху.',
    [2, 6, 8],
    [7, 11, 13, 17],
    12,
    'Белый камень на C4 сам в атари.',
    'Ход законен. Сначала снимается белый камень, и на его месте появляется дыхание.',
  ],
  [
    'Ко',
    'Чёрные только что взяли камень на C3 ходом D3. Попробуйте сразу взять его обратно белыми.',
    [7, 11, 17],
    [8, 12, 14, 18],
    12,
    'Белым нужно сыграть в освободившуюся точку.',
    'Ко запрещает немедленно повторять позицию. Сначала сделайте ход в другом месте.',
    'Ко',
  ],
  [
    'Двойное атари',
    'Одним ходом поставьте в атари оба белых камня. У каждого сейчас по два дыхания.',
    [6, 8, 10, 14],
    [11, 13],
    12,
    'Оба белых камня используют одно общее дыхание.',
    'Белым приходится выбирать, кого спасти. Угроза сразу двум группам сильнее одиночной.',
  ],
  [
    'Два глаза',
    'Верхняя группа окружена. Разделите внутреннее пространство на две независимые пустые точки — глаза.',
    [0, 1, 2, 3, 4, 5, 9, 10, 11, 12, 13, 14],
    [15, 16, 17, 18, 19],
    7,
    'Займите середину пустой полосы, C4.',
    'Группа жива. Белые не могут заполнить один глаз, пока у чёрных есть второй.',
  ],
  [
    'Площадь и пас',
    'Центр нейтрален. Белые спасовали. Завершите партию вторым пасом.',
    [1, 6, 11, 16, 21],
    [3, 8, 13, 18, 23],
    -1,
    'Нажмите «Пас». Перед подсчётом в партии отметьте мёртвые группы.',
    'По 10 очков у каждого. Белые получают ещё 6,5 коми за второй ход и побеждают.',
  ],
];
export function lessonGame(i) {
  const [, , black, white] = lessons[i],
    g = Go.createGame();
  g.size = 5;
  g.board = new Uint8Array(25);
  for (const j of black) g.board[j] = 1;
  for (const j of white) g.board[j] = 2;
  g.history = [Array.from(g.board)];
  g.hashes = [Go.hashBoard(g.board)];
  if (lessons[i][7] === 'Ко') Go.playMove(g, 3, 2);
  if (lessons[i][4] < 0) {
    g.turn = 2;
    Go.passTurn(g);
  }
  return g;
}
// Small diagrams use the same intersections as the playable exercises, including ko.
function diagram(i, mark) {
  const { board } = lessonGame(i);
  const dot = (j, r, fill) =>
    '<circle cx="' +
    (5 + (j % 5) * 10) +
    '" cy="' +
    (5 + Math.floor(j / 5) * 10) +
    '" r="' +
    r +
    '" fill="' +
    fill +
    '"/>';
  return (
    '<span class="studyTile" data-lesson="' +
    i +
    '" data-mark="' +
    (mark ?? -1) +
    '"><svg class="diagram" aria-hidden="true" viewBox="0 0 50 50" stroke="#57361c" stroke-width=".65"><path fill="none" d="M5 5H45V45H5ZM15 5V45M25 5V45M35 5V45M5 15H45M5 25H45M5 35H45"/>' +
    Array.from(board, (v, j) => (v ? dot(j, 4.6, v === 1 ? '#281e1b' : '#fffbee') : '')).join('') +
    (mark != null ? dot(mark, 3.2, '#a13f25') : i === 0 ? dot(12, 1.65, '#563923') : '') +
    '</svg></span>'
  );
}
export function school({ opt, popup, fx, persist, btn, redraw }) {
  const el = (id) => document.getElementById(id);
  let i = 0,
    g,
    done = false;
  function menu() {
    const count = lessons.filter((_, j) => opt.learned & (1 << j)).length;
    popup(
      'Школа го',
      '<div class="recordLeaf syllabus"><div class="courseHead"><strong>От камня до партии</strong><span>Пройдено ' +
        count +
        ' из ' +
        lessons.length +
        '</span></div>' +
        '<progress value="' +
        count +
        '" max="' +
        lessons.length +
        '" aria-label="Пройдено уроков"></progress><div class="course">' +
        lessons
          .map(([title], j) => {
            const finished = !!(opt.learned & (1 << j));
            return btn(
              'lesson:' + j,
              '<small>' +
                String(j + 1).padStart(2, '0') +
                '</small>' +
                diagram(j) +
                title +
                (finished ? '<b aria-label="Пройдено">✓</b>' : '<b aria-hidden="true">›</b>'),
              'chapter',
            );
          })
          .join('') +
        '</div><div class="schoolKeys">' +
        btn('manual', 'Правила и управление', 'pressKey') +
        btn('train', 'Тренер · Мои ошибки', 'pressKey primary') +
        '</div></div>',
    );
  }
  function rules() {
    const rows = [
      [
        0,
        12,
        'Первый ход',
        'Чёрные начинают. Ставьте камни по очереди на свободные пересечения. На схеме отмечен центр доски.',
      ],
      [
        1,
        13,
        'Дыхания и захват',
        'Соседние камни одного цвета соединяются по горизонтали и вертикали. Займите последнее дыхание белого камня, чтобы снять его.',
      ],
      [
        7,
        null,
        'Ко и самоубийство',
        'Нельзя сразу вернуть прежнюю позицию. Нельзя оставлять свою группу без дыханий, если ход не снимает камней соперника.',
      ],
      [
        lessons.length - 1,
        null,
        'Подсчёт',
        'Два паса подряд открывают подсчёт. Коснитесь обречённых групп. При споре продолжите игру. Каждый живой камень и каждая окружённая только вами пустая точка дают одно очко. Захваты отдельно не прибавляются. Белые получают коми. Обычно это 6,5 очка, с форой — 0,5.',
      ],
    ];
    popup(
      'Как играть',
      '<div class="recordLeaf manual">' +
        rows
          .map(
            ([j, mark, title, body]) =>
              '<section>' +
              diagram(j, mark) +
              '<div><h3>' +
              title +
              '</h3><p>' +
              body +
              '</p></div></section>',
          )
          .join('') +
        '<h3>За столом</h3><p>Потяните доску, чтобы повернуть её. Удерживайте пустую точку для лупы или камень, чтобы увидеть дыхания группы. Уголки отмечают последний ход. Кнопка ↺ возвращает исходный ракурс.</p>' +
        '<h3>План и часы</h3><p>В «Плане» можно сыграть за обе стороны. «Назад» отменяет пробный ход, «Сначала» очищает вариант, «К партии» возвращает исходную позицию. Нажмите «План А», чтобы скопировать ветку. Во время планирования часы идут. При выходе в меню или сворачивании местные часы останавливаются.</p>' +
        btn('index-course', 'Все уроки', 'pressKey') +
        '</div>',
    );
  }
  function show(j) {
    i = j;
    g = lessonGame(i);
    done = false;
    const [title, text, , , target] = lessons[i];
    popup(
      'Школа го · ' + (i + 1) + ' / ' + lessons.length,
      '<div class="exercise recordLeaf"><canvas id="problem" tabindex="0" aria-label="Учебная доска пять на пять. Стрелки и Enter для выбора"></canvas><section><article class="lessonText"><h3>' +
        title +
        '</h3><p>' +
        text +
        '</p><p role="status" id="response">' +
        Go.colorName(g.turn) +
        ' ходят</p></article><div id="challenge">' +
        (target < 0 ? btn('lesson-pass', 'Пас', 'primary') : '') +
        btn('clue', 'Подсказка') +
        '</div><div>' +
        btn('index-course', 'Все уроки') +
        btn('lesson:' + i, 'Заново') +
        '</div></section></div>',
    );
    const board = el('problem');
    board.onclick = (e) => {
      const p = board.closest('[data-solid]') && board.onWood ? board.onWood(e) : locate(board, 5, e);
      if (p) attempt(p.x + 5 * p.y);
    };
    let index = 12;
    board.onkeydown = (e) => {
      if (e.key === 'Enter') {
        attempt(index);
        return;
      }
      const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -5, ArrowDown: 5 }[e.key];
      if (d) {
        e.preventDefault();
        index = Math.max(0, Math.min(24, index + d));
        draw(index);
      }
    };
    draw();
  }
  function draw(mark) {
    const board = el('problem');
    if (!board || !board.closest('dialog[open]')) return;
    const ghost = mark >= 0 && !done ? { x: mark % 5, y: Math.floor(mark / 5) } : null;
    board.lesson = {
      board: Array.from(g.board),
      mark: ghost ? mark : -1,
      style: opt.pieces,
      score: g.phase === 'scoring' ? Go.scoreGame(g).ownership : null,
    };
    redraw();
    if (document.documentElement.classList.contains('glTable') && board.closest('[data-solid]')) return;
    paint(
      board,
      g,
      { ...opt, pitch: 12, yaw: 0, coords: true, layout: { span: 0.95 } },
      ghost,
      g.phase === 'scoring',
    );
  }
  function explain(text) {
    const response = el('response');
    response.textContent = text;
    const column = response.parentElement;
    column.scrollTop = Math.max(0, column.scrollHeight - column.clientHeight);
  }
  function attempt(p) {
    if (done) return;
    const [, , , , target, hint, success, illegal] = lessons[i];
    const response = el('response'),
      x = p % 5,
      y = Math.floor(p / 5);
    const check = p < 0 ? { legal: true } : Go.inspectMove(g, x, y);
    if (p !== target || (!check.legal && !check.reason?.startsWith(illegal))) {
      explain(check.legal ? hint : check.reason + '. Попробуйте другую точку.');
      fx('bad');
      return;
    }
    const turn = g.turn;
    if (!illegal) {
      if (p < 0) Go.passTurn(g);
      else Go.playMove(g, x, y);
    }
    done = true;
    draw();
    if (opt.motion && !matchMedia('(prefers-reduced-motion: reduce)').matches)
      response.animate(
        [
          { opacity: 0.3, transform: 'translateY(4px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 200 },
      );
    fx(illegal ? 'bad' : p < 0 ? 'pass' : check.captured.length ? 'take' : turn);
    explain(success);
    el('challenge').innerHTML = btn(
      i + 1 < lessons.length ? 'lesson:' + (i + 1) : 'index-course',
      i + 1 < lessons.length ? 'Следующий урок' : 'Готово',
      'primary',
    );
    if (target < 0) el('challenge').insertAdjacentHTML('beforeend', btn('lesson-score', 'Подсчёт'));
    opt.learned |= 1 << i;
    persist();
  }
  return {
    resize: () => draw(),
    action(a, k) {
      if (a === 'rules' || a === 'index-course') menu();
      if (a === 'manual') rules();
      if (a === 'lesson') show(Number(k));
      if (a === 'clue') {
        const target = lessons[i][4];
        explain(lessons[i][5] + (target >= 0 ? ' · ' + pointName(5, target % 5, Math.floor(target / 5)) : ''));
        draw(target);
      }
      if (a === 'lesson-pass') attempt(-1);
      if (a === 'lesson-score' && done && g.phase === 'scoring') {
        const score = Go.scoreGame(g);
        const key = el('challenge').querySelector('[data-do="lesson-score"]');
        const details = key.getAttribute('aria-pressed') !== 'true';
        key.setAttribute('aria-pressed', String(details));
        explain(
          details
            ? 'Чёрные ' + score.blackStones + ' + ' + score.blackTerritory + ' = ' + score.black +
              '.\nБелые ' + score.whiteStones + ' + ' + score.whiteTerritory + ' + ' +
              String(g.komi).replace('.', ',') + ' = ' + String(score.white).replace('.', ',') + '.'
            : lessons[i][6],
        );
      }
    },
  };
}
