import test from 'node:test'
import assert from 'node:assert/strict'
import {roadX, route} from '../terrain.js'
import {width,lipX,roadY} from '../street.js'
import {plan} from '../layout.js'
import {overlap} from '../physics.js'

test('The map, longitudinal grade and both wheel paths follow the drivable ribbon',()=>{
 const {space}=plan(true)
 let length=0,min=Infinity,max=-Infinity,maxSlope=0
 for(let j=-1270;j<=1140;j++){
  const z=j/10,x=roadX(z),y=roadY(x,z),pz=(j-1)/10,px=roadX(pz),py=roadY(px,pz)
  if(j>-1270) length+=Math.hypot(x-px,.1,y-py)
  min=Math.min(min,y);max=Math.max(max,y)
  maxSlope=Math.max(maxSlope,Math.abs(y-py)/Math.hypot(.1,x-px))
  for(const side of [-1,1]){
   const edge=lipX(side,z)-side*.55
   assert.ok(width(z)>3.5 && width(z)<7.25)
   for(const t of [.5,1]){
    const u=x+(edge-x)*t
    const b=space.near(u,z,.32).find(b=>!b.pass&&overlap(b,u,z,.32))
    assert.ok(!b,`Blocked at ${u},${z} by ${b?.style||b?.kind||b?.x}`)
   }
  }
 }
 for(const [x,z] of route)assert.equal(roadX(z),x)
 assert.ok(length>248&&length<253)
 assert.ok(max-min>2.5 && max-min<4)
 assert.ok(maxSlope<.12)
 assert.ok(roadX(-27)<-.4 && roadX(49)>.5)
 assert.ok(roadY(roadX(31),31)<roadY(roadX(10),10)-.5)
})
