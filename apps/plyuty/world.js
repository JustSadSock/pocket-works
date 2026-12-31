import {fittings} from './props.js'
import * as T from './three.js'
import {houses,roadX,height,waterY} from './terrain.js'
import {Kit,sign,V,PI,rng,halo} from './materials.js'
import {front,van,engine,items} from './layout.js'
import {segment,clamp} from './physics.js'
import {makeVan} from './van.js'
import {forest} from './forest.js'
import {riverbank} from './banks.js'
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
// Creased leaf litter gathers at the asphalt lip below the crowns.
// A separate random stream leaves every prop and loot spawn in place.
function litter(scene,low){
 const r=rng(71423),pos=[],rgb=[],color=new T.Color()
 const ochre=[0xad7529,0x785339,0x73412b,0x674d2c,0xb77a30,0x857632,0x584637]
 for(let i=0;i<(low?290:600);i++){
  const bank=r()<.5?1:-1,z0=342*r()-171,spread=r()**2*1.33
  const count=1+Math.floor(11*r()**2)
  for(let j=0;j<count;j++){
   const z=z0+(r()-.5)*1.7
   const x=lipX(bank,z)-(spread+r()*.46+.02)*bank
   const theta=r()*PI*2,c=Math.cos(theta),s=Math.sin(theta)
   const length=.033+r()*.044,w=length*(.25+.44*r()),curl=r()**2*.022
   color.set(ochre[Math.floor(r()*ochre.length)]).multiplyScalar(.42+r()*.61)
   const base=roadY(x,z)+.005+r()*.004
   const vertex=(u,v,up,shade)=>{
    const dx=u*length*c-v*w*s,dz=v*w*c+u*length*s
    pos.push(x+dx,base+up,z+dz)
    rgb.push(color.r*shade,color.g*shade,color.b*shade)
   }
   for(const side of [-1,1]){
    vertex(-1,0,.003,.38);vertex(0,0,0,.92);vertex(-.22,side,.008,1.1)
    vertex(0,0,0,.92);vertex(-.22,side,.008,1.1);vertex(.43,.72*side,.006+curl*.32,.82)
    vertex(0,0,0,.92);vertex(.43,.72*side,.006+curl*.32,.82);vertex(1,0,curl,1.24)
   }
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 geo.computeVertexNormals()
 const layer=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.73,side:T.DoubleSide}))
 layer.receiveShadow=true;scene.add(layer)
}
function landscape(scene,m,low,k){
 litter(scene,low)
 const tone=(x,z)=>.94+.15*Math.sin(z*.3+x*.4)+.08*Math.sin(z*1.2-x)
 // Build across the verge in road coordinates, preserving the camber at
 // the edges of the dips. The shoulder wraps down the side of the asphalt.
 ribbon(scene,m.peat,-175,174,24,960,(u,z)=>{
  const x=roadX(z)+(u-.5)*(10.4+.33*Math.sin(z*.93))
  return [x,height(x,z)+.008]
 },3.1,(x,z)=>tone(x,z)*.93)
 for(const s of [-1,1]){
  const edge=(u,z)=>{
   const k=s===1?u:1-u,x=lipX(s,z)+s*(k*.56-.08)
   return [x,height(x,z)+.016+.031*(1-k)**3+.009*Math.cos(x*16+z)*Math.sin(z*6)]
  }
  const dirt=ribbon(scene,m.stone,-175,174,5,1110,edge,1.69,(x,z)=>.943*tone(x,z))
  dirt.color.set(0xbfa985)
 }
 const asphalt=ribbon(scene,m.road,-175,174,low?10:18,low?895:1338,(u,z)=>{
  const x=(1-u)*lipX(-1,z)+u*lipX(1,z)
  return [x,roadY(x,z)]
 },2.09,(x,z,u)=>(.76+.24*tone(x,z))*(1-.12*Math.cos(u*PI*2)+.038*Math.sin(u*22)),true)
 asphalt.metalness=.018
 asphalt.normalScale.set(.61,.61)
 // The long seam moves to the western wheel path at the bend. Vary
 // weathered binder, old repairs, windblown fines and the polished tracks
 // independently of the aggregate in the CC0 asphalt map.
 asphalt.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
   vec2 p=vMapUv;
   vec3 chip=texture2D(map,p).rgb;
   vec3 dust=texture2D(map,mat2(.28,-.13,.13,.28)*p).rgb;
   vec3 gravel=texture2D(map,vec2(.82,.061)*p).rgb;
   float gray=dot(chip,vec3(.31,.58,.11));
   float verge=min(p.x,2.4-p.x);
   float bend=smoothstep(22.,39.,p.y);
   float seam=abs(p.x-mix(.88,.495,bend)-.014*sin(p.y*.63)-.026*dust.r);
   float wear=clamp(dot(gravel,vec3(2.1,1.9,1.5))-.08,0.,1.);
   float grit=clamp((gray-.043)*4.1,-.12,.47);
   float track=abs(abs(p.x-1.2+.052*sin(.48*p.y))-.46);
   float dark=smoothstep(.03,.32,track);
   float fade=smoothstep(.008,.036,seam)*.2+.80;
   float fracture=abs(p.y+sin(p.x*5.4+floor(p.y/6.4))*.082+gravel.r*.26+gray*.142-floor(p.y/6.4)*6.4-3.1);
   float edgeAA=clamp(fwidth(fracture),.001,.05);
   float split=1.-smoothstep(.002,.006+edgeAA,fracture);
   fade*=1.-split*(1.-smoothstep(.1,.84,track))*.48*(1.-smoothstep(.012,.05,edgeAA));
   float ledge=1.-smoothstep(.02,.12+.106*wear,verge+grit*.2);
   float asphaltPatch=length(vec2(1.58,.66)*(fract(vec2(p.x*.31+.71*sin(floor(p.y/4.85)*27.),p.y/4.85))-.5));
   float bitumen=1.-smoothstep(.092,.109,asphaltPatch+dust.r*.55+gray*.142);
   vec3 tar=(.057+min(.19,gray)*.89+min(.175,dust.r)*.23)*vec3(.997,.99,1.012);
   tar*=fade*(.889+.25*wear)*(.799+.201*dark)*(1.-bitumen*.19);
   tar=mix(tar,vec3(.206,.157,.099)*(.73+.51*wear+grit),ledge*.68);
   diffuseColor.rgb*=tar;
  `).replace('#include <opaque_fragment>',`#include <opaque_fragment>
   gl_FragColor.a=.18+.23*roughnessFactor;`)
 }
 const water=new T.Mesh(new T.PlaneGeometry(168,410),new T.MeshStandardMaterial({color:0x64787b,roughness:.19,metalness:.45,normalMap:m.road.normalMap.clone(),normalScale:new T.Vector2(.19,.19)}))
 water.material.normalMap.repeat.set(12,42);water.rotation.x=-PI/2;water.position.set(144,waterY,0)
 for(let i=0;i<(low?900:1950);i++){
  const z=rand()*251-130,side=rand()>.5?1:-1,x=lipX(side,z)+side*(rand()**2*1.08-.36)
  const u=(x-roadX(z))/width(z)+.5
  k.box(x,(u>=0&&u<=1?roadY(x,z)+.008:height(x,z)+.031),z,.013+rand()*.043,.004,.016+rand()*.069,'plain',[0x85652e,0x6d4725,0xad7838,0x403b2d][i%4],rand()*6,rand()*.28)
 }
 return {asphalt,water}
}
import {housesAndYard} from './architecture.js'
import {width,poles,lipX,roadY} from './street.js'
import {fencePanel,kerbs,pier,partitions,pedestrianGate,scars} from './frontage.js'
import {dressYards} from './yards.js'
function panels(scene,m,k,layout){
 const dynamic=[],backyards=partitions(scene,m,layout.parts),damage=scars(scene,m)
 const returns=layout.parts.filter(b=>b.partition)
 for(const b of layout.barriers){
  pier(k,b)
  if(!b.kind){
   const a=(x,h,z,w,t,d,m,c,yaw=0,rx=0,rz=0)=>k.box(b.x+b.cos*x+b.sin*z,h,b.z-b.sin*x+b.cos*z,w,t,d,m,c,yaw+b.yaw,rx,rz)
   fencePanel({box:a},b)
  }
 }
 for(const b of layout.parts){
  if(b.regional||b.partition||b.built||b.build)continue
  const g=new T.Group(),a=new Kit(g,m),w=b.w
  scene.add(g)
  let lock
  if(b.key){
   lock=pedestrianGate(a,k,b)
  }else if(b.kind==='door'){
   const h=2.31
   a.box(0,h/2+.075,0,w,h,.098,'oak',0xfff4cb)
   for(const f of [-1,1]){
    for(const j of [-1,1])a.box(j*(w/2-.07),1.18,f*.064,.124,h,.044,'wood',0x90745a)
    for(let j=0;j<3;j++)a.box(0,.27+j*(h-.36)/2,f*.069,w,.124,.04,'wood',0x806344)
    for(let j=0;j<2;j++)for(const s of [-1,1])a.box(w*.19*s,.76+j*.95,.064*f,w*.314,.68,.045,'wood',0x93633e)
    a.box(w*.36,1.16,.097*f,.102,.23,.058,'brass',dark)
    const spindle=V(w*.36,1.09,.126*f)
    a.rod(spindle,V(spindle.x,1.09,.143*f),.026,'brass',0xbd8846,.024,16)
    a.box(spindle.x,1.088,.145*f,.007,.022,.003,'plain',0x251e17)
    for(const j of [-1,1]){
     const x=w*.36+j*.033
     for(const t of [1.061,1.254])a.rod(V(x,t,.125*f),V(x,t,.132*f),.006,'brass',0xb69976)
    }
    for(const j of [-1,1])for(const y of [.76,1.71]){
     for(const i of [-1,1]){
      a.box(w*.19*j,y+.35*i,.091*f,w*.35,.024,.02,'oak',0xad8460)
      a.box(w*(.19*j+.172*i),y,.091*f,.024,.72,.02,'oak',0xb0906c)
     }
    }
   }
  }else if(b.kind==='glass'){
   a.box(0,1.68,0,w,1.47,.014,'glass',0x9cacac)
   for(const s of [-1,1])a.box(s*w*.168,1.65,0,.047,1.49,.14,'plain',cream)
   a.box(0,2.1,0,w,.053,.13,'plain',cream)
  }
  else if(b.kind==='chair'){
   // Turned chair rails carry the seat above the room's floor level.
   for(const i of [-1,1]){
    for(const j of [-1,1]){
     const x=.224*i,z=.224*j
     a.rod(V(x,.12,z),V(x,.486,z),.018,'oak',paper,.031,12)
     a.box(x,.518,z,.058,.092,.058,'wood',rust)
     for(const h of [.149,.28,.446])a.rod(V(x,h,z),V(x,h+.024,z),.03,'oak',0xc5a97e,.026,12)
    }
    a.rod(V(.224*i,.275,-.224),V(.224*i,.275,.224),.019,'wood',rust)
    a.rod(V(.224*i,.571,-.224),V(.224*i,1.126,-.295),.031,'wood',rust,.025,12)
    a.box(.224*i,.523,0,.055,.092,.442,'wood',rust)
   }
   a.rod(V(-.224,.299,0),V(.224,.299,0),.019,'wood',rust)
   a.box(0,1.088,-.29,.502,.107,.057,'wood',0xb88c5d,0,-.127)
   for(let i=-2;i<=2;i++)a.rod(V(i*.074,.57,-.224),V(i*.074,1.061,-.284),.015,'oak',paper,.021,12)
   a.box(0,.571,0,.546,.059,.546,'wood',rust)
   for(let i=-2;i<=2;i++)a.box(i*.105,.608,0,.102,.027,.53,'oak',0xc09762)
  }else{
   fencePanel(a,b)
  }
  a.finish()
  const motion=b.boards!==undefined?fittings(g,m,b,lock):null
  dynamic.push({g,b,motion,fromX:b.x,fromZ:b.z})
 }
 return (p,time,hand)=>{
  backyards()
  for(const b of returns)damage(b)
  for(const layer of dynamic){
   const {g,b,motion}=layer
   damage(b,g)
   g.visible=!b.broken&&Math.abs(b.z-p.z)<165
   if(!g.visible)continue
   g.position.set(b.x,b.movable?height(b.x,b.z):0,b.z)
   g.rotation.y=b.yaw;g.rotation.z=(b.shake||0)*.038
   if(motion)motion(time,hand)
   if(b.movable){
    if(hand?.contact?.id===b.id&&hand.interact>0){
     const u=clamp((hand.interact-.28)/.65)
     const slide=u*u*(3-2*u),rock=Math.sin(2*Math.PI*u)*(1-u)
     g.position.x=layer.fromX+(b.x-layer.fromX)*slide
     g.position.z=layer.fromZ+(b.z-layer.fromZ)*slide
     g.position.y+=.041*Math.abs(rock)
     g.rotation.x=.104*rock
    }else{
     layer.fromX=b.x;layer.fromZ=b.z;g.rotation.x=0
    }
   }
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
   if(!last || (side<0&&z===-67))continue
   const at=t=>V(x+dx+(last.x-x)*t,y+7.71+(last.y-y)*t-(.8+dx*.39)*4*t*(1-t),z+(last.z-z)*t)
   for(let j=0;j<12;j++)k.rod(at(j/12),at((j+1)/12),.011,'plain',0x120f0e,.011,4)
  }
  if(side===1&&z===-81){
   const endX=roadX(z+5)-4.8,endY=height(endX,z+5)+7.34
   const span=t=>V(x+(endX-x)*t,y+7.27+(endY-y-7.27)*t-1.41*t*(1-t),z+5*t)
   for(let j=0;j<8;j++)k.rod(span(j/8),span((j+1)/8),.014,'plain',0x181615,.014,5)
   k.rod(span(1),V(endX,endY-8,z+5),.081,'wood',0x876c4a,.115)
  }
  last={x,y,z,side}
  if(side===1&&[1.8,48,-36,107].includes(z)||side===-1&&z===-67){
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
import {wickets} from './wickets.js'
import {villageWorld} from './village.js'
export function world(root,m,layout,low){
 const scene=new T.Group()
 root.add(scene)
 const k=new Kit(scene,m,true),{water,asphalt}=landscape(scene,m,low,k)
 riverbank(scene,m,low,water)
 kerbs(k)
 const panes=housesAndYard(scene,k,layout)
 const yardWind=dressYards(k,layout.walk,low)
 const panelsUpdate=panels(scene,m,k,layout),lamps=utilities(scene,k,layout.walk)
 k.finish()
 const gates=wickets(root,m,layout)
 const stream=villageWorld(root,m,water.material,low)
 const plants=forest(scene,m,low),home=furnish(scene,m)
 return (s,hand)=>{
  const {p,time,rain}=s
  stream(p);gates(p)
  scene.visible=Math.abs(p.x)<344&&Math.abs(p.z)<350
  water.material.normalMap.offset.x=time*.016
  if(!scene.visible)return
  panes(s.minutes,rain)
  yardWind?.(time,p,rain,s)
  plants(time,p.x,p.z,rain);panelsUpdate(p,time,hand);home(s,hand)
  asphalt.roughness=s.walk?.95:.59-rain*.33
  if(s.walk)asphalt.color.setScalar(1.08)
  for(const l of lamps)l.material.opacity=(s.power?.96:.51)+.03*Math.cos(time*5+l.position.z)
 }
}
