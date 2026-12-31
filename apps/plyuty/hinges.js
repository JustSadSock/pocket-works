import {at,clamp,damp,local,overlap,turn} from './physics.js'
import {impulse} from './momentum.js'

// The gap is measured at the latch. Keep it narrower than either actor's
// shoulders, including on wide wickets. Sight, light and shots use the leaf.
const gap=b=>Math.min(.54,.63/b.w)
export const limit=b=>b.open?1.63:b.ajar?gap(b):0
export const offset=b=>clamp((b.yaw-b.angle)*b.side,0,1.63)
export function restoreLeaf(b,a){
 if(a.ajar!=null&&(typeof a.ajar!=='boolean'||a.ajar&&(a.locked||a.open||a.boards)))throw Error('panel')
 b.open=!!a.open
 b.ajar=!!a.ajar&&!b.broken
 // Earlier saves only held the destination. A trapped leaf may never have reached it.
 const position=a.progress===undefined?limit(b):a.progress
 if(!Number.isFinite(position)||position<0||position>1.63||a.locked&&position>0)throw Error('panel')
 turn(b,b.angle+b.side*position)
}
export function useLeaf(g,b,key){
 const {p}=g.s
 const close=b.open||b.ajar&&p.crouch
 const peek=!close&&p.crouch
 b.open=!close&&!peek;b.ajar=peek
 b.drive=null;b.soft=p.crouch||key
 const v=peek?.24:p.crouch?.31:key?.42:.93
 b.startSound=close?'doorClose':'door'
 b.volume=v
 g.sound('latch',b,b.soft?.43:.86)
 g.noise(b,peek?1.6:b.soft?3:9)
}

// A shove follows the hinge's actual swing. A hit on the stop or a lock
// makes noise and recoils without delegating any damage to the other side.
export function canDrive(b,p){
 if(!b?.hinge||b.broken||b.boards||b.locked)return false
 const [u,v]=local(b,p.x,p.z)
 if(u<-.44*b.w||Math.abs(v)>1.58)return false
 return b.open?v*b.side<0:v*b.side>0
}
export function driveLeaf(g,b){
 const p=g.s.p,h=g.hand
 if(!canDrive(b,p))return false
 b.ajar=false;b.soft=false;b.open=!b.open;b.startSound=null
 b.drive={struck:new Set(),age:0}
 b.velocity=(b.open?1:-1)*4.6
 h.impact=.54
 g.sound('hinge',b,1.34)
 g.noise(b,17,6)
 g.emit('rumble',32)
 return true
}

function collide(g,b,e,sign,speed){
 const id=e.id,drive=b.drive
 if(drive.struck.has(id))return
 const arm=clamp(local(b,e.x,e.z)[0]/b.w+.5,.18,1)
 const strength=clamp(speed*arm*.155,.18,1)*(id%6===2?.63:1)
 const nx=-b.sin*b.side*sign,nz=-b.cos*b.side*sign
 drive.struck.add(id)
 e.attack=e.calling=e.rushing=e.windup=e.sidestep=e.walkX=e.walkZ=0
 e.hit=1;e.hitSerial=(e.hitSerial||0)+1
 e.impactZone='push';e.impactHigh=false;e.impactPower=strength
 e.impactSide=clamp(nx*Math.cos(e.angle)-nz*Math.sin(e.angle),-1,1)
 e.stun=Math.max(e.stun||0,.39+strength*.94)
 if(strength>.55&&!e.crawl){
  e.kneeTime=.58+strength*.27
  e.legSide=Math.sign(e.impactSide)||1
 }
 impulse(e,nx*strength*.92,nz*strength*.92,.28)
 b.velocity*=.27
 g.sound('hit',e,.8);g.sound(b.material==='metal'?'metal':'wood',b,.66)
 g.hand.impact=.72;g.emit('rumble',46)
}

export function stepLeaf(g,b,dt){
 const h=g.hand,p=g.s.p,target=limit(b)
 let current=offset(b)
 if(Math.abs(target-current)<.00001&&!b.drive)return
 const held=h.contact?.id===b.id&&h.interact
 if(held&&held<.25&&!b.drive)return
 if(b.startSound){
  g.sound(b.ajar||b.soft?'hinge':b.startSound,b,b.soft?.76:b.volume)
  b.startSound=null
 }
 const count=Math.max(1,Math.ceil(dt*120)),time=dt/count
 // Substeps keep the fast edge of the gate from crossing a shoulder in one tick.
 for(let k=0;k<count;k++){
  const sign=Math.sign(target-current),drive=b.drive
  if(drive)drive.age+=time
  const agility=drive?29:b.ajar?12:b.soft?14:17
  const rate=drive?9.6:b.ajar?1.51:b.soft?4.56:5.45
  const goal=sign*Math.min(rate,Math.abs(target-current)*agility)
  b.velocity=damp(b.velocity||0,goal,agility*1.83,time)
  const delta=b.velocity*time
  const next=sign*delta>=Math.abs(target-current)||Math.abs(target-current)<.0008?target:current+delta
  turn(b,b.angle+b.side*next)
  const blocked=overlap(b,p.x,p.z,.31)
  let caught=false
  if(!blocked){
   for(const e of g.s.infected){
    if(e.hp<=0||!overlap(b,e.x,e.z,.277))continue
    if(drive)collide(g,b,e,sign,Math.abs(b.velocity))
    caught=true
   }
  }
  if(blocked||caught){
   turn(b,b.angle+b.side*current)
   if(drive&&caught&&drive.age<.67)return
   if(!b.open&&!b.ajar){
    b.open=true
    g.note(blocked?'Отступи от створки':'Кто-то мешает закрыть створку')
   }else if(b.ajar){
    b.ajar=false
   }else if(caught){
    // Hold at the obstacle until it clears. The solver never teleports
    // a victim through the wood or awards extra hits while pinned.
    b.drive=null;b.velocity=0
    return
   }
   b.velocity=0;b.drive=null
   return
  }
  current=next
  if(held&&h.contact.kind==='door'){
   const handle=at(b,b.w/2-.20,Math.sign(local(b,p.x,p.z)[1])*.075)
   h.contact.x=handle.x;h.contact.z=handle.z
  }
  if(next===target){
   if(drive){
    g.sound('slam',b,.96)
    g.noise(b,25);b.shake=.72
   }else if(!b.open&&!b.ajar)g.sound('latch',b,b.soft?.57:1)
   b.drive=null;b.velocity=0
   return
  }
 }
}
