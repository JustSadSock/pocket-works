import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { buildRegistryEntries } from './app-config.mjs';

const root = process.cwd();
const errors = [];

async function read(relativePath) {
  return readFile(path.join(root, relativePath), 'utf8');
}

function requireText(source, token, label) {
  if (!source.includes(token)) errors.push(`${label} must include ${token}`);
}

function matchValue(source, pattern, label) {
  const match = source.match(pattern);
  if (!match) {
    errors.push(`${label} could not be resolved`);
    return null;
  }
  return match[1];
}

const [html, css, performanceCss, app, worker, guard, motionJs, motionCss, packageSource, manifestSource, registryStore, offlineInspector, shelfStore, shellTools] = await Promise.all([
  read('index.html'),
  read('styles.css'),
  read('launcher-performance.css'),
  read('app.js'),
  read('sw.js'),
  read('shared/view-transition-guard.js'),
  read('shared/launcher-list-motion.js'),
  read('shared/launcher-list-motion.css'),
  read('package.json'),
  read('manifest.webmanifest'),
  read('shared/launcher-registry.js'),
  read('shared/offline-readiness.js'),
  read('shared/shelf-state.js'),
  read('shared/shell-tools.js')
]);

const packageJson = JSON.parse(packageSource);
const manifest = JSON.parse(manifestSource);
let registry = [];
try { registry = await buildRegistryEntries(root); }
catch (error) { errors.push(`application manifests could not build the launcher registry: ${error.message}`); }

for (const id of [
  'app-search',
  'filter-strip',
  'sort-button',
  'refresh-button',
  'update-installed-button',
  'shelf-tools-button',
  'shelf-tools',
  'app-list',
  'detail-panel',
  'detail-open',
  'detail-favorite',
  'detail-copy',
  'reset-shelf'
]) {
  requireText(html, `id="${id}"`, 'index.html');
}

for (const reference of [
  './shared/mobile-runtime.css',
  './shared/update-manager.css',
  './shared/update-manager.js',
  './shared/view-transition-guard.js',
  './shared/launcher-list-motion.css',
  './shared/launcher-list-motion.js',
  './launcher-performance.css',
  './app.js'
]) {
  requireText(html, reference, 'index.html');
}

const maximumScale = html.match(/maximum-scale\s*=\s*([\d.]+)/i);
if ((maximumScale && Number(maximumScale[1]) < 2) || /user-scalable\s*=\s*(?:no|0)/i.test(html)) {
  errors.push('index.html viewport must allow accessible browser zoom');
}
requireText(html, 'data-app-shell', 'index.html');
requireText(html, 'data-filter="favorites"', 'index.html');
requireText(html, 'data-filter="recent"', 'index.html');
requireText(html, 'data-filter="offline"', 'index.html');

const htmlVersion = matchValue(html, /data-app-version="([^"]+)"/, 'index.html data-app-version');
const workerVersion = matchValue(worker, /const APP_VERSION = '([^']+)'/, 'sw.js APP_VERSION');
const cacheVersion = matchValue(worker, /const CACHE_NAME = 'pocket-works-launcher-v([^']+)'/, 'sw.js CACHE_NAME');

for (const [label, version] of [
  ['index.html', htmlVersion],
  ['sw.js APP_VERSION', workerVersion],
  ['sw.js CACHE_NAME', cacheVersion]
]) {
  if (version && version !== packageJson.version) {
    errors.push(`${label} version ${version} must equal package.json version ${packageJson.version}`);
  }
}

for (const token of [
  'installMobileRuntime()',
  'createShelfStateStore',
  'subscribeRegistry',
  'favorites',
  'recents',
  'inspectOfflineReadiness',
  'data-action="details"',
  'navigator.clipboard',
  'createCatalogMotion',
  "addEventListener('online'",
  "addEventListener('offline'",
  'setDocumentScrollLocked'
]) {
  requireText(app, token, 'app.js');
}

for (const token of ['pocket-works:shelf:v1', 'pocket-works:shelf:v2', 'indexedDB', 'exportBackup', 'importBackup']) {
  requireText(shelfStore, token, 'shared/shelf-state.js');
}
for (const token of ['tools-recheck', 'tools-export', 'tools-import', 'tools-repair', 'getRegistrations']) {
  requireText(shellTools, token, 'shared/shell-tools.js');
}

for (const token of ['cacheInventory', 'criticalEntrypointUrls', 'getRegistrations', 'cacheStorage.keys()']) {
  requireText(offlineInspector, token, 'shared/offline-readiness.js');
}

for (const token of ['pocket-works:registry:v1', 'loadRegistry', 'setRegistrySnapshot', 'subscribeRegistry']) {
  requireText(registryStore, token, 'shared/launcher-registry.js');
}

for (const token of [
  'captureLayout',
  'previousRects',
  'entry.animate',
  'formatReleaseTime',
  'app.updatedAt',
  'is-list-syncing',
  'prefers-reduced-motion'
]) {
  requireText(motionJs, token, 'shared/launcher-list-motion.js');
}

for (const token of [
  '.has-launcher-list-motion',
  '.is-list-syncing',
  '@keyframes launcher-sync-scan',
  '@media (prefers-reduced-motion: reduce)'
]) {
  requireText(motionCss, token, 'shared/launcher-list-motion.css');
}

for (const token of [
  'installViewTransitionGuard',
  'activeTransition',
  'skipTransition()',
  'immediateTransition',
  '__pocketWorksGuarded'
]) {
  requireText(guard, token, 'shared/view-transition-guard.js');
}

for (const token of [
  '.preview-scan',
  'will-change: transform',
  '@keyframes preview-scan',
  'translateY(42px)'
]) {
  requireText(performanceCss, token, 'launcher-performance.css');
}

for (const selector of [
  '.command-deck',
  '.filter-strip',
  '.app-entry',
  '.app-preview',
  '.detail-panel',
  '.detail-backdrop',
  '.detail-actions',
  '@media (max-width: 980px)',
  '@media (prefers-reduced-motion: reduce)'
]) {
  requireText(css, selector, 'styles.css');
}

for (const asset of [
  './shared/mobile-runtime.css',
  './shared/mobile-runtime.js',
  './shared/update-manager.css',
  './shared/update-manager.js',
  './shared/view-transition-guard.js',
  './shared/launcher-list-motion.css',
  './shared/launcher-list-motion.js',
  './launcher-performance.css',
  './deck-shell.css',
  './shared/catalog-motion.js',
  './shared/deck-state.js',
  './shared/pocket-deck.js',
  './shared/identity-tab-bridge.js',
  './covers/index.json',
  './apps.json'
]) {
  requireText(worker, asset, 'sw.js APP_SHELL');
}

for (const token of [
  'SHELL_KEYS.get(requestUrl.pathname)',
  "cache: 'no-store'",
  'startsWith(APPLICATIONS_PATH)',
  '__pw_build'
]) {
  requireText(worker, token, 'sw.js fresh cache strategy');
}
requireText(worker, "event.data?.type === 'GET_UPDATE_INFO'", 'sw.js managed updates');
requireText(worker, "event.data?.type === 'SKIP_WAITING'", 'sw.js managed updates');

if (manifest.background_color !== '#11191d' || manifest.theme_color !== '#11191d') {
  errors.push('manifest colors must match the Pocket Deck surface #11191d');
}

if (registry.length === 0) {
  errors.push('app.config.json manifests must produce at least one application');
} else {
  for (const appEntry of registry) {
    if (typeof appEntry.updatedAt !== 'string' || appEntry.updatedAt.length === 0) {
      errors.push(`${appEntry.slug || 'unknown app'} must expose updatedAt for the launcher`);
    } else if (!appEntry.updatedAt.includes('T') || Number.isNaN(Date.parse(appEntry.updatedAt))) {
      errors.push(`${appEntry.slug || 'unknown app'} updatedAt must be an exact ISO timestamp`);
    }
    if (!Array.isArray(appEntry.changelog) || appEntry.changelog.length === 0) {
      errors.push(`${appEntry.slug || 'unknown app'} must expose changelog for the launcher`);
    }
    if (typeof appEntry.preset !== 'string' || appEntry.preset.length === 0) {
      errors.push(`${appEntry.slug || 'unknown app'} must expose preset for procedural preview rendering`);
    }
  }
}

if (errors.length > 0) {
  console.error(`Launcher validation failed with ${errors.length} issue${errors.length === 1 ? '' : 's'}:`);
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log(`Launcher validation passed for Pocket Works ${packageJson.version} and ${registry.length} self-registered app${registry.length === 1 ? '' : 's'}.`);
