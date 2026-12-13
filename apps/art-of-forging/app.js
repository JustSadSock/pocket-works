import { registerAppServiceWorker } from '../../shared/pwa-utils.js';
import { installMobileRuntime } from '../../shared/mobile-runtime.js';
import { createVersionedStore } from '../../shared/capabilities/storage.js';
import { createWorkshopMode } from '../../shared/workshop-mode.js';
import { createMetal, measure, step, work, coolOnRack } from './metal.js';
import { orders, grade } from './orders.js';
import { Sound } from './audio.js';
import { Stroke } from './motion.js';
import { createView } from './view.js';
installMobileRuntime();
// A first catalog visit may inherit only the launcher worker. In that case
// the shared release guard finds the parent registration instead of creating
// the initial app scope. Leave all subsequent updates to the managed runtime.
window.addEventListener(
  'load',
  async () => {
    if (!navigator.serviceWorker || !window.__POCKET_WORKS_RELEASE__?.verified) return;
    try {
      const scope = new URL('./', location.href);
      const inherited = await navigator.serviceWorker.getRegistration(scope.href);
      if (inherited && inherited.scope !== scope.href) {
        const installed = await registerAppServiceWorker();
        if (!installed) toast('Автономный режим недоступен');
      }
    } catch {
      toast('Не удалось проверить автономный режим');
    }
  },
  { once: true },
);
const $ = (id) => document.getElementById(id),
  canvas = $('scene');
const materials = { iron: 'Железо', steel: 'Сталь', copper: 'Медь' },
  fittings = { wood: 'Дерево', brass: 'Латунь' };
const tools = {
  hammer: 'Молот',
  peen: 'Боёк',
  round: 'Сфера',
  sledge: 'Кувалда',
  file: 'Напильник',
  buff: 'Лощило',
  stamp: 'Клеймо',
};
const stations = { fire: 'Горн', anvil: 'Ковка', water: 'Вода', bench: 'Отделка', inspect: 'Осмотр' };
const supports = { face: 'Плоскость', horn: 'Рог ↷', reverse: 'Рог ↶' };
const upgrades = {
  round: [25, 'Сферический молот', 'Шире раздаёт металл поперёк полосы.'],
  sledge: [38, 'Кувалда', 'Широкий след и сильнее сжатие за один удар.'],
  hearth: [42, 'Двойное дутьё', 'Угли прогревают большую часть полосы.'],
  vise: [24, 'Тиски', 'Фиксация на верстаке для более глубокой обработки.'],
  anvil: [66, 'Стальная плита', 'Усиленная наковальня передаёт на 15% больше усилия.'],
  lamp: [18, 'Масляный фонарь', 'Тёплая подсветка над верстаком.'],
};
const defaults = {
  coins: 38,
  rep: 0,
  day: 1,
  stock: { iron: 2, steel: 1, copper: 1, coal: 6 },
  gear: [],
  archive: [],
  current: null,
  settings: {
    volume: 0.78,
    music: 0.34,
    fx: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.16 : 1,
    sensitivity: 1,
    scale: 1,
    quality: 'auto',
    detail: false,
  },
};
let reset = false,
  storageIssue = false;
const store = createVersionedStore({
  namespace: 'pocket-works:art-of-forging',
  version: 1,
  defaults,
  onError() {
    storageIssue = true;
  },
});
const valid = (m) =>
  m &&
  Object.hasOwn(materials, m.material) &&
  m.sections?.length === 41 &&
  m.sections.every((s) =>
    [
      'x',
      'z',
      'h',
      'w',
      't',
      'volume',
      'bend',
      'theta',
      'skew',
      'damage',
      'hard',
      'stress',
      'polish',
      'scale',
    ].every((k) => Number.isFinite(s[k])),
  ) &&
  Array.isArray(m.stamps) &&
  Array.isArray(m.history);
let state = store.getAll();
if (
  ![state.coins, state.rep, state.day, state.stock?.coal, state.settings?.scale].every(Number.isFinite) ||
  !Array.isArray(state.gear) ||
  !Array.isArray(state.archive) ||
  state.archive.some((x) => !valid(x.m)) ||
  (state.current && (!valid(state.current.m) || !Object.hasOwn(stations, state.current.station)))
) {
  state = structuredClone(defaults);
  storageIssue = true;
}
const cfg = state.settings,
  sound = new Sound();
const save = () => {
  if (!reset && !store.replace(state)) toast('Не удалось сохранить. Проверьте свободное место.');
};
createWorkshopMode({
  appName: 'The Art of Forging',
  version: '0.1.1',
  cachePrefix: 'art-of-forging-',
  storageNamespace: 'pocket-works:art-of-forging',
  onReset() {
    reset = true;
    store.reset();
    location.reload();
  },
});
let view,
  home = true,
  panel = '',
  draft,
  preview = null,
  aim = null,
  grab = null,
  charge = 0,
  blast = false,
  stroke = null,
  locked = false,
  stats,
  clock = 0,
  last = 0,
  lastPaint = 0,
  lastSave = 0,
  stamp = 0,
  toastID,
  frameCount = 0;
const active = () => preview || state.current;
const round = Math.round,
  fmt = (n) => Number(n.toFixed(1)).toLocaleString('ru'),
  pct = (n) => round(n * 100) + '%';
const btn = (key, text, style = '') =>
  '<button data-act="' + key + '" class="' + style + '">' + text + '</button>';
const paths = {
  fire: 'M14 2Q16 7 12 10Q11 7 8 6Q9 9 6 12C0 22 19 27 20 15Q21 10 14 2ZM11 21Q8 17 13 14Q16 18 14 21',
  anvil: 'M2 8H8V6H22L20 11H17Q11 14 18 17V19H8V17Q14 14 8 12Q4 12 2 8Z',
  water: 'M12 2Q5 11 5 15A7 7 0 0 0 19 15Q19 11 12 2ZM9 15Q9 18 12 18',
  bench: 'M3 17L15 5L19 9L7 21H3ZM17 7L21 3M6 14L10 18M9 11L13 15M12 8L16 12',
  inspect: 'M2 12Q12 -1 22 12Q12 25 2 12ZM15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12',
  book: 'M12 6Q7 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q17 3 12 6V20',
  shop: 'M4 9V20H20V9M2 9L5 4H19L22 9Q20 13 17 9Q14 13 12 9Q9 13 7 9Q4 13 2 9M9 20V14H14V20',
  settings: 'M3 6H7M11 6H21M3 12H13M17 12H21M3 18H6M10 18H21M7 4V8H11V4ZM13 10V14H17V10ZM6 16V20H10V16Z',
  archive: 'M2 4H22V9H2ZM4 9V21H20V9M9 13H15',
  menu: 'M3 6H21M3 12H17M3 18H21',
  flip: 'M2 12Q3 5 12 5Q21 5 22 12L18 8M22 12L19 15M22 16Q11 24 3 16L2 20M3 16L8 16',
};
const icon = (k) => '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + paths[k] + '"/></svg>';
const ib = (key, label) =>
  '<button data-act="' +
  key +
  '" aria-label="' +
  label +
  '" title="' +
  label +
  '">' +
  icon(key) +
  '</button>';
function toast(t) {
  clearTimeout(toastID);
  $('toast').textContent = t;
  toastID = setTimeout(() => ($('toast').textContent = ''), 2600);
}
function settings() {
  sound.set(cfg.volume, cfg.music);
  document.documentElement.style.setProperty('--scale', cfg.scale);
}
function pause() {
  return !!panel || document.hidden || !!document.querySelector('.workshop-mode.is-open');
}
function close() {
  clearTimeout(toastID);
  $('toast').textContent = '';
  panel = '';
  $('curtain').hidden = true;
  $('room').classList.remove('reading');
}
function sheet(title, body) {
  clearTimeout(toastID);
  $('toast').textContent = '';
  const paper = $('paper');
  $('room').classList.add('reading');
  $('curtain').hidden = false;
  paper.innerHTML =
    '<div class="heading"><h2>' +
    title +
    '</h2>' +
    '<button class="dismiss" data-act="close" aria-label="Закрыть">×</button>' +
    '</div>' +
    body;
  paper.scrollTop = 0;
  paper.focus({ preventScroll: true });
}
const line = (a, b) => '<div class="line"><div>' + a + '</div><div>' + b + '</div></div>';
function price(key) {
  return (
    { iron: 6, steel: 12, copper: 15, coal: 7 }[key] +
    (key === 'iron' ? 0 : Math.round(1.5 * Math.sin(state.day * 2.19 + key.length)))
  );
}
function offer() {
  const a = active();
  return a?.order ? grade(a.order, a.m, a.fitting) : null;
}
function summary(m) {
  const q = measure(m);
  return (
    fmt(q.length) +
    ' × ' +
    fmt(q.width) +
    ' × ' +
    fmt(q.height) +
    ' мм · ' +
    round(q.weight) +
    ' г · ' +
    round(q.bend) +
    '°'
  );
}
// Plan view of the requested path or the actual measured section edges.
function sketch(order, m) {
  let x = 0,
    z = 0;
  const a = Array.from({ length: 41 }, (_, i) => {
    if (m) return m.sections[i];
    const j = Math.min(3, Math.floor(i / 10)),
      f = i / 10 - j;
    const lerp = (b) => b[j] * (1 - f) + b[j + 1] * f;
    const theta = ((lerp(order.bendProfile) - order.turn / 2) * Math.PI) / 180;
    x += (Math.cos(theta) * order.length) / 40;
    z += (Math.sin(theta) * order.length) / 40;
    return { x, z, theta, w: order.width * lerp(order.profile) };
  });
  const edge = (d) =>
    a.map((s) => [s.x - d * s.w * 0.5 * Math.sin(s.theta), s.z + d * s.w * 0.5 * Math.cos(s.theta)]);
  const pts = edge(-1).concat(edge(1).reverse()),
    xs = pts.map((p) => p[0]),
    ys = pts.map((p) => p[1]);
  const box = [xs, ys]
    .map((a) => Math.min(...a) - 5)
    .concat([xs, ys].map((a) => Math.max(...a) - Math.min(...a) + 10));
  return (
    '<svg class="sketch" viewBox="' + box.join(' ') + '"><polygon points="' + pts.join(' ') + '"/></svg>'
  );
}
function readBook(kind) {
  if (locked) return;
  grab = aim = null;
  charge = 0;
  blast = false;
  panel = kind;
  save();
  const a = active(),
    order = a?.order;
  const wallet =
    '<p class="meta">День ' + state.day + '　·　' + state.coins + ' кр.　·　Слава ' + state.rep + '</p>';
  if (kind === 'book') {
    const list = orders(state.day, state.rep);
    sheet(
      'Заказы',
      wallet +
        (state.current
          ? '<h3>На верстаке</h3>' +
            line(state.current.order?.name || 'Вольная работа', btn('resume', 'Продолжить', 'seal')) +
            '<p>Завершите работу или сдайте её в лом, чтобы открыть новые заказы.</p>' +
            btn('discard', 'Сдать в лом')
          : list
              .map(
                (o, i) =>
                  '<button class="job" data-act="job:' +
                  i +
                  '">' +
                  sketch(o) +
                  '<span><b>' +
                  o.name +
                  '</b><small>' +
                  o.client +
                  ' · ' +
                  materials[o.material] +
                  '</small></span><strong>' +
                  o.pay +
                  ' кр.</strong></button>',
              )
              .join('') + btn('next', 'Завтра →')) +
        '<div class="actions">' +
        btn('free', 'Вольная ковка') +
        btn('archive', 'Коллекция') +
        btn('shop', 'Лавка') +
        '</div>',
    );
  } else if (kind === 'job') {
    const o = draft;
    sheet(
      o?.name || 'Вольная ковка',
      (o
        ? '<p><i>«' +
          o.story +
          '»</i>　' +
          o.client +
          '</p>' +
          sketch(o) +
          '<h3>' +
          o.brief +
          '</h3><p>' +
          o.tip +
          '</p><p>Нужно ' +
          materials[o.material].toLowerCase() +
          ', заготовка ' +
          o.length +
          ' × ' +
          o.width +
          ' × ' +
          o.height +
          ' мм. До ' +
          o.pay +
          ' кр.</p>'
        : '<p>Сделайте собственную вещь и оставьте в коллекции. В этом режиме материалы, топливо и все инструменты бесплатны.</p><div class="sizes">' +
          ['Длина', 'Ширина', 'Толщина']
            .map(
              (n, i) =>
                '<label>' +
                n +
                ', мм<input type="number" id="size' +
                i +
                '" min="' +
                [140, 12, 4][i] +
                '" max="' +
                [390, 56, 19][i] +
                '" value="' +
                [225, 26, 10][i] +
                '"></label>',
            )
            .join('') +
          '</div>') +
        '<h3>Выберите металл</h3><div class="actions">' +
        Object.keys(materials)
          .map((k) =>
            btn(
              'take:' + k,
              materials[k] + (o ? ' · ' + (state.stock[k] ? 'со склада' : price(k) + ' кр.') : ''),
              k === o?.material ? 'seal' : '',
            ),
          )
          .join('') +
        '</div>' +
        btn('book', '← Заказы'),
    );
  } else if (kind === 'shop') {
    sheet(
      'Лавка',
      wallet +
        '<h3>Склад</h3>' +
        Object.keys(state.stock)
          .map((k) =>
            line(
              (materials[k] || 'Уголь × 4') + ' <small>в запасе ' + state.stock[k] + '</small>',
              btn('buy:' + k, price(k) + ' кр.'),
            ),
          )
          .join('') +
        '<h3>Обустройство кузницы</h3>' +
        Object.entries(upgrades)
          .map(([k, [cost, title, desc]]) =>
            line(
              '<b>' + title + '</b><small>' + desc + '</small>',
              state.gear.includes(k) ? 'Куплено' : btn('upgrade:' + k, cost + ' кр.'),
            ),
          )
          .join('') +
        (state.coins < 8 ? btn('aid', 'Подработка · получить 10 кр. за день', 'seal') : ''),
    );
  } else if (kind === 'menu') {
    sheet(
      'Мастерская',
      wallet +
        '<div class="actions">' +
        btn('resume', 'Продолжить', 'seal') +
        btn('book', 'Заказы') +
        btn('shop', 'Лавка') +
        btn('archive', 'Коллекция') +
        btn('settings', 'Настройки') +
        btn('help', 'Как играть') +
        btn('home', 'К заставке') +
        '</div><a class="back" href="../../">← Pocket Works</a>',
    );
  } else if (kind === 'settings') {
    sheet(
      'Настройки',
      [
        ['volume', 'Звуки'],
        ['music', 'Музыка'],
        ['sensitivity', 'Камера', 0.4, 2],
        ['fx', 'Эффекты'],
        ['scale', 'Размер текста', 0.9, 1.2],
      ]
        .map(
          ([key, label, min = 0, max = 1]) =>
            '<label class="line">' +
            label +
            '<input type="range" data-pref="' +
            key +
            '" min="' +
            min +
            '" max="' +
            max +
            '" step=".05" value="' +
            cfg[key] +
            '"></label>',
        )
        .join('') +
        '<label class="line">Графика<select data-pref="quality">' +
        [
          ['auto', 'Авто'],
          ['high', 'Детальная'],
          ['low', 'Экономная'],
        ]
          .map(
            ([k, v]) =>
              '<option value="' + k + '" ' + (cfg.quality === k ? 'selected' : '') + '>' + v + '</option>',
          )
          .join('') +
        '</select></label><label class="line">Замеры на экране<input type="checkbox" data-pref="detail" ' +
        (cfg.detail ? 'checked' : '') +
        '></label>' +
        btn('help', 'Приёмы работы'),
    );
  } else if (kind === 'help') {
    sheet(
      'Приёмы работы',
      '<p><b>Горн.</b> Сдвигайте полосу пальцем по огню. Мехи ускоряют нагрев. Слишком яркий жар портит поверхность. Новый нагрев расходует одну порцию угля.</p><p><b>Наковальня.</b> Коснитесь нужного места. Дольше держите для сильного удара, ведите в сторону для косого. Край становится тоньше центра. Узкий боёк вытягивает, рог загибает. Нажмите на название опоры для смены.</p><p><b>Вода и верстак.</b> Вода упрочняет горячую сталь, но резкий перепад оставляет напряжения. Ведите напильник по остывшей полосе. Ход влево снимает больше металла. Лощилом растирайте поверхность до блеска. Касание даёт короткий проход.</p><p><b>Осмотр.</b> Вращайте вещь пальцем. Два пальца или колесо меняют приближение. В других видах тяните за фон для движения камеры. Нажмите название заказа, чтобы сравнить результат и чертёж. В книге время останавливается.</p>' +
        btn('close', 'К работе', 'seal'),
    );
  } else if (kind === 'report') {
    const r = offer(),
      q = measure(a.m);
    sheet(
      order?.name || 'Вольная работа',
      (order ? '<p>' + order.client + ' · ' + order.brief + '</p><p><i>' + order.tip + '</i></p>' : '') +
        '<div class="compare">' +
        (order ? '<div>Чертёж' + sketch(order) + '</div>' : '') +
        '<div>Изделие' +
        sketch(null, a.m) +
        '</div></div><p>' +
        summary(a.m) +
        '</p>' +
        (r
          ? '<h3>Оценка ' +
            r.score +
            ' / 100　·　' +
            (r.accepted ? r.pay + ' кр.' : 'пока не примут') +
            '</h3>'
          : '') +
        '<div class="actions">' +
        btn('close', 'К работе') +
        (q.maxTemp > 50
          ? btn('rack', 'Остудить на воздухе', 'seal') + btn('dip', 'К воде')
          : r
            ? r.accepted
              ? btn('sell', 'Сдать за ' + r.pay + ' кр.', 'seal')
              : ''
            : btn('keep', 'В коллекцию', 'seal')) +
        '</div>' +
        (q.maxTemp > 50
          ? '<p>Перед сдачей дайте металлу остыть. На воздухе время пройдёт быстрее. В воде изменятся твёрдость и напряжения.</p>'
          : '') +
        (r
          ? r.rows
              .map((row) =>
                line(
                  '<b>' + row.name + '</b> · ' + row.detail + '<small>' + row.tip + '</small>',
                  row.score + '%',
                ),
              )
              .join('')
          : '') +
        '<p>Твёрдость ' +
        pct(q.hard) +
        ' · дефекты ' +
        pct(q.damage) +
        ' · напряжения ' +
        pct(q.stress) +
        ' · блеск ' +
        pct(q.polish) +
        '</p>' +
        btn('discard', 'Отказаться от работы'),
    );
  } else if (kind === 'discard')
    sheet(
      'Отказаться от работы?',
      '<p>Заготовка будет потеряна. Вернуть её не получится.</p>' +
        btn('close', 'Отмена') +
        btn('scrap', order ? 'В лом · 1 кр.' : 'Убрать заготовку', 'seal'),
    );
  else if (kind === 'fit')
    sheet(
      'Фурнитура',
      '<p>Крепление на левом конце. Снятая деталь возвращается в лавку по цене покупки.</p><div class="actions">' +
        (a.fitting
          ? btn('fit:none', 'Снять крепление')
          : Object.keys(fittings)
              .map((k) =>
                btn('fit:' + k, fittings[k] + (order ? ' · 4 кр.' : ''), order?.fitting === k ? 'seal' : ''),
              )
              .join('')) +
        '</div>',
    );
  else if (kind === 'archive')
    sheet(
      'Коллекция',
      '<p>Последние двенадцать работ. Откройте изделие для осмотра.</p>' +
        (state.archive
          .map(
            (x, i) =>
              '<button class="job" data-act="see:' +
              i +
              '">' +
              sketch(null, x.m) +
              '<span>' +
              x.name +
              '<small>День ' +
              x.day +
              ' · ' +
              materials[x.m.material] +
              '</small></span><strong>' +
              x.result +
              '</strong></button>',
          )
          .join('') || btn('book', 'Выбрать первый заказ', 'seal')),
    );
}
function start(material) {
  if (state.current) return;
  const o = draft;
  let dims = o ? [o.length, o.width, o.height] : [0, 1, 2].map((i) => $('size' + i).valueAsNumber);
  if (!o && dims.some((x, i) => !Number.isFinite(x) || !$('size' + i).checkValidity()))
    return toast('Размеры в мм — 140–390, 12–56 и 4–19');
  if (o) {
    const cost = (state.stock[material] ? 0 : price(material)) + (state.stock.coal ? 0 : price('coal'));
    if (state.coins < cost) {
      readBook('shop');
      return toast('Недостаточно средств на металл и топливо');
    }
    state.coins -= cost;
    if (state.stock[material]) state.stock[material]--;
    if (!state.stock.coal) state.stock.coal = 4;
    state.stock.coal--;
  }
  state.current = {
    m: createMetal(material, ...dims),
    order: o,
    focus: 0.5,
    station: 'fire',
    tool: 'hammer',
    support: 'face',
    flip: false,
    fitting: null,
  };
  sound.cue('move');
  go();
}
function go() {
  close();
  home = false;
  preview = null;
  view.straighten();
  aim = grab = null;
  blast = false;
  charge = 0;
  render();
  save();
}
function finish(sale) {
  const a = state.current,
    r = offer();
  if ((sale && !r?.accepted) || measure(a.m).maxTemp > 50) return;
  const name = a.order?.name || 'Вольная работа';
  state.archive.unshift({
    name,
    m: a.m,
    day: state.day,
    result: sale ? r.score + '/100' : '✦',
    fitting: a.fitting,
  });
  state.archive.length = Math.min(state.archive.length, 12);
  if (sale) {
    state.coins += r.pay;
    state.rep += r.rep;
    state.day++;
  }
  state.current = null;
  blast = false;
  home = true;
  panel = 'paid';
  sound.cue('sell');
  render();
  save();
  sheet(
    sale ? 'Заказ принят' : 'Работа сохранена',
    sketch(null, a.m) +
      '<h3>' +
      name +
      '</h3>' +
      (sale
        ? '<p>' +
          a.order.client +
          ' · ' +
          r.score +
          ' из 100</p><p>+' +
          r.pay +
          ' кр.　·　Слава +' +
          r.rep +
          '　·　В кошельке ' +
          state.coins +
          ' кр.</p>'
        : '') +
      '<div class="actions">' +
      btn('book', 'Новые заказы', 'seal') +
      btn('shop', 'Лавка') +
      btn('archive', 'Коллекция') +
      '</div><a class="back" href="../../">← Pocket Works</a>',
  );
}
function render() {
  const a = active(),
    s = a?.station;
  $('loading').hidden = true;
  $('room').classList.toggle('intro', home);
  $('home').hidden = $('utility').hidden = !home;
  $('bar').hidden = false;
  $('hud').hidden = home;
  $('primary-action').textContent = state.current
    ? 'Продолжить'
    : state.day > 1
      ? 'Выбрать заказ'
      : 'Начать работу';
  $('home').querySelector('[data-act=free]').hidden = !!state.current;
  $('home').querySelector('[data-act=book]').hidden = !state.current && state.day > 1;
  $('bar').innerHTML = home
    ? ib('shop', 'Лавка') + ib('archive', 'Коллекция') + ib('settings', 'Настройки')
    : preview
      ? btn('back', '← Коллекция')
      : ib('shop', 'Лавка') + ib('menu', 'Меню');
  if (home) return;
  const m = a.m,
    q = measure(m),
    o = a.order;
  $('top').innerHTML = preview
    ? '<b>' + a.name + '</b>'
    : btn(
        'report',
        '<b>' +
          (o?.name || 'Вольная работа') +
          '</b> <span>›</span><small>' +
          (o?.brief || materials[m.material]) +
          '</small>',
      );
  $('context').innerHTML = preview
    ? ''
    : btn('detail', materials[m.material] + ' · <span id="degree"></span>', 'measure') +
      '<div id="details"></div>';
  const owned = (k) => !o || state.gear.includes(k);
  const choice = (k) => btn('tool:' + k, tools[k], a.tool === k ? 'on' : '');
  const flip =
    '<button data-act="flip" title="Перевернуть" aria-label="Перевернуть">' + icon('flip') + '</button>';
  $('tools').innerHTML = {
    fire:
      btn('blast', blast ? 'Сбавить дутьё' : 'Раздуть мехи', blast ? 'on' : '') +
      '<span class="stock">' +
      (o ? 'Уголь · ' + state.stock.coal : 'Уголь · ∞') +
      '</span>',
    anvil:
      choice('hammer') +
      choice('peen') +
      (owned('round') ? choice('round') : '') +
      (owned('sledge') ? choice('sledge') : '') +
      btn('support', supports[a.support], 'support') +
      flip,
    water: btn('flip', 'Перевернуть') + btn('station:bench', 'На верстак →'),
    bench:
      choice('file') + choice('buff') + choice('stamp') + btn('fit', fittings[a.fitting] || 'Сборка') + flip,
    inspect:
      btn('reset', 'Сбросить вид') +
      flip +
      (preview ? '' : btn('report', o ? 'Оценить и сдать' : 'Сохранить работу', 'on')),
  }[s];
  $('stations').hidden = !!preview;
  $('stations').innerHTML = Object.keys(stations)
    .map((k) => btn('station:' + k, icon(k) + stations[k], k === s ? 'current' : ''))
    .join('');
  $('meter').hidden = true;
  info(q);
}
function info(q) {
  const a = active(),
    s = a.station;
  if (preview) {
    $('tip').textContent = summary(a.m);
    return;
  }
  const m = a.m,
    ready = m.material === 'copper' ? 620 : 860;
  const danger = m.material === 'copper' ? 965 : 1210;
  const local = m.sections[round((aim?.u ?? a.focus) * 40)];
  $('degree').textContent = round(aim ? local.t : q.maxTemp) + ' °C';
  $('details').innerHTML = cfg.detail
    ? summary(m) +
      '<br>' +
      round(q.minTemp) +
      '–' +
      round(q.maxTemp) +
      ' °C　·　Блеск ' +
      pct(q.polish) +
      '<br>Твёрдость ' +
      pct(q.hard) +
      '　·　Дефекты ' +
      pct(q.damage) +
      '<br>Напряжения ' +
      pct(q.stress) +
      ' · Окалина ' +
      pct(q.scale)
    : '';
  let t;
  if (s === 'fire') {
    t =
      q.maxTemp > danger
        ? 'Перегрев! Перенесите на наковальню'
        : q.temp >= ready * 0.92
          ? 'Металл податлив. Выберите «Ковка»'
          : q.maxTemp >= ready
            ? 'Сдвиньте полосу, чтобы прогреть края'
            : 'Прогрейте полосу. Тяните её вдоль углей';
    $('stations')
      .querySelector('[data-act="station:anvil"]')
      .classList.toggle('ready', q.maxTemp >= ready);
  } else if (s === 'anvil') {
    t =
      q.maxTemp < ready * 0.57
        ? 'Металл остыл. Вернитесь к горну'
        : a.support !== 'face'
          ? 'Ударьте в месте сгиба · дуга ' + round(q.bend) + '°'
          : a.tool === 'peen'
            ? 'Узкий боёк вытягивает участок вдоль полосы'
            : a.m.history.length < 2
              ? 'Коснитесь металла. Удерживайте для сильного удара'
              : 'Ширина ' +
                fmt(q.width) +
                ' мм · ' +
                (a.order ? 'Нажмите на заказ для оценки' : 'Толщина ' + fmt(q.height) + ' мм');
  } else if (s === 'water')
    t = q.maxTemp > 120 ? 'Пар уходит · твёрдость ' + pct(q.hard) : 'Металл остыл · твёрдость ' + pct(q.hard);
  else if (s === 'bench')
    t =
      a.tool === 'stamp'
        ? 'Коснитесь места для оттиска'
        : q.temp > 420
          ? 'После охлаждения отделка эффективнее'
          : (a.tool === 'file' ? 'Ведите напильник влево' : 'Растирайте лощилом') +
            ' · блеск ' +
            pct(q.polish);
  else t = 'Вращайте изделие · ' + summary(m);
  if ($('tip').textContent !== t) $('tip').textContent = t;
}
function changeStation(s) {
  const a = state.current;
  if (a.station === s) {
    view.straighten();
    return;
  }
  if (s === 'fire' && a.order) {
    if (!state.stock.coal) {
      readBook('shop');
      return toast('Закончился уголь. Купите его в лавке');
    }
    state.stock.coal--;
  }
  a.station = s;
  a.tool = s === 'bench' ? 'file' : s === 'anvil' ? a.hammer || 'hammer' : 'hammer';
  aim = grab = null;
  charge = 0;
  blast = false;
  stamp = clock + 0.48;
  view.straighten();
  sound.cue('move');
  render();
  save();
}
function handle(action) {
  if (locked) return;
  if (stroke) {
    if (stroke.ended) deferred = action;
    return;
  }
  const [k, v] = action.split(':'),
    a = state.current;
  if (k === 'begin' || k === 'resume') {
    if (a) return go();
    if (state.day !== 1 || !state.stock.iron || !state.stock.coal) return readBook('book');
    draft = orders(1, 0)[0];
    return start('iron');
  }
  if (k === 'home') {
    cancel();
    close();
    home = true;
    preview = null;
    blast = false;
    render();
    return;
  }
  if (k === 'close') {
    close();
    render();
    return;
  }
  if (k === 'job') {
    draft = orders(state.day, state.rep)[+v];
    return readBook('job');
  }
  if (k === 'free') {
    if (a) {
      readBook('book');
      return toast('Сначала завершите текущую работу');
    }
    draft = null;
    return readBook('job');
  }
  if (k === 'take') return start(v);
  if (k === 'rack') {
    const seconds = coolOnRack(a.m);
    sound.cue('move');
    save();
    readBook('report');
    toast('Остыло на воздухе · ' + Math.ceil(seconds / 60) + ' мин.');
    return;
  }
  if (k === 'dip') {
    close();
    changeStation('water');
    render();
    return;
  }
  if (k === 'sell' || k === 'keep') return finish(k === 'sell');
  if (k === 'scrap') {
    if (a.order) state.coins++;
    state.current = null;
    home = true;
    render();
    return readBook('book');
  }
  if (k === 'next') {
    state.day++;
    return readBook('book');
  }
  if (k === 'buy' || k === 'upgrade' || k === 'aid') {
    if (k === 'aid') {
      if (state.coins < 8) {
        state.day++;
        state.coins += 10;
      }
    } else {
      const cost = k === 'buy' ? price(v) : upgrades[v][0];
      if (state.coins < cost) {
        sound.cue('error');
        return toast('Не хватает ' + (cost - state.coins) + ' кр.');
      }
      state.coins -= cost;
      if (k === 'buy') state.stock[v] += v === 'coal' ? 4 : 1;
      else state.gear.push(v);
    }
    sound.cue('buy');
    readBook('shop');
    toast('В кошельке ' + state.coins + ' кр.');
    return;
  }
  if (k === 'see') {
    preview = { ...structuredClone(state.archive[+v]), station: 'inspect', focus: 0.5 };
    home = false;
    view.straighten();
    close();
    render();
    return;
  }
  if (k === 'back') {
    preview = null;
    home = !a;
    view.straighten();
    render();
    return readBook('archive');
  }
  if (k === 'station') {
    cancel();
    return changeStation(v);
  }
  if (k === 'reset') {
    view.straighten();
    return;
  }
  if (k === 'flip') {
    active().flip = !active().flip;
    sound.cue('turn');
    stamp = clock + 0.28;
  } else if (k === 'detail') {
    cfg.detail = !cfg.detail;
  } else if (k === 'blast') {
    blast = !blast;
    sound.cue('turn');
  } else if (k === 'support') {
    aim = null;
    a.support = { face: 'horn', horn: 'reverse', reverse: 'face' }[a.support];
    sound.cue('tongs');
    stamp = clock + 0.35;
  } else if (k === 'tool') {
    a.tool = v;
    if (a.station === 'anvil') a.hammer = v;
    sound.cue('turn');
  } else if (k === 'fit' && v) {
    if (a.order && v !== 'none' && state.coins < 4) return toast('Нужно 4 кр. на крепление');
    if (a.order) state.coins += v === 'none' ? 4 : -4;
    a.fitting = v === 'none' ? null : v;
    sound.cue('fit');
    close();
  } else {
    sound.cue('open');
    return readBook(k);
  }
  render();
  save();
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (b) {
    sound.start();
    handle(b.dataset.act);
  }
  if (e.target === $('curtain')) handle('close');
});
document.addEventListener('input', (e) => {
  const key = e.target.dataset.pref;
  if (!key) return;
  cfg[key] = key === 'quality' ? e.target.value : key === 'detail' ? e.target.checked : +e.target.value;
  settings();
  save();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !document.querySelector('.workshop-mode.is-open'))
    handle(panel ? 'close' : preview ? 'back' : home ? 'settings' : 'menu');
  if (!home && !pause() && !preview && '12345'.includes(e.key))
    handle('station:' + Object.keys(stations)[+e.key - 1]);
});
function hit(p, power, angle) {
  if (!p || locked || preview || home) return;
  const a = state.current,
    m = a.m;
  const tool = a.tool,
    support = a.station === 'anvil' ? a.support : 'face';
  const factor = (a.station === 'anvil' ? state.gear.includes('anvil') : state.gear.includes('vise'))
    ? 1.15
    : 1;
  const force = Math.min(1, power * factor);
  const contact = () => {
    locked = false;
    const s = m.sections[round(p.u * 40)];
    sound.hit({ ...p, tool, support, power: force, t: s.t, h: s.h, material: m.material });
    const out = work(m, { ...p, power: force, tool, support, angle, flip: a.flip });
    if (a.station === 'anvil' && out.soft < 0.22) toast('Холодный участок · появились дефекты');
    view.shake(force * cfg.fx * (a.station === 'bench' ? 0.16 : 1));
    if (cfg.fx > 0.25 && navigator.vibrate) navigator.vibrate(round(5 + force * 17));
    save();
  };
  locked = view.strike(p.u, p.v, force, contact, tool, support);
}
const fingers = new Map();
let pinch = 0,
  deferred = null;
const coords = (e) => ({ x: e.clientX, y: e.clientY });
const distance = () => {
  const [a, b] = [...fingers.values()];
  return Math.hypot(a.x - b.x, a.y - b.y);
};
function cancel() {
  if (stroke) {
    stroke.cancelled = true;
    stroke = deferred = null;
    save();
  }
  grab = aim = null;
  charge = 0;
  fingers.clear();
  $('meter').hidden = true;
}
function focus(e) {
  const a = active();
  a.focus = Math.max(
    0,
    Math.min(1, grab.focus - (e.clientX - grab.x) / Math.min(innerWidth * 0.8, innerHeight * 0.88)),
  );
}
canvas.onpointerdown = (e) => {
  if (home || pause() || e.button !== 0) return;
  sound.start();
  canvas.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId, coords(e));
  if (fingers.size > 1) {
    if (stroke) {
      stroke.cancelled = true;
      stroke = deferred = null;
      save();
    }
    grab = aim = null;
    charge = 0;
    $('meter').hidden = true;
    pinch = distance();
    return;
  }
  const a = active(),
    s = a.station,
    p = view.pick(e.clientX, e.clientY);
  const kind =
    s === 'fire'
      ? 'heat'
      : !locked && !stroke && clock >= stamp && p && ['anvil', 'bench'].includes(s)
        ? s === 'bench' && a.tool !== 'stamp'
          ? 'finish'
          : 'strike'
        : 'orbit';
  grab = {
    kind,
    ...coords(e),
    then: performance.now(),
    focus: a.focus,
    p,
    px: e.clientX,
    py: e.clientY,
  };
  if (kind === 'finish') {
    aim = null;
    stroke = new Stroke(p, a.tool, clock);
    stroke.contact = (at, power, speed, dir) => {
      const s = a.m.sections[round(at.u * (a.m.sections.length - 1))];
      const force = power * (state.gear.includes('vise') ? 1.15 : 1);
      sound.hit({ ...at, tool: a.tool, power: force, h: s.h, speed, dir });
      work(a.m, { ...at, power: force, tool: a.tool, flip: a.flip });
    };
    stroke.release = () => {
      stroke = null;
      save();
    };
  }
  if (kind === 'strike') aim = p;
};
canvas.onpointermove = (e) => {
  if (home || pause()) return;
  const a = active();
  if (fingers.has(e.pointerId)) fingers.set(e.pointerId, coords(e));
  if (fingers.size > 1) {
    const d = distance();
    if (pinch > 2) view.magnify(d / pinch);
    pinch = d;
    return;
  }
  if (!grab) {
    if (e.pointerType === 'mouse' && ['anvil', 'bench'].includes(a.station))
      aim = view.pick(e.clientX, e.clientY);
    return;
  }
  if (grab.kind === 'orbit')
    view.turn(
      (e.clientX - grab.px) * cfg.sensitivity,
      (e.clientY - grab.py) * cfg.sensitivity,
      a.station === 'inspect',
    );
  if (grab.kind === 'heat') focus(e);
  if (grab.kind === 'finish') stroke?.feed(view.pick(e.clientX, e.clientY));
  if (grab.kind === 'strike') {
    const p = view.pick(e.clientX, e.clientY);
    if (p) aim = p;
  }
  grab.px = e.clientX;
  grab.py = e.clientY;
};
canvas.onpointerup = (e) => {
  fingers.delete(e.pointerId);
  if (!grab) return;
  if (grab.kind === 'finish' && stroke) {
    stroke.feed(view.pick(e.clientX, e.clientY));
    stroke.ended = true;
  } else if (grab.kind === 'strike' && !pause()) {
    const p = view.pick(e.clientX, e.clientY);
    if (p)
      hit(
        p,
        Math.min(1, 0.54 + (performance.now() - grab.then) / 960),
        Math.max(-1, Math.min(1, (e.clientX - grab.x) / 70)),
      );
  } else if (grab.kind === 'heat') save();
  else if (
    grab.kind === 'orbit' &&
    Math.hypot(e.clientX - grab.x, e.clientY - grab.y) < 5 &&
    ['anvil', 'bench'].includes(active().station)
  )
    toast('Коснитесь самой полосы');
  grab = aim = null;
  charge = 0;
  $('meter').hidden = true;
};
canvas.onpointercancel = cancel;
canvas.onpointerleave = () => {
  if (!grab) aim = null;
};
canvas.onwheel = (e) => {
  if (!home) {
    e.preventDefault();
    view.magnify(Math.exp(-e.deltaY * 0.001));
  }
};
document.addEventListener('visibilitychange', () => {
  cancel();
  last = 0;
  sound.pause(document.hidden);
  save();
});
window.addEventListener('pagehide', save);
function tick(ms) {
  const dt = last ? Math.min((ms - last) / 1000, 0.35) : 0.016;
  last = ms;
  const paused = pause(),
    a = home ? null : active(),
    m = a?.m;
  if (grab?.kind === 'strike') {
    charge = Math.min(1, (performance.now() - grab.then) / 450);
    const bar = $('meter');
    bar.hidden = false;
    bar.style.left = Math.max(40, Math.min(innerWidth - 40, grab.px)) + 'px';
    bar.style.top = Math.max(30, grab.py - 58) + 'px';
    bar.style.setProperty('--p', pct(charge));
  }
  if (!paused && m && !preview) {
    step(m, dt, {
      station: clock < stamp - 0.1 ? 'inspect' : a.station,
      focus: a.focus,
      blast,
      upgrade: state.gear.includes('hearth'),
    });
    if (ms - lastSave > 2200) {
      save();
      lastSave = ms;
    }
  }
  clock += dt;
  if (ms - lastPaint > 125 || (!stats && m) || !frameCount) {
    stats = m ? measure(m) : null;
    if (m) info(stats);
    sound.ambience(paused || !m ? 'book' : a.station, blast, stats?.maxTemp || 0, state.day);
    lastPaint = ms;
    window.__AI_TEST_STATE__ = {
      scene: home ? 'home' : a.station,
      panel,
      coins: state.coins,
      day: state.day,
      rep: state.rep,
      gear: [...state.gear],
      order: a?.order?.name,
      tool: a?.tool,
      actions: m?.history.length,
      stats,
      frames: frameCount,
    };
  }
  if (!paused || locked || frameCount % 6 === 0)
    view.draw(m, dt, clock, {
      ...a,
      station: a?.station || 'home',
      gear: state.gear,
      fx: cfg.fx,
      quality: cfg.quality,
      focus: a?.focus ?? 0.5,
      blast,
      temp: stats?.maxTemp || 0,
      aim,
      stroke,
      charge,
      paused,
      preview: !!preview,
    });
  if (deferred && !stroke) {
    const next = deferred;
    deferred = null;
    handle(next);
  }
  frameCount++;
  requestAnimationFrame(tick);
}
function boot() {
  try {
    settings();
    view = createView(canvas);
    tick(performance.now());
    render();
    if (storageIssue) toast('Данные сохранения недоступны');
  } catch (e) {
    $('loading').hidden = false;
    $('loading').innerHTML =
      'Не удалось открыть 3D. Проверьте поддержку WebGL.<br><a href="./">Повторить</a>　<a href="../../">Pocket Works</a>';
    console.error(e);
  }
}
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  save();
  $('loading').hidden = false;
  $('loading').textContent = 'Восстанавливаем изображение…';
});
canvas.addEventListener('webglcontextrestored', () => location.reload());
requestAnimationFrame(boot);
