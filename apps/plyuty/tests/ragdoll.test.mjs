import test from 'node:test'
import assert from 'node:assert/strict'
import {createInfected} from '../infected.js'
import {Space,box,at,local} from '../physics.js'
import {driveBody,validRagdoll} from '../ragdoll.js'
import {Vector3} from '../three.js'

const flat=()=>0
const skeleton=rig=>rig.root.children[0].children[0].skeleton
const position=(rig,name)=>skeleton(rig).getBoneByName(name).getWorldPosition(new Vector3())

function fall({id=1,angle=0,slope=flat,space=new Space(),fps=60,crawl=0,inspect}={}){
  const rig=createInfected(id)
  const dt=1/fps
  const a={angle,crawl,impactZone:'head',impactSide:.6,impactPower:.82}
  rig.root.position.set(4,slope(4,-3),-3)
  rig.root.rotation.y=angle
  for(let j=-6;j<fps*1.75;j++){
    a.dead=Math.min(1,Math.max(0,(j+1)*1.12*dt))
    a.hit=j<0?0:Math.max(0,1-j*2.62*dt)
    a.hitSerial=j<0?0:1
    rig.update({...a,time:1+j*dt,dt,ground:slope})
    driveBody(rig.root,a,dt,slope,space)
    if(j>=0)inspect?.(rig,j)
  }
  assert.ok(a.ragdoll&&validRagdoll(a.ragdoll))
  return {rig,a}
}

test('Hits drive the skin with inertia, leave IK untouched and release the skeleton',()=>{
  const rig=createInfected(2),control=createInfected(2)
  const a={dt:1/60,impactSide:-.75,impactPower:.95,impactZone:'head',hitSerial:1}
  let difference=0
  for(let frame=0;frame<30;frame++){
    a.hit=Math.max(0,1-frame/23)
    rig.update(a)
    control.update(a)
    driveBody(rig.root,a,a.dt,flat)
    difference=Math.max(difference,position(rig,'Head').distanceTo(position(control,'Head')))
    for(const bone of skeleton(rig).bones){
      const source=skeleton(control).getBoneByName(bone.name)
      assert.ok(bone.position.equals(source.position)&&bone.quaternion.equals(source.quaternion))
      if(!a.hit){
        assert.ok(bone.matrixAutoUpdate)
        assert.ok(position(rig,bone.name).distanceTo(position(control,bone.name))<1e-6)
      }
    }
  }
  assert.ok(difference>.012)
})

test('A solid angled wall catches a falling body, a broken or passable one does not',()=>{
  const angle=.81,space=new Space()
  const center=at(box(4,-3,1,1,angle),0,-.55)
  const wall=space.add(box(center.x,center.z,4,.1,angle))
  const stopped=fall({space,angle,inspect(rig){
    const head=position(rig,'Head')
    assert.ok(local(wall,head.x,head.z)[1]>.112)
  }})
  assert.ok(position(stopped.rig,'Head').y>.38)
  wall.broken=true
  const free=fall({space,angle})
  assert.ok(position(free.rig,'Head').y<.2)
  wall.broken=false
  wall.pass=true
  assert.deepEqual(fall({space,angle}).a.ragdoll,free.a.ragdoll)
})

test('Different builds land on a grade without stretching bones or discontinuous jumps',()=>{
  const slope=(x,z)=>1.7+.095*x-.184*z
  for(let id=0;id<6;id++){
    const fps=[30,60,90][id%3]
    const previous=new Map()
    const {rig}=fall({id,fps,slope,angle:.5*id,crawl:id===4?1:0,inspect(rig){
      for(const bone of skeleton(rig).bones){
        const p=position(rig,bone.name)
        assert.ok(p.y>=slope(p.x,p.z)-.01,`${id} / ${bone.name} below ground`)
        if(previous.has(bone))assert.ok(previous.get(bone).distanceTo(p)*fps<9,`${bone.name} jumped`)
        previous.set(bone,p)
        if(bone.name!=='Pelvis'){
          const len=new Vector3().setFromMatrixPosition(bone.matrix).length()
          assert.ok(Math.abs(len-bone.position.length())<1e-6)
        }
      }
    }})
    const pelvis=position(rig,'Pelvis')
    assert.ok(pelvis.y-slope(pelvis.x,pelvis.z)<.26)
  }
})

test('Saved pose is portable across rigs, sleeps without collision queries, rejects malformed data',()=>{
  const {rig,a}=fall()
  const copy=JSON.parse(JSON.stringify(a))
  const next=createInfected(1)
  next.root.position.copy(rig.root.position)
  const unexpected=()=>assert.fail('queried a sleeping body')
  for(let i=0;i<3;i++){
    next.update({...copy,time:30+i})
    driveBody(next.root,copy,.016,unexpected,i?{near:unexpected}:new Space())
    for(const bone of skeleton(rig).bones){
      assert.ok(position(rig,bone.name).distanceTo(position(next,bone.name))<.0001,bone.name)
    }
  }
  assert.ok(validRagdoll(null)&&validRagdoll(undefined))
  for(const bad of [{},[],a.ragdoll.slice(1),a.ragdoll.map(()=>0),
    [NaN,...a.ragdoll.slice(1)],[500,...a.ragdoll.slice(1)]]){
    assert.equal(validRagdoll(bad),false)
  }
})

test('Removing a support wakes even a body restored from a save',()=>{
  const space=new Space()
  const wall=space.add(box(4,-3.55,4,.1))
  const {rig,a}=fall({space})
  const restored=createInfected(1)
  restored.root.position.copy(rig.root.position)
  function frame(){
    restored.update(a)
    driveBody(restored.root,a,1/60,flat,space)
  }
  frame()
  assert.ok(position(restored,'Head').y>.38)
  wall.broken=true
  frame()
  assert.equal(a.ragdoll,undefined)
  for(let i=0;i<60;i++)frame()
  assert.ok(position(restored,'Head').y<.2)
  assert.ok(a.ragdoll&&validRagdoll(a.ragdoll))
})

test('A legacy corpse first encountered against a panel keeps its head above the hips',()=>{
  const rig=createInfected(0)
  const space=new Space()
  space.add(box(0,-.47,4,.1))
  const a={dead:1,impactSide:-.76}
  for(let i=0;i<60;i++){
    rig.update(a)
    driveBody(rig.root,a,1/60,flat,space)
    const head=position(rig,'Head')
    assert.ok(head.y>.32&&head.z>-.43)
  }
})
