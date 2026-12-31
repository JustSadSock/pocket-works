import {roadX,fenceX,height} from './terrain.js'
import {segment} from './physics.js'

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
export function streetPlan(add,panel,barriers){
 function run(side,a,b,style){
  const full=Math.hypot(b[0]-a[0],b[1]-a[1])
  const n=['arch','coach','brown','greyGate','oldGate','plaster'].includes(style)?1:Math.max(1,Math.round(full/3.05))
  const point=t=>{
   const z=a[1]+(b[1]-a[1])*t/n
   return [full>9?(side===1?fenceX(z):west(z)):a[0]+(b[0]-a[0])*t/n,z]
  }
  for(let i=0;i<n;i++){
   const part=segment(point(i),point(i+1),.16,{side,style})
   const short=style==='tin'||style==='pale'||style==='oldGate'
   const masonry=['solid','cream','lime','ironwork','plaster'].includes(style)
   const metal=['tin','sheet','umber','greyGate','blue','brown'].includes(style)
   part.hi=height(part.x,part.z)+(short?1.52:style==='arch'?2.47:style==='honey'?1.87:2.01)
   barriers.push(part)
   if(Math.abs(part.z)<125&&style!=='plaster')panel(part,metal?'metal':'wood',masonry?288:metal?128:short?48:92)
   else add(part)
  }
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
}
