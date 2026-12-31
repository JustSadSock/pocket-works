import * as T from './three.js'
import {height,fenceX} from './terrain.js'
import {yards,west} from './street.js'
import {box,segment} from './physics.js'
import {PI,V,rng} from './materials.js'

// The buildings and drive entries use the street survey. Yard fittings,
// boundaries behind the frontage and story details are interpretations.
const east=z=>[fenceX(z),z], left=z=>[west(z),z]
const boundaries=[
 ['home','cedar',east(-17.5),[13.34,-17.9],[13.34,-15.82]],
 ['rear','cedar',east(13.93),[15.7,14.18],[15.95,8.95]],
 ['mill','zinc',left(12.34),[-13.45,11.52],[-20,11.89],[-20.61,26.45],[-12.18,27.65],left(27.28)],
 ['garden','reed',east(33.11),[18.66,32.62],[35.95,34.44],[36.34,38.75]],
 ['hedge','reed',east(50.81),[15.63,51.54],[30.63,56.44],[35.16,54.72]],
 ['pine','cedar',east(-46.96),[19.2,-46.27],[27.4,-46.66],[27.71,-43.64]],
 ['grove','cedar',east(-31.1),[16.97,-30.66],[25.87,-31.19]],
 ['well','zinc',left(-47.78),[-11.73,-47.48],[-23.5,-48.38],[-24.46,-32.84]],
 ['spring','zinc',left(-35.18),[-9.14,-34.35]],
 ['shed','reed',left(84.1),[-15,83.02],[-21,83.49],[-21.62,99.01],[-8.52,100.64],left(101.68)]
]
const special=[
 ['logs',8.69,11.71,3.03,.97,.01],
 ['logs',-16.77,22.6,1.21,4.1,-.12],['logs',19.32,-44.73,3.52,1.19,.068],
 ['logs',-15.64,90.12,1.11,4.12,.09],['water',-17.34,-42.63,1.62,1.84,.15],
 ['barrel',-8.07,15.36,.71,.71,0],['barrel',12.23,42.5,.71,.71,0],
 ['barrel',-15.65,-39.48,.61,.61,0],['barrel',20.73,-37.39,.63,.63,0],
 ['apple',18.23,37.39,.24,.24,0],['apple',22.84,39.24,.26,.26,0],['apple',22.17,44.33,.24,.24,0],
 ['apple',-16.19,95.92,.23,.23,0],['apple',15.17,-35.81,.27,.27,0],
 ['planter',13.62,35.94,2.07,.71,-.058],['planter',14.39,41.14,.74,2.12,-.058],
 ['planter',10.32,38.04,2.11,.73,-.058],['planter',-19.06,-40.87,.71,2.13,.088]
]
const table=(a,b,w)=>({x:b?(a.x+b.x)/2:a.x,y:a.y,z:a.z,w})
const tables=[
 table(yards.home.loot,yards.home.reserve,2.42),
 table(yards.mill.loot,yards.pine.keySpot,2.46),
 table(yards.garden.loot,yards.well.keySpot,2.38),
 table(yards.pine.loot,null,1.71),table(yards.well.loot,null,1.53),table(yards.shed.loot,null,2.04)
]
const boxes=['mill','garden','pine','well','shed'].map(id=>yards[id].reserve)
const keyCases=['home','garden','shed'].map(id=>yards[id].keySpot)

export function yardPlan(panel,add,walk){
 for(const [name,style,...points] of boundaries){
  for(let j=1;j<points.length;j++){
   const [a,b]=points[j-1],[c,d]=points[j],n=Math.ceil(Math.hypot(a-c,b-d)/3.54)
   const at=i=>[a+(c-a)*i/n,b+(d-b)*i/n]
   for(let i=0;i<n;i++){
    const metal=style==='zinc',h=metal?1.87:style==='reed'?1.48:1.81
    const s=segment(at(i),at(i+1),.127,{style,partition:true,material:metal?'metal':'wood'})
    s.hi=height(s.x,s.z)+h
    panel(s,s.material,metal?110:style==='reed'?52:76,'yard_'+name+'_'+j+'_'+i)
   }
  }
 }
 for(const {x,y,z,w} of tables)add(box(x,z,w,.815,0,{hi:y}))
 for(const {x,y,z} of walk?boxes:[...boxes,...keyCases])add(box(x,z,.673,.594,0,{hi:y}))
 for(const [type,x,z,w,d,a] of special)add(box(x,z,w,d,a,{hi:height(x,z)+(type==='water'?2.51:type==='barrel'?.92:type==='planter'?.32:1.51)}))
 for(const x of [-11.52,-8.68])add(box(x,15.81,.121,.12))
 add(box(-10.1,15.807,2.89,.115,0,{hi:height(-10.1,15.81)+2.24}))
}

const bole=0x735844,ash=0xac9372,grain=0xb69b76,steel=0x595b57,glaze=0x638289

// Author the fittings relative to the same datum as the pickups. Worktops
// stay level while legs and the transition over each threshold follow grade.
function fixture(k,x,y,z,angle=0){
 const c=Math.cos(angle),s=Math.sin(angle)
 const at=(u,h,v)=>V(x+c*u+s*v,y+h,z-s*u+c*v)
 const part=(u,t,v,w,h,d,mat='wood',color=grain,yaw=0,rx=0,rz=0)=>{
  const p=at(u,t,v)
  k.box(p.x,p.y,p.z,w,h,d,mat,color,angle+yaw,rx,rz)
 }
 const post=(u,v,h,w,d=w,col=bole)=>{
  const p=at(u,0,v),base=height(p.x,p.z)-y-.124
  part(u,(base+h)/2,v,w,h-base,d,'wood',col)
 }
 return {part,at,post}
}

function worktop(k,{x,y,z,w},i){
 const {part,post}=fixture(k,x,y,z)
 const paint=[0xc0a17d,0x746458,0x86a184,0x995d49,0x6d9599,0xb49a7d][i]
 for(const s of [-1,1]){
  for(const sign of [-1,1])post((w/2-.19)*s,.29*sign,-.04,.095,.091,paint)
  for(const t of [-.14,-.524])part(s*(w/2-.19),t,0,.065,.121,.737,'wood',paint)
  part(0,-.12,.32*s,w-.213,.119,.057,'wood',paint)
 }
 for(let j=0;j<5;j++)part(0,-.032,(j-2)*.158,w,.064,.155,'wood',j%2?grain:paint)
  if(i===1||i===5){
  // Vise, worn lower shelf and the enamelled carcass of a drawer.
  for(const t of [-1,0,1])part(0,-.49,t*.143,w-.26,.051,.135,'wood',ash)
  part(0,-.233,0,w-.58,.163,.712,'wood',grain)
  for(let j=-1;j<2;j++){
   part(j*.561,-.246,.356,.543,.144,.044,'wood',paint)
   part(j*.561,-.23,.405,.132,.036,.059,'brass',0x99845c)
  }
  part(-w/2+.21,.071,.285,.16,.142,.249,'iron',glaze)
  for(const s of [-1,1])part(-w/2+.21,.152,.285+s*.083,.199,.108,.052,'plain',steel)
 }
}
function crate(k,{x,y,z},key=false){
 const {part}=fixture(k,x,y,z),h=y-height(x,z)+.035
 const stripe=key?0xc59645:0x5c705f
 part(0,-h*.5-.025,0,.637,h,.55,'wood',0x776452)
 for(let j=-2;j<=2;j++)part(j*.13,-.031,0,.127,.062,.581,'wood',key?0x988168:grain)
 for(const s of [-1,1]){
  part(s*.234,-h*.5,0,.046,h,.598,'iron',0x746757)
  for(const v of [-.1,.1-h])part(0,v,s*.277,.667,.074,.048,'wood',ash)
  part(0,-.148,s*.284,.229,.069,.06,'brass',steel)
  if(key)part(0,-.313,s*.28,.629,.12,.011,'plain',stripe)
 }
}
function pallet(k,{x,y,z}){
 const {part,post}=fixture(k,x,y,z)
 for(const s of [-1,1])post(s*.563,0,-.032,.086,.643)
 for(let j=-2;j<=2;j++)part(0,-.022,j*.151,1.59,.044,.129,'wood',j%2?ash:grain)
}

function woodpile(k,x,z,w,d,a,r,low){
 const l=Math.max(w,d),n=Math.max(7,Math.floor(l/.21))
 const angle=a+(d>w?PI*.5:0),y=height(x,z)
 const {part,post,at}=fixture(k,x,y,z,angle)
 for(const s of [-1,1]){
  for(const v of [-1,1])post((l*.5-.064)*s,v*.366,1.48,.096,.108)
  part(0,.107,s*.263,l+.04,.157,.108,'wood',ash)
  part(0,1.498,s*.226,l+.15,.072,.554,'iron',0x795e49,0,s*.39)
 }
 part(0,.783,0,l-.18,1.217,.664,'wood',0x765537)
 const N=low?5:6
 for(let j=0;j<N;j++)for(let i=0;i<n-1-(j%2);i++){
  const u=(i-(n-2-(j%2))/2)*(l-.11)/n,t=.284+j*(1.034/(N-1))
  const radius=.085+r()*.037
  const v=.365+r()*.083,dy=.015*r()
  k.rod(at(u,t,-v),at(u,t+dy,v),radius,'pine',0xb19579,radius*.95,7)
  for(const sign of [-1,1]){
   const h=sign<0?t:t+dy
   k.rod(at(u,h,v*sign),at(u,h,(v+.006)*sign),radius*.846,'wood',r()>.5?0xe6cb94:0xbfa876,radius*.82,7)
  }
 }
}

function barrel(k,x,z,w){
 const v=height(x,z),pt=t=>V(x,v+t,z),rad=w*.47
 k.rod(pt(-.06),pt(.93),rad,'iron',0x57727b,rad,13)
 for(const l of [.12,.38,.66,.916])k.rod(pt(l),pt(l+.042),rad+.014,'brass',steel,rad+.014,13)
 k.rod(pt(.941),pt(.945),rad-.018,'plain',0x323f41,rad-.018,14)
}

function well(k,x,z,a){
 const {part,post,at}=fixture(k,x,height(x,z),z,a)
 const wedge=PI/6
 for(let row=0;row<6;row++)for(let i=0;i<12;i++){
  const t=(i+.5*(row%2))*wedge
  part(.673*Math.sin(t),-.079+.176*row,.673*Math.cos(t),.363,.174,.208,'cobble',i%3?0xd4c9b7:0xb8afa1,t)
 }
 k.rod(at(0,.08,0),at(0,.115,0),.59,'plain',0x151e1b,.59,16)
 for(const s of [-1,1]){
  post(.759*s,0,2.65,.16)
  part(0,2.29,s*.451,2.26,.085,1.215,'roof',0xa86b49,0,s*.677)
  part(0,1.925,s*.901,2.32,.127,.12,'wood',ash)
  for(const j of [-1,1])part(1.04*j,2.241,s*.44,.081,.092,1.184,'wood',0x8d6a46,0,s*.677)
  part(.76*s,2.04,0,.16,.121,1.816)
  part(0,.883,.545*s,1.355,.075,.356,'wood',ash)
 }
 k.rod(at(-1,1.421,0),at(.98,1.421,0),.125,'oak',grain)
 for(let i=-8;i<8;i++)k.rod(at(i*.028,1.421,0),at(i*.028+.027,1.421,0),.163,'plain',0x988061,.163,10)
 k.rod(at(.173,1.42,.149),at(.173,.111,.149),.012,'plain',grain)
 k.rod(at(.994,1.42,0),at(.994,1.118,.197),.029,'brass',steel)
 k.rod(at(.994,1.118,.197),at(1.217,1.118,.197),.043,'wood',ash)
 k.rod(at(.387,.923,.544),at(.387,1.198,.544),.103,'iron',glaze,.161,12)
 k.rod(at(.387,1.199,.544),at(.387,1.206,.544),.146,'plain',0x384542,.146,12)
}

function fruitTrees(k,trees,r,low){
 // Forked orchard crowns with spray silhouettes from the shared leaf atlas.
 const p=[],uv=[],colors=[],indices=[]
 function tuft(pt,a,h,w,lift,tint,bed=false){
  const n=p.length/3,dx=Math.cos(a),dz=Math.sin(a)
  for(const [u,v] of [[-1,0],[1,0],[-1,1],[1,1]]){
   p.push(pt.x+dx*h*v-dz*w*u,pt.y+v*lift+u*(bed?.025:.11),pt.z+dz*h*v+dx*w*u)
   uv.push(u<0?.513:.985,(v?.988:.512)-(bed?.5:0))
   colors.push(tint*.73,tint,tint*.56)
  }
  indices.push(n,n+1,n+2,n+1,n+3,n+2)
 }
 for(const [type,x,z,w,d,a] of special)if(type==='planter'){
  const {at}=fixture(k,x,height(x,z),z,a+(d>w?PI/2:0))
  for(let i=0;i<5;i++){
   const pt=at((i-2)*.373,.268,r()*.154-.073)
   for(let j=0;j<6;j++)tuft(pt,j*2.39,.07+r()*.153,.154+r()*.079,.146+r()*.243,.43+r()*.37,true)
  }
 }
 for(const [,x,z] of trees){
  const y=height(x,z),trunk=V(x+.13,y+1.18,z+.11)
  k.rod(V(x,y-.2,z),trunk,.14,'birch',0xc9c0ab,.104)
  const count=low?5:8
  for(let i=0;i<count;i++){
   const a=i*2.39+r()*.33,l=1.12+r()*.59
   const at=(s,u,t)=>V(trunk.x+Math.cos(a)*s+Math.sin(a)*t,trunk.y+u,trunk.z+Math.sin(a)*s-Math.cos(a)*t)
   const tip=at(l,.86+r()*1.12,.1),elbow=at(l*.46,.76+r()*.31,-.1)
   k.rod(trunk,elbow,.075,'birch',0x84795e,.046)
   k.rod(elbow,tip,.049,'birch',0x84795e,.019)
   for(let n=0;n<7;n++)tuft(n<2?elbow:tip,a+n*1.63,.65+r()*.66,.43+r()*.23,r()*.98-.23,.47+r()*.31)
   if(!low&&i%2===0){
    const stem=tip.clone().add(V(.01,-.052,.04))
    k.rod(tip,stem,.008,'wood',ash)
    const fruit=stem.clone().add(V(0,-.051,0))
    k.rod(stem,fruit,.025,'plain',0xa04930,.049,7)
    k.rod(fruit,fruit.clone().add(V(0,-.038,0)),.049,'plain',0x903628,.023,7)
   }
  }
 }
 const geo=new T.BufferGeometry()
 for(const [field,array,size] of [['position',p,3],['uv',uv,2],['color',colors,3]])geo.setAttribute(field,new T.Float32BufferAttribute(array,size))
 geo.setIndex(indices);geo.computeVertexNormals()
 const mesh=new T.Mesh(geo,new T.MeshLambertMaterial({map:k.m.branches,side:T.DoubleSide,alphaTest:.414,vertexColors:true}))
 mesh.castShadow=!low;mesh.receiveShadow=true;k.root.add(mesh)
}

function paths(k,r){
 // Narrow pavers and interrupted stone courses link each apron to the
 // work area. Fit each individual slab to the grade at its four corners.
 function lay(x0,z0,x1,z1,w,step,material,color){
  const path=segment([x0,z0],[x1,z1],w)
  const count=Math.ceil(path.w/step),span=path.w/count
  const dx=path.cos,dz=-path.sin
  const ground=(x,z,t,v)=>height(x+dx*t-dz*v,z+dz*t+dx*v)
  for(let i=0;i<count;i++){
   const u=(i+.5)*span,v=(r()-.5)*.043,x=x0+dx*u-dz*v,z=z0+dz*u+dx*v
   const roll=Math.atan((ground(x,z,span*.5,0)-ground(x,z,-span*.5,0))/span)
   const pitch=Math.atan((ground(x,z,0,-w*.5)-ground(x,z,0,w*.5))/w)
    k.box(x,height(x,z)-.061,z,span-.012-r()*.04,.262,w-r()*.064,material,color,path.yaw+(r()-.5)*.019,pitch,roll)
  }
 }
 for(const [key,reach,width,step,material,tint] of [
  ['mill',7.73,1.48,.73,'stone',0xb1aaa0],
  ['garden',11.81,1.31,1.33,'paver',0xcebeab],
  ['pine',6.89,1.51,1.68,'paver',0xc7c2b4],
  ['well',5.41,1.1,.583,'stone',0xbcb19c],
  ['shed',4.81,.83,.616,'stone',0xb3aa9a]
 ]){
  const {x,z,side}=yards[key]
  lay(x+.16*side,z,x+reach*side,z+(key==='mill'?.52:key==='garden'?-1.21:0),width,step,material,tint)
 }
 lay(16.34,38.75,31.37,45.12,.87,1.14,'paver',0xbeb6a9)
 lay(31.41,45.17,35.01,47,1.72,1.08,'stone',0xc9bfb4)
 lay(12.14,-40.24,16.83,-40.3,1.25,1.39,'paver',0xccc3ac)
 lay(16.83,-40.3,23.19,-36.05,1.25,1.39,'paver',0xccc3ac)
}

export function dressYards(k,walk,low){
 const r=rng(48296)
 paths(k,r)
 tables.forEach((b,i)=>worktop(k,b,i))
 boxes.forEach(b=>crate(k,b))
 if(!walk)keyCases.forEach(b=>crate(k,b,true))
 for(const {timber} of Object.values(yards))pallet(k,timber)
 for(const [type,x,z,w,d,a] of special){
  if(type==='water')well(k,x,z,a)
  if(type==='logs')woodpile(k,x,z,w,d,a,r,low)
  if(type==='barrel')barrel(k,x,z,w)
  if(type==='planter')planter(k,x,z,w,d,a)
 }
 joinery(k)
 if(!low)yardDetails(k,r)
 fruitTrees(k,special.filter(([type])=>type==='apple'),r,low)
}

// Keep core routes free of high understory, without clearing actual CHM trees.
// Coordinates are local play-space extents, not cadastral boundaries.
const clearings=[
 [2.75,4.28,1.47,3.05],[-3.14,-1.97,8.71,12.3],[-3.95,-2.17,39.21,40.83],
 [6.51,10.58,8.05,12.62],[-14.75,-4.65,14.86,22.84],
 [5.32,17.5,35.62,43.72],[6.3,14.52,-44.96,-38.12],
 [-19.68,-8.75,-45.78,-37.72],[-14.35,-4.91,91.45,96.57]
]
export function yardClear(x,z,pad=.2){
 if(x< -22||x>37||z< -48||z>99)return false
 for(const [l,r,a,b] of clearings)if(x>=l-pad&&x<=r+pad&&z>=a-pad&&z<=b+pad)return true
 if(x>13&&x<24&&Math.abs(z+40.30-Math.max(0,x-16.83)*.67)<1.22+pad)return true
 if(x>16&&x<35&&Math.abs(z-38.75-(x-16.34)*.43)<1.13+pad)return true
 return false
}

function planter(k,x,z,w,d,a){
 const {part}=fixture(k,x,height(x,z),z,a+(d>w?PI/2:0))
 for(const end of [-1,1]){
  part(0,.10,end*.332,2.11,.408,.059,'wood',ash)
  part(end*1.007,.10,0,.072,.408,.707,'wood',grain)
 }
 part(0,.17,0,2,.238,.62,'peat',0x786044)
}
function joinery(k){
 const {part,post,at}=fixture(k,-10.1,height(-10.1,15.805),15.805)
 for(const s of [-1,1]){
  post(1.42*s,0,2.33,.121)
  part(1.41*s,2.33,.38,.115,.124,2.16,'wood',ash,0,-.231)
  k.rod(at(s*1.42,1.66,0),at(s*1.42,2.388,.89),.072,'wood',ash,.072,4)
 }
 part(0,2.36,.335,3.21,.09,2.23,'iron',0x737268,0,-.231)
 part(0,2.54,1.4,3.23,.147,.105,'wood',grain)
 for(let j=0;j<11;j++)part(0,.175+j*.178,0,2.786,.173,.074,'wood',j%3===0?ash:grain)
 for(const t of [1.21,1.68])part(0,t,.066,2.68,.042,.048,'brass',steel)
 // Three empty wrench clips beside two remaining tools and an enamel tin.
 for(let i=0;i<5;i++){
  const u=-1.072+i*.213
  k.rod(at(u,1.687,.083),at(u,1.687,.161),.016,'brass',0x95866e)
  if(i===1||i===4){
   k.rod(at(u,1.37,.126),at(u,1.68,.126),.018,'plain',0x9faaa2)
   for(const t of [1.37,1.68])k.rod(at(u,t,.106),at(u,t,.147),.045,'brass',0xabaca6)
  }
 }
 part(.77,1.23,.185,1.03,.04,.298,'wood',ash)
 for(let j=0;j<4;j++){
  const u=.487+j*.172,h=1.392+.105*(j%2)
  k.rod(at(u,1.25,.183),at(u,h,.183),.062,'plain',j%2?0x7c3f2b:0x759b98)
  k.rod(at(u,h,.183),at(u,h+.022,.183),.068,'brass',steel)
 }
}

function yardDetails(k,r){
 // Sun-bleached line with two abandoned kitchen towels over the pump yard.
 const pole=(x,z)=>{
  const y=height(x,z)
  k.rod(V(x,y-.07,z),V(x,y+2.16,z),.038,'iron',steel)
  return V(x,y+2.107,z)
 }
 const a=pole(-21.16,-45.71),b=pole(-21.13,-37.68)
 const line=t=>{const q=a.clone().lerp(b,t);q.y-=.65*t*(1-t);return q}
 for(let j=0;j<16;j++)k.rod(line(j/16),line((j+1)/16),.007,'plain',0xd8c79b,.007,4)
 for(const u of [.41,.69]){
  const c=line(u)
  for(let i=0;i<12;i++){
   const x=c.x+.031*Math.sin(i*1.4),z=c.z+i*.062-.34,off=.044*r()
   k.box(x,c.y-.311+off,z,.016,.675,.076,'plain',u<.5?0x98aaa3:0xbeb197,Math.cos(i*1.4)*.44)
   k.box(x+.011,c.y-.59+off,z,.016,.037,.076,'plain',0x7f4e46,Math.cos(i*1.4)*.44)
  }
  for(const v of [-.31,.31])k.box(c.x,c.y+.012,c.z+v,.027,.099,.029,'wood',ash)
 }
 // Terracotta pots tucked beneath the masonry and outbuilding eaves.
 for(const [x,z] of [[9.65,7.46],[13.74,42.18],[13.21,42.26],[10.91,-44.09],[11.72,-44.05],[-12.33,15.92]]){
  const y=height(x,z),h=.235+r()*.147,top=y+h
  k.rod(V(x,y-.09,z),V(x,top,z),.145,'plain',0x8d4934,.231,10)
  k.rod(V(x,top-.066,z),V(x,top+.01,z),.247,'plain',0xb05c40,.247,10)
  k.rod(V(x,top+.01,z),V(x,top+.022,z),.219,'peat',0x64472e,.219,10)
  for(let j=0;j<7;j++){
   const p=j*2.39
   k.rod(V(x,top+.017,z),V(x+.21*Math.cos(p),top+.073+r()*.23,z+.21*Math.sin(p)),.012,'plain',j%2?0x5f7438:0x849356,.052,4)
  }
 }
}
