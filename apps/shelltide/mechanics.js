// Linearised buoyancy of a rectangular waterplane. World +z is toward
// the camera. Angles stay small, so the height field and the visual deck
// agree within a millimetre, even with two riders at the same corner.
const {min,max,hypot,sin,cos,exp,abs}=Math
const limit=(x,a,b)=>max(a,min(b,x))
const levers=(p,a)=>[limit((p.x-a.x)*2/a.w,-1,1),limit((p.z-a.z)*2/a.d,-1,1)]
export const floating=a=>a.kind==='float'||a.kind==='ferry'
export const support=(a,x,z)=>a.y+(a.roll||0)*(x-a.x)-(a.pitch||0)*(z-a.z)
export const supportStep=(a,x,z)=>a.my+(a.dRoll||0)*(x-a.x)-(a.dPitch||0)*(z-a.z)
export const hydrostatics={heave:0,surgeY:0,roll:0,pitch:0,rollV:0,pitchV:0,dRoll:0,dPitch:0}

// Analytical damped oscillator. The landing preview can therefore integrate
// a half second in one step without blowing up or touching the live body.
function spring(a,pos,vel,target,dt,w,k){
  const damp=exp(-k*dt),phase=w*dt,c=cos(phase),s=sin(phase)
  const x=a[pos]-target,v=a[vel],b=(v+k*x)/w
  a[pos]=target+(x*c+b*s)*damp
  a[vel]=(v*c-(w*x+k*b)*s)*damp
}
export function buoyancy(a,players,t,dt){
  let load=0,fore=0,port=0
  const raft=a.kind==='float'
  for(const p of players){
    if(p.ground!==a.id)continue
    const [x,z]=levers(p,a)
    const mass=p.cargo?1.38:1
    load+=mass;port+=x*mass;fore+=z*mass
  }
  const wave=t*1.84+a.id*.91,roll=a.roll,pitch=a.pitch
  const draft=raft?.081:.05,heel=raft?.047:.031
  spring(a,'heave','surgeY',-draft*load,dt,7.8,3.85)
  spring(a,'roll','rollV',-port*heel+.009*sin(wave+.92),dt,6.6,3.15)
  spring(a,'pitch','pitchV',fore*heel+.007*cos(wave*1.26),dt,7.2,3.2)
  a.dRoll=a.roll-roll;a.dPitch=a.pitch-pitch
  a.y+=a.heave+(raft?.10:.029)*sin(wave)
}
export function depress(a,p,impact){
  if(!floating(a))return
  const [x,z]=levers(p,a)
  const kick=limit(impact,0,15)*(p.cargo?1.28:1)*(a.kind==='float'?.096:.063)
  a.surgeY=limit(a.surgeY-kick,-2.2,1.1)
  a.rollV=limit(a.rollV-x*kick*.53,-.76,.76)
  a.pitchV=limit(a.pitchV+z*kick*.53,-.76,.76)
}

export const dashTime=.154
// A quick thrust and continuous drag back to a run. Its integral is used
// by the landing marker rather than assuming that peak speed persists.
export const dashSpeed=(t,loaded)=>6.5+(loaded?9.5:10.4)*(1-(1-limit(t/dashTime,0,1))**1.72)
export function dashTravel(t,remaining,loaded){
  const power=2.72,before=1-remaining/dashTime,end=1-max(0,remaining-t)/dashTime
  return 6.5*t+(loaded?9.5:10.4)*(min(t,remaining)-dashTime*(end**power-before**power)/power)
}
const traction={
  ice:[17,11.8],sand:[37,62],garden:[43,54],rock:[48,57],ruin:[47,53],
  wood:[45,48],bridge:[44,47],float:[41,43],ferry:[41,43],sink:[42,44]
}
const standard=[45,52]
export function steer(p,a,x,z,speed,stride,sailing,dt){
  // The control force has one budget for braking and turning. Cargo adds
  // inertia, not a cap on running speed or a penalty to jump height.
  const ground=p.grounded
  const surface=ground?(traction[a.kind]||standard):null
  const old=hypot(p.vx,p.vz)
  let force=ground?surface[stride?0:1]:sailing?(stride?17:9):(stride?29:21.5)
  const along=old>.08?(p.vx*x+p.vz*z)/old:0
  if(ground&&stride&&along<-.01)force+=(surface[1]-surface[0])*(-along)
  if(p.cargo)force*=ground?.84:.93
  if(p.hit>.66)force*=.14
  const du=(stride?x*speed:0)-p.vx,dv=(stride?z*speed:0)-p.vz
  const factor=min(1,force*dt/max(.00001,hypot(du,dv)))
  p.vx+=du*factor;p.vz+=dv*factor
  const slide=ground&&a.kind==='ice'?min(1,old/speed)*min(1,hypot(du,dv)/speed):0
  p.slip+=(slide-p.slip)*(1-exp(-dt*17))
}


// Catch the vertical fascia before a falling shell disappears inside a
// pier. Only remove the inward component. Corners let the shell slide.
// Deep walls stop at the water, thin rafts can be passed underneath.
export function sideContact(p,land,oldY,emit,i){
  if(p.grounded||p.vy>=0)return
  const radius=.305
  for(const a of land){
    if(!a.active||a.y<oldY+.30||a.y< -2.7)continue
    if((floating(a)||a.kind==='lift'||a.kind==='bridge')&&oldY<a.y-1.54)continue
    const hx=a.w*.5,hz=a.d*.5,x=p.x-a.x,z=p.z-a.z
    if(abs(x)>hx+radius||abs(z)>hz+radius)continue
    const dx=x-limit(x,-hx,hx),dz=z-limit(z,-hz,hz),d=hypot(dx,dz)
    if(d>=radius||d<1e-5)continue
    const nx=dx/d,nz=dz/d,v=nx*p.vx+nz*p.vz
    if(v>=0)continue
    p.x+=nx*(radius-d);p.z+=nz*(radius-d)
    const recoil=v< -3?.16:0
    p.vx-=(1+recoil)*v*nx;p.vz-=(1+recoil)*v*nz
    if(recoil){
      p.dash=0
      emit('bump',i,null,{material:a.kind,intensity:min(1,-v/10)})
    }
  }
}

// A glancing shell contact deflects a fraction of the relative momentum.
// Never turn this into a hard barrier or shove a partner into the water.
export function brush(a,b,deck,emit){
  if(!deck||a.ground!==b.ground||a.reel||b.reel||a.fallen||b.fallen||a.brushed||b.brushed)return
  const dx=b.x-a.x,dz=b.z-a.z,dist=hypot(dx,dz)
  if(dist>.87||dist<.001)return
  const nx=dx/dist,nz=dz/dist,approach=(a.vx-b.vx)*nx+(a.vz-b.vz)*nz
  if(approach<2.2)return
  for(const [i,p] of [a,b].entries()){
    const dir=i?1:-1
    const margin=min(deck.w/2-abs(p.x-deck.x),deck.d/2-abs(p.z-deck.z))
    const impulse=min(2.65,approach*.23)*(p.cargo?.78:1)
    if(margin>.6&&!p.dash){
      p.vx+=nx*dir*impulse;p.vz+=nz*dir*impulse
    }
    p.brushed=.29
  }
  emit('brush',0,null,{intensity:min(1,approach/12)})
}
