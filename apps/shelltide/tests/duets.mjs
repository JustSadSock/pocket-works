// Optical controller for the three boss encounters. Use the momentary
// readings exposed to players. No state modifications or privileged commands.
const seat=[{left:'KeyA',right:'KeyD',up:'KeyW',down:'KeyS',act:'KeyE',alt:'KeyQ'},
  {left:'ArrowLeft',right:'ArrowRight',up:'ArrowUp',down:'ArrowDown',act:'Enter',alt:'ShiftRight'}]
export function steerDuet(s){
  const moves=[[],[]]
  if(s.finished)return moves
  if(s.index===35){
    const [x,y]=s.target,dx=x-s.marble.x,v=s.marble.v
    const dy=y-.303
    const tilt=Math.max(-.54,Math.min(.54,dx*.87-v*.54))
    for(let i=0;i<2;i++){
      const e=dy+(i?-.5:.5)*tilt-s.ends[i]
      if(Math.abs(e)>.041)moves[i].push(e>0?'up':'down')
      if(Math.abs(dx)<.152)moves[i].push('act')
    }
  }else if(s.index===59){
    if(s.review)return moves
    if(s.cases.some(row=>row.includes(null)))return [['alt'],[]]
    const goal=s.cases.map(row=>row.indexOf(s.stage))
    for(let i=0;i<2;i++){
      if(s.flipped[i]===goal[i])continue
      const slot=s.slot[i]
      if(slot===goal[i])moves[i].push('act')
      else if(Math.floor(slot/3)!==Math.floor(goal[i]/3))moves[i].push('down')
      else moves[i].push((slot+1)%3===goal[i]%3?'right':'left')
    }
  }else{
    if(s.ready>=1.1)return [['act'],['act']]
    const priority=s.stage===2?[1,0]:[0,1]
    for(const i of priority){
      const delta=(s.target[i]+8-s.gears[i])%8
      if(delta){moves[i].push(delta>4?'left':'right');break}
    }
  }
  return moves
}
export function playDuet(){
  const dispatch=(moves,down)=>{
    moves.forEach((keys,i)=>keys.forEach(k=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code:seat[i][k],bubbles:true}))))
  }
  for(let i=0;i<1900;i++){
    const s=window.__AI_TEST_STATE__.crossing
    if(s.finished){
      window.advanceTime(720)
      return {index:s.index,seconds:s.time}
    }
    const moves=steerDuet(s)
    dispatch(moves,true)
    window.advanceTime(66)
    dispatch(moves,false)
  }
  throw Error('Boss stalled '+JSON.stringify(window.__AI_TEST_STATE__.crossing))
}

export function testDuetSaves(factory){
  return [35,59,94].map(index=>{
    let won=0,reloads=0
    const done=()=>won++,fx=()=>{}
    let run=factory(index,fx,done)
    for(let i=0;i<1900&&!won;i++){
      const s=run.snapshot()
      const moves=steerDuet(s)
      for(const down of [true,false]){
        moves.forEach((row,i)=>row.forEach(c=>run.press(i,c,down)))
        if(down)run.tick(1/15,.52,i%3===0)
      }
      if(!won&&i%25===8){
        const before=JSON.stringify(run.snapshot())
        const checkpoint=run.save()
        run.dispose()
        run=factory(index,fx,done,JSON.parse(JSON.stringify(checkpoint)))
        if(before!==JSON.stringify(run.snapshot()))throw Error('Reload mismatch '+index)
        reloads++
      }
    }
    const s=run.snapshot()
    run.dispose()
    if(!won||!reloads)throw Error('Unsolved '+JSON.stringify(s))
    return {index,time:s.time,reloads}
  })
}
