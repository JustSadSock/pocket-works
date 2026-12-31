import test from 'node:test'
import assert from 'node:assert/strict'
import {freedom,landingSpot} from '../freedom.js'
import {dashSpeed,dashTime,dashTravel,support,hydrostatics} from '../mechanics.js'
import {voyage} from '../voyages.js'

const at=(kind,extra={})=>({index:0,chapter:0,things:[],land:[
  {kind,x:0,y:0,z:0,w:10,d:22,...extra},
  {kind:'finish',x:0,y:0,z:-30,w:8,d:7}
]})
const step=(s,n,a={},b={},hz=120)=>{
  const events=[]
  for(let i=0;i<n;i++)events.push(...s.tick(1/hz,[a,b]))
  return events
}
const near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,`${a} != ${b} +/- ${tol}`)
const run={z:-1}

test('inertia | braking distance, parcel weight, steering and slip',()=>{
  function brake(kind,cargo=false){
    const s=freedom(at(kind)),p=s.players[0]
    if(cargo)p.cargo={kind:'cargo'}
    step(s,60,run)
    const z=p.z
    near(p.vz,-6.5)
    step(s,13)
    const slip=p.slip
    step(s,70)
    near(p.vz,0)
    return [z-p.z,slip]
  }
  const [wood]=brake('wood'),[ice,slip]=brake('ice')
  assert.ok(brake('sand')[0]<wood)
  assert.ok(brake('wood',true)[0]>wood)
  assert.ok(ice>wood*3&&ice<2.2&&slip>.15)
  const s=freedom(at('ice')),p=s.players[0]
  step(s,60,run);step(s,2,{x:1})
  assert.ok(p.vz< -5.8&&p.vx>0&&Math.hypot(p.vx,p.vz)<=6.5)
})

test('inertia | dash impulse decays continuously, preview integrates the same envelope',()=>{
  const s=freedom(at('wood')),p=s.players[0],v=[]
  for(let i=0;i<20;i++){step(s,1,{...run,dash:true});v.push(-p.vz)}
  assert.ok(v[0]>16&&v.every((x,i)=>!i||x<=v[i-1]))
  near(v.at(-1),6.5)
  near(-p.z,dashTravel(20/120,dashTime,false),.05)
  assert.ok(dashSpeed(dashTime,true)<dashSpeed(dashTime,false))
})

test('floats | riders balance, off-centre cargo heels the hull, a landing dissipates',()=>{
  const s=freedom(at('float')),a=s.land[0],[p,q]=s.players
  p.x=-3.7;q.x=3.7
  step(s,300)
  assert.ok(Math.abs(a.roll)<.013)
  near(a.heave,-.162,.003)
  p.x=3.2;p.cargo={kind:'cargo'}
  step(s,240)
  assert.ok(a.roll<-.055&&a.heave<-.18)
  near(p.y,support(a,p.x,p.z));near(q.y,support(a,q.x,q.z))
  const contact=step(s,125,{jump:true}).find(e=>e.type==='land')
  assert.equal(contact.material,'float')
  assert.ok(contact.impact>8&&contact.intensity>.5)
  step(s,420)
  near(a.surgeY,0,.001)
  near(a.heave,-.081*2.38,.002)
})

test('floats | deck motion produces no footsteps and is inherited at launch',()=>{
  const s=freedom(at('ferry',{dx:3,period:4})),p=s.players[0]
  assert.equal(step(s,119).filter(e=>e.type==='foot').length,0)
  near(p.odometer,0)
  const x=p.x
  step(s,1,{jump:true})
  assert.ok(p.carryX>2)
  const before=s.save(),prediction=landingSpot(s,p)
  assert.deepEqual(s.save(),before)
  assert.equal(prediction.id,0)
  step(s,109)
  assert.ok(p.grounded&&p.x>x+.6)
  near(p.x-s.land[0].x,prediction.x-before.land[0].x,.038)
})

test('contact | a glance deflects both shells once, the rim protects a stationary partner',()=>{
  function glance(x){
    const s=freedom(at('wood')),[a,b]=s.players
    b.x=x;a.x=x-.89;a.vx=6.5
    const events=step(s,4,{x:1})
    assert.equal(events.filter(e=>e.type==='brush').length,1)
    return b.x-x
  }
  assert.ok(glance(2)>0)
  near(glance(4.89),0)
})

test('contact | a missed roof stops a falling shell at the wall without cancelling sideways travel',()=>{
  const map=at('wood')
  map.land[1].z=-16.5
  const s=freedom(map),p=s.players[0]
  Object.assign(p,{grounded:false,ground:-1,x:0,y:-.5,z:-12.62,vx:3,vz:-6,vy:-4})
  const events=step(s,20,{x:.4,z:-1})
  assert.equal(events.filter(e=>e.type==='bump').length,1)
  near(p.z,-12.695,.02)
  assert.ok(p.x>.3&&p.vx>0)
})

test('buoyancy | 30/60/120 Hz, checkpoint replay and pre-1.2 saves',()=>{
  const map=at('float')
  function play(hz){
    const s=freedom(map)
    step(s,hz*.5,{x:.35},run,hz)
    step(s,hz*.5,{jump:true},run,hz)
    return s
  }
  const s=play(120)
  for(const hz of [60,30]){
    const t=play(hz)
    assert.deepEqual(t.land,s.land);assert.deepEqual(t.players,s.players)
  }
  const save=s.save(),copy=freedom(map,save)
  step(s,120);step(copy,120)
  assert.deepEqual(s.save(),copy.save())
  for(const p of save.players)for(const k of ['odometer','slip','brushed','drag','carryX','carryZ'])delete p[k]
  for(const k of Object.keys(hydrostatics))delete save.land[0][k]
  const old=freedom(map,save)
  assert.equal(old.time,save.time)
  step(old,240)
  near(old.players[0].y,support(old.land[0],old.players[0].x,old.players[0].z))
  save.land[0].pitch=Infinity
  assert.equal(freedom(map,save).time,0)
})

test('rescue | one throw, no leftover dash, line follows the helper through recovery',()=>{
  const s=freedom(voyage(0)),[a,b]=s.players
  for(let n=0;n<300&&!a.fallen;n++)step(s,1,{x:-1})
  assert.ok(a.fallen)
  const events=step(s,1,{},{act:true})
  assert.ok(events.some(e=>e.type==='rescue'&&e.gesture==='rescue'&&e.i===1))
  assert.ok(a.reel>0&&!a.fallen)
  step(s,55)
  assert.ok(a.grounded&&a.ground===b.ground&&!a.reel)
  assert.ok(Math.abs(a.x-b.x)>.9)
  near(a.vx,0)
})

import {Group,Scene} from '../three.js'
import {movement,handoffs} from '../motion.js'

test('motion | a handoff clears the eyes and keeps the sender colour until the catch',()=>{
  const scene=new Scene(),actors=[0,1].map(i=>{
    const obj=new Group(),grip=new Group(),box=new Group()
    grip.position.set(i?1:-1,.42,0)
    obj.userData.grip=grip;obj.add(grip);scene.add(obj)
    return {obj,box}
  })
  const s=freedom(at('wood')),transfer=handoffs(scene,actors),[a,b]=s.players
  const [red,blue]=actors.map(h=>h.box)
  a.cargo={kind:'cargo',link:1};a.x=-.78;b.x=.78
  transfer.update(s,1/60,false)
  assert.ok(red.visible&&!blue.visible)
  const e=step(s,1,{act:true}).find(e=>e.type==='swap')
  transfer.event(e,s)
  transfer.update(s,.145,false)
  assert.ok(red.visible&&!blue.visible)
  near(red.position.x,0);assert.ok(red.position.y>1.24)
  transfer.update(s,.163,false)
  assert.ok(blue.visible&&!red.visible)
  near(blue.position.x,1)

  // Side-step through a moving handoff. Both crabs face along -Z to
  // start. The package is coming from the receiver's left.
  const gait=movement()
  let m
  actors[1].obj.userData.pose=pose=>{m={...pose.motion}}
  gait.event(e,1,s)
  b.vz=-6.5
  for(let i=0;i<12;i++)gait.pose(actors[1].obj,s,1,1/60,i/60,false)
  const yaw=actors[1].obj.rotation.y
  assert.ok(Math.sin(yaw)<-.9&&m.lookY>.48&&m.reach>.83)
  for(let i=12;i<49;i++)gait.pose(actors[1].obj,s,1,1/60,i/60,false)
  assert.ok(Math.cos(actors[1].obj.rotation.y)<-.95)
  transfer.dispose()
})

test('motion | velocity changes the stance, moving ground does not turn into running',()=>{
  const s=freedom(at('ferry',{dx:3})),body=new Group(),gait=movement()
  let m
  body.userData.pose=o=>{m={...o.motion}}
  const pose=()=>gait.pose(body,s,0,1/60,s.time,false)
  step(s,10);pose();step(s,2);pose()
  assert.ok(m.floorDX>0&&Math.abs(m.forward)<.001)
  step(s,2,run);pose()
  assert.ok(m.accel>0)
  step(s,10,run);pose();step(s,2);pose()
  assert.ok(m.brake>0)
  const jump=step(s,2,{jump:true}).find(e=>e.type==='jump')
  gait.event(jump,0,s);pose()
  assert.ok(m.air>0&&m.rise>0&&m.event==='jump')
  assert.equal(m.floorDX,0)
})
