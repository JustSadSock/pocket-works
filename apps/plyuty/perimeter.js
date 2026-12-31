import {homes,walls,roads} from './village-data.js'
import {height} from './terrain.js'
import {barriersFor} from './homesteads.js'
import {habitat,occupied,shoreline,pavement} from './district.js'
import {stems} from './groves.js'
import {box,segment} from './physics.js'

// Keep the same segments for the stepped wall mesh and collision. Exclude
// spans across driveways. Gates in the central street have their own rigs.
export const rails=[]
for(const points of walls)for(let i=1;i<points.length;i++){
 const [x,z]=points[i-1],[u,v]=points[i]
 const n=Math.ceil(Math.hypot(u-x,v-z)/2.6)
 const at=k=>[x+(u-x)*k/n,z+(v-z)*k/n]
 for(let j=0;j<n;j++){
  const [a,b]=at(j+.5)
  if(pavement(a,b).d<.38||shoreline(a,b).d<.04)continue
  rails.push({x:a,z:b,start:at(j),end:at(j+1),style:Math.abs(Math.floor((a+b*.72)/61))%3})
 }
}

// Utility spans are an interpretation of the road edge, never a survey.
export const spans=[]
for(const r of roads)if(!r.type&&r.path.length>1){
 let prev=null,offset=12
 for(let i=1;i<r.path.length;i++){
  const [x,z]=r.path[i-1],[u,v]=r.path[i]
  const d=Math.hypot(u-x,v-z),tx=(u-x)/d,tz=(v-z)/d
  for(;offset<d;offset+=32){
   const a=x+tx*offset+tz*(r.w/2+1.15),b=z+tz*offset-tx*(r.w/2+1.15)
   if(Math.abs(b)<158&&r.id===62074904||occupied(a,b)||shoreline(a,b).d<=0||pavement(a,b).d<.9)continue
   const pole={x:a,z:b,y:height(a,b),tx,tz,prev:prev&&Math.hypot(prev.x-a,prev.z-b)<52?prev:null}
   spans.push(pole);prev=pole
  }
  offset-=d
 }
}

const features=[]
function prebuild(){
 for(const h of homes){
  for(let j=h.ring.length-1,i=0;i<h.ring.length;j=i++)features.push(segment(h.ring[j],h.ring[i],.24))
  features.push(...barriersFor(h))
 }
 for(const q of rails)features.push(segment(q.start,q.end,.17,{hi:height(q.x,q.z)+1.85}))
 for(const q of spans)features.push(box(q.x,q.z,.24,.24,0,{hi:q.y+7.6}))
}
const trunks=new Map()
export function extend(space){
 if(!features.length)prebuild()
 for(const b of features)space.add(b)
 const active=new Set()
 space.surround=(x,z)=>{
  for(let i=Math.floor((x-38)/128);i<=Math.floor((x+38)/128);i++)
   for(let j=Math.floor((z-38)/128);j<=Math.floor((z+38)/128);j++){
    const k=i*4096+j
    if(active.has(k))continue
    active.add(k)
    if(!trunks.has(k))trunks.set(k,stems({x:i*128,z:j*128},habitat).map(([a,b,r])=>box(a,b,r*2,r*2)))
    for(const b of trunks.get(k))space.add(b)
   }
 }
}
