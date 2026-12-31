// At night the two halves of the airmail map are a pair of floating,
// perforated gangways. Each courier reels the *other* gangway up or down.
import * as T from './three.js'
import {crab} from './cast.js'
import {sea} from './glaze.js'
import {harbour} from './harbour.js'

const {PI,min,max,abs,exp,hypot,sin,cos,atan2}=Math
const tau=2*PI,clamp=(x,a,b)=>min(b,max(a,x))
const smooth=(x,v,k,t)=>v+(x-v)*exp(-k*t)
const signs=[-1,1],lanes=[-3.33,3.33],colors=[0xff6741,0x4eafff]
const gold=0xf2a547,cream=0xffe0a2,ink=0x282140,red=0xb53320,cyan=0x74ffff
const acts=['Дыры в письме','Парные знаки','Складки карты','На гребне','Мост к барже']
// x across each sheet, y of the fixed lamp, distance from previous eyelet.
// A negative offset puts one side ahead of the other. In the fourth passage
// the eyes drift in the current and the last two bridges rock like seesaws.
const marks=[
  [-1.51,.97, 1.52,.97,4,0], [1.65,2.9,-1.75,.97,4.4,0], [-.6,2.9, 1.23,3.2,4.9,0],
  [1.7,1,-1.71,2.12,4.43,1.51], [-1.73,2.4,-.57,1,4.24,-1.57], [.62,3.25,1.72,3.25,4.31,1.38],
  [-1.83,1.6,.83,1.58,4.5,0],[1.9,1.65,-1.9,1.41,4.2,1.66],[-1.65,3.23,1.68,3.25,4.71,-1.7],
  [.16,1.16,.34,2.81,4.8,1.3],[-.82,2.31,-.75,1.29,4.39,-1.42],[.57,3.07,.6,2.34,4.31,1.14],
  [1.73,1.54,-1.83,3.18,4.91,-1.5],[-1.83,2.85,1.83,1.33,4.68,1.69],
  [.28,1.3,-.11,1.3,4.41,-1.66],[1.53,3.18,-1.52,3.18,4.64,0]
]
let total=0
const chart=marks.map(([a,b,c,d,g,j])=>{
  total+=g
  return [{x:lanes[0]+a,y:b,z:-total-j*.5},{x:lanes[1]+c,y:d,z:-total+j*.5}]
})
const count=chart.length
const book=n=>min(4,Math.floor(n/3))
function fresh(index){
  return {index,stage:0,time:0,held:0,closing:0,finished:false,
    players:lanes.map(x=>({x,z:0,vx:0,vz:0,lift:.97,vy:0}))}
}
function valid(s,index){
  if(!s||s.index!==index||!Number.isInteger(s.stage)||s.stage<0||s.stage>count||s.finished!==(s.stage===count)||
    !Array.isArray(s.players)||s.players.length!==2||![s.time,s.held,s.closing].every(v=>Number.isFinite(v)&&v>=0)||
    s.held>.3||s.closing>1||s.time>1e6)return false
  return s.players.every((p,i)=>p&&['x','z','vx','vz','lift','vy'].every(k=>Number.isFinite(p[k]))&&
    abs(p.x-lanes[i])<=2.51&&p.z>=-total-3&&p.z<=2&&abs(p.vx)<=5&&abs(p.vz)<=5&&abs(p.vy)<=4&&p.lift>=0&&p.lift<5)
}
function read(s){
  const j=min(s.stage,count-1),fold=book(j)
  const bend=(s.players[0].x-lanes[0]-(s.players[1].x-lanes[1]))*.088
  return s.players.map((p,i)=>{
    const side=signs[i],a=chart[j][i]
    const end=s.finished?1:0
    const drift=fold===3?.71*sin(s.time*.91+i*1.7)+Math.sign(a.x-lanes[i])*1.14-(a.x-lanes[i]):0
    const x=a.x+drift,y=a.y,z=a.z
    const bank=fold===2?side*(j%2?-.29:.29):fold===4?side*bend:0
    const slope=fold===3?.15*sin(s.time*.94+2*i):fold===4?-.112:0
    const offset=(p.x-lanes[i])*bank+(p.z-z)*slope
    const floor=p.lift+offset
    const dx=x-p.x,dz=z-p.z,dy=y-floor
    const level=abs(dy)<.311,inside=hypot(dx,dz)<.748
    return {x,y,z,dx,dy,dz,floor,bank,slope,inside,level,ready:!!end||level&&inside}
  })
}
// A wrong aperture is a real hole, with an unmatched crest on the other
// half of the map. Only one crest occurs on both halves of each fold.
function candidates(s,eyes=read(s)){
  return eyes.map((a,i)=>{
    const crest=(s.stage*3+1)%4
    const match={...a,crest}
    if(s.stage<3||s.finished)return [match]
    const p=s.players[i]
    const dx=a.x-lanes[i]
    const x=lanes[i]+(dx<0?1.8:-1.8)
    const miss={...a,x,dx:x-p.x,crest:(crest+i+1)%4,ready:false,inside:hypot(x-p.x,a.dz)<.748}
    return (s.stage+i)%2?[match,miss]:[miss,match]
  })
}
function goal(s,compact=false){
  if(s.finished)return 'Баржа видит наш мост!'
  const r=read(s)
  if(s.stage>=3&&candidates(s,r).some((pair,i)=>pair.some(a=>a.inside)&&!r[i].inside))return 'Найдите одинаковые знаки!'
  const action=i=>{
    const a=r[i],partner=r[1-i]
    if(!a.inside)return ['→','↘','↓','↙','←','↖','↑','↗'][(8+Math.round(Math.atan2(a.dz,a.dx)*4/Math.PI))%8]
    if(!partner.level)return partner.dy>0?'↑':'↓'
    return partner.inside?'✓':'…'
  }
  if(compact)return [action(0),(s.stage+1)+'/'+count,action(1)]
  return (s.stage+1)+'/'+count+(s.stage>=3?' · Найдите пару':'')+' · Луша '+action(0)+' · Тюк '+action(1)
}
function copy(s){return {...s,players:s.players.map(p=>({...p}))}}
export function beacon(index,fx,done,checkpoint){
  const state=valid(checkpoint,index)?copy(checkpoint):fresh(index)
  const keys=[new Set(),new Set()]
  let stopped=false,burst=0
  const pulse=[0,0],peal=[false,false]
  const stride=[.83,.34],roll=[0,0]
  function press(i,key,down){
    if(stopped||!keys[i]||state.finished)return
    if(!down){keys[i].delete(key);return}
    if(keys[i].has(key))return
    keys[i].add(key)
    if((key==='act'||key==='alt')&&pulse[i]<.18){pulse[i]=1;fx('take',i)}
  }
  function step(dt){
    const s=state
    s.time+=dt;burst=max(0,burst-dt*1.19)
    if(s.finished){s.closing+=dt;return}
    const before=read(s)
    for(let i=0;i<2;i++){
      const p=s.players[i],a=before[i]
      const startX=p.x,startZ=p.z,height=p.lift
      const k=keys[i],other=keys[1-i]
      const x=Number(k.has('right'))-Number(k.has('left')),z=Number(k.has('down'))-Number(k.has('up'))
      const up=Number(other.has('act'))-Number(other.has('alt'))
      const speed=4.1/max(1,hypot(x,z))
      pulse[i]=max(0,pulse[i]-dt*2.4)
      p.vx=smooth(p.vx,x*speed,13,dt);p.vz=smooth(p.vz,z*speed,13,dt)
      p.vy=smooth(p.vy,up*(a.level?.73:2.05),13,dt)
      p.x+=dt*p.vx;p.z+=dt*p.vz;p.lift+=dt*p.vy
      if(!x&&!z&&a.inside){
        p.x=smooth(p.x,a.x,5.3,dt);p.z=smooth(p.z,a.z,5.3,dt)
      }
      // The pin catches the paper at the right height. Reeling it again
      // immediately releases the pin, even if the other end is still held.
      if(!up&&a.level)p.lift+=a.dy*(1-exp(-7*dt))
      p.x=clamp(p.x,lanes[i]-2.45,lanes[i]+2.45)
      p.z=clamp(p.z,a.z-1.44,(chart[s.stage-1]?.[i].z??0)+1.25)
      p.lift=clamp(p.lift,.53,4.42)
      // Running is heard under one's own feet. The rustle comes from
      // the partner's winding of this sheet, never from auto-centring.
      if(x||z){
        const span=hypot(p.x-startX,p.z-startZ)
        stride[i]+=span
        if(stride[i]>=1.46){
          fx('foot',i,'bridge',min(.84,span/(dt*4.92)))
          stride[i]=0
        }
      }
      if(up){
        roll[i]+=abs(p.lift-height)
        if(roll[i]>=1.22){
          fx('flap',i,'paper',min(.62,abs(p.vy)*.36))
          roll[i]=0
        }
      }
    }
    const r=read(s)
    for(let i=0;i<2;i++){
      if(r[i].ready&&!peal[i])fx('switch',i)
      peal[i]=r[i].ready
    }
    s.held=r.every(a=>a.ready)?s.held+dt:0
    if(s.held>=.235){
      s.held=0;s.stage++;burst=1;peal.fill(false)
      s.finished=s.stage===count
      fx(s.finished?'win':s.stage%3?'pearl':'secret',s.stage%2)
    }
  }
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(47,1,.1,145)
  const geometries=new Map(),coats=new Map(),owned=[]
  function own(x){owned.push(x);return x}
  function geo(C,...v){
    const k=C.name+' '+v.join('/')
    if(!geometries.has(k))geometries.set(k,new C(...v))
    return geometries.get(k)
  }
  function mat(c){
    if(c?.isMaterial)return c
    if(!coats.has(c))coats.set(c,new T.MeshPhongMaterial({color:c,shininess:28,specular:0x6e4c29}))
    return coats.get(c)
  }
  function add(parent,m,x=0,y=0,z=0){
    parent.add(m);m.position.set(x,y,z)
    return m
  }
  const group=(p,...v)=>add(p,new T.Group(),...v)
  function mesh(p,g,c,x,y,z,w=1,h=w,d=w){
    const o=add(p,new T.Mesh(g,mat(c)),x,y,z)
    o.scale.set(w,h,d)
    return o
  }
  const bulb=(p,c,x,y,z,r)=>mesh(p,geo(T.SphereGeometry,1,16,10),c,x,y,z,r)
  const box=(p,c,x,y,z,w,h,d)=>mesh(p,geo(T.BoxGeometry,1,1,1),c,x,y,z,w,h,d)
  const drum=(p,c,x,y,z,r,h)=>mesh(p,geo(T.CylinderGeometry,1,1,1,24),c,x,y,z,r,h,r)
  const ring=(p,c,x,y,z,r,w)=>{
    const m=mesh(p,geo(T.TorusGeometry,r,w,6,40),c,x,y,z)
    m.rotation.x=-PI*.5
    return m
  }
  const lit=c=>own(new T.MeshBasicMaterial({color:c}))
  const honey=lit(0xffcb4e),ivory=lit(0xfff6c1),litCyan=lit(cyan),green=lit(0x6affad)
  const bulbs=colors.map(lit)
  const cv=document.createElement('canvas');cv.width=cv.height=128
  const pen=cv.getContext('2d'),halo=pen.createRadialGradient(64,64,1,64,64,64)
  for(const [x,c] of [[0,'#ffffffff'],[.32,'#ffffff70'],[.68,'#ffffff18'],[1,'#ffffff00']])halo.addColorStop(x,c)
  pen.fillStyle=halo;pen.fillRect(0,0,128,128)
  const flare=own(new T.CanvasTexture(cv))
  function glow(p,c,x,y,z,w,a){
    const sh=own(new T.SpriteMaterial({map:flare,color:c,opacity:a,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
    const sprite=add(p,new T.Sprite(sh),x,y,z)
    sprite.scale.setScalar(w)
    return sprite
  }

  // Indigo reflected light. The distance fog is much denser over the quays.
  const mist=0x25456e
  scene.fog=new T.FogExp2(mist,.024)
  scene.background=new T.Color(mist)
  add(scene,new T.DirectionalLight(0xffe9ba,1.74),-6,10,5)
  add(scene,new T.DirectionalLight(0x91d9ff,2.32),2,6,-8)
  add(scene,new T.HemisphereLight(0x8ac6ff,0xc083c1,1.22))
  const tide=sea([0x061137,0x104b73,0,0,0,mist])
  tide.position.y=-.56
  tide.material.fragmentShader=tide.material.fragmentShader
    .replace('smoothstep(6.,17.,-sea.y)','smoothstep(21.,48.,distance(sea,cameraPosition.xz))')
    .replace('vec2 p=sea*vec2(1.43,2.);','vec2 p=sea*vec2(.64,.94);')
    .replace('vec3(.28,.30,.19)*(.16+light*.47)','vec3(.046,.116,.164)*(.14+light*.51)')
    .replace('vec3(1.,.95,.82)*glare*caustic*1.5;','vec3(.47,.91,1.)*glare*caustic*.67;')
    .replace('float mist=smoothstep',`
      float strand=smoothstep(.35,.95,sin(p.y*6.+p.x*.5+t+light*5.)*cos(2.*p.y+light*7.-t));
      c+=vec3(.99,.42,.078)*strand*(.075+exp(-abs(abs(sea.x)-7.55))+.72*exp(-abs(sea.x)*1.43));
      float mist=smoothstep`)
  own(tide.geometry);own(tide.material);scene.add(tide)

  const lanterns=colors.map(c=>add(scene,new T.PointLight(c,2,4,2)))
  const coast=signs.map((s,i)=>{
    const row=harbour(8,10,5,23+i,'coast')
    row.scale.set(1.63,1.68,1.71)
    row.traverse(o=>{
      if(!o.isMesh)return
      o.castShadow=o.receiveShadow=false
      own(o.geometry);own(o.material)
      o.material.color?.set(0x7085b7)
    })
    return add(scene,row,s*16.5,-.65,-14)
  })
  function lantern(p,x,y,z,r){
    const m=group(p,x,y,z)
    m.scale.setScalar(r)
    const b=bulb(m,honey,0,0,0,1)
    b.scale.y=1.14
    drum(m,red,0,1.1,0,.44,.26)
    drum(m,red,0,-1.1,0,.44,.26)
    drum(m,gold,0,-1.74,0,.095,1.4)
    glow(m,0xffb138,0,0,.35,4.8,.88)
    return m
  }
  // A little flotilla tied to the lantern piers. Only the last barge
  // carries a signal lamp, which replies with two short flashes and a long.
  const ferry=group(scene,0,-.34,-total-6.89)
  function barge(ship){
    const shape=new T.Shape()
    shape.moveTo(-2.3,-.68);shape.lineTo(1.68,-.74)
    shape.quadraticCurveTo(2.78,-.66,3.29,0)
    shape.quadraticCurveTo(2.76,.69,1.65,.74);shape.lineTo(-2.3,.68)
    shape.quadraticCurveTo(-2.84,0,-2.3,-.68)
    const hull=own(new T.ExtrudeGeometry(shape,{depth:.43,bevelThickness:.12,bevelSize:.16,bevelSegments:2}))
    mesh(ship,hull,0x23355a,0,-.07,0).rotation.x=-PI/2
    mesh(ship,hull,0x964622,0,.23,0,1.042,1,.56).rotation.x=-PI/2
    box(ship,cream,-1.56,.95,0,1.14,1.06,1.22)
    box(ship,red,-1.56,1.49,0,1.33,.173,1.45)
    for(const x of [-1.93,-1.56,-1.19])box(ship,ivory,x,1.15,.624,.24,.36,.056)
    for(let j=0;j<3;j++){
      const x=-.38+j*.85
      box(ship,j===1?gold:0x365ca4,x,.83,.01,.78,.76,1.23)
      for(const s of signs)box(ship,ink,x+s*.24,.83,.01,.05,.791,1.25)
    }
    drum(ship,ink,.17,2.08,-.31,.046,3.45)
    mesh(ship,geo(T.ConeGeometry,.24,.8,12),red,.18,3.86,-.31)
    const lamp=group(ship,.18,3.37,-.3)
    bulb(lamp,ivory,0,0,0,.23)
    glow(lamp,0xffdf83,0,0,.18,3.5,1)
    for(let j=0;j<4;j++)ring(ship,j===1?red:ink,-1.93+j*1.09,.35,.842,.201,.061).rotation.x=0
    return lamp
  }
  const signal=barge(ferry)
  const towers=[]
  for(let i=0;i<16;i++){
    const side=signs[i%2],m=group(scene,side*(7.55+sin(i*35)*.42),-.65,-Math.floor(i/2)*10.1+(i%2?1.1:-4.6))
    mesh(m,geo(T.CylinderGeometry,.346,.65,3.33,12),0x303350,0,1.44,0)
    mesh(m,geo(T.CylinderGeometry,.39,.452,.53,12),red,0,2.44,0)
    drum(m,gold,0,3.08,0,.59,.14)
    const eye=lantern(m,0,3.63,0,.42)
    mesh(m,geo(T.ConeGeometry,.64,.71,12),red,0,4.39,0)
    bulb(m,honey,0,4.77,0,.13)
    towers.push({m,eye})
  }
  // Old hydrographic charts, laid on striped airmail stock. Mirror the
  // engraved contours, never the writing or the heroes.
  function mapPrint(i){
    const c=document.createElement('canvas');c.width=768;c.height=1536
    const g=c.getContext('2d')
    function line(x,y,u,v,col,w=1){
      g.lineWidth=w;g.strokeStyle=col;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()
    }
    function circle(x,y,r,col,w=1){
      g.lineWidth=w;g.strokeStyle=col;g.beginPath();g.arc(x,y,r,0,tau);g.stroke()
    }
    const wash=g.createLinearGradient(0,0,768,0)
    wash.addColorStop(0,'#be7c52');wash.addColorStop(.12,'#e5bc7d');wash.addColorStop(.49,'#ffe1a2')
    wash.addColorStop(.87,'#eac282');wash.addColorStop(1,'#bf8659')
    g.fillStyle=wash;g.fillRect(0,0,768,1536)
    for(let j=0;j<28;j++){
      const q=j*64
      line(26,q,742,q,'#58406b34',1.4)
      if(j<12)line(q,0,q,1536,'#58406b34',1.4)
    }
    for(let j=0;j<11;j++){
      const x=380+245*sin(j*131+i*2),y=90+j*135
      const sc=16+(j*433)%46
      for(const k of [5,4,3,2,1,0]){
        g.beginPath()
        for(let n=0;n<65;n++){
          const a=n*tau/64,r=sc*(1+.25*cos(a*3+j)+.16*sin(a*7)+.036*sin(a*16+1.4*j))+.21*sc*k
          g.lineTo(x+r*cos(a),y+r*.78*sin(a))
        }
        g.closePath();g.strokeStyle=k?'#5a55733d':'#69443691'
        g.lineWidth=k?1.7:3
        if(!k){g.fillStyle='#95583939';g.fill()}
        g.stroke()
      }
    }
    const x=i?251:517,y=i?603:943
    for(const r of [65,99,103])circle(x,y,r,'#783d269e',2)
    for(let j=0;j<16;j++){
      const a=j*PI/8
      line(x,y,x+280*cos(a),y+280*sin(a),'#743b264e')
      g.save();g.translate(x,y);g.rotate(a);g.fillStyle=j%2?'#1e50897d':'#b84e319c'
      g.beginPath();g.moveTo(11,-8);g.lineTo(j%2?45:j%4?71:116,0);g.lineTo(11,8);g.fill()
      g.restore()
    }
    for(let j=0;j<24000;j++){
      g.fillStyle='#4f200e11';g.fillRect((j*997.331)%768,(j*127.795)%1536,j%4+1,2)
    }
    for(const u of [12,729]){
      line(u+12,0,u+12,1536,'#ffefbe',30)
      for(let j=-1;j<32;j++){
        const v=48*j
        g.fillStyle=j%2?'#ae3925':'#24528c'
        g.beginPath();g.moveTo(u,v);g.lineTo(u+24,v-21);g.lineTo(u+24,v+8);g.lineTo(u,v+29);g.fill()
      }
    }
    for(const u of [44,724])line(u,0,u,1536,'#764435',3)
    const map=own(new T.CanvasTexture(c));map.colorSpace=T.SRGBColorSpace
    map.wrapT=T.RepeatWrapping;map.anisotropy=4
    return map
  }
  function chartDeck(i){
    const cloth=own(new T.MeshPhongMaterial({map:mapPrint(i),side:T.DoubleSide,color:0x9fb3d1,shininess:21,specular:0x69422e}))
    const uniforms={spot:{value:new T.Vector2()},secondEye:{value:new T.Vector2()},feet:{value:new T.Vector2()},rim:{value:.57},vivid:{value:0},lanternLight:{value:new T.Color(colors[1-i])}}
    cloth.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,uniforms)
      shader.vertexShader='varying vec3 page;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        page=(modelMatrix*vec4(position,1.)).xyz;
      `)
      shader.fragmentShader='varying vec3 page;uniform vec2 spot;uniform vec2 secondEye;uniform vec2 feet;uniform float rim;uniform float vivid;uniform vec3 lanternLight;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        float d=min(length(page.xz-spot),length(page.xz-secondEye));
        if(d<rim)discard;
        float ring=(1.-smoothstep(.0,.025,abs(d-.918)))+.53*(1.-smoothstep(.0,.021,abs(d-1.024)));
        float foot=length(page.xz-feet);
        float shade=1.-.87*exp(-foot*foot*2.85);
        diffuseColor.rgb*=vec3(.187,.285,.61)+vec3(1.2,.67,.32)*exp(-.79*d)+.47*exp(-foot*.58);
        diffuseColor.rgb*=shade;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.064,.022,.06),clamp(ring,0.,1.));
        diffuseColor.rgb+=lanternLight*(.92*exp(-abs(d-rim)*6.)+.009)+vivid*vec3(.096,.39,.018)*exp(-abs(d-rim)*2.);
      `)
    }
    const geom=own(new T.PlaneGeometry(5.75,13.7,3,60))
    geom.rotateX(-PI/2)
    const base=geom.attributes.position.array.slice(),mat=mesh(scene,geom,cloth)
    mat.frustumCulled=false
    const position=geom.attributes.position
    function layout(a,center,t,decoy){
      uniforms.feet.value.set(state.players[i].x,state.players[i].z)
      uniforms.secondEye.value.set(decoy?.x||777,decoy?.z||777)
      uniforms.spot.value.set(a.x,a.z);uniforms.vivid.value=Number(a.ready)
      mat.position.set(lanes[i],0,center)
      cloth.map.repeat.y=13.7/11.5
      cloth.map.offset.y=-center/11.5
      for(let j=0;j<position.count;j++){
        const x=base[j*3],z=base[j*3+2],v=max(0,abs(z)-4.9)
        const tail=max(0,-total-center-z-1.7)
        const tilt=a.bank*x+a.slope*clamp(center+z-a.z,-3.7,3.7)
        const y=max(.02,state.players[i].lift+tilt)-.32*v*v
        position.setY(j,y+sin(t*1.6+x+z*2)*.022-tail*tail*.62)
      }
      position.needsUpdate=true
      geom.computeVertexNormals()
    }
    return layout
  }
  const lay=signs.map((s,i)=>chartDeck(i))

  // One fixed lantern passes through every hole. The lower ring is sewn to
  // the paper. Align its brass lip with the light and step on the glass.
  const badges=Array.from({length:4},(_,j)=>{
    const cv=document.createElement('canvas');cv.width=cv.height=160
    const g=cv.getContext('2d')
    g.lineWidth=9;g.strokeStyle='#f7b752'
    g.beginPath();g.arc(80,80,71,0,tau)
    g.fillStyle='#261941';g.fill();g.stroke()
    g.beginPath();g.arc(80,80,61,0,tau)
    g.lineWidth=2;g.strokeStyle='#fff4b6';g.stroke()
    g.translate(80,80);g.beginPath()
    if(j===0){
      for(let k=0;k<10;k++){
        const r=k%2?21:53,a=k*PI/5-PI*.5
        g.lineTo(r*cos(a),r*sin(a))
      }
    }else if(j===1){
      g.moveTo(0,41);g.bezierCurveTo(-91,-18,-25,-64,0,-23)
      g.bezierCurveTo(25,-64,91,-18,0,41)
    }else if(j===2){
      g.moveTo(24,-41);g.bezierCurveTo(-58,-48,-52,68,34,29)
      g.bezierCurveTo(-3,19,-10,-13,24,-41)
    }else{
      g.moveTo(0,-49);g.lineTo(42,0);g.lineTo(0,49);g.lineTo(-42,0)
      g.moveTo(0,-22);g.lineTo(-18,0);g.lineTo(0,22);g.lineTo(18,0)
    }
    g.closePath();g.fillStyle=['#ffdc5d','#ff9575','#90faff','#caf98b'][j];g.fill()
    const map=own(new T.CanvasTexture(cv));map.colorSpace=T.SRGBColorSpace
    return own(new T.SpriteMaterial({map,transparent:true,depthWrite:false,depthTest:false,fog:false}))
  })
  function eyelet(i){
    const rim=group(scene),guide=group(scene),lens=group(scene)
    ring(rim,ink,0,.042,0,.645,.113)
    ring(rim,gold,0,.101,0,.646,.065)
    ring(rim,bulbs[1-i],0,.125,0,.731,.031)
    const glass=drum(rim,own(new T.MeshPhongMaterial({color:0x192349,transparent:true,opacity:.69,shininess:88})),0,.047,0,.55,.066)
    for(let j=0;j<8;j++)bulb(rim,cream,.645*cos(j*PI/4),.148,.645*sin(j*PI/4),.051)
    const rod=drum(guide,ink,0,0,0,.089,1)
    const dot=bulb(lens,ivory,0,0,0,.184)
    const rimLight=ring(lens,ivory,0,.042,0,.488,.053)
    const light=glow(lens,0xffbc35,0,.12,0,2.42,.83)
    const wings=[]
    for(let j=0;j<6;j++){
      const a=tau*j/6
      const v=bulb(lens,honey,.285*cos(a),.006,.285*sin(a),.14)
      v.scale.set(.151,.052,.067);v.rotation.y=-a
      wings.push(v)
    }
    const marker=group(scene)
    const badge=add(scene,new T.Sprite(badges[0]))
    badge.scale.set(1.03,1.03,1);badge.renderOrder=4
    mesh(marker,geo(T.ConeGeometry,.195,.29,10),bulbs[1-i])
    ring(marker,bulbs[1-i],0,-.175,0,.147,.029)
    function place(a,s,t){
      badge.visible=!!a&&state.stage>=3&&!state.finished
      rim.visible=guide.visible=lens.visible=marker.visible=!!a
      if(!a)return
      const y=max(.03,s.lift+(a.x-lanes[i])*a.bank)
      badge.material=badges[a.crest]
      badge.position.set(a.x,y+.68,a.z-1.05)
      rim.position.set(a.x,y,a.z)
      rim.rotation.set(-Math.atan(a.slope),0,Math.atan(a.bank))
      rod.scale.y=a.y+.74
      guide.position.set(a.x,(a.y-.74)*.5,a.z)
      lens.position.set(a.x,a.y+.065,a.z)
      lens.rotation.y=t*.68
      light.material.opacity=.64+.1*sin(t*4.6)
      marker.visible=!a.level&&(!badge.visible||a.inside)
      marker.position.set(a.x+signs[i]*.91,max(y,a.y)+.61+sin(4*t)*.08,a.z)
      marker.rotation.z=a.dy>0?0:PI
      dot.material=rimLight.material=a.ready?green:a.level?ivory:bulbs[1-i]
      light.material.color.set(a.ready?0x38ffbb:a.level?0xffc957:colors[1-i])
      glass.material.color.set(a.ready?0x038049:0x192349)
    }
    return place
  }
  const eyes=signs.map((s,i)=>[eyelet(i),eyelet(i)])
  const players=signs.map((side,i)=>{
    const body=group(scene),actor=add(body,crab(i))
    actor.scale.setScalar(1.81)
    const marker=group(body,0,.056,0)
    for(const s of signs){
      const bar=box(marker,bulbs[i],s*.157,0,-.984,.103,.067,.474)
      bar.rotation.y=-s*.79
    }
    const head=group(body,0,1.62,0)
    const lamp=bulb(head,bulbs[i],0,0,0,.112)
    ring(head,bulbs[i],0,0,0,.19,.019)
    glow(head,colors[i],0,0,0,.89,.66)
    const cable=own(new T.BufferGeometry()),pos=new T.BufferAttribute(new Float32Array(3*23),3)
    cable.setAttribute('position',pos)
    const line=add(scene,new T.Line(cable,own(new T.LineBasicMaterial({color:colors[i],transparent:true,opacity:.8,depthWrite:false}))))
    line.frustumCulled=false
    const bits=[0,.5].map(()=>bulb(scene,bulbs[i],0,0,0,.068))
    const origin=new T.Vector3(),edge=new T.Vector3()
    function animate(p,a,b,t,dt,hit){
      body.position.set(p.x,max(.03,a.floor)+.079,p.z)
      const movement=hypot(p.vx,p.vz)
      const face=movement>.3?atan2(p.vx,p.vz):-side*.61
      const da=face-actor.rotation.y
      actor.rotation.y+=atan2(sin(da),cos(da))*(1-exp(-dt*12))
      const winding=keys[i].has('act')||keys[i].has('alt')
      actor.userData.pose({time:t,house:i,speed:min(1,movement/3.7),action:max(winding?.86:0,hit,pulse[i]),mood:a.ready||hit?'happy':winding?'shock':'calm'})
      actor.position.y=.12*hit
      marker.visible=state.stage<3&&!a.inside
      marker.rotation.y=atan2(-a.dx,-a.dz)
      marker.scale.setScalar(1+sin(t*6)*.071)
      lamp.scale.setScalar(winding?.17:.113)
      origin.copy(body.position);origin.y+=1.62
      edge.set(b.x,state.players[1-i].lift+(b.x-lanes[1-i])*b.bank+.16,b.z)
      line.material.opacity=winding?.96:.38
      const arc=(u,target)=>{
        target.lerpVectors(origin,edge,u)
        target.y+=sin(u*PI)*(1.5+i*.82)
      }
      for(let j=0;j<pos.count;j++){
        arc(j/(pos.count-1),line.position)
        pos.setXYZ(j,line.position.x,line.position.y,line.position.z)
      }
      line.position.set(0,0,0)
      pos.needsUpdate=true
      bits.forEach((m,k)=>{
        m.visible=winding||!b.level
        arc((t*(winding?1.1:.37)+k*.5)%1,m.position)
      })
    }
    return {animate,actor}
  })
  const seam=group(scene)
  const chain=[]
  for(let j=0;j<12;j++){
    const slat=group(seam)
    box(slat,ivory,0,0,0,.125,.06,1.24)
    box(slat,gold,0,.051,-.49,.133,.048,.11)
    box(slat,gold,0,.051,.49,.133,.048,.11)
    chain.push(slat)
  }
  const petals=Array.from({length:32},(_,j)=>mesh(scene,geo(T.OctahedronGeometry,.064),j%3?honey:litCyan))
  const moteGeometry=own(new T.BufferGeometry())
  const dust=new T.BufferAttribute(new Float32Array(3*170),3)
  moteGeometry.setAttribute('position',dust)
  const pollen=add(scene,new T.Points(moteGeometry,own(new T.PointsMaterial({color:0xffdfa1,size:.063,transparent:true,opacity:.79,depthWrite:false}))))
  pollen.frustumCulled=false
  let cameraZ,eyeY
  function draw(dt,aspect,reduced){
    const s=state,r=read(s),t=reduced?0:s.time,pairs=candidates(s,r)
    const hit=reduced?0:burst
    let front=0,high=0
    for(let i=0;i<2;i++){
      const p=s.players[i],a=r[i]
      const center=(p.z+a.z)*.5
      front+=center*.5
      high+=(a.floor+a.y)*.25
      const decoy=pairs[i].find(c=>c.crest!==pairs[1-i][0].crest&&c.crest!==pairs[1-i][1]?.crest)
      lay[i](a,center,t,decoy)
      for(let j=0;j<2;j++)eyes[i][j](pairs[i][j],p,t)
      lanterns[i].position.set(p.x,p.floor+1.18,p.z+.04)
      lanterns[i].intensity=2.67+(a.ready?2:0)
      const otherTarget=pairs[1-i].find(c=>c.inside)||pairs[1-i][0]
      players[i].animate(p,a,otherTarget,t,dt,hit)
    }
    const finish=s.finished?s.closing:0
    cameraZ=smooth(cameraZ??front,front,5.9,dt)
    eyeY=smooth(eyeY??high,high,5,dt)
    const anchor=cameraZ-finish*3.6
    const zoom=max(1.11,1.69/aspect)
    const pitch=(reduced?0:sin(t*.38))*.033
    camera.aspect=aspect
    camera.position.set(pitch*8,eyeY+8.45*zoom,anchor+8.02*zoom)
    camera.lookAt(0,eyeY-.24,anchor-.063)
    camera.updateProjectionMatrix()
    tide.material.uniforms.time.value=t
    tide.position.z=anchor
    coast.forEach((row,i)=>row.position.z=(anchor*.89)-19-3*i)
    ferry.position.y=-.275+sin(t*1.71)*.087
    ferry.rotation.z=sin(t*.78)*.038
    signal.visible=s.finished&&(finish<.119||finish>.19&&finish<.293||finish>.386)
    for(const {m,eye} of towers){
      m.visible=abs(m.position.z-anchor)<23
      eye.rotation.z=.133*cos(t*2.4+m.position.z)
    }
    for(let j=0;j<dust.count;j++){
      const z=sin(j*37.72)*16
      dust.setXYZ(j,sin(j*4.293)*11+cos(t+j)*.28,(j*1.684+t*.213)%8,z+anchor)
    }
    dust.needsUpdate=true
    const fill=s.finished?1:s.held/.235
    for(let j=0;j<chain.length;j++){
      const q=chain[j]
      q.visible=j<fill*12||hit>.02
      const u=j/11
      q.position.set(-.665+u*1.33,s.players[0].lift*(1-u)+s.players[1].lift*u+.12,front)
      q.rotation.z=atan2(s.players[1].lift-s.players[0].lift,1.33)
    }
    for(let j=0;j<petals.length;j++){
      const a=petals[j]
      a.visible=hit>0
      if(!a.visible)continue
      const p=s.players[j%2],q=1-hit
      a.position.set(p.x+cos(j*12.78)*q*2.74,p.lift+.11+q*(4+j%4)-4*q*q,p.z+sin(j*12.78)*q*3)
      a.scale.set(.66,2.41*hit,.66)
      a.rotation.set(q*5,j+q*4,j)
    }
  }
  function tick(dt,aspect,reduced){
    if(stopped)return
    for(let d=clamp(dt,0,.12);d>0;d-=1/120)step(min(d,1/120))
    draw(dt,max(.34,aspect||1.7),reduced)
    if(state.closing>.65){stopped=true;done()}
  }
  function dispose(){
    stopped=true
    for(const a of [...owned,...geometries.values(),...coats.values()])a.dispose()
    for(const {actor} of players)actor.traverse(m=>{if(m.isMesh&&m.name==='Smile')m.geometry.dispose()})
    scene.clear()
  }
  tick(0,1.78,false)
  return {scene,camera,tick,press,dispose,
    get title(){return acts[book(state.stage)]},
    get cue(){const c=goal(state,true);return Array.isArray(c)?c:null},
    get goal(){return goal(state)},
    hint:'Встаньте у светящихся дырочек. Если их несколько, ищите одинаковые знаки. Высотой вашего листа управляет напарник! По стрелкам возле имён поднимите или опустите друг друга. Когда оба огонька позеленеют, мост сойдётся.',
    act:'Поднять',alt:'Опустить',save:()=>copy(state),
    snapshot:()=>({...copy(state),pins:candidates(state),goal:goal(state)})}
}
