import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from '../three.js'
import {createBody,sightWeight} from '../actors.js'

function actor(fps=60) {
  const camera=new PerspectiveCamera(70,16/9,.025,250),old=globalThis.document
  let body
  try{
    globalThis.document={createElement:()=>({getContext:()=>({})})}
    body=createBody(camera)
  }finally{
    if(old===undefined)delete globalThis.document
    else globalThis.document=old
  }
  const hand=camera.getObjectByName('Side by side').parent
  const [right,left,sleeve,off]=hand.parent.children
  const at=name=>camera.getObjectByName(name).getWorldPosition(new Vector3())
  let time=0
  function step(state,n=1){
    const {x=0,z=0,ground=()=>0,eye=1.63,pitch=-1.27,yaw=0,roll=0}=state
    const baseY=ground(x,z)
    for(let i=0;i<n;i++){
      time+=1/fps
      camera.position.set(x,baseY+eye+.015*Math.sin(time*12),z)
      camera.rotation.set(pitch,yaw,roll,'YXZ')
      body.update({time,dt:1/fps,x,z,eye,pitch,yaw,baseY,ground,...state})
    }
    camera.updateMatrixWorld(true)
  }
  return {camera,right,left,sleeve,off,at,step}
}

test('Both soles meet the cross slope independently while the pelvis lowers and the camera sways',()=>{
  const {step,at,camera}=actor()
  const ground=(x,z)=>3+x*.22-z*.12
  const slope={x:17,z:-5,yaw:.27,ground}
  step(slope,30)
  const stood=at('Pelvis').y
  step({...slope,eye:1.1,roll:.087,pitch:-1.42},45)
  assert.ok(stood-at('Pelvis').y>.26)
  for(const side of [-1,1]){
    const ankle=at('Ankle'+side)
    assert.ok(Math.abs(ankle.y-.098-ground(ankle.x,ankle.z))<.001)
    const axis=camera.getObjectByName('Ankle'+side).localToWorld(new Vector3(0,1,0)).sub(ankle)
    assert.ok(axis.angleTo(new Vector3(-.22,1,.12))<.001)
    assert.ok(at('Knee'+side).z<ankle.z-.16)
    assert.ok(at('Kneepad'+side).distanceTo(at('Knee'+side))<.001)
  }
})

test('Moving over a rise keeps a supporting foot planted through weapon changes',()=>{
  const {step,at}=actor()
  const ground=(x,z)=>.14*Math.sin(z*1.25)
  let planted=0,swings=0,previous
  for(let i=0;i<120;i++){
    step({ground,speed:2,z:-i/30,vz:-2,weapon:i<46?'axe':'shotgun'})
    const feet=[at('Ankle1'),at('Ankle-1')]
    const height=feet.map(p=>p.y-.098-ground(p.x,p.z))
    assert.ok(Math.abs(Math.min(...height))<.002)
    if(Math.max(...height)>.04)swings++
    if(previous&&feet.some((p,j)=>p.distanceTo(previous[j])<.001))planted++
    previous=feet
  }
  assert.ok(swings>55)
  assert.ok(planted>95,'support foot must not follow the camera')
})

test('A grab takes the hand off the stock, resisting extends the arm and release returns it continuously',()=>{
  const {step,right,left,off,camera}=actor()
  const ready={weapon:'shotgun',aim:1,rounds:2}
  step(ready,30)
  const initial=left.position.clone(),held={...ready,grab:1,gripSide:.68}
  assert.equal(sightWeight(held,'shotgun'),0)
  step(held)
  assert.ok(left.position.distanceTo(initial)<.045)
  step(held,20)
  const pulled=left.position.clone()
  assert.ok(pulled.distanceTo(initial)>.1&&right.position.x>.13)
  step({...held,struggle:1,wrenched:1},12)
  const extended=left.position.clone()
  assert.ok(extended.z<pulled.z-.22)
  const elbow=camera.getObjectByName('Left upper sleeve')
  assert.ok(Math.abs(elbow.position.distanceTo(off.position)-.36)<.001)
  step(ready)
  assert.ok(left.position.distanceTo(extended)<.09)
  step(ready,35)
  assert.ok(left.position.distanceTo(initial)<.005)
})

test('The blade crosses the aim point around the damage beat and continues left on a miss',()=>{
  for(const data of [{weapon:'axe'},{weapon:'club'},{weapon:'axe',heavy:true},{weapon:'axe',counter:true,heavy:true}]){
    const {step,right}=actor(120)
    step(data,30)
    const angles=[]
    for(let f=1;f<=62;f++){
      step({...data,attack:f/100})
      const tip=data.weapon==='axe'?new Vector3(0,.285,-.12):new Vector3(0,.477,0)
      tip.applyQuaternion(right.quaternion).add(right.position)
      angles[f]=Math.atan2(tip.x,-tip.z)*180/Math.PI
    }
    assert.ok(angles[30]>15&&Math.abs(angles[46])<2&&angles[62]<-10)
    assert.ok(angles[35]>angles[40]&&angles[40]>angles[46]&&angles[46]>angles[52])
  }
})

test('Side steps and sharp turns keep boots apart on a bank at different frame rates',()=>{
  const ground=(x,z)=>.12*x+.04*z
  for(const fps of [30,60,120]){
    const {step,at}=actor(fps)
    for(let i=0;i<fps;i++){
      const t=i/fps,yaw=Math.max(0,t-.5)*2.5
      step({ground,x:3*t,vx:3,speed:3,yaw})
      const a=at('Ankle-1'),b=at('Ankle1')
      assert.ok((a.x-b.x)*Math.cos(yaw)-(a.z-b.z)*Math.sin(yaw)>.137)
      const low=Math.min(a.y-ground(a.x,a.z),b.y-ground(b.x,b.z))
      assert.ok(Math.abs(low-.098)<.001)
    }
  }
})
