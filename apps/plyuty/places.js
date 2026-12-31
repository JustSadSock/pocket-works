import {Kit,sign,V,rng} from './materials.js'
import {height} from './terrain.js'
import {box} from './physics.js'

// The two waiting points are in OSM. Shelter design, sign lettering,
// traffic furniture and the precise island radius are scenic estimates.
const stops=[[-128.97,467.2,-.89],[-100.13,521.69,2.35]]
const island=[189,-504]
const signs=[
 [177,-486,.22,'вул. МАЛИШКА',2.05],
 [156,-511,1.33,'ПЛЮТОВСЬКА',1.96],
 [-241,-595,1.38,'вул. ЛУГОВА',1.83],
 [-75.5,-432.5,-.18,'пров. СОСНОВИЙ',2.27],
 [-103,479,-1.46,'ПЛЮТИ',2.46],
 [294,-487,1.28,'ЛІТЕРАТУРНО-МИСТЕЦЬКІ ПЛЮТИ',3.32]
]
function place(x,z,yaw,a,b){return [x+Math.cos(yaw)*a+Math.sin(yaw)*b,z-Math.sin(yaw)*a+Math.cos(yaw)*b]}
export function placeBlocks(space){
 for(const [x,z,r] of stops){
  for(const [u,v,w,d]of [[0,-.93,4.65,.17],[-2.25,-.08,.12,1.78],[2.25,-.08,.12,1.78],[.2,-.52,3.36,.44]]){
   const [a,b]=place(x,z,r,u,v)
   space.add(box(a,b,w,d,r,{hi:height(x,z)+(d===.44?.67:2.61)}))
  }
 }
 for(const [x,z]of signs)space.add(box(x,z,.1,.1,0,{hi:height(x,z)+2.56}))
 space.add(box(...island,.62,.62))
}
export function landmarks(scene,m){
 const k=new Kit(scene,m,true)
 const stone=0xc2b59a,blue=0x335463
 for(const [x,z,r]of stops){
  const y=height(x,z)
  function part(u,h,v,w,t,d,mat,tint,pitch=0){
   const [a,b]=place(x,z,r,u,v)
   k.box(a,y+h,b,w,t,d,mat,tint,r,pitch)
  }
  part(0,-.19,0,4.88,.58,2.24,'stone',0x978777)
  part(0,1.33,-.93,4.68,2.53,.16,'lime',0xe7d9ba)
  part(0,.38,-.83,4.47,.57,.07,'stone',blue)
  part(0,2.68,0,5,.19,2.57,'stone',stone,-.072)
  part(0,2.83,0,5.08,.108,2.62,'metal',blue,-.072)
  for(const s of [-1,1]){
   part(s*2.25,1.33,-.42,.17,2.5,1.19,'brick',0xdfc197)
   part(s*2.25,1.33,.74,.088,2.5,.1,'brass',blue)
   part(s*2.25,2.45,.32,.14,.17,1.05,'metal',blue)
   part(s*1.13,.33,-.52,.18,.51,.43,'stone',stone)
  }
  for(let a=0;a<4;a++){
   part(.16,.638,-.67+a*.108,3.36,.067,.09,'wood',0xae7444)
   part(.16,.87+.107*a,-.77,3.36,.09,.048,'wood',0xae7444)
  }
  const [a,b]=place(x,z,r,0,-.837)
  sign(scene,'П Л Ю Т И',a,y+1.85,b,2.32,.51,r)
 }
 for(const [x,z,r,text,w] of signs){
  const y=height(x,z)
  k.rod(V(x,y-.3,z),V(x,y+2.42,z),.056,'brass',0x857970,.044,9)
  for(const a of [r,r+Math.PI]){
   const [u,v]=place(x,z,a,0,.061)
   sign(scene,text,u,y+2.21,v,w,w>3?.37:.43,a,w>3?'#604331':'#1e4158')
  }
 }
 const [x,z]=island,y=height(x,z)
 // Low planted central refuge and tapered light mast.
 k.rod(V(x,y-.53,z),V(x,y+.17,z),4.82,'grass',0x9db071,4.82,42)
 const random=rng(2653)
 for(let i=0;i<42;i++){
  const t=Math.PI*2*i/42,u=x+4.86*Math.sin(t),v=z+4.86*Math.cos(t)
  k.box(u,y-.046,v,.73,.54,.17,'stone',i%3===0?0x756b57:0xd4c7a7,t)
  for(let j=0;j<7;j++){
   const a=1.65+2.49*random(),b=t+random()*.18
   const root=V(x+a*Math.sin(b),y+.12,z+a*Math.cos(b))
   const tip=root.clone().add(V(.14*(random()-.5),.14+random()*.29,.16*(random()-.5)))
   k.rod(root,tip,.17,'plain',i%2?0x637038:0x495b24,.035,5)
   if(j%3===0)k.rod(tip,tip.clone().add(V(.01,.086,.016)),.025,'plain',i%3?0xb0885e:0xa46068,.05,5)
  }
 }
 k.rod(V(x,y,z),V(x,y+1.1,z),.47,'stone',0xd5cbb5,.34,12)
 k.rod(V(x,y+1,z),V(x,y+10.7,z),.18,'brass',0x9e9991,.084,12)
 for(let i=0;i<3;i++){
  const angle=i*2*Math.PI/3,a=Math.sin(angle),b=Math.cos(angle)
  k.rod(V(x,y+9.6,z),V(x+a*1.47,y+10.61,z+b*1.47),.055,'brass',0x625c56)
  k.box(x+a*1.61,y+10.65,z+b*1.61,.43,.134,.92,'iron',stone,angle)
 }
 k.finish()
}
