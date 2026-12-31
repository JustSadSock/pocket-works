import * as T from './three.js'
import {houses,roadX,height,waterY} from './terrain.js'
import {Kit,sign,V,PI,rng,halo} from './materials.js'
import {front,van,engine,items} from './layout.js'
import {segment,clamp} from './physics.js'
import {makeVan} from './van.js'
import {forest} from './forest.js'
const paper=0xffedc8,slate=0x344042,rust=0xa96c40,dark=0x252625,cream=0xe2dacc
const rand=rng()
function ribbon(scene,mat,start,end,steps,len,position,repeat,shade,alongRoad=false){
 const geo=new T.PlaneGeometry(1,1,steps,len),{position:p,uv}=geo.attributes,c=[]
 let n=0
 for(let j=0;j<=len;j++){
  const z=start+(end-start)*j/len
  for(let i=0;i<=steps;i++){
   const u=i/steps,[x,y]=position(u,z),tone=shade(x,z,u)
   p.setXYZ(n,x,y,z);uv.setXY(n++,alongRoad?u*2.4:x/repeat,-z/repeat)
   c.push(tone*.92,tone,tone*.94)
  }
 }
 geo.computeVertexNormals();geo.setAttribute('color',new T.Float32BufferAttribute(c,3))
 const m=mat.clone();m.vertexColors=true
 const ground=new T.Mesh(geo,m);ground.receiveShadow=true;scene.add(ground);return m
}
function landscape(scene,m,low,k){
 const tone=(x,z)=>.94+.15*Math.sin(z*.3+x*.4)+.08*Math.sin(z*1.2-x)
 ribbon(scene,m.grass,-207,204,178,211,(u,z)=>{
  const x=u*389-182,v=Math.abs(x-roadX(z))
  return [x,height(x,z)-.055+clamp((v-5)/13)*(.12*Math.sin(x*1.4+z*.3)+.07*Math.sin(z*1.23))]
 },4.2,(x,z)=>tone(x,z)*.92)
 ribbon(scene,m.peat,-185,164,9,280,(u,z)=>{
  const x=roadX(z)+(u-.5)*(8.5+.48*Math.sin(z*.93))
  return [x,height(x,z)+.008]
 },3.1,(x,z)=>tone(x,z)*.96)
 const asphalt=ribbon(scene,m.road,-183,163,8,427,(u,z)=>{
  const x=roadX(z)+(u-.5)*(width(z)+.05*Math.sin(z*3)+.028*Math.sin(z*8))
  return [x,height(x,z)+.047+.056*Math.sin(u*PI)]
 },2.06,(x,z,u)=>(.65+.35*tone(x,z))*(1-.17*Math.cos(u*PI*2)+.075*Math.sin(u*22)),true)
 asphalt.metalness=.025
 // Mark only wet road pixels for the reflection pass. Retain normal-map microdetail.
 asphalt.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
   vec3 chip=texture2D(map,vMapUv).rgb;
   vec3 dust=texture2D(map,vMapUv*.31).rgb;
   float gray=dot(chip,vec3(.31,.58,.11));
   float seam=abs(vMapUv.x-.86-.008*sin(vMapUv.y*.63)-.014*dust.r);
   float seamShade=smoothstep(.002,.013,seam)*.22+.78;
   seamShade*=mix(.95,1.04,step(.86,vMapUv.x));
   vec3 tar=(.073+min(.135,gray)*.62+min(.1,dust.r)*.14)*vec3(.97,.99,1.04);
   diffuseColor.rgb*=tar*seamShade;
  `).replace('#include <opaque_fragment>',`#include <opaque_fragment>
   gl_FragColor.a=.18+.23*roughnessFactor;`)
 }
 const water=new T.Mesh(new T.PlaneGeometry(168,410),new T.MeshStandardMaterial({color:0x64787b,roughness:.19,metalness:.45,normalMap:m.road.normalMap.clone(),normalScale:new T.Vector2(.19,.19)}))
 water.material.normalMap.repeat.set(12,42);water.rotation.x=-PI/2;water.position.set(144,waterY,0);scene.add(water)
 for(let i=0;i<(low?900:1950);i++){
  const z=rand()*217-119,x=roadX(z)+(rand()>.5?1:-1)*(2.04+rand()*1.45)
  const u=(x-roadX(z))/width(z)+.5
  k.box(x,height(x,z)+(u>=0&&u<=1?.061+.055*Math.sin(u*PI):.021),z,.035+rand()*.066,.006,.028+rand()*.11,'plain',[0x85652e,0x6d4725,0xad7838,0x403b2d][i%4],rand()*6,rand()*.28)
 }
 return {asphalt,water}
}
import {housesAndYard} from './architecture.js'
import {width,poles} from './street.js'
import {fencePanel,kerbs,pier} from './frontage.js'
function panels(scene,m,k,layout){
 const dynamic=[]
 for(const b of layout.barriers){
  pier(k,b)
  if(!b.kind){
   const a=(x,h,z,w,t,d,m,c,yaw=0,rx=0,rz=0)=>k.box(b.x+b.cos*x+b.sin*z,h,b.z-b.sin*x+b.cos*z,w,t,d,m,c,yaw+b.yaw,rx,rz)
   fencePanel({box:a},b)
  }
 }
 for(const b of layout.parts){
  const g=new T.Group(),a=new Kit(g,m),w=b.w
  scene.add(g)
  if(b.id==='gate'){
   fencePanel(a,{...b,style:'wicket'})
  }else if(b.kind==='door'){
   const h=2.31
   a.box(0,h/2+.075,0,w,h,.098,'oak',0xfff4cb)
   for(const f of [-1,1]){
    for(const j of [-1,1])a.box(j*(w/2-.07),1.18,f*.064,.124,h,.044,'wood',0x90745a)
    for(let j=0;j<3;j++)a.box(0,.27+j*(h-.36)/2,f*.069,w,.124,.04,'wood',0x806344)
    for(let j=0;j<2;j++)for(const s of [-1,1])a.box(w*.19*s,.76+j*.95,.064*f,w*.314,.68,.045,'wood',0x93633e)
    a.box(w*.36,1.16,.097*f,.102,.23,.058,'brass',dark)
    a.box(w*.36-.055,1.19,.156*f,.212,.034,.044,'brass',0xe5bc7b)
   }
  }else if(b.kind==='glass'){
   a.box(0,1.68,0,w,1.47,.014,'glass',0x9cacac)
   for(const s of [-1,1])a.box(s*w*.168,1.65,0,.047,1.49,.14,'plain',cream)
   a.box(0,2.1,0,w,.053,.13,'plain',cream)
  }
  else if(b.kind==='chair'){
   for(const i of [-1,1])for(const j of [-1,1])a.box(.23*i,j<0?.56:.31,.23*j,.048,j<0?1:.48,.048,'oak',paper)
   for(let l=0;l<3;l++)a.box(0,.83+l*.1,-.23,.46,.068,.03,'wood',rust)
   a.box(0,.56,0,.55,.081,.55,'wood',rust)
  }else{
   fencePanel(a,b)
  }
  a.finish()
  const boards=[]
  if(b.boards!==undefined)for(let i=0;i<3;i++){
   const plank=new T.Mesh(new T.BoxGeometry(w+.21,.157,.073),m.wood)
   plank.position.set(0,1.16+i*.37,-.19);plank.rotation.z=i===1?-.167:.093;plank.castShadow=true
   g.add(plank);boards.push(plank)
  }
  dynamic.push({g,b,boards})
 }
 return p=>{
  for(const {g,b,boards} of dynamic){
   g.visible=!b.broken&&Math.abs(b.z-p.z)<165
   if(!g.visible)continue
   g.position.set(b.x,b.movable?height(b.x,b.z):0,b.z)
   g.rotation.y=b.yaw;g.rotation.z=(b.shake||0)*.038
   boards.forEach((q,i)=>{q.visible=b.boards>i;q.rotation.z=(i===1?-.167:.093)+(i===b.boards-1?(b.boardDamage||0)*.006:0)})
  }
 }
}
function utilities(scene,k,walk){
 const lamps=[]
 let last=null
 for(const [x,z,side] of poles){
  if(last?.side!==side)last=null
  const y=height(x,z)
  k.rod(V(x,y-.5,z),V(x,y+7.85,z),.136,'stone',0xf1efea,.09)
  for(const h of [.65,1,5.7,6.6,7.45])k.rod(V(x,y+h,z),V(x,y+h+.066,z),h>5?.14:.18,'iron',0x716455)
  k.box(x,y+7.43,z,1.42,.076,.091,'brass',slate)
  for(const dx of [-.61,0,.61]){
   k.rod(V(x+dx,y+7.45,z),V(x+dx,y+7.71,z),.053,'plain',cream)
   if(!last)continue
   const at=t=>V(x+dx+(last.x-x)*t,y+7.71+(last.y-y)*t-(.8+dx*.39)*4*t*(1-t),z+(last.z-z)*t)
   for(let j=0;j<12;j++)k.rod(at(j/12),at((j+1)/12),.011,'plain',0x120f0e,.011,4)
  }
  last={x,y,z,side}
  if(side===1&&[1.8,48,-36,-89,107].includes(z)||side===-1&&z===-67){
   const spot=x-side*1.29
   k.rod(V(x,y+6.17,z),V(spot,y+6.7,z),.033,'brass',slate)
   k.box(spot,y+6.7,z,.68,.14,.3,'iron',cream)
   k.box(spot,y+6.614,z,.55,.051,.23,'lit',0xffcd83)
   lamps.push(halo(scene,spot,y+6.52,z,2.47,0xff9645))
  }
  if(!walk&&(z===-67||z===11)){
   k.box(x+.2,y+2.24,z,.33,.67,.53,'metal',cream)
   k.rod(V(x,y+4.21,z),V(x+.83,y+4,z+.17),.105,'stone',0xd6c9ae,.39,20)
   k.rod(V(x+.831,y+4,z+.17),V(x+.85,y+3.993,z+.174),.35,'plain',dark,.35,20)
   k.rod(V(x+.85,y+4,z+.17),V(x+.94,y+3.98,z+.187),.094,'brass',0x756955,.068)
   k.box(x+.21,y+3.46,z,.13,.19,.16,'lit',0xff5120)
   lamps.push(halo(scene,x+.29,y+3.46,z,.86,0xff330d))
  }
 }
 sign(scene,'вул. МАЛИШКА',4.70,1.67,4.53,1.65,.38,-PI/2)
 if(walk)return lamps
 const vehicle=makeVan();vehicle.position.set(van.x,height(van.x,van.z),van.z);scene.add(vehicle)
 return lamps
}
import {furnish} from './interior.js'
export function world(scene,m,layout,low){
 const k=new Kit(scene,m,true),{water,asphalt}=landscape(scene,m,low,k)
 kerbs(k)
 housesAndYard(scene,k,layout)
 const panelsUpdate=panels(scene,m,k,layout),lamps=utilities(scene,k,layout.walk)
 k.finish()
 const plants=forest(scene,m,low),home=furnish(scene,m)
 return s=>{
  const {p,time,rain}=s
  plants(time,p.x,p.z,rain);panelsUpdate(p);home(s)
  water.material.normalMap.offset.x=time*.016
  asphalt.roughness=s.walk?.95:.59-rain*.33
  if(s.walk)asphalt.color.setScalar(1.41)
  for(const l of lamps)l.material.opacity=(s.power?.96:.51)+.03*Math.cos(time*5+l.position.z)
 }
}
