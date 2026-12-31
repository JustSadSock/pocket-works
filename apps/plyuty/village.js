import * as T from './three.js'
import {height} from './terrain.js'
import {habitat,pavement,shoreline,stage} from './district.js'
import {homes,streams} from './village-data.js'
import {grove} from './groves.js'
import {drawHomestead} from './homesteads.js'
import {rails,spans} from './perimeter.js'
import {landmarks} from './places.js'
import {Kit,V} from './materials.js'
import {canopy} from './landforms.js'

const size=128
function surface(m){
 const soil=m.grass.clone()
 soil.onBeforeCompile=s=>{
  s.uniforms.aggregate={value:m.road.map}
  s.uniforms.loam={value:m.peat.map}
  s.uniforms.chalk={value:m.stone.map}
  s.uniforms.grit={value:m.road.normalMap}
  s.vertexShader='attribute vec4 verge; varying vec4 trail;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntrail=verge;')
  s.fragmentShader='uniform sampler2D aggregate,loam,chalk,grit; varying vec4 trail;\n'+s.fragmentShader.replace('#include <map_fragment>',`
   vec2 p=vMapUv;
   vec3 moss=texture2D(map,p).rgb;
   vec3 leaf=texture2D(loam,p*1.31).rgb;
   vec3 gravel=texture2D(chalk,p*2.5).rgb;
   vec3 chip=texture2D(aggregate,p*2.04).rgb;
   float stain=texture2D(loam,p*.201).r;
   float grain=clamp(dot(chip,vec3(.62,1.02,.31)),0.,.8);
   float margin=trail.x+.72*(grain-.24)+.6*(stain-.14)+.025*sin(p.x*15.+p.y*6.);
   float shoulder=1.-smoothstep(.0,1.32+stain*2.,margin);
   float shade=clamp(trail.w+stain*.9+leaf.r-.22,0.,1.);
   vec3 turf=mix(moss*vec3(.49,1.03,.56),leaf*vec3(.66,.79,.52),shade*.8)*(.74+stain*1.5);
   vec3 sand=mix(vec3(.245,.168,.091)*(.62+grain+stain),gravel*vec3(.56,.45,.29),.39);
   vec3 tar=(.046+dot(chip,vec3(.19,.34,.06))+stain*.062)*vec3(.71,.81,1.);
   vec2 cracks=mat2(1.4,.18,-.16,.7)*p+chip.rg*.24;
   float cracksA=abs(fract(cracks.x*.63+sin(cracks.y*1.1)*.042)-.5);
   float cracksB=abs(fract(cracks.y*.43+cos(cracks.x)*.12)-.5);
   float wear=1.-smoothstep(.008,.025,min(cracksA,cracksB));
   tar*=.82+grain*.56-.31*wear*smoothstep(.09,.28,stain);
   tar=mix(tar,sand,.52*smoothstep(-.25,.06,margin));
   float rut=1.-smoothstep(.11,.35,abs(margin+.56));
   tar*=.94+.092*rut;
   vec3 path=mix(sand,turf,trail.z*.65*smoothstep(.65,1.36,-margin));
   path*=.82-.23*rut;
   vec3 road=mix(path,tar,trail.y);
   float paved=1.-smoothstep(-.06,.06,margin);
   diffuseColor.rgb*=mix(mix(turf,sand,.52*shoulder),road,paved);
  `).replace('#include <normal_fragment_maps>',`
   #ifdef USE_NORMALMAP_TANGENTSPACE
    vec3 nTex=texture2D(normalMap,vNormalMapUv).xyz;
    vec3 rTex=texture2D(grit,vNormalMapUv*2.04).xyz;
    vec3 fine=mix(nTex,rTex,.93*shoulder)*2.-1.;
    fine.xy*=mix(.61,.37,shoulder);
    normal=normalize(tbn*fine);
   #endif`)
 }
 return soil
}

// Adjacent tiles use identical samples and spacing even when their LOD
// differs. A signed distance to the road edge blends surfaces at junctions.
function terrain(group,cell,soil){
 const n=96,g=new T.PlaneGeometry(size,size,n,n),{position:p,uv}=g.attributes
 const trail=new Float32Array(p.count*4)
 let i=0
 for(let j=0;j<=n;j++)for(let k=0;k<=n;k++){
  const x=cell.x+size*k/n,z=cell.z+size*j/n
  const road=pavement(x,z),bank=shoreline(x,z),h=height(x,z,bank,road)
  p.setXYZ(i,x,h-.072,z);uv.setXY(i,x/4.2,-z/4.2)
  trail[4*i]=road.d
  trail[4*i+1]=road.type===0?1:0
  trail[4*i+2]=road.type===2?1:0
  trail[4*i+3]=Math.min(1,Math.max(canopy(x,z)*.044,1-Math.abs(bank.d)/6))
  i++
 }
 g.setAttribute('verge',new T.BufferAttribute(trail,4))
 g.computeVertexNormals()
 const mesh=new T.Mesh(g,soil)
 mesh.receiveShadow=true;group.add(mesh)
}
function waters(scene,water){
 for(const {rim,id} of streams){
  const points=rim.map(([x,z])=>new T.Vector2(x,-z))
  const geo=new T.ShapeGeometry(new T.Shape(points))
  const {uv}=geo.attributes
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/168,uv.getY(i)/410)
  const lake=new T.Mesh(geo,water)
  lake.rotation.x=-Math.PI/2;lake.position.y=stage(id)
  scene.add(lake)
 }
}
function fixtures(k,poles,panels,detail){
 for(const {start:a,end:b,x,z,style} of panels){
  const from=height(...a),to=height(...b),y=(from+to)/2
  const w=Math.hypot(b[0]-a[0],b[1]-a[1]),angle=Math.atan2(a[1]-b[1],b[0]-a[0])
  const h=[1.85,1.67,1.77][style]+Math.abs(from-to)
  k.box(x,y+h/2-.18,z,w+.036,h+.18,.102,['lime','wood','iron'][style],[0xdcd2b9,0x815737,0x849586][style],angle)
  k.box(a[0],from+.83,a[1],.185,2.16,.18,style?'stone':'brick',0xe0d4c1,angle)
  if(detail){
   k.box(x,y+h-.071,z,w+.02,.06,.178,'brass',0x615345,angle)
   k.box(a[0],from+1.92,a[1],.24,.07,.24,'stone',0x9f8770,angle)
   if(style===1)for(let j=0;j<w-.07;j+=.136)k.box(a[0]+j*Math.cos(angle),y+h*.5-.13,a[1]-j*Math.sin(angle),.108,h,.123,'wood',0xac8467,angle)
  }
 }
 for(const {x,y,z,tx,tz,prev} of poles){
  k.rod(V(x,y-.33,z),V(x,y+7.46,z),.128,'stone',0xc9c0ab,.091,8)
  k.box(x,y+7.26,z,1.46,.068,.094,'brass',0x303233,Math.atan2(tx,tz))
  k.box(x,y+.62,z,.24,1.63,.24,'stone',0xb3a895)
  if(!prev)continue
  for(const dx of [-.6,0,.6]){
   const w=prev
   const at=t=>V(x+dx*tz+(w.x-x)*t,y+7.38+(w.y-y)*t-(3.6+dx)*t*(1-t),z-dx*tx+(w.z-z)*t)
   k.rod(at(0),at(0).add(V(0,-.17,0)),.052,'plain',0xd0c9ab)
   for(let i=0;i<7;i++)k.rod(at(i/7),at((i+1)/7),.014,'plain',0x201e18,.014,4)
  }
 }
}

function dispose(parent,group){
 parent.remove(group)
 group.traverse(obj=>{obj.geometry?.dispose();if(obj.isInstancedMesh)obj.dispose()})
}
const index=new Map()
function tile(x,z){
 const key=Math.floor(x/size)*4096+Math.floor(z/size)
 if(!index.has(key))index.set(key,{key,x:Math.floor(x/size)*size,z:Math.floor(z/size)*size,houses:[],poles:[],panels:[]})
 return index.get(key)
}
for(const h of homes){
 let x=0,z=0
 for(const p of h.ring){x+=p[0];z+=p[1]}
 tile(x/h.ring.length,z/h.ring.length).houses.push(h)
}
for(const p of spans)tile(p.x,p.z).poles.push(p)
for(const p of rails)tile(p.x,p.z).panels.push(p)
export function villageWorld(scene,m,water,low){
 const soil=surface(m),loaded=new Map()
 waters(scene,water)
 landmarks(scene,m)
 function build(cell,detail){
  const old=loaded.get(cell.key),ground=old?.ground||new T.Group()
  if(!old){terrain(ground,cell,soil);scene.add(ground)}
  else dispose(scene,old.layer)
  const layer=new T.Group(),kit=new Kit(layer,m)
  for(const home of cell.houses)drawHomestead(kit,home,detail)
  fixtures(kit,cell.poles,cell.panels,detail)
  kit.finish()
  grove(layer,m,cell,detail,habitat)
  scene.add(layer);loaded.set(cell.key,{cell,detail,layer,ground})
 }
 let lastX=Infinity,lastZ=Infinity
 const radius=low?168:191
 return p=>{
  if((p.x-lastX)**2+(p.z-lastZ)**2<4)return
  const pending=[]
  function distance(c){return Math.hypot(Math.max(0,Math.abs(c.x+64-p.x)-64),Math.max(0,Math.abs(c.z+64-p.z)-64))}
  for(const [key,e] of loaded)if(distance(e.cell)>radius+28){
   dispose(scene,e.layer);dispose(scene,e.ground);loaded.delete(key)
  }
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
   const c=tile(p.x+i*size,p.z+j*size),d=distance(c)
   if(d>radius)continue
   const old=loaded.get(c.key)
   const detail=d<(low?45:72)+(old?.detail?16:0)
   if(!old||old.detail!==detail)pending.push({c,d,detail})
  }
  if(!pending.length){lastX=p.x;lastZ=p.z;return}
  const jump=Math.hypot(p.x-lastX,p.z-lastZ)>60
  pending.sort((a,b)=>a.d-b.d)
  for(const {c,detail} of pending){
   build(c,detail)
   if(!jump)break
  }
  if(jump){lastX=p.x;lastZ=p.z}
 }
}
