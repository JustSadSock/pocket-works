// The return post. Seventeen pairs of stamps lift seventeen circles of roofs.
import * as T from './three.js'
import {crab} from './cast.js'
import {sea} from './glaze.js'
const {sin,cos,PI,min,max,abs,hypot}=Math
const tau=2*PI,clamp=x=>min(1,max(0,x))
const sides=[-1,1],colors=[0xff5427,0x1387ff],ink=0x352038,gold=0xffcf5b,ivory=0xfff8c7
let panorama
function print(w,h,fn){
  const paper=document.createElement('canvas')
  paper.width=w;paper.height=h
  const c=paper.getContext('2d')
  fn(c)
  const map=new T.CanvasTexture(paper)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}
function envelope(c){
  c.fillStyle='#fff1c8';c.fillRect(0,0,1024,512)
  c.save()
  c.transform(1,0,-.52,1,0,0)
  for(let i=0;i<42;i++){
    c.fillStyle=i%2?'#c53222':'#245791'
    c.fillRect(i*32,0,23,512)
  }
  c.restore()
  c.fillStyle='#fff0cf';c.fillRect(34,34,956,444)
  c.strokeStyle='#bc8448';c.lineWidth=5
  c.beginPath();c.moveTo(34,478);c.lineTo(512,198);c.lineTo(990,478);c.stroke()
  c.fillStyle='#ffe5a3'
  c.beginPath();c.moveTo(34,34);c.lineTo(512,289);c.lineTo(990,34)
  c.shadowColor='#b47e57';c.shadowBlur=16;c.shadowOffsetY=9
  c.fill();c.stroke()
  c.shadowBlur=c.shadowOffsetY=0
  c.fillStyle='#c5371e';c.strokeStyle='#711e1f'
  c.beginPath();c.arc(512,288,69,0,tau);c.fill();c.stroke()
  c.strokeStyle='#ffcc62'
  c.beginPath();c.arc(512,288,56,0,tau);c.stroke()
  for(let i=-2;i<=2;i++){
    c.beginPath();c.moveTo(512,316);c.lineTo(512+sin(i*.46)*44,310-cos(i*.46)*51);c.stroke()
  }
}
function tiles(c){
  c.fillStyle='#bd7b74';c.fillRect(0,0,1024,256)
  for(let j=0;j<9;j++){
    const y=246-j*32
    for(let i=-1;i<25;i++){
      const x=1024/24*(i+.5*(j%2))
      const g=c.createLinearGradient(x,y-13,x,y+17)
      g.addColorStop(0,'#ca9d8a');g.addColorStop(.81,'#fff4d5');g.addColorStop(1,'#f79f73')
      c.fillStyle=g;c.strokeStyle='#7c4d3f';c.lineWidth=2
      c.beginPath();c.arc(x,y,21.3,0,PI);c.lineTo(x-21,y-29);c.lineTo(x+21,y-29);c.closePath()
      c.fill();c.stroke()
    }
  }
}
function shutters(c){
  const g=c.createLinearGradient(0,0,0,256)
  g.addColorStop(0,'#7b3c32');g.addColorStop(.17,'#fff6df');g.addColorStop(.8,'#ffecc0');g.addColorStop(1,'#b68a80')
  c.fillStyle=g;c.fillRect(0,0,256,256)
  for(const x of [64,192]){
    for(const y of [83,183]){
      c.fillStyle='#904025';c.fillRect(x-49,y-15,98,59)
      c.fillStyle='#2f3549';c.fillRect(x-23,y,46,46)
      c.beginPath();c.arc(x,y,23,0,tau);c.fill()
      c.fillStyle='#f7d584';c.fillRect(x-18,y,36,40)
      c.strokeStyle='#8d5635';c.lineWidth=5
      c.beginPath();c.moveTo(x,y);c.lineTo(x,y+40);c.moveTo(x-18,y+12);c.lineTo(x+18,y+12);c.stroke()
      c.fillStyle='#fff6c7';c.fillRect(x-36,y+45,72,7)
    }
  }
}

export function lastHarbour(){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(48,1,.1,460)
  const assets=[]
  function own(obj){assets.push(obj);return obj}
  const flat=(color,opts)=>own(new T.MeshBasicMaterial({color,...opts}))
  const mat=opts=>own(new T.MeshPhongMaterial({shininess:16,...opts}))
  function add(p,o,x=0,y=0,z=0){o.position.set(x,y,z);p.add(o);return o}
  function mesh(p,g,m,...xyz){return add(p,new T.Mesh(g,m),...xyz)}
  function many(g,m,n){
    const inst=add(scene,own(new T.InstancedMesh(g,m,n)))
    inst.frustumCulled=false
    return inst
  }
  const rect=own(new T.PlaneGeometry(1,1)),box=own(new T.BoxGeometry(1,1,1))
  const sphere=own(new T.SphereGeometry(1,10,7))
  const brass=mat({color:gold}),chocolate=flat(ink),glow=flat(ivory)
  const sun=add(scene,new T.DirectionalLight(0xffecd0,2.3),-3,7,4)
  add(scene,new T.DirectionalLight(0xffbf84,3.2),5,4,-5)
  add(scene,new T.HemisphereLight(0xffeeee,0xe9ab91,1.74))
  if(!panorama){
    panorama=new T.TextureLoader().load('./assets/horizon.webp')
    panorama.colorSpace=T.SRGBColorSpace
  }
  const mist=0xffdbb2
  scene.fog=new T.FogExp2(mist,.019)
  scene.background=new T.Color(mist)
  const sky=mesh(scene,rect,flat(0xffffff,{map:panorama,fog:false,depthWrite:false}),0,32,-125)
  sky.scale.set(350,138,1)
  sky.renderOrder=-100
  sky.visible=!!panorama.image
  if(!sky.visible)scene.userData.waitForSky=()=>{
    if(!panorama.image)return false
    sky.visible=true
    delete scene.userData.waitForSky
    return true
  }
  sky.material.onBeforeCompile=program=>{
    program.uniforms.haze={value:scene.fog.color}
    program.fragmentShader='uniform vec3 haze;\n'+program.fragmentShader
      .replace('#include <color_fragment>','diffuseColor.rgb=mix(haze,diffuseColor.rgb,smoothstep(.224,.29,vMapUv.y));')
  }
  const tide=add(scene,sea([0x103550,0x118493,0,0,0,mist]),0,-10,0)
  tide.scale.setScalar(2)
  tide.renderOrder=-93
  own(tide.geometry)
  own(tide.material).fragmentShader=tide.material.fragmentShader
    .replace('smoothstep(6.,17.,-sea.y)','smoothstep(28.,118.,-sea.y)')
    .replace('vec2 p=sea*vec2(1.43,2.);','vec2 p=sea*vec2(.295,.862);')

  const n=340,o=new T.Object3D(),tint=new T.Color()
  const walls=many(box,mat({map:own(print(256,256,shutters))}),n)
  const roofs=many(own(new T.CylinderGeometry(.21,.91,1,4).rotateY(PI/4)),mat({flatShading:true,map:own(print(1024,256,tiles))}),n)
  const trim=many(box,mat({color:0xffdeb0}),n)
  const chimneys=many(box,mat({color:0xffd384}),n)
  const lamps=many(sphere,glow,n)
  const pal=[0xebb059,0xffe0c0,0xff9957,0x86d5cd,0xf8b1a3]
  const tile=[0xbe352b,0x3c6984,0xf76827,0xcf4824,0x257774]
  const homes=Array.from({length:n},(_,i)=>{
    const step=Math.floor(i/20),side=i%2?1:-1
    const a=(Math.floor(i/2)%10)*tau/10+.43*step
    const r=4+step%5*2.45
    const x=step<14?side*(17+cos(a)*r):(i%20-9.5)*1.92
    const z=step<14?-12-15*Math.floor(step/5)+sin(a)*r:-6-(step-14)*5+cos(i)*1.06
    return {x,z,step,a,w:1.48+.36*cos(i*7.24),h:3.3+1.18*sin(13.6*i)+(step<14?2.8-.2*r:0)}
  })
  function stamp(inst,i,x,y,z,w,h,d){
    o.position.set(x,y,z);o.scale.set(w,h,d);o.updateMatrix()
    inst.setMatrixAt(i,o.matrix)
  }
  let drawnStage=-1,drawnRise=-1
  function city(s){
    if(drawnStage===s.stage&&drawnRise===s.rise)return
    drawnStage=s.stage
    drawnRise=s.rise
    for(const [i,{x,z,step,a,w,h}] of homes.entries()){
      const lit=step<s.stage,bloom=step===s.stage-1?s.rise:0
      const f=lit?1-bloom*bloom:0
      const y=-10.79+h*(.07+1.17*f)+sin(PI*f)*1.4+.12*sin(a)
      o.rotation.set(0,step<14?a:cos(i)*.46,0)
      stamp(walls,i,x,y-h/2,z,w,h,w)
      stamp(roofs,i,x,y+.48*w,z,w,w,w)
      stamp(trim,i,x,y,z,w*1.23,.17,w*1.23)
      stamp(chimneys,i,x+.28*w,y+w*.72,z-.16*w,.26,w*.82,.26)
      roofs.setColorAt(i,tint.setHex(tile[i%5]).multiplyScalar(.53+f*.77))
      walls.setColorAt(i,tint.setHex(pal[(i*7)%5]).multiplyScalar(.45+f*1.1))
      const size=f*.136+sin(f*PI)*.38
      stamp(lamps,i,x,y+w+.2+sin(a)*.12,z,size,size,size)
    }
    for(const mesh of [walls,roofs,trim,chimneys,lamps])mesh.instanceMatrix.needsUpdate=true
    walls.instanceColor.needsUpdate=roofs.instanceColor.needsUpdate=true
  }

  const paper=flat(0xfff7de,{map:own(print(1024,512,envelope)),side:T.DoubleSide})
  const letters=many(rect,paper,145)
  const sail=mesh(scene,own(new T.PlaneGeometry(1,1,46,6)),paper)
  // Paint the wings before the seals. Their screen-space targets remain
  // visible even if one pilot lifts the paper across the other pilot's side.
  sail.material.depthWrite=false
  sail.renderOrder=-10
  sail.frustumCulled=false
  letters.renderOrder=-13
  const twinkle=many(sphere,glow,180)
  const silk=many(sphere,flat(0xffffa1),48)
  const heart=many(sphere,mat({emissive:0x471616}),88)
  for(const batch of [twinkle,walls,roofs,trim,chimneys,lamps])batch.renderOrder=-24
  const shell=own(new T.TorusGeometry(.84,.119,10,52))
  const edge=own(new T.TorusGeometry(.84,.06,8,52))
  const dot=own(new T.CircleGeometry(1,32))
  const shadow=flat(0x65261b,{opacity:.42,transparent:true,depthWrite:false})
  const note=flat(0xffffff,{transparent:true,depthWrite:false,map:own(print(128,128,c=>{
    c.fillStyle='#351f38';c.beginPath();c.arc(64,64,63,0,tau);c.fill()
    c.fillStyle='#fff7cf';c.beginPath();c.arc(64,64,56,0,tau);c.fill()
    c.fillStyle='#351f38'
    for(const [x,y] of [[39,88],[80,79]]){
      c.beginPath();c.ellipse(x,y,13,10,-.45,0,tau);c.fill()
      c.fillRect(x+5,y-47,8,47)
    }
    c.beginPath();c.moveTo(44,37);c.lineTo(93,27);c.lineTo(93,44);c.lineTo(44,54);c.fill()
  }))})
  const pilots=sides.map((sign,i)=>{
    const actor=add(scene,crab(i))
    actor.scale.setScalar(1.27)
    const shade=mesh(scene,dot,shadow)
    shade.rotation.x=-PI/2+.235
    shade.scale.set(.88,.57,1)
    // Gold tabs orbit a wax seal. A hollow ring means the other side
    // must answer first. The filigree closes along with a successful tug.
    const wheel=add(scene,new T.Group()),tabs=add(wheel,new T.Group())
    const enamel=flat(colors[i])
    const call=mesh(scene,rect,note)
    call.scale.setScalar(.74)
    mesh(wheel,shell,chocolate)
    mesh(wheel,edge,enamel,0,0,.105)
    const inside=mesh(wheel,edge,glow,0,0,.059)
    inside.scale.setScalar(.79)
    const motif=add(wheel,new T.Group())
    const stamp=mesh(motif,dot,chocolate)
    stamp.scale.setScalar(.44)
    mesh(motif,dot,enamel,0,0,.018).scale.setScalar(.36)
    for(let j=0;j<5;j++){
      const phi=(j-2)*.53
      const ray=mesh(motif,sphere,glow,.15*sin(phi),-.12+.16*cos(phi),.05)
      ray.scale.set(.028,.142,.027)
      ray.rotation.z=-phi
    }
    for(let j=0;j<8;j++){
      const tab=add(tabs,new T.Group())
      tab.rotation.z=tau*j/8
      mesh(tab,sphere,j%2?glow:brass,0,1,.05).scale.set(.071,j%2?.081:.207,.06)
    }
    wheel.traverse(m=>{if(m.isMesh)m.renderOrder=-7})
    const guide=Array.from({length:11},()=>mesh(scene,sphere,enamel))
    return {actor,shade,wheel,tabs,enamel,inside,motif,guide,sign,call}
  })

  function draw(s,g,aspect,reduced){
    const t=reduced?0:s.time
    const beam=s.stage/17,burst=sin(PI*s.rise),home=clamp(s.closing/.81)
    const zoom=max(1,1.51/aspect)
    camera.aspect=aspect;camera.updateProjectionMatrix()
    camera.position.set(0,3.25*zoom,(10.39-2.4*home*(reduced?0:1))*zoom+.17*burst*(reduced?0:1))
    camera.lookAt(0,.13,0)
    sky.scale.x=max(350,aspect*155)
    sky.material.color.setRGB(.57+.57*beam,.65+.36*beam,.88+.032*beam)
    sun.intensity=1.85+.38*beam+.27*burst
    tide.material.uniforms.time.value=t*.62
    city(s)

    const [a,b]=s.pair
    const pos=sail.geometry.attributes.position,uv=sail.geometry.attributes.uv
    for(let i=0;i<pos.count;i++){
      const u=uv.getX(i),z=(.5-uv.getY(i))*3.82
      const x=a.x-1.02+u*(b.x-a.x+2.04)
      const q=clamp((x-a.x)/(b.x-a.x))
      const bend=sin(q*PI)*(.31-.148*sin(4*t+1.44*z))
      const wing=(abs(u-.5)*2)**6*(.29+.175*sin(4*t+z))
      const y=a.y+(b.y-a.y)*q-z*.237-bend+wing-.46
      pos.setXYZ(i,x,y,z)
    }
    pos.needsUpdate=true

    pilots.forEach(({actor,shade,wheel,tabs,enamel,inside,motif,guide,sign,call},i)=>{
      const p=s.pair[i],v=g[i],on=p.latched||s.finished
      const close=v.near&&v.active
      call.visible=close&&!on&&s.stitched===0
      call.position.set(v.x*.976,v.y+1.19+sin(6.6*t)*.061,.24)
      actor.position.set(p.x*(1-home)+sign*.623*home,p.y*(1-home)-.44-.38*home+sin(home*PI)*.43,0)
      actor.rotation.set(0,-sign*(2.28-.88*home)-p.vx*.023,-p.vx*.025)
      const motion={reduced,air:1,sail:home,reach:on?1:close?.6:.28,lookX:sign*min(1,abs(v.x-p.x)),
        lookY:on?.56:-.14,side:p.vx*.11,rise:max(-1,min(1,p.vy*.11))}
      actor.userData.pose({time:t,motion,action:on?.86:max(s.rise,abs(p.vy)*.09),speed:.15,house:i,mood:on||burst>.5?'happy':'calm'})
      shade.position.set(actor.position.x,p.y-.417,0)
      wheel.position.set(v.x*.97,v.y-.091,-.39)
      wheel.visible=!s.finished
      wheel.scale.setScalar((on?1.24:close?1.13:1)+.037*sin(3.7*t))
      tabs.rotation.z=t*(close?1.84:.52)*sign
      tabs.visible=v.active
      inside.visible=close||on
      enamel.color.setHex(on?gold:close?ivory:v.active?colors[i]:0x937882)
      motif.visible=!v.near&&!on&&v.active
      const d=hypot(p.x-v.x,p.y-v.y)
      guide.forEach((bead,j)=>{
        const k=(j+t*2.78%1)/11
        bead.visible=!on&&!v.near&&v.active&&k*d>.84&&(1-k)*d>1
        bead.position.set(p.x+k*(v.x-p.x),p.y+k*(v.y-p.y)+.28*sin(PI*k),.29)
        bead.scale.setScalar(.07+.03*sin(j-t*3.7))
      })
      tabs.children.forEach((tab,j)=>tab.scale.setScalar(s.stitched>0&&j<s.stitched*8?1.19:1))
    })
    // Two golden threads grow from the claws and meet over the seal.
    silk.visible=s.stitched>0&&!s.finished
    if(silk.visible){
      o.rotation.set(0,0,0)
      for(let i=0;i<silk.count;i++){
        const k=i/(silk.count-1)
        const x=a.x*(1-k)+b.x*k,y=a.y*(1-k)+b.y*k+.31*sin(PI*k)
        const w=(min(k,1-k)*2<=s.stitched ? .076 : .024)
        stamp(silk,i,x,y,.5,w,w,w)
      }
      silk.instanceMatrix.needsUpdate=true
    }
    heart.visible=home>0
    if(heart.visible){
      o.rotation.set(0,0,0)
      for(let i=0;i<heart.count;i++){
        const u=i*tau/heart.count
        const x=sin(u)**3
        const y=(13*cos(u)-5*cos(2*u)-2*cos(3*u)-cos(4*u))/16
        const w=.057*clamp(home*1.4-i/heart.count*.48)
        heart.setColorAt(i,tint.setHex(colors[i<heart.count/2?1:0]).lerp(brass.color,.29+.23*cos(u*6-4*t)))
        stamp(heart,i,x*home,.64+home*(1.23+y),0,w,w,w)
      }
      heart.instanceMatrix.needsUpdate=heart.instanceColor.needsUpdate=true
    }
    for(let i=0;i<letters.count;i++){
      const side=i%2?-1:1,seed=i*7.91
      const v=(i*.762154+t*.091)%1
      const z=-60+v*67
      const x=side*(8.63+5*cos(v*8+seed)+8*(1-v))
      const y=-6+v*8.43+4.66*sin(v*9+seed)
      const k=.67+.37*sin(i)
      o.rotation.set(seed+t*.82,t*.9+seed,sin(seed+t)*.8)
      const fly=i<32&&s.stage&&!reduced
      const a=tau*i/32,r=1-s.rise
      if(fly){
        const w=.8*burst
        stamp(letters,i,13*r*cos(a),9*r*sin(a),-2-r*8,w,w*.58,1)
      }else{
        const size=k*clamp(-z*.5)*clamp((z+60)*.125)*clamp((abs(x)-4)*.34)
        stamp(letters,i,x,y,z,size,size*.51,1)
      }
    }
    letters.instanceMatrix.needsUpdate=true
    for(let i=0;i<twinkle.count;i++){
      const q=(i*.1456+t*.087)%1,seed=i*1.316
      const x=sin(i*14.2)*24+sin(q*5.23+seed)*3
      const y=q*18-7.6
      const w=.112*sin(PI*q)*(.66+.23*sin(seed+3*t))
      stamp(twinkle,i,x,y,-22+17*cos(i),w,w,w)
    }
    twinkle.instanceMatrix.needsUpdate=true
  }

  return {scene,camera,draw,dispose(){
    for(const asset of assets)asset.dispose()
    for(const {actor} of pilots)actor.traverse(m=>{if(m.name==='Smile'&&m.isMesh)m.geometry.dispose()})
  }}
}
