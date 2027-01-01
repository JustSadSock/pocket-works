// Route both virtual devices through navigator.getGamepads and the live scene.
// Use TIDE_URL to select a build. Set WK=1 to run in WebKit.
import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'

const url=process.env.TIDE_URL||'http://127.0.0.1:39295/apps/shelltide/'
const engine=process.env.WK==='1'?webkit:chromium
const b=await engine.launch({args:engine===chromium?['--enable-unsafe-swiftshader']:[]})
const pilot=await readFile(new URL('./crossings.mjs',import.meta.url),'utf8')
const errors=[]
try{
  const page=await b.newPage({serviceWorkers:'block',viewport:{width:1152,height:648}})
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{
    const names=['DualSense (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)','Xbox Wireless Controller']
    window.pads=names.map((id,index)=>({index,id,connected:true,axes:[0,0],
      buttons:Array.from({length:16},()=>({pressed:false}))}))
    Object.defineProperty(navigator,'getGamepads',{value:()=>window.pads})
    window.push=(seat,button,value)=>{pads[seat].buttons[button].pressed=value}
    window.tap=(seat,button)=>{
      push(seat,button,true);advanceTime(17)
      push(seat,button,false);advanceTime(17)
    }
  })
  // Only the opening checkpoint is provided. All live inputs use the pads.
  await page.addInitScript(()=>{
    const current={index:5,mode:'cross',moves:[]}
    localStorage.setItem('pocket-works:shelltide:2',JSON.stringify({
      save:{reached:5,current,stars:[]},settings:{music:false,voice:false,fx:false,touch:false}
    }))
  })
  await page.goto(url,{waitUntil:'domcontentloaded'})
  await page.click('#primary-action')
  await page.waitForSelector('#paper[data-view="cross"] .primary')
  await page.waitForFunction(()=>__AI_TEST_STATE__.pads===2)
  const labels=await page.evaluate(()=>{
    advanceTime(34)
    push(0,0,true);advanceTime(80)
    const pressed=!!document.querySelector('.pad .act.held')
    push(0,0,false);advanceTime(17)
    const keys=[...document.querySelectorAll('.pad .act kbd,.pad .alt kbd')].map(el=>el.textContent)
    return {pressed,keys,playing:document.querySelector('#dim').hidden}
  })
  assert.deepEqual(labels,{pressed:false,keys:['○','□','B','X'],playing:true})
  const result=await page.evaluate(()=>{
    const boat=i=>__AI_TEST_STATE__.crossing.boats[i]
    const mode=()=>__AI_TEST_STATE__.mode
    pads[0].axes=[-.39,0];advanceTime(100)
    const soft=boat(0).vx
    pads[0].axes=[.92,0];push(0,1,true)
    push(1,12,true);push(1,5,true)
    advanceTime(1000/60)
    const dash=[boat(0).vx,boat(0).vz,boat(1).vz],during=mode()
    advanceTime(350)
    const held=boat(0).vx
    push(0,1,false);push(1,5,false)
    push(0,2,true);push(1,2,true)
    advanceTime(180)
    const brake=boat(0).vx
    push(0,2,false);push(1,2,false)
    push(0,1,true);advanceTime(17)
    const repeat=boat(0).vx
    tap(1,9)
    const paused=mode()
    push(0,1,false);advanceTime(17)
    push(0,1,true);advanceTime(100)
    const back=mode(),fresh=!!document.querySelector('.pad .act.held')
    return {soft,dash,during,held,brake,repeat,paused,back,fresh}
  })
  assert.equal(result.during,'cross','Circle dashed without pausing')
  assert(result.soft<-.4,'light stick deflection')
  assert(result.dash[0]>4&&Math.abs(result.dash[1])<.001&&result.dash[2]<-4,'reversal and shoulder')
  assert(result.held<3.4&&result.brake<.9&&result.repeat>4,'one dash per press and independent brake')
  assert.equal(result.paused,'pause','Start opens pause')
  assert.equal(result.back,'cross','B closes pause')
  assert.equal(result.fresh,false,'returning from pause did not spend a stroke')
  console.log(engine.name(),'stroke',result)

  // One browser context for all eight physics runs. No renderer, forced
  // world positions, repeated page loads or pre-recorded game saves here.
  const fixture=url+'?test-pads'
  await page.route(fixture,r=>r.fulfill({contentType:'text/html',body:'<main id="game"><section id="controls"></section></main>'}))
  await page.goto(fixture)
  await page.addScriptTag({content:'{'+pilot.replaceAll('export ','')+'\nwindow.pilot=steerCrossing}'})
  const finish=await page.evaluate(async()=>{
    const {controllers}=await import('./input.js')
    const {crossing}=await import('./crossing.js')
    let run,scene='cross'
    const noop=()=>{}
    const input=controllers({
      mode:()=>scene,paused:()=>false,slow:()=>false,changed:noop,disconnected:noop,rowing:()=>run?.dash,
      press(i,key,down){
        if(key==='back'||key==='pause')throw Error('Menu command in '+scene)
        run?.press(i,key,down)
      }
    })
    function send(pair,dash=false){
      const order={up:12,down:13,left:14,right:15,act:dash?1:0,alt:2}
      pair.forEach((moves,i)=>{
        for(const [k,button] of Object.entries(order))push(i,button,moves.includes(k))
      })
      input.poll(1/60)
    }
    const results=[]
    for(let chapter=0;chapter<8;chapter++){
      run=crossing(chapter,noop,noop)
      try{
        const dash=[0,1,2,6].includes(chapter)
        if(run.dash!==dash)throw Error('Unexpected bindings in '+chapter)
        if(!dash){
          push(0,1,true);push(1,1,true);input.poll(1/60)
          push(0,1,false);push(1,1,false);input.poll(1/60)
        }
        for(let n=0;n<1150;n++){
          const s=run.snapshot()
          if(s.finished){results.push(s.chapter);break}
          send(pilot(s),dash)
          run.tick(1/15,1.77,true)
        }
        if(!run.snapshot().finished)throw Error('Stalled in '+chapter+' at '+run.goal)
      }finally{
        send([[],[]])
        run.dispose()
        run=null
      }
    }
    for(scene of ['duet','special','play']){
      push(0,1,true);push(1,1,true);input.poll(1/60)
      push(0,1,false);push(1,1,false);input.poll(1/60)
    }
    return results
  })
  assert.deepEqual(finish,[0,1,2,3,4,5,6,7])
  console.log(engine.name(),'finished',finish.length,'crossings')
  assert.deepEqual(errors,[])
}finally{await b.close()}
