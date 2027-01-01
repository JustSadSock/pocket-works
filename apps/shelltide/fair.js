// Three on-foot machines. Their state lives on the actual deck so that
// a save in the middle of a pass preserves velocities, catches and turns.
const {abs,min,max,hypot,exp}=Math
const clamp=(x,n)=>max(-n,min(n,x))
const riding=(p,a)=>p.ground===a.id&&!p.reel&&!p.fallen
export const isFair=a=>a.table||a.volley||a.rudder!=null

function score(a,s,emit,player){
  a.beat++
  a.flash=.48
  emit('pickup',player,null,{note:a.beat})
  if(a.beat===a.course.length){
    s.links[a.link]=true
    emit('switch',player)
  }
}

// The brass board has two independent, spring-loaded runners. The red
// runner drives one axis of the bead, the blue one the other. Passing
// through a cup is enough; nobody has to stop on a pixel.
function table(a,s,dt,emit){
  const b=a.ball
  const drive=[0,0]
  for(let i=0;i<2;i++){
    const p=s.players[i],x=p.x-a.x-(i?4.55:-4.55),z=p.z-a.z
    const live=riding(p,a)&&abs(x)<2.04&&abs(z)<2.39
    a.lit[i]=live
    const axis=i^(a.reverse?1:0)
    drive[axis]=live?clamp((axis?z:x)/1.24,1):0
  }
  const staffed=a.lit.every(Boolean)
  const drag=exp(-(staffed?(a.kind==='ice'?2.65:4.15):11)*dt)
  for(const [j,k] of ['x','z'].entries()){
    const velocity='v'+k
    b[velocity]=b[velocity]*drag+(staffed?drive[j]*17*dt:0)
    b[k]+=b[velocity]*dt
    if(abs(b[k])>2.63){
      b[k]=clamp(b[k],2.63)
      b[velocity]*=-.52
    }
  }
  const [x,z]=a.course[a.beat]
  if(!staffed||hypot(x-b.x,z-b.z)>.65)return
  score(a,s,emit,a.beat%2)
  b.vx*=.43;b.vz*=.43
  if(a.swap&&a.beat<a.course.length)a.reverse=!a.reverse
}

// A coloured arc is a prediction, not a canned QTE. The player must
// actually meet the ball in the air. A miss bounces at the receiving
// end without taking away the last successful pass.
export function arc(a){
  const j=a.beat,goal=a.course[j]||a.course.at(-1)
  const source=a.retry?goal:a.course[j-1]||[0,0]
  const u=min(1,a.flight),k=u*(2-u)
  return {x:a.x+source[0]+(goal[0]-source[0])*k,z:a.z+source[1]+(goal[1]-source[1])*k,
    y:a.y+1.24+4*u*(1-u)*(a.retry?2.38:3.14)}
}
function volley(a,s,dt,emit){
  if(!a.flight&&!s.players.every(p=>riding(p,a)))return
  const i=a.course[a.beat][2],p=s.players[i]
  a.flight+=dt/(a.retry?1.32:1.75)
  if(a.flight>.56&&a.flight<1.03&&p.ground<0&&p.safe.ground===a.id&&!p.reel&&!p.fallen){
    const ball=arc(a)
    if(hypot(p.x-ball.x,p.z-ball.z)<1.2&&abs(ball.y-p.y-1.08)<1.18&&p.y>a.y+.64){
      p.action=1
      score(a,s,emit,i)
      a.flight=0;a.retry=false
      return
    }
  }
  if(a.flight>=1.03){
    a.retry=true;a.flight=0
    emit('bounce',i)
  }
}

// One courier shifts the stern to steer. Their friend moves the
// receiving basket across the bow. At each gate the hull AND basket
// must coincide with the two beacons. Motion is relative to the deck.
function steer(a,s,dt,emit){
  const j=a.beat
  const [gate,basket]=a.course[j]
  const i=a.rudder,helm=s.players[i],bow=s.players[1-i]
  const rear=riding(helm,a)&&abs(helm.z-a.z-1.64)<1.25
  const front=riding(bow,a)&&abs(bow.z-a.z+1.64)<1.25
  a.lit[i]=rear;a.lit[1-i]=front
  const demand=rear?clamp((helm.x-a.x)*.64,1):0
  a.drift+=(demand*4.6-a.drift)*(1-exp(-dt*8))
  const x=a.x,z=a.z
  // A back-jump can strand one partner on shore. The mooring pulls
  // the raft back for them, keeping every already collected buoy.
  const separated=s.players.some(p=>p.grounded&&p.ground<a.id)
  if(separated){
    a.travel=max(0,a.travel-3.75*dt)
    a.x-=clamp(a.x,dt*3.75)
    a.drift=0
  }else if(rear)a.x=clamp(a.x+a.drift*dt,4.7)
  a.riding=Number(riding(helm,a))+Number(riding(bow,a))
  const aligned=abs(a.x-gate)<1.04
  const caught=abs(bow.x-a.x-basket)<.94
  const distance=(j+1)*6.8
  if(rear&&front)a.travel=min(distance,a.travel+dt*4.65)
  a.z=a.oz-a.travel
  a.phase=a.travel/(-a.dz)
  a.mx=a.x-x;a.mz=a.z-z;a.my=0
  if(a.travel===distance&&rear&&front&&aligned&&caught){
    score(a,s,emit,1-i)
    if(a.swap&&a.beat<a.course.length)a.rudder=1-i
    if(a.phase===1)a.crossed=true
  }
}

export function playFair(a,s,dt,emit){
  a.flash=max(0,a.flash-dt)
  if(s.links[a.link]){
    if(a.rudder!=null)a.mx=a.my=a.mz=0
    return
  }
  if(a.table)table(a,s,dt,emit)
  else if(a.volley)volley(a,s,dt,emit)
  else steer(a,s,dt,emit)
}
export function fairGoal(s){
  const a=s.land.find(d=>isFair(d)&&!s.links[d.link]&&s.players.some(p=>abs(p.z-d.z)<d.d*.5+4.6))
  if(!a)return
  const names=['Луша','Тюк'],step=' · '+a.beat+' / '+a.course.length
  if(a.table)return names[+a.reverse]+' ↔   '+names[1-a.reverse]+' ↕   Кати жемчужину в огоньки'+step
  if(a.volley)return names[a.course[a.beat][2]]+', отбей жемчужину в прыжке'+step
  return names[a.rudder]+' у руля · '+names[1-a.rudder]+' к буйку на носу'+step
}
