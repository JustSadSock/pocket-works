import { test, expect } from '@playwright/test';
import { create } from '../rules.js';
// Exercise the private handoff with actual touch input and reduced motion.
// The visual and exploratory workflows cover animated transitions.
test.use({ hasTouch: true, reducedMotion: 'reduce' });
test('Invitation, 3D keypad and local save are independent', async ({ page }) => {
  const g = create(2, 2, [6, 1]);
  await page.addInitScript(
    (game) => localStorage.setItem('pocket-works:piko', JSON.stringify({ g: game, count: 2, humans: 2 })),
    g
  );
  const button = (cmd: string) => page.locator('[data-action="' + cmd + '"]').first();
  await page.goto('/apps/piko/?room=0123abcd');
  await expect(button('connect')).toHaveAttribute('aria-label', 'Войти  ·  0123ABCD');
  await button('join').tap();
  await button('digitF').tap();
  await button('erase').tap();
  await button('connect').tap();
  await expect(page.locator('output')).toContainText('Введите все 8 знаков');
  await button('online').tap();
  await button('menu').tap();
  await button('resume').tap();
  await button('play').tap();
  await expect(page.locator('[data-action^="pick"]')).toHaveCount(6);
});
test('Deal from the 3D menu, take a market card and restore the private screen', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const button = (action: string) => page.locator('[data-action="' + action + '"]').first();
  await page.goto('/apps/piko/');
  const camera = () => page.evaluate(() => JSON.parse((window as any).render_game_to_text()).camera);
  await expect(button('setup')).toBeVisible();
  const initial = await camera();
  expect(initial.projection).toBe('perspective');
  expect(initial.triangles).toBeGreaterThan(0);
  await button('setup').tap();
  expect((await camera()).yaw).not.toBe(initial.yaw);
  await button('less0').tap();
  await button('more1').tap();
  await button('start').tap();
  await button('begin').tap();
  await expect(page.locator('[data-action^="pick"]')).toHaveCount(0);
  await button('play').tap();
  await expect(page.locator('[data-action^="pick"]')).toHaveCount(6);
  await page.locator('[data-action^="market"]').first().tap();
  await expect(page.locator('[data-action^="pick"]')).toHaveCount(7);
  await page.reload();
  await button('resume').tap();
  await expect(page.locator('[data-action^="pick"]')).toHaveCount(0);
  await button('play').tap();
  await expect(page.locator('[data-action^="pick"]')).toHaveCount(7);
  expect(errors).toEqual([]);
});
test('Hand off a saved game, draw two and leave the table', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const button = (action: string) => page.locator('[data-action="' + action + '"]').first();
  const g = create(2, 2, [6, 1]);
  g.drawn = true;
  await page.addInitScript(
    (game) => localStorage.setItem('pocket-works:piko', JSON.stringify({ g: game, count: 2, humans: 2 })),
    g
  );
  await page.goto('/apps/piko/');
  await button('resume').tap();
  await button('play').tap();
  await button('end').tap();
  await expect(page.locator('[data-action^="pick"]')).toHaveCount(0);
  await button('play').tap();
  await button('deck').tap();
  await expect(page.locator('[data-action^="pick"]')).toHaveCount(8);
  await button('pause').tap();
  await button('menu').tap();
  await expect(button('exit')).toHaveAttribute('href', '../../');
  expect(errors).toEqual([]);
});
