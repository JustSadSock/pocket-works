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
// Separating axes for two oriented footprints, in the street's X/Z plane.
// Shared edges are legal so a floor can be extended without leaving cracks.
export function intersects(a,b,gap=0) {
 if(Math.abs(b.x-a.x)>a.r+b.r+gap||Math.abs(b.z-a.z)>a.r+b.r+gap)return false
 const c=Math.abs(a.cos*b.cos+a.sin*b.sin),s=Math.abs(a.sin*b.cos-a.cos*b.sin)
 const [x,z]=local(a,b.x,b.z),[u,v]=local(b,a.x,a.z)
 return Math.abs(x)<(a.w+b.w*c+b.d*s)*.5+gap-1e-6&&
        Math.abs(z)<(a.d+b.w*s+b.d*c)*.5+gap-1e-6&&
        Math.abs(u)<(b.w+a.w*c+a.d*s)*.5+gap-1e-6&&
        Math.abs(v)<(b.d+a.w*s+a.d*c)*.5+gap-1e-6
}
export function at(b,u,v){return {x:b.x+b.cos*u+b.sin*v,z:b.z-b.sin*u+b.cos*v}}
export class Space {
 cells=new Map(); movable=[]; objects=[]
 add(b) {
  this.objects.push(b)
  // Index both extremes of the sweep of remote gates. Keep nearby story doors in the movable list.
  const {x,z}=b.regional?b.hinge:b,r=b.regional?b.w+.06:b.r
  if(b.hinge&&!b.regional||b.movable)this.movable.push(b)
  else for(let i=Math.floor((x-r)/8);i<=Math.floor((x+r)/8);i++)
   for(let j=Math.floor((z-r)/8);j<=Math.floor((z+r)/8);j++){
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
   // Testing the vertical slab only at XZ entry let downward shots tunnel
   // through floors whenever the ray entered the footprint above the deck.
   if(!sy&&(y<b.lo||y>b.hi))continue
   const minY=sy?(b.lo-y)/sy:-Infinity,maxY=sy?(b.hi-y)/sy:Infinity
   const t=Math.max(0,Math.min(u,v),Math.min(l,h),Math.min(minY,maxY))
   if(t>Math.min(Math.max(u,v),Math.max(l,h),Math.max(minY,maxY))||t>=length)continue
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
