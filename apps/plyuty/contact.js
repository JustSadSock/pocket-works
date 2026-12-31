import {clamp,damp,dist} from './physics.js'
import {height,dryLand} from './terrain.js'
import {impulse} from './momentum.js'

const base=(g,e)=>g.floorY?.(e.x,e.z)??height(e.x,e.z)
const owner=s=>s.infected.find(e=>e.id===s.grapple.id)
const duration=2.35
const poseKeys=['legWounds','legSide','armSide','armHurt','grab','crawl','kneel','kneeTime','braceSide','catchTime']
export function validPosture(e){
 return poseKeys.every(k=>e[k]==null||Number.isFinite(e[k]))&&
  (!e.bracePoint||[e.bracePoint.x,e.bracePoint.y,e.bracePoint.z].every(Number.isFinite))&&
  [e.grab,e.crawl,e.kneel].every(v=>v==null||v>=0&&v<=1)
}
export function validContact(s){
 const a=s.grapple
 return (s.holdOff==null||Number.isFinite(s.holdOff)&&s.holdOff>=0&&s.holdOff<=8)&&
  (a==null||[a.age,a.progress,a.rest].every(Number.isFinite)&&a.age>=0&&a.age<duration&&
    a.progress>=0&&a.progress<1&&a.rest>=0&&a.rest<=.25&&Math.abs(a.side)===1&&owner(s)?.hp>0)
}
export function tryGrab(g,e){
 const {s,hand:h}=g,p=s.p
 if(!h||s.grapple||s.holdOff||g.build||e.armHurt||e.kneeTime||e.crawl||h.guard>.24||h.shove||h.attack||
   h.interact||h.reload||![0,5].includes(e.id%6))return false
 const d=dist(p,e),x=p.x-e.x,z=p.z-e.z
 if(d>1.24||d<.48||x*Math.sin(p.yaw)+z*Math.cos(p.yaw)<d*.62)return false
 const side=Math.sign(z*Math.sin(p.yaw)-x*Math.cos(p.yaw))||1
 s.grapple={id:e.id,age:0,progress:0,rest:0,side}
 p.vx*=.11;p.vz*=.11
 h.next=null;h.gripSide=side;h.wrenched=0
 e.attack=e.speed=e.walkX=e.walkZ=0
 g.sound('growl',e,.81);g.emit('rumble',42)
 return true
}
function release(g,escaped){
 const {s,hand:h}=g,e=owner(s),p=s.p
 s.grapple=null;s.holdOff=6.5
 if(!e||e.hp<=0)return
 e.cooldown=Math.max(e.cooldown,1.2)
 const d=dist(p,e)||1
 if(escaped){
  e.stun=1.18;e.hit=1;e.impactPower=.96;e.impactZone='push';e.impactHigh=false
  e.hitSerial=(e.hitSerial||0)+1;e.impactSide=h.gripSide
  impulse(e,.76*(e.x-p.x)/d,.76*(e.z-p.z)/d,.32)
  h.impact=.74;h.riposte=.95
  g.sound('hit',e);g.noise(p,15);g.emit('rumble',45)
 }else if(escaped===false){
  g.hurt(.265,e)
  impulse(p,.34*(p.x-e.x)/d,.34*(p.z-e.z)/d,.21)
 }
}
export function resist(g,code){
 const a=g.s.grapple
 if(!a||code==='light')return false
 if(!a.rest&&['attack','shove','use'].includes(code)){
  a.rest=.22
  a.progress+=.36
  g.hand.struggle=1;g.hand.wrenched=Math.min(1,a.progress)
  g.s.p.stamina=clamp(g.s.p.stamina-.06)
  if(a.progress>=1)release(g,true)
  else {g.sound('swing',null,.6);g.emit('rumble',21)}
 }
 return true
}
export function tickGrip(g,dt,i){
 const {s,hand:h}=g,{grapple:a,p}=s
 s.holdOff=Math.max(0,(s.holdOff||0)-dt)
 h.struggle=clamp(h.struggle-dt*3.9)
 h.grab=damp(h.grab,a?1:0,a?11:13,dt)
 if(!a){
  h.wrenched=damp(h.wrenched,0,9,dt)
  return
 }
 const e=owner(s)
 if(!e||e.hp<=0||e.armHurt||e.stun)return release(g)
 const d=dist(p,e)||.001
 if(d>1.53||g.layout.space.ray(e,(p.x-e.x)/d,(p.z-e.z)/d,d,base(g,e)+1.17,(base(g,p)-base(g,e))/d))return release(g)
 // Close the last handspan using movement collision, never teleport a victim.
 if(d>.93||d<.87){
  const step=clamp(d-clamp(d,.87,.93),-dt*1.25,dt*.49)
  const {x,z}=e
  g.layout.space.move(e,(p.x-e.x)*step/d,(p.z-e.z)*step/d,.277)
  if(!dryLand(e.x,e.z)){e.x=x;e.z=z}
 }
 // Close the viewing cone gradually as both hands find their holds.
 const yaw=Math.atan2(p.x-e.x,p.z-e.z),gap=yaw-p.yaw
 const slack=1-h.grab
 const offset=Math.atan2(Math.sin(gap),Math.cos(gap))
 p.yaw+=offset-clamp(offset,-.39-slack,.39+slack)*Math.exp(-4*dt)
 const pitch=Math.atan2(base(g,e)+1.405-base(g,p)-p.eye,d)
 p.pitch=pitch+clamp(p.pitch-pitch,-.31-slack*2,.31+slack*2)*Math.exp(-6*dt)
 const turn=yaw-e.angle
 e.angle+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-11*dt))
 a.rest=Math.max(0,a.rest-dt)
 a.age+=dt
 // Retreat develops leverage. Holding back alone cannot free both hands.
 a.progress+=clamp(-(i.z||0))*dt*.241
 h.wrenched=clamp(a.progress);h.gripSide=a.side
 if(a.progress>=1)return release(g,true)
 if(a.age>=duration)return release(g,false)
 if(a.age>=1.4&&a.age-dt<1.4)g.sound('breath',e,.92)
}

export function tickPosture(g,e,dt){
 const grip=g.s.grapple?.id===e.id
 if(e.grab||grip){
  e.grab=damp(e.grab||0,grip?1:0,12,dt)
  if(e.grab<.001)e.grab=0
 }
 if(!e.kneeTime&&!e.catchTime&&!e.kneel&&!e.legWounds&&!e.armHurt)return
 for(const k of ['armHurt','kneeTime','catchTime'])e[k]=Math.max(0,(e[k]||0)-dt)
 const down=e.legWounds>=2
 if(down)e.crawl=damp(e.crawl||0,1,4.4,dt)
 e.kneel=damp(e.kneel||0,!down&&e.kneeTime?1:0,down?6.2:e.kneeTime?8:5.4,dt)
 if(e.kneel<.001)e.kneel=0
 if(!down&&!e.kneeTime&&!e.kneel&&!e.limp)e.legWounds=0
 e.bracePoint=null;e.braceSide=0
 if(down||!(e.kneeTime||e.catchTime||e.kneel>.25))return
 // Use the actual face of a nearby obstacle. A broken or moving panel
 // ceases to support the wrist when the ray loses it.
 const y=base(g,e)+1.06-e.kneel*.28
 for(const s of [e.legSide||1,-(e.legSide||1)]){
  if(e.armHurt&&e.armSide===s)continue
  const hit=g.layout.space.ray(e,Math.cos(e.angle)*s,-Math.sin(e.angle)*s,.63,y)
  if(hit){
   e.bracePoint={x:hit.x,y,z:hit.z};e.braceSide=s
   break
  }
 }
}
