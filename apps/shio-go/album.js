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
    const prev = flip ? old.cloneNode(true) : null;
    if (prev) {
      prev.inert = true;
      prev.setAttribute('aria-hidden', 'true');
      const image = prev.querySelector('canvas');
      if (image) {
        const src = old.querySelector('canvas');
        image.width = src.width;
        image.height = src.height;
        image.getContext('2d').drawImage(src, 0, 0);
      }
      prev.querySelectorAll('[data-do],[data-side]').forEach((n) => {
        delete n.dataset.do;
        delete n.dataset.side;
      });
    }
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
    if (prev) {
      spread.append(prev);
      prev.classList.add('turningLeaf');
      const left = direction < 0;
      prev.style[left ? 'left' : 'right'] = '0';
      prev.style.transformOrigin = (left ? 'right' : 'left') + ' center';
      const a = prev.animate(
        [
          { transform: 'rotateY(0deg)', filter: 'brightness(1)' },
          { transform: 'rotateY(' + -direction * 94 + 'deg)', filter: 'brightness(.68)' },
        ],
        { duration: 370, easing: 'cubic-bezier(.27,.1,.19,1)' },
      );
      a.oncancel = a.onfinish = () => prev.remove();
    }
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
