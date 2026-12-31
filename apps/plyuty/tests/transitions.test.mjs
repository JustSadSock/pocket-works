import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from '../three.js'
import {createBody} from '../actors.js'

function rig(dt=1/60){
 const camera=new PerspectiveCamera(66,16/9,.03,300),old=globalThis.document
 let body
 try{
  globalThis.document={createElement:()=>({getContext:()=>({})})}
  body=createBody(camera)
 }finally{
  if(old===undefined)delete globalThis.document
  else globalThis.document=old
 }
 const double=camera.getObjectByName('Side by side')
 const grip=double.parent,frame=grip.parent,off=frame.children[1]
 const step=(data,n=1)=>{
  for(let i=0;i<n;i++)body.update({dt,...data})
  camera.updateMatrixWorld(true)
 }
 return {camera,double,grip,frame,off,step}
}

test('The old weapon leaves first. The new one comes up from below on a crafted or manual swap',()=>{
 for(const fps of [30,60,120]){
  const {double,step,frame}=rig(1/fps)
  step({weapon:'shotgun',rounds:1},fps)
  step({weapon:'axe'},Math.floor(fps*.077))
  assert.ok(double.visible&&frame.position.y<-.03)
  step({weapon:'axe'},Math.round(fps*.10))
  assert.ok(!double.visible&&frame.position.y<-.12)
  step({weapon:'axe'},Math.round(fps*.25))
  assert.ok(Math.abs(frame.position.y)<.0001)
  const craft={weapon:'shotgun',rounds:2,interact:.32,contact:{kind:'craft'}}
  step(craft,Math.floor(fps*.08))
  assert.ok(!double.visible&&frame.position.y<-.035)
  step(craft,Math.floor(fps*.1))
  assert.ok(double.visible&&frame.position.y<-.11)
  step({weapon:'shotgun',rounds:2,aim:1},fps)
  const sight=double.localToWorld(new Vector3(0,.083,-.562))
  assert.ok(Math.abs(sight.x)<.001&&Math.abs(sight.y)<.001)
 }
})

test('Cancelling a draw reverses the existing motion without showing an intermediate prop',()=>{
 const {double,step,frame}=rig()
 step({weapon:'shotgun'})
 step({weapon:'gun'},6)
 const before=frame.position.y
 assert.ok(before<-.09)
 step({weapon:'shotgun'})
 assert.ok(double.visible&&frame.position.y>before&&frame.position.y<-.06)
 step({weapon:'shotgun'},15)
 assert.ok(double.visible&&Math.abs(frame.position.y)<.001)
})

test('Guard transmits its braced pose to a riposte and lets the support hand withdraw',()=>{
 const {step,grip,off}=rig()
 step({weapon:'axe',guard:1},18)
 const braced=grip.quaternion.clone()
 step({weapon:'axe',guard:1,impact:1,riposte:1.18})
 assert.ok(grip.quaternion.angleTo(braced)<.115)
 const parry=grip.quaternion.clone()
 const counter={weapon:'axe',heavy:true,counter:true}
 step({...counter,attack:.02})
 assert.ok(grip.quaternion.angleTo(parry)<.18&&off.visible)
 for(let f=2;f<=15;f++)step({...counter,attack:f/33})
 assert.ok(grip.position.z<-.64)
 for(let f=16;f<=33;f++)step({...counter,attack:f/33})
 step({weapon:'axe'},18)
 assert.ok(!off.visible)
})

test('A cancelled reach returns to the fore-end rather than jumping back in a frame',()=>{
 const {step,off}=rig()
 const state={weapon:'shotgun',rounds:2}
 step(state,30)
 const start=off.position.clone()
 step({...state,contact:{kind:'pickup'},interact:.45},14)
 const reach=off.position.clone()
 step(state)
 assert.ok(reach.distanceTo(start)>.15)
 assert.ok(off.position.distanceTo(reach)<.53*start.distanceTo(reach))
 step(state,24)
 assert.ok(off.position.distanceTo(start)<.01)
})

test('Changing direction does not mirror the planted leg or freeze it during a swap',()=>{
 const {camera,step}=rig()
 const stride={pitch:-1.28,speed:3,vz:-3}
 step(stride,15)
 const thigh=camera.getObjectByName('Thigh1')
 const forward=thigh.rotation.x
 step({...stride,vz:3})
 assert.ok(Math.abs(thigh.rotation.x-forward)<.21)
 const back=thigh.rotation.x
 step({...stride,vz:3,weapon:'shotgun'},5)
 assert.ok(Math.abs(thigh.rotation.x-back)>.07)
 step({...stride,vx:3,vz:0,weapon:'shotgun'},20)
 assert.ok(Math.abs(thigh.rotation.z)>.018)
})
