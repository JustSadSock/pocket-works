// Continuous local co-op. Metric positions, +Y up and -Z forward.
// Simulation never needs a browser, scene graph, or a rendering clock.
import {portTarget,turn,workPort,portGoal,savedPort,hoist} from './port.js'
import {pinch,skirmish,brineGoal,reach} from './brine.js'
import {isFair,playFair,fairGoal} from './fair.js'
import {advanceCrossings,crossingsFor,canReel,inWind,launch,mooring,widenInlet,farLine,arrived,checkLine} from './passage.js'
import {bridgeTravel,hoistReady,sluice,print,seal,extendSave} from './sluices.js'
import {hydrostatics,buoyancy,support,supportStep,depress,floating,dashSpeed,dashTravel,dashTime,steer,sideContact,brush} from './mechanics.js'
const { PI,sin,cos,hypot,atan2,abs,min,max,sqrt }=Math
const DT=1/120, GRAVITY=25, JUMP=sqrt(2*GRAVITY*2.15), SPEED=6.5
const TOGETHER=14.2, WATER=-2.74, FOOT=.16
const names=['Луша','Тюк']
const clamp=(x,a,b)=>max(a,min(x,b))
const unit=t=>clamp(t,0,1)
const ease=t=>t*t*(3-2*t)
const distance=(p,q)=>hypot(p.x-q.x,p.z-q.z)
const who=(o,i)=>o.who==null||o.who===-1||o.who===i
const owner=o=>names[o.who]||'Вместе'
const mobile=new Set(['ferry','lift','bridge','sink','float','wind'])
const boss=new Set(['bell','seal','collector'])
const copy=o=>JSON.parse(JSON.stringify(o))
const activeFor=(p,t)=>!p.fallen&&!p.reel&&abs(p.y-t.y)<1.12
const near=(p,t,r)=>activeFor(p,t)&&distance(p,t)<=r
const point=p=>({x:p.x,y:p.y,z:p.z})
const angle=a=>atan2(sin(a),cos(a))
const objectNames={pad:'Свет',cargo:'Взять',lever:'Рычаг',socket:'Вставить',enemy:'Удар'}

// Signed distance to the slightly rounded walking surface. A small foot
// radius allows edge landings and covers cracks between touching piers.
function edge(a,x,z) {
  const r=min(.29,a.w*.18,a.d*.18)
  const u=abs(x-a.x)-a.w*.5+r,v=abs(z-a.z)-a.d*.5+r
  return hypot(max(u,0),max(v,0))+min(0,max(u,v))-r
}

// Aim at the first surface crossed on descent with the current velocity.
// The projection is only a visual aid. Use copies when advancing moving decks.
export function landingSpot(s,p){
  if(p.grounded||p.fallen||p.reel)return
  // In the marked air stream the ordinary ballistic shadow would land
  // in the water. Forecast a held canopy using the same fixed step,
  // steering and change of sink rate at the far lip as motion().
  if(inWind(s,p)&&p.vy<=0){
    const a=s.land[s.crossings[0].to],q={x:p.x,y:p.y,z:p.z,vy:p.vy}
    for(let step=1;step<=360;step++){
      q.x+=p.vx*DT;q.z+=p.vz*DT
      const wind=catchWind(s,q)
      const prev=q.vy
      q.vy=glideSpeed(prev,wind)
      q.y+=(prev+q.vy)*DT/2
      if(q.y>a.y)continue
      if(edge(a,q.x,q.z)<=FOOT)return {x:q.x,y:a.y,z:q.z,time:step*DT,id:a.id}
      break
    }
    return
  }
  let result
  for(const a of s.land){
    if(!a.active)continue
    let h=support(a,p.x,p.z),t,x,z
    const moving=mobile.has(a.kind)&&a.kind!=='wind'&&a.rudder==null
    let dx=0,dz=0
    for(let j=0;j<(moving?3:1);j++){
      const disc=p.vy*p.vy+2*GRAVITY*(p.y-h)
      t=disc<0?-1:(p.vy+sqrt(disc))/GRAVITY
      if(s.sailing&&p.vy<=0&&p.y>h){
        const terminal=(p.vy+2.3)/12
        t=(p.y-h+terminal*(1-Math.exp(-12*t)))/2.3
      }
      if(t<=0||t>2||!moving)break
      const future={...a}
      advance(future,{...s,time:s.time+t},t)
      if(!future.active){t=-1;break}
      h=future.y;dx=future.x-a.x;dz=future.z-a.z
    }
    if(!(t>0&&t<=(result?.time||2)))continue
    const travel=p.dash?dashTravel(t,p.dash,p.cargo)/dashSpeed(p.dash,p.cargo):t
    const rate=p.drag||4.2,drift=(1-Math.exp(-rate*t))/rate
    x=p.x+p.vx*travel+p.carryX*drift;z=p.z+p.vz*travel+p.carryZ*drift
    if(a.kind==='finish')z=max(z,farLine(a))
    if(edge(a,x-dx,z-dz)>FOOT)continue
    result={x:x-dx,y:support(a,x-dx,z-dz),z:z-dz,time:t,id:a.id}
  }
  return result
}

const kinetics={odometer:0,slip:0,brushed:0,drag:4.2,carryX:0,carryZ:0}
function player(i) {
  const x=i?1.15:-1.15
  return {
    x,y:0,z:0,vx:0,vy:0,vz:0,grounded:true,ground:0,facing:PI,
    ...kinetics,cargo:null,action:0,hit:0,speed:0,fallen:0,reel:0,stride:0,
    safe:{x,y:0,z:0,ground:0},coyote:.115,jumpBuffer:0,jumpHeld:0,
    dash:0,dashCD:0,airDash:true,guard:0,swing:0,boost:0,trade:0,
    held:{act:false,jump:false,dash:false},pressed:{act:false,jump:false,dash:false}
  }
}

function platform(a,id) {
  const p={...a,id,ox:a.x,oy:a.y,oz:a.z,active:a.kind!=='bridge',
    mx:0,my:0,mz:0,phase:0,riding:0,sinking:0,wait:0,
    crossed:false,returnTrip:false,unloaded:false}
  if(floating(p))Object.assign(p,hydrostatics)
  if(!p.active)p.y=-3.65
  return p
}

function advance(p,s,step) {
  const x=p.x,y=p.y,z=p.z
  switch(p.kind) {
    case 'lift':case 'ferry': {
      if(p.motor!=null)hoist(p,s,step)
      else if(p.duet) {
        const riders=s.players.filter(q=>q.ground===p.id).length
        p.riding=riders
        // Dock on the far shore until both have really disembarked. A
        // return trip then lets them retrieve a skipped letter or pearl.
        if(!riders&&p.phase===1&&s.players.every(q=>q.ground>p.id))p.unloaded=true
        if(!riders&&p.phase===0&&s.players.every(q=>q.ground>=0&&q.ground<p.id))p.returnTrip=false
        if(riders===2&&p.unloaded){p.returnTrip=true;p.unloaded=false}
        if(riders===2||(riders&&p.crossed))p.wait=2.5
        else if(!riders&&!p.unloaded)p.wait=max(0,p.wait-step)
        // A jump by one rider cannot reverse the drive while their friend
        // is aboard. If separated, an unlocked empty car will fetch them.
        const outbound=!p.returnTrip&&(p.wait>0||p.unloaded)
        p.phase=unit(p.phase+(outbound?step:-step)/max(1.55,hypot(p.dx||0,p.dy||0,p.dz||0)/3.2))
      } else p.phase=(1-cos(2*PI*s.time/(p.period||4)))*.5
      if(p.phase===1)p.crossed=true
      const t=p.duet?ease(p.phase):p.phase
      p.x=p.ox+(p.dx||0)*t
      p.y=p.oy+(p.dy||0)*t
      p.z=p.oz+(p.dz||0)*t
      break
    }
    case 'bridge':
      if(p.pressure!=null){
        bridgeTravel(p,s,step)
        const rise=p.hoist?ease(p.crank)*p.hoist:0
        p.y=-3.65+(3.65+p.oy+rise)*ease(p.phase)
      }else if(s.links[p.link]){
        p.phase=unit(p.phase+step/.43)
        p.y=-3.65+(3.65+p.oy)*ease(p.phase)
        p.active=p.phase===1
      }
      break
    case 'sink':
      if(p.sinking || s.players.some(q=>q.ground===p.id))p.sinking+=step
      if(p.sinking>5.25)p.sinking=0
      p.phase=unit((p.sinking-3.16)/.46)-unit((p.sinking-4.53)/.72)
      p.y=p.oy-(p.oy+3.62)*ease(p.phase)-.072*sin(unit(p.sinking/3.16)*PI)*sin(p.sinking*12)
      p.active=p.phase<.7
      break
    case 'float':
      p.y=p.oy
  }
  if(floating(p))buoyancy(p,s.players,s.time,step)
  p.mx=p.x-x;p.my=p.y-y;p.mz=p.z-z
}

function anchor(p,a){
  // Always reserve a foothold inside the stable island, never on its lip.
  const w=max(0,a.w/2-.48),d=max(0,a.d/2-.48)
  p.safe.x=clamp(p.x,a.x-w,a.x+w)
  p.safe.z=clamp(p.z,a.z-d,a.z+d)
  p.safe.y=support(a,p.safe.x,p.safe.z);p.safe.ground=a.id
  p.safe.dx=p.safe.x-a.x;p.safe.dz=p.safe.z-a.z
}
function footing(s,base){
  const deck=s.land[base.ground]
  if(base.dx==null)return base
  const x=deck.x+base.dx,z=deck.z+base.dz
  return {x,y:support(deck,x,z),z,ground:base.ground}
}
function stand(p,target){
  p.x=target.x;p.y=target.y;p.z=target.z
  p.ground=target.ground;p.grounded=true;p.coyote=.115
  p.vx=p.vy=p.vz=p.dash=p.jumpBuffer=p.fallen=p.reel=p.speed=0
  p.guard=1;p.airDash=true;p.carryX=p.carryZ=p.slip=0
}

function onDeck(p,land,oldY) {
  let deck=null
  for(const a of land) {
    if(!a.active || a.y<=WATER || (deck && a.y<deck.y)) continue
    // A planted foot can step over the seam between adjacent boards.
    // Once airborne only a descending top-surface crossing may land.
    const old=land[p.ground]
    const height=support(a,p.x,p.z),delta=supportStep(a,p.x,p.z)
    const step=p.grounded&&abs(height-p.y)<=.24&&
      abs(a.x-old.x)<=(a.w+old.w)/2+.12&&abs(a.z-old.z)<=(a.d+old.d)/2+.12
    if(!step&&(p.y>height+.004 || oldY<height-delta-.075 || p.vy*DT>delta+.0001))continue
    if(edge(a,p.x,p.z)<=FOOT)deck=a
  }
  return deck
}

// The folded letter catches air only after both jumps have crested.
// It can brake a descent, never turn a fall into another upward jump.
function canSail(s) {
  const [a,b]=s.players
  return a.jumpHeld>.18&&b.jumpHeld>.18&&!a.grounded&&!b.grounded&&
    !a.reel&&!b.reel&&!a.fallen&&!b.fallen&&a.y>WATER&&b.y>WATER&&
    min(a.vy,b.vy)<0&&max(a.vy,b.vy)<1.35&&distance(a,b)<9
}
function unfold(s,emit) {
  for(const p of s.players)p.jumpHeld=p.held.jump?p.jumpHeld+DT:0
  const open=canSail(s)
  if(open&&!s.sailing)emit('sail',0)
  s.sailing=open
  if(!open)return
  const [a,b]=s.players,d=distance(a,b)
  if(d>5.8){
    const nx=(b.x-a.x)/d,nz=(b.z-a.z)/d
    const separating=(b.vx+b.carryX-a.vx-a.carryX)*nx+(b.vz+b.carryZ-a.vz-a.carryZ)*nz
    const tug=DT*clamp((d-5.8)*3.2+separating*1.14,0,14)
    a.carryX+=nx*tug;a.carryZ+=nz*tug
    b.carryX-=nx*tug;b.carryZ-=nz*tug
  }
}

// Preserve a continuous run through the flags. A held direction may take
// the player to the front of the new pier, but a fall needs fresh input.
export function disembark(sim,previous,shift){
  for(const [i,p] of sim.players.entries()){
    // Rebase positions, not the jump or the input edge. In particular,
    // a held jump through the flags must not launch a second jump.
    const a=previous[i]
    for(const k of ['x','y','vx','vy','vz','facing','coyote','speed','stride','odometer','carryX',
      'carryZ','drag','jumpBuffer','jumpHeld','action','dashCD','airDash','grounded'])p[k]=a[k]
    p.z=a.z+shift
    p.ground=p.grounded?0:-1
    p.held={...a.held}
    // A runner held against the closed line has zero forward speed.
    // The next input sample, not the old velocity, decides whether to
    // keep the safety stop at the lip of the departure deck.
    p.fromFlags=true
    p.departing=true
    anchor(p,sim.land[0])
  }
}

function glideSpeed(before,wind){
  const sink=wind?.28:2.3
  return -sink+(before+sink)*Math.exp(-12*DT)
}
function catchWind(s,p){
  if(!inWind(s,p))return false
  // Both can steer. A neutral stick still catches the stream.
  p.z-=5.1*DT
  p.x+=clamp((s.land[s.crossings[0].to].x-p.x)*.85,-2.35,2.35)*DT
  return true
}

function motion(s,i,input,emit) {
  const p=s.players[i]
  // A held stick must not walk the returning player straight back off the ledge.
  if(p.recover){
    const ux=Number(input.x)||0,uz=Number(input.z)||0
    if(p.pressed.jump||p.pressed.dash||ux*p.recover.x+uz*p.recover.z<.22)delete p.recover
    else input={}
  }
  const axisX=clamp(Number(input.x)||0,-1,1),axisZ=clamp(Number(input.z)||0,-1,1)
  const magnitude=hypot(axisX,axisZ),x=axisX/max(1,magnitude),z=axisZ/max(1,magnitude)
  const stride=magnitude>.035
  p.action=max(0,p.action-DT*3.9);p.hit=max(0,p.hit-DT*3.1)
  p.guard=max(0,p.guard-DT);p.swing=max(0,p.swing-DT)
  p.dashCD=max(0,p.dashCD-DT);p.trade=max(0,p.trade-DT)
  p.boost=max(0,p.boost-DT);p.brushed=max(0,p.brushed-DT)
  if(p.fallen>0){
    p.fallen=max(0,p.fallen-DT)
    p.y=WATER+.12+.09*sin(s.time*8)
    if(!p.fallen){
      // Once the pair carried the letter over the channel, one crab
      // might miss the edge. If the other one secured the garden, the
      // tide can return the straggler to the same bank after rescue time.
      const c=s.crossings[0],friend=s.players[1-i]
      if(c?.kind==='sail'&&c.open&&p.safe.ground<c.to&&friend.safe.ground>=c.to){
        const bank=s.land[c.to]
        p.safe={x:bank.x+(i?1:-1),y:bank.y,z:bank.z+1.7,ground:c.to}
      }
      stand(p,footing(s,p.safe))
      if(stride)p.recover={x,z}
      emit('land',i)
    }
    return
  }
  if(p.reel>0){
    p.reel=max(0,p.reel-DT)
    const t=1-p.reel/.42,k=ease(t)
    const target=footing(s,p.to)
    p.x=p.from.x+(target.x-p.from.x)*k
    p.z=p.from.z+(target.z-p.from.z)*k
    p.y=p.from.y+(target.y-p.from.y)*t+sin(PI*t)*1.85
    if(!p.reel)stand(p,target)
    return
  }
  const oldY=p.y,oldZ=p.z,deck=s.land[p.ground]
  if(p.grounded) {
    p.x+=deck.mx;p.z+=deck.mz;p.y=support(deck,p.x,p.z)
    p.coyote=.115;p.airDash=true
  }else p.coyote=max(0,p.coyote-DT)
  p.jumpBuffer=p.pressed.jump?.17:max(0,p.jumpBuffer-DT)
  if(p.jumpBuffer>0&&p.coyote>0){
    const spring=deck?.kind==='bounce'
    launch(s,p,deck,spring)
    p.vy=JUMP*(spring?Math.SQRT2:p.boost?1.19:1)
    if(deck){
      p.carryX=clamp(deck.mx/DT,-4.5,4.5)
      p.carryZ=clamp(deck.mz/DT,-4.5,4.5)
      p.vy+=clamp(supportStep(deck,p.x,p.z)/DT,-1.15,1.75)
      depress(deck,p,2.3)
    }
    p.grounded=false;p.ground=-1
    p.jumpBuffer=p.coyote=p.boost=0
    p.action=.66
    emit(spring?'bounce':'jump',i,null,{platform:deck?.id,material:deck?.kind,intensity:spring?1:.51})
  }
  if(stride&&!p.dash) {
    const delta=angle(atan2(x,z)-p.facing)
    p.facing=angle(p.facing+delta*min(1,DT*22))
  }
  if(p.pressed.dash&&!p.dashCD&&(p.grounded||p.airDash)){
    const theta=stride?atan2(x,z):p.facing
    p.facing=theta;p.dash=dashTime;p.dashCD=.55;p.action=1
    if(!p.grounded)p.airDash=false
    p.carryX=p.carryZ=0
    emit('dash',i,null,{material:deck?.kind,intensity:1})
  }
  if(p.dash){
    p.dash=max(0,p.dash-DT)
    const speed=dashSpeed(p.dash,p.cargo)
    p.vx=sin(p.facing)*speed;p.vz=cos(p.facing)*speed
    p.slip=0
  }else{
    steer(p,deck,x,z,SPEED,stride,s.sailing,DT)
  }
  if(p.fromFlags&&(p.ground>0||z>-.16||p.dash||p.pressed.jump))delete p.fromFlags
  const drift=p.grounded&&deck.kind==='wind'
  p.x+=(p.vx+p.carryX+(drift?deck.dx||0:0))*DT
  p.z+=(p.vz+p.carryZ+(drift?deck.dz||0:0))*DT
  const wind=catchWind(s,p)
  mooring(s,p,i,oldZ)
  if(s.bay&&!s.links[1]){
    const gate=s.bay.nodes.at(-1)
    if(p.z<gate.z+.3&&Math.abs(p.x)<4.5){
      p.z=gate.z+.3;p.dash=p.carryZ=0;p.vz=max(0,p.vz)
    }
  }
  checkLine(s,p,i,emit)
  if(p.departing){
    if(s.time>=.9)delete p.departing
    else if(p.z>oldZ&&p.z>s.land[0].d*.5-.15){
      p.z=oldZ;p.vz=p.carryZ=p.dash=0
    }
  }
  p.drag=stride?4.2:2.3
  const drag=Math.exp(-DT*p.drag)
  p.carryX*=drag;p.carryZ*=drag
  if(p.fromFlags){
    const start=s.land[0]
    if(p.z<start.z-start.d*.5+.23){p.z=start.z-start.d*.5+.23;p.vz=max(p.vz,0)}
    // Keep the opening straight run aimed at the offset garden. Glide
    // into its lane only while holding straight ahead, never snap at entry.
    if(s.index===1&&abs(x)<.04&&p.grounded){
      const garden=s.land[1],margin=garden.w*.5-.72
      p.x+=clamp(clamp(p.x,garden.x-margin,garden.x+margin)-p.x,-3.4*DT,3.4*DT)
    }
    p.x=clamp(p.x,start.x-start.w*.5+.23,start.x+start.w*.5-.23)
  }
  p.speed=unit(hypot(p.vx,p.vz)/SPEED)
  if(!p.grounded) {
    const before=p.vy
    if(s.sailing&&before<=0)p.vy=glideSpeed(before,wind)
    else p.vy-=GRAVITY*DT
    p.y+=(before+p.vy)*DT/2
  }
  // Lock feet to the moving deck, even on descent. Use the crossing
  // test only when changing supports or at the end of a jump.
  let next=p.grounded&&deck.active&&edge(deck,p.x,p.z)<=FOOT ? deck : onDeck(p,s.land,oldY)
  // Catch a descending lip with the claws. The body must still be above the
  // roof, travelling into it. Walking off an edge never counts as a catch.
  if(!next&&!p.grounded&&p.vy<-2&&s.index<12){
    for(const a of s.land){
      if(!a.active||a.y<WATER||oldY<a.y-a.my||p.y>a.y)continue
      const dx=clamp(p.x,a.x-a.w/2+.06,a.x+a.w/2-.06)-p.x
      const dz=clamp(p.z,a.z-a.d/2+.06,a.z+a.d/2-.06)-p.z
      const gap=hypot(dx,dz)
      if(gap>(s.index<2?.57:.39)||p.vx*dx+p.vz*dz<gap*1.3)continue
      p.x+=dx;p.z+=dz;p.action=1
      next=a
      break
    }
  }
  if(next) {
    if(!p.grounded){
      const impact=max(0,supportStep(next,p.x,p.z)/DT-p.vy)
      if(impact>1.7){
        p.stride=0
        emit('land',i,null,{impact,platform:next.id,intensity:unit(impact/13),material:next.kind})
      }
      depress(next,p,impact)
      p.carryX=p.carryZ=0
    }
    p.y=support(next,p.x,p.z);p.vy=0;p.grounded=true;p.ground=next.id
    // A lift or ferry is the only way across some gaps. Remember a
    // relative point aboard it, even when the other rider has left.
    const safe=next.pressure==null||s.things[next.pressure].done
    if(safe&&next.kind!=='wind'&&next.kind!=='sink'&&(next.kind==='finish'||edge(next,p.x,p.z)<-.21))anchor(p,next)
  }else {
    p.grounded=false;p.ground=-1
    sideContact(p,s.land,oldY,emit,i)
  }
  if(p.y<WATER){
    const intensity=unit(-p.vy/15)
    p.fallen=1.24;p.hit=1
    p.vx=p.vy=p.vz=p.dash=p.speed=p.coyote=0
    emit('fall',i,null,{intensity})
  }
}

// A runner reaching the camera leash loses only their outward velocity.
// Never tow a stationary partner off a platform.
function tether(s,prior){
  const [a,b]=s.players
  const d=distance(a,b)
  const tension=d-TOGETHER
  if(tension<0 || a.fallen||b.fallen||a.reel||b.reel)return
  const dx=(a.x-b.x)/d,dz=(a.z-b.z)/d
  for(let i=0;i<2;i++){
    const p=s.players[i],k=i?-1:1,old=prior[i]
    const away=max(0,((p.x-old.x)*dx+(p.z-old.z)*dz)*k)
    const velocity=max(0,(p.vx*dx+p.vz*dz)*k)
    const amount=min(tension,away)
    p.x-=amount*dx*k;p.z-=amount*dz*k
    p.vx-=velocity*dx*k;p.vz-=velocity*dz*k
  }
}


function closestAction(s,i) {
  const p=s.players[i],q=s.players[1-i]
  if(p.fallen||p.reel)return null
  if(s.bay){const target=portTarget(s,p);if(target)return target}
  if(q.fallen&&p.grounded&&(!s.bay||distance(p,q)<7)&&canReel(s,1-i,p.safe))return 'rescue'
  let best=null,score=Infinity
  for(const t of s.things) {
    if(t.done||!who(t,i)||!activeFor(p,t))continue
    const enemy=t.kind==='enemy'
    // A sealed exchange cannot accept one of the earlier single
    // letters. Keep both hands free for that delivery until it is done.
    if(t.kind==='cargo'&&t.twin!=null&&s.things.some(o=>o.kind==='socket'&&o.id<t.id&&!o.done))continue
    if(!(t.kind==='pad'&&t.duet==='light'&&t.active&&(!t.signal||t.next))&&
        !enemy&&t.kind!=='lever'&&!(t.kind==='cargo'&&!p.cargo)&&
        !(t.kind==='socket'&&p.cargo?.link===t.link))continue
    const d=distance(p,t)
    if(d<=(enemy?reach:1.46)&&d+(enemy?1.2:0)<score){
      best=t;score=d+(enemy?1.2:0)
    }
  }
  if(best)return best
  if(p.grounded&&q.grounded&&p.y-q.y>2.15&&p.y-q.y<=3.12&&distance(p,q)<3.2&&canReel(s,1-i,p))return 'pull'
  if(near(p,q,2.04)&&!q.reel){
    if(p.cargo&&!p.trade){
      const need=s.things[p.cargo.id]?.twin,other=s.things[q.cargo?.id]?.twin
      if((need==null&&other==null)||(need!=null&&need===q.cargo?.link&&other===p.cargo.link))return 'pass'
    }
    if(!p.cargo&&!q.cargo&&p.grounded&&q.grounded)return 'boost'
  }
  return 'strike'
}

function flanked(s,t){
  const [a,b]=s.players
  return near(a,t,3.25)&&near(b,t,3.25)&&(a.x-t.x)*(b.x-t.x)+(a.z-t.z)*(b.z-t.z)<=.08
}
function strike(s,t,i,emit) {
  if(t.done)return
  if(!boss.has(t.enemy))return pinch(s,t,i,emit)
  // The bell echoes after a short delay. The collector guards both hooks
  // until the crabs actually surround him, even if the first strike lands.
  if(t.marked===1-i&&((t.enemy==='bell'&&t.window>4.22)||
      (t.enemy==='collector'&&!flanked(s,t)))){
    emit('attack',i,t.enemy,{targetId:t.id})
    return
  }
  t.hit=1;t.action=0
  if(t.marked!==1-i) {
    if(t.marked<0){
      t.marked=i;t.window=4.5
    }
    emit('attack',i,t.enemy,{targetId:t.id})
    return
  }
  t.done=true;t.active=false
  emit('fight',i,t.enemy,{targetId:t.id})
}
// Echoes are a call, answer and resolution. Only the indicated hand can
// advance the sequence. Losing the interval clears the phrase, not the map.
function phrase(parts,count){
  for(const o of parts) {
    o.notes=count;o.next=o.who===count%2&&count<3
    o.active=count>o.who;o.window=count>0&&count<3?2:0
    if(count===3)o.done=true
  }
}

function act(s,i,emit){
  const p=s.players[i],q=s.players[1-i]
  if(p.swing)return
  const target=closestAction(s,i)
  if(!target)return
  p.swing=.205;p.action=1
  if(s.bay&&(target.kind==='dial'||target.kind==='bell'))return turn(s,i,target,emit)
  if(target==='rescue'||target==='pull'){
    // Anchor the line on the helper's last stable foothold. The player
    // keeps cargo and can be caught before losing progress to a fall.
    q.fallen=0;q.grounded=false;q.ground=-1
    q.from=point(q);q.to={...p.safe};q.reel=.42
    if(target==='pull')q.to={...point(p),ground:p.ground}
    const a=s.land[q.to.ground]
    const offset=q.to.x<a.x?1.12:-1.12
    q.to.dx=clamp((q.to.dx??q.to.x-a.x)+offset,-a.w*.5+.35,a.w*.5-.35)
    q.to.dz=clamp(q.to.dz??q.to.z-a.z,-a.d*.5+.4,a.d*.5-.4)
    q.vx=q.vy=q.vz=q.dash=q.speed=q.carryX=q.carryZ=0
    emit('rescue',i,null,{gesture:target})
  }else if(target==='pass'){
    const c=p.cargo;p.cargo=q.cargo;q.cargo=c
    p.trade=q.trade=.32;q.action=1
    emit('swap',i)
  }else if(target==='boost'){
    // Let the recipient choose the instant of release with their own jump.
    q.boost=2.15
    emit('bounce',i,null,{gesture:'boost'})
  }else if(target==='strike')emit('attack',i)
  else{
    const t=target
    p.facing=atan2(t.x-p.x,t.z-p.z)
    if(t.kind==='enemy')strike(s,t,i,emit)
    if(t.kind==='lever'){
      if(t.duet==='echo'){
        if(!t.next)return
        phrase(s.things.filter(o=>o.link===t.link),t.notes+1)
      }else{
        t.active=true
        if(t.duet)t.window=2.5
        else t.done=true
      }
      emit('switch',i,null,{targetId:t.id,gesture:'lever'})
    }
    if(t.kind==='cargo'){
      p.cargo={kind:'cargo',id:t.id,link:t.link,who:t.who??-1}
      t.done=true;emit('pickup',i,null,{targetId:t.id,gesture:'grab'})
    }
    if(t.kind==='socket'){
      if(t.twin!=null){
        if(p.ground===t.base){
          t.window=1.85
          emit('ratchet',i,null,{gesture:'lever',targetId:t.id})
        }
        return
      }
      t.done=t.active=true;p.cargo=null
      emit('drop',i,null,{targetId:t.id,gesture:'socket'})
    }
  }
}

function enemy(s,t,emit){
  if(t.done)return
  const kind=t.enemy,clock=s.time+t.id*.17
  const victim=distance(s.players[0],t)<distance(s.players[1],t)?0:1
  const target=s.players[victim]
  t.hit=max(0,t.hit-DT*4.5)
  if(!boss.has(kind))return skirmish(s,t,emit,DT)
  if(t.window>0) {
    t.window=max(0,t.window-DT)
    if(!t.window)t.marked=-1
  }
  const period=kind==='bell'?3.3:3.8
  const beat=(clock%period)/period
  t.action=t.hit||t.window?0:unit((beat-.48)*4)*unit((1-beat)*6)
  let reach=.87
  if(kind==='bell'){
    reach=beat>.76&&beat<.87?2.85:.98
  }else if(kind==='collector'){
    // The winch sweeps a cross over the deck. The diagonal pockets stay
    // safe and leave space to set up a flanking strike.
    reach=1.04
  }else if(kind==='seal'){
    if(beat<.49||t.aim==null)t.aim=atan2(target.x-t.x,target.z-t.z)
    t.x+=sin(t.aim)*t.action*.84;t.z+=cos(t.aim)*t.action*.84
    reach=1.08
  }
  t.facing=atan2(target.x-t.x,target.z-t.z)
  for(let i=0;i<2&&!t.done;i++){
    const p=s.players[i]
    const chain=kind==='collector'&&t.action>.75&&min(abs(p.x-t.x),abs(p.z-t.z))<.62
    if(p.fallen||p.reel||distance(p,t)>(chain?3.75:reach))continue
    if(p.dash&&abs(p.y-t.y)<1.26){
      if(t.hit===0)strike(s,t,i,emit)
      continue
    }
    if(t.hit||t.window||p.guard||p.swing||abs(t.y-p.y)>.69)continue
    const angle=atan2(p.x-t.x,p.z-t.z)
    const impulse=chain?-5.5:kind==='seal'?7.2:4.8
    p.vx=sin(angle)*impulse;p.vz=cos(angle)*impulse
    p.hit=1;p.guard=1.1
    emit('hit',i,t.enemy,{targetId:t.id})
  }
}

// The old checkpoint stores exactly two pad records per beacon. Keep its
// wiring and anchors. The score lives in notes, the pulse in window, and
// the next footlight follows from these values even on an older save.
function guideLights(s,g){
  const a=g.parts[0],stage=a.notes
  const returning=a.signal==='return'||a.signal==='relay'
  const source=(s.index+g.id+(stage>=2?1:0))%2
  for(const t of g.parts){
    t.spot=t.z
    if(t.signal==='jump'||(t.boat&&t.done))continue
    t.next=returning&&stage%2===0&&source===t.who&&!t.done
    if(returning&&t.who===source)continue
    let side=(s.index+t.link+t.who+(returning?0:stage))%2===0?-1:1
    if(t.boat){
      const from=g.parts.find(k=>k.who===source),p=s.players[source]
      // The thrower can slide the catch between bow and stern. Once
      // airborne, the selected end is locked even if the thrower moves.
      if(!(stage%2)&&!a.hit&&from.active){
        if(abs(p.z-from.z)<.3)from.aiming=true
        if(from.aiming&&abs(p.z-from.z)>.36)t.end=p.z<from.z?-1:1
      }
      // Start at the bow to keep the first landing clear of touch controls.
      side=t.end||-1
    }
    // Put the catch inside even the narrower wing platforms.
    t.spot=t.z+side*Math.min(1.63,s.land[t.base].d*.30)
  }
}

// This arc is also drawn by the scene so an early jumping catch and a
// late catch on the deck always agree with the visible flame.
export function lightPath(src,dst,phase,out={}){
  const from=src.toss||src,to=src.toss?.to||dst
  const dx=to.x-from.x,dz=to.spot-from.z
  const peak=min(2,hypot(dx,dz)*.24)
  out.x=from.x+dx*phase
  out.y=from.y+1.36+(to.y-from.y-.89)*phase+4*peak*phase*(1-phase)
  out.z=from.z+dz*phase
  return out
}

function playLights(s,g,emit){
  const [a,b]=g.parts
  if(a.signal==='jump'){
    for(const t of g.parts){
      const p=s.players[t.who]
      t.window=max(0,t.window-DT)
      if(t.active)t.notes=1
      else if(t.notes){
        // Jumping *onto* the plate cannot trigger it. Only takeoff from
        // that plate counts, and there is room for a late second jump.
        if(p.vy>0&&distance(t,p)<1.32){
          t.window=1.12
          emit('pearl',t.who)
        }
        t.notes=0
      }
      t.charge=unit(t.window/1.12)
    }
    return !!(a.window&&b.window)
  }
  if(a.signal==='ray'||a.signal==='sweep'){
    const p=s.players[a.who],q=s.players[b.who]
    const anchored=p.ground===a.base&&q.ground===b.base&&abs(p.x-a.x)<1.65&&abs(q.x-b.x)<1.65
    // Rays pass through apertures at 1/5 and 4/5 of the chord. Either
    // pilot can trim the other's error, within the travel of each rail.
    const u=p.z-a.spot,v=q.z-b.spot
    const aligned=anchored&&max(abs(.8*u+.2*v),abs(.2*u+.8*v))<.56
    const two=a.signal==='sweep'
    const start=two&&a.notes ? .5 : 0,end=two&&!a.notes ? .5 : 1
    a.charge=b.charge=clamp(a.charge+DT*(aligned?3.7:-2.1),start,end)
    if(a.charge<end)return false
    if(end===1)return true
    a.notes=b.notes=1
    guideLights(s,g)
    emit('pearl',0)
    return false
  }
  if(a.boat){
    guideLights(s,g)
    if(a.hit>0){
      a.hit=b.hit=max(0,a.hit-DT)
      return false
    }
  }
  // On dry land the flame can wait. On the crossing it skips back
  // across the water and the sender gets another attempt.
  if(!(a.notes%2)){
    const sender=a.next?a:b
    if(!sender.active||!s.players[sender.who].held.act||s.players[1-sender.who].fallen)return false
    const receiver=sender===a?b:a
    if(a.boat){
      if(!s.players[sender.who].pressed.act)return false
      // Lead the vessel using its real displacement one second ahead.
      // Freeze both ends so the arc doesn't rubber-band behind the boats.
      const deck=s.land[receiver.base],goal={...deck}
      advance(goal,{time:s.time+1,players:s.players},1)
      sender.toss={...point(sender),to:{x:goal.x,y:goal.y,spot:goal.z+receiver.spot-deck.z}}
    }
    a.notes=b.notes=a.notes+1
    a.window=b.window=1
    guideLights(s,g)
    const thrower=s.players[sender.who]
    thrower.action=1
    thrower.facing=atan2(receiver.x-thrower.x,receiver.spot-thrower.z)
    emit('jump',sender.who)
    return false
  }
  a.window=b.window=max(0,a.window-DT)
  const landing=a.spot!==a.z?a:b,p=s.players[landing.who]
  const second=a.notes===3
  const pct=(second?1:0)+.8*(1-a.window)
  a.charge=b.charge=pct/(a.signal==='return'?2:1)
  if(a.window){
    if(a.boat||a.window>.45||p.fallen||p.reel||p.grounded)return false
    const orb=lightPath(landing===a?b:a,landing,1-a.window)
    if(hypot(p.x-orb.x,p.y+.57-orb.y,p.z-orb.z)>.88)return false
  }else if(p.ground!==landing.base||hypot(p.x-landing.x,p.z-landing.spot)>.91){
    if(a.boat){
      a.notes=b.notes=second?2:0
      a.charge=b.charge=second ? .5 : 0
      a.hit=b.hit=.42
      delete a.toss
      delete b.toss
      guideLights(s,g)
      emit('bounce',landing.who)
    }
    return false
  }
  if(a.boat){
    delete a.toss
    delete b.toss
  }
  a.window=b.window=0
  p.action=1
  if(a.signal==='relay'||second)return true
  a.notes=b.notes=2
  a.charge=b.charge=.5
  guideLights(s,g)
  emit('pickup',landing.who)
  return false
}

function contacts(s,groups,emit) {
  for(const t of s.things){
    if(t.done&&!t.boat)continue
    const a=s.land[t.base]
    t.x=t.ox+(a?a.x-a.ox:0)
    t.z=t.oz+(a?a.z-a.oz:0)
    t.y=t.oy+(a?a.y-a.oy:0)
    if(t.done){t.spot=t.z;continue}
    if(t.kind==='enemy'){
      enemy(s,t,emit)
      continue
    }
    if(t.kind==='lever'){
      t.window=max(0,t.window-DT)
      if(t.duet==='echo'){
        if(t.notes&&!t.window)phrase(s.things.filter(o=>o.link===t.link),0)
      }else t.active=t.window>0
    }
    if(t.kind==='socket'&&t.twin!=null)seal(s,t,DT,emit)
    if(t.kind==='pad')t.active=false
    for(let i=0;i<2;i++){
      const p=s.players[i]
      if(!who(t,i)||!near(p,t,t.kind==='post'?1.64:1.15))continue
      if(t.kind==='pad'&&p.grounded&&abs(t.y-p.y)<.5){
        t.active=true
      }else if(t.kind==='pearl'||t.kind==='star'){
        if(t.kind==='star')s.star=true
        emit(t.kind==='star'?'secret':'pickup',i)
        t.done=true
        break
      }else if(t.kind==='post'&&p.grounded){
        t.active=t.done=true
        if(!mobile.has(s.land[p.ground].kind))anchor(p,s.land[p.ground])
        emit('save',i)
        break
      }
    }
  }
  for(let i=0;i<2;i++)if(s.players[i].pressed.act)act(s,i,emit)
  for(const g of groups)if(!s.links[g.id]){
    const lead=g.parts[0]
    if(lead.lock==='sluice'){
      if(!sluice(s,g.parts,emit))continue
    }else if(lead.lock==='press'){
      if(!print(s,g.parts,DT,emit))continue
    }else if(lead.signal){
      if(!playLights(s,g,emit))continue
      for(const t of g.parts){t.done=true;t.charge=1;t.next=false;t.window=0;if(t.boat)t.spot=t.z}
    }else if(lead.duet==='light'){
      const charging=g.parts.every(t=>t.active&&s.players[t.who].held.act)
      for(const t of g.parts)t.charge=unit(t.charge+DT*(charging?1:-1.6))
      if(lead.charge<1)continue
    }
    if(!g.parts.every(t=>t.done||(t.active&&t.duet!=='echo')))continue
    s.links[g.id]=true
    for(const t of g.parts)t.done=true
    emit('switch',g.parts[0].who===1?1:0)
  }
  if((!s.bay||s.links[1])&&s.players.every(p=>arrived(p,s.land.at(-1)))&&groups.every(g=>s.links[g.id])&&s.crossings.every(c=>c.open)){
    s.won=true;emit('win',0)
  }
}


function objective(s,groups) {
  if(s.won)return 'Вместе!'
  const missing=s.players.findIndex(p=>p.fallen)
  if(missing>=0)return s.players[1-missing].fallen?'Возвращаемся на берег':names[1-missing]+', вытяни друга из воды'
  const returning=s.players.findIndex(p=>p.recover)
  if(returning>=0)return names[returning]+', отпусти движение или прыгни'
  if(s.bay)return portGoal(s)
  if(distance(...s.players)>TOGETHER-.27)return 'Дождитесь друг друга'
  if(s.crossings[0]?.kind==='sail'&&!s.crossings[0].open)return 'Оба держите прыжок до сада'
  const fair=fairGoal(s)
  if(fair)return fair
  const helper=s.players.findIndex((p,i)=>p.grounded&&p.y>s.players[1-i].y+2.15&&closestAction(s,i)==='pull')
  if(helper>=0)return names[helper]+', подтяни друга на уступ'
  for(const p of s.players){
    const deck=s.land[p.ground]
    if(deck?.duet&&!deck.returnTrip&&deck.phase<.03)return deck.kind==='lift'?'Встаньте вдвоём на подъёмник':'Вдвоём на паром'
    if(deck?.duet&&deck.unloaded)return 'Встаньте вдвоём для обратного пути'
  }
  const g=groups.find(o=>!s.links[o.id])
  if(!g){
    const ready=s.players.findIndex(p=>arrived(p,s.land.at(-1)))
    return ready<0?'К флагам на дальнем берегу':names[1-ready]+', к флагам!'
  }
  const t=g.parts.find(o=>!o.done)
  if(!t)return 'К флагам'
  if(t.lock==='sluice'){
    const next=g.parts[t.notes+1]
    const span=s.land[t.span]
    if(span?.armed)return !hoistReady(span)?owner(t)+', тяни трос к колесу':owner(next)+', прыгай на верхний круг'
    if(next?.active&&!t.done&&next.marked!==next.who)return owner(next)+', пройди по своему настилу'
    return owner(t)+', держи круг · '+owner(next)+', на мост'
  }
  if(t.lock==='press')return 'По знакам своего цвета · '+t.notes+' / '+t.sequence.length
  if(t.kind==='socket'&&t.twin!=null){
    const mate=s.things[t.twin]
    if(!s.players.every(p=>p.cargo))return 'Возьмите оба письма'
    if(s.players[t.who].cargo.link!==t.link)return 'Обменяйтесь письмами'
    if(t.window||mate.window)return owner(t.window?mate:t)+', закрой второй ящик'
    return 'Закройте оба ящика вместе'
  }
  switch(t.kind){
    case 'pearl':return 'Соберите жемчуг своего цвета'
    case 'cargo':return owner(t)+', возьми посылку'
    case 'socket':{
      const i=s.players.findIndex(p=>p.cargo?.link===t.link)
      if(i<0)return 'Найдите посылку'
      return who(t,i)?names[i]+', доставь посылку к гнезду':names[i]+', передай посылку другу'
    }
    case 'pad':
      if(t.signal==='jump')return 'Прыгните с кругов вместе'
      if(t.signal==='ray'||t.signal==='sweep')return 'Проведите луч сквозь кольца'
      if(t.signal==='relay'||t.signal==='return'){
        const sender=g.parts.find(x=>x.next)
        return sender?owner(sender)+', отправь огонёк с круга':owner(g.parts.find(x=>x.spot!==x.z))+', поймай огонёк'
      }
      if(t.duet==='light')return 'Держите «Свет» вдвоём · '+Math.floor(t.charge*100)+'%'
      return g.parts.length>1?'Встаньте на оба круга вместе':owner(t)+', нажми плиту'
    case 'lever':{
      if(t.duet==='echo'){
        const prompt=['Луша, первый удар','Тюк, ответь','Луша, заверши аккорд'][t.notes]
        return prompt+(t.window?' · '+Math.ceil(t.window)+' с':'')
      }
      if(!t.duet)return owner(t)+', поверни рычаг'
      const hot=g.parts.find(o=>o.active)
      return hot?names[1-hot.who]+', ответь рычагом · '+Math.ceil(hot.window)+' с':'Поверните оба рычага за 2,5 секунды'
    }
    case 'enemy':
      if(!boss.has(t.enemy))return brineGoal(s,t)
      if(t.enemy==='bell'&&t.window>4.22)return 'Ждите отклика колокола'
      if(t.enemy==='collector'&&!flanked(s,t))return 'Зайдите к Сборщику с разных сторон'
      if(t.window)return names[1-t.marked]+', второй удар · '+Math.ceil(t.window)+' с'
      return 'Ударьте по очереди с двух сторон'
    default:return 'Идите вместе к флагам'
  }
}

// A checkpoint contains only plain data. Do not restore an incompatible
// layout or non-finite transforms from an interrupted local write.
function restore(s,data){
  if(!data||data.version!==1||data.index!==s.index||!Number.isFinite(data.time)||data.time<0)return
  if(!Number.isFinite(data.residual)||data.residual<-.001||data.residual>.25||
      !data.links||typeof data.links!=='object'||Array.isArray(data.links)||
      typeof data.won!=='boolean'||typeof data.star!=='boolean')return
  const finite=p=>p&&['x','y','z'].every(k=>Number.isFinite(p[k])&&abs(p[k])<1e5)
  const hasShape=(p,initial)=>Object.keys(initial).every(k=>{
    if(typeof initial[k]==='number')return Number.isFinite(p[k])
    if(typeof initial[k]==='boolean')return typeof p[k]==='boolean'
    return true
  })
  for(const key of ['players','land','things']){
    const list=data[key]
    if(!Array.isArray(list)||list.length!==s[key].length)return
    if(list.some((p,id)=>{
      const initial=s[key][id]
      if(!finite(p)||!hasShape(p,initial))return true
      if(key==='land'){
        if(!!isFair(initial)!==!!isFair(p))return true
        if(isFair(initial)){
          if(!Number.isInteger(p.beat)||p.beat<0||p.beat>initial.course.length||
            (p.beat===initial.course.length)!==!!data.links[p.link]||
            JSON.stringify(p.course)!==JSON.stringify(initial.course)||
            !Array.isArray(p.lit)||p.lit.length!==2||p.lit.some(v=>typeof v!=='boolean')||
            (initial.table&&(!p.ball||!hasShape(p.ball,initial.ball)))||
            (initial.rudder!=null&&p.rudder!==0&&p.rudder!==1))return true
        }
      }
      return ['kind','ox','oy','oz','w','d','id','who','link','enemy','duet',
        'pressure','hoist','span','step','note','lock','sequence','layout','twin'].some(k=>p[k]!==initial[k])
    }))return
  }
  const buttons=o=>o&&['jump','act','dash'].every(k=>typeof o[k]==='boolean')
  const target=o=>finite(o)&&s.land[o.ground]&&(o.dx==null||[o.dx,o.dz].every(Number.isFinite))
  if(data.players.some(p=>!buttons(p.held)||!buttons(p.pressed)||!target(p.safe)||
      (p.reel>0&&(!finite(p.from)||!target(p.to)))||
      (p.grounded?!s.land[p.ground]:p.ground!==-1)))return
  if(s.bay&&!savedPort(s.bay,data))return
  const clone=copy(data)
  for(const k of ['players','land','things','links','time','won','star','residual'])s[k]=clone[k]
  s.sailing=!!clone.sailing&&canSail(s)
  return true
}

export function freedom(map,checkpoint) {
  const land=map.land.map(platform)
  const things=map.things.map((t,id)=>{
    const base=map.land.findIndex(a=>abs(t.y-a.y)<.12&&edge(a,t.x,t.z)<=.15)
    return {...t,id,base,ox:t.x,oy:t.y,oz:t.z,done:false,active:false,
      notes:0,next:t.duet==='echo'&&t.who===0,charge:0,
      marked:-1,window:0,hit:0,action:0,facing:0}
  })
  for(const a of land)if(isFair(a)){
    a.lit=[false,false]
    if(a.table)a.ball={x:0,z:0,vx:0,vz:0}
  }
  const s={version:1,edition:map.edition||1,index:map.index,chapter:map.chapter,time:0,residual:0,
    players:[player(0),player(1)],land,things,won:false,star:false,sailing:false,links:{}}
  if(map.bay)s.bay=copy(map.bay)
  if(s.index===0&&checkpoint?.land?.[6]?.kind==='bridge'&&checkpoint.land[6].d===8&&land[6]?.d===9.2){
    const saved=checkpoint.land[6],top=land[6].oy
    checkpoint={...checkpoint,land:[...checkpoint.land]}
    checkpoint.land[6]={...saved,d:9.2,oy:top,y:-3.65+(3.65+top)*ease(saved.phase)}
  }
  // A version 1 save can have the original houses in place of the boats.
  // Preserve their IDs, footprints and passengers. The first physics step
  // carries planted feet to the current tide via the normal deck velocity.
  if(Array.isArray(checkpoint?.land)&&land.some(p=>p.formerShore)){
    checkpoint={...checkpoint,land:checkpoint.land.map((p,id)=>{
      const deck=land[id]
      if(!deck?.formerShore||p?.kind!==deck.formerShore)return p
      return {...deck,...p,kind:deck.kind}
    })}
  }
  // Extend v1 player and deck data without replacing a legitimate zero.
  if(Array.isArray(checkpoint?.land)&&Array.isArray(checkpoint.players)){
    checkpoint={...checkpoint,players:checkpoint.players.map(p=>({...kinetics,...p})),
      land:checkpoint.land.map(p=>p&&floating(p)?{...hydrostatics,...p}:p)}
  }
  const data=extendSave(map,s,widenInlet(map,checkpoint))
  s.crossings=crossingsFor(map,s,restore(s,data)?data:null)
  const groups=[]
  for(const t of s.things)if(t.link){
    let g=groups.find(o=>o.id===t.link)
    if(!g){g={id:t.link,parts:[]};groups.push(g)}
    g.parts.push(t)
  }
  for(const g of groups){
    const spec=map.things[g.parts[0].id]
    if(!spec.signal)continue
    for(const t of g.parts){
      t.base=things[t.id].base
      if(s.land[t.base]?.formerShore)t.boat=true
      if(!t.signal&&!t.done){t.charge=0;t.notes=0;t.window=0}
      t.signal=spec.signal
    }
    guideLights(s,g)
  }
  const moving=s.land.filter(a=>mobile.has(a.kind)||isFair(a))
  const prior=[{},{}]
  s.goal=objective(s,groups)
  s.target=i=>closestAction(s,i)
  s.actions=i=>{
    const selected=closestAction(s,i)
    const text=({bell:'Ударить',dial:'Повернуть'})[selected?.kind]||objectNames[selected?.kind]||({pass:'Передать',rescue:'Выручить',pull:'Подтянуть',boost:'Подсадить'})[selected]||'Клешня'
    return {jump:s.players[i].boost?'Выше!':'Прыжок',act:text,dash:'Рывок'}
  }
  s.save=()=>copy(s)
  s.tick=(dt,inputs=[])=>{
    const events=[]
    if(s.won||!Number.isFinite(dt)||dt<=0)return events
    function emit(type,i,enemy,details){
      const e={type,i}
      if(enemy)e.enemy=enemy
      if(details)Object.assign(e,details)
      events.push(e)
    }
    for(let i=0;i<2;i++){
      const p=s.players[i]
      for(const cmd of ['act','jump','dash']){
        const key=!!inputs[i]?.[cmd]
        p.pressed[cmd] ||= key&&!p.held[cmd]
        p.held[cmd]=key
      }
    }
    s.residual+=min(dt,.25)
    while(s.residual>=DT-1e-10&&!s.won){
      s.residual-=DT;s.time+=DT
      for(const a of moving){
        if(isFair(a))playFair(a,s,DT,emit)
        else advance(a,s,DT)
      }
      unfold(s,emit)
      advanceCrossings(s,DT)
      for(let i=0;i<2;i++){
        const p=s.players[i]
        prior[i].x=p.x;prior[i].z=p.z;prior[i].ground=p.ground
        motion(s,i,inputs[i]||{},emit)
      }
      brush(...s.players,s.land[s.players[0].ground],emit)
      if(s.bay)workPort(s,DT,emit)
      else tether(s,prior)
      // Count only actual steps relative to the surface, after the camera
      // leash removes outward travel. A ferry or a skid is not a footstep.
      for(let i=0;i<2;i++){
        const p=s.players[i],a=s.land[p.ground],old=prior[i]
        if(!a||old.ground!==p.ground||p.dash)continue
        p.y=support(a,p.x,p.z)
        const dx=p.x-old.x-a.mx-(a.kind==='wind'?a.dx*DT||0:0)
        const dz=p.z-old.z-a.mz-(a.kind==='wind'?a.dz*DT||0:0)
        const span=min(.07,hypot(dx,dz))*(1-p.slip*.93)
        p.odometer+=span;p.stride+=span
        if(p.stride>=1.41){
          p.stride%=1.41
          emit('foot',i,null,{material:a.kind,platform:a.id,intensity:unit(span/.054)})
        }
      }
      contacts(s,groups,emit)
      if(s.sailing&&!canSail(s))s.sailing=false
      for(const p of s.players)p.pressed.act=p.pressed.jump=p.pressed.dash=false
    }
    s.goal=objective(s,groups)
    return events
  }
  return s
}
