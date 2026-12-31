// Run with the same TIDE_URL as gamepads.mjs. This uses the real title
// scene and native focus changes, including the shell's diagnostics panel.
import assert from 'node:assert/strict'
import {chromium,webkit} from 'playwright'

const url=process.env.TIDE_URL||'http://127.0.0.1:39295/apps/shelltide/'
for(const engine of [chromium,webkit]){
  const b=await engine.launch({args:engine===chromium?['--enable-unsafe-swiftshader']:[]})
  try{
    const p=await b.newPage({viewport:{width:1366,height:768},serviceWorkers:'block',reducedMotion:'reduce'})
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if(/WebGL.*INVALID|shader error/i.test(m.text()))errors.push(m.text())})
    await p.goto(url)
    const press=key=>p.keyboard.press(key)
    const focus=()=>p.evaluate(()=>document.activeElement.id)
    const state=()=>p.evaluate(()=>window.__AI_TEST_STATE__)
    await p.waitForSelector('#primary-action:enabled')
    await p.locator('#title img').evaluate(el=>el.decode())
    await p.waitForTimeout(350)
    const initial=await state()
    await p.waitForTimeout(200)
    assert.equal((await state()).render.frame,initial.render.frame,'still when motion is reduced')

    await press('ArrowDown')
    assert.equal(await focus(),'trials')
    await press('Enter')
    assert.equal((await state()).mode,'trials')
    await press('Tab')
    assert(await p.locator('#paper button:focus').count())
    await press('Escape')
    assert.equal(await focus(),'trials')
    await press('ArrowDown')
    assert.equal(await focus(),'setup')
    await press('Enter')
    assert.equal((await state()).mode,'settings')
    await press('Escape')
    assert.equal(await focus(),'setup')

    await p.click('#workshop')
    await p.waitForSelector('.workshop-mode.is-open')
    await press('ArrowDown')
    await press('Enter')
    assert.equal((await state()).mode,'home')
    await press('Escape')
    await p.waitForSelector('#game:not([inert])')
    assert.equal(await focus(),'workshop')

    for(const [width,height] of [[844,390],[393,851],[1024,768],[1366,768]]){
      await p.setViewportSize({width,height})
      await p.waitForFunction(()=>{const sea=document.querySelector('#sea');return Math.abs(sea.width/sea.height-innerWidth/innerHeight)<.01})
      assert.equal((await state()).render.textures,initial.render.textures,'stable texture count')
      const visible=await p.locator('#home button:visible,#home a:visible').evaluateAll(list=>list.every(el=>{
        const r=el.getBoundingClientRect()
        return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&
          el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
      }))
      assert(visible,'all choices accessible at '+width)
    }
    await p.click('#primary-action')
    await p.click('#skip')
    await p.click('#pause')
    await p.getByRole('button',{name:'Главное меню',exact:true}).click()
    assert.equal((await state()).mode,'home')
    assert(await p.locator('#chapters').isVisible())
    assert.equal(await p.locator('#primary-action span').textContent(),'Продолжить')
    await p.reload()
    await p.click('#primary-action')
    await p.waitForFunction(()=>window.__AI_TEST_STATE__.mode==='roam')
    assert.deepEqual(errors,[])
    console.log(engine.name(),'menu, focus, resize and resume OK')
  }finally{await b.close()}
}
