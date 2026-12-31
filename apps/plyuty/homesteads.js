// Inferred exteriors only. The plan follows the supplied footprints. Rooflines,
// finishes, openings, plot divisions and planting are artistic reconstructions.
import * as T from './three.js'
import {V,rng} from './materials.js'
import {box,clamp,overlap,segment} from './physics.js'
import {height} from './terrain.js'
import {homes,walls} from './village-data.js'

const dot=([x,z],[a,b])=>a*x+b*z
const dist=([x,z],[a,b])=>Math.hypot(x-a,z-b)
const lerp=([x,z],[a,b],t)=>[x+(a-x)*t,z+(b-z)*t]
const normal=([a,b])=>[-b,a]
const shift=([x,z],[a,b],d)=>[x+a*d,z+b*d]
function area(r){
 let s=0,p=r[r.length-1]
 for(const q of r){s+=p[0]*q[1]-p[1]*q[0];p=q}
 return .5*s
}
function edges(r){
 if(!r||r.length<3)return []
 const loop=area(r)>0?r.slice().reverse():r
 const out=[]
 for(let i=0;i<loop.length;i++){
  const a=loop[i],b=loop[(i+1)%loop.length],l=dist(a,b)
  if(l<.01)continue
  const u=[(b[0]-a[0])/l,(b[1]-a[1])/l],v=normal(u)
  out.push({a,b,l,u,v,yaw:Math.atan2(-u[1],u[0]),
   along:p=>dot(u,p)-dot(u,a),at:(t,d=0)=>[a[0]+u[0]*t+v[0]*d,a[1]+u[1]*t+v[1]*d]})
 }
 return out
}
function inside(p,loop){
 let n=false
 for(const {a,b} of loop)
  if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<a[0]+(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1]))n=!n
 return n
}
const setback=(p,e)=>dist(e.at(clamp(e.along(p),0,e.l)),p)
const tallest=(best,e)=>best.l>e.l?best:e
const choose=(a,r)=>a[Math.floor(r()*a.length)]
const styles=[
 // wall, tint, fascia, joinery, roof tint, fence surface, fence tint
 ['stone',0xfff8e5,0x514434,0xbac7b4,0x9c968d,'wood',0x899e84],
 ['brick',0xecd9c1,0x372e29,0xe4d9c7,0xc1adaa,'iron',0xc8d2cb],
 ['lime',0xfff1ce,0x5c4033,0x54433a,0xe6d4c6,'metal',0xcebaa3],
 ['stone',0xe9e2cb,0x2e3434,0x4e595b,0x747980,'wood',0x9a7962],
 ['lime',0xddd8cc,0x363c42,0x363c42,0x7a848a,'iron',0x8a9b9c],
 ['stone',0xc9d8cf,0x49433a,0xeee4d7,0x918387,'wood',0x9aaabc]
]
function style(h){
 const seed=Math.imul(h.id|0,0x9e3779b1)
 const rand=rng(Math.imul(seed^(seed>>>16),0x85ebca6b)),a=Math.abs(area(h.ring))
 const i=Math.floor(rand()*styles.length),[wall,tint,trim,join,roof,fence,panel]=styles[i]
 const floors=a>69&&(i===3||a>170||rand()<.39)?2:1
 const shed=h.kind==='shed'||!h.kind&&a<32
 const s={wall,tint,trim,join,roof,fence,panel,floors,rand,shed,
  roofMat:i===4||i===5?'iron':'roof',hip:i!==0&&i!==5,fenceH:1.38+rand()*.61,pitch:.37+rand()*.32}
 if(h.kind==='museum')Object.assign(s,{museum:true,floors:2,hip:true,roof:0x92887d,roofMat:'iron',
  wall:'stone',tint:0xfffcf3,trim:0x50493e,join:0xf4efe0,pitch:.52})
 else if(h.kind==='apartments')Object.assign(s,{apartments:true,floors:3,hip:true,
  roof:0xd7b6ac,roofMat:'roof',wall:'honeyBrick',tint:0xfff3e0,trim:0x6c4830,join:0xdbc8ab,pitch:.365})
 else if(shed)Object.assign(s,{wall:['wood','lime','brick','stone'][i%4],tint:i%4===0?0xcac1b8:0xdfd5c6,
  roof:0xb6ac99,roofMat:i%2?'roof':'iron',pitch:.31,floors:1})
 return s
}

// Trim a passage in the same span used for the rendered entrance and path.
// Some mapped plots have a chain of very short collinear edges at the gate.
// Survey records are immutable for the life of a district. Share this work
// between collision prebuild, distant roofs and repeated approaches on foot.
const plots=new WeakMap()
export function enclosure(h){
 if(!plots.has(h))plots.set(h,preparePlot(h))
 return plots.get(h)
}
// Do not put the pedestrian passage on a shared boundary. Test both
// approaches against neighbouring lots and independent mapped walls.
const limits=[]
function register(owner,a,b){
 const edge=segment(a,b,.24)
 limits.push({owner,edge})
}
for(const h of homes){
 const r=h.lot.length?h.lot:h.ring
 for(let i=0;i<r.length;i++)register(h,r[i],r[(i+1)%r.length])
}
for(const line of walls)for(let i=1;i<line.length;i++)register(null,line[i-1],line[i])
function streetAccess(h,lot,gate){
 const near=limits.filter(({owner,edge})=>owner!==h&&Math.abs(edge.x-gate[0])<edge.r+48&&Math.abs(edge.z-gate[1])<edge.r+48)
 let best=null,score=Infinity
 for(const e of lot){
  const inset=Math.min(e.l/2,1.75)
  for(const offset of [0,1.5,-1.5,3,-3,5,-5,8,-8,12,-12]){
   const t=clamp(e.along(gate)+offset,inset,e.l-inset)
   const c=e.at(t),cost=dist(c,gate)+Math.max(0,3.68-e.l)*2+1/(1+e.l)
   if(cost>=score)continue
   let penalty=0
   for(const d of [0,.82,1.67,-.93,-1.8]){
    const [x,z]=e.at(t,d)
    if(near.some(({edge})=>overlap(edge,x,z,.59)))penalty+=d===0?500:28
   }
   if(cost+penalty<score){score=cost+penalty;best={front:e,c}}
  }
 }
 return best
}
function preparePlot(h){
 const lot=edges(h.lot),gate=h.gate
 if(!lot.length||!gate?.length)return {lot,panels:[]}
 // A closest-road projection often lands exactly on a corner. Offset the
 // hinge along the available frontage, leaving room for both stone jambs.
 const {front,c}=streetAccess(h,lot,gate)
 const panels=[],jambs=[]
 for(const e of lot){
  const t=e.along(c),d=dot(e.v,c)-dot(e.v,e.a)
  const g=Math.sqrt(Math.max(0,1.04**2-d*d))
  const intervals=g>0&&t+g>0&&t-g<e.l?[[0,t-g],[t+g,e.l]]:[[0,e.l]]
  for(const [s,f] of intervals){
   if(f-s<.19)continue
   panels.push({e,s,f})
   if(s>0)jambs.push(e.at(s))
   if(f<e.l)jambs.push(e.at(f))
  }
 }
 let leaf
 const loop=edges(h.ring),door=doorSite(loop,{lot,c,front})
 const sideToward=door&&front.along(door.p)<front.along(c)?-1:1
 for(const side of [-sideToward,sideToward]){
  const t=front.along(c)+.889*side
  const a=front.at(t,-.055),b=front.at(t-side*.24,-1.63)
  if(!inside(a,lot)||!inside(b,lot)||inside(b,loop))continue
  const candidate=segment(a,b,.089,{lo:height(...a),hi:height(...a)+style(h).fenceH})
  if(door?.clear){
   let conflict=false
   for(let i=0;i<=10;i++){
    if(overlap(candidate,...lerp(door.bend,door.p,i/10),.4)){conflict=true;break}
   }
   if(conflict)continue
  }
  leaf=candidate
  break
 }
 return {lot,front,c,jambs,panels,leaf,door,loop}
}
export function barriersFor(h){
 const {panels}=enclosure(h),top=style(h).fenceH
 const barriers=panels.map(({e,s,f})=>{
  const a=e.at(s),b=e.at(f),y=height(...a),z=height(...b)
  return segment(a,b,.18,{lo:Math.min(y,z)-.2,hi:Math.max(y,z)+top})
 })
 if(h.kind==='museum'){
  const e=terraceEnd(edges(h.ring))
  if(e){
   const [x,z]=e.at(e.l*.5,.89)
   barriers.push(box(x,z,Math.min(e.l*.82,7.81)+.45,1.86,e.yaw,{hi:height(x,z)+3.94}))
  }
 }
 return barriers
}

// Write non-indexed surfaces directly to the Kit, keeping metre-scale UVs and
// contact shading along sills and eaves without a mesh per window or fence.
const tint=new T.Color(),ab=V(),ac=V()
const repeats={lime:1.97,cobble:1.74,paver:1.85,honeyBrick:2.75,limewash:4.78,paintedIron:2.4,wood:1.4,oak:1.1,metal:2,iron:2.4,brick:2.45,roof:3,stone:3.8,peat:2.8}
function surface(kit){
 return (k,color,points)=>{
  const [x,y,z]=points[0],key=k+(kit.split?':'+Math.floor((x+8)/38)+'/'+Math.floor((z+10)/38):'')
  let b=kit.batches.get(key)
  if(!b){b={k,p:[],uv:[],n:[],c:[]};kit.batches.set(key,b)}
  tint.set(color)
  const scale=1/(repeats[k]||1)
  for(let i=1;i<points.length-1;i++){
   const a=points[i],d=points[i+1]
   ab.set(a[0]-x,a[1]-y,a[2]-z).cross(ac.set(d[0]-x,d[1]-y,d[2]-z))
   if(ab.lengthSq()<1e-13)continue
   ab.normalize()
   for(const [px,py,pz,u,v,light=1] of [points[0],a,d]){
    b.p.push(px,py,pz);b.n.push(ab.x,ab.y,ab.z);b.uv.push(u*scale,v*scale)
    b.c.push(tint.r*light,tint.g*light,tint.b*light)
   }
  }
 }
}
const vt=([x,z],y,u,v,ao=1)=>[x,y,z,u,v,ao]
function board(kit,e,x,y,z,w,h,d,mat,c,rx=0,rz=0){
 const [a,b]=e.at(x,z)
 kit.box(a,y,b,w,h,d,mat,c,e.yaw,rx,rz)
}
function pane(face,e,t,y,z,w,h,m,c,shade=.64){
 const a=e.at(t-w*.5,z),b=e.at(t+w*.5,z),l=t-w*.5,r=t+w*.5
 face(m,c,[vt(a,y,l,0,shade),vt(b,y,r,0,shade),vt(b,y+h,r,h),vt(a,y+h,l,h)])
}

// Intersect each plan triangle with the upward faces of a pitched roof.
// For re-entrant corners this retains the original courtyard voids.
function clip(poly,field){
 const result=[]
 let a=poly[poly.length-1],f=field(a)
 for(const b of poly){
  const g=field(b)
  if((f<0)!==(g<0))result.push(lerp(a,b,f/(f-g)))
  if(g>=0)result.push(b)
  f=g;a=b
 }
 return result
}
function roofEnvelope(loop,s,base){
 let u=loop.reduce(tallest).u,v=normal(u)
 const bounds=d=>{
  const x=loop.map(e=>dot(e.a,d))
  return [Math.min(...x),Math.max(...x)]
 }
 let [a,b]=bounds(u),[c,d]=bounds(v)
 if(d-c>b-a){
  u=v;v=normal(u)
  ;[a,b]=bounds(u);[c,d]=bounds(v)
 }
 const pitch=Math.min(s.pitch,8/Math.max(.5,d-c))
 const sides=[[v,c,1],[v,d,-1]]
 if(s.hip)sides.push([u,a,1],[u,b,-1])
 const planes=sides.map(([n,offset,sign])=>({
  rise:p=>pitch*sign*(dot(n,p)-offset),
  uv:p=>[sign*dot(normal(n),p),sign*dot(n,p)*Math.hypot(1,pitch)]
 }))
 const y=p=>base+Math.min(...planes.map(side=>side.rise(p)))
 const ring=loop.map(e=>e.a)
 const triangles=T.ShapeUtils.triangulateShape(ring.map(p=>new T.Vector2(...p)),[])
 function draw(face){
  for(const tri of triangles){
   const pts=tri.map(i=>ring[i])
   if(area(pts)>0)pts.reverse()
   for(const plane of planes){
    let poly=pts
    for(const other of planes){
     if(other===plane)continue
     poly=clip(poly,p=>other.rise(p)-plane.rise(p))
     if(poly.length<3)break
    }
    if(poly.length>=3)face(s.roofMat,s.roof,poly.map(p=>vt(p,base+plane.rise(p),...plane.uv(p))))
   }
  }
 }
 function cuts(e){
  const ts=[0,e.l]
  for(let i=0;i<planes.length;i++)for(let j=i+1;j<planes.length;j++){
   const fn=p=>planes[i].rise(p)-planes[j].rise(p)
   const x=fn(e.a),z=fn(e.b)
   if(x*z<0){
    const t=e.l*x/(x-z),p=e.at(t)
    if(Math.abs(y(p)-base-planes[i].rise(p))<.001)ts.push(t)
   }
  }
  return ts.sort((a,b)=>a-b)
 }
 return {y,draw,cuts}
}
// Reference for the glazed veranda, deep eaves and terrace railing:
// https://esu.com.ua/article-55807 . Side, dimensions and rear are inferred.
function terraceEnd(loop){
 return loop.reduce((a,b)=>a.v[1]-a.v[0]>b.v[1]-b.v[0]?a:b)
}
function museumTerrace(kit,face,e,datum,s,detail){
 const w=Math.min(e.l*.82,7.81),t=e.l/2
 const put=(x,y,z,a,b,d,color=s.tint,mat='plain')=>
  board(kit,e,t+x,datum+y,z,a,b,d,mat,color)
 put(0,-.18,.88,w+.22,.64,1.92,0xada397,'stone')
 put(0,3.31,.89,w+.4,.34,2.16)
 put(0,3.49,.89,w+.66,.088,2.35,0xc2b9a3)
 for(const x of [-.5,-1/6,1/6,.5]){
  put(x*w,1.56,1.7,.52,3.25,.56)
  if(detail){
   put(x*w,3.071,1.7,.692,.13,.71,0xeae3d0)
   put(x*w,.27,1.7,.666,.27,.67,0xdfd7c9)
  }
 }
 for(const x of [-w/3,0,w/3]){
  const l=w/3-.46
  pane(face,e,t+x,datum+.36,1.742,l,2.67,'plain',0x374549,.39)
  if(!detail)continue
  put(x,2.371,1.803,l,.084,.084)
  put(x,1.56,1.799,.081,2.62,.097)
  put(x,.359,1.826,l+.17,.16,.28)
  for(const v of [-1,1]){
   put(x+v*l*.243,1.52,1.779,.036,2.33,.038,0xc1bcae)
   put(x+v*l*.44,1.56,1.796,.087,2.62,.106)
  }
 }
 for(const d of [-1,1]){
  put(d*w*.5,1.58,.764,.149,2.88,1.58,0x475157)
  put(d*w*.5,2.37,.773,.273,.097,1.55)
  put(d*w*.5,1.59,.74,.26,2.98,.081)
  put(d*w*.5,4.38,.891,.088,.087,1.99)
 }
 put(0,4.38,1.858,w+.17,.095,.109,0x766c5d)
 put(0,3.63,1.858,w+.18,.083,.11)
 for(let j=0;j<=30;j++){
  const x=w*(j/30-.5)
  if(!detail&&j%5)continue
  put(x,4,1.869,.047,.81,.047)
 }
 // Peaked attic vent above the hip.
 const y=datum+6.92
 face('stone',s.tint,[vt(e.at(t-1.55,-1.41),y-.3,0,0),vt(e.at(t+1.55,-1.41),y-.3,3.1,0),
  vt(e.at(t,-1.41),y+.85,1.55,1.15)])
 for(const side of [-1,1])
  board(kit,e,t+side*.806,y+.252,-1.97,2.073,.138,1.36,'plain',s.trim,0,-side*.621)
}

// The three stepped outlines are the southern townhouse rows. Reference for
// the warm brick, deep cornices and canopies (the individual bays are inferred):
// https://vsekottedzhi.com.ua/ua/complex/kg-prolisok-pljuty
function rowRoof(loop,s,base){
 const u=loop.reduce(tallest).u,v=normal(u),ring=loop.map(e=>e.a)
 const coords=ring.map(p=>dot(p,u)),lo=Math.min(...coords),hi=Math.max(...coords)
 const count=Math.max(2,Math.round((hi-lo)/13)),step=(hi-lo)/(count*2)
 const positions=Array.from({length:count*2+1},(_,i)=>lo+step*i)
 const triangles=T.ShapeUtils.triangulateShape(ring.map(p=>new T.Vector2(...p)),[])
 const rise=p=>{
  const z=(dot(p,u)-lo)/step
  return Math.abs(z-2*Math.round(z*.5))*s.pitch*step
 }
 const y=p=>base+rise(p)
 function draw(face){
  for(const tri of triangles){
   const pts=tri.map(i=>ring[i])
   if(area(pts)>0)pts.reverse()
   const limits=pts.map(p=>dot(p,u))
   for(let i=1;i<positions.length;i++){
    const a=positions[i-1],b=positions[i]
    if(Math.min(...limits)>b||Math.max(...limits)<a)continue
    const part=clip(pts,p=>dot(p,u)-a)
    if(part.length<3)continue
    const poly=clip(part,p=>b-dot(p,u))
    if(poly.length<3)continue
    const sign=i%2?1:-1
    face('roof',s.roof,poly.map(p=>vt(p,y(p),sign*dot(p,v),sign*dot(p,u)*1.06)))
   }
  }
 }
 function cuts(e){
  const c=dot(e.u,u)
  if(Math.abs(c)<1e-5)return [0,e.l]
  const ts=positions.map(p=>(p-dot(e.a,u))/c).filter(x=>x>.02&&x<e.l-.02)
  return [0,...ts.sort((a,b)=>a-b),e.l]
 }
 return {y,draw,cuts}
}

function townFacade(kit,face,e,base,s,detail,loop,cap){
 const {trim,join}=s
 if(e.l<1.77)return
 const n=Math.max(1,Math.round(e.l/3.18)),spacing=e.l/n
 const rhythm=Math.floor(Math.abs(e.a[1]*.75))
 const localFloor=Math.min(base-9,height(...e.at(e.l/2))+.45)
 const put=(x,y,z,w,h,d,k,col,rx=0)=>board(kit,e,x,y,z,w,h,d,k,col,rx)
 const entrance=e.l>6.5&&rhythm%3!==2
 const doorT=spacing*(.5+Math.floor(n/2))
 if(detail&&entrance){
  const x=doorT,y=height(...e.at(x))+.24,w=Math.min(4,e.l*.56)
  pane(face,e,x,y,.063,1.65,2.43,'plain',0x372921)
  pane(face,e,x,y+.06,.081,1.29,2.21,'wood',0x694731)
  pane(face,e,x,y+1.26,.095,.97,.84,'plain',0x3e4647)
  put(x+.51,y+1.05,.134,.159,.12,.115,'plain',0xc0a269)
  for(let j=0;j<2;j++)put(x,y-.21-j*.108,.49+j*.235,1.73+j*.14,.252,.99+j*.25,'stone',0xc9bfae)
  put(x,y+2.69,.731,w,.149,1.68,'roof',s.roof,.176)
  put(x,y+2.594,.72,w-.11,.08,1.584,'plain',0xe1cba7,.176)
  put(x,y+2.516,1.54,w+.16,.107,.14,'plain',trim)
  for(const side of [-1,1]){
   const t=x+side*(w*.5-.21)
   put(t,y+2.086,.624,.086,.083,1.51,'plain',trim,-.58)
  }
 }
 for(let i=0;i<n;i++){
  const x=spacing*(i+.5),w=Math.min(spacing-.51,1.52),tone=(rhythm+i)%4===1?0x57605b:0x39474e
  const bottom=Math.max(localFloor,height(...e.at(x))+.17)
  for(let j=0;j<3;j++){
   if(!j&&entrance&&Math.abs(x-doorT)<1.14)continue
   const narrow=(i+rhythm)%4===0
   const y=j===0?bottom+.71:base-3*(3-j)+.61,h=narrow?.99:1.77,l=narrow?w*.67:w
   pane(face,e,x,y-.099,.034,l+.274,h+.261,'plain',0x684729)
   pane(face,e,x,y,.046,l+.128,h+.126,'plain',join)
   pane(face,e,x,y+.044,.053,l-.036,h-.036,'plain',tone,.37)
   if(!detail)continue
   pane(face,e,x,y+h*.702,.064,l-.036,h*.278,'plain',0x7a8687,.57)
   pane(face,e,x,y+h*.68,.078,l+.103,.075,'plain',join)
   if(!narrow)pane(face,e,x,y,.081,.071,h+.06,'plain',join)
   put(x,y-.024,.119,l+.19,.092,.287,'plain',0xb9a389)
  }
 }
 if(e.l<6)return
 if(detail){
  const n=Math.min(17,Math.floor(e.l/.85))
  for(let j=0;j<n;j++){
   const t=(j+.5)*e.l/n
   if(entrance&&Math.abs(t-doorT)<1.44)continue
   const g=height(...e.at(t,.47))
   shrubs(kit,face,e,t,.46,g-.08,.65+.23*Math.cos(t+e.a[1]),1.04)
  }
 }
 const p=e.at(e.l*.341,-2.46)
 if(!inside(p,loop))return
 const y=cap.y(p)+.26
 put(e.l*.341,y,-2.46,.804,1.72,.68,'honeyBrick',s.tint)
 put(e.l*.341,y+.86,-2.46,1.019,.161,.895,'plain',trim)
}

function shrubs(kit,face,e,t,d,base,h,w){
 const m=kit.m
 if(!m.gardenLeaf)m.gardenLeaf=new T.MeshLambertMaterial({map:m.branches,alphaTest:.4,side:T.DoubleSide})
 const [x,z]=e.at(t,d)
 for(let i=0;i<4;i++){
  const a=t+i*2.39,dx=Math.cos(a)*w*.5,dz=Math.sin(a)*w*.5
  const b=base+h*(.84+.22*Math.cos(a+5.1))
  face('gardenLeaf',i%3?0x98a462:0xb1a363,[
   [x-dx,base,z-dz,.51,.01,.3],[x+dx,base,z+dz,.99,.01,.3],
   [x+dx-dz*.6,b,z+dz+dx*.6,.99,.49],[x-dx-dz*.6,b,z-dz+dx*.6,.51,.49]])
 }
}

function underEaves(kit,face,e,s){
 if(e.l<3.2)return
 const t=e.l*.44,ground=height(...e.at(t,.171))
 const put=(x,y,z,w,h,d,mat,tone,rx=0)=>board(kit,e,t+x,ground+y,z,w,h,d,mat,tone,rx)
 if(s.shed){
  // Stacked boards beneath a shallow cover.
  for(let j=0;j<5;j++){
   const width=1.65+.19*Math.sin(j*2.3)
   put(.064*Math.cos(j*2),.088+j*.143,.231,width,.155,.48,'wood',j%2?0x907762:0xc2a87c)
  }
  put(0,.831,.239,2.03,.071,.677,'iron',0x96978d,.23)
  for(const side of [-1,1])put(.951*side,.301,.281,.082,1.02,.079,'wood',0x8d765d)
 }else{
  const t0=e.l*.25,g=height(...e.at(t0,.4))
  board(kit,e,t0,g+.141,.412,1.42,.385,.602,'wood',0x988067)
  for(const t of [t0-.43,t0,t0+.43])shrubs(kit,face,e,t,.412,g+.304,.47+.13*Math.sin(t),.62)
  const x=e.l*.8,p=e.at(x,.31),y=height(...p)
  kit.rod(V(p[0],y-.091,p[1]),V(p[0],y+.774,p[1]),.266,'metal',0x988c7b,.265,8)
  for(const l of [.17,.62])
   kit.rod(V(p[0],y+l,p[1]),V(p[0],y+l+.037,p[1]),.28,'plain',0x4b4a42,.28,8)
 }
}
function doorSite(loop,{lot,c,front}){
 const elbow=c&&shift(c,front.v,-1.51)
 const turn=c&&inside(elbow,lot)&&!inside(elbow,loop)
 let best=null,cost=Infinity
 for(const e of loop){
  if(e.l<1.56)continue
  const t=c?clamp(e.along(c),.76,e.l-.76):e.l/2
  const p=e.at(t,.03)
  const score=c?dist(p,c)+Math.abs(t-e.l/2)*.3+(dot(e.v,c)<dot(e.v,p)?90:0):-e.l
  if(score>=cost)continue
  const bend=turn&&dist(p,elbow)>1.99&&dot(front.v,p)<dot(front.v,elbow)-.15?elbow:c
  let clear=!!c
  if(c){
   const steps=Math.ceil(dist(p,bend)/.48)
   for(let j=1;j<=steps;j++){
    const q=lerp(p,bend,j/steps)
    if(!inside(q,lot)||inside(q,loop)||dist(q,c)>.69&&lot.some(w=>setback(q,w)<.58)){
     clear=false;break
    }
   }
  }
  const value=score+(clear?0:50)
  if(value<cost){
   cost=value;best={e,t,p,bend,clear,space:clear?dist(p,bend):0}
  }
 }
 return best
}

function entrance(kit,face,e,t,y,s,porch){
 const {join,trim}=s
 const put=(u,dy,d,w,h,b,mat,col,tilt=0)=>board(kit,e,t+u,y+dy,d,w,h,b,mat,col,tilt)
 pane(face,e,t,y-.04,.018,1.38,2.31,'plain',0x241f19)
 put(0,1.06,.045,1.18,2.21,.08,'oak',0x897868)
 put(0,1.13,.1,.96,1.89,.04,'wood',0x846951)
 for(const x of [-.61,.61])
  put(x,1.12,.114,.12,2.24,.164,'plain',join)
 put(0,2.23,.11,1.38,.15,.18,'plain',join)
 pane(face,e,t,y+1.32,.124,.75,.55,'plain',0x3d494c)
 put(0,1.55,.138,.034,.56,.036,'plain',trim)
 put(.39,1,.15,.13,.28,.042,'brass',0xbda266)
 put(.325,1.07,.207,.17,.034,.045,'brass',0xa89369)
 if(!porch)return
 for(let i=0;i<3;i++){
  const p=e.at(t,.37+i*.29),g=height(...p)
  const top=y-(i+1)*Math.max(.09,(y-g)*.25)
  if(top<g-.015)break
  put(0,(top+g-.3)/2,.37+.29*i,1.55+i*.19,top-g+.3,i===0?.72:.47,'stone',0xc3b9a8)
 }
 put(0,2.51,.57,2.04,.095,1.24,'roof',s.roof,.23)
 put(0,2.354,1.16,2.11,.14,.09,'plain',trim)
 for(const x of [-.89,.89]){
  put(x,2.41,.49,.083,.1,1.31,'wood',trim,.23)
  put(x,2.02,.29,.079,.083,.87,'wood',trim,-.76)
 }
}

function windows(kit,face,e,bottom,door,s,detail){
 const {trim,join}=s,frame=join
 const level=s.shed?2.6:3
 const n=Math.min(10,Math.floor(e.l/(s.shed?4.6:s.museum?2.35:s.floors===1?3.27:3.11)))
 if(n<1)return
 const spacing=e.l/n,w=Math.min(s.shed?.77:s.floors===1?1.29:1.58,spacing-.67)
 for(let f=0;f<s.floors;f++){
  for(let i=0;i<n;i++){
   const x=(i+.5)*spacing,y=bottom+level*f+(s.shed?1.26:.8),h=s.shed?.74:1.42
   if(!f&&door?.e===e&&Math.abs(x-door.t)<w*.5+1.07)continue
   const variation=((i+3)*387+f*193+Math.floor(Math.abs(e.a[0]*e.a[1])*10))%11
   const tone=[0x455156,0x29302f,0x3c4647,0x6c6c60,0x465050,0x3b4546,0x504a3d][variation%7]
   if(!detail){
    pane(face,e,x,y,.08,w,h,'plain',tone)
    continue
   }
   const jamb=(u,dy,d,l,b,k,c)=>board(kit,e,x+u,y+dy,d,l,b,k,'plain',c)
   pane(face,e,x,y-.075,.022,w+.22,h+.2,'plain',0x382e27)
   pane(face,e,x,y,.038,w,h,'plain',frame)
   pane(face,e,x,y+.058,.046,w-.137,h-.116,'plain',tone,.32)
   pane(face,e,x,y+h*.69,.052,w-.137,h*.26,'plain',variation===4?0x6f6e66:0x596469,.6)
   if(variation<5&&!s.museum){
    // Cloth behind the glass. Unequal folds leave the dark room obscured.
    for(const side of [-1,1]){
     const l=e.at(x+side*(w/2-.074),.056)
     const q=e.at(x+side*w*(.17+variation*.05),.056)
     const r=e.at(x+side*w*.39,.056)
     const pts=[vt(l,y+.086,0,0,.47),vt(r,y+.086,1,0,.34),vt(q,y+h-.07,1,1,.66),vt(l,y+h-.07,0,1)]
     face('plain',variation===2?0x967d69:0x868679,side===1?pts.reverse():pts)
    }
   }
   for(const q of [-1,1])pane(face,e,x+q*(w/2+.02),y-.02,.068,.119,h+.07,'plain',frame)
   pane(face,e,x,y+.025,.064,.066,h-.03,'plain',frame)
   pane(face,e,x,y+h*.68,.068,w,.068,'plain',frame)
   jamb(0,-.042,.094,w+.35,.091,.244,0xbcb3a4)
   jamb(0,h+.05,.063,w+.28,.122,.144,frame)
   if(variation===6&&!f&&!s.museum){
    for(const side of [-1,1])board(kit,e,x,y+h*(.52+side*.155),.171,w+.31,.143,.048,'wood',0xaa9074,0,-side*.16)
   }
   if(!s.shed&&!s.museum&&variation===8){
    board(kit,e,x,y+h+.196,.352,w+.37,.085,.782,'roof',s.roof,.243)
    board(kit,e,x,y+h+.093,.729,w+.406,.107,.07,'plain',trim)
   }
   if(s.shed||f>0||s.museum)continue
   if(s.wall==='stone'&&spacing>w*2.12&&(!door||door.e!==e||Math.abs(x-door.t)>w+1)){
    for(const side of [-1,1]){
     const u=x+side*(w*.74+.13)
     board(kit,e,u,y+h*.5,.075,w*.44,h,.092,'wood',s.panel)
     for(const dy of [.18,h-.2])
      pane(face,e,u,y+dy,.126,w*.44,.064,'plain',trim)
    }
   }
  }
 }
}

function shell(kit,face,h,en,s,detail){
 const loop=en.loop||edges(h.ring)
 if(loop.length<3)return
 const door=en.door||doorSite(loop,en)
 const levels=loop.map(e=>height(...e.a)),low=Math.min(...levels)-.56
 const datum=Math.max(...levels)+(s.apartments?-.17:.29)
 const base=datum+(s.shed?2.62:s.floors*3),cap=s.apartments?rowRoof(loop,s,base):roofEnvelope(loop,s,base)
 cap.draw(face)
 const {tint,trim}=s
 const wall=s.wall==='stone'?'limewash':s.wall
 if(s.apartments&&!kit.m.honeyBrick){
  const brick=kit.m.brick.clone()
  brick.normalScale.set(.48,.48)
  brick.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
    'vec3 clay=texture2D(map,vMapUv).rgb; diffuseColor.rgb*=vec3(.145,.055,.016)+clay*vec3(1.1,1.73,1.22);')
  }
  kit.m.honeyBrick=brick
 }
 if(wall==='limewash'&&!kit.m.limewash){
  const plaster=kit.m.stone.clone()
  plaster.normalScale.set(.31,.31)
  plaster.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
    'diffuseColor.rgb *= vec3(.52,.49,.436) + texture2D(map,vMapUv).rgb * .43;')
  }
  kit.m.limewash=plaster
 }
 const terrace=s.museum?terraceEnd(loop):null
 for(const e of loop){
  const steps=cap.cuts(e)
  for(let i=1;i<steps.length;i++){
   const l=steps[i-1],r=steps[i],span=r-l
   if(span<.001)continue
   const a=e.at(l),b=e.at(r),ya=cap.y(a),yb=cap.y(b)
   const wallY=detail&&!s.apartments&&!s.shed?datum:low
   face(wall,tint,[vt(a,wallY,l,0,.68),vt(b,wallY,r,0,.68),vt(b,yb,r,yb-wallY,.94),vt(a,ya,l,ya-wallY,.94)])
   const angle=Math.atan2(yb-ya,span),rise=Math.hypot(yb-ya,span)
   if(detail){
    const extent=s.apartments?.75:.424
    board(kit,e,(l+r)/2,(ya+yb)*.5-.067,extent*.36,rise+.15,.17,extent,'plain',s.apartments?0xe1ca9c:trim,0,angle)
    board(kit,e,(l+r)/2,(ya+yb)*.5+.024,extent*.381,rise+.105,.062,extent+.03,s.roofMat,s.roof,0,angle)
   }else face('plain',trim,[vt(e.at(l,.035),ya-.16,0,0),vt(e.at(r,.035),yb-.16,1,0),
    vt(e.at(r,.035),yb,r,.16),vt(e.at(l,.035),ya,l,.16)])
  }
  if(detail){
   if(s.apartments||s.shed){
    const a=height(...e.a)+.28,b=height(...e.b)+.28
    face('cobble',0x938675,[vt(e.at(0,.023),low,0,low),vt(e.at(e.l,.023),low,e.l,low),
      vt(e.at(e.l,.023),b,e.l,b),vt(e.at(0,.023),a,0,a)])
   }else{
    pane(face,e,e.l/2,low,.014,e.l,datum-low,'cobble',0x898782)
    board(kit,e,e.l/2,datum,.038,e.l+.076,.11,.152,'stone',0xccbfa8)
   }
   board(kit,e,0,datum+(base-datum)*.5,0,.185,base-datum,.185,wall,0xe9decb)
   if(s.museum){
    board(kit,e,e.l*.5,base-.136,.172,e.l+.37,.231,.736,'plain',0xe5ddc9)
    board(kit,e,e.l*.5,base-.31,.07,e.l+.21,.19,.26,'plain',0xc5b99e)
   }
   if(s.floors===2)board(kit,e,e.l/2,datum+2.9,.035,e.l,.145,.17,'stone',0xe0d3bd)
   if(e.l>4.5){
    const bottom=height(...e.at(.171))+.194
    board(kit,e,.171,(base+bottom)*.5,.12,.078,base-bottom,.083,'plain',trim)
    board(kit,e,.171,bottom,.193,.086,.084,.236,'plain',trim,.49)
   }
  }
  if(s.apartments)townFacade(kit,face,e,base,s,detail,loop,cap)
  else windows(kit,face,e,datum,door,s,detail)
  if(e===terrace)museumTerrace(kit,face,e,datum,s,detail)
 }
 if(door&&detail&&!s.apartments){
  entrance(kit,face,door.e,door.t,s.shed?height(...door.p)+.21:datum,s,door.space>1.86||!en.c)
  const back=loop.filter(e=>e!==door.e&&e!==terrace).sort((a,b)=>b.l-a.l)[0]
  if(back&&!s.museum)underEaves(kit,face,back,s)
 }
 if(!s.shed&&!s.apartments){
  const e=loop.reduce(tallest),pt=e.at(e.l*.37,-1.59)
  if(inside(pt,loop)){
   const [x,z]=pt,y=cap.y(pt)
   kit.box(x,y+.34,z,.75,2.12,.54,'brick',0xe0d4c1,e.yaw)
   if(detail){
    kit.box(x,y+1.32,z,.93,.145,.73,'stone',0xc9bbab,e.yaw)
    for(const d of [-.15,.15]){
     const [cx,cz]=shift(pt,e.u,d)
     kit.box(cx,y+1.49,cz,.19,.25,.21,'plain',trim,e.yaw)
    }
   }
  }
 }
 return {door,loop}
}
// Panel tops follow grade, with posts instead of a continuous horizontal slab.
// The larger vehicle leaves stay closed. The recessed foot passage stays clear.
function fences(kit,face,en,s,detail){
 const {panels,jambs,front,c}=en,top=s.fenceH
 if(!c)return
 if(!kit.m.paintedIron){
  const coated=kit.m.iron.clone()
  coated.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
    'vec3 steel=texture2D(map,vMapUv).rgb; diffuseColor.rgb*=vec3(.2,.22,.24)+steel*.56;')
  }
  kit.m.paintedIron=coated
 }
 const wall=s.wall==='stone'?'lime':s.wall
 const paint=s.trim,postColor=s.wall==='brick'?0xe8d5bb:0xddcfb6
 function post(e,t,heavy=false){
  const [x,z]=e.at(t),y=height(x,z),w=heavy?.4:.168
  const h=top+(heavy?.19:.084)
  kit.box(x,y+h*.5-.092,z,w,h+.18,w,heavy?wall:'plain',heavy?postColor:paint,e.yaw)
  if(heavy)kit.box(x,y+h+.006,z,w+.11,.092,w+.11,'stone',0xc2bbaa,e.yaw)
 }
 const vehicle=panels.filter(p=>p.e===front&&p.f-p.s>4.08).sort((a,b)=>(b.f-b.s)-(a.f-a.s))[0]
 for(const p of panels){
  const {e,s:start,f:end}=p,a=e.at(start),b=e.at(end)
  const bays=Math.ceil((end-start)/(detail?3.03:7))
  let l=start
  let ga,gb
  if(vehicle===p){
   if(dist(a,c)<dist(b,c)){ga=start;gb=start+3.68}
   else{ga=end-3.68;gb=end}
  }
  const ts=[]
  for(let i=1;i<bays;i++){
   const t=start+(end-start)*i/bays
   if(vehicle!==p||t<ga-.47||t>gb+.47)ts.push(t)
  }
  if(vehicle===p)ts.push(ga,(ga+gb)/2,gb)
  ts.push(end);ts.sort((x,y)=>x-y)
  if(detail)post(e,start,start>0||e===front)
  for(const r of ts){
   if(r-l<.001)continue
   const span=r-l,mid=(r+l)*.5,A=e.at(l),B=e.at(r)
   const y=height(...A),z=height(...B)
   const gate=p===vehicle&&mid>ga&&mid<gb
   const angle=Math.atan2(z-y,span),len=Math.hypot(span,z-y)
   const mat=gate?'metal':s.fence==='iron'?'paintedIron':s.fence,color=gate?0xc6b6a0:s.panel
   const hh=gate?top+.098:top
   function strip(lo,hi,k,tone,offset=.046){
    for(const sign of [-1,1]){
     const a=e.at(l,sign*offset),b=e.at(r,sign*offset)
     const pts=[vt(a,y+lo,l,lo,.52),vt(b,z+lo,r,lo,.52),vt(b,z+hi,r,hi),vt(a,y+hi,l,hi)]
     face(k,tone,sign>0?pts:pts.reverse())
    }
   }
   strip(detail&&!gate?.162:-.15,hh,mat,color)
   if(detail){
    if(!gate)strip(-.19,.175,'stone',0xa39986,.075)
    board(kit,e,mid,(y+z)*.5+hh,0,len+.035,.065,.148,'plain',paint,0,angle)
    if(gate){
     for(const rel of [.125,hh-.24])
      board(kit,e,mid,(y+z)*.5+rel,0,len-.02,.078,.131,'plain',paint,0,angle)
     const x=Math.abs(l-ga)<.01?r-.126:l+.126
     board(kit,e,x,height(...e.at(x))+.94,.081,.091,.31,.069,'brass',0x937953)
    }else if(mat==='wood'&&e===front){
     // Raised battens break the flat line at eye level.
     const count=Math.ceil(len/.284)
     for(let i=1;i<count;i++){
      const t=i/count,u=l+span*t
      pane(face,e,u,y+(z-y)*t+.172,.051,.014,hh-.19,'plain',0x31291d)
     }
    }
    const heavy=vehicle===p&&(r===ga||r===gb)||r===end&&end<e.l
    if(r<end||end<e.l)post(e,r,heavy||e===front&&!gate)
   }
   l=r
  }
 }
 if(!detail)return
 if(s.fence==='wood'&&jambs.length===2&&dist(...jambs)<2.2){
  const x=front.along(c),y=height(...c)+Math.max(2.17,top+.34)
  for(const side of [-1,1]){
   const t=x+side*1.04
   board(kit,front,t,y-.42,0,.143,.84,.143,'wood',paint)
   board(kit,front,x,y,.18*side,2.84,.133,.482,'roof',s.roof,side*.41)
  }
  board(kit,front,x,y-.14,0,2.72,.16,.19,'wood',paint)
 }
 if(jambs.length){
  const [a,b]=jambs[0],t=front.along([a,b]),y=height(a,b)
  board(kit,front,t,y+1.22,.27,.316,.25,.12,'metal',0x9da69a)
  board(kit,front,t,y+1.372,.3,.352,.044,.164,'plain',paint,.28)
  pane(face,front,t,y+1.256,.335,.201,.021,'plain',0x24231e)
  board(kit,front,t,y+1.18,.335,.038,.051,.024,'brass',0xb4a175)
 }
}

function garden(kit,face,en,body,s,detail){
 const {lot,c}=en,{door,loop}=body,r=s.rand
 if(!c||lot.length<3)return
 const M=kit.m
 if(!M.gardenLeaf)M.gardenLeaf=new T.MeshLambertMaterial({map:M.branches,alphaTest:.4,side:T.DoubleSide})
 function spray([x,z],y,w,h,yaw,tilt,tone,atlas=1){
  const d=Math.cos(yaw),f=Math.sin(yaw),dx=w*d*.5,dz=w*f*.5
  const a=x-f*tilt,b=z+d*tilt,u=(atlas%2)*.5+.009,v=atlas<2?.509:.009
  face('gardenLeaf',tone,[
   [x-dx,y,z-dz,u,v,.45],[x+dx,y,z+dz,u+.482,v,.45],
   [a+dx*.92,y+h,b+dz*.92,u+.482,v+.481],[a-dx*.92,y+h,b-dz*.92,u,v+.481]])
 }
 function bush(p,w,h,color,n=5,atlas=3){
  const y=height(...p),a=r()*Math.PI
  for(let i=0;i<n;i++){
   const phi=a+i*2.43
   spray(p,y-.082,w*(.69+r()*.5),h*(.72+r()*.47),phi,w*(.08+r()*.45),color,atlas)
  }
 }
 function orchard(p,scale){
  const y=height(...p),o=V(p[0],y-.16,p[1]),a=V(o.x+.14,y+scale*1.68,o.z+.088)
  const shade=choose([0xc5ca7e,0xabb571,0xb1bd88,0x96b187,0xc6b579],r)
  kit.rod(o,a,.135*scale,'pine',0x918674,.084*scale,5)
  for(let i=0;i<4;i++){
   const phi=i*2.398+1.44,dx=Math.sin(phi),dz=Math.cos(phi)
   const q=V(a.x+dx*scale*(i===3?.25:.89),a.y+scale*(i===3?1.55:.58+r()*.54),a.z+dz*scale*(i===3?.25:.89))
   if(detail)kit.rod(a,q,.081*scale,'pine',0x948473,.029*scale,4)
   const count=detail?8:3
   for(let j=0;j<count;j++){
    const angle=phi+2.4*j
    spray([q.x,q.z],q.y-.51*scale,scale*(1.52+r()*.84),scale*(1.19+r()*.82),angle,scale*(.32+r()*.95),shade,1)
   }
  }
 }
 const walk=door?.clear&&door.space>1.6
 function patch(p,q,w,k,color,h){
  const u=[q[0]-p[0],q[1]-p[1]],d=dist(p,q)
  const v=[-u[1]/d,u[0]/d],n=Math.ceil(d/.82)
  function pair(t){
   const a=shift(lerp(p,q,t),v,-w/2),b=shift(lerp(p,q,t),v,w/2)
   return [vt(a,height(...a)+h,t*d,0),vt(b,height(...b)+h,t*d,w)]
  }
  let left=pair(0)
  for(let i=1;i<=n;i++){
   const right=pair(i/n)
   face(k,color,[left[0],left[1],right[1],right[0]])
   left=right
  }
 }
 if(walk&&detail){
  const end=lerp(door.bend,door.p,1-.06/door.space)
  if(door.bend!==c)patch(c,shift(door.bend,en.front.v,-.26),1.28,'paver',0xc7bc9f,.031)
  patch(door.bend,end,1.28,'paver',0xc7bc9f,.037)
 }
 const min=[0,1].map(i=>Math.min(...lot.map(e=>e.a[i])))
 const max=[0,1].map(i=>Math.max(...lot.map(e=>e.a[i])))
 const taken=[]
 const clear=(p,d)=>{
  if(!inside(p,lot)||inside(p,loop)||dist(p,c)<2+d)return false
  if(lot.some(e=>setback(p,e)<d*.6)||loop.some(e=>setback(p,e)<d+.26))return false
  if(taken.some(([q,radius])=>dist(q,p)<radius+d))return false
  if(walk){
   const a=door.bend,u=[door.p[0]-a[0],door.p[1]-a[1]]
   if(dist(p,lerp(a,door.p,clamp((dot(p,u)-dot(a,u))/door.space**2)))<d+.67)return false
  }
  return true
 }
 const points=[]
 // Select all positions before varying the mesh detail, keeping trees at the
 // same locations when switching between low and high detail cells.
 for(let i=0;i<56&&points.length<13;i++){
  const p=[min[0]+(max[0]-min[0])*r(),min[1]+(max[1]-min[1])*r()]
  const d=i<22?2.18:.82
  if(!clear(p,d))continue
  points.push(p);taken.push([p,d])
 }
 const scales=[.77+.48*r(),.77+.48*r(),.77+.48*r()]
 for(let i=0;i<points.length;i++){
  const p=points[i],d=taken[i][1]
  if(i<3&&d>2)orchard(p,scales[i])
  else if(detail&&d>2&&i===3){
   const {u,v}=en.front
   for(let j=-1;j<=1;j++){
    const center=shift(p,v,j*.94)
    patch(shift(center,u,-1.41),shift(center,u,1.41),.78,'peat',0x735242,.061)
    for(let k=-2;k<=2;k++)bush(shift(center,u,k*.51),.37,.22+.22*r(),0x9caa66,3)
   }
  }else if(detail&&(i!==points.length-1||points.length<=7))bush(p,.8+r()*.99,.73+r()*1.01,choose([0xa6ad6f,0xb7a671,0x9ba767],r),7)
 }
 if(!detail)return
 // Untended borders along the house and a weathered timber seat in the shade.
 for(const e of loop){
  if(e.l<3)continue
  const n=Math.min(8,Math.ceil(e.l/1.48))
  for(let i=0;i<n;i++){
   const t=(i+r())*e.l/n,p=e.at(t,.33+r()*.56)
   if(door&&dist(p,door.p)<1.63||!inside(p,lot)||inside(p,loop))continue
   bush(p,.82+r()*.62,.34+r()*.53,0xb3a476,4,r()<.53?2:3)
  }
 }
 if(points.length>7){
  const p=points[points.length-1],e=en.front,y=height(...p)
  const seat=(u,dy,v,w,h,d,k,col,tilt=0)=>{
   const [x,z]=shift(shift(p,e.u,u),e.v,v)
   kit.box(x,y+dy,z,w,h,d,k,col,e.yaw,tilt)
  }
  for(const side of [-1,1]){
   seat(side*.48,.17,0,.103,.49,.39,'wood',0x806b55)
   seat(side*.48,.632,.18,.071,.62,.07,'plain',0x5b5345,.13)
   seat(0,.439,side*.108,1.33,.061,.201,'wood',0x987959)
  }
  seat(0,.832,.194,1.33,.187,.042,'wood',0xa68866,.13)
 }
 for(const {e,s:start,f:end} of en.panels){
  const n=Math.min(12,Math.ceil((end-start)/2.4))
  for(let i=0;i<n;i++){
   const t=start+(end-start)*(i+r())/n,p=e.at(t,-.28)
   if(dist(p,c)<1.11||!inside(p,lot)||inside(p,loop))continue
   bush(p,.51+r()*.73,.36+r()*.54,0xad995b,3,2)
   const verge=e.at(t,.281)
   if(dist(verge,c)>1.46){
    bush(verge,.42+r()*.72,.31+r()*.63,0xb6a56b,4,2)
    if(e===en.front&&r()<.29)bush(verge,.71+r()*.41,.64+r()*.82,0x96ab73,6)
   }
  }
 }
}

export function drawHomestead(kit,house,detail=false){
 if(!house.ring||house.ring.length<3)return
 const s=style(house),en=enclosure(house),face=surface(kit)
 const body=shell(kit,face,house,en,s,detail)
 if(!body||!en.panels.length)return
 fences(kit,face,en,s,detail)
 garden(kit,face,en,body,s,detail)
}
