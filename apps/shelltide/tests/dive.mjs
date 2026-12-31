// Only use the public snapshot and standard keys. A small amount of
// anticipation compensates for the crabs' drift after releasing a stick.
export function steerDive(s){
  return s.players.map((p,i)=>{
    if(s.finished)return []
    const v=s.guides[i],keys=[]
    const axis=(d,less,more)=>{
      const e=v[d]-p[d]-p['v'+d]*.093
      if(Math.abs(e)>.17)keys.push(e<0?less:more)
    }
    axis('x','left','right')
    axis('y','alt','act')
    axis('z','up','down')
    return keys
  })
}

export function playDive(){
  const seat=[{left:'KeyA',right:'KeyD',up:'KeyW',down:'KeyS',act:'KeyE',alt:'KeyQ'},
    {left:'ArrowLeft',right:'ArrowRight',up:'ArrowUp',down:'ArrowDown',act:'Enter',alt:'ShiftRight'}]
  const send=(a,down)=>a.forEach((commands,i)=>commands.forEach(c=>{
    const code=seat[i][c]
    window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true}))
  }))
  for(let i=0;i<1600;i++){
    const s=window.__AI_TEST_STATE__.crossing
    if(s.finished){
      window.advanceTime(720)
      return {index:s.index,stage:s.stage,seconds:s.time}
    }
    const keys=steerDive(s)
    send(keys,true)
    window.advanceTime(66)
    send(keys,false)
  }
  throw Error('Stuck in the bell tower '+JSON.stringify(window.__AI_TEST_STATE__.crossing))
}

export function testDiveSaves(factory){
  let won=0,reloads=0,maxDepth=0
  const fx=()=>{},done=()=>won++
  let run=factory(50,fx,done)
  const crossed=new Set()
  for(let frame=0;frame<1400&&!won;frame++){
    const s=run.snapshot(),pressed=steerDive(s)
    crossed.add(s.stage)
    maxDepth=Math.max(maxDepth,Math.abs(s.players[0].y-s.players[1].y))
    for(const down of [true,false]){
      pressed.forEach((keys,i)=>keys.forEach(c=>run.press(i,c,down)))
      if(down)run.tick(1/15,frame%2===0?.54:1.8,frame%5===0)
    }
    if(frame%33===6&&!won){
      const before=JSON.stringify(run.snapshot())
      const checkpoint=JSON.parse(JSON.stringify(run.save()))
      run.dispose()
      run=factory(50,fx,done,checkpoint)
      if(before!==JSON.stringify(run.snapshot()))throw Error('Dive reload mismatch at frame '+frame)
      reloads++
    }
  }
  const s=run.snapshot()
  run.dispose()
  if(won!==1||!reloads||crossed.size!==11||maxDepth<2.4)throw Error('Dive incomplete '+JSON.stringify(s))
  return {index:50,time:s.time,reloads,maxDepth,stage:s.stage}
}
