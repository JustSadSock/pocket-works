import { catalogIconUrl } from './catalog-art.js';

export function applyIcon(preview, app) {
  if (!preview || !app) return;
  const imageValue = `url("${catalogIconUrl(app)}")`;
  if (preview.dataset.iconSlug === app.slug && preview.style.getPropertyValue('--app-icon-image') === imageValue) return;

  preview.classList.add('has-app-icon');
  preview.dataset.iconSlug = app.slug;
  preview.style.setProperty('--app-icon-image', imageValue);
}
