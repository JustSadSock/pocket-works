// HUD regressions in the actual game. Set WK=1 to use WebKit.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {chromium,webkit} from 'playwright'

const wk=process.env.WK==='1'
const url=process.env.TIDE_URL||'http://127.0.0.1:39295/apps/shelltide/'
const browser=await (wk?webkit:chromium).launch({args:wk?[]:['--enable-unsafe-swiftshader']})
const errors=[]

async function check(touch,mode){
  const viewport=touch?{width:844,height:390}:{width:1366,height:768}
  const page=await browser.newPage({viewport,isMobile:touch,hasTouch:touch,serviceWorkers:'block'})
  page.on('pageerror',e=>errors.push(String(e)))
  const press=selector=>page.locator(selector)[touch?'tap':'click']()
  const index=mode==='special'?70:0
  console.log(browser.browserType().name(),viewport.width+'×'+viewport.height,mode,index)
  // Seed a valid checkpoint only. Exercise the real options, controls,
  // renderer and simulation from this point on.
  await page.addInitScript(({index,mode})=>{
    const current={index,mode,moves:[]}
    localStorage.setItem('pocket-works:shelltide:2',JSON.stringify({
      save:{current,reached:index,stars:[]},settings:{voice:false,music:false,fx:false}
    }))
  },{index,mode})
  await page.goto(url,{waitUntil:'domcontentloaded'})
  await press('#primary-action')
  if(mode==='special')await press('#paper[data-view="special"] .primary')
  await page.locator('#dim').waitFor({state:'hidden'})
  assert.deepEqual(await page.evaluate(()=>{
    const {index,gameMode}=window.__AI_TEST_STATE__
    return [index,gameMode,document.getElementById('hud').classList.contains('touch')]
  }),[index,mode,touch])
  for(const [selector,size] of [['#pause',44],['#pause svg',20]]){
    const box=await page.locator(selector).boundingBox()
    assert.ok(box,selector+' was hidden')
    if(mode==='roam'&&selector==='#pause')assert.ok(box.width===box.height&&box.width>=44&&box.width<=45)
    else assert.deepEqual([box.width,box.height],[size,size],selector+' was resized')
    assert.ok(box.x>=0&&box.x+box.width<=viewport.width&&box.y>=0&&box.y+box.height<=viewport.height)
  }
  if(mode==='special'){
    assert.equal(await page.locator('#task output i svg').count(),2)
    assert.match(await page.locator('#task output').innerText(),/1\/16/)
    await press('#pause')
    await press('#paper[data-view="pause"] .primary')
    await page.locator('#dim').waitFor({state:'hidden'})
    assert.ok(await page.evaluate(()=>!!window.__AI_TEST_STATE__.crossing))
  }else{
    // The compact HUD keeps the objective available to screen readers.
    // Test actual visual area, including the screen-reader layout.
    const checkGoal=async enabled=>{
      const visible=await page.locator('#task').evaluate(el=>{
        const {width,height}=el.getBoundingClientRect()
        const style=getComputedStyle(el)
        return width>1&&height>1&&style.visibility==='visible'&&Number(style.opacity)>0
      })
      assert.equal(visible,enabled,'Objective visibility')
      if(enabled){
        const goal=await page.evaluate(()=>window.__AI_TEST_STATE__.state.goal)
        assert.ok(goal)
        assert.equal(await page.locator('#task span').innerText(),goal)
      }
    }
    await checkGoal(false)
    for(const enabled of [true,false]){
      await press('#pause')
      await press('#paper button:has-text("Настройки")')
      const toggle='#paper button:has-text("Подробные цели")'
      await press(toggle)
      assert.equal(await page.locator(toggle).getAttribute('aria-pressed'),String(enabled))
      await press('#paper .back')
      await press('#paper[data-view="pause"] .primary')
      await checkGoal(enabled)
    }
    assert.equal(await page.locator('.signal.leap:visible').count(),0)
    // Stop on the first jetty without depending on browser rendering speed.
    await page.evaluate(()=>{
      const keys=type=>['KeyW','ArrowUp'].forEach(code=>window.dispatchEvent(new KeyboardEvent(type,{code})))
      keys('keydown')
      try{
        for(let i=0;i<100;i++){
          const {players}=window.__AI_TEST_STATE__.state
          if(players.every(p=>p.ground===1&&p.z< -5))return
          window.advanceTime(1000/60)
        }
        throw new Error('Both players must reach the first jetty')
      }finally{keys('keyup')}
    })
    for(const color of ['red','blue']){
      const cue=page.locator('.signal.leap.'+color+':visible')
      await cue.waitFor({timeout:10000})
      assert.ok(await cue.locator('svg').isVisible())
      assert.equal(await cue.locator('kbd').count(),touch?0:1)
      if(touch)assert.ok(await page.locator('#hud.first-'+color+' .pad.'+color+' .jump').isVisible())
    }
    if(touch){
      // The button pulses while the hint is active. Tap its centre without
      // waiting for Playwright's "stable element" check to stop the animation.
      const {x,y,width,height}=await page.locator('.pad.red .jump').boundingBox()
      await page.touchscreen.tap(x+width/2,y+height/2)
    }else await page.keyboard.press('Space')
    await page.waitForFunction(()=>window.__AI_TEST_STATE__.state.players[0].y>.15,null,{timeout:5000})
    await page.locator('.signal.leap.red').waitFor({state:'hidden',timeout:5000})
  }
  await page.close()
}

try{
  for(const touch of [true,false]){
    await check(touch,'special')
    await check(touch,'roam')
  }
  const finale=await browser.newPage({serviceWorkers:'block'})
  finale.on('pageerror',e=>errors.push(String(e)))
  await finale.goto(url,{waitUntil:'domcontentloaded'})
  const code=await readFile(new URL('./postflight.mjs',import.meta.url),'utf8')
  await finale.addScriptTag({content:code.replaceAll('export ','')})
  const report=await finale.evaluate(async()=>window.testPostflightSaves((await import('./postflight.js')).postflight))
  assert.deepEqual(report,{wins:1,reloads:22,roofs:340})
  console.log(browser.browserType().name(),'Возвращение улицы',report)
  await finale.close()
  assert.deepEqual(errors,[])
}finally{await browser.close()}
