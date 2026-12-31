import {gaze,surface} from './cover.js'
import {tryGrab,tickPosture} from './contact.js'
import {impulse,stepImpulse} from './momentum.js'
import {clamp, damp, dist, overlap, at, local} from './physics.js'
import {wicket,west,yards} from './street.js'
import {engine, front, inside} from './layout.js'
import {pavement} from './district.js'
import {roadX, fenceX, height, dryLand} from './terrain.js'

// Keep this order in sync with the six shared skin variants in infected.js.
const kinds=['drifter','runner','breaker','caller','flanker','listener']
export const roleOf=id=>kinds[id%kinds.length]
export const roles={
  drifter:{name:'Стайный',tell:'Рыжая куртка. В стае быстрее. Вплотную хватает, как Слухач.',counter:'Держи блок. Если схватили, отступай и несколько раз толкни.'},
  runner:{name:'Спринтер',tell:'Белые полосы. Замирает перед рывком по прямой.',counter:'Шагни вбок после старта или задень ногу.'},
  breaker:{name:'Ломовой',tell:'Жёлтая каска. Поднимает обе руки, быстро ломает преграды.',counter:'Выйди из замаха. После промаха он долго открыт.'},
  caller:{name:'Глашатай',tell:'Красный шарф. Запрокидывает голову перед криком.',counter:'Сбей крик ударом, иначе на звук сбегутся другие.'},
  flanker:{name:'Обходчик',tell:'Серый капюшон. Заходит по дуге за плечо.',counter:'Посвети в лицо. Пока прикрывает глаза, смени позицию.'},
  listener:{name:'Слухач',tell:'Повязка на глазах. Почти слеп, слышит издалека.',counter:'Крадись. Уведи его шумом от пути отхода.'}
}
const gait=[2.26,2.88,1.62,2.47,2.98,1.96]
const facing=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z)
const aim=(a,b)=>Math.cos(a.angle-facing(a,b))
const turnTo=(e,angle,dt)=>{e.angle+=Math.atan2(Math.sin(angle-e.angle),Math.cos(angle-e.angle))*(1-Math.exp(-8.2*dt))}

// Approximate centre of the cranium, ground-relative, following the same
// windup, crouch and stagger poses as the visible skeleton (also offscreen).
export function headY(e) {
  const speed=clamp((e.speed||0)/2.8), v=e.id%3
  const hit=e.hit||0
  const dip=e.impactZone==='leg'?.16*clamp((1-hit)*3)*clamp(hit*3):0
  const reach=Math.sin(Math.PI*clamp(((e.attack||0)-.31)/.38))
  const upright=(1.609-dip-.017*v-.041*speed-.174*(e.windup||0)-.061*(e.rushing?1:0)
    -.136*clamp((e.stun||0)*4)-.042*Math.abs(e.sidestep||0)
    -.135*reach-.068*(e.grab||0))*[1,.987,1.035][v]
  const knee=upright+(1.09-upright)*(e.kneel||0)
  return knee+(.44+.13*reach-knee)*(e.crawl||0)
}

// All members of the crowd exist before the first sound. Patrols stay near
// the lane until distracted. A fast, a shuffling and a limping gait alternate.
export function spawn() {
  return [
    [-.85, 31], [1.46, -23], [.6, 39], [-2.6, -42], [1.8, 58],
    [-1.8, -58], [2.1, -73], [-.4, -92], [-1.4, 92], [.82, 122],
    [-19, 15.6], [-14, -43], [-19, 43]
  ].map(([offset,z],id)=>{
    const x=roadX(z)+offset
    return {id,x,z,hp:1.65,angle:0,dead:0,speed:0,attack:0,hit:0,alert:0,
      mode:'roam',home:{x,z},target:{x,z},cooldown:0,scan:id*.023,cry:0,look:0,
      pace:gait[id%6],turn:id%2?1:-1}
  })
}

const beacon={x:13.49,z:-.63}
const roadAt=z=>({x:roadX(z),z})
const openings=[-82,yards.well.z,yards.mill.z,yards.shed.z]
const approaches=[yards.well,yards.mill,yards.shed,yards.garden,yards.pine]
const nearestGap=z=>openings.reduce((a,b)=>Math.abs(a-z)<Math.abs(b-z)?a:b)
const woodland=p=>p.x<west(p.z)-.1
const yard=p=>p.x>fenceX(p.z)&&Math.abs(p.z)<17
const house=p=>yard(p)&&p.x>front(p.z)
function steerTo(e,q) {
  if(e.id>=13||Math.abs(e.z)>150||Math.abs(e.x)>46)return q
  // Aim through the moving leaf, not the neighbouring fixed panel. Approach
  // the opening squarely so the shoulders clear the post after a breach.
  for(const gate of approaches){
    if(Math.abs(e.z-gate.z)>5||Math.abs(q.z-gate.z)>7)continue
    const approach=(gate.x-e.x)*gate.side
    if(approach<=0||approach>12||(q.x-gate.x)*gate.side<=0)continue
    const align=Math.abs(e.z-gate.z)>.33
    return {x:gate.x+(align?-1.18:1.26)*gate.side,z:gate.z}
  }
  // Route across the lane through existing openings. Final approach passes
  // through the physical gate and the actual doorway, even after breach.
  if (house(e) && !house(q)) return {x:front(0)+(Math.abs(e.z)>.46?1.02:-1),z:0}
  if (yard(e) && !yard(q)) return {x:fenceX(wicket)+(Math.abs(e.z-wicket)>.43?1.44:-1),z:wicket}
  if (woodland(e)!==woodland(q)) {
    const z=nearestGap(woodland(e)?e.z:q.z)
    const x=west(z)
    if(Math.abs(e.z-z)>2.1 && Math.abs(e.x-x)<3.6)
      return {x:x+(woodland(e)?-1.42:1.53),z}
    return {x:x+(woodland(e)?1.44:-1.54),z}
  }
  if (!yard(e) && yard(q)) {
    if (Math.abs(e.z-wicket)>4.5) return roadAt(e.z-clamp(e.z-wicket,-14,14))
    return {x:fenceX(wicket)+(Math.abs(e.z-wicket)>.39?-3.22:1.35),z:wicket}
  }
  if (!house(e)&&house(q)&&e.z>1&&e.x<8.5)return {x:6.57,z:e.x<5.75?wicket:.24}
  if (!house(e) && house(q)) return {x:front(0)+(Math.abs(e.z)>.405?-2.12:1.28),z:0}
  if (Math.abs(q.z-e.z)>16 && !woodland(e) && Math.abs(q.x-roadX(q.z))<5.8)
    return roadAt(e.z+Math.sign(q.z-e.z)*13)
  return q
}

function point(e,q,seconds,mode) {
  e.target={x:q.x,z:q.z}
  e.alert=seconds
  e.mode=mode
}
function trace(game,e,q,vision) {
  const d=dist(e,q)||.001
  return game.layout.space.ray(e,(q.x-e.x)/d,(q.z-e.z)/d,d,
    height(e.x,e.z)+1.32-.93*(e.crawl||0),(height(q.x,q.z)-height(e.x,e.z))/d,vision)
}
// The collision index contains walls and trees but no terrain. Check the
// slope too, using a shorter sightline when the player is crouching.
function visible(game,e,p,d) {
  const origin=p
  p=gaze(game)
  if(p!==origin)d=dist(e,p)
  const y0=surface(game,e.x,e.z)+headY(e)
  const y1=surface(game,origin.x,origin.z)+(p.eye??(p.crouch?1.06:1.57))
  const dx=(p.x-e.x)/(d||1),dz=(p.z-e.z)/(d||1),slope=(y1-y0)/(d||1)
  if(game.layout.space.ray(e,dx,dz,d,y0,slope,true))return false
  for(let t=1.8;t<d-.45;t+=1.8) {
    if(height(e.x+t*dx,e.z+t*dz)>y0+t*slope)return false
  }
  return true
}

function hear(game,at,radius,seconds,caller) {
  const {infected,rain=0}=game.s
  for (const e of infected) {
    if (e===caller || e.hp<=0 || e.mode==='hunt' && e.alert>4.5) continue
    if (caller && e.mode!=='roam' && e.alert>0) continue
    const reach=radius*(roleOf(e.id)==='listener'?1.75:1)*(1-.23*rain)
    if (Math.abs(e.x-at.x)>reach || Math.abs(e.z-at.z)>reach) continue
    const d=dist(e,at)
    if (d>reach) continue
    // No expensive long traces when even a solid wall can't mask this noise.
    if(d>.52*reach) {
      const barrier=trace(game,e,at,true)?.b
      if(d>reach*(barrier?.wall ? .52 : barrier ? .77 : 1)) continue
    }
    point(e,at,seconds,'investigate')
  }
}
export function noise(game,at,radius,seconds=7) {
  if (at && radius>0) hear(game,at,radius,seconds)
}

function sense(game,e,d,kind) {
  const {p,power,broadcast,rain=0}=game.s
  const a=(p.x-e.x)/(d||1), b=(p.z-e.z)/(d||1)
  const gaze=Math.sin(e.angle)*a+Math.cos(e.angle)*b
  const beam=p.light&&(a*Math.sin(p.yaw)+b*Math.cos(p.yaw)>.71)
  const reach=kind==='listener'?2.35:
    (beam?34:p.light?21:p.crouch?7.4:13+Math.min(6,p.speed*1.6))*(1-.28*rain)
  const seen=d<reach && (gaze>-.19 || beam || d<3 || e.mode==='hunt')
  const heard=d<(p.crouch?1.4:p.speed*(kind==='listener'?5:2.8))*(1-.29*rain)
  if ((seen || heard || d<1.6) && visible(game,e,p,d)) {
    const wasHunting=e.mode==='hunt'
    point(e,p,6.3,'hunt')
    if (!wasHunting) {
      if (e.cry<=0) {game.sound('growl',e,.88);e.cry=3.9}
      if(kind!=='caller') hear(game,e,13.5,6,e)
      if(kind==='flanker'){
        // Commit to the side outside the player's current aim. Two near
        // the centre split left and right rather than following one file.
        const lateral=b*Math.sin(p.yaw)-a*Math.cos(p.yaw)
        e.fork=Math.abs(lateral)>.11?Math.sign(lateral):(e.id%12===4?1:-1)
      }
    }
    if(e.crawl||e.kneeTime||e.special>0 || e.attack>0 || e.hit>.28 || e.limp>0&&kind==='runner')return
    if(kind==='runner' && d>3.6 && d<9 && gaze>.8) {
      // Commit to this line now. Dodging later actually works.
      e.line=facing(e,p)
      e.runLeft=d+1.22
      e.windup=.001
      e.special=6
      game.sound('breath',e,1)
    } else if(kind==='caller' && d>2.2 && d<16) {
      e.calling=.001
      e.special=12
      game.sound('breath',e,1)
    } else if(kind==='flanker' && beam && d<11 && gaze>.32 &&
              a*Math.sin(p.yaw)+b*Math.cos(p.yaw)>.958) {
      e.blinded=1.24
      e.special=5
      game.sound('growl',e,.6)
    }
    return
  }
  if (e.mode==='hunt' && e.alert>4.5) return
  if (broadcast && dist(e,beacon)<106) {
    point(e,beacon,9,'investigate')
  } else if (power && dist(e,engine)<37 && (e.mode==='roam'||e.alert<4.2)) {
    point(e,engine,5.6,'investigate')
  } else if (e.alert<=0 || dist(e,e.target)<.62) {
    const phase=++e.look*2.39+e.id*1.49
    if(e.mode!=='roam' && e.mode!=='search') {
      // Fan out around the last trace, never around an unseen moving player.
      const bearing=e.angle+e.turn*1.16
      point(e,{x:e.x+Math.sin(bearing)*2.4,z:e.z+Math.cos(bearing)*2.4},4.8,'search')
    } else if(e.alert<=0) {
      const z=e.home.z+Math.cos(phase)*7.5
      const x=e.id>=13||woodland(e.home)?e.home.x+Math.sin(phase)*5:roadX(z)+Math.sin(phase)*2
      point(e,dryLand(x,z)?{x,z}:e.home,9+e.id%6,'roam')
    }
  }
}

function strike(game,e) {
  const {p}=game.s
  const heavy=roleOf(e.id)==='breaker'
  if (e.swing===-1) {
    if (dist(e,p)<(heavy?1.66:1.49) && aim(e,p)>(heavy?.62:.2) && !trace(game,e,p,false)&&!tryGrab(game,e))
      game.hurt((heavy?.32:.15+e.id%4*.029)*(e.armHurt?.55:1)*(e.crawl?.69:1),e)
  } else {
    const b=game.layout.parts[e.swing]
    if (b && !b.broken && !b.open && overlap(b,e.x,e.z,1.19) && overlap(b,e.contact.x,e.contact.z,.15))
      game.damage(b,(heavy?38:10+e.id%7)*(e.armHurt||e.crawl?.48:1),{x:e.contact.x,z:e.contact.z,y:height(e.x,e.z)+1.17},'infected')
  }
}
function windUp(game,e,panel=null) {
  if (e.cooldown>0 || e.attack>0) return
  e.attack=.001
  e.swing=panel?game.layout.parts.indexOf(panel):-1
  if(panel){
    const [u,v]=local(panel,e.x,e.z)
    e.contact=at(panel,clamp(u,-panel.w/2,panel.w/2),Math.sign(v)*panel.d/2)
  }
  e.strikeAngle=facing(e,panel?e.contact:game.s.p)
  e.cooldown=roleOf(e.id)==='breaker'?(panel?1.52:2.46):(panel?1.02:e.pack?1.03:1.49)+e.id%4*.117
  if(e.cry<=0) {game.sound('growl',e,.69);e.cry=2.8+e.id%4}
}

function move(game,e,dx,dz) {
  const {x,z}=e
  const bump=game.layout.space.move(e,dx,dz,.277)
  if(dryLand(e.x,e.z))return bump
  e.x=x;e.z=z
  if(e.mode==='roam') e.alert=0
  return true
}
function specialMove(game,e,dt,d) {
  if(game.s.grapple?.id===e.id||e.kneeTime||(!e.crawl&&e.kneel>.26)||e.stun>0 || e.hit>.56 || e.limp>0 && (e.windup || e.rushing)){
    e.attack=e.calling=e.windup=e.rushing=e.sidestep=0
    e.cooldown=Math.max(e.cooldown,.16)
    e.speed=damp(e.speed,0,22,dt)
    e.walkX=e.walkZ=0
    return true
  }
  if(e.blinded>0 || e.calling || e.windup) {
    e.walkX=e.walkZ=0
    e.speed=damp(e.speed,0,15,dt)
    e.sidestep=0
    if(e.calling) {
      turnTo(e,facing(e,e.target),dt)
      e.calling+=dt/1.24
      if(e.calling>=1) {
        e.calling=0
        game.sound('howl',e,1)
        hear(game,e,49,14,e)
      }
    } else if(e.windup) {
      turnTo(e,e.line,dt)
      e.windup+=dt/.71
      if(e.windup>=1) {
        e.windup=0
        e.rushing=1
        e.angle=e.line
        game.sound('growl',e,1)
      }
    }
    return true
  }
  if(!e.rushing)return false
  // The planted foot drives the first strides. The last stride brakes
  // after a sidestep so missing the player carries the runner past them.
  e.speed=damp(e.speed,7.16*clamp(e.runLeft/1.28,.63,1),23,dt)
  const p=game.s.p,step=e.speed*dt
  const contact=d<1.08 && aim(e,p)>.56 && !trace(game,e,p,false)
  const crash=!contact&&move(game,e,Math.sin(e.line)*step,Math.cos(e.line)*step)
  e.runLeft-=step
  if(contact||crash||e.runLeft<=0) {
    e.rushing=0
    e.cooldown=1.28
    if(contact) {
      e.attack=.51
      e.swing=-1
      e.strikeAngle=e.line
      game.hurt(.276,e)
    } else {
      e.stun=crash?1.16:.71
      if(crash){
        game.sound('hit',e,.65)
        e.hit=1;e.impactZone='torso';e.impactPower=.92
        e.hitSerial=(e.hitSerial||0)+1
        e.impactHigh=false;e.impactSide=.43*e.turn
      }
      const drift=crash?-.16:.34
      impulse(e,Math.sin(e.line)*drift,Math.cos(e.line)*drift,crash?.22:.245)
    }
  }
  return true
}

// A blocked pursuit away from the scripted street can route around a fence
// end, through a wicket or around a cove. Bounded local A* is only used on
// first contact, at most once per frame across the entire crowd. Its path is
// disposable: save games only need to retain the actual sensed target.
const paths=new WeakMap()
const neighbours=[[0,1],[0,-1],[1,0],[-1,0],[1,1],[1,-1],[-1,1],[-1,-1]]
function detour(space,e,goal) {
  const radius=12,cell=.68
  const solids=space.near(e.x,e.z,cell*radius+.5).filter(b=>!b.pass)
  const origin={x:e.x,z:e.z,i:0,j:0,score:0,cost:0}
  const frontier=[origin],visited=new Map([[0,0]])
  let best=origin,remaining=dist(e,goal)
  const blocked=(x,z)=>solids.find(b=>overlap(b,x,z,.296))
  for(let k=0;k<224 && frontier.length;k++){
    let pick=0
    for(let n=1;n<frontier.length;n++)if(frontier[n].score<frontier[pick].score)pick=n
    const current=frontier[pick]
    frontier[pick]=frontier.at(-1)
    frontier.pop()
    const left=dist(current,goal)
    if(left<remaining){best=current;remaining=left}
    if(left<.58)break
    for(const [di,dj] of neighbours){
      const i=current.i+di,j=current.j+dj
      if(Math.max(Math.abs(i),Math.abs(j))>radius)continue
      const key=i*32+j,x=e.x+i*cell,z=e.z+j*cell
      let cost=current.cost+(di&&dj?1.414:1)
      if(visited.get(key)<=cost)continue
      const wall=blocked(x,z)
      if((wall&&!wall.hp)||!dryLand(x,z)){visited.set(key,-1);continue}
      const mid=blocked((x+current.x)/2,(z+current.z)/2)
      if(mid&&!mid.hp)continue
      if(wall||mid)cost+=2
      if(visited.get(key)<=cost)continue
      visited.set(key,cost)
      frontier.push({i,j,x,z,cost,score:cost+dist({x,z},goal)/cell,parent:current})
    }
  }
  const route=[]
  for(let q=best;q.parent;q=q.parent)route.push({x:q.x,z:q.z})
  return {route,x:goal.x,z:goal.z,life:3.25}
}

function walk(game,e,dt,d,kind,active,budget) {
  const {p}=game.s, space=game.layout.space
  const pressing=e.mode!=='roam'&&e.mode!=='search'
  let path=paths.get(e)
  if(path&&(!pressing || (path.life-=dt)<=0 || dist(path,e.target)>2.3)){
    paths.delete(e)
    path=null
  }
  while(path?.route.length && dist(e,path.route.at(-1))<.26)path.route.pop()
  const waypoint=path?.route.at(-1)
  const q=waypoint??steerTo(e,e.target)
  const length=dist(e,q)
  e.pack=kind==='drifter' && e.mode==='hunt' &&
    active.some(o=>o!==e && o.mode==='hunt' && dist(o,e)<4.2)
  const bite=d<(kind==='breaker'?1.36:1.19) && !trace(game,e,p,false)
  if (bite) windUp(game,e)
  const aim=bite?p:q
  let angle=Math.atan2(aim.x-e.x,aim.z-e.z)
  const idle=length<.23
  const orbit=!e.crawl&&!waypoint && kind==='flanker' && e.mode==='hunt' && e.alert>5.8 && d>2 && d<13
  e.sidestep=damp(e.sidestep||0,orbit?(e.fork||e.turn)*clamp((d-2)*.5):0,9,dt)
  angle+=e.sidestep*.79
  const a=Math.sin(angle), b=Math.cos(angle)
  let blocked=false
  if (!bite && !idle) {
    const obstacles=space.near(e.x,e.z,1.65)
    const obstacle=(a,b,len)=>obstacles.find(o=>!o.pass && overlap(o,e.x+a*len,e.z+b*len,.306))
    const panel=obstacle(a,b,.32)||obstacle(a,b,.64)
    if (panel?.kind && panel.hp>0 && pressing &&
        !(panel.hinge && panel.open) && (panel.kind!=='door'||Math.abs(e.z-panel.z)<1.7)) {
      blocked=true
      windUp(game,e,panel)
    } else if(panel||!dryLand(e.x+a*.64,e.z+b*.64)) {
      if(e.id>=13 && pressing && !path && budget.plan){
        budget.plan=false
        paths.set(e,detour(space,e,e.target))
      }
      for(const delta of [.54,-.54,1,-1,1.47,-1.47,1.85,-1.85]) {
        const path=angle+delta*e.turn
        const x=Math.sin(path),z=Math.cos(path)
        if(!obstacle(x,z,.32)&&!obstacle(x,z,.64)&&dryLand(e.x+x*.64,e.z+z*.64)) {angle=path;break}
      }
    }
  }
  if(e.attack>0) turnTo(e,e.strikeAngle??angle,dt)
  else if (idle && !bite) e.angle+=dt*.72*e.turn
  else turnTo(e,angle-.62*e.sidestep,dt)
  const swinging=e.attack>0
  const limp=e.limp>0 || e.id%4===2 ? .79+.21*Math.sin(game.s.time*6) : 1
  const pace=e.crawl?(pressing?.67:.28):pressing?(e.pace||gait[e.id%6])*limp*(e.limp>0?.42:e.hp<.68?.72:e.pack?1.31:1):.49
  const stop=bite || blocked || idle || swinging || e.hit>.38
  const speed=damp(e.speed,stop?0:pace,stop?15:4.6,dt)
  // Ease the velocity vector as well as the scalar gait. Pivoting and
  // braking carry a fraction of the previous step through the transition.
  const response=stop?22:kind==='breaker'?8.6:14
  e.walkX=damp(e.walkX||0,stop?0:Math.sin(angle)*speed,response,dt)
  e.walkZ=damp(e.walkZ||0,stop?0:Math.cos(angle)*speed,response,dt)
  let vx=e.walkX,vz=e.walkZ
  for(const o of active) {
    if(o===e || o.hp<=0 || Math.abs(o.x-e.x)>1 || Math.abs(o.z-e.z)>1) continue
    const r=dist(e,o)||.001
    const push=Math.max(0,.67-r)*5.9/r
    vx+=(e.x-o.x)*push
    vz+=(e.z-o.z)*push
  }
  if(d<.72 && d>0) {
    vx+=(e.x-p.x)*(.72-d)*8/d
    vz+=(e.z-p.z)*(.72-d)*8/d
  }
  if((vx||vz)&&move(game,e,vx*dt,vz*dt))e.walkX=e.walkZ=0
  e.speed=speed
}

// Distance-driven rather than timer-driven: dragging an injured leg and
// running produce different rhythms. Never feed these back into hearing.
function footsteps(game,e,length,kind) {
  e.stepLeft=(e.stepLeft??.5)-length
  if(e.stepLeft>0)return
  e.weaker=!e.weaker
  e.stepLeft=e.rushing?1.21:e.limp>0?(e.weaker?.35:.66):.64+e.speed*.081
  const wood=inside(e.x,e.z)||game.floorY?.(e.x,e.z)!=null
  const surface=wood?'stepWood':pavement(e.x,e.z).d<0?'stepRoad':'stepGrass'
  const volume=e.rushing?.98:kind==='breaker'?.87:kind==='flanker'?.28:.47
  game.sound(surface,e,volume*(e.limp&&e.weaker?.45:1))
}

export function tickEnemies(game,dt) {
  const {s}=game
  let danger=0
  // Only nearby living actors participate in collision separation and raycasts.
  // Decay wounds, memory and recovery at any distance.
  const active=[],budget={plan:true}
  for (const e of s.infected) {
    stepImpulse(game,e,dt,.277)
    e.hit=Math.max(0,(e.hit||0)-dt*2.62)
    if (e.hp<=0) {
      e.dead=clamp((e.dead||0)+dt*1.12)
      e.speed=e.attack=e.alert=e.windup=e.calling=e.rushing=e.blinded=e.stun=e.sidestep=0
      e.mode='dead'
      continue
    }
    tickPosture(game,e,dt)
    e.stun=Math.max(0,(e.stun||0)-dt)
    e.limp=Math.max(0,(e.limp||0)-dt)
    e.blinded=Math.max(0,(e.blinded||0)-dt)
    e.special=Math.max(0,(e.special||0)-dt)
    e.scan=(e.scan||0)-dt
    e.alert=Math.max(0,(e.alert||0)-dt)
    e.cry=(e.cry||0)-dt
    e.cooldown=(e.cooldown||0)-dt
    if (dist(e,s.p)>110) {
      e.speed=e.attack=e.windup=e.rushing=e.calling=0
      if(e.alert<=0)e.mode='roam'
      continue
    }
    active.push(e)
  }
  for (const e of active) {
    const d=dist(e,s.p),kind=roleOf(e.id),x=e.x,z=e.z
    e.look??=0;e.turn??=e.id%2?1:-1
    e.home??={x:e.x,z:e.z};e.target??={...e.home}
    e.attack??=0;e.speed??=0;e.angle??=0
    if(e.scan<=0&&!e.calling&&!e.windup&&!e.rushing&&!e.blinded&&!e.stun){
      sense(game,e,d,kind)
      e.scan=(d<18?.135:.36)+.013*(e.id%5)
    }
    if (!specialMove(game,e,dt,d)) {
      if (e.attack>0) {
        const prior=e.attack
        e.attack+=dt*(kind==='breaker'?.71:1.41-e.id%4*.067)*(e.armHurt?.72:1)
        if (prior<.5 && e.attack>=.5) strike(game,e)
        if (e.attack>=1||e.stun>0) e.attack=0
      }
      if(!e.stun&&game.s.grapple?.id!==e.id)walk(game,e,dt,d,kind,active,budget)
    }
    if(e.crawl>.1){
      // Project the skull in front of the hips and keep it on the near
      // side of a panel while the torso lowers and the attack turns.
      const dx=Math.sin(e.angle),dz=Math.cos(e.angle),reach=.69*e.crawl
      const obstacle=game.layout.space.ray(e,dx,dz,reach,height(e.x,e.z)+headY(e))
      if(obstacle){
        const back=obstacle.t-reach
        move(game,e,dx*back,dz*back)
      }
    }
    if(d<13 && (e.x!==x||e.z!==z))footsteps(game,e,Math.hypot(e.x-x,e.z-z),kind)
    danger=Math.max(danger,clamp(1-d/19)*(e.mode==='hunt'?1:.51))
  }
  s.threat=damp(s.threat||0,danger,danger>s.threat?6:1.26,dt)
}
