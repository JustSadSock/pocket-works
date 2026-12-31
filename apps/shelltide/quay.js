import * as T from './three.js'
import {crab} from './cast.js'
import {evening} from './evening.js'

const {sin,cos,min,max,PI,exp}=Math
const clamp=(x,a,b)=>min(b,max(a,x))
function paint(w,h,draw){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  draw(c.getContext('2d'),w,h)
  const tex=new T.CanvasTexture(c)
  tex.anisotropy=4;tex.colorSpace=T.SRGBColorSpace
  return tex
}

function wood(){
  return paint(1024,128,(ctx,w,h)=>{
    let seed=771
    const rand=()=>((seed=48271*seed%2147483647)/2147483647)
    const bg=ctx.createLinearGradient(0,0,0,h)
    for(const [point,ink] of [[0,'#fdb37b'],[.06,'#ffcb8b'],[.53,'#ea975f'],[.85,'#cc7e55'],[.964,'#aa5437'],[1,'#904337']])bg.addColorStop(point,ink)
    ctx.fillStyle=bg;ctx.fillRect(0,0,w,h)
    for(let i=0;i<258;i++){
      const y=rand()*h,phase=y*.02+rand(),x=rand()*w-120,len=rand()**3*504+22
      ctx.beginPath()
      for(let j=0;j<36;j++){
        const xx=x+len*j/35,yy=y+2.1*sin(.029*xx+phase)+3*sin(.01*xx+phase)
        const knot=exp(-((xx-356)**2/2050+(yy-68)**2/1480))
        ctx.lineTo(xx,yy+(yy>68?1:-1)*knot*17)
      }
      ctx.lineWidth=.43+rand()**5*4;ctx.lineCap='round'
      ctx.strokeStyle=i%3?'#893b2c21':'#fff2b344'
      ctx.stroke()
    }
    for(let i=1;i<=4;i++){
      ctx.beginPath();ctx.ellipse(356,67,10*i,3.9*i,.09,0,PI*2)
      ctx.lineWidth=i===1?5:2;ctx.strokeStyle='#64221d64';ctx.stroke()
    }
  })
}

function stage(scene){
  const unit=new T.SphereGeometry(1,14,8),post=new T.CylinderGeometry(.092,.113,.46,24)
  const materials=new Map()
  function material(c){
    if(c.isMaterial)return c
    if(!materials.has(c))materials.set(c,new T.MeshStandardMaterial({color:c,roughness:.56}))
    return materials.get(c)
  }
  function put(parent,geo,c,x=0,y=0,z=0){
    const mesh=new T.Mesh(geo,material(c))
    mesh.position.set(x,y,z);mesh.castShadow=mesh.receiveShadow=true
    parent.add(mesh)
    return mesh
  }
  const boat=new T.Group()
  scene.add(boat)
  const deck=new T.Group()
  boat.add(deck);deck.rotation.y=-.132
  const grain=wood(),nail=new T.CylinderGeometry(.013,.012,.006,10)
  const plank=new T.RoundedBoxGeometry(5.9,.115,.298,2,.016)
  const plankMats=[0xfff6eb,0xe8ccbd,0xffdfb7,0xf9dbd3].map((color,i)=>{
    const tex=grain.clone()
    tex.offset.x=i*.27;tex.wrapS=T.RepeatWrapping
    tex.needsUpdate=true
    return new T.MeshStandardMaterial({map:tex,color,roughness:.63})
  })
  for(let j=0;j<13;j++){
    const z=-.88+j*.302
    put(deck,plank,plankMats[j%4],sin(j)*.04,-.058,z)
    if(j>7)continue
    for(const x of [-1.38,-.5,.68,1.35]){
      put(deck,nail,0x533040,x,.002,z-.092)
      put(deck,nail,0x633446,x,.002,z+.092)
    }
  }
  const rope=0xe4994e
  for(const side of [-1,1]){
    const peg=new T.Group()
    deck.add(peg)
    peg.position.set(side*1.44,0,-.82)
    put(peg,post,0x743920,0,.128,0)
    put(peg,new T.CylinderGeometry(.096,.095,.08,24),side===1?0x145671:0x932f23,0,.29,0)
    put(peg,new T.CylinderGeometry(.096,.097,.025,24),0xffefc9,0,.259,0)
    put(peg,new T.CylinderGeometry(.081,.088,.013,24),0xb67142,0,.358,0)
    for(let k=0;k<4;k++){
      const wrap=put(peg,new T.TorusGeometry(.108,.017,7,32),rope,0,.119+k*.03,0)
      wrap.rotation.set(PI*.49,0,.087)
    }
    const curve=new T.CatmullRomCurve3([[0,.16,0],[side*.28,.073,-.06],[side*.98,.33,.1],[side*1.6,.54,.33],[side*4,.85,.68],[side*8,1,.94]].map(p=>new T.Vector3(...p)))
    put(peg,new T.TubeGeometry(curve,64,.025,8),rope)
  }

  const shade=paint(192,192,(c,w,h)=>{
    const g=c.createRadialGradient(w/2,h/2,3,w/2,h/2,w/2)
    g.addColorStop(0,'#2d0b17fa');g.addColorStop(.47,'#421338b2');g.addColorStop(1,'#44183000')
    c.fillStyle=g;c.fillRect(0,0,w,h)
  })
  function shadow(x,z,w,d){
    const pool=put(boat,new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false}),x,.006,z)
    pool.rotation.x=-PI/2;pool.castShadow=pool.receiveShadow=false
    return pool
  }
  const heroes=[0,1].map(i=>{
    const actor=crab(i),x=i?.53:-.545,z=i?-.035:.018
    boat.add(actor);actor.position.set(x,.001,z)
    return {actor,shadow:shadow(x,z,1.46,1.1),tapped:24}
  })
  const letter=new T.Group()
  boat.add(letter)
  put(letter,new T.RoundedBoxGeometry(.428,.274,.028,3,.012),0xffe5aa)
  const path=new T.Shape()
  path.moveTo(-.208,.128);path.lineTo(.208,.128);path.lineTo(0,-.044);path.closePath()
  put(letter,new T.ExtrudeGeometry(path,{depth:.007,bevelThickness:.003,bevelSize:.004,bevelSegments:2}),0xfff5d1,0,0,.016)
  const bar=new T.BoxGeometry(.021,.019,.007)
  for(let j=-6;j<=6;j++)put(letter,bar,j%2?0xc43327:0x145671,.031*j,-.115,.014).rotation.z=-.33
  put(letter,unit,0xb51e13,0,-.036,.028).scale.set(.057,.057,.022)
  put(letter,new T.TorusGeometry(.042,.004,6,24),0xff9e43,0,-.036,.043)
  const heart=new T.Shape()
  heart.moveTo(0,-.024)
  heart.bezierCurveTo(-.055,.013,-.014,.035,0,.014)
  heart.bezierCurveTo(.014,.035,.055,.013,0,-.024)
  put(letter,new T.ShapeGeometry(heart),0xffdf73,0,-.036,.054)
  const letterShade=shadow(0,.47,.69,.32)

  function star(x,z,r,c){
    const curve=new T.Shape()
    for(let k=0;k<=10;k++){
      const a=k*PI/5,rad=k%2?r*.44:r
      const xx=cos(a)*rad,yy=sin(a)*rad
      if(k)curve.lineTo(xx,yy)
      else curve.moveTo(xx,yy)
    }
    const fish=put(deck,new T.ExtrudeGeometry(curve,{depth:.004,bevelThickness:.012,bevelSize:.013,bevelSegments:3}),c,x,.013,z)
    fish.rotation.set(-PI/2,0,x*2.4)
    for(let j=0;j<5;j++)for(let k=1;k<=3;k++){
      const a=2*PI/5*j
      put(fish,unit,0xffcf81,.224*r*k*cos(a),.224*r*k*sin(a),.015).scale.setScalar(.006)
    }
  }
  star(-1.08,.665,.102,0xe04c27)
  star(1.24,.54,.085,0xff921e)
  for(let j=0;j<17;j++){
    const pebble=put(deck,unit,[0xffd694,0xf79266,0xffefcf][j%3],(j%2?1:-1)*(.94+.26*sin(j*12.2)),.013,.58+.27*cos(14*j))
    pebble.scale.set(.03,.013,.021).multiplyScalar(.91+sin(j*1.37)*.5)
  }
  return {boat,heroes,letter,letterShade}
}

// The stage shares the campaign renderer. A single instance sleeps
// during play and behind a modal sheet.
export function titleBay(world,home,settings){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,1,.1,36)
  const bay=evening(scene),{boat,heroes,letter,letterShade}=stage(scene)
  const key=new T.DirectionalLight(0xffe5bc,2.35)
  key.position.set(-3,5,3);key.castShadow=true
  Object.assign(key.shadow.camera,{left:-1.67,right:1.67,top:1.5,bottom:-1,near:.01,far:14})
  key.shadow.mapSize.set(1024,1024)
  key.shadow.bias=-.00032;key.shadow.normalBias=.0075
  const sunset=new T.DirectionalLight(0xffac55,4.7)
  sunset.position.set(-1,2,-4)
  const cool=new T.DirectionalLight(0x78bdff,1.44)
  cool.position.set(2,1,1)
  scene.add(key,sunset,cool,new T.HemisphereLight(0xfff4fc,0xffaca6,1.58))
  const mouse=new T.Vector2(.5,.5),look=new T.Vector2(),point=new T.Vector3()
  let time=0,elapsed=0,width=0,height=0,active=false,idle=4,dirty=true
  let letterAge=5,held=-1
  function move(e){
    mouse.set(e.clientX/width,e.clientY/height)
    idle=0
    if(e.target!==home)return -1
    const v=heroes.findIndex(h=>Math.hypot((mouse.x-h.x)*width,(mouse.y-h.y)*height)<h.radius)
    home.style.cursor=v<0?'':'pointer'
    return v
  }
  home.addEventListener('pointermove',move)
  home.addEventListener('pointerdown',e=>{
    const i=move(e)
    if(i<0||e.button!==0)return
    heroes[i].tapped=0
    held=i;letterAge=0;dirty=true
  })
  home.addEventListener('pointerleave',()=>{idle=4})
  function tick(dt,force=false){
    const w=home.clientWidth,h=home.clientHeight
    if(!w||!h)return
    const reduced=settings.reduced,portrait=w/h<1.04
    elapsed+=dt
    if(!force&&!dirty&&!bay.dirty&&w===width&&h===height&&
       (elapsed<1/32||reduced&&!active))return
    dt=min(elapsed,.12);elapsed=0
    dirty=false;width=w;height=h;idle+=dt
    time+=reduced?0:dt
    const t=time
    bay.draw(w,h,portrait,t)
    const range=portrait?min(w*1.075,h*.745):min(w*.623,h*1.07)
    const center=portrait?.5:.726
    const foot=portrait?.641:.794
    const focus=foot-.138*range/h
    const k=1-exp(-dt*4.7)
    look.lerp(idle>2.8||reduced?point.set(0,0,0):point.set(mouse.x-center,mouse.y-focus,0),k)
    const sway=reduced?0:.045*sin(t*.47)+.26*look.x
    camera.aspect=w/h
    camera.fov=2*Math.atan(1.35*h/(range*4.35))*180/PI
    camera.position.set(sway,1.37+.02*sin(t*.61)+.08*look.y,4.23)
    camera.lookAt(0,.381,0)
    camera.updateProjectionMatrix()
    camera.projectionMatrix.elements[8]=1-2*center
    camera.projectionMatrix.elements[9]=2*focus-1
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    camera.updateMatrixWorld()
    boat.rotation.z=.007*sin(t*1.83)
    boat.position.y=.011*sin(t*2.2)

    letterAge+=dt
    const toss=sin(PI*min(1,letterAge/.76))
    const side=held===1?-1:1
    letter.position.set(.058*sin(t*.93)+.106*side*toss,.207+.017*sin(t*2.4)+toss*(reduced?.035:.28),.468)
    letter.rotation.set(-.27+.08*cos(t*1.46),.12*sin(t*.91),.087+.095*sin(t*2.1)-side*toss*.31)
    letterShade.material.opacity=.57-toss*.35
    for(const [i,hero] of heroes.entries()){
      const {actor,shadow}=hero,sign=i?-1:1
      hero.tapped+=dt
      const wave=min(1,hero.tapped/.74),jump=sin(PI*min(1,hero.tapped/.46))
      const other=held!==i?toss:0
      actor.position.y=.002+jump*(reduced?0:.147)
      actor.rotation.y=sign*(.46+.07*cos(t*.88+i*1.8)+other*.19)-look.x*.14
      shadow.material.opacity=.84-.52*jump
      const peek=cos(t*.93+i*.79)
      actor.userData.pose({time:t,mood:other>.37?'surprise':'happy',talk:.79*toss,
        motion:{dt,reduced,event:wave<1?'win':undefined,phase:wave,
          lookX:clamp(look.x*1.02+sign*(.32*peek-.17+.77*other),-1,1),
          lookY:.17-.51*peek-look.y+.82*toss}})
      point.set(actor.position.x,.415,actor.position.z).project(camera)
      hero.x=point.x*.5+.5;hero.y=.5-point.y*.5;hero.radius=range*.18
    }
    active=letterAge<.82
    world.draw(scene,camera)
  }
  return {tick}
}
