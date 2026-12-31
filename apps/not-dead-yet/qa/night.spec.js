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
    return [observed, protectedCount, p.shifts, w.rooms.get(r.id).epoch, w.current.id]
  })
  expect(result).toEqual([0, 0, 1, 1, '0,-1'])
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
    const clock = g.foes.list.find(e => e.type === 9)
    if (clock.phase !== 'rewind' || g.p.bosses !== 1 || !g.foes.save().find(e => e.rewound))
      throw Error('The clock must wind back once before dawn')
  })
  await page.waitForFunction(() => window.__night.game.foes.list.some(e => e.rewound && e.phase !== 'rewind'))
  await page.evaluate(() => {
    const g = window.__night.game
    g.foes.hit(g.foes.list.find(e => e.rewound), 1000)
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
