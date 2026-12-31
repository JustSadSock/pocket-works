import * as T from './three.js'
import {homes} from './village-data.js'
import {enclosure} from './homesteads.js'
import {Kit,V} from './materials.js'
import {box,turn} from './physics.js'

// A gate is only placed where the inferred boundary has a clear swing.
// Its hinge persists across visual sector reloads.
export function addWickets(panel,walk){
 for(const house of homes){
  const {leaf,c}=enclosure(house)
  if(!leaf)continue
  const x=leaf.x-leaf.cos*leaf.w/2,z=leaf.z+leaf.sin*leaf.w/2
  const angle=Math.atan2(z-c[1],c[0]-x)
  const side=Math.sign(Math.sin(leaf.yaw-angle))
  const metal=house.id%3!==1
  const b=box(x,z,1.76,.095,angle,{
   regional:true,hinge:{x,z},side,angle,open:walk,boards:0,lo:leaf.lo,hi:leaf.hi,
   material:metal?'metal':'wood',key:'lane'+house.id,
   quiet:house.id%4===0,ground:leaf.lo
  })
  turn(b,angle+(walk?1.63*side:0))
  panel(b,'door',metal?119:88,'lane'+house.id)
 }
}
function leaf(m,metal){
 const g=new T.Group(),k=new Kit(g,m),paint=metal?0x475d57:0x553528
 for(const sign of [-1,1]){
  k.box(0,.85+sign*.76,0,1.75,.078,.104,'plain',paint)
  k.box(.838*sign,.85,0,.078,1.58,.101,'plain',paint)
 }
 if(metal){
  k.box(0,.85,0,1.63,1.5,.069,'iron',0xa2aa9e)
  k.box(0,.79,0,1.65,.05,.088,'brass',paint)
 }else{
  for(let i=-5;i<=5;i++)k.box(i*.145,.85,0,.139,1.5,.066,'wood',0xb9946b)
  k.box(0,.85,-.052,2,.085,.03,'wood',0x62422d,0,0,-.7)
 }
 for(const s of [-1,1]){
  k.box(.66,.98,.054*s,.117,.24,.041,'brass',0x584731)
  k.box(.596,1.01,.124*s,.18,.028,.032,'brass',0xaf9364)
  k.rod(V(.67,1.01,.056*s),V(.67,1.01,.135*s),.024,'brass',paint)
 }
 return k.finish()
}
export function wickets(scene,m,layout){
 const models=[leaf(m,false),leaf(m,true)]
 const brace=new Kit(new T.Group(),m),lock=new Kit(new T.Group(),m)
 brace.box(0,0,0,2.36,.168,.073,'wood',0xffc984)
 for(const s of [-1,1]){
  lock.box(.745,.86,s*.116,.09,.11,.083,'brass',0xbd8b44)
  lock.box(.745,.94,s*.116,.062,.052,.034,'brass',0x948766)
 }
 const board=brace.finish(),latch=lock.finish()
 const entries=layout.parts.filter(b=>b.regional).map(b=>{
  const g=models[+(b.material==='metal')].clone(),pad=latch.clone(),planks=[]
  for(let i=0;i<3;i++){
   const plank=board.clone()
   plank.position.set(0,.59+.35*i,.125);plank.rotation.z=i===1?.15:-.08
   g.add(plank);planks.push(plank)
  }
  g.add(pad);scene.add(g)
  return {b,g,pad,planks}
 })
 return p=>{
  for(const {b,g,pad,planks} of entries){
   g.visible=!b.broken&&Math.abs(p.x-b.x)<155&&Math.abs(p.z-b.z)<155
   if(!g.visible)continue
   g.position.set(b.x,b.ground,b.z)
   g.scale.y=(b.hi-b.lo)/1.66
   g.rotation.set(0,b.yaw,(b.shake||0)*.042,'YXZ')
   pad.visible=!!b.locked
   for(let i=0;i<3;i++)planks[i].visible=i<b.boards
  }
 }
}
