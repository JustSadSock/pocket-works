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

test('Canvas fallback shadow extends beyond the canvas and turns away from the lamp', async ({ page }) => {
  await page.goto('/apps/shio-go/');
  const click = (a: string) =>
    page
      .locator('[data-do="' + a + '"]')
      .first()
      .click();
  await click('local');
  await click('start');
  await click('settings');
  if ((await page.locator('[data-do="toggle:three"]').getAttribute('aria-checked')) === 'true')
    await click('toggle:three');
  await expect(page.locator('#scene3d')).toHaveCount(0);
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
  await page.addInitScript(() => {
    const proto = HTMLCanvasElement.prototype;
    proto.getContext = new Proxy(proto.getContext, {
      apply(target, self, args) {
        return args[0] === 'webgl2' ? null : Reflect.apply(target, self, args);
      },
    });
  });
  await page.goto('/apps/shio-go/');
  const click = (action: string) =>
    page
      .locator('[data-do="' + action + '"]')
      .first()
      .click();
  await click('local');
  await click('start');
  await click('settings');
  await expect(page.locator('#scene3d')).toHaveCount(0);
  await click('studio');
  await expect(page.locator('#studio p')).toContainText('WebGL 2');
  await page.locator('#studio button').first().click();
  await expect(page.locator('#studio')).toHaveCount(0);
  await click('close');
  await page.locator('#goban').click();
  await click('place');
  await expect(page.locator('[data-do=undo]')).toBeEnabled();
});

test('19×19 keeps the selected intersection through zoom and reset', async ({ page }) => {
  test.setTimeout(90000);
  await page.goto('/apps/shio-go/');
  const click = (key: string) =>
    page
      .locator('[data-do="' + key + '"]')
      .first()
      .click();
  for (const key of ['local', 'set:size:19', 'start']) await click(key);
  const board = page.locator('#goban');
  const target = () =>
    board.evaluate((el: any) => {
      const rect = el.getBoundingClientRect(),
        p = el.view.point(8, 9);
      return { x: p.x + rect.x, y: p.y + rect.y, w: rect.width };
    });
  // Compare zoom bounds at a fixed pitch, after the introductory camera move.
  await page.waitForFunction(() => !(document.querySelector('#goban') as any)?.openingAt);
  const a = await target();
  // Mobile WebKit lacks a native wheel driver. Dispatch the same CSS-pixel
  // delta on each device and check projection, selection and reset together.
  await board.dispatchEvent('wheel', { clientX: a.x, clientY: a.y, deltaY: -250 });
  await expect.poll(async () => (await target()).w).toBeGreaterThan(a.w * 1.15);
  const b = await target();
  await page.mouse.click(b.x, b.y);
  await expect(page.locator('[data-do=place]')).toContainText('J10');
  await expect.poll(async () => (await target()).w).toBeCloseTo(a.w, 0);
  await click('place');
  await click('reset-view');
  await expect(page.locator('[data-do=undo]')).toBeEnabled();
});

test('Table and labels remain registered when the page grows and a dialog scrolls', async ({
  page,
  browserName,
}) => {
  test.setTimeout(90000);
  await page.goto('/apps/shio-go/');
  const action = (key: string) => page.locator('[data-do="' + key + '"]').first();
  // The first WebGL frame replaces CSS relief. Start measuring once the
  // active renderer is known and the initial layout has settled.
  await page.waitForFunction(
    () =>
      document.documentElement.classList.contains('glTable') ||
      document.querySelector('#toast')?.textContent?.includes('3D'),
    null,
    { timeout: 30000 },
  );
  const drift = async (key: string) =>
    action(key).evaluate(async (button) => {
      const table = document.querySelector('#felt')!;
      const offset = () => button.getBoundingClientRect().top - table.getBoundingClientRect().top;
      await document.fonts.ready;
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );
      await Promise.allSettled(button.getAnimations().map((animation) => animation.finished));
      const extra = document.createElement('div');
      extra.style.height = 'calc(100vh + 200px)';
      document.body.append(extra);
      const before = offset();
      window.scrollTo(0, 86);
      document.querySelector('#table')?.scrollTo(0, 60);
      await new Promise((resolve) => requestAnimationFrame(resolve));
      const delta = offset() - before;
      extra.remove();
      return delta;
    });
  // WebKit exposes projected rectangles as floats. At 400 CSS px a
  // one-ULP rounding difference across scroll offsets is 0.0000305 px.
  const stationary = async (key: string) => {
    const shift = await drift(key);
    if (browserName === 'webkit') expect(Math.abs(shift)).toBeLessThan(0.0001);
    else expect(shift).toBe(0);
  };
  await stationary('local');
  await action('local').click();
  await action('start').click();
  await page.waitForFunction(() => !(document.querySelector('#goban') as any)?.openingAt);
  await stationary('pass');
  await action('settings').click();
  await expect(page.locator('[data-field=mood] button')).toHaveCount(2);
  await action('set:mood:2').click();
  await expect(page.locator('html')).toHaveAttribute('data-mood', '2');
  await page.locator('#sheet').evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  await action('close').click();
  await expect(page.locator('#sheet')).not.toBeVisible();
  await stationary('pass');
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

test('Inspecting a position returns to the chosen pitch without placing a stone', async ({ page }) => {
  test.setTimeout(70000);
  await page.goto('/apps/shio-go/');
  const click = (id: string) =>
    page
      .locator('[data-do="' + id + '"]')
      .first()
      .click();
  await click('local');
  await click('start');
  await click('settings');
  await click('set:pitch:16');
  await click('close');
  await expect(page.locator('#sheet')).not.toBeVisible();
  const board = page.locator('#goban');
  const pos = () =>
    board.evaluate((el: any) => {
      const p = el.view.point(4, 6),
        r = el.getBoundingClientRect();
      return { x: p.x + r.left, y: p.y + r.top };
    });
  const pose = () => page.evaluate(() => JSON.parse((window as any).render_game_to_text()));
  await expect.poll(async () => (await pose()).pitch).toEqual(16);
  for (const motion of ['no-preference', 'reduce'] as const) {
    await page.emulateMedia({ reducedMotion: motion });
    const { x, y } = await pos();
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 77, y - 24);
    expect((await pose()).yaw).not.toBe(0);
    await page.mouse.up();
    await expect.poll(pose).toMatchObject({ yaw: 0, pitch: 16, ply: 0 });
    await expect.poll(async () => Math.abs((await pos()).x - x)).toBeLessThan(1);
    await expect(page.locator('[data-do=place]')).toHaveCount(0);
  }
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
  await click('finish');
  await expect(page.locator('.scorePlate small')).toContainText('Белые +3,5');
  await expect(page.locator('#sum1')).toHaveText('0');
  await expect(page.locator('#sum2')).toHaveText('3,5');
});

test('Go has an unlabelled tabletop and accessible changing inscriptions', async ({ page }) => {
  await page.goto('/apps/shio-go/');
  await expect(page).toHaveTitle('Go');
  const menu = page.getByRole('group', { name: 'Главное меню' });
  await expect(menu).toBeVisible();
  await expect(menu.locator('h1')).toHaveCount(0);
  await menu.getByRole('button', { name: 'Вдвоём' }).click();
  await page.locator('[data-do=start]').first().click();
  await expect(page.getByRole('button', { name: 'Пас', exact: true })).toBeVisible();
  await page.locator('#goban').click();
  await expect(page.getByRole('button', { name: /Поставить/ })).toBeEnabled();
  await page.locator('[data-do=clear]').click();
  await page.locator('[data-do=pass]').click();
  await expect(page.getByRole('button', { name: 'Пас и подсчёт' })).toBeVisible();
  await page.locator('[data-do=pass]').click();
  await expect(page.getByRole('button', { name: 'Принять счёт' })).toBeEnabled();
  await page.locator('[data-do=resume]').click();
  await expect(page.locator('.scorePlate')).toHaveCount(0);
});

test('Inlays persist and the score moves between the table and the compact layout', async ({ page }) => {
  test.setTimeout(90000);
  // Exercise the material change at native screen density, then resize
  // just the scored position to check both layouts on every browser.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/apps/shio-go/');
  const click = (id: string) =>
    page
      .locator('[data-do="' + id + '"]')
      .first()
      .click({ timeout: 20000 });
  await page.waitForFunction(
    () =>
      document.documentElement.classList.contains('glTable') ||
      document.querySelector('#toast')?.textContent?.includes('3D'),
    null,
    { timeout: 30000 },
  );
  const live = await page.locator('html').evaluate((el) => el.classList.contains('glTable'));
  if (live) {
    await click('settings');
    await expect(page.locator('[data-field=fittings] button')).toHaveCount(3);
    await click('set:theme:1');
    await click('set:fittings:1');
    await click('set:fittings:2');
    await click('close');
    await page.reload();
    await page.waitForSelector('html.glTable');
    await expect(page.locator('#tray [data-do=bot]')).toHaveCSS('outline-color', 'rgba(0, 0, 0, 0)');
    await click('settings');
    await expect(page.locator('[data-do="set:fittings:2"]')).toHaveClass(/\bon\b/);
    await click('close');
  }
  await click('local');
  await click('start');
  await click('pass');
  await click('pass');
  const plate = page.locator('.scorePlate');
  await page.setViewportSize({ width: 960, height: 600 });
  if (live) {
    await expect(plate).toHaveClass(/onTable/);
    await expect
      .poll(() =>
        page.locator('#goban').evaluate((el: any) => {
          const s = el.scoreLayout,
            [left, right] = el.cupLayout ?? [];
          return (
            !!s &&
            s.z < left.cz - left.r &&
            Math.abs(s.x - (left.cx + right.cx) / 2) < 0.001 &&
            s.white === document.querySelector('#sum2')?.textContent
          );
        }),
      )
      .toBe(true);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(plate).not.toHaveClass(/onTable/);
  await expect(plate).toBeVisible();
  await expect(page.locator('#sum2')).toBeInViewport();
  await click('resume');
  await expect(plate).toHaveCount(0);
});

test('Moving to the settings and back preserves a pending point', async ({ page }) => {
  test.setTimeout(90000);
  await page.goto('/apps/shio-go/');
  const click = (key: string) =>
    page
      .locator('[data-do="' + key + '"]')
      .first()
      .click();
  const panel = page.locator('#sheet');
  await click('local');
  await click('start');
  await page.locator('#goban').click();
  const pending = page.locator('[data-do=place]');
  const name = await pending.innerText();
  await click('settings');
  await expect(panel).toHaveAttribute('data-station', 'case');
  // Native hit targets follow the board's camera, including its perspective
  // divide. A screen-space panel at a similar angle fails this check.
  if (await page.locator('html.glTable').count()) {
    await expect(panel).toHaveAttribute('data-solid', 'true');
    const mismatch = await panel.evaluate((el) => {
      const board: any = document.querySelector('#goban');
      const lens = board.view;
      const m = new DOMMatrix(getComputedStyle(el).transform);
      // CSSOM rounds the tiny w coefficient to seven decimal places.
      // The x coefficient stores that slope times the principal point.
      const rect = board.getBoundingClientRect();
      const shift = parseFloat(getComputedStyle(document.getElementById('root')!).translate) || 0;
      const cx = rect.left - shift + rect.width / 2;
      return Math.abs((m.m21 * lens.focal) / (cx * m.m11) + lens.sinPitch);
    });
    expect(mismatch).toBeLessThan(0.0001);
  }
  await click('tab:audio');
  await expect(page.getByRole('tabpanel')).toHaveAttribute('id', 'pane-audio');
  await click('tab:game');
  await click('toggle:intro');
  await click('close');
  await expect(panel).not.toHaveAttribute('open', '');
  // A returning camera must not start a second screen-space exit.
  expect(await panel.evaluate((el) => getComputedStyle(el).display)).toBe('none');
  await expect(panel).not.toBeVisible();
  await expect(pending).toHaveText(name);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await click('settings');
  await page.keyboard.press('Escape');
  await expect(panel).not.toBeVisible();
  await expect(pending).toHaveText(name);
  await click('place');
  await expect(page.locator('[data-do=undo]')).toBeEnabled();
});
