const {abs,max,min,atan2,hypot,PI,sin,cos}=Math
const near=(p,n,r)=>p.ground===n.land&&!p.fallen&&!p.reel&&hypot(p.x-n.x,p.z-n.z)<r
const dials=n=>n.kind==='dial'
const job=n=>dials(n)||n.kind==='wheel'||n.kind==='bell'

export function portTarget(s,p){
  return s.bay.nodes.find(n=>!n.done&&(dials(n)||n.kind==='bell')&&near(p,n,1.95))
}

export function turn(s,i,n,emit){
  if(n.kind==='bell'){
    if(!n.on){emit('bump',i);return}
    n.done=s.bay.nodes[n.pad].done=true
    emit('switch',i)
  }else{
    for(const m of [n,s.bay.nodes[n.also]])if(m)m.dir=(m.dir+1)%4
    emit('pickup',i,null,{note:n.dir+1})
  }
}

// A pawl is driven by the swept angle at the rim, never by waiting on a
// button. Leaving the rim breaks contact; crossing the hub earns nothing.
function wind(n,s,dt,emit){
  const i=s.players.findIndex(p=>near(p,n,3.32)&&hypot(p.x-n.x,p.z-n.z)>1.05)
  const car=s.land[n.car],twin=s.bay.nodes[n.twin]
  n.on=i>=0&&(!car||s.players[1-i].ground===car.id)
  if(!n.on){
    n.driver=-1
    if(car)n.progress=max(0,n.progress-dt*.61)
    return
  }
  const p=s.players[i],a=atan2(p.z-n.z,p.x-n.x)
  if(i===n.driver){
    const angle=n.sign*atan2(sin(a-n.angle),cos(a-n.angle))
    const ceiling=twin?min(1,twin.progress+.28):1
    const old=n.progress
    n.progress=min(ceiling,max(0,n.progress+angle/(PI*1.85)))
    if(Math.floor(old*4)<Math.floor(n.progress*4))emit('pickup',i,null,{note:Math.floor(n.progress*4)})
    if(n.progress===1&&(!twin||twin.progress>.96)){
      n.done=true
      if(twin){twin.done=true;twin.progress=1}
      emit('switch',i)
    }
  }
  n.driver=i;n.angle=a
}

// After the first ascent an empty car returns for a stranded passenger.
// Jumping in place at the top should never send it away immediately.
export function hoist(p,s,dt){
  const n=s.bay.nodes[p.motor]
  const rider=s.players.some(q=>q.ground===p.id)
  if(rider)p.wait=1
  else p.wait=max(0,p.wait-dt)
  const to=n.done?Number(p.wait>0):n.progress
  p.phase+=max(-dt*.56,min(dt*.56,to-p.phase))
}

function jaws(s,n,dt,emit){
  const cycle=(s.time+n.offset)%3.36
  n.hot=!n.done&&cycle>2.55
  n.warning=n.done?0:min(1,max(0,(cycle-1.9)/.65))
  if(n.sweep)n.x=s.land[n.land].x+2.16*sin(1.72*s.time+n.offset)
  if(!n.hot)return
  for(const [i,p] of s.players.entries()){
    if(!near(p,n,n.radius)||p.guard>0)continue
    const angle=atan2(p.z-n.z,p.x-n.x)
    p.hit=1;p.guard=1.28;p.ground=-1;p.grounded=false;p.dash=p.coyote=p.jumpBuffer=0
    p.vy=6.9;p.vx=cos(angle)*6;p.vz=sin(angle)*6
    p.carryX=p.vx*.7;p.carryZ=p.vz*.7
    emit('hit',i)
  }
}
function align(s,ring,dt,emit){
  const [a,b]=s.players
  const dx=b.x-a.x,dz=b.z-a.z
  const span=hypot(dx,dz)
  const yaw=abs(dz*cos(ring.angle)-dx*sin(ring.angle))
  const dist=hypot((a.x+b.x)/2-ring.x,(a.z+b.z)/2-ring.z)
  const ok=dist<2.45&&yaw<span*.21&&span>=18&&s.players.every(p=>p.grounded&&!p.fallen&&!p.reel)
  ring.charge=max(0,min(1,ring.charge+(ok?dt:-2*dt)/.42))
  if(ring.charge===1){ring.done=true;emit('pickup',0,null,{note:4});emit('switch',1)}
}
export function workPort(s,dt,emit){
  const {nodes}=s.bay
  for(const n of nodes){
    if(n.kind==='snare'){jaws(s,n,dt,emit);continue}
    if(n.done)continue
    if(n.kind==='wheel')wind(n,s,dt,emit)
    if(n.kind==='pad'||dials(n))n.on=s.players.some(p=>near(p,n,n.kind==='pad'?1.55:1.95))
    if(n.kind==='clue'&&!n.on&&s.players.some(p=>near(p,n,3.84))){
      n.on=true;emit('pickup',s.players.findIndex(p=>near(p,n,3.84)))
    }
    if(n.kind==='bell')n.on=nodes[n.pad].on&&(n.after==null||nodes[n.after].done)
  }
  const arrows=nodes.filter(dials)
  if(arrows.length&&!arrows[0].done&&arrows.filter(n=>n.on).length>=2&&
    arrows.every(n=>nodes[n.clue].on&&nodes[n.clue].dir===n.dir)){
    for(const n of arrows)n.done=nodes[n.clue].done=true
    emit('switch',0)
  }
  if(!s.links[2]&&(s.index===44?nodes.find(n=>n.kind==='bell').done:
    s.index===67&&nodes.every(n=>n.kind!=='wheel'||n.done)))s.links[2]=true
  const ring=s.bay.rings.find(n=>!n.done)
  const visible=s.index===67?s.links[2]:s.index!==72||arrows.every(n=>n.done)
  if(ring&&visible)align(s,ring,dt,emit)
  if(s.bay.rings.every(r=>r.done)&&!s.links[1]&&nodes.every(n=>!job(n)||n.done)){
    s.links[1]=true
    for(const n of nodes)if(n.kind==='gate'||n.kind==='snare')n.done=true
    emit('switch',1)
  }
}
export function portGoal(s){
  if(s.links[1])return 'Ворота открыты · К флагам'
  const {nodes}=s.bay
  const jobs=nodes.filter(job)
  const tally=' · '+jobs.filter(n=>n.done).length+' / '+jobs.length
  if(nodes.some(n=>n.kind==='bell'&&n.on&&!n.done))return 'Колокол свободен'+tally
  if(nodes.some(n=>n.kind==='wheel'&&!n.done&&n.on))return 'Лебёдка в зацеплении'+tally
  const visited=nodes.filter(n=>n.kind==='clue')
  if(visited.length&&visited.some(n=>!n.on))return 'Флюгеры · '+visited.filter(n=>n.on).length+' / '+visited.length
  if(nodes.some(n=>dials(n)&&!n.done))return 'Настройте компасы'+tally
  if(s.bay.rings.some(r=>!r.done)&&jobs.every(n=>n.done))return 'Нить по лучам · '+s.bay.rings.filter(r=>r.done).length+' / '+s.bay.rings.length
  return s.bay.title+tally
}

// Restore mutable values only. Topology and references always come from the chart.
export function savedPort(bay,data){
  const list=data?.bay?.nodes
  if(!Array.isArray(list)||list.length!==bay.nodes.length)return false
  for(const [id,n] of bay.nodes.entries()){
    const item=list[id]
    if(!item||n.kind!==item.kind||n.land!==item.land)return false
    for(const k of ['dir','driver','progress','angle','on','done','hot','warning']){
      if(!(k in n))continue
      if(typeof n[k]==='boolean'?typeof item[k]!=='boolean':!Number.isFinite(item[k]))return false
    }
    if(dials(n)&&![0,1,2,3].includes(item.dir))return false
    if(n.kind==='wheel'&&(item.progress<0||item.progress>1))return false
  }
  const rings=data.bay.rings
  if(!Array.isArray(rings)||rings.length!==bay.rings.length||
    rings.some(r=>!r||typeof r.done!=='boolean'||!Number.isFinite(r.charge)||r.charge<0||r.charge>1))return false
  if(!!data.links[1]!== (list.every(n=>!job(n)||n.done)&&rings.every(r=>r.done)))return false
  for(const [i,r] of bay.rings.entries()){r.done=rings[i].done;r.charge=rings[i].charge}
  for(const [id,n] of bay.nodes.entries()){
    for(const k of ['driver','progress','angle','on','done','hot','warning'])if(k in n)n[k]=list[id][k]
    if(dials(n))n.dir=list[id].dir
    if(n.sweep&&data.time>0)n.x+=2.16*sin(1.72*data.time+n.offset)
  }
  return true
}
