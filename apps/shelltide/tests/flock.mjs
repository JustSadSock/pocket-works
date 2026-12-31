// Two keyboard players. The controller observes only the moving letters,
// the characters and the painted destinations in the public snapshot.
export function steerFlock(s){
  const [a,b]=s.players
  const {hypot,abs,max,min,sign}=Math
  const cx=(a.x+b.x)/2,cz=(a.z+b.z)/2
  const distance=(u,v)=>hypot(u.x-v.x,u.z-v.z)
  const mid={x:cx,z:cz},goal=s.goals[0]
  const loose=s.mail.filter(m=>!m.caught).sort((m,n)=>distance(mid,m)-distance(mid,n))
  const letter=loose[0]
  let span=1.85,x=goal.x,z=goal.z,jump=false,arm=true
  if(s.stage===3){
    const m=s.mail[0]
    if(abs(cx-m.x)>.95||cz<m.z-.25){
      x=m.x+sign(m.x)*.49;z=m.z+2.1
      arm=cz>=m.z+1.25
    }else{
      x=goal.x;z=goal.z
    }
    span=1.43
  }else if(letter){
    x=letter.x+letter.vx*.19
    z=letter.z+letter.vz*.19
    if(s.stage===2){
      span=2.34
      jump=distance(mid,letter)<1.36
    }
  }else if(s.stage===1){
    x=0;span=-3.14
  }else jump=(s.stage===2||s.stage===4)&&distance(mid,goal)<1.32
  const together=a.grounded&&b.grounded
  return s.players.map((p,i)=>{
    const moves=[]
    if(arm!==p.armed)moves.push('alt')
    const walk=(to,v,less,more)=>{
      const d=to-v
      if(abs(d)>.21)moves.push(d<0?less:more)
    }
    walk(max(-8.4,min(8.4,x+(i?span:-span))),p.x+p.vx*.08,'left','right')
    walk(max(-5.42,min(5.42,z)),p.z+p.vz*.08,'up','down')
    if(jump&&together)moves.push('act')
    return moves
  })
}
export function playFlock(){
  const seat=[{left:'KeyA',right:'KeyD',up:'KeyW',down:'KeyS',act:'KeyE',alt:'KeyQ'},
    {left:'ArrowLeft',right:'ArrowRight',up:'ArrowUp',down:'ArrowDown',act:'Enter',alt:'ShiftRight'}]
  const send=(a,down)=>a.forEach((commands,i)=>commands.forEach(c=>{
    const code=seat[i][c]
    window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true}))
  }))
  for(let i=0;i<1900;i++){
    const s=window.__AI_TEST_STATE__.crossing
    if(s.finished){
      window.advanceTime(720)
      return {index:s.index,stage:s.stage,seconds:s.time}
    }
    const keys=steerFlock(s)
    send(keys,true)
    window.advanceTime(66)
    send(keys,false)
  }
  throw Error('Missed the boat '+JSON.stringify(window.__AI_TEST_STATE__.crossing))
}

export function testFlockSaves(factory){
  let won=0,reloads=0
  const fx=()=>{},done=()=>won++
  let run=factory(15,fx,done)
  const crossed=new Set(),savedStages=new Set()
  let raised=false,caughtInAir=false,shoved=false,tossed=false
  for(let frame=0;frame<1900&&!won;frame++){
    const s=run.snapshot(),pressed=steerFlock(s)
    crossed.add(s.stage)
    if(s.net)raised=true
    if(s.stage===2&&s.mail[0].caught&&s.players.every(p=>!p.grounded))caughtInAir=true
    if(s.stage===3&&s.smacked)shoved=true
    if(s.finished&&s.stage===4&&s.players.every(p=>!p.grounded))tossed=true
    for(const down of [true,false]){
      pressed.forEach((keys,i)=>keys.forEach(c=>run.press(i,c,down)))
      if(down)run.tick(1/15,frame%2===0?.54:1.8,frame%5===0)
    }
    if((frame%57===6||!savedStages.has(s.stage))&&!won){
      savedStages.add(s.stage)
      const before=JSON.stringify(run.snapshot())
      const checkpoint=JSON.parse(JSON.stringify(run.save()))
      run.dispose()
      run=factory(15,fx,done,checkpoint)
      if(before!==JSON.stringify(run.snapshot()))throw Error('Market reload mismatch at frame '+frame)
      reloads++
    }
  }
  const s=run.snapshot()
  run.dispose()
  if(won!==1||!reloads||crossed.size!==5||savedStages.size!==5||
      !raised||!caughtInAir||!shoved||!tossed)throw Error('Market incomplete '+JSON.stringify(s))
  return {index:15,time:s.time,reloads,stages:crossed.size}
}
