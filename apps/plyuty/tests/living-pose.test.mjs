import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createInfected} from '../infected.js'
import {Vector3} from '../three.js'

function actor(id,ground=()=>0){
  const {root,update}=createInfected(id)
  const skeleton=root.children[0].children[0].skeleton
  const point=(name,y=0)=>skeleton.getBoneByName(name).localToWorld(new Vector3(0,y,0))
  const head=()=>point('Head',.105)
  let time=0
  function step(state,frames=1){
    for(let i=0;i<frames;i++){
      root.position.y=ground(root.position.x,root.position.z)
      update({dt:1/60,time:time+=1/60,ground,mode:'hunt',...state})
    }
  }
  return {root,point,head,step}
}

test('A stance boot stays fixed in world space on an oblique slope, including scaled variants',()=>{
  const ground=(x,z)=>7+.09*x-.11*z
  for(const id of [0,1,2,3,4,5]){
    const {root,point,step}=actor(id,ground)
    const yaw=1.27,speed=1.29
    root.position.set(54,0,-81)
    root.rotation.y=yaw
    let prev,locked=0
    for(let i=0;i<150;i++){
      root.position.x+=Math.sin(yaw)*speed/60
      root.position.z+=Math.cos(yaw)*speed/60
      step({speed})
      const boots=[point('Ankle1'),point('Ankle-1')]
      if(i>29){
        const height=Math.min(...boots.map(p=>p.y-ground(p.x,p.z)))
        assert.ok(height>.088&&height<.118,'stance height '+height)
        if(boots.some((p,k)=>p.distanceTo(prev[k])<.0002))locked++
      }
      prev=boots
    }
    assert.ok(locked>108,'stance frames '+locked)
  }
})

test('The hand keeps a world contact while bracing, releases it, grips and yields to a wound',()=>{
  for(const side of [-1,1]){
    const {root,step,point}=actor(0,()=>4)
    root.position.set(12,4,-7)
    root.rotation.y=Math.PI/2
    const bracePoint={x:12.05,y:5.05,z:-7-side*.53}
    const touch={braceSide:side,bracePoint}
    const wrist=()=>point('Wrist'+side)
    step(touch,54)
    const contact=wrist()
    assert.ok(contact.distanceTo(bracePoint)<.003)
    root.position.x+=.05
    step(touch)
    assert.ok(wrist().distanceTo(contact)<.003)
    step({})
    assert.ok(wrist().distanceTo(contact)<.16)
    step({grab:1},54)
    for(const s of [-1,1]){
      const p=point('Wrist'+s)
      assert.ok(p.y>5.19&&p.x>root.position.x+.68)
    }
    step({grab:1,reach:.69},12)
    assert.ok(wrist().x-root.position.x<.56)
    step({grab:1,armHurt:1,armSide:side},44)
    assert.ok(wrist().y<4.98)
    assert.ok(point('Wrist'+(-side)).y>5.18)
  }
})

test('The supporting soles follow both axes of slope, then update when the old floor is removed',()=>{
  let ramp=true
  const {root,point,step}=actor(0,(x,z)=>ramp?.18*x-.16*z+.09:0)
  root.rotation.y=-.86
  step({},24)
  for(const normal of [new Vector3(-.18,1,.16),new Vector3(0,1,0)]){
    for(const key of ['Ankle1','Ankle-1']){
      const axis=point(key,1).sub(point(key))
      assert.ok(axis.angleTo(normal)<.001)
    }
    ramp=false
    step({},2)
  }
})

test('One wound unloads the knee, then the supporting foot drives a rise',()=>{
  for(const side of [-1,1]){
    const {point,head,step}=actor(1)
    step({},25)
    const standing=head()
    for(let i=1;i<=60;i++)step({kneel:1-Math.exp(-8*i/60),legSide:side})
    assert.ok(head().y>.99&&head().y<1.19)
    assert.ok(point('Knee'+side).y<.14)
    assert.ok(point('Knee'+(-side)).y>.34)
    assert.ok(point('Ankle'+side).z<-.37)
    for(let i=1;i<=75;i++)step({kneel:Math.exp(-5.4*i/60),legSide:side})
    assert.ok(Math.abs(head().y-standing.y)<.05)
  }
})

test('An opposite second hit preserves the supporting side. The crawler attacks from the ground and dies prone',()=>{
  for(const id of [0,1,2,3,4,5]){
    const {head,point,step}=actor(id)
    step({kneel:1,legSide:1},30)
    const pose=()=>['Head','Wrist1','Wrist-1','Ankle1','Ankle-1','Knee1','Knee-1'].map(k=>point(k))
    let last=pose()
    for(let i=1;i<=90;i++){
      step({kneel:Math.exp(-6.2*i/60),crawl:1-Math.exp(-4.4*i/60),legSide:-1})
      const now=pose()
      assert.ok(now.every((p,j)=>p.distanceTo(last[j])<.165),'limb jump '+id+' frame '+i)
      last=now
    }
    assert.ok(Math.abs(head().y-.44)<.065&&Math.abs(head().z-.5)<.065)
    step({crawl:1,attack:.5})
    const palms=[point('Wrist1'),point('Wrist-1')]
    assert.ok(palms.some(p=>p.z>.82&&p.y>.29))
    assert.ok(palms.some(p=>p.y<.115))
    assert.ok(Math.abs(head().y-.57)<.065)
    for(let i=1;i<=60;i++)step({dead:i/60})
    const rest=head()
    assert.ok(rest.z>.38&&rest.y<.2)
    step({dead:1},30)
    assert.ok(head().distanceTo(rest)<.0001)
  }
})

test('A wound switches the next swipe to the intact arm. A mid-collapse death settles face down',()=>{
  for(const armSide of [-1,1]){
    const {point,step}=actor(2)
    step({armHurt:2,armSide,crawl:1},54)
    step({armHurt:2,armSide,crawl:1,attack:.5})
    assert.ok(point('Wrist'+(-armSide)).z>.82)
    assert.ok(point('Wrist'+armSide).y<.14)
    const victim=actor(2)
    victim.step({kneel:1},24)
    for(let i=1;i<=58;i++)victim.step({dead:i/58})
    const rest=victim.head()
    assert.ok(rest.y<.2&&rest.z>.38)
    victim.step({dead:1},24)
    assert.ok(victim.head().distanceTo(rest)<.001)
  }
})
