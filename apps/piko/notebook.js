import { MOLT, power, powers, symbols, reels, fmt } from './rules.js';
import { card, type, reelIcon } from './print.js';
import { navy, white, gold } from './art.js';

export const tabs = ['Партия', 'Карты', 'Казино', 'Стол'];
export const tabColors = ['#166e68', '#bf4243', '#59418e', '#245590'];
const index = [
  [0, 2, 1],
  [3, 8, 7],
  [4, 5, 6],
];
const notes = [
  ['Заберите случайную карту', 'из руки соперника.'],
  ['Меняет направление ходов', 'до следующего реверса.'],
  ['Выберите, что отдать.', 'Взамен получите случайную', 'карту соперника.'],
  ['Возьмите одну карту сверху.', 'Обычный добор сохраняется.'],
  ['Сразу заберите весь банк.', 'Работает, только если банк', 'уже за вами.'],
  ['Отразит одну кражу или обмен.', 'Защита действует до первого', 'такого нападения.'],
  ['Обнулите общий банк.', 'Ставки вернутся игрокам.'],
  ['Найдите и заберите любую', 'карту из закрытой колоды.', 'Колода перемешается.'],
  ['Замените все остальные карты', 'в руке на столько же новых.', 'Сейф останется закрытым.'],
];
export const bookCard = (id) => index.findIndex((row) => row.includes(power(id)));
export function chapters(net) {
  const g = net?.game,
    old = g && !g.bankNo,
    safe = !net || !g || 'safe' in g.players[net.me];
  const high = !net || !!g?.highStakes;
  const pages = [
    {
      key: 'start',
      tab: 0,
      title: 'Первым до 50',
      rows: [
        ['На старте', 'У каждого 6 карт. Первым ходит тот,', 'кто выбросил больше на кубике.'],
        ['Добор', 'Возьмите 2 карты из колоды или 1 с рынка.', 'Рынок обновится, когда заберут все три.'],
        [
          'Дальше',
          'Сыграйте один набор или копите карты.',
          g && !g.spun ? 'После добора доступен один спин за ход.' : 'Каждый может крутить раз за любой ход.',
          'Очки служат и монетами, и счётом.',
        ],
      ],
    },
    { key: 'set', tab: 0, title: 'Наборы', combo: true },
    {
      key: 'bank',
      tab: 0,
      title: 'Банк и пас',
      rows: [
        [
          'Награда',
          ...(!net || net.split
            ? ['Половина очков сразу ваша.', 'Остальное идёт в общий банк.']
            : ['Все очки идут в общий банк.']),
        ],
        ['Перехват', 'Положите свой набор поверх чужого.', 'Банк за тем, кто сыграл последним.'],
        [
          'Пас',
          'Завершили ход без ответа? Вы спите',
          'до конца банка. Когда все соперники',
          'спасуют, владелец заберёт банк.',
        ],
      ],
    },
    ...index.map((cards, i) => ({
      key: 'power' + i,
      tab: 1,
      title: ['Соперники', 'Новые карты', 'Защита и банк'][i],
      cards,
    })),
    { key: 'odds', tab: 2, title: 'Автоматы', odds: true },
    ...(old
      ? []
      : [
          {
            key: 'bets',
            tab: 2,
            title: 'Ставки',
            rows:
              g && !g.wagers
                ? [
                    ['Прогноз', 'Угадайте, кто заберёт банк.', 'Выберите одного игрока.'],
                    ['Когда', 'В этой комнате прогноз доступен', 'по правилам прежней версии.'],
                    ['Монеты', 'Для ставок за монеты откройте', 'новую комнату.'],
                  ]
                : [
                    [
                      'Один раз на банк',
                      'Ставьте даже до открытия банка и после',
                      'паса. Сумма спишется сразу.',
                    ],
                    [
                      'Выплата',
                      'Угадали — ставка × коэффициент.',
                      'Промах — потеря ставки. Если банк',
                      'сгорел, монеты вернутся.',
                    ],
                    [
                      'Лимиты',
                      ...(high
                        ? [
                            'До 10 монет, прибыль до 12. На себя до 4.',
                            'Если ваш пас отдаёт банк сопернику,',
                            'на него можно поставить до 3.',
                          ]
                        : ['До 3 монет. На себя или при решающем', 'пасе можно поставить одну.']),
                    ],
                  ],
          },
          {
            key: 'fish',
            tab: 2,
            title: 'Сонная бухта',
            rows: [
              ['После паса', 'Пока другие борются за банк, откройте', 'рыбалку. Ставка этому не помешает.'],
              [
                'Подсечка',
                'Забросьте удочку. Когда поплавок нырнёт,',
                'коснитесь воды. Упустили рыбку?',
                'Забросьте снова.',
              ],
              [
                'Первый улов',
                'При закрытии банка получите 0,5 монеты.',
                'Остальные рыбки идут в счёт улова.',
              ],
            ],
          },
        ]),
    ...(safe
      ? [
          {
            key: 'safe',
            tab: 3,
            title: 'Личный сейф',
            rows: [
              ['Спрятать', 'Перетащите карту в сейф или откройте', 'его и коснитесь карты. Место одно.'],
              [
                'Защита',
                'Вор, Обмен и Линька не затронут карту.',
                'Чтобы её сыграть, сначала верните в руку.',
              ],
              [
                'Заменить',
                'Нажмите на карту в сейфе, чтобы забрать,',
                'или на другую в руке, чтобы поменять.',
                'После паса сейф закрыт до конца банка.',
              ],
            ],
          },
        ]
      : []),
    {
      key: 'table',
      tab: 3,
      title: 'За столом',
      rows: [
        [
          'Ходы и обмены',
          'Коснитесь банка, чтобы увидеть ходы.',
          'На своей фигурке откройте историю',
          'обменов и краж.',
        ],
        [
          'Карты на столе',
          'Нажмите на последний набор, чтобы',
          'рассмотреть его. Для другой сортировки',
          'руки нажмите «По цвету» или «По теме».',
        ],
        [
          'Вокруг стола',
          'Потяните за свободное место для обзора.',
          'Звонок слышат все за столом. Попробуйте',
          'коснуться чайки в казино.',
        ],
      ],
    },
  ];
  return pages;
}

const paper = '#fffae9';
export function pageText(page) {
  const text = [page.title, ...(page.rows?.flat() || [])];
  if (page.cards) for (const k of page.cards) text.push(powers[k], ...notes[k]);
  if (page.odds)
    reels.forEach((r, i) =>
      text.push(
        ['Бухта', 'Вишня', 'Корона'][i],
        fmt(r.cost) + ' монет',
        ...r.weights.map(
          (n, j) => ['Пусто', 'Удвоение', 'Щит', 'Бомба', 'Поиск', 'Замок'][j] + ' ' + n * 5 + '%'
        )
      )
    );
  if (page.combo)
    text.push('За 2, 3 или 4 карты одной темы получите 2, 5 или 9 очков. За цвет вдвое меньше.');
  return text.join('. ');
}
export function cover(c, w, h) {
  c.fillStyle = '#194a62';
  c.fillRect(0, 0, w, h);
  c.strokeStyle = '#f8b550';
  c.lineWidth = 2;
  c.setLineDash([4, 3]);
  c.beginPath();
  c.roundRect(6, 5, w - 11, h - 10, 7);
  c.stroke();
  c.beginPath();
  c.arc(w * 0.54, h * 0.49, w * 0.33, 0, Math.PI * 2);
  c.fillStyle = gold;
  c.fill();
  type(c, '?', w * 0.54, h * 0.52, w * 0.6, navy);
}
export function printPage(c, w, h, page, number, count, focus, tier) {
  const color = tabColors[page.tab];
  const block = (x, y, width, height, r, fill) => {
    c.fillStyle = fill;
    c.beginPath();
    c.roundRect(x, y, width, height, r);
    c.fill();
  };
  const line = (text, x, y, size = 16, fill = navy, width = w - x - 14, weight = 800) => {
    type(c, text, x + width / 2, y, size, fill, width, weight);
  };
  c.fillStyle = paper;
  c.fillRect(0, 0, w, h);
  c.fillStyle = '#e8dfc9';
  for (let y = 8; y < h; y += 20) for (let x = 6; x < w; x += 20) c.fillRect(x, y, 1.4, 1.4);
  const cx = w / 2;
  type(c, page.title, cx, 29, 26, color, w - 28);
  block(cx - 31, 48, 62, 4, 2, gold);
  if (page.cards) {
    page.cards.forEach((k, i) => {
      const y = 105 + i * 95;
      if (k === focus) block(3, y - 46, w - 6, 93, 13, '#ffedb2');
      c.save();
      c.translate(44, y);
      c.rotate(i === 1 ? 0.06 : -0.06);
      c.scale(0.282, 0.282);
      c.translate(-100, -140);
      card(c, k === 8 ? MOLT : k < 4 ? 96 + k : 111 + k - 4);
      c.restore();
      const row = notes[k];
      const top = y - (row.length * 20 + 4) / 2;
      const span = w - 96;
      type(c, powers[k], 85 + span / 2, top, 20, color, span);
      row.forEach((v, j) => line(v, 84, top + 24 + 20 * j, 16, navy, span));
    });
    type(c, 'Одна особая за ход, даже в чужой ход.', cx, h - 50, 15, navy, w - 14);
    type(c, 'После паса дождитесь нового банка.', cx, h - 33, 14, navy, w - 14);
  } else if (page.odds) {
    const step = (w - 122) / 3;
    if (tier != null) block(119 + tier * step, 64, step - 2, 270, 9, '#ffedb2');
    const col = (j) => 118 + step * (j + 0.5);
    type(c, 'Цена', 62, 102, 16, navy);
    type(c, 'Шанс приза', 62, 133, 16, color);
    reels.forEach((r, j) => {
      type(c, ['Бухта', 'Вишня', 'Корона'][j], col(j), 78, 16, navy, step - 3);
      type(c, fmt(r.cost), col(j), 103, 18);
      type(c, 100 - r.weights[0] * 5 + '%', col(j), 133, 17, color);
    });
    symbols.forEach((symbol, i) => {
      const y = 168 + i * 30;
      reelIcon(c, symbol, 20, y, 25);
      type(c, ['Пусто', '×2', 'Щит', 'Бомба', 'Поиск', 'Замок'][i], 73, y, 16, navy, 76);
      reels.forEach((r, j) =>
        type(c, r.weights[i] ? r.weights[i] * 5 + '%' : '—', col(j), y, 16, r.weights[i] ? navy : '#938d7b')
      );
    });
    type(c, '×2 — выплата вдвое больше цены спина.', cx, h - 48, 15, navy, w - 12);
  } else if (page.combo) {
    [0, 1, 2].forEach((id, i) => {
      c.save();
      c.translate(cx + (i - 1) * 71, 116 + Math.abs(i - 1) * 5);
      c.rotate((i - 1) * 0.13);
      c.scale(0.36, 0.36);
      c.translate(-100, -140);
      card(c, id);
      c.restore();
    });
    type(c, 'Выберите от 2 до 4 карт одной темы или цвета.', cx, 197, 16, navy, w - 14);
    [
      ['Карты', 2, 3, 4],
      ['Тема', 2, 5, 9],
      ['Цвет', 1, '2,5', '4,5'],
    ].forEach((row, i) => {
      const y = 237 + 36 * i;
      block(9, y - 16, w - 18, 33, 8, i === 0 ? color : i === 1 ? '#ffedb2' : '#ddefe9');
      row.forEach((v, j) =>
        type(c, String(v), w * [0.21, 0.478, 0.678, 0.86][j], y, 18, i === 0 ? white : navy)
      );
    });
    type(c, 'Если совпали оба признака, считается тема.', cx, h - 49, 15, navy, w - 14);
  } else
    page.rows.forEach(([head, ...lines], i) => {
      const y = 82 + i * 104;
      block(8, y - 13, 26, 26, 13, color);
      type(c, String(i + 1), 21, y, 16, white);
      type(c, head, cx + 6, y, 19, color, w - 82);
      lines.forEach((v, j) => line(v, 9, y + 27 + j * 21, 16, navy, w - 18));
    });
  for (let i = 0; i < count; i++)
    block(cx + (i - (count - 1) / 2) * 18 - 5, h - 20, 10, 7, 3, i === number ? color : '#d9ceae');
}
