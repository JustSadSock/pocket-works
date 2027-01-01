import {confirmShell} from './shared/shell-dialogs.js';
import {
  installMobileRuntime,
  setDocumentScrollLocked
} from './shared/mobile-runtime.js';

import { loadRegistry as fetchRegistry, getRegistrySnapshot, setRegistrySnapshot, subscribeRegistry } from './shared/launcher-registry.js';
import { reconcileKeyed, setText } from './shared/launcher-dom-reconcile.js';
import { inspectOfflineReadiness } from './shared/offline-readiness.js';
import { createShelfStateStore } from './shared/shelf-state.js';
import { installShelfTools } from './shared/shell-tools.js';
import { installPocketDeck } from './shared/pocket-deck.js';
import { isNewArrival } from './launcher-new-app-focus.js';
import { applyIcon } from './shared/app-icon-previews.js';
import { createCatalogMotion } from './shared/catalog-motion.js';
import { catalogIconUrl, systemIcon } from './shared/catalog-art.js';

installMobileRuntime();


const FILTERS = ['all', 'favorites', 'recent', 'offline', 'experimental'];
const SORTS = ['updated', 'recent', 'name'];
const SORT_LABELS = {
  updated: 'Сначала новые ↓',
  recent: 'По запуску ↓',
  name: 'По названию А–Я'
};

const root = document.documentElement;
const body = document.body;
const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

const list = document.querySelector('#app-list');
const motion = createCatalogMotion(list, reducedMotionQuery);
const template = document.querySelector('#app-card-template');
const emptyState = document.querySelector('#empty-state');
const errorState = document.querySelector('#error-state');
const errorCopy = document.querySelector('#error-copy');
const count = document.querySelector('#app-count');
const resultSummary = document.querySelector('#result-summary');
const offlineCount = document.querySelector('#offline-count');
const syncStatus = document.querySelector('#sync-status');
const networkStatus = document.querySelector('#network-status');
const displayMode = document.querySelector('#display-mode');
const searchInput = document.querySelector('#app-search');
const clearSearch = document.querySelector('#clear-search');
const filterStrip = document.querySelector('#filter-strip');
const sortButton = document.querySelector('#sort-button');
const refreshButton = document.querySelector('#refresh-button');
const resetShelf = document.querySelector('#reset-shelf');
const updateReady = document.querySelector('#deck-update-ready');
const updateApply = document.querySelector('#deck-update-apply');
const settingsAction = document.querySelector('[data-deck-tools]');
let pendingLauncherUpdate = null;
function showPendingLauncherUpdate(detail) {
  if (!detail?.apply) return;
  pendingLauncherUpdate = detail;
  if (updateReady) updateReady.hidden = false;
  settingsAction?.classList.add('has-pending-update');
}
window.addEventListener('appupdateavailable',event=>showPendingLauncherUpdate(event.detail));
if(window.__pocketWorksPendingUpdate)showPendingLauncherUpdate(window.__pocketWorksPendingUpdate);
updateApply?.addEventListener('click',async()=>{
  if(!pendingLauncherUpdate)return;
  updateApply.disabled=true;updateApply.textContent='Обновляем…';
  try{
    const success=await pendingLauncherUpdate.apply();
    if(!success){updateApply.disabled=false;updateApply.textContent='Повторить';}
  }catch{
    updateApply.disabled=false;updateApply.textContent='Повторить';
  }
});


const detailPanel = document.querySelector('#detail-panel');
const detailBackdrop = document.querySelector('#detail-backdrop');
const detailClose = document.querySelector('#detail-close');
const detailEmpty = document.querySelector('#detail-empty');
const detailContent = document.querySelector('#detail-content');
const detailPreview = document.querySelector('#detail-preview');
const detailKicker = document.querySelector('#detail-kicker');
const detailName = document.querySelector('#detail-name');
const detailDescription = document.querySelector('#detail-description');
const detailVersion = document.querySelector('#detail-version');
const detailUpdated = document.querySelector('#detail-updated');
const detailOffline = document.querySelector('#detail-offline');
const detailOpened = document.querySelector('#detail-opened');
const detailTags = document.querySelector('#detail-tags');
const detailChangelog = document.querySelector('#detail-changelog');
const detailOpen = document.querySelector('#detail-open');
const detailFavorite = document.querySelector('#detail-favorite');
const detailCopy = document.querySelector('#detail-copy');
const installNote = document.querySelector('#install-note');
const launchStage = document.querySelector('#launch-stage');
const launchName = launchStage?.querySelector('.launch-stage__object strong');

let registry = [];
let offlineReady = new Set();
let offlineStates = new Map();
let offlineAuditGeneration = 0;
let panelOpen = false;
let lastFocusedElement = null;
let panelScroll = 0;
const positions = new Map();
let lastSyncAt = null;
let launchInProgress = false;
let deck = null;

function defaultShelfState() {
  return { favorites: [], recents: {}, filter: 'all', sort: 'updated', selected: null, query: '' };
}

let shelfState;
let shelfCanRender = false;
let shelfSavePending = false;
const shelfStore = createShelfStateStore({
  onState(next) {
    const query = shelfState?.query || '';
    shelfState = { ...next, query };
    if (shelfCanRender && !shelfSavePending) renderShelf();
  },
  onStatus(status) {
    const message = document.querySelector('#storage-status');
    if (message) {
      message.textContent = status.warning || (status.localOk && status.dbOk
        ? 'Personal shelf backed up on device'
        : status.localOk || status.dbOk ? 'Personal shelf saved' : 'Personal shelf storage unavailable');
      message.dataset.state = status.warning ? 'warning' : 'ready';
    }
  }
});
shelfState = shelfStore.get();

function persistShelfState() {
  shelfSavePending = true;
  const result = shelfStore.save(shelfState);
  shelfSavePending = false;
  return result;
}

function normalizeRegistry(apps) {
  return apps
    .filter((app) => app && typeof app === 'object' && app.status !== 'archived')
    .filter((app) => typeof app.slug === 'string' && typeof app.name === 'string' && typeof app.path === 'string')
    .map((app) => ({
      ...app,
      tags: Array.isArray(app.tags) ? app.tags.filter((tag) => typeof tag === 'string') : [],
      changelog: Array.isArray(app.changelog) ? app.changelog.filter((note) => typeof note === 'string') : []
    }));
}

// Request art slightly before it enters the viewport. Do not unload it on reverse scroll.
const previewObserver = 'IntersectionObserver' in window
  ? new IntersectionObserver(entries => {
      for (const {target, isIntersecting} of entries) {
        if (!isIntersecting) continue;
        target.pwParts.preview.classList.add('is-in-view');
        previewObserver.unobserve(target);
      }
    }, { rootMargin: '640px 0px' })
  : null;

function syncDetailPreviewMotion() {
  const shouldAnimate = !document.hidden && panelOpen;
  detailPreview.classList.toggle('is-in-view', shouldAnimate);
}

function isFavorite(slug) {
  return shelfState.favorites.includes(slug);
}

function recentTimestamp(slug) {
  const value = shelfState.recents[slug];
  return Number.isFinite(value) ? value : 0;
}

function recordRecent(slug) {
  shelfState.recents[slug] = Date.now();
  shelfState.selected = slug;
  persistShelfState();
}

function shouldUseNativeNavigation(event, link) {
  return event.defaultPrevented
    || event.button !== 0
    || event.metaKey
    || event.ctrlKey
    || event.shiftKey
    || event.altKey
    || link?.target === '_blank'
    || link?.hasAttribute('download');
}

function rememberLaunch(slug) {
  recordRecent(slug);
  try {
    sessionStorage.setItem('pocket-works:return-object',slug);
    sessionStorage.setItem('pocket-works:return-deck-view',deck?.getView()||'library');
    sessionStorage.setItem('pocket-works:return-scroll',String(panelOpen ? panelScroll : window.scrollY));
    sessionStorage.setItem('pocket-works:return-query', shelfState.query);
  } catch { /* Local navigation remains available without storage. */ }
}
document.addEventListener('pocketworks:release-launch',event=>{
  if(registry.some(app=>app.slug===event.detail?.slug))rememberLaunch(event.detail.slug);
});

function launchApp(event, slug, link) {
  const app = registry.find((item) => item.slug === slug);
  if (!app || !link || shouldUseNativeNavigation(event, link)) {
    if (app) recordRecent(app.slug);
    return;
  }

  event.preventDefault();
  if (launchInProgress) return;
  launchInProgress = true;
  rememberLaunch(app.slug);

  if (!launchStage || reducedMotionQuery.matches) {
    window.location.assign(link.href);
    return;
  }

  const sourcePreview = link.querySelector('.deck-art') || link.closest('.app-entry')?.querySelector('.app-preview') || link.closest('.deck-tile')?.querySelector('.deck-art') || detailPreview;
  const iconImage = `url("${catalogIconUrl(app)}")`;
  const bounds = sourcePreview?.getBoundingClientRect();
  if (deck && bounds?.width > 0 && bounds?.height > 0) {
    launchStage.classList.add('deck-launch');
    launchStage.style.setProperty('--deck-launch-x', `${bounds.left + bounds.width / 2 - window.innerWidth / 2}px`);
    launchStage.style.setProperty('--deck-launch-y', `${bounds.top + bounds.height / 2 - window.innerHeight / 2}px`);
    launchStage.style.setProperty('--deck-launch-scale-x', String(bounds.width / 120));
    launchStage.style.setProperty('--deck-launch-scale-y', String(bounds.height / 120));

  }

  launchStage.style.setProperty('--launch-icon', iconImage);
  launchStage.style.setProperty('--launch-accent', app.accent || '#c8a460');
  if (launchName) launchName.textContent = app.name;
  launchStage.classList.add('is-launching');
  body.classList.add('is-launching-app');
  navigator.vibrate?.(10);

  window.location.assign(link.href);
}

function consumeReturn() {
  try {
    const result = {
      slug: sessionStorage.getItem('pocket-works:return-object'),
      scroll: Number(sessionStorage.getItem('pocket-works:return-scroll')) || 0,
      query: sessionStorage.getItem('pocket-works:return-query') || ''
    };
    for (const name of ['object', 'scroll', 'query', 'deck-view']) {
      sessionStorage.removeItem('pocket-works:return-' + name);
    }
    return result.slug ? result : null;
  } catch { return null; }
}

function restoreLibraryPosition(saved) {
  if (!saved || deck.getView() === 'home') return;
  window.scrollTo({ top: saved.scroll, behavior: 'instant' });
  const entry = list.querySelector('.app-entry[data-slug="' + CSS.escape(saved.slug) + '"]');
  if (!entry || reducedMotionQuery.matches) return;
  const rect = entry.getBoundingClientRect();
  if (rect.top < innerHeight && rect.bottom > 0) {
    entry.pwParts.preview.animate?.([{ transform: 'scale(.94)' }, { transform: 'none' }],
      { duration: 210, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
}

window.addEventListener('pageshow', event => {
  if (!event.persisted) return;
  launchInProgress = false;
  launchStage?.classList.remove('is-launching', 'deck-launch');
  body.classList.remove('is-launching-app');
  closeDetailPanel({ restoreFocus: false });
  const saved = consumeReturn();
  renderShelf();
  restoreLibraryPosition(saved);
});

function toggleFavorite(slug) {
  if (isFavorite(slug)) {
    shelfState.favorites = shelfState.favorites.filter((item) => item !== slug);
  } else {
    shelfState.favorites = [slug, ...shelfState.favorites.filter((item) => item !== slug)];
  }

  persistShelfState();
  navigator.vibrate?.(8);
  renderShelf({ transition: true });
}

function setFavoritesBulk(slugs, save) {
  const existing = new Set(shelfState.favorites);
  const entries = [...new Set(slugs)].filter(slug=>registry.some(app=>app.slug===slug));
  if(!entries.length)return;
  for(const slug of entries){
    if(save)existing.add(slug);
    else existing.delete(slug);
  }
  const updated=[...existing];
  if(updated.length===shelfState.favorites.length&&updated.every(slug=>shelfState.favorites.includes(slug)))return;
  shelfState.favorites=updated;
  persistShelfState();
  navigator.vibrate?.(8);
  renderShelf();
}

function getDisplayMode() {
  if (window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true) return 'standalone';
  if (window.matchMedia('(display-mode: fullscreen)').matches) return 'fullscreen';
  return 'browser';
}

function updateSystemStatus() {
  const online = navigator.onLine;
  root.classList.toggle('is-offline', !online);
  networkStatus.textContent = online ? 'online' : 'offline';
  displayMode.textContent = getDisplayMode();
  offlineCount.textContent = `${offlineReady.size} offline-ready`;
}

const dateFormats = new Map();
function formatDate(value, compact = false) {
  if (!value) return '—';
  const source = String(value);
  const hasTime = source.includes('T');
  const date = new Date(hasTime ? source : `${source}T12:00:00`);
  if (Number.isNaN(date.getTime())) return source;
  const key = [compact, hasTime].join(':');
  if (!dateFormats.has(key)) dateFormats.set(key, new Intl.DateTimeFormat('ru-RU', {
    ...(compact ? {} : { year: 'numeric' }),
    month: 'short', day: 'numeric',
    ...(hasTime ? { hour: '2-digit', minute: '2-digit' } : {})
  }));
  return dateFormats.get(key).format(date);
}

function formatRecent(timestamp) {
  if (!timestamp) return 'Ещё не открывалось';
  const elapsed = Math.max(0, Date.now() - timestamp);
  const minutes = Math.floor(elapsed / 60000);
  if (minutes < 1) return 'Только что';
  if (minutes < 60) return `${minutes} мин. назад`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ч. назад`;
  const days = Math.floor(hours / 24);
  if (days < 14) return `${days} дн. назад`;
  return new Intl.DateTimeFormat('ru-RU', { month: 'short', day: 'numeric' }).format(new Date(timestamp));
}

const searchIndex = new WeakMap();
function appMatchesQuery(app, query) {
  if (!query) return true;
  if (!searchIndex.has(app)) searchIndex.set(app, [
    app.name,
    app.shortName,
    app.description,
    app.version,
    app.status,
    app.preset,
    ...(app.tags || []),
    ...(app.changelog || [])
  ].filter(Boolean).join(' ').toLocaleLowerCase());
  return searchIndex.get(app).includes(query);
}

function appMatchesFilter(app) {
  switch (shelfState.filter) {
    case 'favorites': return isFavorite(app.slug);
    case 'recent': return recentTimestamp(app.slug) > 0;
    case 'offline': return offlineReady.has(app.slug);
    case 'experimental': return app.status === 'experimental';
    default: return true;
  }
}

function compareApps(left, right) {
  if (deck?.getView() === 'library') {
    const pinDifference = Number(deck.isPinned(right.slug)) - Number(deck.isPinned(left.slug));
    if (pinDifference) return pinDifference;
  }
  if (shelfState.sort === 'name') return left.name.localeCompare(right.name);

  if (shelfState.sort === 'recent') {
    const recentDifference = recentTimestamp(right.slug) - recentTimestamp(left.slug);
    if (recentDifference !== 0) return recentDifference;
  }

  const dateDifference = String(right.updatedAt || '').localeCompare(String(left.updatedAt || ''));
  if (dateDifference !== 0) return dateDifference;
  return left.name.localeCompare(right.name);
}

function visibleApps() {
  const query = shelfState.query.trim().toLocaleLowerCase();
  const view = deck?.getView() || 'library';
  const pool = view === 'home' ? registry : (deck?.getVisibleList() || registry);
  return pool
    .filter((app) => appMatchesQuery(app, query))
    .filter((app) => view === 'archive' || appMatchesFilter(app))
    .sort(compareApps);
}

function filterCounts() {
  const apps = deck && deck.getView() !== 'home' ? deck.getVisibleList() : registry;
  return {
    all: apps.length,
    favorites: apps.filter((app) => isFavorite(app.slug)).length,
    recent: apps.filter((app) => recentTimestamp(app.slug) > 0).length,
    offline: apps.filter((app) => offlineReady.has(app.slug)).length,
    experimental: apps.filter((app) => app.status === 'experimental').length
  };
}

function updateControlState(apps) {
  const counts = filterCounts();
  for (const button of filterStrip.querySelectorAll('[data-filter]')) {
    const filter = button.dataset.filter;
    const pressed = String(filter === shelfState.filter);
    if (button.getAttribute('aria-pressed') !== pressed) button.setAttribute('aria-pressed', pressed);
    const counter = button.querySelector('[data-filter-count]');
    if (counter) setText(counter, counts[filter] || 0);
  }

  const extraLabel = document.querySelector('#library-options-label');
  if (extraLabel) extraLabel.textContent = shelfState.filter === 'offline' ? 'Без интернета' : shelfState.filter === 'experimental' ? 'В разработке' : 'Фильтры';
  if (searchInput.value !== shelfState.query) searchInput.value = shelfState.query;
  clearSearch.hidden = shelfState.query.length === 0;
  if (sortButton.dataset.sort !== shelfState.sort) sortButton.dataset.sort = shelfState.sort;
  setText(sortButton, SORT_LABELS[shelfState.sort]);
  setText(count, apps.length);

  resultSummary.textContent = shelfState.query ? `Найдено: ${apps.length}` : `Приложений: ${apps.length}`;
}

// Search temporarily detaches cards. Reuse them while their registry objects are live.
const cards = new WeakMap();
template.content.querySelector('.app-entry__favorite').innerHTML = systemIcon('star');
function createAppEntry(app) {
  if (cards.has(app)) return cards.get(app);
  const entry = template.content.firstElementChild.cloneNode(true);
  entry.pwParts = {
    select: entry.querySelector('.app-entry__select'),
    favorite: entry.querySelector('.app-entry__favorite'),
    more: entry.querySelector('.app-entry__more'),
    preview: entry.querySelector('.app-preview'),
    name: entry.querySelector('.app-entry__name'),
    meta: entry.querySelector('.app-entry__meta')
  };
  return entry;
}

function patchAppEntry(entry, app) {
  const p = entry.pwParts;
  const pinned = Boolean(deck?.isPinned(app.slug));
  const saved = isFavorite(app.slug);
  const cacheState = offlineStates.get(app.slug)?.status;
  const changed = p.app !== app;
  if (changed) {
    p.app = app;
    entry.classList.toggle('is-new', isNewArrival(app.slug));
    cards.set(app, entry);
    entry.dataset.slug = app.slug;
    p.select.dataset.slug = p.more.dataset.slug = p.favorite.dataset.slug = app.slug;
    p.select.href = app.path;
    delete p.select.dataset.pwFingerprint;
    p.more.setAttribute('aria-label', 'Подробнее: ' + app.name);
    setText(p.name, app.name);
    applyIcon(p.preview, app);
  }
  if (!entry.isConnected && !p.preview.classList.contains('is-in-view')) {
    if (previewObserver) previewObserver.observe(entry);
    else p.preview.classList.add('is-in-view');
  }
  entry.classList.toggle('is-selected', shelfState.selected === app.slug);
  if (changed || p.pinned !== pinned) {
    p.pinned = pinned;
    if (pinned && !p.pin) {
      p.pin = document.createElement('span');
      p.pin.className = 'app-entry__pin';
      p.pin.title = 'Закреплено для всех';
      p.pin.innerHTML = systemIcon('pin');
      p.preview.append(p.pin);
    } else if (!pinned && p.pin) {
      p.pin.remove();
      p.pin = null;
    }
    p.select.setAttribute('aria-label', 'Открыть ' + app.name + (pinned ? ' — закреплено для всех' : '') + (isNewArrival(app.slug) ? ' — новое' : ''));
  }
  if (changed || p.saved !== saved) {
    p.saved = saved;
    p.favorite.setAttribute('aria-label', saved ? 'Убрать ' + app.name + ' из избранного' : 'В избранное: ' + app.name);
    p.favorite.setAttribute('aria-pressed', String(saved));
  }
  if (changed || p.cacheState !== cacheState) {
    p.cacheState = cacheState;
    const cacheLabel = cacheState === 'ready' ? 'offline Готово' :
      cacheState === 'partial' ? 'partial cache' : 'not cached';
    const baseMeta = [
      'v' + app.version, formatDate(app.updatedAt, true), cacheLabel,
      ...app.tags.slice(0, 2)
    ].filter(Boolean).join(' / ');
    if (p.meta.dataset.pwBase !== baseMeta) {
      p.meta.dataset.pwBase = baseMeta;
      setText(p.meta, baseMeta);
    }
  }
}

function renderApps(apps) {
  const inArchive = deck?.getView() === 'archive';
  emptyState.querySelector('strong').textContent = inArchive ? 'Архив пуст.' : 'Здесь пока пусто.';
  emptyState.querySelector('p').textContent = inArchive
    ? 'Здесь хранятся приложения, убранные из каталога.'
    : 'Измени фильтр или очисти поиск.';
  emptyState.hidden = apps.length !== 0;
  reconcileKeyed(list, apps, {
    key: app => app.slug,
    create: createAppEntry,
    patch: patchAppEntry,
    remove: entry => previewObserver?.unobserve(entry)
  });
}

function selectedApp() {
  return registry.find((app) => app.slug === shelfState.selected) || null;
}

function installInstruction() {
  if (getDisplayMode() === 'standalone') return 'PocketWorks уже установлен как приложение.';
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  return isIOS
    ? 'Чтобы установить: открой приложение, затем в Safari выбери «Поделиться» → «На экран Домой».'
    : 'Установить приложение можно через меню браузера на его странице.';
}

let lastDetailSignature = '';
let lastDetailSlug = '';
function renderDetail(app) {
  const slug = app?.slug || '';
  if (slug !== lastDetailSlug) {
    const extras = document.querySelector('#detail-extras');
    if (extras) extras.open = false;
    lastDetailSlug = slug;
  }
  const signature = app ? JSON.stringify([
    app.slug, app.version, app.description, app.updatedAt, app.status, app.preset,
    app.accent, app.tags, app.changelog, isFavorite(app.slug),
    offlineStates.get(app.slug), recentTimestamp(app.slug)
  ]) : 'empty';
  if (lastDetailSignature === signature) return;
  lastDetailSignature = signature;
  if (!app) {
    detailEmpty.hidden = false;
    detailContent.hidden = true;
    detailOpen.removeAttribute('data-slug');
    document.querySelector('#detail-screenshot').hidden=true;
    detailPanel.style.removeProperty('--detail-accent');
    syncDetailPreviewMotion();
    return;
  }

  detailEmpty.hidden = true;
  detailContent.hidden = false;
  detailPanel.style.setProperty('--detail-accent', app.accent || '#c8a460');
  detailKicker.textContent = '';
  detailName.textContent = app.name;
  detailDescription.textContent = app.description;
  detailVersion.textContent = `v${app.version}`;
  detailUpdated.textContent = formatDate(app.updatedAt);
  const offlineState = offlineStates.get(app.slug);
  detailOffline.textContent = offlineState?.status === 'ready' ? 'Готово' :
    offlineState?.status === 'partial' ? 'Загружено частично' : 'Сначала открой онлайн';
  detailOffline.title = offlineState?.reason || 'Доступность без интернета пока не проверена';
  detailOpened.textContent = formatRecent(recentTimestamp(app.slug));
  detailOpen.href = app.path;
  detailOpen.dataset.slug = app.slug;
  detailFavorite.dataset.slug = app.slug;
  detailFavorite.setAttribute('aria-pressed', String(isFavorite(app.slug)));
  detailFavorite.textContent = isFavorite(app.slug) ? 'В избранном' : 'В избранное';
  detailCopy.dataset.slug = app.slug;
  installNote.textContent = installInstruction();

  detailTags.replaceChildren();
  for (const tag of [app.status, app.preset, ...(app.tags || [])].filter(Boolean)) {
    const element = document.createElement('span');
    element.textContent = tag;
    detailTags.append(element);
  }

  detailChangelog.replaceChildren();
  const notes = app.changelog.length > 0 ? app.changelog : ['Описание обновления пока не добавлено.'];
  for (const note of notes.slice(0, 5)) {
    const item = document.createElement('li');
    item.textContent = note;
    detailChangelog.append(item);
  }

  applyIcon(detailPreview, app);
  syncDetailPreviewMotion();
}

function renderShelf({ transition = false, position = null } = {}) {
  if (!deck) return;
  motion.update(() => {
    if (deck.getView() !== 'home') {
      const apps = visibleApps();
      updateControlState(apps);
      renderApps(apps);
      if (panelOpen) {
        const selected = selectedApp();
        // Keep the inspector and any draft open while a stage or favorite moves the card.
        if (selected) renderDetail(selected);
        else closeDetailPanel({ restoreFocus: false });
      }
    }
    updateSystemStatus();
    deck.refresh();
    if (position !== null) window.scrollTo({top: position, behavior: 'instant'});
  }, transition);
}

const behindPanel = document.querySelectorAll('.masthead, .command-deck, .collection-panel, #deck-bottom-nav, .shelf-footer');
function openDetailPanel(trigger) {
  panelOpen = true;
  panelScroll = window.scrollY;
  lastFocusedElement = trigger || document.activeElement;
  detailPanel.scrollTop = 0;
  detailPanel.inert = false;
  detailPanel.setAttribute('aria-hidden', 'false');
  detailPanel.classList.add('is-open');
  detailBackdrop.classList.add('is-open');
  for (const element of behindPanel) element.inert = true;
  setDocumentScrollLocked(true);
  syncDetailPreviewMotion();
  detailClose.focus({ preventScroll: true });
}

function closeDetailPanel({ restoreFocus = true } = {}) {
  if (!panelOpen) return;
  panelOpen = false;
  detailPanel.classList.remove('is-open');
  detailBackdrop.classList.remove('is-open');
  for (const element of behindPanel) element.inert = false;
  setDocumentScrollLocked(false);
  if (restoreFocus) {
    const target = lastFocusedElement?.isConnected ? lastFocusedElement : document.querySelector('#deck-bottom-nav [aria-current=page]');
    target?.focus({ preventScroll: true });
  }
  lastFocusedElement = null;
  detailPanel.inert = true;
  detailPanel.setAttribute('aria-hidden', 'true');
  syncDetailPreviewMotion();
}

function selectApp(slug, trigger) {
  const app = registry.find(item => item.slug === slug);
  if (!app) return;
  shelfState.selected = slug;
  persistShelfState();
  document.querySelector('#detail-extras').open = false;
  renderDetail(app);
  list.querySelector('.is-selected')?.classList.remove('is-selected');
  cards.get(app)?.classList.add('is-selected');
  openDetailPanel(trigger);
  deck.refresh();
}

async function copyAppLink(slug) {
  const app = registry.find((item) => item.slug === slug);
  if (!app) return;
  const url = new URL(app.path, window.location.href).href;

  try {
    await navigator.clipboard.writeText(url);
  } catch {
    const textarea = document.createElement('textarea');
    textarea.value = url;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.append(textarea);
    textarea.select();
    document.execCommand('copy');
    textarea.remove();
  }

  const original = detailCopy.textContent;
  detailCopy.textContent = 'Скопировано';
  navigator.vibrate?.(8);
  window.setTimeout(() => { detailCopy.textContent = original; }, 1300);
}

async function readOfflineReadiness() {
  const generation = ++offlineAuditGeneration;
  const apps = [...registry];
  try {
    const report = await inspectOfflineReadiness(apps);
    if (generation !== offlineAuditGeneration) return;
    offlineStates = report;
    offlineReady = new Set(
      [...report].filter(([, result]) => result.status === 'ready').map(([slug]) => slug)
    );
  } catch (error) {
    if (generation !== offlineAuditGeneration) return;
    console.warn('Pocket Works could not inspect offline application resources', error);
    offlineStates = new Map();
    offlineReady = new Set();
  }
  // Avoid blocking first paint on CacheStorage enumeration and inspection.
  renderShelf();
}

async function loadRegistry({ manual = false } = {}) {
  refreshButton.disabled = true;
  refreshButton.textContent = manual ? 'Syncing…' : 'Reading…';
  syncStatus.textContent = navigator.onLine ? 'Syncing registry' : 'Reading saved registry';
  errorState.hidden = true;

  try {
    const live = await fetchRegistry({ force: manual });
    registry = normalizeRegistry(live.apps);
    lastSyncAt = live.savedAt;
    syncStatus.textContent = `Synced ${formatRecent(lastSyncAt)}`;
  } catch (error) {
    console.error(error);
    const snapshot = getRegistrySnapshot();
    if (snapshot) {
      registry = normalizeRegistry(snapshot.apps);
      lastSyncAt = snapshot.savedAt;
      errorState.hidden = false;
      errorCopy.textContent = 'Showing the last locally saved shelf. Search, favorites, recents and cached apps remain available.';
      syncStatus.textContent = `Saved shelf from ${formatRecent(snapshot.savedAt)}`;
    } else {
      registry = [];
      errorState.hidden = false;
      errorCopy.textContent = 'No locally saved shelf is available yet.';
      syncStatus.textContent = 'Registry unavailable';
    }
  } finally {
    refreshButton.disabled = false;
    refreshButton.textContent = 'Обновить каталог';
  }

  if (!registry.some((app) => app.slug === shelfState.selected)) {
    shelfState.selected = null;
    persistShelfState();
  }

  renderShelf();
  void readOfflineReadiness();
}

async function applyExternalRegistrySnapshot(apps) {
  if (!Array.isArray(apps)) return false;

  const nextRegistry = normalizeRegistry(apps);
  if (apps.length > 0 && nextRegistry.length === 0) return false;

  registry = nextRegistry;
  lastSyncAt = Date.now();

  if (!registry.some((app) => app.slug === shelfState.selected)) {
    shelfState.selected = null;
    persistShelfState();
  }

  void readOfflineReadiness();
  syncStatus.textContent = `Synced ${formatRecent(lastSyncAt)}`;
  renderShelf();
  return true;
}

window.addEventListener('pocketworks:registry-snapshot', (event) => {
  if (!Array.isArray(event.detail?.apps)) return;
  try { setRegistrySnapshot(event.detail.apps, { source: event.detail.source || 'external' }); }
  catch (error) { console.warn('Pocket Works rejected a registry handoff', error); }
});

let launcherInitialized = false;
subscribeRegistry((snapshot) => {
  if (launcherInitialized) void applyExternalRegistrySnapshot(snapshot.apps);
});

filterStrip.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-filter]');
  if (!button) return;
  shelfState.filter = FILTERS.includes(button.dataset.filter) ? button.dataset.filter : 'all';
  const options = document.querySelector('#library-options');
  if (options?.open) options.open = false;
  persistShelfState();
  renderShelf({ transition: true });
});

searchInput.addEventListener('input', () => {
  shelfState.query = searchInput.value;
  renderShelf({ transition: 'search' });
});

clearSearch.addEventListener('click', () => {
  shelfState.query = '';
  searchInput.value = '';
  searchInput.focus();
  renderShelf({ transition: true });
});

sortButton.addEventListener('click', () => {
  const currentIndex = SORTS.indexOf(shelfState.sort);
  shelfState.sort = SORTS[(currentIndex + 1) % SORTS.length];
  persistShelfState();
  renderShelf({ transition: true });
});

refreshButton.addEventListener('click', () => loadRegistry({ manual: true }));

list.addEventListener('click', (event) => {
  const favorite = event.target.closest('[data-action="favorite"]');
  if (favorite) {
    toggleFavorite(favorite.dataset.slug);
    return;
  }

  const details = event.target.closest('[data-action="details"]');
  if (details) {
    selectApp(details.dataset.slug, details);
    return;
  }

  const open = event.target.closest('[data-action="open"]');
  if (open) launchApp(event, open.dataset.slug, open);
});

detailOpen.addEventListener('click', (event) => launchApp(event, detailOpen.dataset.slug, detailOpen));
detailFavorite.addEventListener('click', () => toggleFavorite(detailFavorite.dataset.slug));
detailCopy.addEventListener('click', () => copyAppLink(detailCopy.dataset.slug));
detailClose.addEventListener('click', () => closeDetailPanel());
detailBackdrop.addEventListener('click', () => closeDetailPanel());

resetShelf.addEventListener('click', async () => {
  if(!await confirmShell('Сбросить коллекцию?','Избранное, недавние приложения, поиск и порядок каталога будут сброшены на этом устройстве. Игры и сохранения останутся на месте.','Сбросить',true))return;
  const selected = registry[0]?.slug || null;
  shelfState = { ...defaultShelfState(), selected };
  persistShelfState();
  closeDetailPanel({ restoreFocus: false });
  renderShelf({ transition: true });
  document.querySelector('#tools-status').textContent='Коллекция сброшена.';
  navigator.vibrate?.([8, 30, 8]);
});

window.addEventListener('online', () => {
  updateSystemStatus();
  loadRegistry();
}, { passive: true });

window.addEventListener('offline', () => {
  updateSystemStatus();
  syncStatus.textContent = lastSyncAt ? `Offline / shelf saved ${formatRecent(lastSyncAt)}` : 'Offline';
}, { passive: true });

window.addEventListener('appviewportchange', updateSystemStatus, { passive: true });
window.addEventListener('fullscreenchange', updateSystemStatus);

document.addEventListener('visibilitychange', async () => {
  body.classList.toggle('is-document-hidden', document.hidden);
  syncDetailPreviewMotion();

  if (!document.hidden) {
    void readOfflineReadiness();
  }
});

document.addEventListener('keydown', (event) => {
  if (document.querySelector('dialog[open]')) return;
  const target = event.target;
  const typing = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target?.isContentEditable;

  if ((event.key === '/' && !typing) || ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k')) {
    event.preventDefault();
    if (panelOpen) closeDetailPanel({restoreFocus:false});
    if (deck.getView() === 'home') deck.setView('library', {focus:true});
    searchInput.focus();
    searchInput.select();
    return;
  }

  if (event.key === 'Escape') {
    if (panelOpen) {
      closeDetailPanel();
    } else if (shelfState.query) {
      shelfState.query = '';
      searchInput.value = '';
      renderShelf({ transition: true });
    }
  }
});

deck = installPocketDeck({
  getApps: () => registry,
  getFavorites: () => shelfState.favorites,
  getRecents: () => shelfState.recents,
  getSelected: () => shelfState.selected,
  onViewChanged: (previous, next) => {
    if (!deck) return;
    if (previous && previous.view !== next.view) {
      positions.set(previous.view, {scroll: window.scrollY, query: shelfState.query});
      const saved = positions.get(next.view);
      shelfState.query = saved?.query || '';
      renderShelf({ transition: 'view', position: saved?.scroll || 0 });
    } else {
      renderShelf({ transition: previous && previous.density !== next.density ? 'density' : false });
    }
  },
  onDismissDetails: () => closeDetailPanel(),
  onOpen: (event, slug, link) => launchApp(event, slug, link),
  onDetails: slug => selectApp(slug),
  onFavorite: slug => toggleFavorite(slug),
  onBulkFavorite: (slugs,save) => setFavoritesBulk(slugs,save),
  onRefresh: () => loadRegistry({ manual: true }),
  onTools: () => document.querySelector('#shelf-tools-button')?.click()
});
installShelfTools({ store: shelfStore });
updateSystemStatus();
// Guest preferences remain in their legacy namespace. Signed-in users get
// independent shelves; no unverified migration can leak another user's list.
const initialShelfAccount=window.PocketID?.getUser?.();
let activeShelfAccountId=initialShelfAccount?.complete ? initialShelfAccount.id : null;
if(activeShelfAccountId)void shelfStore.setAccount(activeShelfAccountId);
else void shelfStore.hydrate();
document.addEventListener('pocket-id:changed',event=>{
  const nextAccountId=event.detail?.user?.complete ? event.detail.user.id : null;
  // Profile edits or badge changes must not interrupt an active search.
  if(nextAccountId===activeShelfAccountId)return;
  activeShelfAccountId=nextAccountId;
  positions.clear();
  closeDetailPanel({restoreFocus:false});
  shelfState.query='';
  searchInput.value='';
  void shelfStore.setAccount(nextAccountId);
});
window.addEventListener('storage', (event) => {
  if (event.key !== shelfStore.getStorageKey() || !event.newValue) return;
  try { shelfStore.acceptCrossTabRecord(JSON.parse(event.newValue)); }
  catch { /* another tab has malformed shelf data */ }
});
const returnTo = consumeReturn();
if (returnTo) {
  root.dataset.returningFromApp = 'true';
  if (deck.getView() !== 'home') shelfState.query = returnTo.query;
}
loadRegistry().then(() => {
  launcherInitialized = true;
  shelfCanRender = true;
  body.classList.add('is-library-ready');
  restoreLibraryPosition(returnTo);
});
