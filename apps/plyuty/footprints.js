import * as T from './three.js'
import {clamp} from './physics.js'

// A single multiply pass for contact shade below soles, knees and fallen
// torsos. Project onto the local slope, not a plane at the actor pivot.
export function footprints(scene,ground,low){
 const cap=low?48:112,stamp=new T.Object3D()
 const mesh=new T.InstancedMesh(new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),
  new T.ShaderMaterial({
   transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
   vertexShader:`varying vec2 delta;varying float opacity;
    void main(){
     delta=uv*2.-1.;
     opacity=instanceColor.r;
     gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
    }`,
   fragmentShader:`varying vec2 delta;varying float opacity;
    void main(){float a=max(0.,1.-dot(delta,delta));gl_FragColor=vec4(.008,.006,.009,opacity*a*a*a);}`
  }),cap)
 const tone=new T.Color(),n=new T.Vector3(),up=new T.Vector3(0,1,0),q=new T.Vector3()
 mesh.count=0;mesh.frustumCulled=false;mesh.renderOrder=-2
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 scene.add(mesh)
 const history=new WeakMap(),waves=Array.from({length:6},()=>new T.Vector3(0,0,-5))
 let ring=0
 function ripple(a,x,z,t,step){
  if(step!==undefined&&a.last!==undefined&&step!==a.last&&(!Number.isFinite(step)||step<a.last)){
   waves[ring++%waves.length].set(x,z,t)
  }
  a.last=step
 }
 const parts=['Ankle-1','Ankle1','Pelvis','Spine','Head','Knee-1','Knee1']
 function draw(rig,a,time,d){
  if(d>(low?10:17)||mesh.count>=cap)return
  const {root}=rig
  let cache=history.get(root)
  if(!cache){
   cache={bones:parts.map(name=>root.getObjectByName(name))}
   history.set(root,cache)
  }
  root.updateMatrixWorld(true)
  // The left/right step flag advances only on an audible footfall.
  const planted=cache.bones[a.weaker?1:0]
  q.setFromMatrixPosition(planted.matrixWorld)
  ripple(cache,q.x,q.z,time,a.weaker)
  const count=a.dead||a.kneel||a.crawl?7:2
  for(let i=0;i<count&&mesh.count<cap;i++){
   q.setFromMatrixPosition(cache.bones[i].matrixWorld)
   const {x,z}=q,y=ground(x,z),large=i>=2&&i<=4
   const lift=clamp((q.y-y-(large?.155:.095))/(large?.46:.28))
   if(lift>=1)continue
   const width=(large?.45:.195)+lift*.15
   n.set(ground(x-width,z)-ground(x+width,z),2*width,ground(x,z-width)-ground(x,z+width)).normalize()
   stamp.position.set(x,y+.012,z)
   stamp.quaternion.setFromUnitVectors(up,n)
   stamp.rotateY(a.angle)
   stamp.scale.set(width,1,width*(large?1.23:1.54))
   stamp.updateMatrix()
   mesh.setMatrixAt(mesh.count,stamp.matrix)
   mesh.setColorAt(mesh.count++,tone.setScalar((large?.46:.61)*(1-lift)*clamp(((low?10:17)-d)/3)))
  }
 }
 const player={}
 function begin(game){
  mesh.count=0
  const {p,time}=game.s
  ripple(player,p.x,p.z,time,game.step)
 }
 function finish(){
  mesh.visible=mesh.count>0
  if(mesh.visible){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true}
 }
 return {begin,draw,finish,waves}
}
