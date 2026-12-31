// Each crab walks to the eyelet in front of them, and works the other lift.
export function steerBeacon(s){
  if(s.finished)return [[],[]]
  const eyes=s.pins.map((pair,i)=>pair.find(a=>s.pins[1-i].some(b=>a.crest===b.crest)))
  return eyes.map((lamp,i)=>{
    const moves=[]
    const p=s.players[i]
    const x=lamp.dx-.065*p.vx,z=lamp.dz-.065*p.vz
    if(!lamp.inside){
      if(Math.abs(x)>.21)moves.push(x<0?'left':'right')
      if(Math.abs(z)>.21)moves.push(z<0?'up':'down')
    }
    const remote=eyes[1-i]
    if(!remote.level)moves.push(remote.dy>0?'act':'alt')
    return moves
  })
}
export function playBeacon(){
  const seats=[{left:'KeyA',right:'KeyD',up:'KeyW',down:'KeyS',act:'KeyE',alt:'KeyQ'},
    {left:'ArrowLeft',right:'ArrowRight',up:'ArrowUp',down:'ArrowDown',act:'Enter',alt:'ShiftRight'}]
  const held=new Set()
  function send(code,down){
    if(held.has(code)===down)return
    if(down)held.add(code)
    else held.delete(code)
    window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true}))
  }
  try{
    for(let i=0;i<2100;i++){
      const s=window.__AI_TEST_STATE__.crossing
      const moves=steerBeacon(s)
      seats.forEach((keys,j)=>Object.entries(keys).forEach(([c,k])=>send(k,moves[j].includes(c))))
      if(s.finished){
        window.advanceTime(750)
        return {index:s.index,seconds:s.time,bridges:s.stage}
      }
      window.advanceTime(66)
    }
    throw Error('Beacon stalled '+JSON.stringify(window.__AI_TEST_STATE__.crossing))
  }finally{
    for(const c of held)send(c,false)
  }
}

export function testBeaconSaves(factory){
  const index=70,fx=()=>{}
  let wins=0,reloads=0
  const done=()=>wins++
  let run=factory(index,fx,done)
  const fly=(moves)=>{
    for(const down of [true,false]){
      moves.forEach((keys,i)=>keys.forEach(k=>run.press(i,k,down)))
      if(down)run.tick(1/15,.52,reloads%2===1)
    }
  }
  for(let j=0;j<51;j++)fly([steerBeacon(run.snapshot())[0],[]])
  if(run.snapshot().stage!==0)throw Error('Unaccompanied crossing')
  for(let i=0;i<2100&&!wins;i++){
    const s=run.snapshot(),moves=steerBeacon(s)
    if(s.stage===1&&s.time<10)moves[1]=moves[1].filter(k=>k!=='act')
    if(s.stage>1&&s.time<10)throw Error('Reached a high lantern without a lift')
    fly(moves)
    if((i%36===9||run.snapshot().finished&&!s.finished)&&!wins){
      const before=JSON.stringify(run.snapshot())
      const checkpoint=JSON.parse(JSON.stringify(run.save()))
      run.dispose()
      run=factory(index,fx,done,checkpoint)
      if(JSON.stringify(run.snapshot())!==before)throw Error('Beacon changed on reload '+before)
      reloads++
    }
  }
  const s=run.snapshot()
  run.dispose()
  if(wins!==1||s.stage!==16||!reloads)throw Error('Beacon incomplete '+JSON.stringify(s))
  return {time:s.time,bridges:s.stage,reloads}
}
