import * as T from './three.js'
import {harbour,seasons} from './harbour.js'
import {sea} from './glaze.js'
import {movement,handoffs} from './motion.js'
import {support} from './mechanics.js'
import {locks} from './locks.js'
import {ripples} from './ripples.js'
import * as Cast from './cast.js'
import {atolls,parcel} from './atolls.js'
import {freedom,landingSpot,disembark} from './freedom.js'
import {flyingLetter} from './letter.js'
import {postmarks} from './postmarks.js'
import {lanterns} from './lanterns.js'
import {voyage} from './voyages.js'
import {kite} from './kite.js'
import {harbourWorks} from './harbourworks.js'
import {fairground} from './fairground.js'
import {brineView} from './brineview.js'

const {PI,sin,cos,atan2,hypot,min,max,exp,abs}=Math
const approach=(x,to,dt,s=7)=>x+(to-x)*(1-exp(-s*dt))
const limit=(x,l,h)=>min(h,max(l,x))
const paint=new T.TextureLoader().load('./assets/horizon.webp')
paint.colorSpace=T.SRGBColorSpace
const panels=new T.TextureLoader().load('./assets/distance.webp')
panels.colorSpace=T.SRGBColorSpace
const repeat=new T.Vector3()
const colors=[0xff6142,0x4ea8fb]
const horizon=[0xc5dbe7,0xffd8c1,0xe6afb3,0xe2f4ff,0x21668c,0xffe4c4,0xffae9c,0xffdcc0]

function scenery(scene,chapter){
  const palette=seasons[chapter],fog=horizon[chapter]
  const haze=chapter===4?.030:.0187
  scene.fog=new T.FogExp2(fog,haze)
  scene.background=new T.Color(palette[5])
  const ambient=new T.HemisphereLight(chapter===4?0x87e4ff:0xfffafa,chapter===4?0x4058a5:0xffc786,chapter===4?1.32:1.57)
  const sun=new T.DirectionalLight(palette[4],2.19)
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-19,right:19,top:19,bottom:-19,near:1,far:79})
  const size=(navigator.hardwareConcurrency||8)<=4?768:1536
  sun.shadow.mapSize.set(size,size)
  sun.shadow.normalBias=.028
  sun.shadow.bias=-.00024
  const bounce=new T.DirectionalLight(chapter===4?0x70f8ff:0xa6d4ff,1.54)
  bounce.position.set(7,8,-8)
  scene.add(ambient,sun,sun.target,bounce)
  const tide=sea(palette)
  tide.position.y=-2.8
  tide.scale.setScalar(1.55)
  tide.material.uniforms.horizon.value.set(fog)
  tide.material.fragmentShader=tide.material.fragmentShader
    .replace('smoothstep(6.,17.,-sea.y)','smoothstep(22.,102.,length(sea-cameraPosition.xz))')
    .replace('vec2 p=sea*vec2(1.43,2.);','vec2 p=sea*vec2(.54,.86);')
    .replace('c+=vec3(1.,.95,.82)*glare*caustic*1.5;',`c+=vec3(1.,.95,.82)*glare*(.08+caustic*.8);
    float shimmer=smoothstep(.82,.97,cos(sea.y*10.+light*11.+t)*sin(t+sea.x*3.+sea.y*4.));
    c+=vec3(.64,.55,.38)*shimmer;
    c=mix(c,horizon,.18*smoothstep(4.,28.,length(sea-cameraPosition.xz)));`)
  scene.add(tide)
  const row=[3,4,6].indexOf(chapter)
  const sky=new T.Mesh(new T.PlaneGeometry(239,row===-1?109:68),new T.MeshBasicMaterial({
    map:row===-1?paint:panels,fog:false,depthWrite:false,color:[0xffffff,0xffe3bb,0xffb295,0xffffff,0xc5e8ff,0xffeaad,0xffebca,0xffdaa1][chapter]
  }))
  sky.renderOrder=-1000
  sky.material.onBeforeCompile=shader=>{
    shader.uniforms.mist={value:new T.Color(fog)}
    const index=2-row
    if(row>=0)shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',T.ShaderChunk.map_fragment.replaceAll('vMapUv',`vec2(vMapUv.x,(${index}.0+.014+vMapUv.y*.972)/3.0)`))
    shader.fragmentShader='uniform vec3 mist;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight=mix(mist,outgoingLight,smoothstep(.29,.465,vMapUv.y));
      #include <opaque_fragment>`)
  }
  sky.material.customProgramCacheKey=()=>'far'+row
  scene.add(sky)
  const coast=[]
  for(let i=0;i<4;i++){
    const shore=harbour(8,10,chapter,chapter*4+i,'coast')
    const side=i%2?1:-1
    shore.scale.set(3.85,3.7+sin(i*1.45+chapter)*.84,3.97)
    if(row>=0)shore.scale.y=chapter===4?4.6:3.6
    if(chapter===6){shore.rotation.z=side*.17;shore.rotation.x=side*.13}
    shore.position.set(side*((row<0?13.8:18.5)+2.7*cos(i+chapter)),-2.53,-20-(i>1?49:0)+side*4.8)
    if(chapter===6)shore.position.y-=1.75
    shore.traverse(p=>{if(p.isMesh)p.castShadow=p.receiveShadow=false})
    shore.userData.home=shore.position.x
    coast.push(shore);scene.add(shore)
  }
  const stars=new Float32Array(960)
  for(let i=0;i<stars.length;i+=3){
    stars[i]=sin(i*77.32)*16;stars[i+1]=(i*34.29)%19;stars[i+2]=cos(i*4.127)*19
  }
  const dust=new T.Points(new T.BufferGeometry(),new T.PointsMaterial({color:chapter===4?0x89fafa:0xfff4bc,size:chapter===3?.09:.045,transparent:true,opacity:.86,depthWrite:false}))
  scene.add(dust)
  const pts=new T.BufferAttribute(stars,3)
  dust.geometry.setAttribute('position',pts)
  return {
    shift(amount){for(const g of coast)g.position.z+=amount},
    tick(x,z,t,shift,radius,span,range){
      // Preserve colour contrast on the far shore when the lens backs out.
      scene.fog.density=haze/(1+max(0,range-12)*.034)
      const size=19+Math.round(max(0,span-23)*.48)
      const lens=sun.shadow.camera
      if(lens.right!==size){
        Object.assign(lens,{left:-size,right:size,bottom:-size,top:size})
        lens.updateProjectionMatrix()
      }
      sun.target.position.set(x,.1,z-6)
      sun.position.set(x-15,21,z+2)
      sky.position.set(x*.63+9*sin(shift*.43),(row===-1?25.5:15.4)+sin(shift*.63)*.96,z-94)
      tide.position.z=z;tide.material.uniforms.time.value=t
      for(const [i,g] of coast.entries()){
        const home=g.userData.home
        g.position.x=home+Math.sign(home)*radius
        const local=z-g.position.z
        if(local < -29)g.position.z-=98
        if(local > 84)g.position.z+=98
        g.visible=z-g.position.z>-12
        if(chapter===6)g.position.y=-4.28+.5*sin(.8*t+i)
        if(chapter===1||chapter===7)g.position.y=-2.48+.2*sin(.9*t+i)
      }
      dust.position.set(x,0,z-8)
      for(let j=0;j<pts.count;j++){
        pts.setY(j,((j*7.492+t*(chapter===3?-1.32:.29)+19000)%19)-3)
        pts.setX(j,sin(j*32.427)*16+.81*sin(t+j))
      }
      pts.needsUpdate=true
    },
    dispose(){
      sun.shadow.dispose()
      for(const a of [tide,sky,...coast,dust])a.traverse(m=>{m.geometry?.dispose();m.material?.dispose()})
    }
  }
}

let shadowMap
function makeShade(){
  if(!shadowMap){
    const c=document.createElement('canvas')
    c.width=c.height=64
    const ctx=c.getContext('2d'),gradient=ctx.createRadialGradient(32,32,0,32,32,32)
    gradient.addColorStop(0,'#281408ca');gradient.addColorStop(.6,'#2814087a');gradient.addColorStop(1,'#28140800')
    ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64)
    shadowMap=new T.CanvasTexture(c)
  }
  const s=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false}))
  s.rotation.x=-PI/2
  return s
}
// Small pennants stay a constant screen size once the couriers separate.
// The notches distinguish them even when the two paints look alike.
function pennant(i){
  const c=document.createElement('canvas')
  c.width=c.height=96
  const g=c.getContext('2d')
  g.lineJoin='round'
  g.beginPath()
  g.moveTo(11,17);g.lineTo(85,17);g.lineTo(48,84);g.closePath()
  g.fillStyle=i?'#087be8':'#ee3923'
  g.fill()
  for(const [ink,w] of [['#123549',16],['#fffad5',7]]){
    g.strokeStyle=ink;g.lineWidth=w;g.stroke()
  }
  g.fillStyle='#fffad5'
  for(let j=0;j<=i;j++)g.fillRect(43-i*8+j*16,29,10,17)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  const flag=new T.Sprite(new T.SpriteMaterial({map,sizeAttenuation:false,depthWrite:false,depthTest:false,fog:false}))
  flag.center.set(.5,0)
  flag.scale.setScalar(.032)
  flag.renderOrder=94
  return flag
}

function rescueFloat(i){
  const c=document.createElement('canvas')
  c.width=c.height=128
  const g=c.getContext('2d')
  g.fillStyle='#0c3143';g.beginPath()
  g.arc(64,56,49,0,PI*2);g.fill()
  g.beginPath();g.moveTo(49,98);g.lineTo(64,122);g.lineTo(79,98);g.fill()
  for(let j=0;j<8;j++){
    g.beginPath();g.arc(64,56,35,PI*j/4,PI*(j+1)/4+.01)
    g.strokeStyle=j%2?'#fff6d2':i?'#3aabff':'#fa6330';g.lineWidth=20;g.stroke()
  }
  g.font='bold 30px sans-serif';g.textAlign='center';g.fillStyle='#fffce2';g.fillText(i?'Т':'Л',64,67)
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
  const s=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false,depthTest:false,fog:false}))
  s.renderOrder=95;s.visible=false
  return s
}
function stage(index,checkpoint){
  const map=voyage(index,checkpoint),model=atolls(map)
  const foes=map.things.map((it,i)=>{
    if(it.kind!=='enemy')return null
    const obj=Cast.foe(it.enemy)
    obj.position.set(it.x,it.y,it.z)
    obj.scale.setScalar(['seal','bell','collector'].includes(it.enemy)?2.56:1.56)
    model.group.add(obj)
    return obj
  })
  const extent=map.land.reduce((edge,l)=>max(edge,abs(l.x)+l.w*.5),0)
  const lift=map.bay&&map.land.find(l=>l.motor!=null)
  const roof=lift&&map.land.find(l=>l.y>lift.y+lift.dy-.1&&abs(l.z-lift.z)<6&&abs(l.x-lift.x)<16)
  return {model,map,foes,extent,lift,roof}
}
function floorAt(land,p){
  let y=-2.81
  for(const a of land)if(abs(p.x-a.x)<a.w*.5+.09&&abs(p.z-a.z)<a.d*.5+.09&&a.y<=p.y+.27&&(a.kind!=='bridge'||a.active))y=max(y,support(a,p.x,p.z))
  return y
}
function makeEffects(scene){
  const geo=new T.IcosahedronGeometry(1,0)
  const mat=new T.MeshBasicMaterial({color:0xffda9b})
  const instances=new T.InstancedMesh(geo,mat,160),particles=[]
  instances.frustumCulled=false;instances.count=0;scene.add(instances)
  const helper=new T.Object3D()
  const shades=[0xfffcde,0xffc749,0xff6a35,0xa4ffff,0x48ceef].map(c=>new T.Color(c))
  const dust=[0xfadfba,0xe2a269,0xffecd1,0xc9f8ff,0x78d9ea,0xe8eaeb,0xda9360].map(c=>new T.Color(c))
  function burst(p,e={},n=14){
    const shift=particles.length,power=e.intensity??.84
    const air=e.type==='dash',celebrate=!e.type||e.type==='win'||e.type==='pickup'
    const clash=e.type==='hit'||e.type==='fight'||e.type==='attack'
    const ice=e.material==='ice',timber=['wood','float','bridge','ferry','sink'].includes(e.material)
    for(let i=0;i<n;i++){
      const f=i*2.397+shift,r=(.65+(i%7)*.31)*(.62+.38*power)
      const h=celebrate?1.1:clash?.86:air?.42:.24
      const base=ice?3+i%2:timber?i%3:air?5:6
      const pigment=celebrate||clash?shades[i%3]:dust[base]
      const bias=air?.27+i*.026:0
      particles.push({x:p.x,y:p.y+(clash?.51:air?.24:.06),z:p.z,u:sin(f)*r-p.vx*bias,
        v:(1.32+(i%9)*.46)*h,w:cos(f)*r-p.vz*bias,age:0,pigment,
        life:.18+h*.34,size:(celebrate?.074:.048)*(.63+.37*power)})
    }
    if(particles.length>160)particles.splice(0,particles.length-160)
  }
  return {
    shift(dz){for(const p of particles)p.z+=dz},
    burst,tick(dt){
      let n=0
      for(let i=particles.length-1;i>=0;i--){
        const p=particles[i]
        p.age+=dt
        if(p.age>p.life){particles.splice(i,1);continue}
        p.v-=14*dt;p.x+=dt*p.u;p.y+=p.v*dt;p.z+=dt*p.w
        helper.position.set(p.x,p.y,p.z)
        helper.scale.setScalar(p.size*(1-p.age/p.life));helper.rotation.set(p.x,p.z,p.y);helper.updateMatrix()
        instances.setMatrixAt(n,helper.matrix);instances.setColorAt(n++,p.pigment)
      }
      instances.count=n
      if(n){instances.instanceMatrix.needsUpdate=true;instances.instanceColor.needsUpdate=true}
    },
    dispose(){instances.dispose();geo.dispose();mat.dispose()}
  }
}

export function expedition(index,checkpoint,notify,continuous=()=>true){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(52,16/9,.08,162)
  const games=fairground(scene),works=harbourWorks(scene),silk=kite(scene)
  const signals=brineView(scene)
  const sail=flyingLetter(scene),lights=lanterns(scene),mail=index===0?postmarks(scene):null
  const backdrop=scenery(scene,Math.floor(index/12)),effects=makeEffects(scene)
  let current=stage(index,checkpoint),sim=freedom(current.map,checkpoint)
  let next,behind,step=0,localTime=0,ready=false,noise=0,quiet=false
  let x=0,z=0,y=0,yaw=0,distance=0,angle=.285,tween=0,tilt=0,extraZoom=0
  let survey=0,radius=0,leadX=0,leadZ=0
  scene.add(current.model.group)
  const actors=[0,1].map(i=>{
    const obj=Cast.crab(i),shade=makeShade(),box=parcel(i)
    box.visible=false
    obj.rotation.y=PI
    const ring=new T.Mesh(new T.RingGeometry(.49,.545,36),new T.MeshBasicMaterial({color:colors[i],transparent:true,depthWrite:false}))
    ring.rotation.x=-PI/2
    const rescue=rescueFloat(i)
    scene.add(obj,shade,ring,rescue)
    return {obj,box,shade,ring,rescue,motion:movement(),running:false,lastSkid:0}
  })
  const gates=locks(scene),foam=ripples(scene),transfers=handoffs(scene,actors)
  function unload(part){
    if(!part)return
    scene.remove(part.model.group)
    part.foes.forEach(f=>f?.removeFromParent())
    part.model.dispose()
  }
  function preview(){
    if(next||index%12===11||index===95||!continuous(index))return
    next=stage(index+1)
    next.sim=freedom(next.map)
    next.model.tick(next.sim,localTime,quiet)
    const g=next.model.group
    g.position.z=-current.map.length
    if(g.userData.start)g.userData.start.visible=false
    scene.add(g)
  }
  function onward(){
    preview()
    if(!next)return
    const shift=current.map.length
    next.model.connect(current.model)
    // The tide takes the old route below the water line, leaving only
    // the shared shore. The rear lip stays solid while it recedes.
    unload(behind);behind=current
    behind.model.group.position.z=shift
    current=next;next=null;index++
    current.model.group.position.z=0
    const old=sim.players
    sim=current.sim
    disembark(sim,old,shift)
    transfers.reset()
    for(const h of actors)h.motion.reset()
    effects.shift(shift)
    z+=shift;tween+=shift;step=0
    backdrop.shift(shift)
  }
  function tick(dt,inputs){
    localTime+=dt
    for(const e of sim.tick(dt,inputs)||[]){
      const i=e.i===1?1:0,p=sim.players[i]
      actors[0].motion.event(e,0,sim)
      actors[1].motion.event(e,1,sim)
      transfers.event(e,sim)
      foam.event(e,p)
      current.model.react?.(e,p,sim)
      if(e.type==='fight'&&current.foes[e.targetId])current.foes[e.targetId].userData.defeatedAt=localTime
      if(e.type==='hit')noise=.16
      if(e.type==='land'||e.type==='bump')noise=max(noise,((e.intensity||0)-.51)*.12)
      if(!quiet){
        if(e.type==='win')for(const q of sim.players)effects.burst(q,e,32)
        else if(e.type==='land'||e.type==='jump'){
          if(!['sand','ice'].includes(e.material))effects.burst(p,e,Math.ceil(10*(e.intensity||.36)))
        }else if(['hit','attack','fight','dash','bounce','pickup','bump','brush'].includes(e.type))
          effects.burst(p,e,e.type==='dash'?16:9)
      }
      notify(e)
    }
    for(const [i,p] of sim.players.entries()){
      const h=actors[i],speed=hypot(p.vx,p.vz)
      if(p.grounded&&!p.dash&&!p.reel&&p.slip>.226&&localTime-h.lastSkid>.31){
        notify({type:'skate',i,intensity:p.slip})
        h.lastSkid=localTime
      }
      const moving=speed>.6&&p.grounded
      if(moving&&!h.running&&!p.dash&&p.stride<.84)
        notify({type:'foot',i,intensity:.52,material:sim.land[p.ground].kind})
      h.running=moving||!p.grounded
    }
    effects.tick(dt)
    step++
    if(!next&&step>22&&(!sim.bay||sim.links[1])&&-min(sim.players[0].z,sim.players[1].z)>max(2,current.map.length-32))preview()
    if(behind){
      if(quiet||sim.time>=.9){unload(behind);behind=null}
      else{
        const u=sim.time/.9,drop=u*u*(3-2*u)
        behind.model.group.position.set(0,-9*drop,behind.map.length+3*drop)
      }
    }
    noise=max(0,noise-dt)
  }

  function view(dt,ratio,reduced,speaker,touchHeight=0,calling){
    const [a,b]=sim.players,mid=(a.z+b.z)/2,t=reduced?0:localTime
    quiet=reduced
    current.model.tick(sim,t,reduced)
    gates.tick(sim,dt,t,reduced)
    foam.tick(sim,dt,t,reduced)
    sail.update(sim,dt,t,reduced)
    lights.tick(sim,t,reduced)
    mail?.tick(sim,t,reduced)
    const gapX=abs(a.x-b.x),gapZ=abs(a.z-b.z),high=abs(a.y-b.y)
    const newX=(a.x+b.x)/2,newY=max(-1.15,(a.y+b.y)*.5-(a.grounded?0:.43)-(b.grounded?0:.43))
    // Ease from the travelling camera to a high three-quarter view. The
    // central court must be navigable in all four directions, even south.
    const bay=sim.bay?1:0
    // Let the first pier frame the two branches and the skyline. As the
    // pair leaves it, the viewing angle rises to reveal the courtyards.
    survey=ready?approach(survey,bay,dt,3.3):bay
    const approachBay=survey*limit(1-(abs(mid)+gapZ*.4)/13,0,1)
    // Draw the coastline away before the party steps onto a wide chart.
    // Keep it still while the couriers explore independent wings.
    const width=bay?current.extent:next?.sim.bay?
      next.extent*limit(1-(current.map.length+mid)/30,0,1):0
    radius=ready?approach(radius,width,dt,4):width
    if(!ready){x=newX;z=mid;y=newY}
    const lead=bay&&!reduced?limit(1-(gapX+gapZ)*.04,0,1)*.14:0
    leadX=approach(leadX,lead*limit(a.vx+b.vx,-13,13),dt,3.7)
    leadZ=approach(leadZ,lead*limit(a.vz+b.vz,-13,13),dt,3.7)
    // When one courier reaches the outer wall, spend the spare water
    // margin on the other courier's next landing (e.g. the high lift).
    const edge=limit(max(abs(a.x),abs(b.x))-current.extent+8,0,3.8)
    let focus=newX-limit(newX,-edge,edge)*limit((gapX-16)/11,0,1)*survey
    const {lift,roof}=current
    let riding=0
    if(roof){
      // Include the landing while winding the drum. Ease in as the rider
      // approaches, not on contact, so jumping doesn't pop the lens.
      for(const p of sim.players)riding=max(riding,limit((10-hypot(p.x-lift.x,p.z-lift.z))/6,0,1))
      const centre=(min(a.x,b.x,roof.x)+max(a.x,b.x,roof.x))*.5
      focus+=(centre-focus)*riding
    }
    x=approach(x,focus+leadX,dt,8);z=approach(z,mid+leadZ,dt,10)
    y=approach(y,newY,dt,4.4)
    camera.aspect=ratio
    camera.fov=ratio<1?62:52
    const f=1/Math.tan(camera.fov*PI/360)
    let horizontal=gapX*.5+2.35+survey*4.85
    if(riding)horizontal+=max(0,abs(roof.x-focus)+6.2-horizontal)*riding
    const arena=sim.land.find(l=>(l.table||l.rudder!=null||l.volley)&&abs(l.z-mid)<l.d*.5+1)
    if(arena)horizontal=max(horizontal,arena.w*.62+abs(x-arena.x))
    const first=sim.things.find(o=>o.duet==='light'&&!o.done)
    if(first&&abs(mid-first.z)<4){
      for(const o of sim.things)if(o.link===first.link)horizontal=max(horizontal,abs(x-o.x)+1.8)
    }
    const fitX=horizontal*f/max(.29,ratio)*1.12+gapZ*.39
    const desired=max(fitX,7.1+gapZ*.75+high*.74,ratio<1?7.2/ratio:7.35,
      survey*(14.8+gapZ*.79+high*.37)+max(6.2,current.extent*1.17-21)*approachBay)
    distance=ready?approach(distance,desired,dt,desired>distance?11:3.4):desired
    distance=max(distance,desired*.91)
    camera.far=bay?max(162,distance+120):162
    const overEdge=p=>{
      const a=sim.land[p.ground]
      if(!a)return 1
      const fwd=p.z-a.z+a.d*.5
      return 1-limit((Math.min(fwd,a.w/2-abs(p.x-a.x))-.24)/2.7,0,1)
    }
    const danger=a.fallen||b.fallen
    let target=([3,4,6].includes(current.map.chapter)?.255:.285)+limit(gapZ*.023+high*.031,0,.285)
    if(arena)target=max(target,arena.rudder!=null?.49:.77)
    target+=reduced?.103:.148*max(overEdge(a),overEdge(b))
    if(danger)target=max(target,.652)
    for(const l of sim.land){
      const dz=l.z-z
      if(dz>1&&dz<distance&&abs(l.x-x)<l.w*.5+1.7&&l.y>y+.58)
        target=max(target,limit(atan2(l.y-y+.6,dz)-.12,.345,.735))
    }
    // When either player is behind a tall shelf, steepen the view before
    // the foreground begins to cover their shell.
    if(survey>.001){
      let pitch=.705-.31*approachBay+limit(gapX*.005+gapZ*.009,0,.19)
      for(const p of sim.players)for(const l of sim.land){
        const dz=l.z-p.z-l.d*.5
        if(!l.active||dz<0||dz>12||abs(l.x-p.x)>l.w*.5+.8)continue
        if(l.y>p.y+.48)pitch=max(pitch,limit(atan2(l.y-p.y,dz+.3),.7,1.17))
      }
      target+=(pitch-target)*survey
    }
    angle=!ready&&bay?target:approach(angle,target,dt,danger?8:3.4)
    yaw=approach(yaw,reduced||bay?0:limit(-(a.vx+b.vx)*.009,-.13,.13),dt,3)
    const shake=reduced?0:noise*.32,pitch=angle+.187-.139*survey+.174*approachBay,travel=distance*cos(pitch)
    camera.position.set(x+sin(yaw)*travel+shake*sin(t*85),y+distance*sin(pitch)+.45+shake*cos(t*77),z+travel*cos(yaw))
    // Frame the projected feet, shell and rescue buoy of both players.
    // Pitch down for the nearer player. If the span exceeds the lens,
    // pull back along the optical axis without moving the aim point.
    const pos=camera.position,dx=sin(yaw),dz=cos(yaw)
    // Keep feet and the nearby catching ring above a player's thumbs
    // as the boats separate. At the centre we can still show the skyline.
    const crowd=limit((gapX-2.6)/3.5,0,1)
    const thumbLine=touchHeight&&ratio>=1?limit(1-2*max(145,touchHeight*.23)/touchHeight,.19,.61):.7
    const low=Math.atan((.7+crowd*(thumbLine-.7))/f),top=Math.atan(.72/f)
    let floor=-PI,ceiling=PI
    for(const p of sim.players){
      const depth=(pos.x-p.x)*dx+(pos.z-p.z)*dz
      const foot=pos.y-(p.fallen?max(.66,p.safe.y+1.1):p.y)
      floor=max(floor,atan2(foot,depth-.32)-low)
      ceiling=min(ceiling,atan2(foot-(p.fallen?1:1.82),depth+.36)+top)
    }
    const targetTilt=(floor>ceiling?(floor+ceiling)/2:limit(angle,floor,ceiling))-angle
    tilt=limit(approach(tilt,targetTilt,dt,5),min(floor-angle,targetTilt),max(ceiling-angle,targetTilt))
    const look=angle+tilt,co=cos(look),si=sin(look)
    let pull=0
    for(const p of sim.players){
      const along=(pos.x-p.x)*dx+(pos.z-p.z)*dz
      const cross=abs((pos.x-p.x)*dz-(pos.z-p.z)*dx)
      const foot=pos.y-(p.fallen?max(.66,p.safe.y+1.1):p.y)
      for(const up of [0,p.fallen?1:1.82]){
        const depth=along*co+(foot-up)*si
        const height=abs(along*si-(foot-up)*co)
        pull=max(pull,max((cross+.94)/(.88*ratio),height/.738)*f+.35-depth)
        if(bay&&touchHeight&&ratio>=1&&!up){
          // Clear the two thumb zones by the shorter exit. A large
          // diagonal split can otherwise put one crab under the jump key.
          const strip=limit(1-2*max(218,touchHeight*.4)/(touchHeight*ratio),.34,.75)
          const safe=min((cross+.94)/(strip*ratio),(foot*co-along*si)/thumbLine)
          pull=max(pull,safe*f-depth)
        }
      }
    }
    extraZoom=max(pull,approach(extraZoom,pull,dt,4))
    repeat.set(-dx*co,-si,-dz*co)
    pos.addScaledVector(repeat,-extraZoom)
    repeat.add(pos)
    camera.lookAt(repeat);camera.updateProjectionMatrix();ready=true
    const range=(distance+extraZoom)*survey
    backdrop.tick(x,z,t,tween*.005,radius,max(gapX,gapZ)*survey,range)
    for(const [i,p] of sim.players.entries()){
      const {obj,shade,ring,motion}=actors[i]
      motion.pose(obj,sim,i,dt,t,reduced,calling?.(i)?String(i):speaker)
      const fall=p.fallen>0
      const buoy=actors[i].rescue
      buoy.visible=fall
      buoy.position.set(p.x,Math.max(.66,p.safe.y+1.1)+.08*sin(t*6),p.z)
      buoy.scale.setScalar(.12*distance)
      const h=actors[i]
      if(bay&&!h.flag){
        h.flag=pennant(i)
        scene.add(h.flag)
        h.halo=new T.Mesh(new T.RingGeometry(.41,.62,36),new T.MeshBasicMaterial({color:0x123549,transparent:true,depthWrite:false}))
        h.halo.rotation.x=-PI/2
        scene.add(h.halo)
      }
      if(h.flag){
        h.flag.visible=!!bay&&!fall&&range>16
        h.flag.position.set(p.x,p.y+1.81,p.z-.48)
        h.flag.material.opacity=limit((range-16)*.19,0,1)
        h.halo.visible=false
      }
      const deck=sim.land[p.ground]
      shade.rotation.set(-PI/2+(deck?.pitch||0),0,deck?.roll||0,'ZXY')
      const floor=floorAt(sim.land,p)
      shade.visible=!fall
      shade.position.set(p.x,floor+.043,p.z)
      shade.scale.setScalar(limit(1.5-(p.y-floor)*.21,.68,1.6))
      const target=landingSpot(sim,p)
      ring.visible=!!target&&!fall
      if(target){
        ring.position.set(target.x,target.y+.082,target.z)
        ring.material.opacity=limit(target.time*8,.1,.95)
        const scale=.81+.29*min(1,target.time)
        ring.scale.setScalar(scale)
        if(bay){
          ring.scale.setScalar(max(scale,limit(range*.034,1,1.56)))
          h.halo.visible=true
          h.halo.position.copy(ring.position)
          h.halo.position.y-=.018
          h.halo.scale.copy(ring.scale)
          h.halo.material.opacity=ring.material.opacity*.73
        }
      }

    }
    games.update(sim,dt,reduced)
    works.update(sim,dt,reduced);silk.update(sim)
    signals.update(sim,t,reduced)
    transfers.update(sim,dt,reduced)
    for(const [j,o] of sim.things.entries()){
      const enemy=current.foes[j]
      if(!enemy)continue
      const defeat=o.done?limit((localTime-(enemy.userData.defeatedAt??-1))/.46,0,1):0
      enemy.visible=!o.done||(!reduced&&defeat<1)
      if(!enemy.visible)continue
      const p=hypot(o.x-a.x,o.z-a.z)<hypot(o.x-b.x,o.z-b.z)?a:b
      enemy.position.set(o.x,o.y,o.z)
      enemy.rotation.y=atan2(p.x-o.x,p.z-o.z)
      enemy.userData.pose({time:t,defeat,mood:o.hit?'shock':'angry',hit:o.hit||0,action:o.action||0})
      signals.pose(enemy,o,t,reduced)
    }
  }
  function dispose(){
    unload(current);unload(next)
    unload(behind)
    games.dispose();works.dispose();silk.dispose();signals.dispose()
    gates.dispose();transfers.dispose();foam.dispose();backdrop.dispose();effects.dispose();sail.dispose();lights.dispose();mail?.dispose()
    for(const h of actors){
      h.box.userData.dispose?.()
      if(h.flag){h.flag.material.map.dispose();h.flag.material.dispose();h.halo.geometry.dispose();h.halo.material.dispose()}
      h.rescue.material.map.dispose();h.rescue.material.dispose()
      for(const mesh of [h.ring,h.shade]){mesh.geometry.dispose();mesh.material.dispose()}
    }
    scene.clear()
  }
  return {scene,camera,tick,view,onward,dispose,get sim(){return sim},get map(){return current.map},get index(){return index}}
}
