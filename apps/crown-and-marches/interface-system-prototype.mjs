const shell = document.querySelector('.app-shell');
if (!shell) throw new Error('Crown & Marches shell is missing');

const stylesheet = document.createElement('link');
stylesheet.rel = 'stylesheet';
stylesheet.href = new URL('./interface-system-prototype.css', import.meta.url).href;
stylesheet.dataset.royalFieldStyles = 'true';
document.head.append(stylesheet);

const paths = {
  crest: 'M4 4h16v8c0 4-3.4 7-8 8-4.6-1-8-4-8-8V4ZM7 9h10M8 9V6h3v3M13 9V6h3v3M12 11v5',
  menu: 'M4 7h16M4 12h16M4 17h16',
  workshop: 'M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1m8.6 8.6 2.1 2.1m0-12.8-2.1 2.1m-8.6 8.6-2.1 2.1M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z',
  pause: 'M8 5v14M16 5v14',
  home: 'M12 3v18M3 12h18M5.6 5.6l12.8 12.8m0-12.8L5.6 18.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z',
  close: 'M6 6l12 12M18 6 6 18',
  political: 'M4 6h16v13H4zM7 6V3h10v3M8 11h8M8 15h5',
  geography: 'm3 19 6-10 4 5 3-7 5 12H3Z',
  layers: 'M12 3 2.5 8 12 13l9.5-5L12 3ZM4 12l8 4 8-4M4 16l8 4 8-4',
  resource: 'M4 20 14 10M10 4l6 6M13 3l8 8M3 13l8 8',
  economy: 'M4 7h16M4 17h16M7 7v10M17 7v10M10 12h4',
  population: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM3 20v-2a6 6 0 0 1 12 0v2M17 8a3 3 0 0 1 0 6M18 16a5 5 0 0 1 3 4',
  admin: 'M4 4h16v16H4zM8 8h3v3H8zM14 8h2M14 11h2M8 15h8',
  war: 'm5 4 15 16M19 4 4 19M7 3l3 3M14 18l3 3M17 3l-3 3M10 18l-3 3',
  supply: 'M3 8h13l4 4v6H3zM7 18a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM16 18a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM16 8v4h4',
  development: 'M12 21V9M12 13C5 13 4 8 4 5c5 0 8 2 8 8ZM12 10c0-5 3-7 8-7 0 4-2 8-8 8',
  grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  diplomatic: 'M4 8h6l2 2 2-2h6M4 8v8h6l2-2 2 2h6V8M8 12h8',
  interests: 'M12 3v18M3 12h18M6 6l12 12m0-12L6 18',
  influence: 'M12 3 14.5 9h6l-4.8 3.8 1.8 6.2-5.5-3.7-5.5 3.7 1.8-6.2L3.5 9h6L12 3Z',
  knowledge: 'M4 5.5c3-1.5 5.7-1.2 8 1v14c-2.3-2.2-5-2.5-8-1v-14ZM20 5.5c-3-1.5-5.7-1.2-8 1v14c2.3-2.2 5-2.5 8-1v-14Z',
  charts: 'M4 20V4M4 20h17M7 16l4-5 3 2 5-7',
  zoom: 'M12 3v18M3 12h18M5.5 5.5l13 13m0-13-13 13'
};

function icon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.classList.add('royal-interface-icon');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', paths[name] || paths.layers);
  svg.append(path);
  return svg;
}
function enhanceButton(button, name, label) {
  if (!button) return;
  if (!Object.hasOwn(button.dataset, 'royalOriginal')) button.dataset.royalOriginal = button.textContent.trim();
  if (button.dataset.royalEnhanced === 'true') return;
  button.replaceChildren(icon(name));
  button.dataset.royalEnhanced = 'true';
  button.setAttribute('aria-label', label);
  button.title = label;
}
function enhanceBrand() {
  const title = shell.querySelector('.brand b');
  const subtitle = shell.querySelector('.brand small');
  const portrait = window.matchMedia('(max-width:650px) and (orientation:portrait)').matches;
  if (title) {
    if (!Object.hasOwn(title.dataset, 'royalFullText')) title.dataset.royalFullText = title.textContent.trim();
    const full = title.dataset.royalFullText;
    const nextTitle = portrait ? full.replace(/^Корона\s+/, '') : full;
    if (title.textContent !== nextTitle) title.textContent = nextTitle;
    title.setAttribute('aria-label', full);
    title.title = full;
  }
  if (subtitle) {
    if (!Object.hasOwn(subtitle.dataset, 'royalFullText')) subtitle.dataset.royalFullText = subtitle.textContent.trim();
    const full = subtitle.dataset.royalFullText;
    const day = full.match(/\d+\s*день/i);
    const nextSubtitle = portrait ? (day ? day[0] : '') : full;
    if (subtitle.textContent !== nextSubtitle) subtitle.textContent = nextSubtitle;
  }
}
function restoreBrand() {
  const title = shell.querySelector('.brand b');
  const subtitle = shell.querySelector('.brand small');
  if (title && Object.hasOwn(title.dataset, 'royalFullText')) {
    if (title.textContent !== title.dataset.royalFullText) title.textContent = title.dataset.royalFullText;
    delete title.dataset.royalFullText;
    title.removeAttribute('aria-label');
    title.removeAttribute('title');
  }
  if (subtitle && Object.hasOwn(subtitle.dataset, 'royalFullText')) {
    if (subtitle.textContent !== subtitle.dataset.royalFullText) subtitle.textContent = subtitle.dataset.royalFullText;
    delete subtitle.dataset.royalFullText;
  }
}
function restoreButtons() {
  restoreBrand();
  for (const button of shell.querySelectorAll('button[data-royal-enhanced="true"]')) {
    button.textContent = button.dataset.royalOriginal || '';
    delete button.dataset.royalOriginal;
    delete button.dataset.royalEnhanced;
    button.removeAttribute('title');
  }
  for (const button of shell.querySelectorAll('#layers button[data-royal-original]')) {
    button.textContent = button.dataset.royalOriginal || '';
    delete button.dataset.royalOriginal;
    button.removeAttribute('aria-label');
  }
  const crest = shell.querySelector('.brand .crest');
  if (crest?.dataset.royalCrest === 'true') { crest.textContent = crest.dataset.royalOriginal || '♜'; delete crest.dataset.royalOriginal; delete crest.dataset.royalCrest; }
  shell.querySelector('#panel')?.querySelectorAll('.royal-panel-kicker').forEach(node => node.remove());
  const panel = shell.querySelector('#panel');
  if (panel) delete panel.dataset.context;
}
function enhancePanel() {
  const panel = shell.querySelector('#panel');
  if (!panel) return;
  if (!shell.classList.contains('royal-field-atlas')) {
    panel.querySelectorAll('.royal-panel-kicker').forEach(node => node.remove());
    delete panel.dataset.context;
    return;
  }
  const title = panel.querySelector('.panelhead h2')?.textContent.trim() || '';
  const context = panel.querySelector('.market-ledger') ? 'settlement' : title.startsWith('Армия') ? 'army' : title ? 'object' : '';
  if (context) panel.dataset.context = context;
  else delete panel.dataset.context;
  const head = panel.querySelector('.panelhead>div');
  if (head && !head.querySelector('.royal-panel-kicker')) {
    const kicker = document.createElement('small');
    kicker.className = 'royal-panel-kicker';
    kicker.textContent = context === 'settlement' ? 'ГОРОДСКОЕ ХОЗЯЙСТВО' : context === 'army' ? 'ПОЛЕВОЕ КОМАНДОВАНИЕ' : 'ПОЛЕВОЙ РЕЕСТР';
    head.insertBefore(kicker, head.firstChild);
  }
}
function enhance() {
  if (!shell.classList.contains('royal-field-atlas')) {
    restoreButtons();
    return;
  }
  enhanceBrand();
  const crest = shell.querySelector('.brand .crest');
  if (crest && crest.dataset.royalCrest !== 'true') { crest.dataset.royalOriginal = crest.textContent.trim(); crest.replaceChildren(icon('crest')); crest.dataset.royalCrest = 'true'; crest.setAttribute('aria-hidden', 'true'); }
  enhanceButton(shell.querySelector('#hud [data-act="menu"]'), 'menu', 'Меню');
  enhanceButton(shell.querySelector('#hud [data-workshop-trigger]'), 'workshop', 'Мастерская');
  enhanceButton(shell.querySelector('.speed [data-value="0"]'), 'pause', 'Пауза');
  enhanceButton(shell.querySelector('#zoom [data-act="home"]'), 'home', 'К столице');
  const close = shell.querySelector('#panel .panelhead button');
  if (close) enhanceButton(close, 'close', 'Закрыть панель');
  for (const button of shell.querySelectorAll('#layers button')) {
    if (button.dataset.royalEnhanced === 'true') continue;
    const label = button.textContent.trim();
    const key = button.dataset.value || button.dataset.act || 'layers';
    if (!Object.hasOwn(button.dataset, 'royalOriginal')) button.dataset.royalOriginal = label;
    button.replaceChildren(icon(key), Object.assign(document.createElement('span'), {className:'royal-layer-label',textContent:label}));
    button.dataset.royalEnhanced = 'true';
    button.setAttribute('aria-label', label);
    button.title = label;
  }
  enhancePanel();
}
const observer = new MutationObserver(enhance);
observer.observe(shell, {subtree:true,childList:true,attributes:true,attributeFilter:['class']});
enhance();
window.addEventListener('crown-interface-mode', enhance);
window.addEventListener('resize', enhance);
window.__royalFieldAtlas = {enabled:()=>shell.classList.contains('royal-field-atlas'),refresh:enhance};
