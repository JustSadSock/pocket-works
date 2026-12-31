import { paint } from './board.js';
export function album(games, sheet, btn, save, sound, opt) {
  const book = sheet.querySelector('.album');
  if (!games.length) {
    book.innerHTML =
      '<div class="blankLeaf"><span aria-hidden="true">●　○</span><h3>Первая страница</h3><p>Завершите партию, и здесь останется её последняя позиция.</p></div>';
    return;
  }
  const wide = matchMedia('(min-width:760px) and (min-height:550px)');
  const spread = document.createElement('div');
  spread.className = 'spread';
  const foot = document.createElement('footer');
  book.append(spread, foot);
  let page = 0;
  function leaf(r, i) {
    const g = r.game;
    const score = g.result;
    const caption = score.timeout
      ? 'По времени'
      : score.resigned
        ? 'Сдача соперника'
        : String(score.black).replace('.', ',') + '　·　' + String(score.white).replace('.', ',');
    const stamp = new Date(r.date).toLocaleDateString('ru-RU', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    const player = r.fixed
      ? '<small>Вы играли ' + (r.me === 1 ? 'чёрными' : 'белыми') + '</small>'
      : '<label>Мой цвет<select aria-label="Мой цвет в партии ' +
        (i + 1) +
        '" data-side="' +
        i +
        '">' +
        ['Выбрать', 'Чёрные', 'Белые']
          .map(
            (s, j) =>
              '<option value="' + j + '" ' + ((r.me || 0) === j ? 'selected' : '') + '>' + s + '</option>',
          )
          .join('') +
        '</select></label>';
    return (
      '<article class="leaf"><time>' +
      stamp +
      '</time><h3>' +
      (score.winner === 1 ? 'Победа чёрных' : 'Победа белых') +
      '</h3><strong>' +
      caption +
      '</strong>' +
      btn(
        'picture:' + i,
        '<canvas data-index="' +
          i +
          '" aria-label="Позиция ' +
          g.size +
          ' на ' +
          g.size +
          '"></canvas><span>' +
          g.size +
          ' × ' +
          g.size +
          '　·　Ходов ' +
          g.moves.length +
          '</span>',
        'studyPrint',
      ) +
      player +
      btn('load:' + i, (r.insights ? 'Открыть разбор' : 'Разобрать') + '　›', 'studyEntry') +
      '</article>'
    );
  }
  function show(next, turn = false) {
    const count = wide.matches && games.length > 1 ? 2 : 1;
    const last = Math.floor((games.length - 1) / count) * count;
    next = Math.min(last, Math.max(0, Math.floor(next / count) * count));
    if (turn && page === next) return;
    const direction = Math.sign(next - page);
    page = next;
    const entries = games.slice(page, page + count);
    const old = spread.children[direction === 1 ? count - 1 : 0];
    const flip = turn && opt.motion && !matchMedia('(prefers-reduced-motion: reduce)').matches && old;
    const previous = flip ? [...spread.children].slice(0, count) : null;
    spread.dataset.pages = count;
    spread.innerHTML =
      entries.map((r, j) => leaf(r, page + j)).join('') +
      (entries.length < count ? '<article class="leaf blankLeaf">Начало архива</article>' : '');
    for (const tile of spread.querySelectorAll('canvas')) {
      const g = games[+tile.dataset.index].game;
      paint(
        tile,
        { ...g, lastMove: null },
        {
          ...opt,
          exportWidth: 338,
          pitch: 0,
          yaw: 0,
          field: 0,
          pieces: 1,
          coords: false,
          three: false,
          span: 0.976,
        },
        null,
        false,
      );
    }
    if (previous) turnLeaf(spread, previous, count, direction);
    if (turn) sound('leaf');
    const range = entries.length > 1 ? page + 1 + ' – ' + (page + entries.length) : page + 1;
    foot.innerHTML =
      '<button aria-label="Предыдущая страница" ' +
      (!page ? 'disabled' : '') +
      '>‹</button><span aria-live="polite">' +
      range +
      '　из　' +
      games.length +
      '</span><button aria-label="Следующая страница" ' +
      (page >= last ? 'disabled' : '') +
      '>›</button>';
    foot.firstElementChild.onclick = () => show(page - count, true);
    foot.lastElementChild.onclick = () => show(page + count, true);
  }
  let start,
    swiped = false;
  book.addEventListener(
    'click',
    (e) => {
      if (swiped && e.detail) {
        e.preventDefault();
        e.stopImmediatePropagation();
        swiped = false;
      }
    },
    true,
  );
  book.onpointerdown = (e) => {
    swiped = false;
    if (e.isPrimary && !e.target.closest('select')) start = { x: e.clientX, y: e.clientY };
  };
  book.onpointercancel = () => (start = null);
  book.onpointerup = (e) => {
    const from = start;
    start = null;
    if (!from || Math.abs(e.clientX - from.x) < Math.max(41, Math.abs(e.clientY - from.y) * 1.6)) return;
    const target = e.clientX < from.x ? foot.lastElementChild : foot.firstElementChild;
    swiped = true;
    target.click();
  };
  book.onchange = (e) => {
    const i = e.target.dataset.side;
    if (i != null) {
      games[+i].me = Number(e.target.value);
      save();
    }
  };
  const resize = () => {
    if (book.isConnected && sheet.open) show(page);
  };
  const observer = new MutationObserver(() => {
    if (!book.isConnected) clear();
  });
  let lastWide = wide.matches;
  const change = () => {
    if (lastWide !== wide.matches) {
      lastWide = wide.matches;
      resize();
    }
  };
  wide.addEventListener('change', change);
  const clear = () => {
    wide.removeEventListener('change', change);
    observer.disconnect();
  };
  observer.observe(sheet, { childList: true });
  sheet.addEventListener('close', clear, { once: true });
  show(0);
}

// Turn a two-sided leaf. Each narrow strip follows the tangent to the
// paper, so the fold travels from the free edge to the binding. No page
// content is replaced on the stationary half until it is covered.
function turnLeaf(spread, previous, count, dir) {
  const width = spread.clientWidth / count,
    height = spread.clientHeight;
  const forward = dir > 0;
  const front = previous[forward ? count - 1 : 0];
  const rear = spread.children[forward ? 0 : count - 1];
  const gutter = forward ? spread.clientWidth - width : width;
  const frame = document.createElement('div');
  frame.inert = true;
  frame.className = 'leafMotion';
  frame.setAttribute('aria-hidden', 'true');
  function copy(src, host, offset = 0, side = 0) {
    const dst = src.cloneNode(true);
    dst.querySelectorAll('[data-do],[data-side],[id]').forEach((e) => {
      e.removeAttribute('id');
      delete e.dataset.do;
      delete e.dataset.side;
    });
    dst.style.cssText =
      'position:absolute;top:0;left:' +
      offset +
      'px;width:' +
      width +
      'px;height:' +
      height +
      'px;min-height:0;flex:none;box-sizing:border-box;';
    dst.classList.add(side < 0 ? 'folioLeft' : 'folioRight');
    const from = src.querySelector('canvas'),
      to = dst.querySelector('canvas');
    if (from) {
      to.width = from.width;
      to.height = from.height;
      to.getContext('2d').drawImage(from, 0, 0);
    }
    const input = dst.querySelector('select');
    if (input) input.value = src.querySelector('select').value;
    host.append(dst);
    return dst;
  }
  if (count === 2) copy(previous[forward ? 0 : 1], frame, forward ? 0 : width, -dir);
  const shade = document.createElement('div');
  shade.className = 'paperShade';
  frame.append(shade);
  const parts = count === 2 ? 14 : 10,
    step = width / parts;
  const bands = Array.from({ length: parts }, (_, i) => {
    const band = document.createElement('div');
    band.className = 'paperBand';
    band.style.width = step + 1.1 + 'px';
    const face = copy(front, band, -step * (forward ? i : parts - 1 - i), dir);
    const back = count === 2 ? copy(rear, band, -step * (forward ? parts - 1 - i : i), -dir) : null;
    frame.append(band);
    return { band, face, back };
  });
  spread.append(frame);
  const start = performance.now();
  function draw() {
    if (!frame.isConnected) return;
    const p = Math.min(1, (performance.now() - start) / (count === 2 ? 695 : 535));
    if (p >= 1) {
      frame.remove();
      return;
    }
    const t = p * p * (3 - 2 * p),
      arc = Math.sin(Math.PI * t);
    let x = gutter,
      y = 0,
      lift = 0;
    for (const [i, { band, face, back }] of bands.entries()) {
      const a = Math.PI * t + arc * 0.66 * ((i + 0.5) / parts - 0.38);
      const cos = Math.cos(a),
        sin = Math.sin(a);
      const dx = dir * step * cos,
        dy = step * sin;
      const reverse = cos < 0;
      const left = dx < 0;
      const scale = 1 + 0.065 * arc;
      const skew = (left ? -1 : 1) * sin;
      const fade = Math.max(0.64, 0.98 - 0.24 * sin * sin + 0.08 * skew);
      band.style.transform =
        'matrix(' +
        [
          Math.max(0.001, Math.abs(cos)),
          -skew * 0.21,
          0,
          scale,
          left ? x + dx : x,
          -(lift + (left ? dy : 0)) * 0.21,
        ].join(',') +
        ')';
      band.style.zIndex = String(2 + i);
      face.style.visibility = reverse ? 'hidden' : 'visible';
      if (back) back.style.visibility = reverse ? 'visible' : 'hidden';
      band.style.filter = 'brightness(' + fade + ')';
      x += dx;
      y += dy;
      lift = y;
    }
    const end = Math.max(0, Math.min(100, (100 * x) / spread.clientWidth));
    shade.style.background =
      'linear-gradient(90deg,transparent ' +
      (end - 32) +
      '%,rgba(56,28,8,' +
      0.32 * arc +
      ') ' +
      end +
      '%,transparent ' +
      (end + 32) +
      '%)';
    requestAnimationFrame(draw);
  }
  draw();
}
