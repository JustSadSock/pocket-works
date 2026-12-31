// Oriented footprints in metres. Walking, sight, hearing and impacts use the same panels.
export const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n)), dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export const damp=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt))
export function box(x,z,w,d,yaw=0,opts={}) {
 return {x,z,w,d,yaw,cos:Math.cos(yaw),sin:Math.sin(yaw),r:Math.hypot(w,d)/2,lo:-10,hi:40,...opts}
}
export function segment([x,z],[u,v],d,opts) {
 return box((x+u)/2,(z+v)/2,Math.hypot(u-x,v-z),d,Math.atan2(z-v,u-x),opts)
}
export function local(b,x,z) {
 return [(x-b.x)*b.cos-(z-b.z)*b.sin,(x-b.x)*b.sin+(z-b.z)*b.cos]
}
export function overlap(b,x,z,r) {
 if(Math.abs(b.x-x)>r+b.r||Math.abs(b.z-z)>r+b.r)return false
 const [u,v]=local(b,x,z)
 return Math.hypot(Math.max(0,Math.abs(u)-b.w/2),Math.max(0,Math.abs(v)-b.d/2))<r
}
export class Space {
 cells=new Map(); movable=[]; objects=[]
 add(b) {
  this.objects.push(b)
  if(b.hinge||b.movable)this.movable.push(b)
  else for(let i=Math.floor((b.x-b.r)/8);i<=Math.floor((b.x+b.r)/8);i++)
   for(let j=Math.floor((b.z-b.r)/8);j<=Math.floor((b.z+b.r)/8);j++){
    const k=i*2048+j
    if(!this.cells.has(k))this.cells.set(k,[])
    this.cells.get(k).push(b)
   }
  return b
 }
 near(x,z,r) {
  const s=new Set(this.movable)
  for(let i=Math.floor((x-r)/8);i<=Math.floor((x+r)/8);i++)
   for(let j=Math.floor((z-r)/8);j<=Math.floor((z+r)/8);j++)
    for(const b of this.cells.get(i*2048+j)||[])s.add(b)
  return [...s].filter(b=>!b.broken&&Math.abs(b.x-x)<=b.r+r&&Math.abs(b.z-z)<=b.r+r)
 }
 move(p,dx,dz,r=.32) {
  const list=this.near(p.x,p.z,Math.hypot(dx,dz)+r+.5)
  p.x+=dx;p.z+=dz
  let bump=null
  for(let k=0;k<2;k++)for(const b of list) {
   if(b.pass||b===p)continue
   const [x,z]=local(b,p.x,p.z)
   const w=b.w/2+r-Math.abs(x),d=b.d/2+r-Math.abs(z)
   if(w<=0||d<=0)continue
   const u=w<d?Math.sign(x||1)*w:0,v=d<=w?Math.sign(z||1)*d:0
   p.x+=u*b.cos+v*b.sin;p.z+=v*b.cos-u*b.sin;bump=b
  }
  return bump
 }
 ray(p,dx,dz,length,y=1.4,sy=0,sight=false,ignore=null) {
  let hit=null
  for(const b of this.near(p.x+dx*length/2,p.z+dz*length/2,length/2+.1)){
   if(b===ignore||b.ghost||(sight&&b.kind==='glass'))continue
   const [x,z]=local(b,p.x,p.z)
   const a=dx*b.cos-dz*b.sin||1e-9,c=dx*b.sin+dz*b.cos||1e-9
   const u=(-b.w/2-x)/a,v=(b.w/2-x)/a,l=(-b.d/2-z)/c,h=(b.d/2-z)/c
   const t=Math.max(0,Math.min(u,v),Math.min(l,h))
   if(t>Math.min(Math.max(u,v),Math.max(l,h))||t>=length||y+t*sy<b.lo||y+t*sy>b.hi)continue
   length=t;hit={b,t,x:p.x+t*dx,z:p.z+t*dz,y:y+t*sy}
  }
  return hit
 }
 blocked(a,b,y=1.4,ignore=null) {
  const d=dist(a,b)||.001
  return this.ray(a,(b.x-a.x)/d,(b.z-a.z)/d,d-.08,y,0,true,ignore)?.b
 }
}
export function turn(b,angle){
 b.yaw=angle;b.sin=Math.sin(angle);b.cos=Math.cos(angle)
 b.x=b.hinge.x+b.w*.5*b.cos;b.z=b.hinge.z-b.w*.5*b.sin
}
