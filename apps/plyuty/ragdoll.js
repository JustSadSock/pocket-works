import {Matrix4,Quaternion,Vector3} from './three.js'
import {clamp,local} from './physics.js'

// The animation owns bone.position / quaternion (including IK and its history).
// Drive only the local matrices read by the shared near/far skin. Never stretch
// the mesh or feed a contact correction back into the next animation sample.
const bodies=new WeakMap()
const names=['Pelvis','Spine','Head',null,
  'Shoulder-1','Elbow-1','Wrist-1','Shoulder1','Elbow1','Wrist1',
  'Thigh-1','Knee-1','Ankle-1','Thigh1','Knee1','Ankle1']
const radius=[.155,.142,.102,.123, .108,.072,.064,.108,.072,.064, .127,.094,.118,.127,.094,.118]
const mobility=[.28,.34,.73,.87, .58,.95,1.35,.58,.95,1.35, .42,.71,.97,.42,.71,.97]
// Joint, parent, end point, swing allowance (radians away from the authored angle)
const drives=[[0,-1,1,1.05],[1,0,2,1.74],[2,1,3,.78],
  [4,1,5,2.32],[5,4,6,2.25],[7,1,8,2.32],[8,7,9,2.25],
  [10,0,11,1.1],[11,10,12,1.55],[13,0,14,1.1],[14,13,15,1.55]]

const tips=[6,9,12,15]
const saved=[...drives.map(([i])=>i),...tips]

export function validRagdoll(data){
  if(data==null)return true
  if(!Array.isArray(data)||data.length!==3+4*saved.length)return false
  for(let i=0;i<data.length;i++)if(!Number.isFinite(data[i])||Math.abs(data[i])>3)return false
  for(let i=3;i<data.length;i+=4){
    const length=Math.hypot(data[i],data[i+1],data[i+2],data[i+3])
    if(Math.abs(length-1)>.001)return false
  }
  return true
}

function create(root){
  const mesh=root.children[0].children[0]
  const nodes=names.map((name,i)=>({
    bone:name&&mesh.skeleton.getBoneByName(name),
    pos:new Vector3(),last:new Vector3(),vel:new Vector3(),local:new Vector3(),
    origin:new Vector3(),goal:new Vector3(),prevGoal:new Vector3(),basis:new Quaternion(),
    r:radius[i],weight:mobility[i]
  }))
  return {mesh,nodes,links:[],near:[],initialized:false,sleep:null,settling:0}
}

function sample(body,root,fromRest=false){
  const {nodes,links}=body
  if(!fromRest)for(const i of saved)nodes[i].bone.updateMatrix()
  root.updateMatrixWorld(true)
  for(const p of nodes){
    p.prevGoal.copy(p.goal)
    if(p.bone)p.goal.setFromMatrixPosition(p.bone.matrixWorld)
    else p.goal.set(0,.105,.032).applyMatrix4(nodes[2].bone.matrixWorld)
    if(!body.initialized){
      p.pos.copy(p.goal)
      p.prevGoal.copy(p.goal)
    }
  }
  if(body.initialized)return
  // Cross braces keep the ribcage and pelvis coherent while a shoulder or
  // hip bears weight on a step. The head, elbows and knees rotate freely.
  for(const [i,j] of [[0,1],[1,2],[2,3],[4,7],[1,4],[1,7],[2,4],[2,7],
    [4,5],[5,6],[7,8],[8,9],[0,10],[0,13],[10,13],[1,10],[1,13],
    [10,11],[11,12],[13,14],[14,15]]){
    const a=nodes[i],b=nodes[j]
    const length=a.pos.distanceTo(b.pos)
    links.push({a,b,min:length,max:length})
  }
  for(const [i,j,min,max] of [[0,2,.50,.64],[1,3,.485,.57],
    [4,6,.14,.58],[7,9,.14,.58],[10,12,.21,.8],[13,15,.21,.8],
    [11,14,.17,1.03],[12,15,.15,1.60],[5,1,.195,.54],[8,1,.195,.54]]){
    links.push({a:nodes[i],b:nodes[j],min,max})
  }
  body.initialized=true
}

function strike(nodes,a){
  const side=a.impactSide||.1
  const yaw=a.angle||0
  const force=.62+1.75*(a.impactPower??.6)
  const direction=new Vector3(.66*side,.22,-1).applyAxisAngle(up,yaw)
  if(a.impulse&&Math.hypot(a.impulse.x,a.impulse.z)>.001){
    direction.set(a.impulse.x,0,a.impulse.z).normalize()
    direction.y=.22
  }
  const hit=a.impactZone
  const center=hit==='head'?3:hit==='leg'?(side<0?11:14):
               hit==='parry'?(side<0?6:9):1
  for(const p of nodes){
    const d=p.pos.distanceTo(nodes[center].pos)
    p.vel.addScaledVector(direction,force/(1+6*d*d))
  }
}

const up=new Vector3(0,1,0)
const delta=new Vector3()
function project({a,b,min,max}){
  delta.subVectors(b.pos,a.pos)
  const len=delta.length()
  if(len<.00001||len>=min&&len<=max)return
  const amount=(len-clamp(len,min,max))/(len*(a.weight+b.weight))
  a.pos.addScaledVector(delta,amount*a.weight)
  b.pos.addScaledVector(delta,-amount*b.weight)
}

// An actor can first enter the visible set already lying across a thin
// panel. Seed its particles on the side from which the root approached.
function seedContact({pos,r},b,root){
  if(pos.y+r<=b.lo||pos.y-r>=b.hi)return
  const [x,z]=local(b,pos.x,pos.z),[u,v]=local(b,root.x,root.z)
  const w=b.w*.5+r,d=b.d*.5+r
  const tx=(u-Math.sign(u)*w)/(u-x)
  const tz=(v-Math.sign(v)*d)/(v-z)
  let dx=0,dz=0
  if(Math.abs(u)>=w-1e-6&&tx>=-1e-5&&tx<1&&Math.abs(v+(z-v)*tx)<=d)dx=Math.sign(u)*w-x
  else if(Math.abs(v)>=d-1e-6&&tz>=-1e-5&&tz<1&&Math.abs(u+(x-u)*tz)<=w)dz=Math.sign(v)*d-z
  pos.x+=dx*b.cos+dz*b.sin
  pos.z+=dz*b.cos-dx*b.sin
}

function seed(nodes,boxes,root){
  for(const b of boxes)for(const p of nodes)seedContact(p,b,root)
  // Old saves and offscreen falls have no impact history. Lift a horizontal
  // torso that starts compressed against a barrier before solving distances,
  // otherwise the first projection can fold the spine under the hips.
  const {pos:hip}=nodes[0],{pos:head,goal}=nodes[2]
  if(head.distanceToSquared(goal)<.001||head.y>hip.y+.3)return
  const span=nodes[0].goal.distanceTo(goal)
  const horizontal=Math.hypot(head.x-hip.x,head.z-hip.z)
  const lift=hip.y+Math.sqrt(Math.max(0,span*span-horizontal*horizontal))-head.y
  if(lift<=0)return
  nodes[1].pos.y+=lift*.29
  for(const i of [2,3])nodes[i].pos.y+=lift
  for(const i of [4,7])nodes[i].pos.y+=lift*.81
}

function contact(p,boxes){
  const {pos,r}=p
  for(const b of boxes){
    if(pos.y+r<=b.lo||pos.y-r>=b.hi)continue
    // A hard correction can cross a thin panel in one iteration, in
    // particular when a crawling leg starts tucked against a gate.
    if(p.last.distanceToSquared(pos)>r*r)seedContact(p,b,p.last)
    const [x,z]=local(b,pos.x,pos.z)
    const dx=b.w*.5+r-Math.abs(x),dz=b.d*.5+r-Math.abs(z)
    if(dx<=0||dz<=0)continue
    const dy=b.hi+r-pos.y
    if(dy<Math.min(dx,dz)){
      pos.y+=dy
      p.floor=true
    }else{
      const u=dx<dz?Math.sign(x||1)*dx:0,v=dx>=dz?Math.sign(z||1)*dz:0
      pos.x+=u*b.cos+v*b.sin
      pos.z+=v*b.cos-u*b.sin
    }
  }
  if(pos.y<p.support){
    pos.y=p.support
    p.floor=true
  }
}

function advance(body,dt,dead,ground,boxes){
  // Bounded substeps keep stiffness and contact speeds comparable across
  // refresh rates. Partial release lets the pelvis lead the fall and the
  // distal joints trail, then gravity and friction do the settling.
  const count=Math.ceil(dt*100)
  const h=dt/count,release=clamp((dead-.15)/.7)
  const {nodes,links}=body
  for(let step=1;step<=count;step++){
    for(const p of nodes){
      p.last.copy(p.pos)
      const omega=(28-22*release)/(1+p.weight*.54)
      delta.lerpVectors(p.prevGoal,p.goal,step/count).sub(p.pos)
      p.vel.addScaledVector(delta,omega*omega*h)
      p.vel.y-=9.81*h*release
      p.vel.multiplyScalar(1/(1+1.45*omega*h)).clampLength(0,6.2)
      p.pos.addScaledVector(p.vel,h)
      p.floor=false
      p.support=ground(p.pos.x,p.pos.z)+p.r
    }
    for(let k=0;k<6;k++){
      for(const link of links)project(link)
      if(body.near.length&&(k===0||k===4))for(const p of nodes)catchBody(p,body.near)
      for(const p of nodes)contact(p,boxes)
    }
    for(const p of nodes){
      const bounce=p.floor&&p.vel.y<-.85?-p.vel.y*.125:0
      p.vel.subVectors(p.pos,p.last).multiplyScalar(1/h)
      if(p.floor){
        p.vel.multiplyScalar(Math.exp(-23*h))
        p.vel.y=bounce
      }
    }
  }
}

const invMesh=new Matrix4()
const from=new Vector3(),to=new Vector3(),offset=new Vector3()
const lateral=new Vector3(),cross=new Vector3(),twist=new Quaternion()
const parent=new Quaternion(),swing=new Quaternion(),localQ=new Quaternion()

function setMatrix(bone,x,q){
  bone.matrixAutoUpdate=false
  bone.matrix.compose(x,q,bone.scale)
  bone.matrixWorldNeedsUpdate=true
}

// A spherical knee can flip sideways once the heel catches. Keep the
// solver's foot target but bias the bend toward the animated knee pole.
const axis=new Vector3(),pole=new Vector3(),bias=new Vector3()
function kneeTarget(nodes,i,origin){
  const thigh=nodes[i],knee=nodes[i+1],ankle=nodes[i+2]
  axis.subVectors(ankle.local,origin)
  const d=Math.max(.03,axis.length())
  axis.normalize()
  const a=knee.bone.position.lengthSq(),b=ankle.bone.position.lengthSq()
  const along=(a-b+d*d)/(2*d)
  const bend=Math.sqrt(Math.max(0,a-along*along))
  pole.subVectors(knee.local,origin).projectOnPlane(axis).clampLength(0,.115)
  bias.lerpVectors(thigh.goal,ankle.goal,.5).sub(knee.goal).negate()
  bias.transformDirection(invMesh)
  bias.y=Math.max(.35,bias.y)
  bias.projectOnPlane(axis).normalize()
  pole.addScaledVector(bias,.226).setLength(bend)
  knee.local.copy(origin).addScaledVector(axis,along).add(pole)
}

// The solver's wrist and ankle particles are not the ends of the rendered
// hands and boots. After angular limiting, project the actual skinned limb
// onto the contact plane at constant length. Work in mesh space so even the
// nonuniform build scale on a breaker preserves the correct plane normal.
const pivot=new Vector3(),tipWorld=new Vector3(),normal=new Vector3()
const priorN=new Vector3(),sideAxis=new Vector3(),prevTip=new Vector3()
let priorLimit=0
const ray=new Vector3(),bent=new Vector3(),arc=new Quaternion()
function clearPlane(matrix,q,dx,dy,dz,distance){
  const m=matrix.elements
  normal.set(m[0]*dx+m[1]*dy+m[2]*dz,m[4]*dx+m[5]*dy+m[6]*dz,m[8]*dx+m[9]*dy+m[10]*dz)
  const scale=normal.length(),length=ray.length()
  normal.multiplyScalar(1/scale)
  const above=ray.dot(normal)
  const required=clamp(above+distance/scale,-length,length*.99998)
  if(required<=above)return
  bent.copy(ray).addScaledVector(normal,-above)
  if(bent.lengthSq()<1e-9){
    if(Math.abs(normal.z)<.8)bent.set(0,0,1)
    else bent.set(1,0,0)
    bent.projectOnPlane(normal)
  }
  bent.setLength(Math.sqrt(length*length-required*required)).addScaledVector(normal,required)
  const dot=normal.dot(priorN)
  if(Math.abs(dot)<.999&&bent.dot(priorN)<priorLimit){
    // Two simultaneous contacts (the toe is in a corner). Alternate
    // projections there can flip the foot from one plane to the other.
    const a=(required-dot*priorLimit)/(1-dot*dot)
    const b=priorLimit-dot*a
    sideAxis.crossVectors(priorN,normal).normalize()
    const sign=Math.sign(sideAxis.dot(prevTip))||Math.sign(sideAxis.dot(ray))||1
    bent.copy(normal).multiplyScalar(a).addScaledVector(priorN,b)
    bent.addScaledVector(sideAxis,sign*Math.sqrt(Math.max(0,length*length-bent.lengthSq())))
  }
  priorN.copy(normal)
  priorLimit=required
  arc.setFromUnitVectors(ray.normalize(),delta.copy(bent).normalize())
  q.premultiply(arc)
  ray.copy(bent).setLength(length)
}

// At most three projections for a corner between a panel and a slope.
// The elbow remains on its side of even a narrow fence after a hard stop.
function clearance(matrix,origin,q,end,r,ground,boxes,previous){
  priorN.set(0,0,0);priorLimit=-1
  pivot.copy(origin).applyMatrix4(matrix)
  ray.copy(end).applyQuaternion(q)
  prevTip.copy(previous||ray)
  for(let k=0;k<3;k++){
    tipWorld.copy(origin).add(ray).applyMatrix4(matrix)
    const {x,y,z}=tipWorld
    const below=ground(x,z)+r-y
    if(below>.0001){
      clearPlane(matrix,q,0,1,0,below+.001)
      continue
    }
    let hit=false
    for(const b of boxes){
      if(y+r<=b.lo||y-r>=b.hi)continue
      const [u,v]=local(b,x,z)
      const w=b.w*.5+r,d=b.d*.5+r
      if(Math.abs(u)>=w+.05||Math.abs(v)>=d+.05)continue
      const [a,c]=local(b,pivot.x,pivot.z)
      const sx=Math.sign(Math.abs(a)>=w-.01?a:u)||1
      const sz=Math.sign(Math.abs(c)>=d-.01?c:v)||1
      const du=w-sx*u,dv=d-sz*v,dy=b.hi+r-y
      if(Math.min(du,dv)<.0001)continue
      if(dy<Math.min(du,dv))clearPlane(matrix,q,0,1,0,dy+.001)
      else if(du<dv)clearPlane(matrix,q,sx*b.cos,0,-sx*b.sin,du+.001)
      else clearPlane(matrix,q,sz*b.sin,0,sz*b.cos,dv+.001)
      hit=true
      break
    }
    if(!hit)break
  }
  if(previous)previous.copy(ray)
}

const finger=new Vector3(0,-.171,.031),toe=new Vector3(0,-.068,.149)
function extremities(body,save,ground,boxes){
  const {mesh,nodes}=body
  for(const i of tips){
    const {origin,bone,basis}=nodes[i],joint=nodes[i-1],palm=i<=9
    origin.copy(bone.position).applyQuaternion(joint.basis).add(joint.origin)
    basis.multiplyQuaternions(joint.basis,bone.quaternion)
    finger.x=i===6?.015:-.015
    const previous=nodes[i].tip??=new Vector3()
    clearance(mesh.matrixWorld,origin,basis,palm?finger:toe,palm?.038:.052,ground,boxes,previous)
    localQ.copy(joint.basis).invert().multiply(basis)
    setMatrix(bone,bone.position,localQ)
    if(save)localQ.toArray(save,save.length)
  }
}

function retarget(body,mix,save,dt,ground,boxes){
  const {nodes,mesh}=body
  invMesh.copy(mesh.matrixWorld).invert()
  for(const p of nodes)p.local.copy(p.pos).applyMatrix4(invMesh)
  const pelvis=offset.lerpVectors(nodes[0].bone.position,nodes[0].local,mix)
  if(save)pelvis.toArray(save)
  for(const [i,parentId,tip,limit] of drives){
    const {bone,basis,origin}=nodes[i]
    if(parentId===-1){
      parent.identity()
      origin.copy(pelvis)
    }else{
      parent.copy(nodes[parentId].basis)
      origin.copy(bone.position).applyQuaternion(parent).add(nodes[parentId].origin)
    }
    const prone=i>=10&&delta.subVectors(nodes[i<=11?12:15].goal,nodes[0].goal).transformDirection(invMesh).z<-.75
    if((i===10||i===13)&&!prone)kneeTarget(nodes,i,origin)
    basis.multiplyQuaternions(parent,bone.quaternion)
    if(tip===3)from.set(0,.105,.032)
    else from.copy(nodes[tip].bone.position)
    const length=from.length()
    from.applyQuaternion(basis).normalize()
    to.subVectors(nodes[tip].local,origin).normalize()
    // A projecting joint and its skin can diverge where two contacts meet.
    // Respect the actual parent pivot and the original segment length.
    const end=nodes[tip]
    const floorY=end.local.y+(end.support-end.pos.y)*invMesh.elements[5]
    const minY=clamp((floorY-origin.y)/length,-1,.9999)
    if(i>=4&&(i<10||prone)&&to.y<minY){
      to.y=0
      to.setLength(Math.sqrt(1-minY*minY))
      to.y=minY
      to.normalize()
    }
    swing.setFromUnitVectors(from,to)
    basis.premultiply(swing)
    // Resolve roll from the two contact points across the hips/shoulders.
    if(i<2){
      lateral.subVectors(nodes[i?7:13].local,nodes[i?4:10].local).projectOnPlane(to).normalize()
      from.set(1,0,0).applyQuaternion(basis).projectOnPlane(to).normalize()
      const roll=Math.atan2(cross.crossVectors(from,lateral).dot(to),from.dot(lateral))
      basis.premultiply(twist.setFromAxisAngle(to,clamp(roll,-1.2,1.2)))
    }
    localQ.copy(parent).invert().multiply(basis)
    const angle=bone.quaternion.angleTo(localQ)
    localQ.slerp(bone.quaternion,1-mix*Math.min(1,(prone?2.21:limit)/Math.max(.001,angle)))
    // The target pole can change sides as a kneeling leg straightens.
    // Bound its angular travel instead of flipping through the straight leg.
    const joint=nodes[i]
    if(joint.rotation&&mix>.5&&dt>0){
      joint.rotation.rotateTowards(localQ,(i>=10?14:16)*dt)
      localQ.copy(joint.rotation)
    }else joint.rotation=localQ.clone()
    basis.multiplyQuaternions(parent,localQ)
    // Keep ankles driven by the knee pole. Projecting a vertical shin
    // against the floor here can flip its bend as the leg straightens.
    const shin=tip===12||tip===15
    if(mix>=.999&&(i===1||i>=4&&!shin)){
      clearance(mesh.matrixWorld,origin,basis,end.bone.position,end.r,ground,boxes)
      localQ.copy(parent).invert().multiply(basis)
      joint.rotation.copy(localQ)
    }
    setMatrix(bone,i?bone.position:pelvis,localQ)
    if(save)localQ.toArray(save,save.length)
  }
  if(mix>=.999)extremities(body,save,ground,boxes)
}

function nearby(root,space){
  return space?.near(root.position.x,root.position.z,2).filter(b=>!b.pass&&!b.ghost)??[]
}

// A sleeping actor supplies a small fixed set of world-space capsules.
// They come from the final skin (including a restored save), not from the
// approximate simulation particles. Only a newly falling actor queries them.
const rested=new WeakMap()
const spans=[[0,1,.143],[1,2,.151],[2,3,.11],[4,7,.114],
  [4,5,.072],[5,6,.055],[7,8,.072],[8,9,.055],
  [10,11,.103],[11,12,.078],[13,14,.103],[14,15,.078]]
function freezeSupport(root,a,body){
  root.updateMatrixWorld(true)
  const points=body.nodes.map(({bone})=>bone&&new Vector3().setFromMatrixPosition(bone.matrixWorld))
  points[3]=new Vector3(0,.105,.032).applyMatrix4(body.nodes[2].bone.matrixWorld)
  const shape=spans.map(([i,j,r])=>{
    const start=points[i],end=points[j],axis=new Vector3().subVectors(end,start)
    return {start,axis,r,inverse:1/Math.max(1e-8,axis.lengthSq()),
      low:start.clone().min(end).addScalar(-r),high:start.clone().max(end).addScalar(r)}
  })
  rested.set(a,{actor:a,pose:a.ragdoll,center:points[0],shape})
}

function neighbours(root,a,crowd,result){
  result.length=0
  for(const other of crowd){
    if(other===a||!other.ragdoll)continue
    const rest=rested.get(other)
    if(!rest||rest.pose!==other.ragdoll)continue
    const {center}=rest
    if(center.distanceToSquared(root.position)<8.5)result.push(rest)
  }
  // Bound narrow phase cost even in a crowded doorway.
  if(result.length>3){
    result.sort((a,b)=>a.center.distanceToSquared(root.position)-b.center.distanceToSquared(root.position))
    result.length=3
  }
}

// Unilateral contacts. Existing bodies stay asleep. A skewed impact slides
// sideways along a torso instead of lifting the entire skeleton as one block.
const nearest=new Vector3()
function catchBody(p,supports){
  const {pos,r}=p
  for(const support of supports)for(const c of support.shape){
    const {low,high}=c
    if(pos.x<low.x-r||pos.x>high.x+r||pos.z<low.z-r||pos.z>high.z+r||
       pos.y<low.y-r||pos.y>high.y+r)continue
    const along=clamp(delta.subVectors(pos,c.start).dot(c.axis)*c.inverse)
    nearest.copy(c.start).addScaledVector(c.axis,along)
    delta.subVectors(pos,nearest)
    const length=delta.length(),margin=r+c.r
    if(length>=margin)continue
    // Allow soft clothing to compress and bleed off tangential speed.
    if(delta.y>-.035){
      delta.y=Math.max(delta.y,.055)
      p.floor=true
    }
    pos.addScaledVector(delta.normalize(),Math.min(.023,(margin-length)*.82))
  }
}

function restore(body,data,boxes,root,a){
  let index=3
  for(const i of saved){
    const {bone}=body.nodes[i]
    setMatrix(bone,i?bone.position:offset.fromArray(data),localQ.fromArray(data,index).normalize())
    index+=4
  }
  body.sleep=data
  freezeSupport(root,a,body)
  // Doors and furniture keep their collider identity as they move. Watching
  // those references is much cheaper than solving every resting body.
  body.supports=boxes.map(box=>({box,x:box.x,z:box.z,cos:box.cos,sin:box.sin}))
}

function shifted({box,x,z,cos,sin}){
  return box.broken||box.pass||box.ghost||x!==box.x||z!==box.z||cos!==box.cos||sin!==box.sin
}

// Called immediately after animation and before rendering. No skeleton and
// terrain queries for undisturbed actors or already sleeping bodies.
export function driveBody(root,a,dt,ground,space,crowd=[]){
  const dead=a.dead||0
  let body=bodies.get(root)
  if(body?.sleep&&body.sleep===a.ragdoll&&dead>=1){
    if(!body.supports.some(shifted)&&!body.near.some(b=>b.actor.ragdoll!==b.pose))return
    // A resting pose may come straight from a save. Seed particles from
    // its matrices before sampling the authored fall again.
    if(!body.initialized)sample(body,root,true)
    body.sleep=null
    body.settling=0
    delete a.ragdoll
    for(const i of saved)body.nodes[i].bone.matrixAutoUpdate=true
  }
  if(body&&(body.sleep||!dead&&!a.hit)){
    for(const i of saved)body.nodes[i].bone.matrixAutoUpdate=true
    bodies.delete(root)
    body=null
  }
  if(!dead&&!a.hit)return
  if(!body){
    body=create(root)
    bodies.set(root,body)
  }
  if(dead>=1&&a.ragdoll&&validRagdoll(a.ragdoll)){
    restore(body,a.ragdoll,nearby(root,space),root,a)
    return
  }
  const first=!body.initialized
  sample(body,root)
  if(a.hit>0&&body.serial!==(a.hitSerial??0)){
    strike(body.nodes,a)
    body.serial=a.hitSerial??0
  }
  const boxes=nearby(root,space)
  if(first&&boxes.length)seed(body.nodes,boxes,root.position)
  dt=clamp(dt,0,.08)
  if(dead)neighbours(root,a,crowd,body.near)
  if(dt)advance(body,dt,dead,ground,boxes)
  else for(const p of body.nodes)p.support=p.pos.y
  if(dead>=1)body.settling+=dt
  const save=body.settling>.64?[]:null
  const weight=dead?1:.72*clamp(a.hit*3)
  retarget(body,weight,save,dt,ground,boxes)
  if(save){
    const packed=save.map(n=>Math.round(n*1e5)/1e5)
    if(validRagdoll(packed)){
      a.ragdoll=packed
      restore(body,packed,boxes,root,a)
    }
  }
}
