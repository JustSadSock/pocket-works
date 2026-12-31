import test from 'node:test'
import assert from 'node:assert/strict'
import {createInfected} from '../infected.js'
import {Vector3} from '../three.js'

test('Infected share geometry, including LOD, but own distinct skeletons',()=>{
  const first=createInfected(0),next=createInfected(6)
  for(let i=0;i<2;i++){
    const a=first.root.children[0].children[i],b=next.root.children[0].children[i]
    assert.equal(a.geometry,b.geometry)
    assert.notEqual(a.skeleton,b.skeleton)
  }
})
test('The jaw opens at impact, the hand reaches out and a collapsed body settles',()=>{
  for(let id=0;id<6;id++){
    const a=createInfected(id),skel=a.root.children[0].children[0].skeleton
    const pos=k=>skel.getBoneByName(k).getWorldPosition(new Vector3())
    const jaw=skel.getBoneByName('Jaw')
    const rest=jaw.rotation.x
    a.update({attack:.5,mode:'hunt',reach:1.06})
    assert.ok(jaw.rotation.x>rest+.17)
    assert.ok(Math.max(pos('Wrist1').z,pos('Wrist-1').z)>.67)
    for(let i=0;i<25;i++){
      a.update({dt:1/60,dead:i/24,time:i/60})
      assert.ok(pos('Ankle1').y>.07&&pos('Ankle-1').y>.07)
    }
    assert.ok(pos('Head').y<.27)
    const last=pos('Head')
    a.update({dead:1,time:10})
    assert.ok(pos('Head').distanceTo(last)<1e-5)
  }
})
test('Walking and pivoting keep one boot planted',()=>{
  for(let id=0;id<6;id++){
    const actor=createInfected(id),skel=actor.root.children[0].children[0].skeleton
    const ankle=s=>skel.getBoneByName('Ankle'+s).getWorldPosition(new Vector3()).y
    for(let i=0;i<90;i++){
      actor.root.rotation.y=i/90
      actor.update({dt:1/60,time:i/60,speed:i<65?2.62:0})
      const lowest=Math.min(ankle(1),ankle(-1))
      assert.ok(lowest>.073&&lowest<.126)
    }
  }
})
