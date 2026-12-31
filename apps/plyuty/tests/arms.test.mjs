import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from '../three.js'
import {createBody,sightWeight} from '../actors.js'
import {scattergun} from '../scattergun.js'
import {pistol} from '../weapons.js'

test('Both sight lines drop during a push, watch check or open breech',()=>{
  for(const weapon of ['gun','shotgun']){
    const aim={aim:1}
    assert.equal(sightWeight(aim,weapon),1)
    for(const gesture of [{shove:.34},{inspect:1},{reload:.62},{interact:.44}]){
      assert.equal(sightWeight({...aim,...gesture},weapon),0)
    }
  }
  assert.equal(sightWeight({aim:1},'club'),0)
})

test('A partial break-action reload preserves a live round and releases the spent one in world space',()=>{
  const {update,hinge,chambers,flash,root}=scattergun()
  const [left,right]=chambers
  update({rounds:2})
  update({rounds:1,recoil:1})
  assert.ok(flash.visible&&flash.position.x>0)
  update({dt:.5,rounds:1})
  assert.ok(!flash.visible&&left.cock.rotation.x>right.cock.rotation.x)
  const at=reload=>update({rounds:1,reserve:1,reload})
  at(.235)
  assert.ok(hinge.rotation.x<-.92&&left.live.visible&&right.spent.visible)
  assert.ok(!left.spent.visible&&!right.live.visible)
  const retained=left.live.position.clone()
  at(.27)
  const world=right.spent.getWorldPosition(new Vector3())
  root.rotation.y+=.25
  root.position.x+=.2
  at(.27)
  assert.ok(world.distanceTo(right.spent.getWorldPosition(new Vector3()))<1e-7)
  at(.55)
  assert.ok(left.live.position.equals(retained))
  assert.ok(!right.spent.visible&&right.live.visible&&right.live.position.z>retained.z)
  at(.70)
  assert.equal(right.live.position.z,retained.z)
  at(.94)
  assert.equal(Math.abs(hinge.rotation.x),0)
  assert.ok(!left.live.visible&&!right.live.visible)
})

test('Second shot fires from the other barrel and a single spare fills one chamber',()=>{
  const {update,chambers,flash}=scattergun()
  update({rounds:1,recoil:.95})
  update({dt:.4,rounds:1})
  update({rounds:0,recoil:.96})
  assert.ok(flash.visible&&flash.position.x<0)
  update({dt:.4,rounds:0,reload:.27,reserve:1})
  assert.ok(chambers.every(c=>c.spent.visible))
  update({rounds:0,reload:.73,reserve:1})
  assert.equal(chambers.filter(c=>c.live.visible).length,1)
  assert.equal(chambers.filter(c=>c.spent.visible).length,0)
})

test('Reloading a newly assembled shotgun ejects no phantom empties',()=>{
  const {update,chambers}=scattergun()
  update({rounds:0,reload:.255,reserve:1})
  assert.ok(chambers.every(c=>!c.spent.visible))
  update({rounds:1})
  update({rounds:0,recoil:.81})
  update({rounds:0,reload:.26,reserve:2})
  assert.deepEqual(chambers.map(c=>c.spent.visible),[true,false])
})

test('Fitting the pistol brake moves the muzzle flash clear of the ports',()=>{
  const gun=pistol()
  gun.update({recoil:1,rounds:5})
  const flash=gun.root.children.find(o=>o.isMesh&&o.material.transparent)
  const muzzle=flash.position.z
  gun.update({dt:.4,stock:true})
  gun.update({stock:true,recoil:1,rounds:4})
  assert.ok(flash.visible&&flash.position.z<muzzle-.045)
})

test('Guard, counter and shove use distinct poses with finite sleeve transforms',()=>{
  const camera=new PerspectiveCamera(66,16/9,.03,300)
  // The watch is never painted in these poses.
  const old=globalThis.document
  let body
  try{
    globalThis.document={createElement:()=>({getContext:()=>({})})}
    body=createBody(camera)
  }finally{
    if(old===undefined)delete globalThis.document
    else globalThis.document=old
  }
  const hand=camera.getObjectByName('Side by side').parent
  const support=hand.parent.children[1]
  const pose=state=>{
    body.update({dt:.3,weapon:'axe',...state})
    camera.updateMatrixWorld(true)
    hand.parent.traverseVisible(obj=>assert.ok(obj.matrixWorld.elements.every(Number.isFinite)))
  }
  pose({guard:1,wrap:true})
  assert.ok(support.visible&&hand.rotation.z>.85)
  assert.ok(hand.children.filter(c=>c.binding?.visible).length===2)
  const braced=hand.quaternion.clone()
  pose({attack:.001,heavy:true})
  assert.ok(hand.quaternion.angleTo(braced)<.02)
  pose({attack:.46})
  const strike=hand.position.z
  pose({attack:.46,heavy:true})
  assert.ok(hand.position.z<strike-.05)
  for(const weapon of ['axe','club','shotgun','gun']){
    pose({weapon,shove:.34})
    assert.ok(support.visible&&support.position.z<-.69)
  }
  for(const aspect of [.462,16/9]){
    camera.aspect=aspect
    for(let i=0;i<=40;i++)pose({weapon:'shotgun',rounds:1,reserve:2,reload:i/40})
    pose({weapon:'shotgun',aim:1,rounds:2})
    const point=new Vector3(0,.083,-.562).applyQuaternion(hand.quaternion).add(hand.position)
    assert.ok(Math.abs(point.x)<.001&&Math.abs(point.y)<.001)
  }
})
