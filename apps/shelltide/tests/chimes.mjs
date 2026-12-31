// Known good sound paths, expressed as port directions rather than a macro
// of key timings. The pilot has to reach each clutch and wait for the
// visible beat. A geared pair needs only one operator.
export function steerChimes(s){
  const target=[
    [0,5,0,5,0,6,9,0,3,12,3,12,0,6,9],
    [0,5,6,9,0,0,3,15,12,0,0,6,9,5,0],
    [5,3,10,13,5,3,14,10,15,9,0,5,0,5,0],
    [3,15,12,5,5,6,15,15,15,9,3,13,3,13,0]
  ][s.stage]
  return s.players.map((p,i)=>{
    if(s.finished||s.phrase)return []
    const gap=t=>Math.hypot(t.x-p.x,t.z-p.z)
    const jobs=s.tiles.filter(t=>t.owner===i&&t.mask!==target[t.id]&&
      (t.link===-1||t.id<t.link||s.masks[t.link]===target[t.link]))
    const job=jobs.sort((a,b)=>gap(a)-gap(b))[0]
    const to=(!s.locked&&job)||s.drums[i],commands=[]
    if(Math.abs(to.x-p.x-p.vx*.061)>.13)commands.push(to.x<p.x?'left':'right')
    if(Math.abs(to.z-p.z-p.vz*.061)>.13)commands.push(to.z<p.z?'up':'down')
    if(!s.locked&&job&&gap(job)<.95&&p.turning<.03)commands.push('alt')
    if(s.locked&&s.beat===2&&(s.answer&(1<<i))&&!(s.reply&(1<<i)))commands.push('act')
    return commands
  })
}
export function playChimes(){
  const seat=[{left:'KeyA',right:'KeyD',up:'KeyW',down:'KeyS',act:'KeyE',alt:'KeyQ'},
    {left:'ArrowLeft',right:'ArrowRight',up:'ArrowUp',down:'ArrowDown',act:'Enter',alt:'ShiftRight'}]
  const send=(a,down)=>a.forEach((commands,i)=>commands.forEach(c=>{
    window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code:seat[i][c],bubbles:true}))
  }))
  for(let i=0;i<1300;i++){
    const s=window.__AI_TEST_STATE__.crossing
    if(s.finished){
      window.advanceTime(720)
      return {index:s.index,stage:s.stage,turns:s.turns,seconds:s.time,misses:s.misses}
    }
    const commands=steerChimes(s)
    send(commands,true)
    window.advanceTime(66)
    send(commands,false)
  }
  throw Error('Bells remained silent '+JSON.stringify(window.__AI_TEST_STATE__.crossing))
}
