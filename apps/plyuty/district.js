import {roads,streams,woods,extent,homes,walls} from './village-data.js'
import {canopy} from './landforms.js'

// A 32 m cell contains only segments relevant to the local verge or bank.
// The separate even/odd test covers open water far from any bank.
export function contains(r,x,z){
 let odd=false
 for(let j=r.length-1,i=0;i<r.length;j=i++){
  const a=r[j],b=r[i]
  if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])odd=!odd
 }
 return odd
}
const cells=new Map(),empty={roads:[],water:[],banks:[],plots:[],wall:[]}
function key(x,z){return Math.floor(x/32)*4096+Math.floor(z/32)}
function index(list,points,margin,entry){
 const xs=points.map(a=>a[0]),zs=points.map(a=>a[1])
 const x0=Math.floor((Math.min(...xs)-margin)/32),x1=Math.floor((Math.max(...xs)+margin)/32)
 const z0=Math.floor((Math.min(...zs)-margin)/32),z1=Math.floor((Math.max(...zs)+margin)/32)
 for(let a=x0;a<=x1;a++)for(let b=z0;b<=z1;b++){
  const k=a*4096+b
  if(!cells.has(k))cells.set(k,{roads:[],water:[],banks:[],plots:[],wall:[]})
  cells.get(k)[list].push(entry)
 }
}
function edges(list,path,pad,data,closed=false){
 for(let i=closed?0:1;i<path.length;i++){
  const a=path[i?i-1:path.length-1],b=path[i]
  const x=a[0],z=a[1],dx=b[0]-x,dz=b[1]-z
  index(list,[a,b],pad,{x,z,dx,dz,inv:1/(dx*dx+dz*dz||1),...data})
 }
}
for(const r of roads)edges('roads',r.path,14,{r,half:r.w*.5})
for(const wall of walls)edges('wall',wall,2,{})
for(const h of homes)index('plots',h.ring.concat(h.lot),2,h)
// Water stages are estimates relative to the local datum, not readings.
export const stage=id=>id===206675914?-5.2:id===1333208989?4.45:id===206675915?-5.9:id===206675912?-6.18:-7.05
for(const {rim,id} of streams){
 const level=stage(id)
 edges('banks',rim,24,{level},true)
 index('water',rim,0,{rim,level})
}
const cell=(x,z)=>cells.get(key(x,z))||empty
export const inBounds=(x,z)=>Number.isFinite(x)&&Number.isFinite(z)&&contains(extent,x,z)
const along=(x,z,e)=>Math.min(1,Math.max(0,((x-e.x)*e.dx+(z-e.z)*e.dz)*e.inv))
function distance(x,z,e){
 const u=along(x,z,e)
 const a=x-e.x-u*e.dx,b=z-e.z-u*e.dz
 return Math.sqrt(a*a+b*b)
}
export function pavement(x,z){
 let d=10,type=3,w=0
 for(const e of cell(x,z).roads){
  const t=distance(x,z,e)-e.half
  if(t<d){d=t;type=e.r.type;w=e.half}
 }
 // Broader aprons at the northern junction, the access to Luhova
 // and the apartment forecourt. The widths and surfacing are estimates.
 if(z< -440&&z> -535&&x>125&&x<227){
  const round=Math.abs(Math.hypot(x-189,z+504)-11.4)-5.6
  d=Math.min(d,round,Math.hypot((x-169)*.52,z+505)-8)
  if(d<2.5)type=0
 }
 if(Math.abs(z+587)<11)d=Math.min(d,Math.hypot((x+253)*.74,z+586)-6.75)
 if(z>317&&z<447&&x> -23&&x<15){
  const delta=x-(11.4-.139*(z-334))
  if(delta<0&&delta> -8)d=Math.min(d,Math.max(-delta-6,delta))
  if(d<1.6)type=0
 }
 return {d,type,w}
}
export function shoreline(x,z){
 const c=cell(x,z)
 let d=23,level=-8
 for(const q of c.banks){
  const t=distance(x,z,q)
  if(t<d){d=t;level=q.level}
 }
 for(const q of c.water)if(contains(q.rim,x,z))return {d:-d,level:q.level}
 return {d,level}
}
function close(r,x,z){
 if(contains(r,x,z))return true
 for(let j=r.length-1,i=0;i<r.length;j=i++){
  const a=r[j],b=r[i],dx=b[0]-a[0],dz=b[1]-a[1]
  if(distance(x,z,{x:a[0],z:a[1],dx,dz,inv:1/(dx*dx+dz*dz||1)})<1.2)return true
 }
 return false
}
export function occupied(x,z){
 const c=cell(x,z)
 for(const h of c.plots)if(close(h.ring,x,z)||close(h.lot,x,z))return true
 return c.wall.some(q=>distance(x,z,q)<.9)
}
export const oldGrove=(x,z)=>x>=-130&&x<=121&&z>=-134&&z<=131
export function habitat(x,z){
 const bank=shoreline(x,z),h=canopy(x,z)
 return {skip:oldGrove(x,z)||x< -795||x>812||z< -1360||z>982,
  forest:h>10||woods.some(p=>contains(p,x,z)),canopy:h,shore:Math.abs(bank.d),
  wet:bank.d<0,roadside:pavement(x,z).d,built:occupied(x,z)}
}
// Used only by the walk map. Never move onto a building, fence or into water.
export function landing(x,z,clear){
 let best=Infinity,spot=null
 for(const r of roads)for(let i=1;i<r.path.length;i++){
  const [u,v]=r.path[i-1],[a,b]=r.path[i],dx=a-u,dz=b-v
  const k=Math.min(1,Math.max(0,((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz)))
  for(const t of [k,.25,.5,.75,0,1]){
   const X=u+dx*t,Z=v+dz*t,cost=(x-X)**2+(z-Z)**2
   if(cost>=best||!inBounds(X,Z)||shoreline(X,Z).d<.45||!clear(X,Z))continue
   const dir=t>.8?1:-1
   best=cost;spot={x:X,z:Z,yaw:Math.atan2(dx*dir,dz*dir)}
  }
 }
 return spot
}
