// Read the two visible stamp positions. Neither pilot controls the other wing.
export function steerPostflight(s){
  return s.pair.map((p,i)=>{
    if(p.latched||s.finished)return []
    const g=s.targets[i],commands=[]
    const dx=g.x-p.x-.068*p.vx,dy=g.y-p.y-.068*p.vy
    if(Math.abs(dx)>.18)commands.push(dx<0?'left':'right')
    if(Math.abs(dy)>.18)commands.push(dy<0?'down':'up')
    if(g.active&&g.near)commands.push('act')
    return commands
  })
}

export function playPostflight(){
  const seats=[{left:'KeyA',right:'KeyD',up:'KeyW',down:'KeyS',act:'KeyE'},
    {left:'ArrowLeft',right:'ArrowRight',up:'ArrowUp',down:'ArrowDown',act:'Enter'}]
  const held=new Set()
  function send(code,down){
    if(held.has(code)===down)return
    if(down)held.add(code)
    else held.delete(code)
    window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true}))
  }
  try{
    for(let n=0;n<2500;n++){
      const s=window.__AI_TEST_STATE__.crossing
      if(s.finished){
        window.advanceTime(1700)
        return {index:s.index,seconds:s.time,roofs:20*s.stage}
      }
      const moves=steerPostflight(s)
      seats.forEach((keys,j)=>Object.entries(keys).forEach(([c,k])=>send(k,moves[j].includes(c))))
      window.advanceTime(66)
    }
    throw Error('Postflight stalled '+JSON.stringify(window.__AI_TEST_STATE__.crossing))
  }finally{
    for(const code of held)send(code,false)
  }
}

export function testPostflightSaves(factory){
  let wins=0,reloads=0
  const create=o=>factory(95,()=>{},()=>wins++,o)
  let run=create()
  const bad=run.save()
  bad.pair[0].vx=Infinity
  const reset=create(bad)
  if(reset.snapshot().pair[0].vx!==0)throw Error('Invalid postflight save accepted')
  reset.dispose()
  for(let n=0;n<1500&&!wins;n++){
    const s=run.snapshot()
    if(n===100&&(s.stage||!s.pair[0].latched))throw Error('Solo gate did not hold')
    const moves=steerPostflight(s)
    if(n<100)moves[1]=[]
    moves.forEach((v,i)=>v.forEach(k=>run.press(i,k,true)))
    run.tick(1/15,.47,reloads%2===1)
    moves.forEach((v,i)=>v.forEach(k=>run.press(i,k,false)))
    if(!wins&&(n===72||s.stage!==run.snapshot().stage||n%70===32)){
      const before=JSON.stringify(run.snapshot())
      const save=JSON.parse(JSON.stringify(run.save()))
      run.dispose()
      run=create(save)
      if(JSON.stringify(run.snapshot())!==before)throw Error('Changed after reloading')
      reloads++
    }
  }
  const s=run.snapshot()
  run.dispose()
  if(!s.finished||s.stage!==17||wins!==1)throw Error('Finale did not close')
  return {wins,reloads,roofs:s.stage*20}
}
