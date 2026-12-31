import test from 'node:test'
import assert from 'node:assert/strict'
import {createInfected} from '../infected.js'
import {Space,box} from '../physics.js'
import {driveBody,validRagdoll} from '../ragdoll.js'
import {Vector3} from '../three.js'

const flat=()=>0
function subject(id,x=0,z=0,angle=0,hz=60){
  const rig=createInfected(id)
  const skeleton=rig.root.children[0].children[0].skeleton
  const a={id,x,z,angle,dt:1/hz,impactPower:.82,impactSide:.54,impactZone:'head'}
  rig.root.position.set(x,0,z)
  rig.root.rotation.y=angle
  const sample=(name,x=0,y=0,z=0)=>new Vector3(x,y,z).applyMatrix4(skeleton.getBoneByName(name).matrixWorld)
  function advance(j,space,ground=flat,crowd=[]){
    const t=j*a.dt
    a.time=2+t
    a.dead=Math.max(0,Math.min(1,(t+a.dt)*1.12))
    a.hit=j<0?0:Math.max(0,1-t*2.62)
    a.hitSerial=j<0?0:1
    rig.update({...a,ground})
    driveBody(rig.root,a,a.dt,ground,space,crowd)
    rig.root.updateMatrixWorld(true)
  }
  const fall=(space,crowd)=>{
    for(let j=-8;j<hz*1.72;j++)advance(j,space,flat,crowd)
    assert.ok(a.ragdoll&&validRagdoll(a.ragdoll))
  }
  return {rig,a,sample,advance,fall}
}

test('Palms, sleeves and boot tips stay on the near side of a fence on a grade',()=>{
  // Deliberately pin the heel at the line where the grade meets a wall.
  for(const c of [8,9,37,41,46,55,71,82]){
    const hz=[30,60,90][c%3],space=new Space(),wall=c%5===0?-2:-.36-(c%7)*.12
    space.add(box(0,wall-.05,4,.1))
    const ground=(x,z)=>.1*Math.cos(c)*x+.2*Math.sin(c)*z
    const {a,advance,sample}=subject(c%6,0,0,.55*Math.cos(c*.39),hz)
    Object.assign(a,{impactZone:['head','leg','torso'][c%3],impactPower:.8,
      impactSide:Math.sin(c*.7),crawl:c%7===0?1:0,kneel:c%9===1?1:0})
    const last=new Map()
    for(let j=-8;j<hz*1.7;j++){
      advance(j,space,ground)
      if(j<0)continue
      for(const side of [-1,1]){
        const probes=[
          [sample('Elbow'+side),.059],
          [sample('Wrist'+side),.059],
          [sample('Wrist'+side,-side*.015,-.171,.031),.025],
          [sample('Ankle'+side,0,-.066,.149),.035]
        ]
        for(const [i,[p,r]] of probes.entries()){
          const key=i+':'+side
          assert.ok(p.y-ground(p.x,p.z)>r,'terrain '+c+' / '+key)
          assert.ok(p.z-wall>r,'panel '+c+' / '+key)
          if(j)assert.ok(last.get(key).distanceTo(p)*hz<9.5,'abrupt rotation '+key)
          last.set(key,p)
        }
      }
    }
  }
})

test('A second fall rests on an existing torso without moving it, even after a reload',()=>{
  const space=new Space(),first=subject(1)
  first.fall(space,[])
  const packed=JSON.stringify(first.a.ragdoll)
  const copy=subject(1)
  Object.assign(copy.a,JSON.parse(JSON.stringify(first.a)))
  copy.advance(120,space)
  assert.ok(copy.sample('Spine').distanceTo(first.sample('Spine'))<1e-4)
  for(const rest of [first,copy]){
    const second=subject(2,.04)
    second.fall(space,[rest.a,second.a])
    assert.ok(second.sample('Spine').y>rest.sample('Spine').y+.19)
    assert.equal(JSON.stringify(rest.a.ragdoll),packed)
    assert.ok(second.sample('Pelvis').y>.35)
    const frozen=second.a.ragdoll
    second.advance(121,space,flat,[rest.a])
    assert.equal(second.a.ragdoll,frozen)
    delete rest.a.ragdoll
    second.advance(122,space)
    assert.equal(second.a.ragdoll,undefined)
    for(let k=123;k<184;k++)second.advance(k,space)
    assert.ok(second.a.ragdoll&&second.sample('Pelvis').y<.23)
  }
})

test('A distant resting actor has zero effect on an isolated fall',()=>{
  const space=new Space(),far=subject(0,-8,4)
  far.fall(space,[])
  const pair=subject(2),single=subject(2)
  pair.fall(space,[far.a,pair.a])
  single.fall(space,[])
  assert.deepEqual(pair.a.ragdoll,single.a.ragdoll)
})
