import {clamp, damp, dist, overlap, at, local} from './physics.js'
import {wicket,west,yards} from './street.js'
import {engine, front} from './layout.js'
import {roadX, fenceX, height} from './terrain.js'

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
      pace:[2.26,2.88,1.62,2.47,2.98,1.96][id%6],turn:id%2?1:-1}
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
    height(e.x,e.z)+1.32,(height(q.x,q.z)-height(e.x,e.z))/d,vision)
}
function hear(game,at,radius,seconds,caller) {
  const {infected,rain}=game.s
  for (const e of infected) {
    if (e===caller || e.hp<=0 || e.mode==='hunt' && e.alert>4.5) continue
    const d=dist(e,at)
    if (d>radius) continue
    const barrier=trace(game,e,at,true)?.b
    const transmission=barrier?.wall ? .52 : barrier ? .77 : 1
    if (d>radius*(1-.23*rain)*transmission) continue
    if (caller && e.mode!=='roam' && e.alert>0) continue
    point(e,at,seconds,'investigate')
  }
}
export function noise(game,at,radius,seconds=7) {
  if (at && radius>0) hear(game,at,radius,seconds)
}

function sense(game,e,d) {
  const {p,power,broadcast,rain}=game.s
  const a=(p.x-e.x)/(d||1), b=(p.z-e.z)/(d||1)
  const gaze=Math.sin(e.angle)*a+Math.cos(e.angle)*b
  const beam=p.light&&(a*Math.sin(p.yaw)+b*Math.cos(p.yaw)>.71)
  const reach=(beam?34:p.light?21:p.crouch?7.4:13+Math.min(6,p.speed*1.6))*(1-.28*rain)
  const seen=d<reach && (gaze>-.19 || beam || d<3 || e.mode==='hunt')
  const heard=d<(p.crouch?1.4:p.speed*2.8)*(1-.29*rain)
  if ((seen || heard || d<1.6) && !trace(game,e,p,true)) {
    const wasHunting=e.mode==='hunt'
    point(e,p,6.3,'hunt')
    if (!wasHunting) {
      if (e.cry<=0) {game.sound('growl',e,.88);e.cry=3.9}
      hear(game,e,13.5,6,e)
    }
    return
  }
  // Chase the last confirmed position briefly after losing visual contact.
  if (e.mode==='hunt' && e.alert>4.5) return
  if (broadcast && dist(e,beacon)<106) {
    point(e,beacon,9,'investigate')
  } else if (power && dist(e,engine)<37 && (e.mode==='roam'||e.alert<4.2)) {
    point(e,engine,5.6,'investigate')
  } else if (e.alert<=0 || (dist(e,e.target)<.62 && e.mode!=='hunt')) {
    if(e.mode!=='roam' && e.mode!=='search') {
      e.mode='search'
      e.alert=3.2
      e.target={x:e.x,z:e.z}
    } else if(e.alert<=0) {
      const phase=++e.look*2.39+e.id*1.49
      const z=e.home.z+Math.cos(phase)*7.5
      point(e,{x:woodland(e.home)?e.home.x+Math.sin(phase)*5:roadX(z)+Math.sin(phase)*2,z},
        9+e.id%6,'roam')
    }
  }
}

// Re-test contact at mid-swing. A dodge, a closing door or a stagger
// during wind-up must be able to prevent a bite.
function strike(game,e) {
  const {p}=game.s
  if (e.swing===-1) {
    if (dist(e,p)<1.49 && !trace(game,e,p,false)) game.hurt(.15+e.id%4*.029,e)
  } else {
    const b=game.layout.parts[e.swing]
    if (b && !b.broken && overlap(b,e.x,e.z,1.19))
      game.damage(b,10+e.id%7,{x:e.contact.x,z:e.contact.z,y:height(e.x,e.z)+1.17},'infected')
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
  e.cooldown=(panel?1.02:1.49)+e.id%4*.117
  if(e.cry<=0) {game.sound('growl',e,.69);e.cry=2.8+e.id%4}
}

function walk(game,e,dt,d) {
  const {p,infected}=game.s, space=game.layout.space
  const q=steerTo(e,e.target)
  const length=dist(e,q)
  const bite=d<1.19 && !trace(game,e,p,false)
  if (bite) windUp(game,e)
  const aim=bite?p:q
  let angle=Math.atan2(aim.x-e.x,aim.z-e.z)
  const idle=length<.23 || e.mode==='search'
  const pressing=e.mode!=='roam'&&e.mode!=='search'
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
    } else if(panel) {
      for(const delta of [.54,-.54,1,-1,1.47,-1.47,1.85,-1.85]) {
        const path=angle+delta*e.turn
        const x=Math.sin(path),z=Math.cos(path)
        if(!obstacle(x,z,.32)&&!obstacle(x,z,.64)) {angle=path;break}
      }
    }
  }
  if (idle && !bite) e.angle+=dt*.72*e.turn
  else e.angle+=Math.atan2(Math.sin(angle-e.angle),Math.cos(angle-e.angle))*(1-Math.exp(-8.2*dt))
  const swinging=e.attack>0
  const limp=e.id%4===2 ? .79+.21*Math.sin(game.s.time*6) : 1
  const pace=pressing?e.pace*limp*(e.hp<.68?.72:1):.49
  const stop=bite || blocked || idle || swinging || e.hit>.38
  const speed=damp(e.speed,stop?0:pace,stop?15:4.6,dt)
  let vx=stop?0:Math.sin(angle)*speed, vz=stop?0:Math.cos(angle)*speed
  for(const o of infected) {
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
  if(vx||vz) space.move(e,vx*dt,vz*dt,.277)
  e.speed=speed
}

export function tickEnemies(game,dt) {
  const {s}=game
  let danger=0
  for (const e of s.infected) {
    e.hit=Math.max(0,e.hit-dt*2.62)
    if (e.hp<=0) {
      e.dead=clamp(e.dead+dt*1.12)
      e.speed=e.attack=e.alert=0
      e.mode='dead'
      continue
    }
    const d=dist(e,s.p)
    e.scan-=dt
    e.alert=Math.max(0,e.alert-dt)
    e.cry-=dt
    e.cooldown-=dt
    if (e.scan<=0) {
      sense(game,e,d)
      e.scan=(d<18?.135:.36)+.013*(e.id%5)
    }
    if (e.hit>.56) {e.attack=0;e.cooldown=Math.max(e.cooldown,.16)}
    if (e.attack>0) {
      const prior=e.attack
      e.attack+=dt*(1.41-e.id%4*.067)
      if (prior<.5 && e.attack>=.5) strike(game,e)
      if (e.attack>=1) e.attack=0
    }
    walk(game,e,dt,d)
    danger=Math.max(danger,clamp(1-d/19)*(e.mode==='hunt'?1:.51))
  }
  s.threat=damp(s.threat||0,danger,danger>s.threat?6:1.26,dt)
}
