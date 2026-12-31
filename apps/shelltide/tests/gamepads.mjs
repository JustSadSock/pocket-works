import { chromium, webkit } from 'playwright'
import assert from 'node:assert/strict'

const url = process.env.TIDE_URL || 'http://127.0.0.1:39295/apps/shelltide/'
for (const engine of [webkit, chromium]) {
  const browser = await engine.launch({ args: engine === webkit ? [] : ['--enable-unsafe-swiftshader'] })
  try {
    const page = await browser.newPage({serviceWorkers:'block',viewport:{width:1104,height:620}})
    await page.addInitScript(() => {
      window.devices = [0,1].map(index => ({
        index,connected:true,axes:[0,0],buttons:Array.from({length:16},()=>({pressed:false}))
      }))
      Object.defineProperty(navigator,'getGamepads',{value:()=>window.devices})
    })
    await page.goto(url)
    await page.click('#primary-action')
    await page.click('#skip')
    await page.waitForFunction(()=>window.__AI_TEST_STATE__.pads===2)
    const report = await page.evaluate(() => {
      const [one,two] = window.devices
      one.axes[1] = -.85
      two.buttons[12].pressed = true
      window.advanceTime(550)
      for (const device of window.devices) device.buttons[0].pressed = true
      window.advanceTime(500)
      const {sailing,players} = window.__AI_TEST_STATE__.state
      const airborne = players.every(p=>p.y>.3 && p.z < -1)
      const stages = []
      for (const connected of [false,true]) {
        two.connected = connected
        window.advanceTime(120)
        const {mode,pads} = window.__AI_TEST_STATE__
        stages.push([mode,pads])
      }
      for (const device of window.devices) {
        device.axes[1] = 0
        device.buttons[12].pressed = device.buttons[0].pressed = false
      }
      window.advanceTime(100)
      one.buttons[0].pressed = true
      window.advanceTime(50)
      return {sailing,airborne,stages,resumed:window.__AI_TEST_STATE__.mode}
    })
    assert.deepEqual(report,{sailing:true,airborne:true,stages:[['pause',1],['pause',2]],resumed:'roam'})
    console.log(engine.name(),'passed disconnect and resume in midair')
  } finally {
    await browser.close()
  }
}
