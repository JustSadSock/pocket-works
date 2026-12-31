import {dryLand} from './terrain.js'
import {clamp} from './physics.js'

// Impulses represent the remaining displacement, in metres. Sampling the
// integral keeps travel identical across frame rates, including the last tick.
const travel=u=>u*u*(6+u*(3*u-8))
export function impulse(actor,x,z,duration){
 const old=actor.impulse
 if(old){
  const tail=.4*(1-travel(old.age/old.duration))
  x+=old.x*tail;z+=old.z*tail
 }
 actor.impulse={x,z,age:0,duration}
}
export function validImpulse(a){
 const v=a.impulse
 return v==null||[v.x,v.z,v.duration,v.age].every(Number.isFinite)&&
  Math.hypot(v.x,v.z)<=2.2&&v.duration>=.08&&v.duration<=.55&&v.age>=0&&v.age<=v.duration
}
export function stepImpulse(game,actor,dt,radius){
 const v=actor.impulse
 if(!v)return
 const before=travel(v.age/v.duration)
 v.age=Math.min(v.age+dt,v.duration)
 const portion=travel(v.age/v.duration)-before
 const count=Math.ceil(Math.hypot(v.x,v.z)*portion/.09)||1
 const dx=v.x*portion/count,dz=v.z*portion/count
 for(let i=0;i<count;i++){
  const {x,z}=actor
  const wall=game.layout.space.move(actor,dx,dz,radius)
  const wet=!dryLand(actor.x,actor.z)
  if(wet){actor.x=x;actor.z=z}
  if(wall||wet){
   delete actor.impulse
   if(!wet&&actor!==game.s.p&&actor.hp>0&&Math.hypot(v.x,v.z)>.44&&v.age<v.duration*.6){
    actor.stun=Math.max(actor.stun||0,.94)
    actor.catchTime=.87;actor.impactPower=1
    game.sound('hit',actor,.57)
   }
   return
  }
 }
 if(v.age>=v.duration)delete actor.impulse
}
