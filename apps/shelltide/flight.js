// The first house rides on an airmail letter. World z decreases towards the city.
// Position is measured in metres and never reset on a missed approach.
import * as T from './three.js'
import {crab} from './cast.js'
import {sea} from './glaze.js'

const {PI,sin,cos,abs,max,min,exp,hypot}=Math
const clamp=(x,a,b)=>min(b,max(a,x))
const mix=(a,b,t)=>a+(b-a)*t, tau=PI*2
const ease=(a,b,t,f)=>mix(a,b,1-exp(-f*t))
const red=0xbf331b,blue=0x1558a4,ink=0x342039,gold=0xf8a327,cream=0xffe6ba
const sides=[-1,1]
let panorama
const route=[
  // The post road. Reaching the first two moorings teaches bank and lift separately.
  [-9,8,49],[-9,17,54],[6,12,56],[17,6,56],[0,14,61],[-17,18,66],
  // Crosswinds swing through a set of broken stone windows.
  [-27,10,64],[-14,7,65],[6,15,69],[23,19,73],[14,8,66],[-6,6,65],
  // The double strait, pick either channel. The two exits always converge.
  [-20,15,68,1],[-22,17,58,2],[-5,10,69],[12,9,64,2],[18,19,61,1],[0,11,70],
  // Wind carries the lights up and down between the needles.
  [-17,8,68,3],[-30,17,68,4],[-16,19,68,3],[6,13,71,4],[26,7,75,3],[10,15,68,4],
  // The last storm front and the gold mooring on the other shore.
  [-11,17,68,1],[-24,10,68,3],[-5,6,73,2],[16,16,75,4],[4,21,67],[0,8,72]
]
const passes=['Воздушная почта','Боковой ветер','Два пролива','Блуждающие огни','Глаз бури']
const posts=[]
let length=0
for(const [x,y,span,pattern=0] of route)posts.push({x,y,d:length+=span,pattern})
const target=(n,t)=>{
  const {x,y,d,pattern:p}=posts[min(n,posts.length-1)]
  if(p===1||p===2)return sides.map(s=>({x:x+s*10,y:y+s*(p===1?-3:3),d}))
  if(p===3)return [{x,y:y+sin(1.23*t)*2.44,d}]
  if(p===4)return [{x:x+sin(1.05*t)*3.58,y,d}]
  return [{x,y,d}]
}
const error=(s,p)=>hypot((p.x-s.x)/3.65,(p.y-s.y)/2.95)
const nearest=(s,list)=>list.length===1||error(s,list[0])<error(s,list[1])?list[0]:list[1]

export function flight(index,fx,done,checkpoint){
  const state={index,stage:0,time:0,mailed:0,perfect:0,channel:0,x:0,y:8,d:0,vx:0,vy:0,speed:9,committed:0,finished:false,closing:0}
  const initial=checkpoint
  if(initial&&initial.index===index&&Number.isInteger(initial.stage)&&initial.stage>=0&&initial.stage<=route.length&&
    initial.finished===(initial.stage===route.length)&&Number.isInteger(initial.committed)&&initial.committed>=0&&initial.committed<=target(initial.stage,0).length&&
    initial.time>=0&&initial.closing>=0&&initial.closing<.8&&initial.speed>=4&&initial.speed<=30&&
    Number.isInteger(initial.mailed)&&initial.mailed>=0&&initial.mailed<=initial.stage+1&&[0,1].includes(initial.perfect)&&
    [0,1,2].includes(initial.channel)&&abs(initial.vx)<34&&abs(initial.vy)<34&&
    abs(initial.x)<58&&initial.y>=3&&initial.y<=25&&initial.d>=(posts[initial.stage-1]?.d||0)&&initial.d<=(posts[initial.stage]?.d||length+40)&&
    Object.keys(state).every(k=>k==='finished'||(Number.isFinite(initial[k])&&abs(initial[k])<1e6))){
    for(const k of Object.keys(state))state[k]=initial[k]
  }
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(52,1,.15,510)
  const geos=new Map(),paints=new Map(),privateAssets=[]
  function geo(type,...params){
    const key=type.name+'/'+params.join('/')
    if(!geos.has(key))geos.set(key,new type(...params))
    return geos.get(key)
  }
  function coat(c){
    if(c?.isMaterial)return c
    if(!paints.has(c))paints.set(c,new T.MeshPhongMaterial({color:c,shininess:26,specular:0x704627}))
    return paints.get(c)
  }
  function own(obj){privateAssets.push(obj);return obj}
  function add(p,m,x=0,y=0,z=0){p.add(m);m.position.set(x,y,z);return m}
  function mesh(p,g,c,x,y,z,w=1,h=w,d=w){
    const m=add(p,new T.Mesh(g,coat(c)),x,y,z)
    m.scale.set(w,h,d)
    return m
  }
  const group=(p,...a)=>add(p,new T.Group(),...a)
  const bead=(p,c,x,y,z,r)=>mesh(p,geo(T.SphereGeometry,1,12,8),c,x,y,z,r)
  const ring=(p,c,x,y,z,r,w)=>mesh(p,geo(T.TorusGeometry,r,w,6,32),c,x,y,z)
  const cylinder=(p,c,x,y,z,r,h)=>mesh(p,geo(T.CylinderGeometry,1,1,1,20),c,x,y,z,r,h,r)
  const goldLight=own(new T.MeshBasicMaterial({color:0xffed96}))
  const twins=[0xff684a,0x8bf1ff].map(color=>own(new T.MeshBasicMaterial({color})))
  const whiteLight=own(new T.MeshBasicMaterial({color:0xfffbe3}))
  const mist=0xcb8f8a
  scene.background=new T.Color(mist);scene.fog=new T.FogExp2(mist,.00857)
  if(!panorama){
    panorama=new T.TextureLoader().load('./assets/distance.webp')
    panorama.colorSpace=T.SRGBColorSpace
  }
  // Extend the painted breakers under the translucent surface of the sea.
  const skyMaterial=own(new T.ShaderMaterial({
    uniforms:{sky:{value:panorama},flash:{value:0}},
    vertexShader:'varying vec2 cursor; void main(){cursor=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 cursor;
      uniform sampler2D sky;
      uniform float flash;
      void main(){
        vec2 p=(cursor-.5)*vec2(2.,3.)+.5;
        p.x=1.-abs(mod(p.x,2.)-1.);
        float y=p.y<0.?.066-abs(.066-mod(-p.y,.132)):min(p.y,.995);
        vec3 c=texture2D(sky,vec2(p.x,.005+.322*y)).rgb;
        c=mix(c,vec3(.03,.067,.134),.8*smoothstep(.0,.22,-p.y));
        c*=mix(1.,.44,smoothstep(1.,1.37,p.y));
        gl_FragColor=vec4(c+flash*vec3(.29,.29,.37),1.);
        #include <colorspace_fragment>
      }`,depthWrite:false
  }))
  const sky=mesh(scene,geo(T.PlaneGeometry,1,1),skyMaterial)
  sky.renderOrder=-100
  sky.visible=!!panorama.image
  if(!sky.visible)scene.userData.waitForSky=()=>{
    if(!panorama.image)return false
    sky.visible=true
    delete scene.userData.waitForSky
    return true
  }
  const tide=sea([0x101934,0x2d4763,0,0,0,mist])
  tide.scale.setScalar(4)
  tide.material.fragmentShader=tide.material.fragmentShader
    .replace('smoothstep(6.,17.,-sea.y)','smoothstep(18.,133.,length(sea-cameraPosition.xz))')
    .replace('vec2 p=sea*vec2(1.43,2.);','vec2 p=sea*vec2(.295,.862);')
    .replace('float mist=smoothstep',`
    float glareBand=cos(p.y*3.3+light*9.-t)*sin(p.y*2.-light*7.+t);
    float path=1.-smoothstep(.012,.37,abs(sea.x-cameraPosition.x)/(abs(sea.y-cameraPosition.z)+5.));
    c+=vec3(1.,.37,.091)*path*(.13+light*.27+smoothstep(.53,.96,glareBand))+.41*vec3(.54,.63,.71)*smoothstep(.73,.98,glareBand);
    float mist=smoothstep`)
  tide.material.fragmentShader=tide.material.fragmentShader.replace('mix(c,horizon,mist),1.','mix(c,horizon,mist*.51),1.-mist')
  tide.material.transparent=true
  scene.add(tide)
  own(tide.geometry);own(tide.material)
  const sun=new T.DirectionalLight(0xffecd0,2.3),sunset=new T.DirectionalLight(0xffae65,3.3)
  const fill=new T.HemisphereLight(0xfff3ec,0xefaf98,1.64)
  sun.position.set(-5,9,3);sunset.position.set(2,4,-6)
  scene.add(fill,sun,sunset)
  const glider=group(scene)
  // Each fold is its own facet, with print registered across the seams.
  function stationery(){
    const cv=document.createElement('canvas');cv.width=1024;cv.height=512
    const g=cv.getContext('2d')
    const wash=g.createLinearGradient(25,30,800,460)
    wash.addColorStop(0,'#f6dfaa');wash.addColorStop(.44,'#fff6dc');wash.addColorStop(1,'#d99b66')
    g.fillStyle=wash;g.fillRect(0,0,1024,512)
    g.strokeStyle='#855429';g.lineWidth=4;g.strokeRect(14,14,996,484)
    for(let j=0;j<4;j++){
      g.save()
      if(j===1)g.translate(1024,0)
      if(j===2)g.translate(1024,512)
      if(j===3)g.translate(0,512)
      g.rotate(j*PI/2)
      for(let i=-1;i<(j%2?10:20);i++){
        const u=i*51.2+25
        g.fillStyle=i%2?'#174982':'#c33522'
        g.beginPath();g.moveTo(u,24);g.lineTo(u+29,24);g.lineTo(u+51,52);g.lineTo(u+22,52);g.fill()
      }
      g.restore()
    }
    g.strokeStyle='#1a4979';g.lineWidth=6
    for(const x of [102,922]){
      g.beginPath();g.arc(x,406,38,0,tau);g.stroke()
      g.fillStyle='#1a4979'
      for(let i=0;i<8;i++){
        g.beginPath();g.ellipse(x+cos(i*PI/4)*17,406+sin(i*PI/4)*17,11,4,i*PI/4,0,tau);g.fill()
      }
    }
    g.lineWidth=7;g.strokeStyle='#8d482a'
    for(const y of [0,512])for(const x of [0,1024]){
      g.beginPath();g.moveTo(x,y);g.lineTo(512,y?151:337);g.stroke()
    }
    for(let i=0;i<8000;i++){
      g.fillStyle='#4a281719'
      g.fillRect((i*175.4)%1024,256+254*sin(i*365.3),i%3+1,1.2)
    }
    const canvas=own(new T.CanvasTexture(cv))
    canvas.colorSpace=T.SRGBColorSpace;canvas.anisotropy=4
    const map=own(new T.MeshPhongMaterial({map:canvas,side:T.DoubleSide,shininess:8}))
    const a=[-2,.071,-1.17],b=[2,.071,-1.17],c=[2,.31,1.17],d=[-2,.31,1.17]
    const front=[0,.225,.31]
    const vertices=[a,b,front, a,front,d, b,c,front, d,front,c]
    const flat=vertices.flat(),uvs=vertices.flatMap(([x,y,z])=>[.5+x*.25,.5-z/2.34])
    const surface=own(new T.BufferGeometry())
    surface.setAttribute('position',new T.Float32BufferAttribute(flat,3))
    surface.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));surface.computeVertexNormals()
    const sheet=mesh(glider,surface,map)
    mesh(glider,surface,own(new T.MeshPhongMaterial({color:0xc98349,side:T.DoubleSide})),0,-.047,0)
    const seal=group(glider,0,.252,.41)
    cylinder(seal,red,0,0,0,.302,.112)
    ring(seal,0xf86235,0,.078,0,.246,.023).rotation.x=-PI/2
    for(let i=0;i<6;i++){
      const a=tau*i/6
      const b=bead(seal,gold,.103*cos(a),.067,.103*sin(a),.086)
      b.scale.set(.083,.018,.029);b.rotation.y=-a
    }
    bead(seal,gold,0,.079,0,.037)
    return sheet
  }
  const sheet=stationery()
  // Every bull's-eye shakes a bundle of outgoing letters free. On the last
  // stretch, the letters ride back alongside the couriers all the way home.
  const mail=own(new T.InstancedMesh(sheet.geometry,sheet.material,36))
  add(scene,mail);mail.frustumCulled=false
  const envelope=new T.Object3D()
  function post(s,t,reduced){
    const rush=1-flourish
    const final=s.stage>=28
    mail.visible=!reduced&&(final||flourish>0&&!!s.perfect)
    if(!mail.visible)return
    mail.position.set(s.x,s.y,-s.d)
    mail.count=final?36:10
    for(let i=0;i<mail.count;i++){
      const r=sin(i*7.1+t*2.94)
      const angle=tau*i/mail.count+t*.21
      if(final){
        const spread=clamp((s.d-posts[27].d)/28,0,1)
        const p=(i*7.7+.39*s.d+2*t)%26
        envelope.position.set(sides[i%2]*(5+p*.51+r*1.43),.36*p+3.5*sin(i*32+t*1.83)-1,-p-1.94)
        envelope.scale.setScalar(spread*(.11+.031*cos(i*101)))
      }else{
        const distance=.9+r*.13+3.1*rush
        envelope.position.set(distance*cos(angle),.36+distance*sin(angle),-1.98+rush*4)
        envelope.scale.setScalar(.1*sin(PI*rush))
      }
      envelope.rotation.set(.64+r*.7,angle+t,cos(t+i*7))
      envelope.updateMatrix()
      mail.setMatrixAt(i,envelope.matrix)
    }
    mail.instanceMatrix.needsUpdate=true
  }
  const pair=sides.map((sign,i)=>{
    const seat=group(glider,.81*sign,.182,-.18)
    const shadow=mesh(seat,geo(T.CircleGeometry,.443,20),own(new T.MeshBasicMaterial({color:0x582a21,transparent:true,opacity:.25})),0,.021,0)
    shadow.rotation.x=-PI/2;shadow.scale.y=.77
    const actor=add(seat,crab(i),0,0,0);actor.scale.setScalar(1.41)
    actor.rotation.y=-sign*2.24
    return actor
  })

  // Weathered arches built from unequal strata. Cross sections run up the
  // legs and around the crown, so there are no separate block joints.
  const basalt=own(new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:6,specular:0x544050}))
  basalt.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 stone;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n stone=(modelMatrix*vec4(position,1.)).xyz;')
    shader.fragmentShader='varying vec3 stone;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float vein=stone.y*4.+sin(stone.x)*.9+stone.z*.53+.31*sin(stone.x*3.-stone.z*2.);
      float v=sin(vein+.25*sin(vein*3.));
      diffuseColor.rgb*=1.+v*.057+.05*sin(stone.z*23.+stone.y*14.);
      diffuseColor.rgb+=vec3(.052,.019,.017)*smoothstep(.91,1.,v);
      float surf=stone.y+.18*sin(stone.x*3.4+stone.z*1.1);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.83,.68,.64),1.-smoothstep(-.23,.3,surf));
    `)
  }
  function basaltCliff(variant,tower){
    const verts=[],colors=[]
    const strata=[0x534157,0x644052,0x3a3148,0x473951,0x71454e,0x594259,0x353349].map(c=>new T.Color(c))
    let prev
    function section(x,y,turn,r,k){
      const row=[]
      for(let i=0;i<13;i++){
        const a=i*tau/13+.072*sin(7*k)
        const w=(1+.19*sin(199*k+i*17+variant*313))*r
        row.push([x+w*cos(a)*cos(turn),y+w*cos(a)*sin(turn)+(tower?.074:.14)*cos(a*5),w*1.44*sin(a)+.53*sin(.49*k+variant)])
      }
      if(prev)for(let i=0;i<13;i++){
        const j=(i+1)%13
        const color=strata[(k+variant)%7].clone().multiplyScalar(.86+.26*sin(i*171+variant))
        if(!tower&&abs(turn-PI/2)<.97&&cos(i*tau/13)>.33)color.set(i%4===0?0xc58851:0x986545)
        for(const p of [prev[i],prev[j],row[i],prev[j],row[j],row[i]]){
          verts.push(...p);colors.push(color.r,color.g,color.b)
        }
      }
      prev=row
    }
    if(tower){
      for(let i=0;i<=24;i++){
        const r=1-i/24
        section(.16*sin(i*.36)+(variant-1)*r*.36,i/24,0,r*(1+.11*sin(i*13))+.3*min(1,r*9),i)
      }
    }else{
      for(let i=11;i>0;i--)section(8+.1*i,-i*2.5,0,1.95+i*.179,12-i)
      for(let i=0;i<=18;i++){
        const a=i*PI/18
        section(8*cos(a),6.33*sin(a),a,1.82+.21*cos(a*8+variant)+.52*cos(a)**2,i+12)
      }
      for(let i=1;i<=11;i++)section(-8-.1*i,-i*2.5,PI,1.95+i*.179,i+30)
    }
    const geometry=own(new T.BufferGeometry())
    geometry.setAttribute('position',new T.Float32BufferAttribute(verts,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geometry.computeVertexNormals()
    return geometry
  }
  const arches=[0,1,2,3].map(i=>basaltCliff(i,false)),cliffs=[0,1,2].map(i=>basaltCliff(i,true))
  function lighthouse(parent,x,y,z,s){
    const hut=group(parent,x,y,z);hut.scale.setScalar(s)
    mesh(hut,geo(T.CylinderGeometry,.48,.86,3.6,10),cream,0,1.8,0)
    mesh(hut,geo(T.CylinderGeometry,.59,.72,1,10),red,0,1.87,0)
    cylinder(hut,ink,0,3.72,0,.82,.25)
    cylinder(hut,goldLight,0,4.23,0,.49,.91)
    mesh(hut,geo(T.ConeGeometry,.95,1.32,10),red,0,5.1,0)
    bead(hut,gold,0,5.79,0,.18)
    for(const i of sides)cylinder(hut,ink,i*.42,4.22,.27,.04,.93)
  }
  function arch(n,i){
    const root=group(scene),frame=group(root)
    mesh(frame,arches[(n+i)%4],basalt)
    const tint=[1,2].includes(posts[n].pattern)?twins[i]:goldLight
    const cross=posts[n].pattern===4,vert=posts[n].pattern===3
    if(cross)frame.scale.x=1.45
    if(vert)frame.scale.y=1.34
    for(const s of sides){
      const beacon=group(frame,s*5.66,0,0)
      mesh(beacon,geo(T.OctahedronGeometry,.57),s<0?red:blue,0,0,0,1,2,1)
      bead(beacon,whiteLight,0,1.09,0,.32)
      bead(beacon,goldLight,0,-1.12,0,.24)
      const trim=ring(frame,tint,0,0,.09,1,.017)
      trim.scale.set(5.33+s*.18,3.66+s*.12,4)
    }
    if(n%3===0||n===29)lighthouse(frame,n%2?4.4:-4.4,6.15,0,1.15)
    const light=group(root)
    ring(light,ink,0,0,-.04,1.18,.209)
    ring(light,tint,0,0,.08,1.18,.137)
    for(let j=0;j<6;j++){
      const a=tau*j/6,b=bead(light,goldLight,.51*cos(a),.51*sin(a),0,.35)
      b.scale.set(.34,.15,.14);b.rotation.z=a
    }
    bead(light,whiteLight,0,0,0,.165)
    return {root,light}
  }
  // Reuse a short stretch of scenery as the letter progresses.
  const windows=posts.map((p,i)=>target(i,0).map((_,j)=>arch(i,j)))
  const shore=[]
  for(let i=0;i<25;i++){
    const sign=i%2?-1:1
    const root=group(scene),h=9+12*(1+sin(136*i))
    mesh(root,cliffs[i%3],basalt,0,-2,0,4.6,h,4.6)
    mesh(root,cliffs[(i+1)%3],basalt,sign*5,-1,3,6,h*.75,6)
    mesh(root,cliffs[(i+2)%3],basalt,-sign*3,-1,7,3,h*.43,3)
    if(i%6===0)lighthouse(root,sign*5,h*.5,3,1.95)
    shore.push(root)
  }
  const streaks=new Float32Array(128*6),rainGeo=own(new T.BufferGeometry())
  rainGeo.setAttribute('position',new T.BufferAttribute(streaks,3))
  const rain=add(scene,new T.LineSegments(rainGeo,own(new T.LineBasicMaterial({color:0xffefd7,transparent:true,opacity:.26,depthWrite:false}))))
  rain.frustumCulled=false
  const streamers=sides.map(sign=>{
    const positions=new Float32Array(22*3),idx=[]
    for(let j=0;j<20;j+=2)idx.push(j,j+1,j+2,j+2,j+1,j+3)
    const g=own(new T.BufferGeometry())
    g.setAttribute('position',new T.BufferAttribute(positions,3));g.setIndex(idx)
    const m=mesh(glider,g,own(new T.MeshPhongMaterial({color:sign<0?red:blue,side:T.DoubleSide})),sign*1.97,.29,1.09)
    m.frustumCulled=false;return g
  })
  const keys=[new Set(),new Set()]
  const key=(i,name)=>Number(keys[i].has(name))
  const bank=()=>key(0,'right')-key(0,'left')
  const rise=()=>key(1,'up')-key(1,'down')
  const boost=()=>key(0,'act')+key(1,'act')
  const brake=()=>key(0,'alt')+key(1,'alt')
  const gust=()=>state.channel===2?0:state.stage>=24||state.stage>=6&&state.stage<12||state.channel===1?sin(state.time*1.7)*3.63:0
  const selected=(points=target(state.stage,state.time))=>points[state.committed-1]||nearest(state,points)
  let stopped=false,flourish=0,blow=0
  let gustIn=11,flutter=0,bankSign=0,riseSign=0
  function press(i,c,down){
    if(stopped||state.finished||!keys[i])return
    if(!down)keys[i].delete(c)
    else if(!keys[i].has(c)){
      keys[i].add(c)
      if(c==='act'&&boost()===2&&blow<=0){fx('dash',i);blow=.96}
    }
  }
  function step(dt){
    const s=state
    s.time+=dt
    flourish=max(0,flourish-dt*1.42);blow=max(0,blow-dt)
    if(s.finished){s.closing+=dt;s.d+=dt*15;s.y+=dt*3;return}
    const points=target(s.stage,s.time),p=selected(points),gap=p.d-s.d
    const err=error(s,p)
    if(gap<15&&err<=1&&!s.committed){
      s.committed=1+points.indexOf(p)
      s.perfect=Number(err<.4)
      s.mailed+=s.perfect
      fx(s.perfect?'pearl':'sail',s.stage%2)
    }
    // An updraught holds the paper before the cliffs until both pilots line up.
    const cruise=brake()?5:11.5+boost()**2*2.51+(s.channel===1?4.5:0)
    s.speed=ease(s.speed,cruise,dt,2.43)
    const catchWind=s.committed?s.speed:clamp((gap-10)*2.06,0,s.speed)
    s.d+=catchWind*dt
    if(s.committed){
      const m=clamp(1-gap/15,.13,1)
      s.vx=ease(s.vx,(p.x-s.x)*(2+m*3),dt,8)
      s.vy=ease(s.vy,(p.y-s.y)*(2+m*3),dt,8)
    }else{
      const fineness=brake()?.61:1
      s.vx=ease(s.vx,bank()*11.66*fineness+gust()*min(1,gap/33),dt,5)
      s.vy=ease(s.vy,rise()*8.72*fineness,dt,5.76)
    }
    // Use distance actually flown. At a missed arch the air speed
    // falls to zero even if the players are still holding boost.
    gustIn-=catchWind*dt
    flutter=max(0,flutter-dt)
    const roll=bank(),lift=rise()
    if(gustIn<=0&&catchWind>4&&blow<.17&&flourish<.3){
      fx('wind',abs(s.vy)>abs(s.vx)?1:0,'paper',min(1,catchWind/22))
      gustIn=35+abs(s.vx)*.75+3*(s.stage%4)
    }
    if(!s.committed&&!flutter&&blow<.52){
      const turn=roll&&bankSign!==roll&&s.vx*roll>3.1
      const climb=lift&&riseSign!==lift&&s.vy*lift>2.7&&s.y>3.04&&s.y<24.96
      if(turn||climb){
        fx('flap',turn?0:1,'paper',min(1,.33+hypot(s.vx,s.vy)/21))
        flutter=.69
      }
    }
    if(!roll||roll*s.vx>3.1)bankSign=roll
    if(!lift||lift*s.vy>2.7)riseSign=lift
    const previous=posts[s.stage-1]||{x:0,d:0}
    const center=mix(previous.x,posts[s.stage].x,clamp((s.d-previous.d)/(p.d-previous.d),0,1))
    const side=s.x-center
    if(abs(side)>15)s.vx-=dt*Math.sign(side)*(abs(side)-15)*14
    s.x=clamp(s.x+dt*s.vx,center-20,center+20)
    s.y=clamp(s.y+dt*s.vy,3,25)
    if(s.d>=p.d){
      s.channel=points.length===2?s.committed:0
      s.stage++;s.committed=0;flourish=1
      if(s.stage===posts.length)s.finished=true
      fx(s.finished?'win':s.stage%6?'sail':'secret',s.stage%2)
    }
  }

  function goal(compact=false){
    const s=state
    if(s.finished)return 'Письмо на том берегу! · '+s.mailed+' в яблочко'
    const ps=target(s.stage,s.time),p=selected(ps)
    const dx=p.x-s.x,dy=p.y-s.y
    const a=abs(dx)<2.3?'✓':dx<0?'←':'→'
    const b=abs(dy)<1.9?'✓':dy<0?'↓':'↑'
    const where=(s.stage+1)+'/'+route.length+' · '
    if(s.committed)return where+(s.perfect?'В яблочко! ✿ '+s.mailed:'По ветру!')
    if(ps.length===2&&p.d-s.d>37)return where+'← Разгон · Затишье →'
    if(compact)return [a,(s.stage+1)+'/'+route.length,b]
    return where+'Луша '+a+' · Тюк '+b
  }
  let yaw,pitch
  function draw(aspect,reduced,dt){
    const s=state,t=reduced?0:s.time
    const p=selected(),dist=max(1,p.d-s.d)
    const speed=s.committed?s.speed:min(s.speed,max(0,(dist-10)*2.06))
    const f=speed/21.54
    const roll=clamp(s.vx/11,-1.24,1.24),tilt=clamp(s.vy/9,-1.17,1.17)
    post(s,t,reduced)
    const bump=reduced?0:flourish
    const swash=reduced?0:sin(t*2)*.046+cos(t*3.42)*.031
    glider.position.set(s.x,s.y+swash,-s.d)
    glider.rotation.set(tilt*.215+swash*.41+bump*.11,-roll*.16,-roll*.42+swash*.33,'YXZ')
    for(let i=0;i<2;i++){
      const pilot=pair[i]
      const pull=key(i,'act')||key(i,'alt')
      pilot.position.set(roll*.123,.014+swash*sides[i]+.14*bump,-.11*tilt)
      pilot.rotation.y=-sides[i]*(2.25-.93*bump)-roll*.31
      pilot.rotation.z=roll*.21
      const motion={dt,reduced,air:1,sail:1,side:roll,turn:roll*.63,lookX:roll,lookY:tilt,
        rise:tilt,reach:pull?1:.42,land:bump,forward:f*.42}
      pilot.userData.pose({time:t,motion,action:max(pull*.43,i?abs(tilt):abs(roll),bump),speed:.26*f,house:i,mood:bump?'happy':'calm'})
      const pos=streamers[i].attributes.position
      for(let j=0;j<=10;j++){
        const u=j/10,d=(.91+f)*u
        const arc=sin(t*11+i-u*8)*.058*u
        const x=-roll*u*u*.96+arc,y=arc*.57+.05*u-.46*u*u*(1-f)
        pos.setXYZ(j*2,x,y,d);pos.setXYZ(j*2+1,x+sides[i]*(.148-u*.111),y+.024,d)
      }
      pos.needsUpdate=true;streamers[i].computeVertexNormals()
    }
    const distance=6.2+max(0,4.1/aspect-4.1)+f*.51
    const back=distance*(reduced?.97:1)
    const wide=max(.51,.429/aspect)
    camera.aspect=aspect;camera.fov=Math.atan(wide)*360/PI
    camera.position.set(s.x-roll*.57,s.y+back*.417,-s.d+back)
    const follow=s.finished?0:clamp((p.x-s.x)/(dist+back),-.42,.42)
    const seeY=s.finished?0:clamp((p.y-s.y)/(dist+back),-.28,.28)
    const aim=-follow*.42-roll*.064
    yaw=ease(yaw??aim,aim,dt,6)
    pitch=ease(pitch??seeY,seeY,dt,6)
    camera.rotation.set(-.128+pitch*.39,yaw,reduced?0:-roll*.047,'YXZ')
    camera.updateProjectionMatrix()
    const skyW=max(1.84,aspect)*wide*478
    const skyH=wide*252
    sky.position.set(camera.position.x-s.x*.23-camera.rotation.y*240,camera.position.y+skyH*.391-8-s.y*.67,camera.position.z-194)
    sky.scale.set(skyW*2,skyH*3,1)
    tide.position.set(s.x,-.4,-s.d-38)
    tide.material.uniforms.time.value=t
    for(let j=0;j<windows.length;j++){
      const row=windows[j],post=posts[j],gap=post.d-s.d
      if(gap<-2||gap>173){for(const o of row)o.root.visible=false;continue}
      const aims=target(j,s.time)
      row.forEach(({root,light},i)=>{
        const q=aims[i]
        root.visible=true
        root.position.set(post.pattern===4?post.x:q.x,post.pattern===3?post.y:q.y,-q.d)
        light.position.set(q.x-root.position.x,q.y-root.position.y,.5)
        light.visible=gap>7
        light.scale.setScalar(clamp((gap-7)/6,.01,1))
        light.rotation.z=t*.67
      })
    }
    for(let j=0;j<shore.length;j++){
      const island=shore[j]
      const span=15.8,loop=span*shore.length
      const d=j*span+loop*Math.floor((s.d+loop-21-j*span)/loop)
      const n=posts.findIndex(q=>q.d>=d)
      const next=posts[n]||posts.at(-1)
      const prev=posts[n-1]||next
      const x=mix(next.x,prev.x,(next.d-d)/max(1,next.d-prev.d))
      island.position.set(x+(j%2?1:-1)*(34.9+5.3*sin(j*36)),0,-d)
      island.visible=d-s.d<136
    }
    const squall=s.stage>=24||s.stage>=6&&s.stage<12
    const bolt=reduced||!squall?0:max(0,cos(t*.88))**86
    skyMaterial.uniforms.flash.value=bolt
    fill.intensity=1.64+bolt*.94
    rain.visible=!reduced
    if(!reduced){
      rain.position.copy(glider.position)
      rain.material.opacity=squall?.42:.16
      for(let i=0;i<128;i++){
        const k=i*6
        const x=sin(i*2.787)*15+gust()*.51
        const y=((i*99.452+100000-t*(squall?16:1))%25)-10
        const z=((i*37.131+s.d+t*5)%42)-38
        streaks[k]=x;streaks[k+1]=y;streaks[k+2]=z
        streaks[k+3]=x+gust()*.13;streaks[k+4]=y-(squall?1:.09);streaks[k+5]=z+f*2
      }
      rainGeo.attributes.position.needsUpdate=true
    }
  }
  function tick(dt,aspect,reduced){
    if(stopped)return
    for(let r=clamp(dt,0,.12);r>0;r-=1/120)step(min(r,1/120))
    draw(aspect||1.7,reduced,dt)
    if(state.closing>=.65){stopped=true;done()}
  }
  function dispose(){
    stopped=true
    for(const item of [...paints.values(),...geos.values(),...privateAssets])item.dispose()
    for(const c of pair)c.traverse(m=>{if(m.isMesh&&m.name==='Smile')m.geometry.dispose()})
    scene.clear()
  }
  tick(0,1.7,false)
  return {scene,camera,tick,press,dispose,
    get title(){return passes[min(4,Math.floor(state.stage/6))]},
    get cue(){const c=goal(true);return Array.isArray(c)?c:null},
    get goal(){return goal()},
    hint:'Луша рулит влево и вправо. Тюк поднимает и опускает письмо. Цельтесь в цветок в центре арки. На развилке слева сильный ветер, справа затишье. Удерживайте «Парус» вдвоём для разгона. «Тормоз» поможет прицелиться. У скал вас подхватит ветер.',
    act:'Парус',alt:'Тормоз',save:()=>({...state}),
    snapshot:()=>({...state,goal:goal(),target:selected(),options:target(state.stage,state.time),pass:passes[min(4,Math.floor(state.stage/6))]})}
}
