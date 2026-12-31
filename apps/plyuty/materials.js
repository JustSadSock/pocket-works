import * as T from './three.js'
const mats={cobble:'rustic_stone_wall',paver:'concrete_pavers_02',pine:'pine_bark',birch:'bark_platanus',stone:'worn_plaster_wall',brick:'brick_wall_006',roof:'clay_roof_tiles_02',road:'worn_asphalt',grass:'sparse_grass',peat:'forest_ground_04',metal:'green_metal_rust',iron:'rusty_corrugated_iron',wood:'rough_wood',oak:'dark_wood',floor:'wood_floor_worn'}
export async function materials(progress){
 const loader=new T.TextureLoader(),m={}
 let n=0
 async function load(id,tag){
  const t=await loader.loadAsync('./land/'+id+(tag?'-'+tag:'')+'.webp')
  t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4
  if(!tag||tag==='Diffuse')t.colorSpace=T.SRGBColorSpace
  progress(++n/34)
  return t
 }
 m.branches=await load('branches')
 await Promise.all(Object.entries(mats).map(async ([k,id])=>{
  const glossy=['floor','metal','road'].includes(k)
  const [map,normalMap,roughnessMap]=await Promise.all([load(id,'Diffuse'),load(id,'nor_gl'),glossy?load(id,'Rough'):null])
  const strength=k==='road'?.38:k==='stone'?.53:.78
  m[k]=new T.MeshStandardMaterial({map,normalMap,roughnessMap,roughness:glossy?.74:.95,metalness:k==='metal'?.24:0,normalScale:new T.Vector2(strength,strength)})
 }))
 // Irregular fitted fieldstone with a light recessed joint, mixed with scanned rock grain.
 m.cobble.onBeforeCompile = shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
   vec3 rock=texture2D(map,vMapUv).rgb;
   vec2 pos=vMapUv*vec2(5.5,7.0)+rock.rg*.32;
   vec2 cell=floor(pos);
   float nearDist=8.,nextDist=8.,seed=0.;
   for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec2 cellID=cell+vec2(float(i),float(j));
    vec2 h=fract(sin(vec2(dot(cellID,vec2(17.,73.)),dot(cellID,vec2(47.,151.))))*831.327);
    vec2 delta=cellID+.21+h*.58-pos;
    float d=dot(delta,delta);
    if(d<nearDist){nextDist=nearDist;nearDist=d;seed=h.x;}
    else nextDist=min(nextDist,d);
   }
   float edge=nextDist-nearDist;
   vec3 block=(.078+rock*1.24)*vec3(1.,.94,1.24)*(.51+seed*.92);
   diffuseColor.rgb=mix(vec3(.55,.492,.428),diffuseColor.rgb*block,smoothstep(.016,.078,edge));
  `)
 }
 m.lime=m.brick.clone()
 m.lime.onBeforeCompile = shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#ifdef USE_MAP
   vec4 brick=texture2D(map,vMapUv);
   float value=dot(brick.rgb,vec3(.4,.4,.2));
   diffuseColor.rgb*=.51+value*.7;
   #endif`)
 }
 m.plain=new T.MeshStandardMaterial({roughness:.81})
 m.brass=new T.MeshStandardMaterial({metalness:.46,roughness:.32})
 m.lit=new T.MeshBasicMaterial({toneMapped:false})
 m.glass=new T.MeshStandardMaterial({color:0x808e87,metalness:.38,roughness:.17,transparent:true,opacity:.23,depthWrite:false})
 return m
}
export const PI=Math.PI, V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
export function rng(v=331){return ()=>((v=Math.imul(v,1664525)+1013904223>>>0)/4294967296)}
// Bake authored geometry, UVs in metres and contact colour into spatial batches.
const cube=new T.BoxGeometry().toNonIndexed(), tubes=new Map()
const scale={lime:1.97,cobble:1.74,paver:1.85,wood:1.4,oak:1.1,metal:2,iron:2.4,brick:2.45,roof:3,floor:3,stone:3.8}
const tint=new T.Color(), v=V(), norm=V(), o=new T.Object3D()
export class Kit{
 constructor(root,m,split=false){this.root=root;this.m=m;this.split=split;this.batches=new Map()}
 bake(g,k,color,shade=true){
  const a=g.attributes,s=o.scale,h=o.position
  const key=k+(this.split?':'+Math.floor((h.x+8)/38)+'/'+Math.floor((h.z+10)/38):'')
  let b=this.batches.get(key)
  if(!b){b={k,p:[],n:[],uv:[],c:[]};this.batches.set(key,b)}
  tint.set(color);o.updateMatrix()
  const repeat=scale[k]||1
  for(let i=0;i<a.position.count;i++){
   v.fromBufferAttribute(a.position,i)
   const ao=shade?.82+.32*v.y:1
   norm.fromBufferAttribute(a.normal,i)
   const w=Math.abs(norm.x)>.8?s.z:s.x,l=Math.abs(norm.y)>.8?s.z:s.y
   b.uv.push(a.uv.getX(i)*w/repeat+h.x*.21,a.uv.getY(i)*l/repeat+h.y*.2)
   v.applyMatrix4(o.matrix);norm.applyQuaternion(o.quaternion)
   b.p.push(v.x,v.y,v.z);b.n.push(norm.x,norm.y,norm.z)
   b.c.push(tint.r*ao,tint.g*ao,tint.b*ao)
  }
 }
 box(x,y,z,w,h,d,k='plain',c=0xffffff,yaw=0,rx=0,rz=0){
  o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(rx,yaw,rz,'YXZ');this.bake(cube,k,c,k!=='lit')
 }
 rod(a,b,r,k='plain',c=0xffffff,r2=r,sides=8){
  const ratio=Math.round(r2/r*100)/100,key=ratio+':'+sides
  if(!tubes.has(key))tubes.set(key,new T.CylinderGeometry(ratio,1,1,sides).toNonIndexed())
  o.position.lerpVectors(a,b,.5);o.scale.set(r,a.distanceTo(b),r)
  o.quaternion.setFromUnitVectors(V(0,1,0),b.clone().sub(a).normalize())
  this.bake(tubes.get(key),k,c)
 }
 finish(){
  for(const b of this.batches.values()){
   const g=new T.BufferGeometry()
   for(const [key,field,size] of [['position','p',3],['normal','n',3],['uv','uv',2],['color','c',3]])g.setAttribute(key,new T.Float32BufferAttribute(b[field],size))
   const name='batch_'+b.k
   if(!this.m[name]){this.m[name]=this.m[b.k].clone();this.m[name].onBeforeCompile=this.m[b.k].onBeforeCompile;this.m[name].vertexColors=true}
   const mesh=new T.Mesh(g,this.m[name]);mesh.castShadow=!['glass','lit'].includes(b.k);mesh.receiveShadow=true
   this.root.add(mesh)
  }
  this.batches.clear();return this.root
 }
}
export function sign(scene,text,x,y,z,w,h,yaw,base='#263c43',ink='#efe7d6',angle=0){
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=Math.round(512*h/w)
 const ctx=canvas.getContext('2d');ctx.fillStyle=base;ctx.fillRect(0,0,512,canvas.height)
 ctx.strokeStyle=ctx.fillStyle=ink;ctx.lineWidth=3;ctx.strokeRect(7,7,498,canvas.height-14)
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold '+Math.round(canvas.height*.61)+'px Arial';ctx.fillText(text,256,canvas.height*.53,468)
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const q=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map,roughness:.74}))
 q.position.set(x,y,z);q.rotation.set(angle,yaw,0,'YXZ');scene.add(q);return q
}
export function halo(scene,x,y,z,size,color){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128
 const ctx=canvas.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64)
 for(const [t,a] of [[0,1],[.07,.69],[.25,.26],[.6,.064],[1,0]])g.addColorStop(t,'rgba(255,255,255,'+a+')')
 ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
 const m=new T.SpriteMaterial({map:new T.CanvasTexture(canvas),color,transparent:true,blending:T.AdditiveBlending,depthWrite:false})
 const s=new T.Sprite(m);s.position.set(x,y,z);s.scale.setScalar(size);scene.add(s);return s
}
