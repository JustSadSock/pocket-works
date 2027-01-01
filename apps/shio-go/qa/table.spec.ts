import { test, expect } from '@playwright/test';

// With software WebGL, the first click may include compiling the material
// shaders and a full camera move during test video capture.
test.use({ actionTimeout: 18_000 });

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
  const nav = page.locator('#sheet .studyTabs:not(.narrow)');
  const tab = nav.locator('[data-do=progress]');
  await expect(tab).toHaveAttribute('aria-pressed', 'true');
  const top = () => tab.evaluate((node) => node.offsetTop + node.parentElement!.offsetTop);
  const y = await top();
  await nav.locator('[data-do=train]').click();
  await expect(page.locator('.recordLeaf')).toBeVisible();
  expect(await top()).toBe(y);
  if (await page.locator('#sheet[data-solid]').count()) await expect(tab).toHaveCSS('opacity', '0');
  await nav.locator('[data-do=archive]').click();
  await expect(page.locator('.album')).toBeVisible();
  expect(await top()).toBe(y);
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
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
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
  expect(errors).toEqual([]);
});

test('19×19 keeps the selected intersection through zoom and reset', async ({ page }) => {
  test.setTimeout(90000);
  await page.goto('/apps/shio-go/');
  const click = (key: string) =>
    page
      .locator('[data-do="' + key + '"]')
      .first()
      .click();
  await click('local');
  await page.waitForFunction(() => {
    const tray = document.querySelector('#tray') as any;
    return !!tray?.querySelector('[data-do="set:size:19"]') && !tray.exchanging;
  });
  const side = await page.locator('#still').evaluate((el: any) => el.view.side);
  await click('set:size:19');
  await expect(page.locator('[data-do="set:size:19"]')).toHaveAttribute('aria-pressed', 'true');
  await page.waitForFunction(() => {
    const still = document.querySelector('#still') as any;
    return !still.ruling.active && still.ruling.half === 9;
  });
  expect(await page.locator('#still').evaluate((el: any) => el.view.side)).toBeCloseTo(side, 0);
  // Inspect the first paint in the click task, even on a software GPU.
  const first = await page.locator('[data-do=start]').evaluate((button: HTMLButtonElement) => {
    const ready = document.documentElement.classList.contains('glTable');
    const still = document.querySelector('#still') as any;
    const spacing = still.view.s / still.view.side;
    button.click();
    const game = document.querySelector('#goban') as any;
    return {
      ready,
      spacing,
      actual: game.view.s / game.view.side,
      joined: !!game.joined,
      snapshot: !!document.querySelector('.pastTable'),
      moving: game.openingAt != null,
      reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
    };
  });
  expect(first.spacing).toBeCloseTo(first.actual, 4);
  if (first.ready && !first.reduced) {
    expect(first).toMatchObject({ joined: true, snapshot: false, moving: true });
  }
  const board = page.locator('#goban');
  const target = () =>
    board.evaluate((el: any) => {
      const rect = el.getBoundingClientRect(),
        p = el.view.point(8, 9);
      return { x: p.x + rect.x, y: p.y + rect.y, w: rect.width };
    });
  // Compare zoom bounds at a fixed pitch, after the introductory camera move.
  await page.waitForFunction(() => !(document.querySelector('#goban') as any)?.openingAt);
  await expect(page.locator('#root')).not.toHaveClass(/arranging/);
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

test('Turn both sides of an archive leaf, cancel a drag and restore the recorded position', async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.goto('/apps/shio-go/');
  await page.locator('[data-do=archive]').first().waitFor();
  await page.evaluate(async () => {
    const go = await import('/apps/shio-go/go-engine.js');
    const archive = Array.from({ length: 5 }, (_, i) => {
      const g = go.createGame({ size: 9 });
      go.playMove(g, 2 + i, 4);
      go.passTurn(g);
      go.passTurn(g);
      go.finishScoring(g);
      return {
        id: 100 + i,
        date: Date.now() - i * 86400000,
        game: go.serializeGame(g, false),
        me: 0,
        fixed: false,
      };
    });
    localStorage.setItem('pocket-works:shio-go:state', JSON.stringify({ archive, opt: { music: 0 } }));
  });
  await page.reload();
  await page.locator('[data-do=archive]').first().click();
  const book = page.locator('.spread');
  const current = page.locator('.spread > .leaf canvas').first();
  await expect(current).toHaveAttribute('data-index', '0');
  await page.locator('.album footer button').last().hover();
  const count = Number(await book.getAttribute('data-pages'));
  const area = (await book.boundingBox())!;
  const x = area.x + area.width * 0.83,
    y = area.y + area.height * 0.58;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 25, y, { steps: 3 });
  await expect(page.locator('.leafMotion')).toHaveCount(1);
  if (count === 2) {
    const shift = await book.evaluate((s) => {
      const fixed = s.querySelector('.folioLeft') as HTMLElement;
      const page = s.querySelector(':scope > .leaf') as HTMLElement;
      return Math.abs(fixed.offsetWidth - page.offsetWidth) + Math.abs(fixed.offsetLeft - page.offsetLeft);
    });
    expect(shift).toBeLessThanOrEqual(1);
  }
  await page.mouse.up();
  await expect(current).toHaveAttribute('data-index', '0');
  await page.locator('.album footer button').last().click();
  await expect(current).toHaveAttribute('data-index', String(count));
  await expect(page.locator('.leafMotion')).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('.album footer button').first().click();
  await expect(current).toHaveAttribute('data-index', '0');
  await expect(page.locator('.leafMotion')).toHaveCount(0);
  await expect(page.locator('.spread [data-side]')).toHaveCount(count);
});

test('A long swipe on a narrow home table responds immediately to reversal', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/apps/shio-go/');
  await expect(page.locator('#table')).toBeVisible();
  const angle = () =>
    page.evaluate(() => {
      const yaw = JSON.parse((window as any).render_game_to_text()).yaw;
      return Math.abs(((yaw + 540) % 360) - 180);
    });
  await page.mouse.move(48, 287);
  await page.mouse.down();
  await page.mouse.move(339, 287);
  const edge = await angle();
  expect(edge).toBeGreaterThan(0);
  expect(edge).toBeLessThanOrEqual(5.51);
  await page.mouse.move(312, 287);
  expect(await angle()).toBeLessThan(edge);
  await page.mouse.up();
  await expect.poll(angle).toBe(0);
  await expect(page.locator('#sheet')).not.toBeVisible();
});
