import { bindPaper, printLeaf } from './paper.js';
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
  const paper = bindPaper(spread);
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
  function show(next, turn = false, drag = null) {
    const count = wide.matches && games.length > 1 ? 2 : 1;
    const last = Math.floor((games.length - 1) / count) * count;
    next = Math.min(last, Math.max(0, Math.floor(next / count) * count));
    if (turn && page === next) return;
    paper.reset();
    const direction = Math.sign(next - page);
    page = next;
    const entries = games.slice(page, page + count);
    const old = spread.children[direction === 1 ? count - 1 : 0];
    const flip = turn && opt.motion && !matchMedia('(prefers-reduced-motion: reduce)').matches && old;
    const previous = flip ? [...spread.children] : null;
    const face = flip && (count === 2 || direction > 0) ? printLeaf(old, direction) : null;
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
    let motion;
    if (previous) {
      const verso = printLeaf(spread.children[direction > 0 ? 0 : count - 1], count === 1 ? 1 : -direction);
      motion = paper.turn(
        previous,
        face || verso,
        count === 2 ? verso : null,
        count,
        direction,
        drag?.corner ?? 1,
        () => sound('leafRest', foot),
      );
      if (motion && !drag) motion.settle(1);
    }
    if (turn) sound('leaf', foot);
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
    return motion;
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
    if (!e.isPrimary || e.button || e.target.closest('select, footer')) return;
    const bounds = spread.getBoundingClientRect();
    start = {
      x: e.clientX,
      y: e.clientY,
      id: e.pointerId,
      page,
      width: bounds.width,
      corner: e.clientY > bounds.top + bounds.height / 2 ? 1 : -1,
    };
  };
  book.onpointermove = (e) => {
    if (!start || start.id !== e.pointerId || start.blocked) return;
    const d = start.x - e.clientX;
    if (!start.dir) {
      if (Math.abs(d) < 12) return;
      if (Math.abs(d) < Math.abs(e.clientY - start.y) * 1.35) {
        start = null;
        return;
      }
      const dir = Math.sign(d);
      if ((dir > 0 ? foot.lastElementChild : foot.firstElementChild).disabled) {
        start.blocked = true;
        return;
      }
      book.setPointerCapture(e.pointerId);
      start.dir = dir;
      start.time = performance.now();
      start.motion = show(page + dir * Number(spread.dataset.pages), true, start);
      swiped = true;
    }
    start.progress = Math.max(0, Math.min(1, (start.dir * d) / (start.width * 0.73)));
    start.motion?.draw(start.progress);
  };
  function release(e, cancel) {
    const drag = start;
    if (!drag || e.pointerId !== drag.id) return;
    start = null;
    if (!drag.dir) return;
    const distance = (drag.x - e.clientX) * drag.dir;
    const commit =
      !cancel && (drag.progress > 0.39 || (distance > 41 && performance.now() - drag.time < 380));
    const restore = () => show(drag.page);
    if (drag.motion) drag.motion.settle(commit ? 1 : 0, commit ? null : restore);
    else if (!commit) restore();
  }
  book.onpointerup = (e) => release(e, false);
  book.onpointercancel = (e) => release(e, true);
  book.onlostpointercapture = (e) => {
    if (e.target === book) release(e, true);
  };
  book.ondragstart = () => false;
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
    paper.close();
    wide.removeEventListener('change', change);
    observer.disconnect();
  };
  observer.observe(sheet, { childList: true });
  sheet.addEventListener('close', clear, { once: true });
  show(0);
}
