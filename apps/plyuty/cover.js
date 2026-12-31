import {clamp,damp,local} from './physics.js'
import {height,roadX} from './terrain.js'
import {width,roadY} from './street.js'
import {inside} from './layout.js'

// Same surface for the feet, eye, weapon and observer. The stance pivot
// stays over the boots, even if the shoulder moves around a corner.
export function surface(game,x,z){
 return game.floorY?.(x,z)??(Math.abs(z)<174&&Math.abs(x-roadX(z))<width(z)*.5?
  roadY(x,z):height(x,z)+(inside(x,z)?.12:.07))
}
export function gaze(g){
 const p=g.s.p,lean=g.hand?.lean||0
 if(!lean)return p
 const right=lean*.405
 return {x:p.x+Math.cos(p.yaw)*right,z:p.z-Math.sin(p.yaw)*right,eye:p.eye-.076*lean*lean}
}

// Sweep a padded box instead of testing just the final head position.
// Rotating beside a post or a closing gate must not let the camera tunnel.
export function stepLean(g,input,dt){
 const h=g.hand,p=g.s.p
 const free=!g.s.grapple&&!g.build&&!h.interact&&!h.shove&&!h.inspect&&!h.reload&&!h.heavy
 const target=free?clamp(input.lean||0,-1,1)*clamp((3.55-p.speed)/1.96):0
 let value=damp(h.lean||0,target,target?10:14,dt)
 if(Math.abs(value)<.0006){h.lean=0;return}
 const dx=Math.cos(p.yaw)*Math.sign(value),dz=-Math.sin(p.yaw)*Math.sign(value)
 let reach=Math.abs(value)*.405
 const y=surface(g,p.x,p.z)+p.eye
 for(const b of g.layout.space.near(p.x,p.z,.6)){
  if(b.ghost||b.lo>y+.09||b.hi<y-.19)continue
  const [x,z]=local(b,p.x,p.z)
  const a=dx*b.cos-dz*b.sin||1e-9,c=dx*b.sin+dz*b.cos||1e-9
  const w=b.w*.5+.115,d=b.d*.5+.115
  const u=(-w-x)/a,v=(w-x)/a,l=(-d-z)/c,r=(d-z)/c
  const enter=Math.max(0,Math.min(u,v),Math.min(l,r))
  if(enter<=Math.min(Math.max(u,v),Math.max(l,r)))reach=Math.min(reach,enter)
 }
 h.lean=Math.sign(value)*reach/.405
}
