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
  await click('outcome');
  await expect(page.locator('#keepsake')).toHaveAttribute('width', '1200');
  const [image] = await Promise.all([page.waitForEvent('download'), click('save-card')]);
  expect(image.suggestedFilename()).toBe('Go-9-3.png');
  const [record] = await Promise.all([page.waitForEvent('download'), click('sgf')]);
  expect(record.suggestedFilename()).toMatch(/\.sgf$/);
  await click('close');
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
  await expect(page.locator('#sheet')).toHaveAttribute('data-station', 'book');
  await page.locator('#report summary').click();
  await page.locator('#report').evaluate((el) => {
    el.scrollTop = 120;
  });
  await page.locator('#sheet [data-do=outcome]').click();
  await expect(page.locator('#keepsake')).toHaveAttribute('width', '1200');
  await page.locator('#sheet [data-do=report]').click();
  await expect(page.locator('#report details')).toHaveAttribute('open', '');
  expect(await page.locator('#report').evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await page.locator('#report summary').click();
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
  const graph = await page.locator('#plot').boundingBox();
  if (!graph) throw new Error('Missing review graph');
  for (const move of [2, 1]) {
    await page.mouse.click(graph.x + (graph.width * move) / 3, graph.y + graph.height * 0.55);
    await expect(page.locator('#ply')).toHaveValue(String(move));
  }
  if (await page.locator('html.glTable').count()) {
    await expect(page.locator('.studying aside')).toHaveAttribute('data-bound', 'true');
    await expect(page.locator('[data-do=prev]')).toHaveCSS('opacity', '0');
  }
  const playback = await page.evaluate(() => {
    const play = () => (document.querySelector('#playRecord') as HTMLButtonElement).click();
    play();
    const step = (document.querySelector('#ply') as HTMLInputElement).value;
    play();
    return [step, document.querySelector('#playRecord')?.getAttribute('aria-pressed')];
  });
  expect(playback).toEqual(['2', 'false']);
  await page.locator('[data-do=prev]').click();
  await expect(page.locator('#ply')).toHaveValue('1');
  for (const action of ['prev', 'next', 'line-open', 'line-close']) {
    await page.locator('[data-do="' + action + '"]').click();
    expect(await bounds()).toEqual(original);
  }
});

test('Planning saves independent branches without changing the real position', async ({ page }) => {
  test.setTimeout(90000);
  await page.goto('/apps/shio-go/');
  const click = (id: string) =>
    page
      .locator('[data-do="' + id + '"]')
      .last()
      .click();
  await click('bot');
  await expect(page.locator('#tray #matchCase')).toBeVisible();
  await expect(page.locator('#sheet')).not.toBeVisible();
  await click('stronger');
  await expect(page.locator('#knob')).toHaveAttribute('aria-valuenow', '2');
  await click('weaker');
  await click('set:color:2');
  await expect(page.locator('[data-do="set:color:2"]')).toHaveAttribute('aria-pressed', 'true');
  await click('set:color:1');
  await click('start');
  const saved = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem('pocket-works:shio-go:state')!).save.game);
  const initial = await saved();
  await click('plan');
  for (const [x, y] of [
    [1, 0],
    [0, 0],
    [0, 1],
  ]) {
    const q = await page.locator('#goban').evaluate(
      (el: any, [x, y]) => {
        const p = el.view.point(x, y),
          r = el.getBoundingClientRect();
        return { x: p.x + r.left, y: p.y + r.top };
      },
      [x, y],
    );
    await page.mouse.click(q.x, q.y);
    await click('place');
  }
  const state = () => page.evaluate(() => (window as any).__AI_TEST_STATE__);
  expect(await state()).toMatchObject({ ply: 0, turn: 1, thinking: false, planning: { steps: 3, turn: 2 } });
  expect(await saved()).toEqual(initial);
  await click('branches');
  await click('fork:1');
  await click('undo');
  expect((await state()).planning.steps).toBe(2);
  await page.reload();
  await click('continue');
  await click('plan');
  expect((await state()).planning).toMatchObject({ slot: 1, steps: 2 });
  await click('branches');
  await click('slot:0');
  expect((await state()).planning.steps).toBe(3);
  await click('plan-reset');
  await click('pass');
  await click('plan-exit');
  expect((await state()).planning).toBeNull();
  expect(await saved()).toEqual(initial);
});

test('A failed engine launch shows a retry instead of an endless calculation', async ({ page }) => {
  test.setTimeout(90000);
  await page.goto('/apps/shio-go/');
  const click = (id: string) => page.locator('[data-do="' + id + '"]').click();
  for (const id of ['local', 'start', 'pass', 'pass', 'accept', 'finish']) await click(id);
  await page.evaluate(() => {
    // Simulate a missing local model as well as a worker startup failure.
    const lookup = CacheStorage.prototype.match;
    CacheStorage.prototype.match = async function (request, options) {
      if (String(request).includes('/assets/kata/')) return undefined;
      return lookup.call(this, request, options);
    };
    const Native = window.Worker;
    let attempts = 0;
    window.Worker = class extends Native {
      constructor(url: string | URL, options?: WorkerOptions) {
        if (String(url).includes('kata-worker') && attempts++ < 2) throw Error('test launch failure');
        super(url, options);
      }
    };
  });
  await click('review');
  await expect(page.locator('.studyError')).toContainText('KataGo');
  await expect(page.locator('#eval')).not.toContainText('Расчёт…');
  await expect(page.locator('.studyMeter progress')).toHaveAttribute('value', '0');
  await click('study-run');
  await expect(page.locator('.studyMeter progress')).toHaveAttribute('value', '2', { timeout: 50000 });
  await expect(page.locator('.studyError')).toHaveCount(0);
});

test('A cached KataGo model grades both passes without a module worker', async ({ page }) => {
  test.setTimeout(90000);
  await page.goto('/apps/shio-go/');
  const click = (action: string) => page.locator('[data-do="' + action + '"]').click();
  for (const action of ['local', 'start', 'pass', 'pass', 'accept', 'finish']) await click(action);
  await page.evaluate(async () => {
    const { version } = await (await fetch('./app.config.json')).json();
    const cache = await caches.open('shio-go-v' + version);
    await cache.addAll(['eval.wasm', 'scalar.wasm', 'g170.bin'].map((file) => './assets/kata/' + file));
    const Native = window.Worker;
    window.Worker = class extends Native {
      constructor(url: string | URL, options?: WorkerOptions) {
        if (String(url).includes('kata-worker')) throw Error('worker unavailable');
        super(url, options);
      }
    };
  });
  await click('review');
  await expect(page.locator('.studyMeter progress')).toHaveAttribute('value', '2', { timeout: 50000 });
  await expect(page.locator('.studyError')).toHaveCount(0);
  await click('report');
  await expect(page.locator('#report .rating strong')).toHaveCount(2);
});

test('Handicap, liberties and custom komi survive a scored local match', async ({ page }) => {
  test.setTimeout(90000);
  await page.goto('/apps/shio-go/');
  const click = (id: string) => page.locator('[data-do="' + id + '"]').click();
  await click('local');
  await click('advanced');
  await page.locator('[data-rule=handicap]').selectOption('2');
  await page.locator('[data-rule=komi]').selectOption('3.5');
  await page.locator('[data-do=setup-back].primary').click();
  await click('start');
  const q = await page.locator('#goban').evaluate((el: any) => {
    const p = el.view.point(6, 2),
      r = el.getBoundingClientRect();
    return { x: r.left + p.x, y: r.top + p.y };
  });
  await page.mouse.move(q.x, q.y);
  await page.mouse.down();
  await expect.poll(() => page.locator('#goban').evaluate((el: any) => el.held?.liberties.length)).toBe(4);
  const phase = () => page.locator('#goban').evaluate((el: any) => el.held?.phase);
  const first = await phase();
  if (await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)) {
    expect(first).toBe(0);
  } else {
    await expect.poll(phase).toBeGreaterThan(first);
  }
  await expect(page.locator('.groupCount')).toHaveCount(0);
  await page.mouse.up();
  expect(await page.locator('#goban').evaluate((el: any) => el.held)).toBeNull();
  await expect(page.locator('[data-do=place]')).toHaveCount(0);
  await page.reload();
  await click('continue');
  expect(await page.evaluate(() => (window as any).__AI_TEST_STATE__)).toMatchObject({
    turn: 2,
    komi: 3.5,
    handicap: 2,
    ply: 0,
  });
  for (const id of ['pass', 'pass', 'accept', 'finish', 'review']) await click(id);
  await expect(page.locator('.studyMeter progress')).toHaveAttribute('value', '2', { timeout: 50000 });
});

test('Timed local game switches sides and restores the time control', async ({ page }) => {
  await page.goto('/apps/shio-go/');
  const click = (id: string) => page.locator('[data-do="' + id + '"]').click();
  await click('local');
  await click('advanced');
  await page.locator('[data-rule=minutes]').selectOption('5');
  await page.locator('[data-do=setup-back].primary').click();
  await click('start');
  await expect(page.locator('.ticking b')).toHaveId('clock1');
  await expect(page.locator('#clock1')).toHaveText(/^4:/, { timeout: 15000 });
  await click('pass');
  await expect(page.locator('.ticking b')).toHaveId('clock2');
  await page.reload();
  await click('continue');
  await expect(page.locator('.ticking b')).toHaveId('clock2');
  await expect(page.locator('#clock1')).toHaveText(/^4:/);
  await expect(page.locator('#clock2')).toHaveText(/^4:/, { timeout: 15000 });
});

test('Timed scoring stops the clock and can resume or finish without waiting', async ({ page }) => {
  test.setTimeout(90000);
  await page.goto('/apps/shio-go/');
  const click = (id: string) =>
    page
      .locator('[data-do="' + id + '"]')
      .first()
      .click();
  await click('local');
  await click('advanced');
  await page.locator('[data-rule=minutes]').selectOption('5');
  await page.locator('[data-rule=komi]').selectOption('3.5');
  await page.locator('[data-do=setup-back].primary').click();
  await click('start');
  await click('pass');
  await click('pass');
  await expect(page.locator('.matchClocks.spent')).toHaveCount(1);
  const time = await page.locator('#clock1').textContent();
  await expect(page.locator('#sum2')).toHaveText('3,5', { timeout: 15000 });
  expect(await page.locator('#clock1').textContent()).toBe(time);
  await click('resume');
  await expect(page.locator('.scorePlate')).toHaveCount(0);
  await expect(page.locator('.matchClocks:not(.spent)')).toHaveCount(1);
  const motion = () => page.evaluate(() => JSON.parse((window as any).render_game_to_text()));
  await expect.poll(async () => (await motion()).tableMoving).toBe(false);
  expect((await motion()).pitch).toBe(29);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await click('pass');
  await click('pass');
  expect(await motion()).toMatchObject({ tableMoving: false, pitch: 9 });
  await expect(page.locator('#sum2')).toHaveText('3,5');
  await click('accept');
  const decision = page.getByRole('dialog', { name: 'Завершить подсчёт?' });
  await expect(decision.locator('.finalPair span')).toHaveText(['0', '3,5']);
  await expect(decision.locator('[data-do=close]')).toBeFocused();
  await decision.locator('[data-do=close]').click();
  await expect(page.locator('.scorePlate')).toHaveCount(1);
  await click('accept');
  await click('finish');
  await expect(page.locator('.scorePlate small')).toHaveText('Победа белых · +3,5');
  expect(await motion()).toMatchObject({ tableMoving: false, pitch: 16 });
  await expect(page.locator('#sum1')).toHaveText('0');
  await expect(page.locator('#sum2')).toHaveText('3,5');
});

test('School pages and room validation stay on their own surfaces', async ({ page }) => {
  test.setTimeout(90000);
  // Same software WebGL budget as the other 3D stations in table.spec.ts.
  const click = (action: string) =>
    page
      .locator('[data-do="' + action + '"]')
      .last()
      .click({ timeout: 18_000 });
  await page.goto('/apps/shio-go/');
  await click('rules');
  const sheet = page.locator('#sheet');
  await expect(sheet).toHaveAttribute('data-station', 'book');
  await expect(sheet.locator('.chapter .diagram')).toHaveCount(11);
  await expect(sheet).toHaveAttribute('data-school', '');
  await expect(sheet.locator('.studyTile')).toHaveCount(11);
  await click('manual');
  await expect(sheet.locator('.manual')).toContainText('Ко и самоубийство');
  await expect(sheet).not.toHaveAttribute('data-turning', '', { timeout: 10000 });
  await expect(sheet.locator('header h2')).toHaveCount(1);
  await expect(sheet.locator('header h2')).toHaveCSS('opacity', '1');
  await click('index-course');
  await click('lesson:0');
  const leaf = sheet.locator('.exercise.recordLeaf');
  await expect(leaf).toHaveCSS('opacity', '1');
  // A fade on the paper itself exposes the dark spine between chapters.
  expect(
    await leaf.evaluate((el) =>
      el
        .getAnimations()
        .some((a) =>
          (a.effect as KeyframeEffect)
            ?.getKeyframes()
            .some((f) => (f.opacity != null && Number(f.opacity) < 1) || (f.translate != null && f.translate !== 'none')),
        ),
    ),
  ).toBe(false);
  await page.locator('#problem').click();
  await expect(page.locator('#response')).toContainText('Теперь ход белых');
  await click('index-course');
  await expect(sheet.locator('progress')).toHaveAttribute('value', '1');
  await click('lesson:1');
  const puzzle = page.locator('#problem');
  const sockets = () =>
    sheet.locator('#problem, .exercise button').evaluateAll((nodes) =>
      nodes.map((node) => {
        const el = node as HTMLElement;
        return [el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight];
      }),
    );
  const fixed = await sockets();
  expect(fixed).toHaveLength(4);
  await click('clue');
  await expect(page.locator('#response')).toContainText('D3');
  expect(await sockets()).toEqual(fixed);
  const box = (await puzzle.boundingBox())!;
  // Aim at the next intersection to the right of the centre on the raised surface.
  await page.mouse.click(box.x + box.width * 0.65, box.y + box.height * 0.47);
  await expect(page.locator('#response')).toContainText('Захват!');
  expect(await sockets()).toEqual(fixed);
  await click('index-course');
  await expect(sheet.locator('progress')).toHaveAttribute('value', '2');
  await click('close');
  await click('online');
  const panel = page.locator('#tray[data-match=online] #matchCase');
  await expect(panel).toHaveAttribute('data-room', 'lobby');
  await expect(sheet).not.toBeVisible();
  await click('set:size:19');
  await expect(panel.locator('[data-do="set:size:19"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#code').fill('FFF');
  await page.locator('#code').press('Enter');
  await expect(panel.locator('[role=alert]')).toContainText('8 символов');
  await page.locator('#code').fill('ABCDEF01');
  await expect(panel.locator('[role=alert]')).toBeEmpty();
  await click('case-back');
  await expect(page.locator('#tray .menu')).toBeVisible();
  await expect(sheet).not.toBeVisible();
});
