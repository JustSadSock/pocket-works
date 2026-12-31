import {gaze,surface} from './cover.js'
import {footprints} from './footprints.js'
import {driveBody} from './ragdoll.js'
import {crowns} from './banks.js'
import {fieldGear} from './gear.js'
import * as T from './three.js'
import {V,materials,rng} from './materials.js'
import {world} from './world.js'
import {height} from './terrain.js'
import {inside} from './layout.js'
import {clamp,dist,damp} from './physics.js'
import {createBody,createInfected,sightWeight} from './actors.js'
const vertexShader=`
varying vec2 tex;
void main(){tex=uv;gl_Position=vec4(position.xy,0.,1.);}`
const fragmentShader=`
varying vec2 tex;
uniform sampler2D frame,depth;
uniform vec2 px;
uniform mat4 eye,inv;
uniform vec3 sunDir,sky;
uniform vec3 lampAxis,lampSource;
uniform float lampPower;
uniform vec3 waves[6];
uniform float time,rain,hurt,life,clearDay,aerial;
float hash(vec2 p){
 vec3 t=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
 t+=dot(t,t.yzx+33.33);return fract((t.x+t.y)*t.z);
}
float soft(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
// Radial slope, not a painted highlight. Each wave displaces the reflected
// scene and attenuates towards the waterline and subpixel distances.
vec2 ripple(vec2 delta,float t,float radius,float freq){
 float d=length(delta);
 float w=d-radius*t;
 float fade=clamp(1.-abs(w)*freq*.31,0.,1.)*(1.-t)*(1.-t);
 return delta/max(.008,d)*sin(w*freq*3.5)*fade;
}
vec2 rings(vec2 p){
 vec2 slope=vec2(0.);
 if(rain>.02){
  vec2 cell=floor(p*1.86);
  float seed=hash(cell);
  float age=fract(seed*11.+time*(1.41+seed));
  vec2 centre=(cell+.5+vec2(seed-.5,hash(cell+13.)-.5)*.28)/1.86;
  slope+=rain*.139*ripple(p-centre,age,.164,47.);
 }
 for(int j=0;j<6;j++){
  float age=(time-waves[j].z)*1.28;
  if(age>=0.&&age<1.)slope+=.143*ripple(p-waves[j].xy,age,.54,19.);
 }
 return slope;
}
float viewDist(vec2 p){return 3.875/(155.-texture2D(depth,p).x*154.975);}
void main(){
 vec4 surface=texture2D(frame,tex);
 vec3 c=surface.rgb;
 float n=hash(gl_FragCoord.xy+floor(time*18.));
 vec4 ray=inv*vec4(tex*2.-1.,1.,1.);
 vec3 dir=mat3(eye)*ray.xyz;
 float Z=viewDist(tex),d=Z*length(dir);
 dir=normalize(dir);
 float facing=max(dot(sunDir,dir),0.);
 vec3 haze=sky+vec3(1.,.62,.32)*pow(facing,6.)*.64*(1.-.8*rain);
 haze+=aerial*vec3(.152,.103,.057);
 vec3 horizon=haze;
 if(Z>154.||(aerial>0.&&d>99.)){
   vec2 uv=dir.xz/(max(0.,dir.y)+.18)+time*.002;
   float cloud=soft(uv*2.)*.63+soft(uv*6.)*.24+soft(uv*15.)*.13;
   c=haze*(1.43-.89*cloud*clamp(dir.y*6.,0.,1.))+vec3(2.1,1.37,.7)*pow(facing,65.)*(1.-rain);
   if(clearDay>.5){
     float w=cloud*.92+.08*soft(uv*41.);
     float cover=smoothstep(.48,.68,w);
     vec3 air=mix(vec3(1.07,1.21,1.46),vec3(.093,.332,.78),smoothstep(-.06,.52,dir.y));
     vec3 clouds=mix(vec3(.55,.682,.91),vec3(1.83,1.93,2.15),smoothstep(.47,.64,w));
     c=mix(air,clouds,cover)+vec3(1.3,.98,.56)*pow(facing,18.);
   }
   c+=vec3(4.,2.6,1.)*smoothstep(.9996,.99985,facing)*(1.-rain);
   if(aerial>0.){
     vec2 level=vec2(dir.x+.13*dir.z,dir.y*1.86+.38*dir.z);
     float bank=.54*soft(level*4.2+time*vec2(.163,.20))+.28*soft(level*9.8+time*vec2(.11,.29))+.18*soft(level*32.+time*.58);
     vec3 stratus=mix(vec3(.18,.256,.31),vec3(.91,.88,.83),smoothstep(.27,.69,bank));
     stratus+=vec3(.52,.31,.12)*smoothstep(.1,.85,facing);
     stratus=mix(haze,stratus,smoothstep(-.75,-.26,dir.y));
     c=mix(c,stratus,aerial*(1.-smoothstep(.07,.63,dir.y)));
   }
   horizon=c;
   if(Z<=154.)c=surface.rgb;
 }
 if(Z<=154.){
   // Screen-space ray march in the reflection of a horizontal puddle.
   bool river=surface.a>.05&&surface.a<.09;
   if((river||clearDay<.5) && surface.a<.5 && d<44. && dir.y<0.) {
    vec3 worldPos=eye[3].xyz+dir*d;
    vec2 p=worldPos.xz;
    float wet=soft(p*.75)+.36*soft(p*2.7)+.14*soft(p*13.);
    if(river)p+=vec2(time*.042,time*.018);
    float pool=smoothstep(.816-rain*.17,1.003-rain*.15,wet);
    float dampness=smoothstep(.64-rain*.22,.91-rain*.16,wet);
    if(!river)c*=1.-.15*dampness;
    vec2 slope=vec2(soft(p*15.)-.5,soft(p*28.)-.5)*mix(.057,.016,pool);
    if(d<11.&&(pool>.08||river))slope+=rings(worldPos.xz)*(1.-smoothstep(5.,11.,d));
    float f=.13+.87*pow(1.+dir.y,4.);
    vec3 r=reflect(dir,normalize(vec3(slope.x,1.,slope.y)));
    vec3 base=ray.xyz*Z;
    vec3 stepDir=transpose(mat3(eye))*r;
    vec3 mirror=haze*.64;
    float len=.28;
    for(int i=0;i<19;i++){
      vec3 q=base+stepDir*len;
      if(q.z>-.1)break;
      vec2 at=.5-.5*q.xy/q.z/vec2(inv[0].x,inv[1].y);
      if(any(greaterThan(abs(at-.5),vec2(.49))))break;
      float dst=viewDist(at);
      if(dst<-q.z&&dst>-q.z-len*.33-.25){
        vec4 b=texture2D(frame,at);
        if(b.a>.98){mirror=mix(b.rgb,haze,smoothstep(4.,40.,len));break;}
      }
      len=len*1.25+.15;
    }
    c=mix(c,mirror,(river?.17+f*.67:(1.-clearDay)*f*(.065+pool*.67))*(1.-smoothstep(20.,43.,d)));
   }
   float ao=0.;
   for(int j=0;j<8;j++){
    float phase=float(j)*2.4+n*.88;
    float u=(float(j)+1.)/8.;
    vec2 a=tex+vec2(cos(phase),sin(phase))*u*px*clamp(80./Z,3.,26.);
    float delta=Z-viewDist(a);
    ao+=smoothstep(.012,.14,delta)*(1.-smoothstep(.24,.76,delta));
   }
   c*=1.-ao*.069;
   // Integrate a low drifting mist between the lens and the first visible surface.
   float density=0.;
   for(int i=0;i<5;i++){
    vec3 p=eye[3].xyz+dir*((float(i)+n)*.2*min(d,95.));
    density+=exp(-max(p.y,0.)*.43)*soft(p.xz*.11+time*vec2(.039,.009));
   }
   float f=1.-exp(-pow(max(.0,d-2.)*(.012+.005*density*(1.-.64*clearDay)+.006*rain-.010*clearDay),1.53));
   if(aerial>0.){
     float layer=soft((eye[3].xz+dir.xz*min(97.,d*.65))*.043+vec2(time*.018,.5));
     float curtain=smoothstep(104.,151.,d);
     f=mix(f,mix((.09+.31*layer)*smoothstep(4.,105.,d),1.,curtain),aerial);
     f=mix(f,1.,curtain*smoothstep(.0,.35,aerial));
   }
   f=max(f,smoothstep(82.,150.,d));
   c=mix(c,haze,f);
   if(aerial>0.&&d>99.)c=mix(c,horizon,smoothstep(99.,147.,d)*smoothstep(0.,.03,aerial));
 }
 if(lampPower>.001 && Z>.4){
   // Integrate scattered light only up to the depth of the first surface.
   float reach=min(15.,d),scatter=0.;
   vec3 v=normalize(ray.xyz);
   for(int i=0;i<7;i++){
    float t=(float(i)+.27+.42*n)/7.;
    vec3 q=v*t*reach-lampSource;
    float facingLight=dot(normalize(q),lampAxis);
    scatter+=smoothstep(.874,.993,facingLight)/(1.+.102*dot(q,q));
   }
   c+=vec3(1.,.886,.65)*scatter*reach*lampPower*.00088*(.73+rain);
 }
 float vignette=dot(tex-.5,tex-.5);
 c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,.8-.44*max(0.,1.-life));
 c=c*vec3(.98,1.012,1.014)+vec3(.005,.008,.009);
 c*=max(.23,1.07-vignette*(1.12+.51*(1.-life)));
 c.r+=vignette*hurt*.58;
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 gl_FragColor.rgb+=(n-.5)*(.023-.013*clearDay);
}`
// The reflector shields the operator's grip. Only a little diffuse spill
// reaches the coat and slide, even when the muzzle passes through the cone.
function shieldGrip(camera){
 const start=T.ShaderChunk.lights_fragment_begin.replace(
  'getSpotLightInfo( spotLight, geometryPosition, directLight );',
  'getSpotLightInfo( spotLight, geometryPosition, directLight );\n directLight.color *= .0012;')
 const shielded=new Set()
 camera.traverse(o=>{
  const m=o.material
  if(!m?.isMeshStandardMaterial||shielded.has(m))return
  shielded.add(m)
  const before=m.onBeforeCompile
  m.onBeforeCompile=function(shader,renderer){
   before.call(this,shader,renderer)
   shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',start)
  }
 })
}
// The lamp travels with the shoulder. A faint elastic delay separates it
// from the crosshair. Keep the lens behind cover even at full lean.
function shoulderLight(cam,low){
 const lamp=new T.SpotLight(0xffefcf,0,25,.536,.72,1.52)
 const N=128,texels=new Uint8Array(N*N*4)
 for(let i=0;i<N*N;i++){
  const x=(i%N+.5)*2/N-1,y=(Math.floor(i/N)+.5)*2/N-1
  const a=Math.atan2(y,x),d=Math.hypot(x,y)
  const r=d*(1+.018*Math.sin(a*4+.4)+.007*Math.sin(a*9))
  const focus=.45+.46*Math.exp(-r*r*8)+.084*Math.exp(-((r-.42)**2)*256)+.041*Math.sin(51*r)*r
  const v=255*clamp(focus)
  texels.set([v,v,Math.floor(v*(.965+.034*r)),255],i*4)
 }
 const cookie=new T.DataTexture(texels,N,N)
 cookie.minFilter=cookie.magFilter=T.LinearFilter;cookie.needsUpdate=true
 lamp.map=cookie;lamp.castShadow=!low
 lamp.shadow.mapSize.setScalar(1024)
 lamp.shadow.normalBias=.014;lamp.shadow.bias=-.00017
 lamp.shadow.camera.near=.113;lamp.shadow.camera.updateProjectionMatrix()
 cam.add(lamp,lamp.target)
 let yaw,pitch,lx=0,ly=0,beam=0,output=1
 const axis=new T.Vector3()
 function update(p,h,dt,near,still,head,enemies){
  const turn=(yaw??p.yaw)-p.yaw
  lx=damp(lx+Math.atan2(Math.sin(turn),Math.cos(turn)),0,12,dt)
  ly=damp(ly+(pitch??p.pitch)-p.pitch,0,13,dt)
  yaw=p.yaw;pitch=p.pitch
  const w=clamp(1-near)*(.99-.61*Math.abs(h.lean||0))
  const x=.061*w,y=-.04*w
  lamp.position.set(x,y,-.195*w)
  lamp.target.position.set(still?0:clamp(-lx*4.2,-.91,.91),still?0:clamp(ly*4.2-.58*h.shove,-.93,.93),-7)
  beam=damp(beam,p.light?1:0,p.light?27:21,dt)
  if(beam<.001)beam=0
  // Dim the reflector for a face filling the beam. Fade across its edge
  // so a passing shoulder cannot trigger an abrupt exposure change.
  let level=1-.84*near
  if(beam)for(const a of enemies){
   const dx=a.x-head.x,dz=a.z-head.z,d2=dx*dx+dz*dz
   if(d2>11||a.hp<=0)continue
   const dir=(-dx*Math.sin(yaw)-dz*Math.cos(yaw))/Math.sqrt(d2+.001)
   const weight=clamp((dir-.66)*4.1)*(1-(a.crawl||0)*clamp(1+pitch*2))
   level=Math.min(level,1-weight*clamp(1-(d2-.68)/10,.02,.945))
  }
  output=damp(output,level,level<output?19:5,dt)
  lamp.intensity=beam*38*output
  lamp.shadow.autoUpdate=beam>0||!lamp.shadow.map
  axis.copy(lamp.target.position).sub(lamp.position).normalize()
  return beam
 }
 return {update,axis,source:lamp.position}
}
export async function makeView(canvas,game,quality,progress){
 const ground=(x,z)=>surface(game,x,z)
 const low=quality==='low'||(quality==='auto'&&matchMedia('(pointer:coarse)').matches)
 const renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance',antialias:false,alpha:false})
 renderer.shadowMap.enabled=!low;renderer.shadowMap.type=T.PCFSoftShadowMap
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(70,1,.025,155)
 scene.add(cam)
 const sky=new T.HemisphereLight(0xfff5e6,0x999ca6,1.65)
 const sun=new T.DirectionalLight(0xffd0a1,2.2);sun.castShadow=true
 sun.shadow.mapSize.setScalar(low?1024:3072)
 Object.assign(sun.shadow.camera,{left:-36,right:36,bottom:-36,top:36,near:.4,far:108})
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.028;sun.shadow.bias=-.00021
 scene.add(sun,sun.target,sky)
 const torch=shoulderLight(cam,low)
 const flash=new T.PointLight(0xffba63,0,5);flash.position.set(.16,-.08,-.7);cam.add(flash)
 const m=await materials(progress)
 const environment=world(scene,m,game.layout,low),body=createBody(cam),gear=fieldGear(scene,m,game)
 shieldGrip(cam)
 const top=game.drop?crowns(scene,m,low):null
 const infected=new Map(),feet=footprints(scene,ground,low)
 const target=new T.WebGLRenderTarget(1,1,{type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,depthTexture:new T.DepthTexture(1,1)})
 const pass=new T.Scene(),screen=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const uniforms={lampAxis:{value:torch.axis},lampSource:{value:torch.source},lampPower:{value:0},waves:{value:feet.waves}}
 uniforms.aerial={value:0}
 game.drop?.mount(scene,cam,m,low,sun,sky,flash)
 for(const [key,value] of Object.entries({frame:target.texture,depth:target.depthTexture,px:new T.Vector2(),inv:cam.projectionMatrixInverse,eye:cam.matrixWorld,sky:new T.Color(),sunDir:V(),time:0,rain:0,hurt:0,life:1,clearDay:game.s.walk?1:0}))uniforms[key]={value}
 pass.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,depthTest:false,depthWrite:false})))
 const rainGeo=new T.BufferGeometry(),drops=new T.BufferAttribute(new Float32Array((low?360:1100)*6),3)
 rainGeo.setAttribute('position',drops)
 const shower=new T.LineSegments(rainGeo,new T.LineBasicMaterial({transparent:true,color:0xd9e1db,depthWrite:false}))
 shower.frustumCulled=false;scene.add(shower)
 let scale=low?.86:1,average=.025,frames=0,walk=0,base=1.76,kick=0,jolt=0,roll=0,zoom=0
 function resize(){
  const width=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight
  cam.aspect=width/h;cam.updateProjectionMatrix()
  const ratio=Math.min(low?devicePixelRatio:Math.max(1.22,devicePixelRatio),low?1.35:1.8,(low?980:2600)/Math.max(width,h))*scale
  renderer.setSize(Math.floor(width*ratio),Math.floor(h*ratio),false)
  target.setSize(canvas.width,canvas.height);uniforms.px.value.set(1/canvas.width,1/canvas.height)
 }
 resize()
 const bottle=new T.Group()
 const bodyGlass=new T.MeshStandardMaterial({color:0x375742,roughness:.14})
 for(const [y,r,h] of [[0,.067,.206],[.144,.026,.085]]){
  const piece=new T.Mesh(new T.CylinderGeometry(r,r,h,10),bodyGlass)
  piece.position.y=y;bottle.add(piece)
 }
 const lure=new T.Group()
 for(const [y,r,h,color] of [[0,.09,.185,0x737369],[0,.091,.074,0xa54525],[.093,.096,.012,0xc2bf97],[-.093,.096,.012,0xc2bf97]]){
  const ring=new T.Mesh(new T.CylinderGeometry(r,r,h,12),new T.MeshStandardMaterial({color,metalness:.45,roughness:.52}))
  ring.position.y=y;lure.add(ring)
 }
 scene.add(bottle,lure)
 // A fixed pool keeps a collapsing barricade from allocating geometry
 // mid-swing. Timber splits along the grain. Glass tumbles in thin shards.
 const sliver=new T.TetrahedronGeometry(.77),drop=new T.IcosahedronGeometry(.55,0),chip=new T.BoxGeometry()
 const fragments={
  wood:[chip,new T.MeshStandardMaterial({color:0xb6936c,roughness:.94})],
  metal:[sliver,new T.MeshStandardMaterial({color:0x8e8d83,metalness:.41,roughness:.51})],
  spark:[chip,new T.MeshBasicMaterial({color:0xffca70,toneMapped:false})],
  glass:[sliver,new T.MeshStandardMaterial({color:0xd4edec,transparent:true,opacity:.54,roughness:.18,depthWrite:false})],
  blood:[drop,new T.MeshStandardMaterial({color:0x771907,roughness:.41})]
 }
 const debris=Array.from({length:52},()=>{
  const mesh=new T.Mesh(...fragments.wood)
  mesh.visible=false;scene.add(mesh)
  return {mesh,velocity:V(),life:0}
 })
 let nextChip=0
 function chips(info){
  const rand=Math.random
  for(let i=0;i<info.count;i++){
   const a=debris[nextChip++%debris.length],m=a.mesh
   const type=a.type=info.mat==='metal'&&i%3===1?'spark':info.mat
   const scatter=type==='spark'?2.4:type==='blood'?.53:1
   ;[m.geometry,m.material]=fragments[type]||fragments.wood
   a.life=type==='spark'?.09+rand()*.14:type==='blood'?.62:2.25+rand()*.64
   m.visible=true;m.position.set(info.x,info.y,info.z)
   a.velocity.set(rand()*5-2.5,1+rand()*2.95,rand()*5-2.5).multiplyScalar(scatter)
   const size=rand()
   if(type==='spark'){
    m.scale.set(.004,.004,.046+.076*size)
    m.quaternion.setFromUnitVectors(sparkAxis,chipDirection.copy(a.velocity).normalize())
   }else if(type==='blood')m.scale.set(.013+.018*size,.02,.038+size*.027)
   else if(type==='wood')m.scale.set(.012+.022*size,.009,.062+.17*size)
   else m.scale.set(.044+.067*size,.016,.084+size*.103)
  }
 }
 const sparkAxis=V(0,0,1),chipDirection=V()
 function draw(dt,still=false){
  const s=game.s,h=game.hand,{p,rain,time,minutes}=s
  if(quality==='auto'&&dt>0){
   average=average*.955+dt*.045
   if(++frames%48===0||(frames===9&&average>.044)){
    const next=clamp(scale+(average>.037?-.105:average<.019?.055:0),.65,1)
    if(scale!==next){scale=next;resize()}
   }
  }
  const a=(minutes-320)/1440*Math.PI*2
  const day=clamp(.55+Math.sin(a)*.86)
  sky.intensity=(.53+day*2.05-(s.walk?.31:0))*(1-rain*.23)
  sun.intensity=(.5+day*3.65+(s.walk?2.04:0))*(1-rain*.7)
  const dir=uniforms.sunDir.value.set(-.51*Math.cos(a),.34+Math.sin(a)*.58,-.7).normalize()
  if(s.walk)dir.set(-.85,.88,.34).normalize()
  sun.target.position.set(Math.round(p.x*2)/2,Math.round(height(p.x,p.z)),Math.round(p.z*2)/2)
  sun.position.copy(sun.target.position).addScaledVector(dir,51)
  flash.intensity=Math.max(0,h.recoil-.66)*33
  uniforms.sky.value.setRGB(.064+day*.63,.092+day*.695,.122+day*.699).multiplyScalar(1-.36*rain)
  if(s.walk)uniforms.sky.value.setRGB(.35,.546,.88)
  uniforms.time.value=time;uniforms.rain.value=rain;uniforms.hurt.value=h.hurt;uniforms.life.value=p.health
  const indoor=inside(p.x,p.z)
  shower.visible=rain>.03&&!indoor
  if(shower.visible){
   shower.material.opacity=.25*rain
   const r=rng(99)
   for(let i=0;i<drops.count;i+=2){
    const x=(r()-.5)*18+p.x,y=(r()*11+1100000-time*11%11)%11+height(p.x,p.z),z=(r()-.5)*18+p.z
    drops.setXYZ(i,x,y,z);drops.setXYZ(i+1,x+.03,y-.29,z)
   }
   drops.needsUpdate=true
  }
  for(const b of debris)if(b.life>0){
   const q=b.mesh.position
   b.life-=dt;b.velocity.y-=dt*9.81;q.addScaledVector(b.velocity,dt)
   const ground=(game.floorY(q.x,q.z)??height(q.x,q.z)+.09)+.009
   if(q.y<ground){q.y=ground;b.velocity.multiplyScalar(.56);b.velocity.y*=-.55}
   if(b.type!=='spark'){
    if(q.y<=ground+.01){b.mesh.rotation.x*=.4;b.mesh.rotation.z*=.4}
    else {b.mesh.rotation.x+=b.velocity.x*dt*4;b.mesh.rotation.z+=b.velocity.z*dt*3}
    if(b.life<.29)b.mesh.scale.multiplyScalar(Math.max(0,1-dt/.079))
   }
   b.mesh.visible=b.life>0
  }
  const tin=s.rattle||(s.bottle?.decoy?s.bottle:null)
  lure.visible=!!tin
  if(tin){
   lure.position.copy(tin)
   lure.rotation.z=s.rattle?1.5+Math.sin(time*46)*clamp(.27-tin.timer):time*9
  }
  bottle.visible=!!s.bottle&&!s.bottle.decoy
  if(s.bottle){bottle.position.copy(s.bottle);bottle.rotation.x=time*9;bottle.rotation.z=time*3}
  if(game.drop?.active&&game.drop.phase!=='cabin'){
   const {pilotX:x,pilotZ:z,t}=game.drop
   environment({...s,time:t,p:{...p,x,z}})
  }else if(game.drop?.phase!=='cabin'||game.drop.jump)environment(s,h)
  feet.begin(game)
  for(const a of s.infected){
   const d=dist(p,a)
   let rig=infected.get(a.id)
   if(d>=(low?46:65)){
    if(rig)rig.root.visible=false
    continue
   }
   if(!rig){
    rig=createInfected(a.id);infected.set(a.id,rig);scene.add(rig.root)
   }
   rig.root.visible=true
   rig.root.position.set(a.x,ground(a.x,a.z),a.z)
   rig.root.rotation.y=a.angle;rig.update({...a,ground,dt,time,speed:a.speed,attack:a.attack,dead:a.dead,hit:a.hit,
    mode:a.mode,barrier:a.swing>=0,reach:a.swing>=0&&a.contact?dist(a,a.contact):d,
    impactHigh:a.impactHigh,impactSide:a.impactSide})
   driveBody(rig.root,a,dt,ground,game.layout.space,s.infected)
   feet.draw(rig,a,time,d)
  }
  feet.finish()
  walk+=p.speed*dt*4
  const bounce=still?0:Math.min(1.3,p.speed*.31)
  const sill=game.layout.parts.slice(2,4).some(b=>b.broken&&Math.abs(p.z-b.z)<1.11&&Math.abs(p.x-b.x)<.42)
  const baseY=ground(p.x,p.z)
  if(!game.drop?.active)gear(s,h)
  const head=gaze(game)
  const targetY=baseY+head.eye+(sill?.48:0)-(still?0:h.grab*(.081-.045*h.struggle))
  base=Math.abs(base-targetY)>1.1?targetY:damp(base,targetY,18,dt||.05)
  cam.position.set(head.x,base+Math.sin(walk)*.026*bounce+(still?0:.005*Math.sin(time*2.6)),head.z)
  // The weapon drives the shoulder first, then the head. The simulation
  // retains the actual shot direction while the camera settles against it.
  const delta=dt||1/60
  kick=damp(kick,h.recoil*(p.weapon==='shotgun'?.066:p.stock?.021:.039),31,delta)
  jolt=damp(jolt,h.impact*.026,20,delta)
  roll=damp(roll,h.hurt*(h.hitFrom??.6)*.053+h.impact*.014+h.grab*h.gripSide*(.041-.064*h.struggle),17,delta)
  zoom=damp(zoom,sightWeight(h,p.weapon),25,delta)
  cam.rotation.set(p.pitch-(h.kickLag||0)+(still?0:kick-jolt),p.yaw,
   still?0:.007*Math.cos(walk*.5)*bounce+roll-h.lean*.112,'YXZ')
  cam.fov=(cam.aspect<.85?76:(s.walk?59:66))-zoom*17+Math.max(0,p.speed-3)*.88;cam.updateProjectionMatrix()
  const cabin=game.drop?.phase==='cabin'
  const ahead=game.drop?.active||s.walk?null:game.layout.space.ray(head,-Math.sin(p.yaw),-Math.cos(p.yaw),.77,base-.11,Math.tan(p.pitch))
  const obstruction=ahead?clamp((.77-ahead.t)/.45):0
  uniforms.lampPower.value=torch.update(p,h,delta,obstruction,still,head,s.infected)
  body.update({...h,ground,x:p.x,z:p.z,baseY,obstruction,health:p.health,bandaged:p.bandaged,stamina:p.stamina,vx:p.vx,vz:p.vz,hidden:!!game.drop?.active&&!cabin,empty:s.walk||cabin,dt,time,speed:still?0:cabin&&game.drop.jump?3:p.speed,weapon:p.weapon,minutes,pitch:p.pitch,yaw:p.yaw,eye:p.eye,rounds:p.weapon==='shotgun'?p.loaded:p.ammo,reserve:p.weapon==='shotgun'?p.shells:p.reserve,stock:p.stock,wrap:p.wrap})
  uniforms.aerial.value=0
  game.drop?.draw(still,uniforms,sun,sky)
  if(top)top.visible=!!game.drop.active&&cam.position.y>10
  renderer.setRenderTarget(target);renderer.render(scene,cam)
  renderer.setRenderTarget(null);renderer.render(pass,screen)
 }
 return {draw,resize,chips}
}
