import {roadX,fenceX,height} from './terrain.js'
import {box,segment} from './physics.js'

// Distances along the local Z axis. The different verges follow the bend independently.
// Fence types are a visual reconstruction. Intervals refer to the playable scene only.
export const wicket=7.46
export const span=1.46
export function width(z){
 const slope=(roadX(z+.75)-roadX(z-.75))/1.5
 const tight=Math.min(1,Math.max(0,(z-38)/42))
 const turn=Math.exp(-((z+83)**2)/550)
 const throat=Math.exp(-((z-24)**2)/120)
 return (4.61-.68*tight-.33*turn-.46*throat+.083*Math.cos(z*.27)+.11*Math.sin(z*.091))*Math.hypot(1,slope)
}
export function west(z){
 const t=(a,b)=>Math.min(1,Math.max(0,(z-a)/(b-a)))
 const d=3.62+1.17*t(14,23)*(1-t(56,71))+.27*t(73,90)+.31*(1-t(-89,-56))+1.18*(1-t(-109,-95))
 return roadX(z)-d-.17*Math.sin(z*.09)
}
const east=[
 [-162,-119,'lime'],[-119,-114,'brown'],[-114,-104,'lime'],[-104,-99,'brown'],[-99,-56,'lime'],
 [-56,-51,'brown'],[-51,-44,'sheet'],[-44,-39,'coach'],[-39,-29,'granite'],[-29,-23,'plaster'],
 [-23,-17.8,'coach'],[-17.8,2.9,'granite'],[2.9,wicket-span/2,'solid'],
 [wicket+span/2,13.4,'arch'],[13.4,16.5,'solid'],[16.5,24.2,'granite'],[24.2,35,'cream'],
 [35,41,'coach'],[41,53,'cream'],[53,61,'ironwork'],[61,66,'brown'],[66,82,'ironwork'],
 [82,94,'blue'],[94,102,'lime'],[102,107,'blue'],[107,143,'green']
]
const opposite=[
 [-161,-125,'umber'],[-125,-118,'brown'],[-118,-111,'plaster'],[-111,-105,'coach'],[-105,-98,'larch'],
 [-98,-85,'tin'],[-79,-44,'larch'],[-39,-21,'larch'],[-21,-14,'umber'],[-14,-10,'brown'],
 [-10,16.9,'umber'],[16.9,21.3,'greyGate'],[21.3,61,'honey'],[61,92,'pale'],[92,94,'oldGate'],[94,122,'pale'],[122,146,'larch']
]
export const entrances=[[-1,-85,-79,3],[-1,-44,-39,6],[-1,16.9,21.3,0],[-1,92,94,0],[1,6.5,13.9,0],[1,35,41,0],[1,-44,-39,0],[1,-23,-17.8,0],[1,-56,-51,0],[1,61,66,0],[1,-119,-114,0],[1,-104,-99,0],[-1,-111,-105,0],[-1,-14,-10,0]]
export function driveway(side,z){
 return entrances.some(([s,a,b])=>s===side&&z>a-.3&&z<b+.3)
}
// The edge is surveyed only to street-level visual accuracy. Wear widens
// the sandy margins. Use the same curve for paving, kerbs and the mesh.
export function lipX(side,z){
 const erosion=(z>42||z< -54)?.081:.023
 return roadX(z)+side*(width(z)*.5+erosion*(Math.sin(z*1.8+side)*.53+Math.cos(z*4.2)*.27+Math.sin(z*.65)*.42))
}
export function roadY(x,z){
 const a=(x-roadX(z))/width(z),w=Math.min(1,Math.abs(a)*2)
 const rut=Math.exp(-((w-.43)**2)/.033)
 return height(x,z)+.052+.061*(1-w**1.62)-rut*(.009+.005*Math.cos(z*.7))+.003*Math.sin(x*3.5+z*1.9)
}
export const poles=[
 [-1,-135],[-1,-101],[-1,-67],[-1,-36],[-1,11],[-1,44],[-1,72],[-1,109],
 [1,-140],[1,-117],[1,-81],[1,-58],[1,-36],[1,-19],[1,1.8],[1,21],[1,48],[1,80],[1,107],[1,133]
].map(([s,z])=>[roadX(z)+s*(width(z)/2+(s===1?.38:z===-67?1.42:.49)),z,s])

// Gameplay names, locks and loot locations are fictional. A gate is cut from
// an existing drive. Both its rest transform and the path use that same cut.
const spot=(x,z,h)=>({x,z,y:height(x,z)+h})
const pole=poles.find(([,z])=>z===1.8)
function yard(key,side,a,b,z,w,name,hint,keySpot,loot,timber,reserve,recess=0){
 const X=side>0?fenceX:west, x=X(a)+(X(b)-X(a))*(z-a)/(b-a)-recess
 return {id:key==='home'?'gate':'gate_'+key,key,side,a,b,x,z,w,name,hint,keySpot,loot,timber,reserve}
}
export const yards={
 home:yard('home',1,wicket-span/2,wicket+span/2,wicket,span,'Калитка дома','У фонарного столба слева от калитки',
   spot(pole[0]+.50,pole[1]+.52,.69),spot(8.97,8.7,.77),spot(9.49,10.28,.103),spot(7.68,8.7,.77)),
 mill:yard('mill',-1,16.9,21.3,18.02,1.52,'Серая мастерская','На столике с открыткой во дворе дома',
   spot(8.61,3.27,.80),spot(-10.76,16.39,.87),spot(-11.97,21.36,.12),spot(-13.45,19.78,.63)),
 garden:yard('garden',1,35,41,39.86,1.57,'Сад','На ящике у фургона',
   spot(-2.97,40.12,.64),spot(12.79,40.71,.78),spot(15.29,36.49,.12),spot(15.35,42.76,.63)),
 pine:yard('pine',1,-44,-39,-40.15,1.49,'Сосновый двор','На верстаке в серой мастерской',
   spot(-9.45,16.39,.87),spot(11.44,-43.11,.74),spot(12.96,-39.24,.13),spot(13.59,-43.85,.63)),
 well:yard('well',-1,-44,-39,-42.91,1.49,'Двор с колодцем','На столе в саду',
   spot(11.55,40.71,.78),spot(-14.46,-40.14,.74),spot(-18.69,-44.88,.13),spot(-17.69,-38.94,.63),6),
 shed:yard('shed',-1,92,94,93,2,'Старый сарай','На ящике у генератора',
   spot(roadX(-65.56)-3.05,-65.56,.64),spot(-11.12,93.72,.77),spot(-12.17,95.74,.12),spot(-8.09,91.98,.63))
}
// A key and supplies sharing a worktop must sit on the very same plane.
yards.pine.keySpot.y=yards.mill.loot.y
yards.well.keySpot.y=yards.garden.loot.y
export function streetPlan(add,panel,barriers){
 const infill=[]
 function run(side,a,b,style){
  const full=Math.hypot(b[0]-a[0],b[1]-a[1])
  const n=['arch','coach','brown','greyGate','oldGate','plaster'].includes(style)?1:Math.max(1,Math.round(full/3.05))
  const point=t=>{
   const z=a[1]+(b[1]-a[1])*t/n
   return [full>9?(side===1?fenceX(z):west(z)):a[0]+(b[0]-a[0])*t/n,z]
  }
  const yard=Object.values(yards).find(y=>y.key!=='home'&&y.side===side&&a[1]===y.a&&b[1]===y.b)
  function bay(start,end,more=false){
   const part=segment(start,end,.16,{side,style})
   if(part.w<.02)return
   const short=style==='tin'||style==='pale'||style==='oldGate'
   const masonry=['solid','cream','lime','ironwork','plaster'].includes(style)
   const metal=['tin','sheet','umber','greyGate','blue','brown'].includes(style)
   part.hi=height(part.x,part.z)+(short?1.52:style==='arch'?2.47:style==='honey'?1.87:2.01)
   // Keep the load-bearing piers solid if the panel in between is felled.
   if(!['tin','umber','green','blue','pale','oldGate','greyGate','plaster'].includes(style)){
    const clay=style==='honey'||style==='ironwork',lime=style==='lime'||style==='cream',wood=style==='larch'
    const w=clay?.34:lime?.315:wood?.37:.418,h=lime?2.07:wood?2.135:2.23
    const ends=[-part.w/2],z=part.z-part.sin*part.w/2
    if(style==='solid'&&entrances.some(([s,a,b])=>s===side&&z>a&&z<(a+b)/2))ends.push(part.w/2-.167)
    part.posts=ends.map((u,i)=>{
     const x=part.x+part.cos*u,z=part.z-part.sin*u,y=height(x,z)
     // The decorative coping overhangs the solid core at the hinge.
     add(box(x,z,w*.82,w*.82,part.yaw,{hi:y+h}))
     // The light projects beyond the masonry at eye height. Keep the collision
     // envelope narrower than the post so the existing opening remains clear.
     const lantern=i===0&&side===1&&['solid','coach','arch'].includes(style)
     if(lantern)add(box(x-.39,z,.314,.304,0,{lo:y+1.41,hi:y+1.84,fixture:true}))
     return {x,y,z,w,h,lantern}
    })
   }
   barriers.push(part)
   if(more)infill.push([part,metal?'metal':'wood',metal?132:112,'leaf_'+yard.key+'_'+infill.length])
   else if(Math.abs(part.z)<125&&style!=='plaster')panel(part,metal?'metal':'wood',masonry?288:metal?128:short?48:92)
   else add(part)
  }
  if(!yard){
   for(let i=0;i<n;i++)bay(point(i),point(i+1))
   return
  }
  const pos=z=>[a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1]),z]
  const start=pos(yard.z-yard.w/2),end=pos(yard.z+yard.w/2)
  const leaf=segment(start,end,.12,{side,open:false,boards:0,hinge:{x:start[0],z:start[1]}})
  const metal=style==='greyGate',h=style==='oldGate'?1.51:metal?2:2.07
  const ground=height(leaf.x,leaf.z)
  Object.assign(leaf,{angle:leaf.yaw,key:yard.key,label:yard.name,hint:yard.hint,
    material:metal?'metal':'wood',lo:ground-.16,hi:ground+h,ground,gateStyle:style})
  panel(leaf,'door',metal?148:style==='oldGate'?65:110,yard.id)
  for(const u of [-.052,leaf.w+.052])add(box(start[0]+leaf.cos*u,start[1]-leaf.sin*u,.132,.165,leaf.angle,{hi:leaf.hi+.08}))
  // Keep the number and order of the original indexed fence panels stable
  // for existing saves. New fixed leaves have their own stable identifiers.
  bay(a,start,n===1)
  bay(end,b,true)
 }
 for(const [s,arr,X] of [[1,east,fenceX],[-1,opposite,west]]){
  for(const [a,b,style] of arr)run(s,[X(a),a],[X(b),b],style)
 }
 for(const [s,a,b,d] of entrances)if(d){
  const x=west(a),u=west(b)
  run(s,[x,a],[x-d,a],'larch')
  run(s,[u-d,b],[u,b],'larch')
  run(s,[x-d,a],[u-d,b],'slats')
 }
 for(const [x,z] of poles)add(segment([x-.108,z],[x+.108,z],.22))
 return infill
}
