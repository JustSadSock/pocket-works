import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createInfected} from '../infected.js'
import {Vector3} from '../three.js'

function fixture(id,hz=60){
  const {root,update}=createInfected(id)
  const skeleton=root.children[0].children[0].skeleton
  const point=key=>skeleton.getBoneByName(key).getWorldPosition(new Vector3())
  const pose=()=>['Pelvis','Head','Wrist1','Wrist-1','Ankle1','Ankle-1'].map(point)
  let time=0
  function step(state,frames=1){
    for(let i=0;i<frames;i++)update({dt:1/hz,time:time+=1/hz,mode:'hunt',...state})
    return pose()
  }
  return {step,point}
}
const jump=(before,after)=>Math.max(...before.map((v,i)=>v.distanceTo(after[i])))

test('A parry interrupts a raised overhead blow without instantly dropping the hands',()=>{
  for(const fps of [30,60,120]){
    const {step}=fixture(2,fps)
    const high=step({attack:.31},Math.round(fps/2))
    const deflect={impactZone:'parry',hitSerial:1,impactPower:.85,impactSide:-.7,stun:.86}
    const caught=step({...deflect,hit:1})
    assert.ok(high[2].y>1.9)
    assert.ok(jump(high,caught)<5.8/fps)
    const middle=step({...deflect,hit:.54},Math.round(fps*.17))
    const low=step(deflect,Math.round(fps*.46))
    assert.ok(caught[2].y>middle[2].y&&middle[2].y>low[2].y)
  }
})

test('Impulse follows the wounded side. A leg folds under load, a shove demands a step back',()=>{
  const sample=(zone,side)=>{
    const {step}=fixture(0)
    step({},36)
    return step({hitSerial:1,hit:.6,impactZone:zone,impactSide:side,impactPower:1,stun:.47},11)
  }
  const left=sample('leg',-1),right=sample('leg',1),push=sample('push',1)
  assert.ok(left[5].y>left[4].y+.04)
  assert.ok(right[4].y>right[5].y+.04)
  assert.ok(right[0].y<push[0].y-.065)
  assert.ok(push[4].z<right[4].z-.05)
  assert.ok(left[0].x>right[0].x+.05)
})

test('A fatal second hit during a scream interrupt continues the current motion and settles',()=>{
  const {step}=fixture(3)
  const shout=step({calling:.96},40)
  const hit={impactZone:'torso',hitSerial:1,impactPower:.8,impactSide:1,stun:.7}
  const recoil=step({...hit,hit:1})
  assert.ok(jump(shout,recoil)<.11)
  let last=step({...hit,hit:.89},3)
  const fatal={mode:'dead',impactZone:'head',hitSerial:2,impactPower:.91,impactSide:-.7}
  for(let i=1;i<=55;i++){
    const pose=step({...fatal,hit:Math.max(0,1-i*.044),dead:Math.min(1,i*1.12/60)})
    assert.ok(jump(last,pose)<(i===1?.12:.21),'frame '+i)
    assert.ok(pose.every(v=>v.y>0))
    last=pose
  }
  const rest=step({...fatal,dead:1},54)
  assert.ok(jump(last,rest)<1e-5)
  assert.ok(rest[1].y<.24)
})

test('Alert and search smoothly carry the idle pose between breathing cycles',()=>{
  for(const role of [0,3,5]){
    const {step}=fixture(role)
    let prev=step({mode:'roam'},44)
    for(const mode of ['hunt','search','investigate','hunt','roam']){
      const first=step({mode})
      assert.ok(jump(prev,first)<.085,mode+' role '+role)
      prev=step({mode},18)
    }
  }
})
