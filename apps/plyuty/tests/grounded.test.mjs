import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from '../three.js'
import {createBody,createInfected} from '../actors.js'

const ground=(x,z)=>.13*x-.18*Math.sin(z)
const h=p=>p.y-ground(p.x,p.z)

function rig(fps=60,infected=false){
  let model,time=0
  const camera=new PerspectiveCamera(70,16/9,.025,250)
  if(infected)model=createInfected(1)
  else {
    const doc=globalThis.document
    try{
      globalThis.document={createElement:()=>({getContext:()=>({})})}
      model=createBody(camera)
    }finally{
      if(doc===undefined)delete globalThis.document
      else globalThis.document=doc
    }
  }
  const root=infected?model.root:camera
  const at=(name,z=0)=>root.getObjectByName(name).localToWorld(new Vector3(0,0,z))
  return ({x=0,z=0,vx=0,vz=0,lean=0,yaw=0,eye=1.62,speed=Math.hypot(vx,vz)}={})=>{
    const baseY=ground(x,z),pitch=-1.34
    root.position.set(x+.405*lean,baseY+(infected?0:eye),z)
    root.rotation.set(infected?0:pitch,yaw,-lean*.11,'YXZ')
    model.update({ground,dt:1/fps,time:time+=1/fps,x,z,baseY,pitch,yaw,eye,speed,vx,vz,lean,weapon:'axe'})
    root.updateMatrixWorld(true)
    return {left:at('Ankle1'),right:at('Ankle-1'),pelvis:at('Pelvis'),toes:[at('Ankle1',.16),at('Ankle-1',.16)]}
  }
}

test('Shoulder peek transfers weight over the hip without moving either sole',()=>{
  const step=rig(),rest=step()
  for(const sign of [1,-1]){
    let pose
    for(let i=0;i<24;i++)pose=step({lean:sign})
    for(const k of ['left','right'])assert.ok(pose[k].distanceTo(rest[k])<.001)
    for(const k of [0,1])assert.ok(pose.toes[k].distanceTo(rest.toes[k])<.001)
    assert.ok((pose.pelvis.x-rest.pelvis.x)*sign>.058)
    assert.ok((pose.pelvis.x-rest.pelvis.x)*sign<.09)
  }
})

test('An obstructed player cannot keep running in place against the wall',()=>{
  const step=rig(),rest=step()
  for(let i=0;i<90;i++){
    const pose=step({vz:-5.5})
    for(const k of ['left','right'])assert.ok(pose[k].distanceTo(rest[k])<.001)
  }
})

test('A sidestep retains a bearing boot for the player and the flanking attacker',()=>{
  for(const fps of [30,60,120])for(const infected of [false,true]){
    const step=rig(fps,infected)
    let last,slip=0,planted=0,wide=0
    for(let i=0;i<fps*2;i++){
      const pose=step({x:3*i/fps,vx:3})
      if(i>=fps*.5){
        const feet=[pose.left,pose.right]
        const movement=feet.map((p,j)=>p.distanceTo(last[j]))
        // A frame straddling toe-off is not a full frame of support.
        // Compare consecutive samples of the same loaded foot.
        for(let j=0;j<2;j++)if(h(feet[j])<.100&&h(last[j])<.100){
          if(movement[j]<.002)planted++
          slip+=movement[j]
        }
        if(Math.abs(pose.left.x-pose.right.x)>.4)wide++
        assert.ok(Math.min(...feet.map(h))<.106)
      }
      last=[pose.left,pose.right]
    }
    assert.ok(wide>fps*.24)
    assert.ok(planted>fps*1.5-Math.ceil(1.5/.10)-3,'fixed frames '+planted+' at '+fps+' Hz')
    assert.ok(slip<.18,'total drift '+slip)
  }
})

test('Sprinting alternates a loaded leg with flight and brakes without foot jumps',()=>{
  for(const fps of [30,60,120]){
    const step=rig(fps)
    let flight=0,contact=0,z=0,vz=0,last
    for(let i=0;i<fps*3;i++){
      const to=i<fps? -5.52:i<fps*1.95?5.52:0
      vz+=(to-vz)*(1-Math.exp(-13/fps));z+=vz/fps
      const pose=step({z,vz})
      if(i>=fps*.25&&i<fps){
        if(Math.min(h(pose.left),h(pose.right))>.13)flight++
        for(const k of ['left','right'])if(pose[k].distanceTo(last[k])<.001)contact++
      }
      if(last)for(const k of ['left','right'])assert.ok(pose[k].distanceTo(last[k])<15/fps)
      last=pose
    }
    assert.ok(flight>fps*.13&&contact>fps*.12)
    assert.ok(Math.abs(h(last.left)-.098)<.002&&Math.abs(h(last.right)-.098)<.002)
  }
})
