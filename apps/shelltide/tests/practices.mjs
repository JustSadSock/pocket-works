// A separate, fresh profile: leave the story on the first wooden pier,
// earn all practice seals, then restore the untouched story checkpoint.
import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'
import {readFile,mkdir} from 'node:fs/promises'
import {guideFreedom} from './pilot.mjs'
import {voyage} from '../voyages.js'
const out=process.env.TIDE_OUTPUT||'quality-artifacts/practice'
const uri=process.env.TIDE_URL||'http://127.0.0.1:39295/apps/shelltide/'
const wk=process.env.WK==='1'
const browser=await (wk?webkit:chromium).launch({args:wk?[]:['--enable-unsafe-swiftshader']})
await mkdir(out,{recursive:true})
try{
  const p=await browser.newPage({viewport:{width:1366,height:768},serviceWorkers:'block'})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
  await p.addInitScript(()=>{
    const raf=requestAnimationFrame.bind(window)
    window.requestAnimationFrame=fn=>fn.name==='animation'?(window.paint=fn,0):raf(fn)
    window.seats=[0,1].map(index=>({index,connected:true,axes:[0,0],buttons:Array.from({length:16},()=>({pressed:false}))}))
    Object.defineProperty(navigator,'getGamepads',{value:()=>window.seats})
  })
  const save=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('pocket-works:shelltide:2')).save)
  const capture=async name=>{await p.waitForTimeout(430);await p.screenshot({path:out+'/'+name+'.jpg',quality:91})}
  const pilot=async()=>{
    await p.addScriptTag({content:'window.steer='+guideFreedom.toString()})
    const script=await readFile(new URL('chimes.mjs',import.meta.url),'utf8')
    await p.addScriptTag({content:'{'+script.replaceAll('export ','')+'\nwindow.bells=playChimes}'})
  }
  await p.goto(uri)
  await p.click('#primary-action')
  await p.click('#skip')
  await p.evaluate(()=>{
    for(const seat of seats)seat.axes=[0,-1]
    advanceTime(760)
    for(const seat of seats)seat.axes=[0,0]
  })
  await p.click('#pause')
  const before=await save()
  assert.ok(before.current.checkpoint.players.every(p=>p.z< -3.2))
  await p.click('#paper button:has-text("Главное меню")')
  await p.click('#trials')
  await capture('desk')
  await pilot()
  const ids=[10,19,32,54,91,93]
  for(const [num,index] of ids.entries()){
    const start=()=>p.locator('#paper[data-view=trials] button').nth(num).click()
    await start()
    if(index===54){
      await p.click('#paper .primary')
      const report=await p.evaluate(()=>window.bells())
      assert.equal(report.misses,0)
    }else{
      if(index===10){
        await p.evaluate(()=>{
          window.seats.forEach(a=>a.axes=[0,-1])
          advanceTime(320)
        })
        await p.click('#pause')
        const slot=(await save()).practices[10]
        await p.reload()
        await pilot()
        await p.click('#trials')
        await start()
        assert.deepEqual(await p.evaluate(()=>window.__AI_TEST_STATE__.state.players),slot.checkpoint.checkpoint.players)
      }
      const result=await p.evaluate(route=>{
        let n=0,frames=0
        while(window.__AI_TEST_STATE__.mode==='roam'&&frames++<10000){
          const sim=window.__AI_TEST_STATE__.state
          let plan=steer(sim,route[n])
          if(plan.arrived&&n<route.length-1)plan=steer(sim,route[++n])
          plan.inputs.forEach((m,i)=>{
            const a=seats[i],x=m.x||0,z=m.z||0,len=Math.hypot(x,z)
            const f=len?(Math.min(1,len)*.76+.18)/len:0
            a.axes=[x*f,z*f]
            for(const [k,key] of ['jump','dash','act'].entries())a.buttons[k].pressed=!!m[key]
          })
          advanceTime(1000/60)
        }
        seats.forEach(a=>{a.axes=[0,0];a.buttons.forEach(b=>b.pressed=false)})
        return {index:window.__AI_TEST_STATE__.index,frames,n,mode:window.__AI_TEST_STATE__.mode}
      },voyage(index).route)
      assert.equal(result.mode,'prize',JSON.stringify(result))
    }
    await p.waitForSelector('#paper[data-view=prize]')
    const now=await save()
    assert.equal(now.practices[index].done,true)
    assert.equal(now.practices[index].checkpoint,undefined)
    for(const key of ['current','stars','seconds','complete','reached'])assert.deepEqual(now[key],before[key])
    console.log('Practice',index,'completed, clean',now.practices[index].clean)
    if(index===93)await capture('seal')
    await p.click('#paper button:has-text("К испытаниям")')
  }
  await p.setViewportSize({width:844,height:390})
  await capture('stamps')
  await p.click('#paper .back')
  await p.click('#primary-action')
  assert.deepEqual(await p.evaluate(()=>window.__AI_TEST_STATE__.state.players),before.current.checkpoint.players)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
