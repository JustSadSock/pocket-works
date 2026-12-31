import test from 'node:test'
import assert from 'node:assert/strict'
import {roles,roleOf,headY,spawn,noise,tickEnemies} from '../enemies.js'
import {Space,box} from '../physics.js'
import {dryLand} from '../terrain.js'
import {createInfected} from '../infected.js'
import {Vector3} from '../three.js'

function scenario(...positions) {
  const p={x:0,z:0,yaw:0,speed:0,crouch:false,light:false}
  const infected=positions.map(([id,z,x=0])=>({...spawn()[id%6],id,x,z,home:{x,z},target:{x,z},scan:0}))
  const hits=[],sounds=[],space=new Space(),parts=[]
  const game={s:{p,infected,time:0,rain:0},layout:{parts,space},
    sound:(name,e)=>sounds.push([name,e.id]),
    hurt:(amount,e)=>hits.push([amount,e.id]),
    damage:(part,amount)=>{part.hp-=amount}}
  const step=frames=>{
    for(let i=0;i<frames;i++){
      game.s.time+=1/60
      tickEnemies(game,1/60)
    }
  }
  return {game,p,infected,step,hits,sounds,space,parts}
}

test('A drifter gains speed by hunting in a pack. Dead neighbours do not count',()=>{
  assert.equal(spawn().length,13)
  assert.deepEqual(Object.keys(roles),Array.from({length:6},(_,k)=>roleOf(k)))
  const solo=scenario([0,-9])
  const group=scenario([0,-9],[6,-9,1.4])
  solo.step(55);group.step(55)
  const [a,b]=group.infected
  assert.ok(a.speed>solo.infected[0].speed*1.23)
  b.hp=0
  group.step(1)
  assert.equal(a.pack,false)
})

test('A runner fixes a line, gives time to dodge and is vulnerable after a miss',()=>{
  const {infected:[e],p,hits,step}=scenario([1,-6])
  step(36)
  assert.ok(e.windup>.7&&e.z===-6&&headY(e)<1.49)
  step(8)
  assert.ok(e.rushing)
  p.x=2.2
  step(70)
  assert.ok(e.z>1&&Math.abs(e.x)<.02&&e.stun>0)
  assert.deepEqual(hits,[])
  const direct=scenario([1,-6])
  direct.step(126)
  assert.deepEqual(direct.hits,[[.276,1]])
})

test('A leg wound stops a dash. A closed barrier stops it physically',()=>{
  const {infected:[e],step}=scenario([1,-6])
  step(46)
  assert.ok(e.rushing)
  e.limp=2
  step(30)
  assert.ok(!e.rushing&&e.limp>1&&e.speed<1.3)
  const gated=scenario([1,-6])
  gated.step(50)
  gated.space.add(box(0,-2,4,.18))
  gated.step(40)
  assert.ok(gated.infected[0].stun>.5)
  assert.ok(gated.infected[0].z<-2.3)
  assert.equal(gated.hits.length,0)
})

test('A breaker telegraphs its two-handed blow and can miss or be interrupted',()=>{
  const miss=scenario([2,-1.05])
  miss.step(37)
  assert.ok(miss.infected[0].attack>.3)
  assert.equal(miss.hits.length,0)
  miss.p.z=-2.1
  miss.step(13)
  assert.equal(miss.hits.length,0)
  const stagger=scenario([2,-1.05])
  stagger.step(29)
  stagger.infected[0].stun=.8
  stagger.step(38)
  assert.deepEqual(stagger.hits,[])
  const direct=scenario([2,-1.05])
  direct.step(50)
  assert.deepEqual(direct.hits,[[.32,2]])
})

test('A breaker has greater leverage against the same barrier',()=>{
  const damage=id=>{
    const {game,space,parts,p,step}=scenario([id,-2])
    parts.push(space.add(box(0,-1.4,4,.17,0,{kind:'wall',hp:120})))
    noise(game,p,7)
    step(59)
    return 120-parts[0].hp
  }
  assert.ok(damage(2)>damage(0)*2&&damage(0)>0)
})

test('The call summons existing neighbours to its source, unless interrupted',()=>{
  for(const interrupt of [false,true]){
    const {infected:[a,b],step,sounds}=scenario([3,-8],[0,-36])
    step(53)
    assert.ok(a.calling>.55)
    assert.equal(b.mode,'roam')
    if(interrupt)a.hit=1
    step(26)
    assert.equal(b.mode,interrupt?'roam':'investigate')
    assert.equal(sounds.filter(([name])=>name==='howl').length,interrupt?0:1)
    if(!interrupt)assert.deepEqual(b.target,{x:0,z:-8})
  }
})

test('Flankers close diagonally. Only a direct, unobstructed beam blinds them',()=>{
  const lit=scenario([4,-8]),dark=scenario([4,-8]),hidden=scenario([4,-8])
  lit.p.light=hidden.p.light=true
  hidden.space.add(box(0,-4,5,.2))
  for(const a of [lit,dark,hidden])a.step(42)
  assert.equal(lit.infected[0].z,-8)
  assert.ok(lit.infected[0].blinded>0)
  assert.ok(Math.abs(dark.infected[0].x)>.47)
  assert.ok(!hidden.infected[0].blinded)
  lit.step(64)
  assert.ok(lit.infected[0].z>-8)
})

test('Listeners miss a quiet figure, yet follow a sound outside normal hearing',()=>{
  const {game,p,infected:[a,b],step}=scenario([5,-6],[0,-35])
  p.crouch=p.light=true
  step(1)
  assert.equal(a.mode,'roam')
  p.light=false
  noise(game,{x:14,z:-12},10)
  assert.equal(a.mode,'investigate')
  assert.equal(b.mode,'roam')
  assert.deepEqual(a.target,{x:14,z:-12})
})

test('Breaking sight leads to a search near the last contact, not a hidden target',()=>{
  const {infected:[a],p,space,step}=scenario([0,-8])
  step(8)
  assert.equal(a.mode,'hunt')
  p.z=9
  space.add(box(0,3,10,.2))
  step(245)
  assert.equal(a.mode,'search')
  assert.ok(a.target.z<3)
})

test('A regional actor patrols locally. Distant actors take no geometry queries',()=>{
  const {infected:[a,b],step,p,space}=scenario([13,-40,210],[14,-25,-400])
  Object.assign(p,{x:210,z:-5})
  let distant=false
  const near=space.near.bind(space)
  space.near=(x,...args)=>{if(x<0)distant=true;return near(x,...args)}
  step(120)
  assert.ok(Math.abs(a.target.x-210)<=5&&Math.abs(a.x-210)<5)
  assert.equal(distant,false)
  assert.equal(b.z,-25)
})

test('Pursuit respects the shoreline',()=>{
  let x=52
  while(x<116&&dryLand(x,0))x+=.15
  assert.ok(x>55&&x<116)
  const {game,p,infected:[a],step}=scenario([14,0,x-2])
  p.x=x+2
  noise(game,p,15,10)
  for(let i=0;i<360;i++){
    step(1)
    assert.ok(dryLand(a.x,a.z))
  }
})

test('Key threat poses keep the target height aligned with the visible skeleton',()=>{
  for(const [id,state] of [[1,{windup:.96}],[2,{attack:.50}],[3,{calling:.85}],[4,{blinded:.68}],[5,{limp:1}]]){
    const actor=createInfected(id),skeleton=actor.root.children[0].children[0].skeleton
    const pose={id,mode:'hunt',...state}
    for(let i=0;i<26;i++)actor.update({...pose,dt:1/60,time:i/60})
    const top=skeleton.getBoneByName('Head').localToWorld(new Vector3(0,.114,0))
    assert.ok(Math.abs(top.y-headY(pose))<.09,'head alignment '+roleOf(id))
  }
})

test('Regional pursuit finds a side opening instead of grinding against a long wall',()=>{
  const {game,p,space,step,infected:[a]}=scenario([18,-6])
  space.add(box(-1.65,-3,9,.17,0,{wall:true}))
  noise(game,p,26,14)
  let crossed=false
  for(let i=0;i<420;i++){
    step(1)
    if(Math.abs(a.z+3)<.13){
      assert.ok(a.x>3.06,'right end of the wall')
      crossed=true
    }
  }
  assert.ok(crossed&&a.z>-2)
})

test('Regional pursuit can find a closed wicket, break it and pursue through the opening',()=>{
  const {game,p,space,parts,step,infected:[a],hits}=scenario([14,-6])
  space.add(box(-5,-3,13,.17,0,{wall:true}))
  space.add(box(9,-3,11,.17,0,{wall:true}))
  const wicket=space.add(box(2.5,-3,2,.11,0,{kind:'door',hp:28}))
  parts.push(wicket)
  game.damage=(b,amount)=>{b.hp-=amount;b.broken=b.hp<=0}
  noise(game,p,26,14)
  step(650)
  assert.ok(wicket.broken)
  assert.ok(a.z>-2&&hits.length>0)
})

test('A pair approaching from either side of the beam fans out instead of stacking',()=>{
  const {infected:[left,right],step}=scenario([4,-8,-1.42],[10,-8,1.42])
  step(52)
  assert.ok(left.x<-1.7&&right.x>1.7)
  assert.ok(left.sidestep*right.sidestep<0)
})

test('Moving threats make positional footsteps without alerting another patrol',()=>{
  const {infected:[a,b],sounds,step}=scenario([0,-5],[6,-29])
  step(62)
  assert.ok(sounds.some(([s,id])=>s.startsWith('step')&&id===a.id))
  assert.equal(b.mode,'roam')
})
