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
    'По пять камней и пять окружённых точек у каждого. Центр нейтрален. Белые спасовали. Завершите игру вторым пасом.',
    [1, 6, 11, 16, 21],
    [3, 8, 13, 18, 23],
    -1,
    'Нажмите «Пас». Перед подсчётом в партии отметьте мёртвые группы.',
    'Чёрные набрали 10. У белых 10 и ещё 6,5 коми за второй ход. При споре о мёртвых группах можно продолжить партию.',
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
export function school({ opt, popup, fx, persist, btn, rules }) {
  const el = (id) => document.getElementById(id);
  let i = 0,
    g,
    done = false;
  function menu() {
    popup(
      'Школа го',
      btn('train', 'Тренер · Мои ошибки', 'primary') +
        '<div class="course"><p>От первого камня до подсчёта · ' +
        lessons.filter((_, j) => opt.learned & (1 << j)).length +
        ' из ' +
        lessons.length +
        '</p>' +
        lessons
          .map(([title], j) =>
            btn(
              'lesson:' + j,
              '<small>' +
                String(j + 1).padStart(2, '0') +
                '</small>' +
                title +
                '<b>' +
                (opt.learned & (1 << j) ? '✓' : '›') +
                '</b>',
              'chapter',
            ),
          )
          .join('') +
        btn('manual', 'Правила и управление', 'chapter') +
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
      '<div class="exercise"><canvas id="problem" tabindex="0" aria-label="Учебная доска пять на пять. Стрелки и Enter для выбора"></canvas><section><h3>' +
        title +
        '</h3><p>' +
        text +
        '</p><p role="status" id="response">' +
        Go.colorName(g.turn) +
        ' ходят</p><div id="challenge">' +
        (target < 0 ? btn('lesson-pass', 'Пас', 'primary') : '') +
        btn('clue', 'Подсказка') +
        '</div><div>' +
        btn('index-course', 'Все уроки') +
        btn('lesson:' + i, 'Заново') +
        '</div></section></div>',
    );
    const board = el('problem');
    board.onclick = (e) => {
      const p = locate(board, 5, e);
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
    paint(
      board,
      g,
      { ...opt, pitch: 12, yaw: 0, coords: true, layout: { span: 0.95 } },
      ghost,
      g.phase === 'scoring',
    );
  }
  function attempt(p) {
    if (done) return;
    const [, , , , target, hint, success, illegal] = lessons[i];
    const response = el('response'),
      x = p % 5,
      y = Math.floor(p / 5);
    const check = p < 0 ? { legal: true } : Go.inspectMove(g, x, y);
    if (p !== target || (!check.legal && !check.reason?.startsWith(illegal))) {
      response.textContent = check.legal ? hint : check.reason + '. Попробуйте другую точку.';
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
    response.textContent = success;
    el('challenge').innerHTML = btn(
      i + 1 < lessons.length ? 'lesson:' + (i + 1) : 'index-course',
      i + 1 < lessons.length ? 'Следующий урок' : 'Готово',
      'primary',
    );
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
        el('response').textContent =
          lessons[i][5] + (target >= 0 ? ' · ' + pointName(5, target % 5, Math.floor(target / 5)) : '');
        draw(target);
      }
      if (a === 'lesson-pass') attempt(-1);
    },
  };
}
