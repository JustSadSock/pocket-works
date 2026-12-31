// Drives two Gamepad API devices through the actual release. No level jumps or state writes.
import {chromium,webkit} from 'playwright'
import {mkdir,readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {voyage} from '../voyages.js'
import {guideFreedom} from './pilot.mjs'
const wk=process.env.WK==='1',out=process.env.TIDE_OUTPUT||'quality-artifacts/tide'
const url=process.env.TIDE_URL||'http://127.0.0.1:39295/apps/shelltide/'
const count=Number(process.env.TIDE_COUNT||96)
const b=await (wk?webkit:chromium).launch({args:wk?[]:['--enable-unsafe-swiftshader']})
const errs=[],report=[]
await mkdir(out,{recursive:true})
try{
  const p=await b.newPage({viewport:{width:960,height:540},serviceWorkers:'block'})
  p.on('pageerror',e=>{errs.push(String(e));console.error(e)})
  p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,135))})
  p.on('response',r=>{if(r.status()>=400)errs.push([r.status(),r.url()])})
  await p.addInitScript(()=>{
    window.devices=[0,1].map(index=>({index,connected:true,axes:[0,0],buttons:Array.from({length:16},()=>({pressed:false}))}))
    Object.defineProperty(navigator,'getGamepads',{value:()=>window.devices})
  })
  await p.goto(url,{waitUntil:'domcontentloaded'})
  await p.click('#primary-action')
  const photo=name=>p.screenshot({path:out+'/'+name+'.jpg',quality:88})
  for(const [file,fn] of [['duets','playDuet'],['crossings','playCrossing'],['lifeboat','playLifeboat'],['flock','playFlock'],['chimes','playChimes'],['beacon','playBeacon'],['dive','playDive'],['flight','playFlight'],['postflight','playPostflight']]){
    const s=await readFile(new URL(file+'.mjs',import.meta.url),'utf8')
    await p.addScriptTag({content:'{'+s.replaceAll('export ','')+'\nwindow.'+fn+'='+fn+'}'})
  }
  await p.addScriptTag({content:'window.pilot='+guideFreedom.toString()})
  const start=performance.now()
  for(let i=0;i<count;i++){
    if(process.env.VERBOSE)console.log('Section',i)
    const opening=await p.evaluate(()=>[window.__AI_TEST_STATE__.gameMode,window.__AI_TEST_STATE__.index])
    assert.equal(opening[1],i)
    if(opening[0]==='cut')await p.evaluate(()=>document.querySelector('#skip').click())
    if([0,12,24,31,38,48,59,64,77,90,95].includes(i)){
      await p.waitForTimeout(200);await photo('district'+i)
    }
    const record=await p.evaluate(({route,i})=>{
      let n=0,frames=0,fallen=0
      function steer(inputs){
        for(const [j,m] of inputs.entries()){
          const dev=window.devices[j],x=m.x||0,z=m.z||0,len=Math.hypot(x,z)
          const factor=len?(Math.min(1,len)*.76+.18)/len:0
          dev.axes=[x*factor,z*factor]
          for(const [k,button] of ['jump','dash','act'].entries())dev.buttons[k].pressed=!!m[button]
        }
      }
      try{
        while(frames<12000){
          const status=window.__AI_TEST_STATE__
          if(status.gameMode!=='roam'||status.index!==i)
            return {i,frames,n,fallen,mode:status.gameMode,stars:status.stars.length}
          const sim=status.state
          const {inputs,arrived}=window.pilot(sim,route[n]||route.at(-1))
          if(arrived&&n<route.length-1){n++;continue}
          if(sim.players.some(p=>p.fallen))fallen++
          steer(inputs)
          window.advanceTime(1000/60)
          frames++
        }
        const s=window.__AI_TEST_STATE__.state
        throw Error('Stalled '+JSON.stringify({i,n,fallen,target:route[n],goal:s.goal,p:s.players.map(p=>[p.x,p.y,p.z,p.ground,!!p.cargo])}))
      }finally{steer([{},{}])}
    },{route:voyage(i).route,i})
    if(['duet','cross','special'].includes(record.mode)){
      const fn=record.mode==='duet'?'playDuet':record.mode==='cross'?'playCrossing':({8:'playLifeboat',15:'playFlock',50:'playDive',54:'playChimes',70:'playBeacon',82:'playFlight',95:'playPostflight'})[i]
      const opened=await p.waitForFunction(()=>{
        const {mode,crossing}=window.__AI_TEST_STATE__
        return crossing?'ok':mode==='retry'?'failed':false
      },null,{timeout:60000})
      assert.equal(await opened.jsonValue(),'ok',`Scene ${i}: ${JSON.stringify(errs)}`)
      await opened.dispose()
      await p.evaluate(()=>document.querySelector('#paper .primary').click())
      await p.waitForTimeout(260)
      await photo(record.mode+i)
      record.decision=await p.evaluate(name=>window[name](),fn)
      if(process.env.VERBOSE)console.log('Scene',i,fn,JSON.stringify(record.decision))
    }
    report.push(record)
    if(i%6===5)console.log('Coast',i+1,'finished. Stars',record.stars,record.decision||'')
  }
  if(count===96){
    assert.equal(report.at(-1).stars,29)
    assert.equal(report.filter(r=>'decision' in r).length,18)
    assert.equal(await p.evaluate(()=>window.__AI_TEST_STATE__.gameMode),'end')
    await p.waitForTimeout(430)
    await photo('epilogue')
    await p.evaluate(()=>{
      for(let i=0;i<50&&window.__AI_TEST_STATE__.gameMode==='end';i++)document.querySelector('#next').click()
    })
    assert.equal(await p.evaluate(()=>window.__AI_TEST_STATE__.gameMode),'credits')
    await photo('credits')
  }
  console.log('Automated seconds',(performance.now()-start)/1000,'simulation ticks',report.reduce((n,r)=>n+r.frames,0),'fall frames',report.reduce((n,r)=>n+r.fallen,0))
  assert.deepEqual(errs,[])
}finally{await b.close()}
