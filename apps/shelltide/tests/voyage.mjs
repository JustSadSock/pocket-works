// End-to-end route test on a served checkout. No simulation state is injected.
import {chromium,webkit} from 'playwright'
import {routes} from './routes.js'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'

const url=process.env.TIDE_URL||'http://127.0.0.1:39295/apps/shelltide/'
const wk=process.env.WK==='1',browser=await(wk?webkit:chromium).launch({args:wk?[]:['--enable-unsafe-swiftshader']})
const out=process.env.TIDE_OUTPUT||'quality-artifacts/shelltide'
const report=[],errors=[]
await mkdir(out,{recursive:true})
try{
  const page=await browser.newPage({viewport:{width:936,height:540},serviceWorkers:'block'})
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,225))})
  page.on('response',r=>{if(r.status()>=400)errors.push([r.url(),r.status()])})
  await page.goto(url)
  await page.click('#primary-action')
  const photo=async label=>page.screenshot({path:out+'/'+label+'.jpg',quality:90})
  const crossingInput=await (await import('node:fs/promises')).readFile(new URL('crossings.mjs',import.meta.url),'utf8')
  await page.addScriptTag({content:crossingInput.replaceAll('export ','')+'\nwindow.runPassage=playCrossing'})
  const duetInput=await (await import('node:fs/promises')).readFile(new URL('duets.mjs',import.meta.url),'utf8')
  await page.addScriptTag({content:'{'+duetInput.replaceAll('export ','')+'\nwindow.runDuet=playDuet}'})
  const start=performance.now()
  for(let i=0;i<96;i++){
    if([0,12,32,38,52,66,78,84,94].includes(i))await photo('scene'+i)
    await page.evaluate(i=>{
      const s=window.__AI_TEST_STATE__
      if(s.index!==i||s.mode!=='cut')throw new Error('Expected opening dialogue on '+i+', got '+s.mode+' '+s.index)
      document.querySelector('#skip').click()
    },i)
    if([0,5,12,25,35,44,58,63,77,94,95].includes(i))await photo('map'+i)
    const result=await page.evaluate(async route=>{
      for(const c of route){
        const code=['KeyA','KeyD','KeyW','KeyS','KeyE','KeyQ','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter','ShiftRight']['lrudaxLRUDAX'.indexOf(c)]
        for(const event of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(event,{code,bubbles:true}))
        if(window.__AI_TEST_STATE__.gameMode==='duet'){
          for(let k=0;k<100&&!window.__AI_TEST_STATE__.crossing;k++)await new Promise(r=>setTimeout(r,10))
          document.querySelector('#paper button.primary').click()
          await window.runDuet()
          await Promise.resolve()
        }
      }
      const s=window.__AI_TEST_STATE__
      if(s.mode!=='win')throw new Error('Failed on '+s.index+' '+s.mode+' after '+s.steps+' steps, '+s.state.goal)
      return {i:s.index,turns:s.steps,models:s.render.geometries,textures:s.render.textures,stars:s.stars.length}
    },routes[i])
    assert.equal(result.turns,routes[i].length)
    if(i===95)await photo('street')
    await page.evaluate(()=>document.querySelector('#sail').click())
    if(i%12===5){
      await page.waitForFunction(()=>window.__AI_TEST_STATE__.gameMode==='cross')
      await page.evaluate(()=>document.querySelector('#paper button.primary').click())
      await photo('cross'+i)
      result.cross=await page.evaluate(()=>window.runPassage())
    }
    report.push(result)
    if(i%12===11)console.log('chapter',1+Math.floor(i/12),result)
  }
  assert.equal(await page.evaluate(()=>window.__AI_TEST_STATE__.gameMode),'end')
  await photo('epilogue')
  await page.evaluate(()=>{
    for(let j=0;j<50&&window.__AI_TEST_STATE__.gameMode==='end';j++)document.querySelector('#next').click()
  })
  assert.equal(await page.evaluate(()=>window.__AI_TEST_STATE__.gameMode),'credits')
  await photo('credits')
  console.log('Automated seconds',(performance.now()-start)/1000,'steps',report.reduce((a,b)=>a+b.turns,0),'crossings',report.flatMap(r=>r.cross?[r.cross.seconds]:[]))
  assert.deepEqual(errors,[])
}finally{await browser.close()}
