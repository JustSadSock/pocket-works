// Follow the nearer flower, allowing for inertia. No privileged moves.
export function steerFlight(s){
  if(s.finished)return [[],[]]
  const moves=[['act'],['act']]
  const dx=s.target.x-s.x-s.vx*.18
  const dy=s.target.y-s.y-s.vy*.16
  if(Math.abs(dx)>.53)moves[0].push(dx<0?'left':'right')
  if(Math.abs(dy)>.37)moves[1].push(dy<0?'down':'up')
  return moves
}

export function playFlight(){
  const seat=[{left:'KeyA',right:'KeyD',act:'KeyE'},{up:'ArrowUp',down:'ArrowDown',act:'Enter'}]
  const held=new Set()
  function send(code,down){
    if(held.has(code)===down)return
    if(down)held.add(code)
    else held.delete(code)
    window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true}))
  }
  try{
    for(let i=0;i<4500;i++){
      const s=window.__AI_TEST_STATE__.crossing
      const moves=steerFlight(s)
      seat.forEach((keys,j)=>Object.entries(keys).forEach(([c,k])=>send(k,moves[j].includes(c))))
      if(s.finished){
        window.advanceTime(750)
        return {index:s.index,seconds:s.time,arches:s.stage,perfect:s.mailed}
      }
      window.advanceTime(66)
    }
    throw Error('Flight stalled '+JSON.stringify(window.__AI_TEST_STATE__.crossing))
  }finally{
    for(const c of held)send(c,false)
  }
}

export function testFlightSaves(factory){
  const index=82,fx=()=>{}
  let wins=0,reloads=0
  const done=()=>wins++
  let run=factory(index,fx,done)
  const fly=(moves)=>{
    for(const down of [true,false]){
      moves.forEach((keys,i)=>keys.forEach(k=>run.press(i,k,down)))
      if(down)run.tick(1/15,.52,reloads%2===1)
    }
  }
  for(let j=0;j<127;j++)fly([[],[]])
  if(run.snapshot().stage!==0)throw Error('Unpiloted letter crossed first arch')
  for(let i=0;i<4500&&!wins;i++){
    const s=run.snapshot(),moves=steerFlight(s)
    if(s.stage===1&&s.time<21)moves[1]=[]
    if(s.stage>1&&s.time<21)throw Error('First pilot played solo')
    if(s.stage===3||s.stage===9)moves[0][0]='alt'
    fly(moves)
    if((i%112===15||run.snapshot().stage===30&&s.stage!==30)&&!wins){
      const before=JSON.stringify(run.snapshot())
      const checkpoint=JSON.parse(JSON.stringify(run.save()))
      run.dispose()
      run=factory(index,fx,done,checkpoint)
      if(JSON.stringify(run.snapshot())!==before)throw Error('Flight changed on reload '+before)
      reloads++
    }
  }
  const s=run.snapshot()
  run.dispose()
  if(wins!==1||s.stage!==30||!reloads)throw Error('Flight incomplete '+JSON.stringify(s))
  return {time:s.time,arches:s.stage,perfect:s.mailed,reloads}
}
