// Play the eight crossings using only public controls. Tests follow visible
// moving objects rather than setting time, positions or victory conditions.
const keys=[
  {left:'KeyA',right:'KeyD',up:'KeyW',down:'KeyS',act:'KeyE',alt:'KeyQ'},
  {left:'ArrowLeft',right:'ArrowRight',up:'ArrowUp',down:'ArrowDown',act:'Enter',alt:'ShiftRight'}
]
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
function arrows(position,goal,lead=.104,tolerance=.109){
  const x=goal.x-position.x-lead*position.vx,z=goal.z-position.z-lead*position.vz
  const list=[]
  if(Math.abs(x)>tolerance)list.push(x<0?'left':'right')
  if(Math.abs(z)>tolerance)list.push(z<0?'up':'down')
  return list
}
export function steerCrossing({chapter,boats,objects,goal,time,finished}){
  const result=[[],[]]
  if(finished)return result
  const turn=Number(goal.match(/(\d+)\//)?.[1]||0)
  const i=turn%2,j=1-i
  switch(chapter){
    case 0:
      return boats.map((b,k)=>arrows(b,{x:objects.rivet.x+(k?1:-1),z:objects.rivet.z}))
    case 1:
      if(goal.includes('лови'))result[i]=arrows(boats[i],objects.letter)
      else if(goal.includes('Сблизьтесь'))return boats.map((p,k)=>arrows(p,boats[1-k]))
      else if(objects.postbox)result[j]=arrows(boats[j],objects.postbox)
      break
    case 2:
      return boats.map((p,k)=>{
        const dx=p.x-objects.scanner.x
        const forward=Math.cos(time*.716-1.46)
        if(Math.abs(dx)<.87&&dx*forward>-.41)return ['alt']
        const a=objects['spot'+k]
        // Bypass each other when exchanging sides of the book.
        if((turn===1||turn===3)&&Math.abs(p.x-a.x)>2.34)
          return arrows(p,{x:a.x,z:k?-1.42:1.42})
        return arrows(p,a)
      })
    case 3:{
      const a=objects.jar
      const hitter=goal.startsWith('Тюк')?1:goal.startsWith('Луша')?0:dist(a,boats[0])<dist(a,boats[1])?0:1
      const p=boats[hitter]
      if(dist(a,p)<1.39&&Math.floor(time*6)%2===0)result[hitter]=['act']
      else result[hitter]=arrows(p,a,.18,.18)
      break
    }
    case 4:
      if(goal.startsWith('Стучите'))for(const k of [0,1])if(goal.includes(k?'Тюк':'Луша')||goal.includes('Вместе'))result[k]=['act']
      break
    case 5:
      return boats.map((p,k)=>{
        const a=objects.barge
        const d=(Math.atan2(Math.abs(a.x-p.x),p.z-a.z)-p.theta)*(k?-1:1)
        return Math.abs(d)<.046?[]:[d>0?'right':'left']
      })
    case 6:{
      const a=objects.seal,c=objects.urchin
      result[i]=arrows(boats[i],a)
      result[j]=arrows(boats[j],goal.includes('вези')?boats[i]:c)
      if(dist(boats[i],a)<.48)result[i]=['alt']
      break
    }
    case 7:{
      const directions={'←':'left','→':'right','↑':'up','↓':'down'}
      return goal.match(/[←→↑↓]/g).map(symbol=>[directions[symbol]])
    }
  }
  return result
}

// In page.evaluate, call playCrossing() once the game reports mode 'cross'.
// Each burst uses real KeyboardEvents and the same fixed-step clock as gameplay.
export function playCrossing(){
  let previous=new Set()
  function dispatch(active){
    for(const code of previous)if(!active.has(code))window.dispatchEvent(new KeyboardEvent('keyup',{code,bubbles:true}))
    for(const code of active)if(!previous.has(code))window.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true}))
    previous=active
  }
  try{
    for(let n=0;n<1150;n++){
      const passage=window.__AI_TEST_STATE__.crossing
      if(!passage)throw new Error('Expected an active crossing')
      if(passage.finished){
        dispatch(new Set())
        window.advanceTime(720)
        return {chapter:passage.chapter,seconds:passage.time}
      }
      const commands=steerCrossing(passage)
      dispatch(new Set(commands.flatMap((row,i)=>row.map(c=>keys[i][c]))))
      window.advanceTime(66)
    }
    throw new Error('Crossing timed out at '+window.__AI_TEST_STATE__.crossing.goal)
  }finally{dispatch(new Set())}
}



// Exercise real gameplay across JSON round trips. Covers moving contacts,
// held controls, half-finished beats and the final flourish after a win.
// Run in the browser with await verifyCrossingSaves().
export async function verifyCrossingSaves(){
  const {crossing}=await import('../crossing.js')
  const results=[]
  for(let chapter=0;chapter<8;chapter++){
    let won=0,loading=false,reloads=0,size=0,closing=false
    function sound(){if(loading)throw new Error('Load played audio in chapter '+chapter)}
    function done(){won++}
    let run=crossing(chapter,sound,done)
    try{
      for(let n=0;n<1150&&!won;n++){
        const commands=steerCrossing(run.snapshot())
        for(let i=0;i<2;i++){
          for(const c in keys[i])run.press(i,c,commands[i].includes(c))
        }
        for(const dt of [.016,.031,.019]){
          run.tick(dt,1.72,n%11<5)
          if(won)break
          const before=run.snapshot()
          if((n%41!==13||dt!==.016)&&(!before.finished||closing))continue
          closing=before.finished
          const save=JSON.stringify(run.save())
          size=Math.max(size,save.length)
          loading=true
          run.dispose()
          run=crossing(chapter,sound,done,JSON.parse(save))
          loading=false
          if(JSON.stringify(before)!==JSON.stringify(run.snapshot())||JSON.stringify(run.save())!==save){
            throw new Error('Checkpoint mismatch in '+chapter+' at '+before.time+'s, '+before.goal)
          }
          reloads++
        }
      }
      if(won!==1||reloads<2||!closing)throw new Error('Unexpected finish in '+chapter+', '+run.goal)
      results.push({chapter,reloads,bytes:size,seconds:run.snapshot().time})
    }finally{run.dispose()}
  }
  return results
}
