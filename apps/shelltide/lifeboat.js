import * as T from './three.js'
import {crab,foe} from './cast.js'
import {harbour,seasons} from './harbour.js'
import {sea,swell} from './glaze.js'
import {balance,ripples} from './ripples.js'

// Two boats tow the ends of a clothesline. The launch vector is normal
// to the stretched line, so steering one boat affects both axes.
const {PI,sin,cos,hypot,atan2,max,min,exp}=Math
const clamp=(v,a,b)=>max(a,min(b,v))
const ivory=0xfff2c7,red=0xd83d22,blue=0x1461ac,gold=0xffb421,teal=0x11878d,mint=0x63ff9d,ink=0x1d4356
const homes=[
  [-.6,-1.64,.33,'urchin',0,0],[-4.44,-3.42,.96,'eel',0,0],
  [4.6,-.92,.45,'urchin',.74,0],[.36,-4.05,1.2,'seal',0,1.6],
  [-3.97,-1.4,.2,'urchin',.86,-1.4],[3.27,-3.74,.54,'eel',1.23,1.23]
]
const range=.95
function landing(s){
  const [x,z,y,who,drift,wind]=homes[min(homes.length-1,s.stage)]
  return {x:x+drift*sin(s.time*.86),z,y,who,wind}
}
function aim(s){
  const [a,b]=s.pair
  const x=(a.x+b.x)/2,z=(a.z+b.z)/2,dx=b.x-a.x,dz=b.z-a.z
  const {y,wind}=landing(s)
  return {x,z,y:.48,tx:x+1.24*dz+wind,tz:z-1.24*dx,ty:y+.08,wind}
}
function arc(g,flight,p){
  const u=clamp(flight/range,0,1)
  p.set(g.x+(g.tx-g.x)*u-g.wind*u*(1-u),g.y+(g.ty-g.y)*u+11*u*(1-u),g.z+(g.tz-g.z)*u)
}
export function lifeboat(index,fx,done,restored){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1.7,.2,94)
  const local=restored||{stage:0,time:0,pair:[-1,1].map(k=>({x:k*1.55-.35,z:2.67,vx:0,vz:0,ready:0})),shot:null,rescue:0,miss:0}
  const s=structuredClone(local),keys=[{},{}]
  const town=harbour(15,11,0,8),water=sea(seasons[0])
  const foam=ripples(scene,'boat',water.position.y),riders=[balance(),balance()]
  scene.background=new T.Color(0x96d9df)
  scene.fog=new T.Fog(0xf4dec9,19,34)
  const sun=new T.DirectionalLight(0xffe8c5,2.12)
  sun.position.set(-5,9,4);sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-9,right:9,top:9,bottom:-9,near:.2,far:30})
  sun.shadow.mapSize.set(1024,1024);sun.shadow.bias=-.00022;sun.shadow.normalBias=.014
  const rim=new T.DirectionalLight(0xffe9bf,1.35);rim.position.set(1,4,-6)
  scene.add(sun,rim,town,water,new T.HemisphereLight(0xfffaed,0xffb47e,1.55))
  const shapes=new Map(),paint=new Map()
  function group(parent=scene){
    const g=new T.Group();parent.add(g);return g
  }
  function dye(color){
    if(!paint.has(color))paint.set(color,new T.MeshPhongMaterial({color,shininess:52}))
    return paint.get(color)
  }
  function part(g,id,make,color,x,y,z,w=1,h=w,d=w){
    if(!shapes.has(id))shapes.set(id,make())
    const o=new T.Mesh(shapes.get(id),dye(color))
    o.position.set(x,y,z);o.scale.set(w,h,d)
    o.castShadow=o.receiveShadow=true;g.add(o);return o
  }
  const pearl=(g,...p)=>part(g,'pearl',()=>new T.SphereGeometry(1,16,9),...p)
  const box=(g,...p)=>part(g,'box',()=>new T.RoundedBoxGeometry(1,1,1,1,.14),...p)
  const disk=(g,...p)=>part(g,'disk',()=>new T.CylinderGeometry(1,1,1,32),...p)
  function hoop(g,c,r,t,y){
    const o=part(g,'hoop'+r+'-'+t,()=>new T.TorusGeometry(r,t,8,42),c,0,y,0)
    o.rotation.x=PI/2;return o
  }
  // Fuse the fixed lacquer and brass pieces of each little vessel into
  // one vertex-coloured mesh. Keep moving oars and signals articulated.
  function hull(root){
    const pieces=[]
    root.updateWorldMatrix(true,true)
    const inv=root.matrixWorld.clone().invert()
    root.traverse(m=>{
      if(!m.isMesh)return
      const g=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone()
      g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,m.matrixWorld))
      const n=g.attributes.position.count,c=m.material.color
      const tint=new T.BufferAttribute(new Float32Array(3*n),3)
      for(let j=0;j<n;j++)tint.setXYZ(j,c.r,c.g,c.b)
      g.setAttribute('color',tint);g.deleteAttribute('uv')
      pieces.push(g)
    })
    const merged=T.mergeGeometries(pieces)
    for(const g of pieces)g.dispose()
    root.clear()
    shapes.set(merged,merged)
    if(!paint.has('enamel'))paint.set('enamel',new T.MeshPhongMaterial({vertexColors:true,specular:0x41301c,shininess:37}))
    const m=new T.Mesh(merged,paint.get('enamel'))
    m.castShadow=m.receiveShadow=true
    root.add(m)
  }
  // A regatta line between the two far piers. The centre is deliberately
  // high to leave the entire flight and landing disc clear.
  const arch=group()
  for(const d of [-1,1]){
    disk(arch,ink,d*7.33,.93,-5.69,.114,2.58,.114)
    for(let n=0;n<4;n++)disk(arch,ivory,d*7.33,.26+n*.5,-5.69,.12,.18,.12)
    pearl(arch,gold,d*7.33,2.29,-5.69,.2)
    disk(arch,teal,d*7.33,-.13,-5.69,.33,.41,.33)
  }
  for(let j=-14;j<=14;j++){
    const h=1.63+j*j*.0029
    box(arch,ink,j*.506,h,-5.69,.536,.032,.032).rotation.z=j*.011
    const signal=part(arch,'pennant',()=>new T.ConeGeometry(.26,.458,4),[ivory,red,gold,teal][(j+14)%4],j*.506,h-.24,-5.69)
    signal.rotation.set(.14,0,PI+.12*sin(j))
  }
  hull(arch)
  const boundary=group()
  for(let n=0;n<17;n++){
    const x=(n-8)*.86
    pearl(boundary,n%2?ivory:gold,x,0,0,.085,.102,.085)
    if(n!==16)box(boundary,ink,x+.43,-.018,0,.76,.023,.023)
  }
  hull(boundary)
  const boats=[red,blue].map((c,i)=>{
    const raft=group(),actor=crab(i)
    part(raft,'cup',()=>new T.LatheGeometry([[0,-.3],[.54,-.22],[.74,.09],[.72,.15],[.64,.15],[.58,.01],[0,.01]].map(p=>new T.Vector2(...p)),30),ivory,0,0,0)
    hoop(raft,c,.708,.069,.115);hoop(raft,gold,.632,.034,-.06)
    for(let n=0;n<10;n++)pearl(raft,n%2?c:gold,.708*cos(PI*n/5),.05,.708*sin(PI*n/5),.046)
    disk(raft,0xc76532,0,.043,0,.62,.085,.62)
    for(let j=-3;j<=3;j++)box(raft,j%2?0xffc475:0xf79a55,0,.083,.155*j,2*Math.sqrt(.32-(j*.155)**2),.04,.143)
    for(const d of [-1,1]){
      const hinge=box(raft,ink,.713*d,.168,0,.18,.15,.223)
      hinge.rotation.z=d*.15
      pearl(raft,gold,.736*d,.255,0,.068)
    }
    hull(raft)
    const paddle=group(raft),dir=i?1:-1
    paddle.position.set(dir*.73,.192,0)
    box(paddle,0x97552f,dir*.17,0,0,1.021,.058,.058)
    pearl(paddle,ivory,dir*.68,0,0,.28,.055,.15)
    pearl(paddle,c,dir*.76,0,0,.226,.057,.143)
    box(paddle,gold,dir*.46,0,0,.067,.088,.129)
    hull(paddle)
    actor.rotation.y=i?-.39:.39;actor.position.y=.108;actor.scale.setScalar(1.13);raft.add(actor)
    const wake=hoop(raft,ivory,.82,.027,-.216)
    const rod=box(scene,c,0,0,0,.01,.074,.06)
    return {raft,actor,wake,rod,paddle}
  })
  const ring=group()
  hoop(ring,red,.375,.119,0)
  for(let n=0;n<4;n++){
    const band=part(ring,'band',()=>new T.TorusGeometry(.375,.122,8,8,.7),ivory,0,0,0)
    band.rotation.set(PI/2,0,n*PI/2-.35)
  }
  hoop(ring,ink,.542,.018,0)
  for(let j=0;j<4;j++){
    const a=PI*j*.5
    box(ring,gold,.501*cos(a),0,.501*sin(a),.114,.057,.061).rotation.y=-a
  }
  hull(ring)
  const roof=group()
  disk(roof,0xcc6e3f,0,-1.1,0,1.29,2,1.29)
  for(let i=0;i<12;i++){
    const a=i*PI/6
    const p=box(roof,i%2?ivory:teal,1.29*sin(a),-.58,1.29*cos(a),.35,.68,.064)
    p.rotation.y=a
  }
  disk(roof,ivory,0,-.108,0,1.39,.19,1.39)
  hoop(roof,gold,1.33,.07,-.059)
  disk(roof,ink,0,-.007,0,1.232,.038,1.232)
  disk(roof,0xf9ce82,0,.018,0,.962,.027,.962)
  hoop(roof,ivory,.883,.033,.037)
  for(let j=0;j<16;j++){
    const a=PI*j/8
    pearl(roof,ink,1.255*sin(a),.024,1.255*cos(a),.041)
    const spoke=box(roof,j%2?0xffe5a0:0xd6803d,.62*sin(a),.042,.62*cos(a),.084,.028,.381)
    spoke.rotation.y=a
  }
  hull(roof)
  const target=hoop(roof,gold,1.078,.075,.074)
  const pennant=group(roof)
  disk(pennant,ink,0,.67,0,.037,1.36,.037)
  pearl(pennant,gold,0,1.38,0,.083)
  const flag=group(pennant)
  flag.position.y=1.16
  for(let j=0;j<5;j++)box(flag,j%2?ivory:red,.087+.165*j,0,0,.168,.33-j*.043,.063)
  hull(flag)
  const people=['urchin','eel','seal'].map(k=>{
    const p=foe(k);p.scale.setScalar(1.34);roof.add(p);return p
  })
  const trail=Array.from({length:19},(_,j)=>pearl(scene,ivory,0,0,0,.056+.012*(j%2)))
  const eye=new T.Vector3(),bead=new T.Vector3()
  const shadow=group()
  const sight=hoop(shadow,ivory,.53,.04,.018)
  box(shadow,ink,0,.01,0,.44,.051,.097);box(shadow,ink,0,.01,0,.097,.051,.44)

  let stopped=false
  const oars=[1.26,.64]
  function press(i,k,down){
    if(!keys[i])return
    keys[i][k]=down
    if(k==='act'&&down&&!s.shot)s.pair[i].ready=1
  }
  function step(dt){
    s.time+=dt;s.miss=max(0,s.miss-dt)
    if(s.rescue){
      s.rescue+=dt
      if(s.rescue>1){
        s.rescue=0;s.shot=null;s.stage++
        s.pair.forEach(p=>p.ready=0)
        if(s.stage===homes.length){stopped=true;fx('win',0)}
      }
      return
    }
    for(const [i,p] of s.pair.entries()){
      const startX=p.x,startZ=p.z
      const k=keys[i]
      const dx=Number(!!k.right)-Number(!!k.left),dz=Number(!!k.down)-Number(!!k.up)
      const speed=(k.alt?1.16:4.05)/max(1,hypot(dx,dz))
      const a=1-exp(-dt*11)
      p.vx+=(dx*speed-p.vx)*a;p.vz+=(dz*speed-p.vz)*a
      p.x=clamp(p.x+p.vx*dt,i?-3.33:-6.5,i?6.5:3.33)
      p.z=clamp(p.z+p.vz*dt,1.13,4.41)
      p.ready=k.act?1:max(0,p.ready-dt)
      // Mute paddles when the two hulls brace against one another.
      const blocked=s.pair[1].x-s.pair[0].x<=1.48&&dx*(i?-1:1)>0
      const span=hypot(blocked?0:p.x-startX,p.z-startZ)
      if((dx||dz)&&span>dt*.42){
        oars[i]+=span
        if(oars[i]>1.9){
          fx('stroke',i,'water',min(1,span/(dt*4.05)))
          oars[i]=0
        }
      }
    }
    const [a,b]=s.pair
    if(b.x-a.x<1.48){
      const mid=(b.x+a.x)*.5
      a.x=mid-.74;b.x=mid+.74
    }
    if(!s.shot&&a.ready&&b.ready){
      s.shot={...aim(s),flight:0}
      fx('jump',0)
    }
    if(!s.shot)return
    const q=s.shot;q.flight+=dt
    if(q.flight>=range){
      const l=landing(s)
      if(hypot(q.tx-l.x,q.tz-l.z)<1.4){s.rescue=dt;fx('rescue',1)}
      else if(q.flight>range+.19){
        foam.event({type:'fall'},{x:q.tx,z:q.tz})
        s.shot=null;s.miss=1.32;fx('fall',0);s.pair.forEach(p=>p.ready=0)
      }
    }
  }
  function view(aspect,reduced,dt=0){
    const l=landing(s),q=s.shot||aim(s),t=reduced?0:s.time
    const ready=hypot(q.tx-l.x,q.tz-l.z)<1.4
    const zoom=max(1,1.64/aspect)
    camera.aspect=aspect;camera.position.set(0,11.9*zoom,12.6*zoom)
    camera.lookAt(0,.27,.15);camera.updateProjectionMatrix()
    water.material.uniforms.time.value=t
    roof.position.set(l.x,l.y+.04*sin(t*2),l.z)
    target.material=dye(ready||s.rescue?mint:gold)
    boundary.position.set(0,-.21+.036*sin(t*2),.34)
    boundary.rotation.z=.004*sin(t*1.64)
    pennant.visible=!!l.wind
    pennant.position.set(l.wind>0?.91:-.91,.043,-.54)
    pennant.rotation.y=(l.wind>0?0:PI)+.24*sin(t*5)
    flag.rotation.z=.14*sin(t*8)-.047
    for(const p of people){
      p.visible=p.name===l.who
      if(!p.visible)continue
      p.userData.pose({time:t,mood:s.rescue?'happy':'shock',action:s.rescue?.85:.36+.21*sin(t*5)})
      p.position.y=.06+sin(s.rescue*PI)*.75
      p.rotation.y=.16*sin(t*2.5)-.14*l.x
    }
    const start=aim(s)
    for(const [i,{raft,wake,rod,actor,paddle}] of boats.entries()){
      const p=s.pair[i],v=hypot(p.vx,p.vz)/4
      raft.position.set(p.x,-.045+(reduced?0:.66*swell(p.x,p.z,t)+.015*sin(t*2+i)),p.z)
      raft.rotation.set(reduced?0:-p.vz*.025,0,reduced?0:-p.vx*.03+.024*sin(t*2))
      wake.scale.setScalar(1+.09*sin(t*5)+.16*v)
      wake.material=dye(p.ready?mint:ivory)
      const rowing=reduced?0:min(1,v)
      paddle.rotation.z=(i?1:-1)*(-.38+rowing*.44*sin(t*10))
      paddle.rotation.y=(i?1:-1)*(.21+.54*rowing*cos(t*10))
      const motion=riders[i](p,actor.rotation.y,dt,reduced)
      motion.lookX=clamp((l.x-p.x)*.21,-1,1)
      motion.lookY=s.shot?.81:.22
      motion.reach=s.shot?0:p.ready*.83
      motion.event=s.rescue?'win':s.shot?'pass':null
      motion.phase=s.rescue||min(1,(q.flight||0)*3)
      actor.userData.pose({time:t,motion,action:s.shot?0:p.ready*.9,mood:s.rescue?'happy':'calm'})
      rod.position.set((p.x+start.x)*.5,.38,(p.z+start.z)*.5)
      rod.scale.x=hypot(start.x-p.x,start.z-p.z)
      rod.rotation.y=-atan2(start.z-p.z,start.x-p.x)
      rod.material=dye(p.ready?mint:i?blue:red)
    }
    // A steep launch can put the dotted guide over the stranded face.
    // Cut a gap in screen space without changing the path of the ring.
    camera.updateMatrixWorld()
    eye.set(l.x,l.y+.64,l.z).project(camera)
    for(const [j,d] of trail.entries()){
      d.visible=!s.shot
      if(d.visible){
        arc(q,range*(j+(t*3)%1)/trail.length,d.position)
        bead.copy(d.position).project(camera)
        d.visible=hypot((bead.x-eye.x)*aspect,bead.y-eye.y)>.098/zoom
        d.material=dye(ready?mint:j%2?ivory:gold)
      }
    }
    shadow.visible=!s.shot
    shadow.position.set(q.tx,q.ty,q.tz)
    sight.material=dye(ready?mint:ivory)
    arc(q,q.flight||0,ring.position)
    if(q.flight>range&&!s.rescue)ring.position.y-=6*(q.flight-range)
    if(s.rescue)ring.position.set(l.x,l.y+.31+sin(s.rescue*PI)*.75,l.z)
    ring.rotation.x=s.shot&&!s.rescue?PI*2*min(1,q.flight/range):.25
    ring.rotation.y=t*.5
    ring.scale.setScalar(1+.56*min(1,s.rescue*7))
  }
  function tick(dt,aspect,reduced){
    if(stopped)return
    for(let r=min(dt,.12);r>0&&!stopped;r-=1/120)step(min(1/120,r))
    if(stopped){done();return}
    view(aspect||1.78,reduced,dt)
    foam.tick(s.pair,dt,s.time,reduced)
  }
  function dispose(){
    stopped=true
    foam.dispose()
    for(const obj of [...shapes.values(),...paint.values(),sun.shadow])obj.dispose()
    for(const root of [town,water])root.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
    scene.traverse(o=>{if(o.name==='Smile'&&o.isMesh)o.geometry.dispose()})
    scene.clear()
  }
  function goal(){
    const prefix=(s.stage+1)+' / 6 · '
    if(s.rescue)return 'Поймал! Ещё один на плаву!'
    if(s.shot)return prefix+'Круг в полёте'
    const l=landing(s),q=aim(s)
    if(hypot(q.tx-l.x,q.tz-l.z)<1.4)return prefix+'Вместе нажмите «Бросить»'
    if(s.miss)return 'Мимо! Передвиньте лодки и попробуйте ещё'
    if(l.wind)return prefix+'Ветер '+(l.wind>0?'вправо':'влево')+' · Возьмите упреждение'
    if(Math.abs(q.tx-l.x)>1.2)return prefix+'Сместитесь '+(l.x<q.tx?'влево':'вправо')+' за крышей'
    return prefix+(q.tz>l.z?'Разойдитесь, чтобы бросить дальше':'Сблизьтесь для ближнего броска')
  }
  view(1.78,false)
  return {scene,camera,press,tick,dispose,title:'Бельевая рогатка',act:'Бросить',alt:'Точнее',
    hint:'Народ застрял на крышах! В лодке нашлась бельевая резинка. Разведите лодки, чтобы запустить спасательный круг дальше. Сдвиньтесь вперёд или назад по одному, чтобы повернуть прицел. Когда дуга позеленеет, бросайте вдвоём. Удерживайте «Точнее» для медленного хода.',
    get cue(){
      if(s.shot||s.rescue)return null
      const l=landing(s),q=aim(s)
      return hypot(q.tx-l.x,q.tz-l.z)<1.4?['act',(s.stage+1)+'/6','act']:null
    },
    get goal(){return goal()},save:()=>structuredClone(s),snapshot:()=>({...s,target:landing(s),aim:aim(s),index})}
}
