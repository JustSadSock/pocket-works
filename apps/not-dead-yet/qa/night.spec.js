import { test, expect } from '@playwright/test'
// Wait for the interaction and animation even when WebGL is software-rendered.
test.describe.configure({ timeout: 90000 })
test.use({ actionTimeout: 20000 })
const path = '/apps/not-dead-yet/?qa=1'
async function begin(page) {
  await page.goto(path)
  await page.locator('#start').click()
  await expect(page.locator('#hud')).toBeVisible()
}
test('new night, live interaction, save, body and restored state', async ({ page }) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await begin(page)
  await page.keyboard.down('w')
  await page.waitForFunction(() => {
    const g = window.__night.game
    return g.p.z < -0.85 && g.target() === g.world.current.door[0]
  })
  await page.keyboard.up('w')
  await page.keyboard.press('e')
  await page.waitForFunction(() => window.__night.game.world.current.door[0].open)
  await page.waitForFunction(() => window.__night.game.world.current.door[0].t > 0.8)
  await page.keyboard.press('i')
  await expect(page.locator('[data-slot]')).toHaveCount(12)
  await page.locator('[data-slot="4"]').click()
  await expect(page.locator('#panel h2')).toHaveText('Сердце')
  await page.locator('#guns').click()
  await page.locator('#gun4').click()
  await page.reload()
  await expect(page.locator('#start')).toHaveText('Продолжить')
  await page.locator('#start').click()
  expect(await page.evaluate(() => window.__night.game.p.arms.index)).toBe(4)
  expect(errors).toEqual([])
})
test('pause, release mouse and return to the room', async ({ page, isMobile }, info) => {
  await begin(page)
  if (isMobile) {
    await page.locator('#pause').tap()
  } else {
    await expect(page.locator('#shortcuts')).toBeVisible()
    await expect(page.locator('#pause')).toBeHidden()
    await page.keyboard.press('p')
  }
  await expect(page.locator('#pauseOverlay')).toBeVisible()
  await page.waitForFunction(() => !document.pointerLockElement)
  await info.attach('pause', { body: await page.screenshot(), contentType: 'image/png' })
  await page.locator('#resume').click()
  await expect(page.locator('#hud')).toBeVisible()
  if (!isMobile) {
    await expect(page.locator('#shortcuts')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.locator('#pauseOverlay')).toBeVisible()
  }
})
test('unseen memory mutates only after combat and loss of sight', async ({ page }) => {
  await begin(page)
  const result = await page.evaluate(() => {
    const { world: w, p, position, foes } = window.__night.game
    let r = w.current,
      d = r.door[0]
    const drop = window.__night.game.loot.drop(r, { x: 0, z: -1 }, 'body')
    w.interact(d)
    for (let i = 0; i < 30; i++) w.tick(0.016)
    p.z = -4
    p.yaw = Math.PI
    p.pitch = 0
    position()
    w.tick(0.016)
    p.time += 6
    w.tick(0.016)
    const observed = p.shifts
    p.yaw = 0
    position()
    const e = foes.spawn(0, 0, 0)
    p.time += 7
    w.tick(0.016)
    const protectedCount = p.shifts
    foes.hit(e, 900)
    p.time += 1
    w.tick(0.016)
    return [
      observed,
      protectedCount,
      p.shifts,
      w.rooms.get(r.id).epoch,
      w.current.id,
      w.rooms.get(r.id).m.drops.some((item) => item.id === drop.id),
    ]
  })
  expect(result).toEqual([0, 0, 1, 1, '0,-1', true])
})
test('death and a second boss kill lead to distinct results', async ({ page }) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await begin(page)
  await page.evaluate(() => {
    window.__night.game.p.hp = 0
  })
  await expect(page.locator('#panel h2')).toHaveText('Квартира осталась')
  await page.locator('#fresh').click()
  await page.evaluate(() => {
    const g = window.__night.game
    g.p.bosses = 1
    g.foes.hit(g.foes.spawn(9, 0, -1), 1000)
    const clock = g.foes.list.find((e) => e.type === 9)
    if (clock.phase !== 'rewind' || g.p.bosses !== 1 || !g.foes.save().find((e) => e.rewound))
      throw Error('The clock must wind back once before dawn')
  })
  await page.waitForFunction(() =>
    window.__night.game.foes.list.some((e) => e.rewound && e.phase !== 'rewind'),
  )
  await page.evaluate(() => {
    const g = window.__night.game
    g.foes.hit(
      g.foes.list.find((e) => e.rewound),
      1000,
    )
  })
  await expect(page.locator('#panel h2')).toHaveText('За окном рассвет')
  await page.locator('#home').click()
  await page.locator('#archive').click()
  await expect(page.locator('#kit5')).toBeVisible()
  await page.locator('#kit5').click()
  await page.locator('#home').click()
  await page.locator('#start').click()
  await page.waitForFunction(() => window.__night.game.p.time > 0.11)
  expect(await page.evaluate(() => window.__night.game.p.arms.index)).toBe(5)
  expect(errors).toEqual([])
})

test('pick up physical loot without stopping the game or replacing an occupied socket', async ({
  page,
}, info) => {
  await begin(page)
  const before = await page.evaluate(() => {
    const { p, world, loot, position } = window.__night.game
    p.pitch = -0.68
    position()
    loot.drop(world.current, { x: 0, z: -1.12 }, 'body', { kind: 'body', id: 'memory' })
    loot.tick()
    return [p.bag.length, world.current.m.drops.length, loot.target().name]
  })
  expect(before).toEqual([0, 1, 'Фиксатор'])
  await expect(page.locator('#near')).toContainText('Фиксатор')
  await info.attach('find', { body: await page.screenshot(), contentType: 'image/png' })
  await page.keyboard.press('e')
  const after = await page.evaluate(() => {
    const { p, world, loot } = window.__night.game
    for (const [kind, id] of [
      ['part', 'choke'],
      ['body', 'erase'],
      ['part', 'torch'],
    ]) {
      loot.drop(world.current, p, kind, { kind, id })
      p.time += 0.6
      loot.tick()
    }
    return [p.body[2], p.bag, p.arms.mods, p.parts, p.loot, world.current.m.drops.length]
  })
  expect(after).toEqual(['memory', ['memory', 'erase'], ['choke'], ['choke', 'torch'], 4, 0])
  await expect(page.locator('#panel')).toBeHidden()
  await page.keyboard.press('i')
  await page.locator('#parttorch').click()
  expect(await page.evaluate(() => window.__night.game.p.arms.mods)).toEqual(['torch'])
  await page.locator('#body').click()
  await page.locator('[data-slot="2"]').click()
  await page.locator('#grafterase').click()
  await page.reload()
  await page.locator('#start').click()
  expect(
    await page.evaluate(() => {
      const { p } = window.__night.game
      return [p.body[2], p.arms.mods, p.bag.length, p.parts.length, p.loot]
    }),
  ).toEqual(['erase', ['torch'], 2, 2, 4])
})
test('shove, aim, fire and return to hip position', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 844, height: 390 })
  await begin(page)
  if (isMobile) await page.tap('#aim')
  else {
    await expect(page.locator('#shortcuts')).toBeVisible()
    const view = await page.evaluate(() => {
      const { p } = window.__night.game
      const move = (x, y) =>
        document.dispatchEvent(
          new PointerEvent('pointermove', {
            pointerType: 'mouse',
            movementX: x,
            movementY: y,
            button: -1,
          }),
        )
      move(-228, -533)
      const captured = [p.yaw, p.pitch]
      move(12, 0)
      const moved = p.yaw
      move(-12, 0)
      move(-228, -533)
      return { captured, moved, repeated: [p.yaw, p.pitch] }
    })
    expect(view.captured).toEqual([0, -0.085])
    expect(view.moved).toBeLessThan(0)
    expect(view.repeated).toEqual(view.captured)
    await page.mouse.down({ button: 'right' })
  }
  await page.waitForFunction(() => window.__night.game.p.aim > 0.9)
  if (isMobile) await page.tap('#fire')
  else {
    // Keep aim fixed while pressing both physical buttons.
    await page.mouse.down({ button: 'left' })
    await page.mouse.up({ button: 'left' })
  }
  await page.waitForFunction(() => window.__night.game.p.arms.mag[0] < 10)
  expect(await page.evaluate(() => window.__night.game.p.aim)).toBeGreaterThan(0.85)
  if (isMobile) await page.tap('#aim')
  else await page.mouse.up({ button: 'right' })
  await page.waitForFunction(() => window.__night.game.p.aim < 0.05)
  await page.evaluate(() => {
    const { p, position } = window.__night.game
    p.z = -1.48
    position()
    if (window.__night.game.target()?.kind !== 'door') {
      throw new Error('Lost the target after firing at yaw ' + p.yaw + ' pitch ' + p.pitch)
    }
  })
  if (isMobile) await page.tap('#shove')
  else await page.keyboard.press('v')
  await page.waitForFunction(() => window.__night.game.world.current.door[0].open)
  await expect(page.locator('#text')).toBeEmpty()
  if (isMobile) {
    await page.tap('#next')
    await expect(page.locator('#fire')).toHaveAttribute('aria-label', 'Рубить')
    await expect(page.locator('#aim')).toBeHidden()
    await expect(page.locator('#reload')).toBeHidden()
  }
})

test('a TV can lure a chair and all projectile materials render alongside enemies', async ({ page }) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await begin(page)
  const result = await page.evaluate(() => {
    const { game: g, fx } = window.__night
    const { p, foes, world } = g
    const tv = world.current.items.find((o) => o.kind === 'tv')
    const chair = foes.spawn(4, 0, 0.5)
    p.x = tv.x + 0.11
    p.z = tv.z + 1.05
    p.yaw = Math.atan2(0.11, 1.05)
    p.pitch = Math.atan2(tv.y - 1.54, 1.056)
    g.position()
    g.action('use')
    const heard = chair.awake && !!chair.lastNoise && tv.on
    p.x = 0
    p.z = 0.64
    p.yaw = 0
    p.pitch = -0.12
    g.position()
    for (const [i, type] of [3, 5, 9].entries()) {
      const e = foes.spawn(type, (i - 1) * 0.87, -1.5)
      e.phase = 'wind'
      e.attack = 'spit'
      e.timer = 0.001
      e.duration = 0.5
      e.aim = 0
    }
    foes.tick(1 / 60)
    const volleys = foes.list.filter((e) => e.phase === 'recover').length
    fx.draw(g, false, p.time)
    return { heard, volleys }
  })
  expect(result).toEqual({ heard: true, volleys: 3 })
  expect(errors).toEqual([])
})
