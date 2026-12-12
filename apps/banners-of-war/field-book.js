// Owner-approved field-book.py composition: original frame coordinates and atlas glyphs.
// The handbook describes existing rules; it never writes battle state or issues orders.
const chapters = [
 ['first','Первый бой','От расстановки до конца хода'],
 ['orders','Приказы','Цели, кольцо, отмена'],
 ['regiments','Полки','Роли, сильные и слабые стороны'],
 ['terrain','Местность','Лес, реки, высоты и броды'],
 ['morale','Мораль и строй','Почему полк теряет боеспособность'],
 ['layers','Режимы карты','Что показывают слои карты']
];
const glyphs = [
 'M-6 6V-6H5L2-2 5 1H-6',
 'M-5 6V1L-1-3H5L2-6M5-3L2 1',
 'M-6-5L0-7 6-5 5 2 0 7-5 2Z',
 'M-7 5L-2-5 1 0 4-3 8 5Z',
 'M-7 4H-3L0-5 3 2H7',
 'M-7-2L0-6 7-2 0 2ZM-7 2L0 6 7 2'
];
const mark = i => `<svg aria-hidden="true" viewBox="-10 -10 20 20" class="book-glyph"><path d="${glyphs[i]}" fill="none" stroke="currentColor" stroke-width="1.05" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const frame = `<svg class="book-frame" aria-hidden="true" viewBox="99 20 646 346" preserveAspectRatio="none">
 <path d="M99 30L111 20H733L745 31V357L733 366H111L99 356Z" fill="#26271e" stroke="#9c7545" stroke-width="1.6"/>
 <path d="M105 33L114 25H730L739 34V353L730 360H114L105 352Z" fill="none" stroke="#5c482e"/>
 <g fill="#a9834d"><circle cx="117" cy="29" r="1.5"/><circle cx="727" cy="29" r="1.5"/><circle cx="117" cy="357" r="1.5"/><circle cx="727" cy="357" r="1.5"/></g>
 </svg>`;
const folio = `<svg class="book-folio" aria-hidden="true" viewBox="271 66 457 279" preserveAspectRatio="none">
 <path d="M282 70H728V343H282Z" fill="#685239"/>
 <path d="M278 66H713L726 78V345H278Z" fill="#e5d2a9"/>
 <path d="M281 69H710L723 80V340H281Z" fill="none" stroke="#be9e67"/>
 <path d="M285 72H708L719 82V337H285Z" fill="none" stroke="#d1b989" stroke-width=".75"/>
 <path d="M271 66H278V345H271Z" fill="#4c3b26"/><path d="M275 67V344" stroke="#9b723d" stroke-width=".7"/>
 </svg>`;
const closeGlyph = `<svg aria-hidden="true" viewBox="-12 -12 24 24"><path d="M-4-4L4 4M-4 4L4-4" stroke="#dcbc84" stroke-width="1.1"/>${[-1,1].flatMap(a=>[-1,1].map(b=>`<path d="M${a*7} ${b*3}V${b*5}L${a*5} ${b*7}H${a*3}" stroke="#9b764a" stroke-width=".72"/>`)).join('')}</svg>`;
// Transcription of the three original miniature windows (no new terrain artwork).
const forest = [[13,[19,38,60,80,98]],[27,[30,48,74,93]],[42,[16,37,57,84,103]]].flatMap(([y,xs])=>xs.map(x=>{const yy=y+Math.trunc(2*Math.sin(x));return `<path d="M${x-6} ${yy+4}L${x} ${yy-8} ${x+6} ${yy+4}Z" fill="#536346"/><path d="M${x} ${yy+4}v3" stroke="#5b5235" stroke-width=".75"/>`})).join('');
const ford = [[23,'#9a9970'],[15,'#719398'],[8,'#83a5a6']].map(([w,c])=>`<path d="M72 0L59 15 62 30 47 45 46 59" fill="none" stroke="${c}" stroke-width="${w}"/>`).join('')+'<path d="M3 32L33 27 74 31 118 23" fill="none" stroke="#756143" stroke-width="3"/><path d="M47 28L66 30" stroke="#eee0ac" stroke-width="2"/>';
const heights = [0,8,15,22].map(z=>`<ellipse cx="59.5" cy="30.5" rx="${48.5-z}" ry="${26.5-z*.47}" fill="none" stroke="#8b7850" stroke-width=".67"/>`).join('');
const mini = art => `<svg class="book-mini" aria-hidden="true" viewBox="0 0 119 60"><rect width="119" height="60" fill="#c8bd94"/>${art}<path d="M0 60H119" stroke="#aa8751"/></svg>`;
const section = (title,text) => `<section class="book-note"><h3>${title}</h3><p>${text}</p></section>`;
const layerHelp = {
 normal:'Обычная карта поля боя.',height:'Высоты рельефа и контурные линии.',pass:'Вода, болота, лес и дороги.',
 morale:'Текущая мораль видимых доступных полков.',cohesion:'Целостность строя и состояние его участков.',fatigue:'Усталость полков.',range:'Радиус стрельбы стрелковых полков; не гарантия выстрела.',visibility:'Покрытие обзора своих войск с учётом рельефа.',pressure:'Давление в секторах строя.',contacts:'Участки строя, находящиеся в контакте.',crowding:'Скопления и задержки из-за дружественных полков.',isolation:'Степень изоляции.',passages:'Направление маршрута и состояние прохода или пути отхода своих полков.'
};
export function mountFieldBook({phaseButton,types,forms,roles,allowedForms,layerSelect,beforeOpen}) {
 if(!phaseButton)return null;
 const launcher=document.createElement('button');launcher.type='button';launcher.id='field-book-open';launcher.setAttribute('aria-label','Полевой справочник');launcher.setAttribute('aria-haspopup','dialog');launcher.setAttribute('aria-controls','field-book');launcher.setAttribute('aria-expanded','false');launcher.title='Полевой справочник';
 launcher.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none"><path d="M12 5C8 2 5 3 3 4v15c3-1 6-1 9 2 3-3 6-3 9-2V4c-2-1-5-2-9 1Zm0 0v16M6 7l3 1M6 11l3 1M15 8l3-1M15 12l3-1" stroke-linecap="round" stroke-linejoin="round"/></svg>';
 const group=document.createElement('div');group.className='field-book-phase-group';phaseButton.before(group);group.append(launcher,phaseButton);
 const book=document.createElement('dialog');book.id='field-book';book.setAttribute('aria-labelledby','field-book-title');book.setAttribute('aria-modal','true');
 book.innerHTML=`${frame}<header class="book-header"><button type="button" id="field-book-title" data-book-page="contents" title="К оглавлению" aria-label="Полевой справочник — к оглавлению">Полевой справочник</button><button type="button" id="field-book-close" aria-label="Закрыть справочник">${closeGlyph}</button></header>
 <div class="book-body"><nav class="book-nav" aria-label="Главы справочника"><div class="book-nav-label">ОГЛАВЛЕНИЕ</div>${chapters.map(([id,name],i)=>`<button type="button" class="book-chapter" data-book-page="${id}">${mark(i)}<span>${name}</span></button>`).join('')}<button type="button" id="field-book-return">Вернуться к бою</button></nav><div class="book-paper">${folio}<article id="field-book-page" class="book-page" aria-labelledby="field-book-page-title"></article></div></div>`;
 document.body.append(book);
 const page=book.querySelector('#field-book-page'),nav=book.querySelector('.book-nav'),body=book.querySelector('.book-body');
 function article(id) {
  if(id==='contents')return ['Оглавление','Что нужно понять прямо в бою',`<div class="book-contents">${chapters.map(([key,name,desc],i)=>`<button type="button" class="book-tile" data-book-page="${key}">${mark(i)}<span><strong>${name}</strong><small>${desc}</small></span></button>`).join('')}</div>`];
  if(id==='terrain')return ['Местность','Как читать поле боя',`<div class="book-terrain">${[['Лес','Может закрывать обзор.','Смотри слой видимости.',forest],['Брод','Переход через реку.','Смотри «Проходимость».',ford],['Высоты','Рельеф и уклон.','Перепад виден по контурам.',heights]].map(([name,a,b,art])=>`<section>${mini(art)}<h3>${name}</h3><p>${a}<br>${b}</p></section>`).join('')}</div><button type="button" class="book-next" data-book-page="layers">Ближайшая подсказка: режимы карты</button>`];
  if(id==='first')return ['Первый бой','От расстановки до конца хода',section('Развёртывание','Вы управляете синими, если не выбран режим наблюдателя. Выберите свой полк и укажите место в зоне развёртывания правой кнопкой мыши или касанием. Разведите пересекающиеся полки перед подтверждением.')+section('Планирование','Выберите полк, затем цель или путь. Пунктир — черновик; войска ещё не начали движение.')+section('Раунд — 30 секунд','Два подтверждения фиксируют новые приказы. Обе армии исполняют их одновременно. После воспроизведения завершите раунд, чтобы вернуться к планированию. Неизменённые текущие приказы продолжаются.')];
  if(id==='orders')return ['Приказы','Цели, кольцо, отмена',section('Контекстный приказ','В обычном локальном настраиваемом бою без кампании и наблюдателя выберите один свой полк. В нейтральном режиме протяните от него линию к свободному месту или видимому противнику. Доступные действия зависят от цели и вооружения.')+section('Кольцо 3А3','Задержите указатель в конце линии, чтобы открыть контекстное кольцо. Переведите указатель в нужный сектор и отпустите; отпускание в нейтральной зоне отменяет жест.')+section('Обычный список','Дойдите клавишей Tab до «Все приказы», откройте Enter или Space; Escape закрывает список. Выберите доступный приказ, затем путь или цель, если это требуется. Отмена и повтор меняют черновик до подтверждения раунда.')];
  if(id==='regiments')return ['Полки','Роли и базовые данные средневековых типов',`<div class="book-roster">${Object.entries(types).map(([key,t])=>`<section class="book-unit" data-book-unit="${key}"><img src="./assets/medieval-roster/${key}.svg" alt=""><div><h3>${t.name}</h3><p>${roles[key]||''}</p><p>Бойцов: ${t.n} · Мораль: ${t.morale} · Скорость: ${t.speed} м/с${t.range?` · Дальность: ${t.range} м · Перезарядка: ${t.reload} с · Боезапас: ${t.ammo}`:''}</p><p>Строи: ${allowedForms(key).map(f=>forms[f].name).join(', ')}.</p></div></section>`).join('')}</div><p class="book-footnote">Базовые параметры типа из движка, не состояние выбранного полка. Размер, качество и условия боя могут менять фактические показатели.</p>`];
  if(id==='morale')return ['Мораль и строй','Почему полк теряет боеспособность',section('Мораль','Потери, изоляция и бегство соседей снижают мораль. Свита полководца может поддержать ближайшие полки. Полк с низкой моралью рискует обратиться в бегство.')+section('Строй','Перестроение временно снижает целостность. Контакт, фланговое давление и препятствия влияют на состояние строя. Ширина фронта и форма определяют занимаемое место.')+section('Усталость','Движение и боевые усилия накапливают усталость. Она замедляет движение и ухудшает стрельбу. В безопасной обстановке остановка и сбор дают возможность восстановиться.')];
  return ['Режимы карты','Что показывают слои карты',`<div class="book-layer-list">${Array.from(layerSelect.options).map(o=>section(o.textContent,layerHelp[o.value]||'')).join('')}</div><p class="book-footnote">Слои меняют представление информации, а не правила боя. Туман войны и доступность информации сохраняются.</p>`];
 }
 function render(id,focus=false){
  if(id!=='contents'&&!chapters.some(([key])=>key===id))return;
  const [title,subtitle,content]=article(id);page.dataset.chapter=id;
  page.innerHTML=`<h2 id="field-book-page-title" tabindex="-1">${title}</h2><p class="book-subtitle">${subtitle}</p><div class="book-rule"></div>${content}`;
  for(const b of nav.querySelectorAll('[data-book-page]')){if(b.dataset.bookPage===id)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')}
  page.scrollTop=0;
  if(id==='contents'){nav.scrollTop=0;body.scrollTop=0}
  if(focus){const heading=page.querySelector('h2');heading.focus({preventScroll:true});if(body.scrollHeight>body.clientHeight&&id!=='contents')body.scrollTop+=heading.getBoundingClientRect().top-body.getBoundingClientRect().top-12;}
 }
 function close(){if(book.open)book.close()}
 launcher.addEventListener('click',()=>{if(book.open||document.querySelector('dialog[open]'))return;beforeOpen?.();render('contents');book.showModal();launcher.setAttribute('aria-expanded','true');book.querySelector('#field-book-title').focus({preventScroll:true})});
 book.addEventListener('click',event=>{const b=event.target.closest('button');if(!b||!book.contains(b))return;if(b.id==='field-book-close'||b.id==='field-book-return')close();else if(b.dataset.bookPage)render(b.dataset.bookPage,true)});
 book.addEventListener('cancel',event=>{event.preventDefault();close()});
 book.addEventListener('close',()=>{launcher.setAttribute('aria-expanded','false');launcher.focus({preventScroll:true})});
 book.addEventListener('keydown',event=>{
  if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close();return}
  if(event.key!=='Tab')return;
  const focusable=[...book.querySelectorAll('button:not(:disabled), a[href], [tabindex="0"]')].filter(el=>el.getClientRects().length);
  if(!focusable.length)return;
  const index=focusable.indexOf(document.activeElement);
  // Explicit wrap even on engines where native modal Tab can visit browser chrome.
  if(index<0){
   const active=document.activeElement,order=event.shiftKey?[...focusable].reverse():focusable,relation=event.shiftKey?Node.DOCUMENT_POSITION_PRECEDING:Node.DOCUMENT_POSITION_FOLLOWING;
   const next=order.find(el=>active?.compareDocumentPosition(el)&relation)||order[0];event.preventDefault();next.focus();
  }else if(event.shiftKey&&index===0||!event.shiftKey&&index===focusable.length-1){
   event.preventDefault();(event.shiftKey?focusable.at(-1):focusable[0]).focus();
  }
 });
 return book;
}
