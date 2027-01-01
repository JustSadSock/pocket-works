import { getRegistrySnapshot } from './shared/launcher-registry.js';

// A new arrival should never take over the current search, tab, or scroll position.
const previous = new Set(getRegistrySnapshot()?.apps.map(app => app.slug) || []);

export function isNewArrival(slug) {
  return previous.size > 0 && !previous.has(slug);
}
