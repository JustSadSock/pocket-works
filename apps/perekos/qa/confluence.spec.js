import {test,expect} from '@playwright/test'

test('same path, size and speed still yield distinct silhouettes without RGB',async({page})=>{
 await page.goto('/apps/perekos/')
 const overlap=await page.evaluate(async()=>{
  const {drawMaterial}=await import('./tide-materials.mjs')
  const cv=document.createElement('canvas');cv.width=160;cv.height=240
  const c=cv.getContext('2d',{willReadFrequently:true});c.scale(2,2)
  const tail=Array.from({length:18},(_,i)=>({x:40,y:94-i*3,t:8+i}))
  const masks=Array.from({length:7},(_,k)=>{
   c.clearRect(0,0,80,120)
   drawMaterial(c,{k,f:0,age:26,uid:2,r:10,th:-Math.PI/2,x:40,y:40,v:3,tail},false)
   return c.getImageData(0,0,160,240).data.filter((v,i)=>i%4===3).map(alpha=>+(alpha>90))
  })
  return masks.map((a,i)=>masks.slice(i+1).map(b=>{
   let union=0,both=0
   for(let j=0;j<a.length;j++){union+=a[j]|b[j];both+=a[j]&b[j]}
   return both/union
  })).flat()
 })
 expect(overlap).toHaveLength(21)
 expect(Math.max(...overlap)).toBeLessThan(.8)
})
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
 await expect(page.locator('#draft')).toBeVisible()
 const state=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
 const step=n=>page.evaluate(ms=>window.advanceTime(ms),n)
 const choose=async i=>page.locator('.option').nth(i).click()
 await choose(0);await step(510)
 await page.keyboard.down('Space');await step(250);await page.keyboard.up('Space')
 expect((await state()).actors[0].cool[0]).toBeGreaterThan(0)
 await page.click('#pause-btn');expect((await state()).paused).toBeTruthy()
 await page.click('#resume')
 for(let j=0;j<20;j++){
  const w=await state()
  if(w.phase==='result')break
  if(w.phase==='pick'){
   expect(w.choices).toHaveLength(3)
   await choose(1);await step(450)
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
 await page.click('#replay');expect((await state()).stage).toBe(0)
 await page.click('#draft-pause');await page.click('#to-menu')
 await expect(canvas).toBeHidden();await expect(page.locator('#menu')).toBeVisible()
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

test('Confluence paints every material and contact without changing simulation state',async({page})=>{
 await page.goto('/apps/perekos/')
 const result=await page.evaluate(async()=>{
  const {flow}=await import('/apps/perekos/confluence.mjs')
  const {render}=await import('/apps/perekos/tide-art.mjs')
  const {forgeSpellsReady}=await import('/apps/perekos/forge-spells.mjs')
  const {forgeMageReady}=await import('/apps/perekos/mage-pixel.mjs')
  await Promise.all([forgeSpellsReady(),forgeMageReady()])
  const ctx=document.querySelector('#tide-view').getContext('2d')
  const marks=new Set()
  for(let k=0;k<flow.mats.length;k++){
   const w=flow.fresh(83)
   w.phase='fight';w.stage=5
   for(let a of w.actors){
    a.x=180
    a.spells=[flow.def(k),flow.def(k,2),flow.def(k,6)]
    a.cool=[0,0,0]
   }
   const ui={w,me:0,clock:1,move:{x:0,y:0},impacts:new Map()}
   for(let i=0;i<2;i++)flow.emit(w,i,0,i?Math.PI/2:-Math.PI/2)
   for(let n=1;n<=80;n++){
    flow.tick(w)
    if(n===22||n===48||n===75){
     const before=JSON.stringify(w)
     render(ctx,ui)
     if(JSON.stringify(w)!==before)throw Error('render changed combat state')
     if(n===22)marks.add(Array.from(ctx.getImageData(318,520-124,84,305).data).join(','))
    }
   }
  }
  return marks.size
 })
 expect(result).toBe(7)
})
