import { test, expect } from '@playwright/test';
import { create } from '../rules.js';
// Exercise the private handoff with actual touch input and reduced motion.
// The visual and exploratory workflows cover animated transitions.
// Full handoff, vault and casino paths include a reload or 13+ actions with WebGL
// video capture. Budget the whole trip separately from the 7s limit per touch.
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
  test.setTimeout(90000);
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
test('Inspect a four-card bank, spin the middle reel and pass', async ({ page }) => {
  test.setTimeout(90000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const g = create(3, 3, [6, 4, 1]);
  // Move four actual flowers into the pot without duplicating any cards.
  for (const id of [0, 1, 2, 3]) {
    const pool = [g.deck, g.market, ...g.players.map((q) => q.hand)].find((a) => a.includes(id))!;
    pool.splice(pool.indexOf(id), 1);
    if (pool !== g.deck) pool.push(g.deck.pop()!);
  }
  Object.assign(g, { pot: [0, 1, 2, 3], lastSize: 4, bank: 18, owner: 2 });
  g.players[0].score = 10;
  await page.addInitScript(
    (game) => localStorage.setItem('pocket-works:piko', JSON.stringify({ g: game, count: 3, humans: 3 })),
    g
  );
  const button = (a: string) => page.locator('[data-action="' + a + '"]').first();
  const read = () => page.evaluate(() => JSON.parse((window as any).render_game_to_text()));
  await page.goto('/apps/piko/');
  await button('resume').tap();
  await button('play').tap();
  await expect(page.locator('[data-action="inspect"]')).toHaveCount(4);
  await button('inspect').tap();
  expect((await read()).screen).toBe('inspect');
  await button('play').tap();
  await page.locator('[data-action^="market"]').first().tap();
  expect((await read()).game.market).toHaveLength(2);
  await button('shop').tap();
  await button('tier1').tap();
  await button('help').tap();
  expect((await read()).notebook).toBe('odds');
  await button('chapter1').tap();
  expect((await read()).notebook).toBe('power0');
  await button('return').tap();
  expect((await read()).game.casino.selected).toBe(1);
  await button('spin').tap();
  await button('collect').tap();
  const outcome = (await read()).game.spin;
  expect(outcome.tier).toBe(1);
  await button('end').tap();
  const state = await read();
  expect(state.game.passed).toEqual([0]);
  expect(state.game.scores[0]).toBe(outcome.result === 0 ? '8' : '2');
  expect(state.screen).toBe('pass');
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

test('A private safe accepts a card before drawing, survives reload and swaps in place', async ({ page }) => {
  test.setTimeout(90000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const g = create(2, 2, [6, 1]);
  const [first, second] = g.players[0].hand;
  await page.addInitScript((game) => {
    if (!localStorage.getItem('pocket-works:piko'))
      localStorage.setItem('pocket-works:piko', JSON.stringify({ g: game, count: 2, humans: 2 }));
  }, g);
  const tap = (cmd: string) =>
    page
      .locator('[data-action="' + cmd + '"]')
      .first()
      .tap();
  const count = (n: number) => expect(page.locator('[data-action^="pick"]')).toHaveCount(n);
  const stored = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem('pocket-works:piko')!).g.players[0].safe);
  await page.goto('/apps/piko/');
  await tap('resume');
  await tap('play');
  await tap('vault');
  await tap('help');
  expect(JSON.parse(await page.evaluate(() => (window as any).render_game_to_text())).notebook).toBe('safe');
  await tap('return');
  await tap('store' + first);
  await count(5);
  expect(await stored()).toBe(first);
  await page.reload();
  await tap('resume');
  await expect(page.locator('[data-action="vault"]')).toHaveCount(0);
  await tap('play');
  await tap('vault');
  await tap('store' + second);
  await count(5);
  expect(await stored()).toBe(second);
  await tap('deck');
  await count(7);
  await tap('vault');
  await tap('withdraw');
  expect(await stored()).toBeNull();
  await count(8);
  expect(errors).toEqual([]);
});

test('Casino lets a sleeping seat cast and wager coins without revealing the next hand', async ({ page }) => {
  // Allow for the full sequence of recorded inputs on a software renderer.
  test.setTimeout(150000);
  const g = create(3, 3, [6, 2, 4]);
  g.drawn = true;
  g.bank = 4;
  g.players[0].score = 27;
  g.owner = 1;
  g.pot = g.deck.splice(-2);
  await page.addInitScript(
    (g) => localStorage.setItem('pocket-works:piko', JSON.stringify({ g, count: 3, humans: 3 })),
    g
  );
  // Wait for the moving 3D target to settle. Capturing software WebGL on
  // the mobile runner can take over seven seconds for one touch round trip.
  const tap = (name: string) =>
    page
      .locator('[data-action="' + name + '"]')
      .first()
      .tap({ timeout: 12000 });
  const read = () => page.evaluate(() => JSON.parse((window as any).render_game_to_text()));
  await page.goto('/apps/piko/');
  await tap('resume');
  await tap('play');
  await tap('end');
  await tap('dreamFish0');
  // The application can show and dismiss a bite before the touchscreen
  // command returns over a slow connection. Watch the visible cue first.
  await page.evaluate(() => {
    const controls = document.querySelector('[data-ui]')!;
    const observer = new MutationObserver(() => {
      const hook = controls.querySelector<HTMLButtonElement>('[data-piece="cast"][data-action="hook"]');
      if (hook?.getAttribute('aria-label') !== 'Подсечь!') return;
      observer.disconnect();
      hook.click();
    });
    observer.observe(controls, { childList: true });
  });
  await tap('cast');
  await page.waitForFunction(
    () => JSON.parse((window as any).render_game_to_text()).game.casino.catches === 1,
    undefined,
    { timeout: 7000 }
  );
  const state = await read();
  expect(state.camera.yaw).toBeCloseTo(Math.PI, 1);
  const fishing = state.game.casino;
  expect(['fish', 'pearl', 'card', 'coin']).toContain(fishing.catch.kind);
  expect(fishing.catchReward).toMatchObject({
    fish: fishing.catch.kind === 'coin' ? fishing.catch.amount : 0,
    pearls: fishing.catch.kind === 'pearl' ? 1 : 0,
    gifts: fishing.catch.kind === 'card' ? [fishing.catch.key] : [],
  });
  expect(fishing.catches).toBe(1);
  expect(fishing.goal.coin).toBeGreaterThan(0);
  expect(fishing.goal.card).toBeGreaterThan(0);
  expect(
    fishing.catchReward.fish + fishing.catchReward.pearls + fishing.catchReward.gifts.length
  ).toBeLessThanOrEqual(2);

  await tap('bets');
  await tap('guess1');
  await tap('stake10');
  expect((await read()).game.casino.stake).toBe(10);
  await tap('help');
  expect((await read()).notebook).toBe('bets');
  await tap('return');
  expect((await read()).game.casino.stake).toBe(10);
  expect((await read()).game.scores[0]).toBe('13,5');
  await tap('stakeLess');
  expect((await read()).game.casino.stake).toBe(9);
  await tap('stakeMore');
  expect((await read()).game.casino.stake).toBe(10);
  await tap('stake2');
  expect((await read()).game.scores[0]).toBe('13,5');
  await tap('placeBet');
  expect((await read()).game.scores[0]).toBe('11,5');
  expect((await read()).game.casino.odds).toBe(1.5);
  expect((await read()).game.casino.stake).toBe(2);
  await expect(page.locator('[data-action="placeBet"]')).toHaveCount(0);
  expect((await read()).game.casino.bet).toBe(1);
  await tap('exitCasino');
  expect((await read()).screen).toBe('pass');
  expect((await read()).game.hand).toEqual([]);
});

// Regression for the rails that used to be batched into the first lens.
// Exercise real Three geometry and real vector printing in the browser.
test('Cabinet rails and parked reels stay fixed while lamps change brightness', async ({ page }) => {
  await page.goto('/apps/piko/');
  const report = await page.evaluate(async () => {
    const { solid, dispose } = await import(new URL('./studio.js', location.href).href);
    const { driveCabinet } = await import(new URL('./reels.js', location.href).href);
    const metrics = [];
    for (const type of [0, 1, 2, 3]) {
      const o = { id: 'test', kind: 'casino', tier: Math.min(type, 2), kiosk: type === 3 };
      const mesh = solid(o);
      const actor = { ...o, mesh };
      const { bulbs, wheels } = mesh.userData.casino;
      const frames = new Set(),
        angles = new Set(),
        lights = new Set();
      let extent = 0;
      for (let ms = 0; ms < 2600; ms += 51) {
        driveCabinet(actor, ms, false, null);
        mesh.updateMatrixWorld();
        const fixed = [];
        for (const bulb of bulbs) {
          bulb.traverse((part: any) => {
            if (!part.geometry) return;
            part.geometry.computeBoundingSphere();
            extent = Math.max(extent, part.geometry.boundingSphere.radius);
            fixed.push(part.matrixWorld.elements);
          });
        }
        frames.add(JSON.stringify(fixed));
        angles.add(wheels.map((v: any) => v.wheel.rotation.x).join());
        lights.add(bulbs[0].children[0].material.emissive.r);
      }
      metrics.push([extent < 3, frames.size === 1, angles.size === 1, lights.size > 1]);
      dispose(mesh);
    }
    return metrics;
  });
  expect(report).toEqual(Array(4).fill([true, true, true, true]));
});
