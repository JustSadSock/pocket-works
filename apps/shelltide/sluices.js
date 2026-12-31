// Additional mechanisms use the same body, cargo and checkpoint records as
// the rest of the coast. Nothing here depends on frame rate or a renderer.
const {max,min,hypot}=Math
const here=(s,t)=>s.players[t.who]
const onDeck=(p,id)=>p.grounded&&p.ground===id&&!p.fallen&&!p.reel
const pressed=(s,t)=>t.active&&onDeck(here(s,t),t.base)

// First the near plate supports a runner on the opposite bank. Their
// landing secures this span, and supplies pressure to the return span.
export function powered(a,s){
  const t=s.things[a.pressure]
  if(t.done)return true
  if(a.hoist&&a.armed)return onDeck(here(s,t),t.base)
  return pressed(s,t)&&(!t.step||s.things[a.pressure-1].done)
}
export const hoistReady=a=>a.armed&&a.crank>=.94
export function bridgeTravel(a,s,dt){
  if(a.hoist){
    const t=s.things[a.pressure],driver=here(s,t),rider=s.players[1-t.who]
    // A pawl catches only under load. The runner is then free to move
    // the handspike along the cable. Keep it caught on the final leap.
    const loaded=a.active&&onDeck(rider,a.id)
    if(pressed(s,t)&&loaded)a.armed=true
    if(!t.done&&(!onDeck(driver,t.base)||rider.fallen||rider.reel||rider.ground===t.base))a.armed=false
    // An empty cable can pay out, but cannot wind up underneath a jump.
    const travel=min(1,max(0,(driver.x-t.x)/(a.x-t.x)))
    const desired=t.done?1:!a.armed?0:loaded?travel:min(travel,a.crank)
    a.crank+=min(dt*.95,max(-dt*1.34,desired-a.crank))
  }
  if(powered(a,s))a.wait=.72
  else a.wait=max(0,a.wait-dt)
  a.phase=min(1,max(0,a.phase+dt*(a.wait?1/.45:-1/.64)))
  a.active=a.phase===1||a.active&&a.phase>.79
}
export function sluice(s,parts,emit){
  for(let i=0;i<2;i++){
    const feed=parts[i],bank=parts[i+1]
    if(feed.done)continue
    const span=s.land[feed.span]
    const live=powered(span,s)
    if(live!==feed.next){
      if(live&&!span.wait)emit('ratchet',feed.who)
      else if(!live&&span.active)emit('unwind',feed.who)
      feed.next=live
    }
    const runner=here(s,bank)
    // Once pressure is lost the lingering deck is only a safety net.
    // Carry contact through the leap to the correct bank, never through
    // a detour, a rescue or an ascent made without the rider on board.
    const raised=!span.hoist||hoistReady(span)
    if(!live||!span.active||!raised||runner.fallen||runner.reel||
        runner.grounded&&runner.ground!==span.id&&runner.ground!==bank.base)bank.marked=-1
    else if(onDeck(runner,span.id))bank.marked=bank.who
    if(!pressed(s,bank)||bank.marked!==bank.who)continue
    for(const p of parts)p.notes=i+1
    feed.done=true
    emit('latch',bank.who,null,{targetId:bank.id})
    if(i===1){
      bank.done=true
      return true
    }
  }
  return false
}

export const wanted=(t,i=t.who)=>(Number(t.sequence[t.notes])>>i)&1
export const reader=t=>t.layout&&(t.notes%3!==0)?1-t.who:t.who
export const interval=t=>t.layout===2?3.25:4.1
export function print(s,parts,dt,emit){
  const first=parts[0]
  const red=pressed(s,parts[0])?parts[0]:pressed(s,parts[1])?parts[1]:null
  const blue=pressed(s,parts[2])?parts[2]:pressed(s,parts[3])?parts[3]:null
  const elapsed=first.window>0&&first.window<=dt
  // Ignore travel between two impressions. Only a deliberate, settled
  // pair of footprints can leave a mark. The first print has no timer.
  const pair=red&&blue&&s.players.every(p=>hypot(p.vx,p.vz)<1.9)
  const stamp=pair?red.note+blue.note*2:-1
  for(const t of parts){
    t.window=max(0,t.window-dt)
    t.hit=max(0,t.hit-dt)
    if(t.marked!==stamp){t.charge=0;t.marked=stamp}
    if(!t.hit&&stamp>=0&&t.charge>=0)t.charge=min(1,t.charge+dt/.43)
  }
  if(!elapsed&&first.charge<1)return false
  const correct=!elapsed&&stamp===Number(first.sequence[first.notes])
  const beat=correct?first.notes+1:first.notes-first.notes%2
  const done=beat===first.sequence.length
  for(const t of parts){
    t.notes=beat;t.charge=0;t.done=done
    t.window=!done&&beat%2?interval(t):0
    t.hit=correct?.28:.64
    // After a wrong print, wait for at least one player to change
    // the impression. Don't play an error sound every second.
    if(!correct)t.charge=-1
  }
  if(!correct)emit('smudge',0)
  else for(const t of [red,blue])emit('signal',t.who,null,{note:t.note,targetId:t.id})
  return done
}

// The hatch receives both sacks or neither. A failed gesture leaves the
// package in its courier's hands, so there is no retrieval trip.
function delivered(s,t,mate){
  const p=here(s,t)
  if(!onDeck(p,t.base)||p.cargo?.link!==t.link||hypot(p.x-t.x,p.z-t.z)>=1.67)return false
  // Every route assigns these letters to opposite hands at pickup. The
  // delivery must still reference the actual letter, not just a link.
  const source=s.things[p.cargo.id]
  return source?.kind==='cargo'&&source.done&&source.who===mate.who&&
    source.link===t.link&&source.twin===mate.link
}
export function seal(s,t,dt,emit){
  const q=s.things[t.twin]
  // Process both clocks together so both players get exactly the same
  // acceptance window, including its last simulation step.
  if(t.id>q.id||q.done||!t.window&&!q.window)return
  for(const chute of [t,q]){
    if(!chute.window)continue
    if(chute.window<=dt||!delivered(s,chute,chute===t?q:t)){
      chute.window=0
      emit('unwind',chute.who)
    }else chute.window-=dt
  }
  if(!t.window||!q.window)return
  for(const chute of [t,q]){
    chute.active=chute.done=true;chute.window=0
    here(s,chute).cargo=null
    emit('drop',chute.who,null,{targetId:chute.id,gesture:'socket'})
  }
  emit('latch',t.who)
}

// Preserve passengers, anchors and all collected items when the previous
// flag platform becomes the entrance of a newly built postal courtyard.
export function extendSave(map,s,data){
  const a=map.annex
  if(!a||data?.land?.length!==a.first+1||data?.things?.length!==a.things||
    data.land[a.first]?.kind!=='finish'||!Array.isArray(data.land)||!Array.isArray(data.things))return data
  return {...data,land:[...data.land.slice(0,-1),{...data.land[a.first],kind:'wood'},...s.land.slice(a.first+1)],
    things:[...data.things,...s.things.slice(a.things)]}
}
