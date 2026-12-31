import { installMobileRuntime, bindPointerGesture } from '../../shared/mobile-runtime.js';
import { createVersionedStore } from '../../shared/capabilities/storage.js';
import { createWorkshopMode } from '../../shared/workshop-mode.js';
import { watchConnectivity } from '../../shared/pwa-utils.js';
import { availableYears, telegram, ticket } from './story.js';
import { play, watchFilm } from './train.js';

// serviceWorker.register('./sw.js') is owned by shared/update-manager.js.
installMobileRuntime();
const $ = id => document.getElementById(id);
const pagesHost = $('leaf'), box = $('box'), content = $('content');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const namespace = 'pocket-works:airmail-year';
const prefs = createVersionedStore({ namespace, version:1, defaults:{}, onError() {} });
const monthNames = 'Январь Февраль Март Апрель Май Июнь Июль Август Сентябрь Октябрь Ноябрь Декабрь'.split(' ');
const start = {label:'Telegram · Итоги года', title:'Два места\nу окна',value:'01 + 02',note:'Билет на двоих',mon:1,
  body:'Откройте экспорт личного чата из Telegram, чтобы проехать ваш год от первой переписки до последней.', facts:[]};
let hasFilm = false, revealTimer;
let album, current = 0, loud = prefs.get('sound') === true, timer, scrollTimer, gesture, flashTimer, meter;
const make = (tag, text, cls) => {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (cls) el.className = cls;
  return el;
};
function button(label, fn, cls) {
  const b = make('button',label,cls);
  b.onclick = fn;
  content.append(b);
  return b;
}
function notify(text) {
  clearTimeout(flashTimer);
  $('notice').textContent = text;
  $('notice').hidden = false;
  flashTimer = setTimeout(() => $('notice').hidden = true,4800);
}
for (let i=0;i<66;i++) {
  const f = make('i'), size = 1 + (i*53%11)/4;
  f.style.cssText = 'left:' + i*151%121 + '%;width:' + size + 'px;height:' + size + 'px;opacity:' + (.25 + (i%6)*.11) + ';animation-duration:' + (17-size*3) + 's;animation-delay:-' + i*.84 + 's';
  $('snow').append(f);
}
function halt() {
  clearTimeout(timer);
  clearTimeout(revealTimer);
  timer = null;
  meter?.cancel();
  clearTimeout(scrollTimer);
  $('auto').setAttribute('aria-pressed','false');
  $('auto').setAttribute('aria-label','Включить автопоказ');
}
function schedule() {
  if (!album || current === album.pages.length-1) return halt();
  $('auto').setAttribute('aria-pressed','true');
  $('auto').setAttribute('aria-label','Остановить автопоказ');
  const read = $('reading');
  const duration = Math.max(8000,read.textContent.length * 78);
  if ($('reveal')) revealTimer = setTimeout(() => {
    reveal();
    read.scrollTo({top:read.scrollHeight,behavior:reduced.matches?'instant':'smooth'});
  },Math.min(3200,duration*.38));
  if (!reduced.matches) meter = $('meter').animate([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],{duration});
  if (read.scrollHeight > read.clientHeight + 2) {
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(() => {
      if (timer) read.scrollTo({top:read.scrollHeight,behavior:reduced.matches?'instant':'smooth'});
    },duration*.53);
  }
  timer = setTimeout(() => {
    timer = null;
    meter?.cancel();
    go(current + 1, true);
  },duration);
}
function openBox(title, cls = '') {
  halt();
  $('boxTitle').textContent = title;
  content.replaceChildren();
  box.className = cls;
  if (!box.open) box.showModal();
  box.scrollTop = 0;
}
function facts() {
  const page = album.pages[current];
  openBox(page.label);
  for (const [key,val] of page.facts) {
    const row = make('div',undefined,'fact');
    row.append(make('span',key),make('b',val));
    content.append(row);
  }
  const peak = Math.max(1,...album.chart);
  content.append(make('small','Сообщения по месяцам за ' + album.year + ' год'));
  const bars = make('div',undefined,'bars');
  album.chart.forEach((n,i) => {
    const b = make('i',undefined,page.mon === i+1 ? 'active':'');
    b.style.height = (n*100/peak) + '%';
    b.title = monthNames[i] + ' · ' + n;
    b.setAttribute('aria-label',b.title);
    b.append(make('span',String(i+1).padStart(2,'0')));
    bars.append(b);
  });
  const legend = make('small',monthNames[page.mon-1]+' · '+album.chart[page.mon-1].toLocaleString('ru-RU')+' сообщений');
  for (const b of bars.children) {
    b.setAttribute('role','button');
    b.tabIndex=0;
    b.onclick=() => {
      for(const col of bars.children) col.classList.toggle('active',col===b);
      legend.textContent = b.title+' сообщений';
    };
    b.onkeydown = e => { if(e.key==='Enter'||e.key===' '){e.preventDefault();b.click();} };
  }
  content.append(bars,legend,make('small','Служебные события исключены из числа сообщений. Часы и даты взяты из экспорта. За каждый день с сообщениями засчитан один день.'));
  if (page.caption) content.append(make('small','Дата на фото — день отправки в Telegram. Пейзажи за окном нарисованы для поездки.'));
}
function choose() {
  openBox('Ваш билет');
  content.append(make('p','В Telegram Desktop откройте личный чат. В меню ⋮ выберите «Экспорт истории чата» и формат JSON. Вложения можно отключить.'));
  button('Открыть result.json',() => $('file').click(),'solid');
  content.append(make('small','Можно выбрать и готовый билет JSON. Файл обрабатывается на устройстве. Чтобы продолжить поездку, снова откройте тот же файл.'));
}
function readAlbum(book,withFilm=false) {
  const loaded = ticket(book);
  const stored = prefs.get('last');
  hasFilm=withFilm;
  album = loaded;
  const index = stored?.key === album.key && Number.isInteger(stored.index) ? stored.index : 0;
  current = index >= 0 && index < album.pages.length ? index : 0;
  if (box.open) box.close();
  halt();
  draw();
}
function readFailed(message) {
  openBox('Не удалось открыть');
  content.append(make('p',message));
  button('Выбрать другой файл',() => $('file').click(),'solid');
}
$('file').onchange = async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  if (file.size > 120*1024*1024) return readFailed('Файл больше 120 МБ. Экспортируйте один год переписки.');
  openBox('Считаем сообщения…');
  try {
    const input = JSON.parse((await file.text()).replace(/^\uFEFF/,''));
    if (!box.open) return;
    if (input?.format === 'rail-diary-1') return readAlbum(input);
    const years = availableYears(input);
    if (years.length === 1) return readAlbum(telegram(input,years[0]));
    openBox('Выберите год');
    years.forEach(year => button(year,() => {
      try { readAlbum(telegram(input,year)); }
      catch (err) { readFailed(err.message); }
    }));
  } catch (err) {
    readFailed(err instanceof SyntaxError ? 'Выберите JSON из завершённого экспорта Telegram.' : err.message);
  }
};
function route() {
  openBox('Маршрут · ' + album.year,'itinerary');
  if (hasFilm) button('Смотреть фильм',showMovie,'solid');
  album.pages.forEach((p,i) => {
    const b = button(i ? p.title : 'На первую станцию',() => { box.close(); go(i); },current===i?'current':'');
    b.prepend(make('em',String(i+1).padStart(2,'0')));
    b.append(make('span',monthNames[p.mon-1].slice(0,3)));
  });
  button('Открыть другой билет',choose,'solid');
  content.append(make('small','Номер остановки сохранится на этом устройстве. Иллюстрации за окном — воображаемый маршрут.'));
  content.querySelector('.current')?.scrollIntoView({block:'center'});
}
function reveal() {
  const trigger = $('reveal');
  if (!trigger) return;
  trigger.remove();
  for (const quote of $('dialogue').children) {
    if (quote.hidden) {
      quote.hidden=false;
      if (!reduced.matches) quote.animate([{opacity:0,transform:'translateX(14px)'},{opacity:1,transform:'none'}],{duration:240});
    }
  }
}
function draw() {
  const p = album?.pages[current] || start;
  const last = album && current === album.pages.length-1;
  $('watch').hidden = !hasFilm || (current !== 0 && !last);
  document.body.classList.toggle('opening', !album || !current || last);
  document.body.classList.toggle('left-print', !!p.photo && current > 0 && !last && [2,7,10,16,19].includes(current%23));
  document.body.classList.toggle('vista', !p.photo && !!album);
  document.body.dataset.season = p.mon === 12 ? 0 : Math.floor(p.mon/3);
  $('snapshot').style.setProperty('--tilt', (current%3===1?-4:current%3===2?3:4)+'deg');
  const season = p.mon === 12 ? 0 : Math.floor(p.mon/3);
  $('glass').style.setProperty('--focus', [0,62,46,23,54,78,21,55,88,17,58,84,69][p.mon]+'%');
  [...$('views').children].forEach((img,i) => img.classList.toggle('on',i === season));
  $('snow').hidden = !!season;
  document.body.classList.toggle('rose',p.rose === true);
  $('label').textContent = p.label;
  $('title').textContent = p.title;
  $('sealYear').textContent = album?.year || '02';
  $('snapshot').hidden = !p.photo;
  if (p.photo) {
    $('print').src = p.photo;
    $('caption').textContent = p.caption;
  } else $('print').removeAttribute('src');
  $('line').textContent = !album ? 'Telegram  /  JSON' : current ? 'Поезд № ' + album.year : 'Telegram  /  ' + album.year;
  $('serial').textContent = album ? String(current+1).padStart(2,'0') + ' / ' + album.pages.length : 'Только у вас';
  $('note').textContent = p.note;
  $('value').textContent = p.value;
  $('body').textContent = p.body;
  $('dialogue').replaceChildren();
  for (const [speaker,text] of p.quotes || []) {
    const line = make('p',undefined,speaker !== p.quotes[0][0]?'alt':'');
    line.append(make('b',speaker),document.createTextNode(text));
    if (p.reveal && $('dialogue').childElementCount >= p.reveal[1]) line.hidden = true;
    $('dialogue').append(line);
  }
  if ($('dialogue').querySelector('[hidden]')) {
    const b = make('button',p.reveal[0]);
    b.id='reveal';
    b.onclick=() => { play('paper',loud); reveal(); $('reading').scrollTop=$('reading').scrollHeight; };
    $('dialogue').append(b);
  }
  $('reading').scrollTop = 0;
  $('prev').hidden = !current;
  $('route').hidden = !album;
  $('open').hidden = !album || current !== 0;
  $('details').hidden = !p.facts.length;
  $('auto').hidden = !album || !!last;
  $('primary-action').textContent = !album ? 'Получить билет' : last ? 'Сначала' : !current ? 'Поехали' : 'Дальше';
  $('primary-action').disabled = false;
  if (album) prefs.set('last',{ key:album.key, index:current });
  window.__AI_TEST_STATE__ = {stage:album ? last ? 'arrival' : 'journey' : 'boarding',index:current};
}
let transition;
function go(index,automatic=false,dragFrom='') {
  if (!automatic) halt();
  if (!album || index < 0 || index >= album.pages.length) return;
  const dir = index > current ? 1 : -1;
  const old = album.pages[current];
  const changed = old.mon !== album.pages[index].mon;
  const commit = () => {
    current = index;
    $('paper').style.removeProperty('transform');
    draw();
    if (automatic) schedule();
  };
  play(index === album.pages.length-1 ? 'end' : 'move',loud);
  if (transition) transition.skipTransition();
  if (reduced.matches || document.hidden) return commit();
  const root = document.documentElement;
  root.style.setProperty('--dir',dir);
  if (dragFrom) $('paper').style.transform=dragFrom;
  if (document.startViewTransition) {
    const vt = document.startViewTransition(commit);
    transition = vt;
    vt.ready.catch(()=>{});
    vt.finished.finally(()=>{ if(transition===vt) transition=null; });
  } else {
    commit();
    const rise = (el,from,duration) => {
      el.getAnimations().forEach(a=>a.cancel());
      el.animate([from,{opacity:1,translate:'0 0',rotate:'0deg'}],
        {duration,easing:'cubic-bezier(.17,.76,.2,1)'});
    };
    rise($('paper'),{opacity:0,translate:dir*28+'% 4%',rotate:dir*3+'deg'},510);
    rise($('heading'),{opacity:0,translate:'0 17px'},510);
    rise($('snapshot'),{opacity:0,translate:dir*53+'% 24%',rotate:dir*11+'deg'},650);
  }
  if (changed) {
    const post=$('post');
    post.getAnimations().forEach(a=>a.cancel());
    post.animate([{left:dir>0?'114%':'-14%'},{left:dir>0?'-14%':'114%'}],
                 {duration:680,easing:'linear'});
  }
}
let moviePlayer;
function showMovie() {
  if (!hasFilm) return;
  watchFilm(true);
  openBox('Смотреть фильм','cinema');
  const movie = make('video');
  moviePlayer = movie;
  movie.controls = true;
  movie.playsInline = true;
  movie.preload = 'metadata';
  movie.setAttribute('aria-label','Два места у окна');
  const mp4 = './private-film.mp4';
  const webm = './private-film.webm';
  const native = movie.canPlayType('video/mp4; codecs="avc1.640028, mp4a.40.2"');
  const formats = native ? [mp4,webm] : [webm,mp4];
  movie.src = formats.shift();
  movie.onerror = () => {
    if (movie !== moviePlayer) return;
    if (formats.length) {
      movie.src = formats.shift();
      movie.play().catch(()=>{});
      return;
    }
    const file = make('a','Сохранить фильм в MP4','solid');
    file.download = 'Два места у окна.mp4';
    file.href = mp4;
    content.replaceChildren(make('p','Браузер не смог воспроизвести видео. Откройте MP4 рядом с билетом или сохраните копию.'),file);
  };
  content.append(movie);
  movie.play().catch(()=>{ /* Native controls remain available. */ });
}
$('watch').onclick = showMovie;
box.addEventListener('close',()=>{
  if (!moviePlayer) return;
  const old=moviePlayer;
  moviePlayer=null;
  old.pause();
  old.removeAttribute('src');
  old.load();
  watchFilm(false);
});
document.addEventListener('visibilitychange',()=>{ if (document.hidden) moviePlayer?.pause(); });
window.addEventListener('score-unavailable',()=>{
  loud = false;
  prefs.set('sound',false);
  $('sound').setAttribute('aria-pressed','false');
  play('',false);
  notify('Музыка недоступна. Нажмите на динамик, чтобы попробовать снова.');
});
document.addEventListener('pointerdown',()=>{
  if (loud) play('resume',true);
},{once:true});
$('primary-action').onclick = () => album ? go((current+1)%album.pages.length) : choose();
$('prev').onclick = () => go(current-1);
$('details').onclick = facts;
$('route').onclick = route;
$('open').onclick = choose;
$('close').onclick = () => box.close();
box.addEventListener('click',e => { if (e.target===box) box.close(); });
box.addEventListener('close',() => content.replaceChildren());
$('sound').setAttribute('aria-pressed',String(loud));
$('sound').onclick = () => {
  loud = !loud;
  prefs.set('sound',loud);
  $('sound').setAttribute('aria-pressed',String(loud));
  play('paper',loud);
};
$('auto').onclick = () => timer ? halt() : schedule();
$('snapshot').onclick = () => {
  openBox($('caption').textContent,'zoom');
  const full = make('img');
  full.src = $('print').src;
  full.alt = $('caption').textContent;
  content.append(full);
};
$('print').onerror = () => { $('snapshot').hidden=true; notify('Не удалось прочитать снимок. Остальные остановки доступны.'); };
function cancelDrag() {
  gesture = null;
  $('paper').style.removeProperty('transform');
}
for (const surface of [pagesHost,$('glass')]) {
  bindPointerGesture(surface,{
    onStart(e,pointers) {
      if (pointers.size>1) return cancelDrag();
      if (!album || e.target.closest('button:not(#snapshot),a') || e.clientX<16 || e.clientX>innerWidth-16) return;
      gesture = {x:e.clientX,y:e.clientY,time:e.timeStamp,id:e.pointerId};
    },
    onMove(e) {
      if (!gesture || e.pointerId!==gesture.id) return;
      const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
      if (!gesture.drag && Math.abs(dy)>9 && Math.abs(dy)>Math.abs(dx)) return cancelDrag();
      if (Math.abs(dx)<10 && !gesture.drag) return;
      if (e.pointerType==='mouse' && e.target.closest('[data-selectable]') && getSelection()?.toString()) return cancelDrag();
      if (!gesture.drag) {
        surface.setPointerCapture(e.pointerId);
        $('paper').getAnimations().forEach(a=>a.cancel());
        gesture.drag=true;
        halt();
      }
      const edge = dx>0 ? !current : current===album.pages.length-1;
      $('paper').style.transform='translateX(' + dx*(edge ? .18 : 1) + 'px)';
    },
    onEnd(e) {
      if (!gesture || e.pointerId!==gesture.id) return;
      const dx=e.clientX-gesture.x,dt=e.timeStamp-gesture.time;
      const skip=gesture.drag && (Math.abs(dx)>Math.min(90,surface.clientWidth*.24) || (dt<240 && Math.abs(dx)>36 && Math.abs(dx)/Math.max(1,dt)>.48));
      const from=$('paper').style.transform;
      cancelDrag();
      const dest=current-Math.sign(dx);
      if (skip && dest>=0 && dest<album.pages.length) go(dest,false,from);
      else if (from && !reduced.matches) $('paper').animate([{transform:from},{transform:'none'}],{duration:170,easing:'ease-out'});
    },
    onCancel:cancelDrag
  },{capture:false});
}
document.addEventListener('keydown',e => {
  if (box.open || !album || e.altKey || e.metaKey || e.ctrlKey || e.defaultPrevented) return;
  if ($('reveal') && e.key==='ArrowRight') { e.preventDefault(); reveal(); return; }
  if (e.key==='ArrowLeft') go(current-1);
  if (e.key==='ArrowRight') go(current+1);
  if (e.key==='Escape') halt();
});
window.addEventListener('resize',cancelDrag);
document.addEventListener('visibilitychange',() => {
  document.body.classList.toggle('paused',document.hidden);
  if (document.hidden) { halt();cancelDrag(); }
});
createWorkshopMode({appName:'Два места у окна',version:'0.2.0',cachePrefix:'airmail-year-',storageNamespace:namespace,
  onReset(){prefs.reset(); location.reload();}});
watchConnectivity(online=>{document.documentElement.dataset.network=online?'online':'offline';});
draw();
const local = document.getElementById('local-diary');
if (local && location.hostname === '127.0.0.1') {
  try { readAlbum(JSON.parse(local.textContent),local.dataset.film==='yes'); }
  catch { readFailed('Выберите заново сохранённый билет.'); }
  local.remove();
}
