import {test,expect} from '@playwright/test'
test('Confluence: acquire three spells, use them, reach result and replay',async({page})=>{
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 await page.goto('/apps/perekos/')
 await page.waitForFunction(()=>typeof window.render_game_to_text==='function')
 await page.evaluate(()=>{
  const now=Date.now
  try{Date.now=()=>48;document.querySelector('#open-tide').click()}finally{Date.now=now}
 })
 const canvas=page.locator('#tide-view')
 await expect(canvas).toBeVisible()
 const state=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
 const step=n=>page.evaluate(ms=>window.advanceTime(ms),n)
 const tap=async(x,y)=>{
  const r=await canvas.boundingBox()
  await page.mouse.click(r.x+x*r.width/360,r.y+y*r.height/640)
 }
 await tap(66,290);await step(510)
 await page.keyboard.down('Space');await step(250);await page.keyboard.up('Space')
 expect((await state()).actors[0].cool[0]).toBeGreaterThan(0)
 await tap(180,25);expect((await state()).paused).toBeTruthy()
 await tap(180,297)
 for(let j=0;j<20;j++){
  const w=await state()
  if(w.phase==='result')break
  if(w.phase==='pick'){
   expect(w.choices).toHaveLength(3)
   await tap(180,300);await step(450)
  }
  if(w.stage===4||w.stage===5){
   let key=w.stage===4?'Digit2':'Digit3'
   await page.keyboard.down(key);await step(400);await page.keyboard.up(key)
  }
  await page.keyboard.down('d');await step(1700);await page.keyboard.up('d')
  await page.keyboard.down('a');await step(2200);await page.keyboard.up('a')
  await step(5400)
 }
 const final=await state()
 expect(final.phase).toBe('result')
 expect(final.actors[0].spells).toHaveLength(3)
 await tap(180,494);expect((await state()).stage).toBe(0)
 await tap(330,31);await tap(180,562)
 await expect(canvas).toBeHidden()
 expect(errors).toEqual([])
})

test('offline cache includes the Pocket ID dependencies needed to launch Confluence',async({page})=>{
 await page.goto('/apps/perekos/')
 const missing=await page.evaluate(async()=>{
  const worker=await (await fetch('./sw.js')).text()
  const urls=performance.getEntriesByType('resource').map(e=>new URL(e.name).pathname)
  return urls.filter(path=>path.startsWith('/shared/capabilities/')&&path.endsWith('.js')&&!worker.includes('../..'+path))
 })
 expect(missing).toEqual([])
})
