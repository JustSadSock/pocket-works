import { test, expect } from '@playwright/test';
test('Local scoring, persistence and replay', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/apps/shio-go/');
  const click = (id: string) => page.locator('[data-do="' + id + '"]').click();
  await click('local');
  await click('start');
  await page.locator('#goban').click();
  await click('place');
  await page.reload();
  await click('continue');
  await click('pass');
  await click('pass');
  await click('accept');
  await click('finish');
  await click('review');
  await click('prev');
  await expect(page.locator('#ply')).toHaveValue('2');
  expect(errors).toEqual([]);
});
test('Real worker reads both atari directions', async ({ page }) => {
  test.setTimeout(90000);
  await page.goto('/apps/shio-go/');
  await page.locator('[data-do=bot]').waitFor();
  const moves = await page.evaluate(async () => {
    const rules = await import('/apps/shio-go/go-engine.js');
    const bot = await import('/apps/shio-go/bot.js');
    const output = [];
    for (const line of [
      [[3, 4], [4, 4], [4, 3], null, [5, 4], null],
      [[4, 4], [3, 4], null, [4, 3], null, [5, 4]],
    ]) {
      const g = rules.createGame();
      for (const p of line) p ? rules.playMove(g, ...p) : rules.passTurn(g);
      output.push(await bot.best(g, 'sharp', new AbortController().signal));
      if (bot.engineInfo?.name !== 'KataGo') throw Error('Neural engine did not start');
    }
    return output;
  });
  expect(moves).toEqual([
    { x: 4, y: 5 },
    { x: 4, y: 5 },
  ]);
});

test('KataGo review grades only analysed moves and opens the report', async ({ page }) => {
  test.setTimeout(90000);
  await page.goto('/apps/shio-go/');
  for (const action of ['local', 'start']) await page.locator('[data-do="' + action + '"]').click();
  await page.locator('#goban').click();
  for (const action of ['place', 'pass', 'pass', 'accept', 'finish', 'review'])
    await page.locator('[data-do="' + action + '"]').click();
  await expect(page.locator('#eval')).toContainText('3/3', { timeout: 50000 });
  await page.locator('[data-do=report]').click();
  await expect(page.locator('#report .rating strong')).toHaveCount(2);
  await page.locator('[data-do="jump:1"]').click();
  await expect(page.locator('#ply')).toHaveValue('1');
  const bounds = () =>
    page.evaluate(() =>
      ['aside', '#goban'].map((selector) => {
        const { x, y, width, height } = document.querySelector(selector)!.getBoundingClientRect();
        return [x, y, width, height];
      }),
    );
  const original = await bounds();
  for (const action of ['prev', 'next', 'line-open', 'line-close']) {
    await page.locator('[data-do="' + action + '"]').click();
    expect(await bounds()).toEqual(original);
  }
});

test('Review overlays and personal records survive a reload', async ({ page }) => {
  test.setTimeout(90000);
  const click = (id: string) =>
    page
      .locator('[data-do="' + id + '"]')
      .last()
      .click();
  await page.goto('/apps/shio-go/');
  await click('local');
  await click('start');
  await page.locator('#goban').click();
  await click('place');
  await click('field');
  await expect(page.locator('[data-do="field"]')).toHaveAttribute('aria-pressed', 'true');
  for (const id of ['pass', 'pass', 'accept', 'finish', 'review']) await click(id);
  await expect(page.locator('#eval')).toContainText('3/3', { timeout: 50000 });
  await click('home');
  await click('archive');
  await page.locator('[data-side]').selectOption('1');
  await click('progress');
  await expect(page.locator('.trend .bar')).toHaveCount(1);
  await page.reload();
  await click('archive');
  await click('progress');
  await expect(page.locator('.trend .bar')).toHaveCount(1);
  await click('scope:19');
  await expect(page.locator('.trend .bar')).toHaveCount(0);
});

test('Board shadow extends beyond the canvas and turns away from the lamp', async ({ page }) => {
  await page.goto('/apps/shio-go/');
  const click = (a: string) =>
    page
      .locator('[data-do="' + a + '"]')
      .first()
      .click();
  await click('local');
  await click('start');
  await click('settings');
  for (const angle of [0, 180]) {
    await page.locator('#sun').evaluate((el: HTMLInputElement, angle) => {
      el.value = String(angle);
      el.dispatchEvent(new Event('input'));
    }, angle);
    await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => done())));
    const info = await page.locator('#goban').evaluate((el: HTMLCanvasElement) => {
      const ctx = el.getContext('2d')!,
        w = el.width;
      const edgeAlpha = (x: number) => ctx.getImageData(x, 0, 1, w).data.some((v, i) => i % 4 === 3 && v > 0);
      return { shadow: el.style.filter, clipped: edgeAlpha(0) || edgeAlpha(w - 1) };
    });
    expect(info.clipped).toBe(false);
    expect(info.shadow).toContain('drop-shadow');
    expect(
      info.shadow
        .split('drop-shadow(')[2]
        .replace(/rgba?\([^)]+\)/g, '')
        .trim()
        .startsWith('-'),
    ).toBe(angle === 0);
  }
});

test('Closing the optional table without WebGL leaves a playable match', async ({ page }) => {
  await page.goto('/apps/shio-go/');
  const click = (action: string) =>
    page
      .locator('[data-do="' + action + '"]')
      .first()
      .click();
  await click('local');
  await click('start');
  await click('settings');
  await page.evaluate(() => {
    const proto = HTMLCanvasElement.prototype;
    proto.getContext = new Proxy(proto.getContext, {
      apply(target, self, args) {
        return args[0] === 'webgl2' ? null : Reflect.apply(target, self, args);
      },
    });
  });
  await click('studio');
  await expect(page.locator('#studio p')).toContainText('WebGL 2');
  await page.locator('#studio button').first().click();
  await expect(page.locator('#studio')).toHaveCount(0);
  await click('close');
  await page.locator('#goban').click();
  await click('place');
  await expect(page.locator('[data-do=undo]')).toBeEnabled();
});
