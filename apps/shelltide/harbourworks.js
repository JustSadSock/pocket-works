// The rotating boatswain's instruments are part of the physical scenery.
// Each moving assembly shares one indexed mesh, including trim and fittings.
import * as T from './three.js'
const {PI,sin,cos,min,max,exp}=Math
const tau=2*PI
const ink=0x102e43,gold=0xf49e24,ivory=0xfff7cf,bright=0xffdc74,wood=0xbc682f
const paints=[0xea3920,0x0869cf,0xffb323,0x03b995],membrane=0x45ffbd
const approach=(v,target,dt)=>v+(target-v)*(1-exp(-dt*14))
function group(parent,x=0,y=0,z=0){
  const o=new T.Group()
  parent.add(o)
  o.position.set(x,y,z)
  return o
}
// Join all fixed parts of a moving assembly at construction time.
class Casting {
  constructor(){
    this.points=[];this.normals=[];this.rgb=[];this.index=[]
  }
  add(shape,color,x=0,y=0,z=0,rx=0,ry=0,rz=0){
    shape.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz,'YXZ')))
    const {position:p,normal:n}=shape.attributes,base=this.points.length/3
    const {r,g,b}=new T.Color(color)
    for(let i=0;i<p.count;i++){
      this.points.push(p.getX(i)+x,p.getY(i)+y,p.getZ(i)+z)
      this.normals.push(n.getX(i),n.getY(i),n.getZ(i))
      this.rgb.push(r,g,b)
    }
    if(shape.index)for(const v of shape.index.array)this.index.push(base+v)
    else for(let i=0;i<p.count;i++)this.index.push(base+i)
    shape.dispose()
  }
  turn(color,profile,x=0,z=0,steps=28){
    this.add(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),steps),color,x,0,z)
  }
  rod(color,x,y,z,r,h,rx=0,rz=0){
    this.add(new T.CylinderGeometry(r,r,h,12),color,x,y,z,rx,0,rz)
  }
  button(color,x,y,z,r,h=r,d=r){
    this.add(new T.SphereGeometry(1,10,7).scale(r,h,d),color,x,y,z)
  }
  tube(color,pts,r,segments=10){
    const line=new T.CatmullRomCurve3(pts.map(a=>new T.Vector3(...a)))
    this.add(new T.TubeGeometry(line,segments,r,6),color)
  }
  band(color,x,y,z,r,width,rx=PI/2,ry=0){
    this.add(new T.TorusGeometry(r,width,6,28),color,x,y,z,rx,ry)
  }
  plaque(color,coords,h,thick,r=.018){
    const shape=new T.Shape(coords.map(([x,z])=>new T.Vector2(x,-z)))
    this.add(new T.ExtrudeGeometry(shape,{depth:thick,bevelThickness:r,bevelSize:r,bevelSegments:2}),color,0,h,0,-PI/2)
  }
  build(){
    const g=new T.BufferGeometry()
    for(const [attr,values] of [['position',this.points],['normal',this.normals],['color',this.rgb]])
      g.setAttribute(attr,new T.Float32BufferAttribute(values,3))
    g.setIndex(this.index)
    return g
  }
}

// Each instrument has a visual language even at the most distant zoom:
// a notched compass, a shield-shaped clue, a mooring ring, or a toothed jaw.
function paint(type,color,reverse){
  const tile=document.createElement('canvas')
  tile.width=tile.height=384
  const c=tile.getContext('2d')
  c.translate(192,192);c.scale(1.5,1.5)
  const navy='#122940',cream='#fff7d5',brass='#ffbc42',lit='#67ffd5'
  const enamel='#'+color.toString(16).padStart(6,'0')
  const light=color===paints[2]?navy:cream
  function disc(r,fill,x=0,z=0){
    c.fillStyle=fill;c.beginPath();c.arc(x,z,r,0,tau);c.fill()
  }
  function band(r,w,fill){
    c.strokeStyle=fill;c.lineWidth=w;c.beginPath();c.arc(0,0,r,0,tau);c.stroke()
  }
  function path(d,fill){c.fillStyle=fill;c.fill(new Path2D(d))}
  function turn(n,f){
    c.save()
    for(let j=0;j<n;j++){f(j);c.rotate(tau/n)}
    c.restore()
  }
  if(type==='anchor'||type==='dial'){
    disc(127,navy);disc(122,brass);disc(118,cream);disc(114,enamel)
    turn(12,()=>{disc(4,navy,0,-106);disc(2.6,brass,0,-107)})
    band(96,3,light)
    if(type==='anchor'){
      path('M-9 40V-30H-34V-46H34V-30H9V40Q24 39 42 19L29 16L60 -12L65 31L56 26Q40 51 10 57L0 68L-10 57Q-40 51 -56 26L-65 31L-60 -12L-29 16L-42 19Q-24 39 -9 40Z',light)
      disc(20,light,0,-57);disc(9,enamel,0,-57)
    }else{
      disc(91,navy)
      turn(32,j=>{c.fillStyle=cream;c.fillRect(-1.5,-86,3,j%4?7:16)})
      turn(4,()=>{
        path('M-7 -89L0 -73L7 -89Z',brass)
        path('M0 -63L18 -19L0 -3L-18 -19Z','#286c72')
        path('M0 -63L18 -19L0 -3Z','#439c89')
      })
      turn(4,()=>{disc(9,navy,0,-106);disc(6,cream,0,-106)})
    }
  }
  if(type==='clue'){
    path('M-102 -112H102L120 -82V72L0 124L-120 72V-82Z',navy)
    path('M-98 -106H98L114 -80V69L0 117L-114 69V-80Z',brass)
    path('M-93 -99H93L107 -77V64L0 109L-107 64V-77Z',enamel)
    band(90,6,light);disc(84,navy)
    for(const s of [-1,1])for(const z of [-79,51])disc(5,brass,s*91,z)
  }
  if(type==='wheel'){
    if(reverse)c.scale(-1,1)
    band(102,48,navy);band(102,40,brass);band(102,34,cream);band(102,27,enamel)
    turn(6,()=>{
      path('M-21 -113L3 -114L26 -102L3 -90L-21 -91L1 -102Z',light)
      path('M-43 -106L-26 -111L-14 -102L-23 -97L-40 -94Z',light)
    })
  }
  if(type==='teeth'){
    disc(126,'#a2082142');band(111,30,navy);band(111,23,'#f73a30')
    turn(12,()=>path('M-17 -120L0 -88L17 -120Z',cream))
    disc(58,'#5e1021e3');band(58,7,'#ff6952')
    turn(4,()=>path('M-11 -1L-11 -30L0 -45L11 -30L11 -1Z','#ff6043'))
    disc(14,navy);disc(8,brass)
  }
  if(type==='spark'){
    const g=c.createRadialGradient(0,0,18,0,0,128)
    g.addColorStop(0,'#ffffda');g.addColorStop(.47,enamel+'cc');g.addColorStop(1,enamel+'00')
    disc(128,g);disc(66,navy);disc(58,enamel);disc(43,cream);disc(29,'#fff')
    turn(4,()=>path('M-14 -18L0 -86L14 -18Z',cream))
  }
  if(type==='flare'){
    const g=c.createRadialGradient(0,0,32,0,0,123)
    g.addColorStop(0,'#ff741483');g.addColorStop(.93,'#ff211aaf');g.addColorStop(1,'#ff7510ee')
    disc(127,g)
    path('M-13 -73H13L7 8H-7Z',cream)
    disc(10,cream,0,31)
  }
  if(type==='cleared'){
    disc(126,navy);disc(120,brass);disc(111,'#005b61');band(98,6,lit)
    path('M-69 6L-48 -14L-19 12L49 -54L69 -32L-19 54Z',lit)
  }
  if(type==='glow'){
    const g=c.createRadialGradient(0,0,12,0,0,128)
    for(const [i,a] of [[0,'d6'],[.4,'6a'],[1,'00']])g.addColorStop(i,lit+a)
    disc(128,g)
  }
  const tex=new T.CanvasTexture(tile)
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
  return tex
}

export function harbourWorks(scene){
  let last,root,actors
  const shapes=new Map(),materials=new Map()
  function clear(){
    root?.removeFromParent()
    root?.traverse(o=>{if(o.isInstancedMesh)o.dispose()})
    for(const g of shapes.values())g.dispose()
    for(const m of materials.values()){m.map?.dispose();m.dispose()}
    shapes.clear();materials.clear()
    actors=root=last=null
  }
  function mesh(parent,key,build,material,x=0,y=0,z=0){
    if(!shapes.has(key))shapes.set(key,build())
    const m=new T.Mesh(shapes.get(key),materials.get(material))
    m.position.set(x,y,z)
    parent.add(m)
    return m
  }
  function cast(parent,name,paint,x=0,y=0,z=0){
    if(!materials.has('bronze'))materials.set('bronze',new T.MeshPhongMaterial({
      vertexColors:true,shininess:42,specular:0x51402e
    }))
    const m=mesh(parent,name,()=>{
      const c=new Casting()
      paint(c)
      return c.build()
    },'bronze',x,y,z)
    m.castShadow=m.receiveShadow=true
    return m
  }
  function artwork(type,color,reverse=false){
    const id=type+':'+color+':'+reverse
    if(!materials.has(id))materials.set(id,new T.MeshBasicMaterial({
      map:paint(type,color,reverse),transparent:true,depthWrite:false
    }))
    return id
  }
  function face(parent,type,color,r,y,reverse=false){
    const id=artwork(type,color,reverse)
    const m=mesh(parent,'plane',()=>new T.PlaneGeometry(2,2),id,0,y,0)
    m.rotation.x=-PI/2
    m.scale.set(r,r,1)
    m.renderOrder=1
    return m
  }
  function light(parent,r,w,y,color=membrane){
    if(!materials.has(color))materials.set(color,new T.MeshBasicMaterial({color}))
    const m=mesh(parent,'rim'+r+':'+w,()=>new T.TorusGeometry(r,w,6,42),color,0,y,0)
    m.rotation.x=-PI/2
    return m
  }
  function pointed(parent,color){
    return cast(parent,'pointer'+color,b=>{
      // Split-facet compass needle with a shell stud and a brass counterweight.
      const arrow=[[-.69,-.05],[0,-1.04],[.69,-.05],[.245,-.21],[.16,.77],[-.16,.77],[-.245,-.21]]
      b.plaque(ink,arrow,.012,.025,.06)
      b.plaque(bright,arrow,.088,.034)
      b.plaque(color,arrow.map(([x,z])=>[x*.82,z*.83]),.125,.035)
      b.plaque(ivory,[[-.33,-.298],[0,-.766],[.33,-.298],[0,-.447]],.172,.009,.004)
      b.button(ink,0,.20,.105,.225,.073)
      b.button(gold,0,.225,.105,.175,.102)
      b.button(ivory,-.055,.322,.084,.044,.012)
      b.band(gold,0,.141,.615,.141,.032)
    })
  }
  function signal(parent,r,y){
    const lamp=group(parent,0,y,0)
    light(lamp,r,.055,0)
    const mist=face(lamp,'glow',membrane,r*1.5,.025)
    mist.renderOrder=2
    mist.scale.setScalar(r*1.42)
    return lamp
  }
  function dial(n,g,color,clue,follower){
    if(clue)g.position.z-=3.36
    const faceplate=group(g)
    let pennant,companion
    if(clue){
      // Swallow-tail signboard. Its arrow is stationary and sits above deck.
      cast(g,'mast'+color,b=>{
        for(const sign of [-1,1]){
          const x=sign*1.12
          b.turn(ink,[[0,.03],[.22,.03],[.22,.185],[.145,.23],[.099,.29],[.092,1.36],[0,1.39]],x,-.36,10)
          b.rod(gold,x,.24,-.36,.169,.065)
          b.rod(wood,x,1.26,-.36,.104,1.87)
          b.button(gold,x,2.23,-.36,.134)
          for(const y of [1.65,1.82,1.99])b.rod(color,x,y,-.36,.112,.096)
        }
        b.rod(gold,0,1.968,-.356,.108,2.62,0,PI/2)
        b.rod(ink,0,.47,.12,.137,2.65,0,PI/2)
        b.tube(wood,[[-1.13,.25,-.36],[0,.066,.25],[1.13,.25,-.36]],.09)
      })
      cast(g,'staff',b=>{
        b.rod(ink,1.124,2.662,-.359,.049,1.92)
        b.button(bright,1.124,3.634,-.359,.116)
      })
      pennant=cast(g,'read'+color,b=>{
        b.plaque(ink,[[0,-.373],[1.43,-.382],[.988,0],[1.42,.373],[0,.385]],0,.023)
        b.plaque(color,[[0,-.317],[1.25,-.304],[.854,0],[1.231,.306],[0,.303]],.041,.023)
        b.plaque(ivory,[[.201,0],[.323,-.112],[.429,-.018],[.72,-.255],[.798,-.114],[.422,.191]],.072,.014)
      },1.16,3.25,-.35)
      pennant.rotation.x=.9
      faceplate.position.set(0,1.14,.07)
      faceplate.rotation.x=.552
      face(faceplate,'clue',color,1.61,.055)
    }else{
      cast(g,'capstan'+color,b=>{
        b.turn(ink,[[0,.013],[1.827,.013],[1.83,.084],[1.74,.145],[0,.145]],0,0,48)
        b.band(gold,0,.093,0,1.8,.048)
        for(let i=0;i<4;i++){
          const a=i*PI/2
          b.button(color,1.84*sin(a),.125,1.84*cos(a),.155,.101)
          b.button(bright,1.84*sin(a),.205,1.84*cos(a),.073,.052)
        }
      })
      face(faceplate,'dial',color,1.802,.153)
      if(follower)companion=cast(faceplate,'gear'+follower.color,b=>{
        const c=paints[follower.color]
        b.rod(ink,0,.072,0,.753,.126)
        for(let i=0;i<8;i++){
          const a=tau*i/8
          b.add(new T.BoxGeometry(.259,.128,.303),c,.764*sin(a),.075,.764*cos(a),0,a)
        }
        b.band(c,0,.138,0,.524,.15)
        b.band(bright,0,.209,0,.444,.047)
        b.button(gold,0,.216,0,.197,.08)
      },1.699,0,1.73)
    }
    const needle=pointed(faceplate,color)
    needle.scale.set(clue?.985:1.31,clue?.86:.312,clue?.985:1.31)
    needle.position.y=clue?.063:.16
    if(!clue){
      cast(needle,'direction'+color,b=>{
        b.plaque(ink,[[-.484,-1.36],[0,-1.843],[.484,-1.36],[0,-1.177]],.121,.043)
        b.plaque(color,[[-.35,-1.392],[0,-1.732],[.35,-1.392],[0,-1.256]],.2,.03)
        b.plaque(ivory,[[-.21,-1.413],[0,-1.647],[.21,-1.413]],.263,.03)
      })
    }
    const lamp=signal(faceplate,clue?1.071:1.742,.225)
    let angle=n.dir*PI/2
    return (t,dt,reduced)=>{
      const a=n.dir*PI/2
      const arc=Math.atan2(sin(a-angle),cos(a-angle))
      angle=reduced?a:approach(angle,angle+arc,dt)
      needle.rotation.y=-angle
      if(companion)companion.rotation.y=angle
      if(pennant){
        pennant.visible=n.on
        pennant.scale.x=reduced?1:approach(pennant.scale.x,n.on?1:.015,dt)
        pennant.rotation.y=.148*sin(t*2.9+n.x)
      }
      lamp.visible=n.done
      lamp.position.y=(clue?.091:.224)+.032*sin(4*t)
    }
  }
  function pad(n,g,color){
    const plate=group(g)
    cast(g,'socket',b=>{
      b.turn(ink,[[0,.01],[1.597,.01],[1.535,.07],[1.46,.088],[0,.088]],0,0,36)
      b.band(wood,0,.051,0,1.552,.048)
    })
    cast(plate,'pedal',b=>b.turn(gold,[[1.346,0],[1.412,.067],[1.388,.128],[0,.128]],0,0,40))
    const emblem=face(plate,'anchor',color,1.412,.135)
    const clear=face(plate,'cleared',membrane,1.412,.135)
    const lamp=signal(g,1.513,.108)
    return (t,dt,reduced)=>{
      const on=n.on||n.done
      emblem.visible=!n.done
      clear.visible=n.done
      plate.position.y=reduced?(on?0:.06):approach(plate.position.y,on?0:.06,dt)
      lamp.visible=on
      lamp.position.y=.146+(n.done?.02:.054)*sin(t*4)
    }
  }
  function bell(n,g,color,pad){
    const pulse=relay(pad,n,color)
    const emblem=face(g,'anchor',color,1.46,.055)
    const clear=face(g,'cleared',membrane,1.46,.055)
    const lamp=signal(g,1.494,.119)
    const rack=group(g,0,0,-1.935)
    const hinge=group(rack,0,2.16,-.35)
    hinge.rotation.x=-.235
    cast(rack,'gantry'+color,b=>{
      for(const sign of [-1,1]){
        const x=1.186*sign
        b.turn(ink,[[.314,.02],[.281,.185],[.166,.26],[.134,.36],[.129,2.48],[.065,2.74],[0,2.74]],x,-.35,10)
        b.rod(wood,x,1.27,-.35,.156,1.762)
        b.rod(color,x,1.385,-.35,.163,1.173)
        for(const y of [.378,.667,1.886,2.084,2.445])b.rod(gold,x,y,-.35,.179,.077)
        b.button(gold,x,2.693,-.35,.133,.192)
        b.tube(wood,[[x,1.594,-.35],[x*.823,2.015,-.35],[x*.515,2.272,-.35]],.078,6)
      }
      b.rod(ink,0,2.316,-.35,.167,2.921,0,PI/2)
      b.rod(bright,0,2.337,-.35,.176,1.73,0,PI/2)
      b.band(gold,0,2.152,-.35,.189,.049,0)
    })
    cast(hinge,'bell'+color,b=>{
      b.turn(gold,[[.647,-1.18],[.742,-1.174],[.767,-1.082],[.598,-.94],[.49,-.738],
        [.441,-.592],[.414,-.299],[.366,-.211],[.227,-.137],[.108,-.11],[.083,.024],[.001,.024]])
      b.band(bright,0,-1.105,0,.747,.035)
      b.band(ink,0,-.939,0,.59,.039)
      b.band(color,0,-.805,0,.523,.088)
      b.band(bright,0,-.695,0,.477,.027)
      b.band(ink,0,-.309,0,.406,.034)
      b.turn(ink,[[0,-1.173],[.695,-1.174],[0,-1.205]])
      b.rod(ink,0,-1.275,0,.056,.48)
      b.button(gold,0,-1.447,0,.175)
    })
    const crest=face(hinge,'anchor',color,.356,-.605)
    crest.position.z=.49;crest.rotation.x=-.37
    const rings=[0,1].map(()=>light(hinge,.789,.042,-1.114))
    let ready=n.on||n.done,hit=n.done,age=2
    return (t,dt,reduced)=>{
      const on=n.done||n.on
      pulse(on&&!ready,dt,reduced)
      if((n.done&&!hit)||(on&&!ready))age=0
      age+=dt;ready=on;hit=n.done
      lamp.visible=on
      emblem.visible=!hit
      clear.visible=hit
      hinge.rotation.z=reduced?0:sin(16*age)*exp(-3.3*age)*(hit?.89:.28)
      for(const [i,ring] of rings.entries()){
        const f=hit?age*1.6-i*.16:(t*1.43+.5*i)%1
        ring.visible=on&&f>=0&&f<1&&(!reduced||i===0&&!hit)
        if(ring.visible){
          ring.position.y=-1.105-.47*f
          ring.scale.set(1+.72*f,1+.72*f,1-f)
        }
      }
    }
  }
  // A single short volley crosses the gap when the plate releases the bell.
  // Spark positions follow one world-space path, with no persistent cable.
  function relay(pad,bell,color){
    if(!shapes.has('plane'))shapes.set('plane',new T.PlaneGeometry(2,2))
    const count=12
    const packet=new T.InstancedMesh(shapes.get('plane'),materials.get(artwork('spark',color)),count)
    packet.instanceMatrix.setUsage(T.DynamicDrawUsage)
    packet.frustumCulled=false;packet.renderOrder=3
    root.add(packet)
    const cursor=new T.Object3D()
    let age=2
    return (trigger,dt,reduced)=>{
      if(trigger)age=0
      age+=dt
      packet.visible=age<1.32&&!reduced
      if(!packet.visible)return
      packet.count=0
      for(let i=0;i<count;i++){
        const u=age-i*.029
        if(u<0||u>1)continue
        const arch=sin(PI*u)
        const size=.12+(.84-i*.058)*min(1,arch*4.6)
        cursor.position.set(pad.x+(bell.x-pad.x)*u,
          pad.y+.49+(bell.y+1.05-pad.y)*u+arch*5.44,
          pad.z+(bell.z-2.21-pad.z)*u)
        cursor.rotation.set(-.918,0,4.12*u)
        cursor.scale.setScalar(size)
        cursor.updateMatrix()
        packet.setMatrixAt(packet.count++,cursor.matrix)
      }
      packet.instanceMatrix.needsUpdate=true
    }
  }
  function wheel(n,g,color,car){
    const lift=car?windlass(car,color):null
    const sign=n.sign===-1?-1:1
    face(g,'wheel',color,2.54,.086,sign<0)
    cast(g,'bearing',b=>{
      b.turn(ink,[[0,0],[.789,0],[.722,.15],[.515,.202],[0,.202]])
      b.band(gold,0,.181,0,.582,.063)
      b.band(ink,0,.041,0,1.412,.097)
      for(let i=0;i<20;i++){
        const a=tau*i/20
        b.button(wood,1.44*sin(a),.102,1.44*cos(a),.123,.056)
      }
    })
    const drum=cast(g,'drum'+color,b=>{
      b.turn(color,[[.051,.131],[.511,.131],[.487,.254],[.364,.361],[.364,.876],
        [.584,.978],[.626,1.07],[.558,1.169],[.28,1.258],[0,1.304]])
      b.band(gold,0,.239,0,.47,.061)
      b.band(gold,0,.975,0,.583,.04)
      b.band(bright,0,1.168,0,.516,.045)
      b.band(ink,0,1.241,0,.328,.046)
      b.button(gold,0,1.29,0,.165,.158)
      const cable=[]
      for(let j=0;j<=68;j++){
        const a=tau*j/15
        cable.push([sin(a)*.402,.32+j*.0082,cos(a)*.402])
      }
      b.tube(ivory,cable,.063,81)
      for(let i=0;i<3;i++){
        const a=tau*i/3
        b.add(new T.CylinderGeometry(.084,.068,.673,10),wood,.81*cos(a),1.049,.81*sin(a),0,-a,PI/2)
        b.button(ink,1.078*cos(a),1.049,1.078*sin(a),.103,.136)
        b.button(bright,1.078*cos(a),1.13,1.078*sin(a),.085,.087)
      }
    })
    // One range per instrument so multiple capstans can move independently.
    const marks=new Casting()
    for(let i=0;i<20;i++){
      const a=sign*tau*i/20
      marks.button(membrane,1.442*sin(a),.164,-1.442*cos(a),.137,.099)
    }
    const slots=mesh(g,Symbol(),()=>marks.build(),'bronze')
    const lightUp=signal(g,1.592,.144)
    return (t,dt,reduced)=>{
      lift?.(t,reduced)
      const f=n.done?1:min(1,max(0,n.progress||0))
      const target=-f*tau*sign
      drum.rotation.y=reduced?target:approach(drum.rotation.y,target,dt)
      slots.geometry.setDrawRange(0,slots.geometry.index.count/20*Math.round(f*20))
      lightUp.visible=n.done
    }
  }
  function windlass(car,color){
    const cradle=group(root)
    const pulleys=[]
    for(const side of [-1,1]){
      const mast=group(cradle,(car.w*.5-.765)*side,0,-car.d*.5+.817)
      cast(mast,'winch'+color,b=>{
        b.turn(ink,[[0,.01],[.503,.015],[.45,.18],[.344,.288],[.183,.33],[.145,.955],[0,1.14]],0,0,14)
        b.band(bright,0,.153,0,.397,.065)
        b.rod(wood,0,.789,0,.154,.836)
        b.rod(color,0,.598,0,.173,.329)
        b.button(ink,0,1.12,0,.196)
        b.rod(gold,0,1.13,.152,.118,.295,PI/2)
        for(const edge of [-1,1]){
          const x=.478*edge
          b.tube(wood,[[x,.062,.258],[x,1.148,.258],[.283*edge,1.437,.258]],.045)
          b.band(ink,x,.174,.258,.086,.018,PI/2)
        }
      })
      const spindle=cast(mast,'spindle'+color,b=>{
        b.rod(ink,0,0,0,.45,.159,PI/2)
        b.band(bright,0,0,.074,.445,.045,0)
        for(let i=0;i<5;i++){
          const a=i*tau/5
          b.add(new T.BoxGeometry(.12,.369,.066),color,sin(a)*.223,cos(a)*.223,.116,0,0,-a)
          b.button(ivory,.367*sin(a),.367*cos(a),.136,.038)
        }
        b.button(gold,0,0,.14,.137,.137,.074)
        b.rod(ink,0,.297,.195,.064,.131,PI/2)
        b.button(gold,0,.297,.265,.076)
      },0,1.13,.251)
      pulleys.push({mast,spindle,side})
    }
    // An upward-facing matched pair of chevrons labels the remote lift.
    cast(cradle,'lift'+color,b=>{
      for(const x of [-1.233,1.233]){
        const chevron=[[-.852,.009],[0,-.722],[.852,.009],[.822,.644],[0,-.026],[-.822,.644]]
        b.plaque(ink,chevron.map(([u,v])=>[x+u,v]),.018,.012)
        b.plaque(color,chevron.map(([u,v])=>[x+u*.866,v*.757]),.05,.016)
      }
    })
    return (t,reduced)=>{
      cradle.position.set(car.x,car.y,car.z)
      const phase=car.phase||0
      for(const {mast,spindle,side} of pulleys){
        spindle.rotation.z=-side*phase*tau
        mast.rotation.z=reduced?0:sin(t*3.63)*side*(.021+.075*sin(phase*PI))
      }
    }
  }
  function snare(n,g,land){
    const rate=n.radius/1.66
    g.scale.set(rate,1,rate)
    const teeth=face(g,'teeth',paints[0],1.65,.083)
    const heat=face(g,'flare',paints[0],1.65,.113)
    heat.renderOrder=2
    const pulse=light(g,1.66,.052,.136,0xff462c)
    const warning=light(g,1.58,.081,.165,0xffde66)
    const jaws=[-1,1].map(s=>{
      const axle=group(g,0,.043,0)
      if(s<0)axle.rotation.y=PI
      const pivot=group(axle)
      cast(pivot,'jaw',b=>{
        const points=[]
        for(let j=-7;j<=7;j++){
          const a=j*.202
          points.push([sin(a)*1.594,.056,cos(a)*1.594])
        }
        b.tube(ink,points,.118,20)
        for(let j=-3;j<=3;j++){
          const a=j*.416
          const dx=sin(a),dz=cos(a)
          b.add(new T.CylinderGeometry(.058,.185,.328,6),0xb6202c,dx*1.548,.157,dz*1.548,-.351,a)
          b.add(new T.CylinderGeometry(.002,.133,.336,5),ivory,dx*1.417,.383,dz*1.417,-.679,a)
        }
      })
      return pivot
    })
    const wake=face(g,'cleared',membrane,.837,.113)
    let slam=0
    return (t,dt,reduced)=>{
      g.position.set(n.x,land.y,n.z)
      const active=n.hot&&!n.done
      const w=active?1:n.done?0:n.warning||0
      wake.visible=n.done
      teeth.visible=!n.done
      heat.visible=w>.015
      heat.scale.setScalar(w*1.65)
      warning.visible=w>.015
      warning.scale.setScalar(.11+.94*w)
      pulse.visible=!n.done
      pulse.scale.setScalar(1+w*.052*sin(12*t))
      slam=reduced?+active:approach(slam,+active,dt*2)
      for(const jaw of jaws){
        jaw.rotation.x=-slam*1.187-w*.119
        jaw.visible=!n.done
        jaw.scale.y=1+w*.43
      }
    }
  }
  function gate(n,g){
    const flags=[]
    cast(g,'gates',b=>{
      for(const s of [-1,1]){
        const x=s*3.78
        b.turn(ink,[[0,.018],[.397,.018],[.41,.228],[.271,.351],[.226,.454],[.128,.559],
          [.12,2.805],[.089,2.872],[0,2.993]],x,0,14)
        b.rod(ivory,x,1.621,0,.138,1.863)
        for(const y of [.732,1.224,1.714,2.209])b.rod(s>0?paints[1]:paints[0],x,y,0,.146,.248)
        b.button(gold,x,2.984,0,.178,.195)
        for(const y of [.38,.611,2.692])b.rod(gold,x,y,0,y>1?.143:.267,.094)
      }
    })
    for(const s of [-1,1]){
      const flag=cast(g,'flag'+s,b=>{
        const c=s<0?paints[0]:paints[1]
        b.plaque(c,[[0,-.34],[1.5,-.298],[1.11,0],[1.49,.26],[0,.37]],0,.03)
        b.plaque(ivory,[[.209,0],[.567,-.24],[.915,0],[.567,.233]],.042,.014)
      },s*3.78,2.458,0)
      flag.rotation.x=PI/2
      flags.push({flag,s})
    }
    const beam=cast(g,'gate',b=>{
      for(const y of [.522,1.194]){
        b.rod(wood,0,y,0,.108,7.47,0,PI/2)
        for(let i=-5;i<=5;i++)b.rod(i%2?ivory:0xe04515,i*.648,y,.008,.125,.634,0,PI/2)
      }
      for(let i=-3;i<=3;i++)b.rod(ink,i*1.043,.837,-.049,.086,.751)
      for(let i=-11;i<=11;i++){
        const x=i*.319
        b.add(new T.TorusGeometry(.147,.041,5,12).scale(1.331,1,1),gold,x,1.421+.298*(x/3.5)**2,.061,i%2?.81:.031)
      }
      b.band(ink,0,1.008,.183,.564,.134,0)
      b.band(bright,0,1.008,.252,.556,.088,0)
      b.rod(ink,0,1.008,.251,.512,.071,PI/2)
      b.tube(gold,[[-.168,.942,.309],[-.171,1.229,.309],[0,1.321,.309],[.171,1.229,.309],[.168,.942,.309]],.061)
      b.add(new T.BoxGeometry(.527,.338,.129),bright,0,.913,.341)
      b.button(ink,0,.951,.419,.066,.081,.032)
    })
    const lamps=[-1,1].map(s=>signal(group(g,s*3.78,0,0),.354,.285))
    let up=n.done?1:0
    return (t,dt,reduced)=>{
      up=reduced?+!!n.done:approach(up,+!!n.done,dt*.25)
      beam.rotation.x=-1.665*up
      beam.position.y=-.39*up
      beam.visible=up<.967
      for(const {flag,s} of flags){
        flag.rotation.z=.126*sin(t*2.27+s)+.27*up
        flag.rotation.y=s>0?0:PI
      }
      for(const l of lamps)l.visible=n.done
    }
  }
  function make(n,g,sim){
    const color=paints[n.color]||paints[2]
    switch(n.kind){
      case 'clue':case 'dial':return dial(n,g,color,n.kind==='clue',sim.bay.nodes[n.also])
      case 'bell':return bell(n,g,color,sim.bay.nodes[n.pad])
      case 'pad':return pad(n,g,color)
      case 'wheel':return wheel(n,g,color,sim.land[n.car])
      case 'snare':return snare(n,g,sim.land[n.land])
      case 'gate':return gate(n,g)
      default:return ()=>{}
    }
  }
  function load(sim){
    clear()
    last=sim
    if(!sim.bay)return
    root=group(scene)
    actors=sim.bay.nodes.map(n=>{
      const g=group(root,n.x,n.y,n.z)
      return make(n,g,sim)
    })
  }
  return {
    update(sim,dt,reduced){
      if(last!==sim)load(sim)
      if(actors)for(const tick of actors)tick(reduced?0:sim.time,dt,reduced)
    },
    dispose:clear
  }
}
