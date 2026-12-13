// Patterns are measurements, never mutations of the metal. Width multipliers
// and cumulative tangent angles are sampled at quarters of the stock length.
import { measure } from './metal.js';

const straight = [0, 0, 0, 0, 0];
const arc = (degrees) => straight.map((_, i) => (degrees * i) / 4);
const even = (x) => straight.map(() => x);
const ends = [1.27, 1.1, 1.02, 1.1, 1.27];
const leaf = [1, 1.25, 1.48, 1.25, 1];
const flat = 'Расплющивайте полосу по всей длине, чередуя участки.';
const broad = 'Расширьте правый конец на плоскости. Слева сохраните толщину.';
const bow = 'На роге ведите дугу от середины к обоим концам.';
const metalNames = { iron: 'Железо', steel: 'Сталь', copper: 'Медь' };
const trimNames = { wood: 'Дерево', brass: 'Латунь' };
const clients = {
  joiner: 'Плотник Лесь',
  coach: 'Возница Юрко',
  mill: 'Мельничиха Анна',
  inn: 'Корчмарь Петро',
  merchant: 'Купчиха Марта',
  potter: 'Гончар Стефан',
  bell: 'Звонарь Лука',
  guild: 'Старшина цеха',
  cooper: 'Бондарь Остап',
  court: 'Пани София',
  miner: 'Рудокоп Данило',
  scribe: 'Писарь Мирон',
};
function job(id, name, client, story, category, material, dimensions, pay, profile, tip, extras = {}) {
  return {
    id,
    name,
    client: clients[client],
    story,
    category,
    material,
    dimensions,
    pay,
    profile,
    tip,
    reputation: 0,
    fitting: null,
    stamp: false,
    finish: 0,
    hardness: 0,
    bendProfile: straight,
    ...extras,
  };
}
const household = 'Утварь',
  trade = 'Инструмент',
  guard = 'Защита',
  art = 'Украшение';
const catalogue = [
  job(
    'chest',
    'Накладка сундука',
    'joiner',
    'К свадьбе дочери собрал сундук. Осталось укрепить крышку.',
    household,
    'iron',
    [205, 28, 7],
    32,
    even(1.11),
    'Разогрейте полосу до оранжевого и ударьте плашмя в шести разных местах.',
  ),
  job(
    'slide',
    'Полоса для саней',
    'coach',
    'За перевалом снег лёг раньше срока. Нужна ровная полоса под полоз.',
    household,
    'iron',
    [385, 36, 9],
    36,
    even(1.16),
    flat,
  ),
  job(
    'latch',
    'Язычок засова',
    'mill',
    'Старая защёлка выскакивает от тряски жерновов. Нужна широкая пятка справа.',
    household,
    'iron',
    [178, 24, 9],
    35,
    [1, 1, 1.06, 1.2, 1.36],
    broad,
  ),
  job(
    'shim',
    'Клин для стана',
    'joiner',
    'Под правой стойкой опять гуляет пол. Оставьте один конец толстым.',
    trade,
    'iron',
    [154, 36, 12],
    38,
    [1, 1.08, 1.18, 1.28, 1.4],
    broad,
  ),
  job(
    'strap',
    'Стяжка бочонка',
    'cooper',
    'Дубовые клёпки ещё сырые. Оставьте мне два широких ушка.',
    household,
    'iron',
    [242, 23, 7],
    41,
    ends,
    'Расклепайте оба конца, оставив узкую перемычку.',
  ),
  job(
    'shelf',
    'Угольник полки',
    'inn',
    'На полке стоят кружки в два ряда. Угол должен быть прямым.',
    household,
    'iron',
    [254, 25, 9],
    46,
    even(1.03),
    'Сгибайте середину на роге. Обе полки оставьте прямыми.',
    { bendProfile: [0, 0, 45, 90, 90] },
  ),
  job(
    'hook',
    'Крюк для котла',
    'inn',
    'Котёл у меня тяжёлый. Глубже заверните правую сторону.',
    household,
    'iron',
    [266, 19, 12],
    51,
    even(1.04),
    'Гните правую треть на роге. Длинный хвост оставьте прямым.',
    { bendProfile: [0, 0, 0, 52, 133] },
  ),
  job(
    'handle',
    'Дужка ведра',
    'potter',
    'Глину ношу из ямы. Не хочу опять ободрать ладони.',
    household,
    'iron',
    [337, 19, 8],
    55,
    even(1.05),
    bow,
    { bendProfile: arc(145), finish: 0.18 },
  ),
  job(
    'shoe',
    'Подкова',
    'coach',
    'Вороному нужна ровная дуга. Обе пятки должны смотреть в одну сторону.',
    guard,
    'iron',
    [342, 24, 10],
    61,
    even(1.07),
    bow,
    { bendProfile: [0, 25, 90, 155, 180], reputation: 2 },
  ),
  job(
    'brace',
    'Щиток запястья',
    'miner',
    'На узком лазе сланец сдирает кожу. Нужна гладкая дуга под ремень.',
    guard,
    'steel',
    [202, 39, 6],
    73,
    even(1.07),
    bow,
    { bendProfile: arc(117), finish: 0.28, hardness: 0.62, reputation: 4 },
  ),
  job(
    'shovel',
    'Лопатка для золы',
    'potter',
    'В узкой печи придётся поддевать угли самым краем.',
    trade,
    'iron',
    [245, 38, 8],
    57,
    [1, 1, 1.14, 1.35, 1.52],
    broad,
    { fitting: 'wood', reputation: 2 },
  ),
  job(
    'rib',
    'Гладилка гончара',
    'potter',
    'И одна заусеница оставляет шрам на всей чаше.',
    trade,
    'steel',
    [149, 34, 8],
    68,
    even(1.21),
    flat,
    { finish: 0.47, hardness: 0.69, fitting: 'wood', reputation: 4 },
  ),
  job(
    'tongue',
    'Язычок колокольца',
    'bell',
    'Нужна тяжёлая пятка и тонкий верх. За звон отвечаю сам.',
    trade,
    'steel',
    [166, 22, 14],
    63,
    [1.43, 1.34, 1.17, 1.03, 1],
    'Уплощайте левую часть, не трогая тяжёлый правый конец.',
    { finish: 0.26, reputation: 4 },
  ),
  job(
    'spine',
    'Корешок летописи',
    'scribe',
    'Каждую зиму переплетаю приходскую книгу. Оставьте на ней свой знак.',
    art,
    'copper',
    [222, 34, 5],
    66,
    even(1.16),
    flat,
    { finish: 0.42, stamp: true },
  ),
  job(
    'crest',
    'Геральдический лист',
    'court',
    'Пусть над воротами сияет буковый лист из нашего герба.',
    art,
    'copper',
    [185, 40, 7],
    87,
    leaf,
    'Широко раскуйте центр и плавно сведите ширину к концам.',
    { finish: 0.54, stamp: true, reputation: 6 },
  ),
  job(
    'scroll',
    'Завиток вывески',
    'merchant',
    'Две волны, как на старой вывеске сразу за мостом.',
    art,
    'copper',
    [321, 22, 8],
    85,
    even(1.05),
    'Одну половину гните на роге, вторую в обратную сторону.',
    { bendProfile: [0, 42, 84, 42, 0], finish: 0.36, reputation: 6 },
  ),
  job(
    'brow',
    'Налобная дуга',
    'guild',
    'Для шествия горняков. Подгоните к ободу и поставьте свой знак.',
    guard,
    'steel',
    [263, 34, 7],
    99,
    [1.03, 1.06, 1.31, 1.06, 1.03],
    'Сначала расширьте центр, затем плавно согните всю полосу.',
    { bendProfile: arc(126), finish: 0.43, hardness: 0.65, stamp: true, fitting: 'brass', reputation: 10 },
  ),
  job(
    'crown',
    'Венец светильника',
    'court',
    'Накануне праздника в зале зажгут сотню свечей. Хочу видеть их в меди.',
    art,
    'copper',
    [372, 29, 6],
    110,
    ends,
    'Расширьте концы на плоскости. На роге придайте венцу равномерный изгиб.',
    { bendProfile: arc(192), finish: 0.59, stamp: true, fitting: 'brass', reputation: 13 },
  ),
  job(
    'hinge',
    'Накладка ворот',
    'guild',
    'Купцы пройдут через эти ворота. По клейму узнают, кто их украсил.',
    art,
    'steel',
    [344, 38, 8],
    97,
    [1.35, 1.06, 1.28, 1.06, 1.35],
    'Оставьте две узкие шейки между широкими концами и серединой.',
    { finish: 0.56, stamp: true, fitting: 'brass', reputation: 10 },
  ),
  job(
    'harp',
    'Дуга для арфы',
    'merchant',
    'Музыкантка из Кошице ждёт плавный изгиб с широкой пяткой.',
    art,
    'copper',
    [311, 29, 7],
    106,
    [1, 1.04, 1.14, 1.28, 1.43],
    broad,
    { bendProfile: [0, 12, 34, 71, 116], finish: 0.55, fitting: 'brass', reputation: 13 },
  ),
];
const mean = (a) => a.reduce((sum, n) => sum + n, 0) / a.length;
const integral = (a) => (a[0] + 2 * a[1] + 2 * a[2] + 2 * a[3] + a[4]) / 8;
const sample = (a, u) => {
  const index = Math.min(3, Math.floor(u * 4));
  return a[index] + (a[index + 1] - a[index]) * (u * 4 - index);
};
const clamp = (x) => Math.max(0, Math.min(1, x));
const pct = (x) => Math.round(clamp(x) * 100);
const fmt = (x) => String(Math.round(x * 10) / 10).replace('.', ',');
const travel = (path) => path.slice(1).reduce((total, x, i) => total + Math.abs(x - path[i]), 0);

function commission(pattern, day, rep) {
  const { dimensions, ...order } = pattern;
  const variant = (day - 1 + Math.floor((day - 1) / 5)) % 5;
  order.length = dimensions[0] + [0, -8, 14, 6, -14][variant];
  order.width = dimensions[1] + [0, 1, 2, -1, -2][variant];
  order.height = dimensions[2];
  order.profile = pattern.profile.slice();
  order.bendProfile = pattern.bendProfile.slice();
  order.turn = order.bendProfile[4];
  order.pay += [0, 1, 3, 2, 0][variant] + Math.min(12, Math.floor(rep / 3));
  const spread = integral(order.profile);
  order.targetWidth = order.width * spread;
  order.targetLength = order.length * (1 + 0.69 * (spread - 1));
  order.targetHeight =
    ((order.height * order.length) / order.targetLength) * integral(order.profile.map((x) => 1 / x));
  const uniform = order.profile.every((x) => x === order.profile[0]);
  const shape = order.turn ? 'Изгиб ' + order.turn + '°' : travel(order.bendProfile) ? 'Волна ±84°' : 'Прямо';
  const width = uniform
    ? 'Ширина ' + fmt(order.targetWidth)
    : 'Слева, центр, справа ' + [0, 2, 4].map((i) => fmt(order.width * order.profile[i])).join(' / ');
  order.brief = [
    shape,
    width + ' мм',
    order.finish && 'Блеск ' + pct(order.finish) + '%',
    order.hardness && 'Твёрдость ' + pct(order.hardness) + '%',
    order.stamp && 'Клеймо',
    trimNames[order.fitting],
  ]
    .filter(Boolean)
    .join(' · ');
  return order;
}

// A guaranteed inexpensive job, a bending challenge, a commission needing
// finishing and a rotating showcase from the latest accessible tier.
export function orders(day = 1, rep = 0) {
  const pool = catalogue.filter((job) => job.reputation <= rep);
  const chosen = [];
  function pick(list, index) {
    const rest = list.filter((item) => !chosen.includes(item));
    chosen.push(rest[index % rest.length]);
  }
  pick(pool.slice(0, 5), day - 1);
  pick(
    pool.filter((x) => travel(x.bendProfile) && !x.finish),
    day - 1,
  );
  pick(
    pool.filter((x) => x.finish || x.fitting),
    day - 1,
  );
  const available = pool.filter((x) => !chosen.includes(x));
  const top = Math.max(...available.map((x) => x.reputation));
  pick(
    available.filter((x) => x.reputation === top),
    day - 1,
  );
  return chosen.map((x) => commission(x, day, rep));
}

export function grade(order, m, fitting = null) {
  const a = m.sections,
    q = measure(m),
    rows = [];
  let points = 0,
    weights = 0,
    limit = 1;
  function row(name, value, weight, detail, tip) {
    points += clamp(value) * weight;
    weights += weight;
    rows.push({ name, score: pct(value), detail, tip: value < 0.94 ? tip : '' });
  }
  const turning = travel(order.bendProfile);
  const artistic = order.category === art;
  const spread = integral(order.profile) - 1;
  const uniform = order.profile.every((x) => x === order.profile[0]);
  const widening = spread > 0.075;
  let angle = 0;
  const curves = a.map((s, i) => {
    angle += (s.bend * 180) / Math.PI;
    return [angle, sample(order.bendProfile, i / (a.length - 1))];
  });
  // A mirrored arc is equivalent, but two opposing bends cannot cancel
  // to make a straight product. Check the entire accumulated path.
  const curveErr = Math.min(
    ...[1, -1].map((sign) => mean(curves.map(([actual, want]) => Math.abs(actual * sign - want)))),
  );
  const rotationErr = Math.abs(Math.abs(angle) - order.turn);
  const curveDistance = 0.64 * curveErr + 0.36 * rotationErr;
  const curve = clamp(1 - Math.max(0, curveDistance - 3) / (turning * 0.41 + 13));
  if (turning) {
    const straightErr = 0.64 * mean(curves.map(([, want]) => Math.abs(want))) + 0.36 * order.turn;
    const progress = clamp(1 - curveDistance / straightErr);
    limit = Math.min(limit, 0.14 + 1.34 * progress);
  } else limit = Math.min(limit, 0.23 + curve);
  row(
    'Изгиб',
    curve,
    turning ? 48 : 10,
    turning && !order.turn
      ? 'Вершина ' + Math.round(Math.max(...curves.map(([x]) => Math.abs(x)))) + '° / 84°'
      : Math.round(Math.abs(angle)) + '° / ' + order.turn + '°',
    Math.abs(angle) > order.turn + 6
      ? 'Уберите лишний изгиб обратным рогом.'
      : turning
        ? order.tip
        : 'Выправьте изгиб на роге.',
  );

  const errors = a.map((s, i) => s.w / order.width - sample(order.profile, i / (a.length - 1)));
  const deviation = mean(errors.map(Math.abs));
  const widthScore = clamp(1 - Math.max(0, deviation - 0.022) / (artistic ? 0.25 : 0.18));
  if (widening) {
    const progress = clamp(1 - deviation / spread);
    // A slightly oversized utilitarian piece still has salvage value.
    const overshoot = Math.max(0, mean(errors));
    const allowance = artistic ? 0.085 : 0.05;
    limit = Math.min(limit, 0.07 + 1.36 * progress + Math.min(0.29, (overshoot / allowance) * 0.29));
  }
  const dims = uniform
    ? fmt(q.width) + ' / ' + fmt(order.targetWidth) + ' мм'
    : [0, 0.5, 1].map((u) => fmt(a[Math.round(u * (a.length - 1))].w)).join(' · ') + ' мм';
  const worst = errors.map(Math.abs).indexOf(Math.max(...errors.map(Math.abs)));
  const area = worst < a.length / 3 ? 'слева' : worst > (a.length * 2) / 3 ? 'справа' : 'в центре';
  row(
    uniform ? 'Ширина' : 'Профиль',
    widthScore,
    widening ? 44 : 10,
    dims,
    errors[worst] < 0
      ? 'Расширьте участок ' + area + ' на плоскости.'
      : 'Слишком широко ' + area + '. При следующей ковке смягчите удар.',
  );

  const lengthError = Math.abs(q.length / order.targetLength - 1);
  const thicknessError = mean(
    a.map((s, i) =>
      Math.abs(
        (((s.h / order.height) * order.targetLength) / order.length) * sample(order.profile, i / (a.length - 1)) -
          1,
      ),
    ),
  );
  const gauge = 1 - Math.max(0, lengthError - 0.03) * 3 - Math.max(0, thicknessError - 0.06) * 1.7;
  row(
    'Длина и толщина',
    gauge,
    13,
    fmt(q.length) +
      ' × ' +
      fmt(q.height) +
      ' мм · цель ' +
      fmt(order.targetLength) +
      ' × ' +
      fmt(order.targetHeight),
    q.length < order.targetLength
      ? 'Вытяните короткие участки узким бойком.'
      : 'Избегайте повторных ударов в одну точку.',
  );

  const symmetry = mean(a.map((s, i) => Math.abs(s.w - a[a.length - 1 - i].w) / order.width));
  const mirrored = order.profile.every((v, i) => v === order.profile[4 - i]);
  const balance =
    1 - mean(a.map((s) => Math.abs(s.skew))) * 2 - (mirrored ? Math.max(0, symmetry - 0.045) * 2 : 0);
  const massError = Math.abs(q.volume / (order.length * order.width * order.height) - 1);
  row(
    'Баланс',
    balance - Math.max(0, massError - 0.04) * 2,
    8,
    Math.round(q.weight) + ' г · тончайшее место ' + fmt(q.minHeight) + ' мм',
    'Держите удар ближе к продольной оси. Не снимайте лишний металл.',
  );
  const damage = Math.max(q.damage, ...a.map((s) => s.damage));
  const condition = 1 - damage - Math.max(0, q.stress - 0.17) * 0.7;
  const correct = order.material === m.material;
  if (!correct) limit = Math.min(limit, 0.62);
  limit = Math.min(limit, 1 - damage * 0.86, 1 - Math.max(0, massError - 0.08) * 2.4);
  row(
    'Металл',
    correct ? condition : 0,
    13,
    metalNames[m.material] + ' · дефекты ' + pct(damage) + '%',
    !correct ? 'Заказчик просил другой металл.' : 'Избегайте перегрева и ковки холодных мест.',
  );
  if (order.hardness) {
    const hardened = clamp((q.hard - 0.43) / (order.hardness - 0.43));
    row(
      'Твёрдость',
      hardened,
      16,
      pct(q.hard) + '% / ' + pct(order.hardness) + '%',
      'Перенесите горячее изделие в воду. После нового нагрева твёрдость снизится.',
    );
    limit = Math.min(limit, 0.65 + 0.35 * hardened);
  }
  if (order.finish) {
    const shine = mean(a.map((s) => Math.min(1, s.polish / order.finish)));
    row(
      'Отделка',
      shine,
      21,
      pct(q.polish) + '% / ' + pct(order.finish) + '%',
      'Пройдите матовые места напильником и отполируйте.',
    );
    limit = Math.min(limit, 0.61 + 0.45 * shine);
  }
  if (order.stamp) {
    row('Клеймо', q.marked ? 1 : 0, 8, q.marked ? 'Есть оттиск' : 'Нет оттиска', 'Нанесите клеймо.');
    if (!q.marked) limit = Math.min(limit, 0.78);
  }
  if (order.fitting || fitting) {
    const joined = fitting === order.fitting;
    row(
      'Сборка',
      joined ? 1 : 0,
      12,
      trimNames[fitting] || 'Без фурнитуры',
      order.fitting ? 'Установите фурнитуру из заказа.' : 'Заказчик просил без фурнитуры.',
    );
    if (!joined) limit = Math.min(limit, 0.57);
  }
  const score = pct(Math.min(points / weights, limit));
  const accepted = score >= 40;
  const pay = accepted ? Math.round(order.pay * (score / 100) ** 1.45) : Math.floor(score / 10);
  return {
    score,
    pay,
    rows,
    accepted,
    rep: accepted
      ? 1 + Number(score >= 70) + Number(score >= 90) + Number(score >= 85 && order.reputation >= 6)
      : 0,
  };
}
