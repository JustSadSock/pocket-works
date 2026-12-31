import * as T from './three.js'
import {crossingZ,bridgeFloor,height,waterY,roadX} from './terrain.js'
import {Kit,V,rng,PI} from './materials.js'
import {stand} from './forest.js'

// The visible channel follows the terrain carved from the mapped water outline.
// The footbridge is a visual approximation, including its materials and profile.
export function riverbank(scene,m,low,water){
 const k=new Kit(scene,m,true),r=rng(1287)
 water.material.color.setHex(0x455857)
 water.material.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>','#include <opaque_fragment>\n gl_FragColor.a=.07;')
 }
 const span=37.3,n=174,dx=span/n,yaw=-Math.atan(.082),deck=x=>bridgeFloor(x,crossingZ(x))
 const wood=0xaf9169,steel=0x433e34
 for(let i=0;i<n;i++){
  const x=75.4+(i+.5)*dx,z=crossingZ(x),y=deck(x)
  k.box(x,y-.054,z,dx-.008,.108,1.85,'wood',i%5?wood:0x928671,yaw)
  if(!low)for(const s of [-1,1])k.box(x-s*.051,y,s*.62+z,.022,.006,.022,'brass',steel)
 }
 for(const s of [-1,1]){
  const anchor=(i,h)=>{const x=75.4+i/18*span;return V(x,deck(x)+h,crossingZ(x)+s*.84)}
  for(let i=0;i<=18;i++){
   k.rod(anchor(i,i%3===0?-1.65:-.18),anchor(i,1.06),i%3===0?.065:.035,'metal',steel)
   if(i===18)break
   for(const h of [-.16,.38,.74,1.04])k.rod(anchor(i,h),anchor(i+1,h),h<0?.112:h>1?.041:.018,'metal',steel)
  }
 }
 // Follow both wet margins. Cut the plants back at the two landings.
 for(let z=-125;z<145;z+=low?1.3:.61){
  for(let s of [-1,1]){
   let x=s<0?66:162
   for(;s<0?x<148:x>70;x-=s*.55)if(height(x,z)<waterY+.13)break
   if(x<70||x>148||Math.abs(z-crossingZ(x))<2.15||r()<.37)continue
   for(let i=0;i<(low?4:9);i++){
    const u=x+(r()-.52)*1.45,v=z+(r()-.5)*1.12,y=height(u,v)-.24
    const t=V(u+r()*.44-.18,y+.56+r()*1.16,v+r()*.5-.22)
    k.rod(V(u,y,v),t,.028,'plain',r()>.42?0x69703c:0xaaa16a,.003,3)
    if(i===1)k.rod(t,t.clone().add(V(.02,.22,.03)),.019,'plain',0x492c19,.022,5)
   }
  }
 }
 k.finish()
}

// A separate overhead LOD fills the crowns when looking down from the harness.
// Keep each tree centred on the same site throughout the descent.
export function crowns(scene,m,low){
 const geo=new T.PlaneGeometry(1,1,2,2),{position,uv}=geo.attributes
 for(let i=0;i<position.count;i++){
  const a=position.getX(i),b=position.getY(i)
  position.setZ(i,.27-.62*(a*a+b*b));uv.setXY(i,.508+uv.getX(i)*.481,.51+uv.getY(i)*.48)
 }
 geo.computeVertexNormals()
 const mat=new T.MeshLambertMaterial({map:m.branches,alphaTest:.35,side:T.DoubleSide})
 const group=new T.InstancedMesh(geo,mat,stand.length*(low?4:7)),r=rng(935),o=new T.Object3D(),c=new T.Color()
 let n=0
 for(const [x,z,h] of stand){
  if(Math.abs(x)>148||Math.abs(z)>175||h<3||height(x,z)<waterY)continue
  const size=Math.min(5.8,h*.51,Math.abs(x-roadX(z))*.8)
  for(let j=0;j<(low?4:7);j++){
   const a=j*2.399+x,f=j===0?0:r()*.49
   o.position.set(x+Math.cos(a)*f*size,height(x,z)+h*(.8+.13*r())-f*size,z+Math.sin(a)*f*size)
   o.scale.set(size*.97,size*(.85+r()*.6),size*.77)
   o.rotation.set(-PI*.5+.6*(r()-.5),.72*(r()-.5),a)
   o.updateMatrix();group.setMatrixAt(n,o.matrix)
   group.setColorAt(n++,c.setHex(h<12?0xacc779:0x91a997).multiplyScalar(.47+.47*r()))
  }
 }
 group.count=n;group.frustumCulled=false;group.visible=false;scene.add(group)
 mat.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   transformed*=smoothstep(10.,34.,cameraPosition.y);`)
 }
 return group
}
