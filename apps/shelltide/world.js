import * as T from './three.js'
import {sceneDetails,direct} from './direction.js'
import * as Cast from './cast.js'
import {seasons,harbour} from './harbour.js'
import {sea,tile,pigment} from './glaze.js'
const pi=Math.PI, cBlue=0x185c98,loam=0xaf5829,ivory=0xffedbd
const cube=new T.BoxGeometry(),ball=new T.SphereGeometry(1,16,10),disc=new T.CylinderGeometry(1,1,1,24)
const slab=new T.RoundedBoxGeometry(.995,.57,.995,2,.073)
const mats=new Map()
function material(c){
  if(c.isMaterial)return c
  if(!mats.has(c))mats.set(c,new T.MeshPhongMaterial(typeof c==='string'?
    {map:tile(c),specular:0x554939,shininess:55} : {color:c,shininess:39}))
  return mats.get(c)
}
function put(g,geo,c,x,y,z,w=1,h=w,d=w){
  const p=new T.Mesh(geo,material(c))
  p.position.set(x,y,z);p.scale.set(w,h,d)
  p.castShadow=p.receiveShadow=true;g.add(p);return p
}
const box=(g,...v)=>put(g,cube,...v)
const torus=new T.TorusGeometry(.42,.038,7,30)
const ring=(g,c,x,y,z,k=1)=>{
  const m=put(g,torus,c,x,y,z,k);m.rotation.x=-pi/2;return m
}
const diamond=new T.OctahedronGeometry(.24)
const starShape=new T.Shape()
for(let i=0;i<10;i++){
  const r=i%2?.14:.31;starShape.lineTo(Math.sin(i*pi/5)*r,Math.cos(i*pi/5)*r)
}
const starGeo=new T.ExtrudeGeometry(starShape,{depth:.06,bevelThickness:.024,bevelSize:.018,bevelSegments:2})
const column=new T.CylinderGeometry(.16,.31,.69,20)
const lightMat=new T.MeshBasicMaterial({color:0xffeb77}),warning=new T.MeshBasicMaterial({color:0xcd2618})
function ground(c,x,z,variant,zone=0){
  const g=new T.Group()
  g.position.set(x,0,z)
  const key='*+|/\\'.includes(c)?'.':c
  const slabTop=c==='~'?-.168:0
  put(g,slab,[0xc89463,0xcd7653,0xa65d47,0x79b2c9,0x487b99,0x397787,0xb06c50,0xd68a44][zone],0,slabTop-.337,0)
  const top=key==='.'?key+variant+zone:key
  put(g,slab,top,0,slabTop-.061,0,1,.217,1)
  if(c==='#'){
    box(g,loam,0,.23,0,.85,.46,.85)
    for(const v of [-1,1]){
      box(g,0x85492c,0,.48,v*.35,.83,.07,.085)
      box(g,0x85492c,v*.35,.48,0,.085,.07,.83)
      box(g,ivory,0,.49,0,.84,.028,.056).rotation.y=v*.78
    }
  }
  if(c==='A'||c==='B'){
    ring(g,ivory,0,.026,0,.92)
    for(const i of [-1,1]){
      put(g,disc,loam,i*.408,.19,-.405,.048,.4,.048)
      put(g,ball,0xffb741,i*.408,.415,-.405,.066)
      box(g,c==='A'?0xef3116:0x0057ab,i*.31,.31,-.411,.186,.118,.038)
    }
  }
  if(c===':'||c==='|'){
    for(const i of [-1,1]){
      box(g,cBlue,i*.425,.145,0,.095,.29,.84)
      box(g,ivory,i*.425,.306,0,.107,.038,.86)
    }
    if(c==='|')for(const j of [-1,0,1])box(g,loam,0,.14+j*.13,0,.9,.094,.12)
  }
  if(c==='O'||c==='o'){
    put(g,disc,c==='o'?0x9c5422:0x23445c,0,.04,0,.37,.088,.37)
    put(g,disc,c==='o'?0xf6aa28:0x87b6c2,0,.085,0,.27,.063,.27)
    ring(g,ivory,0,.121,0,.48)
  }
  if(c==='L'){
    put(g,column,ivory,0,.35,0);put(g,disc,0xd83b1e,0,.36,0,.246,.167,.246)
    put(g,ball,lightMat,0,.74,0,.19)
    put(g,column,loam,0,.92,0,1,.24,1)
  }
  if(c==='/'||c==='\\'){
    box(g,0x0f4071,0,.064,0,1.08,.12,.21).rotation.y=c==='/'?pi/4:-pi/4
    box(g,0xe3ffff,0,.13,0,1,.018,.079).rotation.y=c==='/'?pi/4:-pi/4
  }
  if(c==='*'||c==='+'){
    ring(g,0xb48123,0,.035,0,.52)
    const loot=c==='*'?put(g,ball,0xfdf9ff,0,.31,0,.23):put(g,starGeo,0xffac05,0,.31,0)
    g.userData.loot=loot
    if(c==='+')loot.rotation.x=-.74
    else ring(g,cBlue,0,.067,0,.42)
  }
  return g
}
function contact(parent){
  const sh=new T.Mesh(new T.PlaneGeometry(1.35,1.23),new T.MeshBasicMaterial({
    transparent:true,depthWrite:false,map:pigment('contact',ctx=>{
      const a=ctx.createRadialGradient(128,128,20,128,128,122)
      a.addColorStop(0,'#361803b8');a.addColorStop(1,'#38180b00')
      ctx.fillStyle=a;ctx.fillRect(0,0,256,256)
    },64)
  }))
  sh.rotation.x=-pi/2;parent.add(sh);return sh
}
function free(m){m.traverse(x=>{x.geometry?.dispose();if(x.material&&!Array.isArray(x.material))x.material.dispose()})}

export async function makeWorld(canvas,options){
  await Cast.loadCast?.()
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:true})
  if(!gl)throw new Error('WebGL 2')
  const r=new T.WebGLRenderer({canvas,context:gl,antialias:true,alpha:false})
  r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap
  const scene=new T.Scene(),sun=new T.DirectionalLight(0xffe2b5,2.17)
  sun.position.set(-5,9,4);sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:.1,far:32})
  const compact=(navigator.hardwareConcurrency||8)<=4
  const shadowSize=compact?768:1536
  sun.shadow.mapSize.set(shadowSize,shadowSize);sun.shadow.normalBias=.012;sun.shadow.bias=-.00025
  const rim=new T.DirectionalLight(0xffddb4,1.46)
  rim.position.set(4,4,-5)
  const fill=new T.HemisphereLight(0xfff5ec,0xffb88f,1.68)
  scene.add(sun,fill,rim)
  const wide=new T.OrthographicCamera(),lens=new T.PerspectiveCamera(35,1,.08,90)
  const sets=new T.Group(),signs=new T.Group()
  scene.add(sets,signs)
  // A motion-reduced scene can retain its frame until the next move, line or resize.
  let still=false, pressure=0, lightFrame=compact, nextShadow=0
  // Keep the DOM sharp. Only reduce pixel fill and shadow updates on costly frames.
  function budget(elapsed){
    pressure=Math.max(0,Math.min(9,pressure+(elapsed>.11?3:elapsed>.047?1:-.07)))
    if(!lightFrame&&pressure>=6){
      lightFrame=true
      resize()
    }else if(lightFrame&&!compact&&pressure===0&&time>6){
      lightFrame=false
      resize()
    }
  }
  let water,town,width=6,height=6,level,script,speaker,other,stage,focusX=0,time=0,W=0,H=0,dpr=1,chapter
  const details=sceneDetails(scene)
  const avenue=new T.Group()
  // The two houses become the first span of the street in the epilogue.
  const homes=[Cast.house(0),Cast.house(1)]
  for(let i=0;i<2;i++){
    const h=homes[i]
    h.rotation.y=i?-1.08:.88
    h.position.set(i?.55:-.55,-.18,-.23)
    h.scale.setScalar(1.09)
    avenue.add(h)
  }
  for(let j=0;j<6;j++){
    const z=-1.87-j*.79
    const pier=ground('.',0,z,j%5)
    pier.scale.set(1.23,.87,.79);avenue.add(pier)
    for(const k of [-1,1]){
      put(avenue,disc,loam,k*.57,0,z,.047,.68,.047)
      put(avenue,ball,0xffb634,k*.57,.356,z,.072)
      if(j)box(avenue,ivory,k*.57,.256,z+.4,.052,.065,.82)
      if(j%2===1)box(avenue,k>0?cBlue:0xbe4424,k*.57,.071,z+.09,.17,.22,.07)
    }
  }
  scene.add(avenue);avenue.visible=false
  let finalShot=false
  let cue,shot=0,push=1
  const cells=new Map(),extras=new Map(),actors=[],shells=[],bubbles=[]
  for(let i=0;i<2;i++){
    const obj=Cast.crab(i),shadow=contact(scene),shell=Cast.house(i)
    const grip=obj.getObjectsByProperty('name','Reach')[i]
    scene.add(obj,shell);actors.push({obj,grip,shadow,speed:0,hit:0,action:0});shells.push(shell)
  }
  function mount(state,theatre=false){
    cells.clear();sets.clear();signs.clear()
    if(town){scene.remove(town,water);free(town);free(water)}
    for(const e of extras.values())e.obj.visible=e.shadow.visible=false
    finalShot=false;avenue.visible=false;focusX=0;push=1;script=theatre;speaker=null;other=null;level=state
    chapter=Math.min(7,Math.floor(state.index/12))
    width=theatre?5:state.map[0].length;height=theatre?3:state.map.length
    const colors=seasons[chapter]
    water=sea(colors);town=harbour(width,height,chapter,state.index,theatre)
    sun.color.set(colors[4]);rim.color.set(chapter===4?0x35ccff:colors[5])
    fill.color.set(chapter===4?0x99c5ff:0xfff4de)
    scene.background=new T.Color(colors[5])
    scene.fog=new T.Fog(colors[5],theatre?4.4:16,theatre?15:36)
    scene.add(town,water)
    if(theatre){
      for(let x=-2;x<=2;x++)for(let z=-1;z<=1;z++)sets.add(ground('.',x,z,(x+z+4)%5))
    }
    sync(state,true);resize()
  }
  function at(x,y){return [x-(width-1)*.5,y-(height-1)*.5]}
  function audioCue(kind,guest,index=0,line=0,text=''){
    still=false;nextShadow=0
    cue=direct(index,line,kind,text);shot=0
    if(index===96){
      guest=(line>=5&&line<=8)?kind:null
      if(!finalShot){
        finalShot=true;avenue.visible=true;sets.clear()
        for(const x of [-2,-1,1,2])for(const z of [-1,0,1]){
          const p=ground('.',x+Math.sign(x)*.44,z,(x+z+6)%5);sets.add(p)
        }
        sets.add(ground('.',0,-1,3))
      }
    }
    speaker=kind;other=guest
    if(!script)return
    for(let i=0;i<2;i++){
      const a=actors[i];a.x=(i?1:-1)*(guest?.92:cue.tender?.58:.65);a.z=guest?.22:cue.tender?(i?.1:-.12):0
      a.face=(i?-1:1)*(guest?1.22:cue.tender?1.05:.89)
      if(finalShot){a.x=(i?1:-1)*1.15;a.z=.29;a.face=(i?-1:1)*1.28;a.house=-1}
      if(!line){a.obj.position.set(a.x,0,a.z);a.obj.rotation.y=a.face}
      if(String(i)===kind)a.action=.89
    }
    for(const e of extras.values())e.obj.visible=e.shadow.visible=false
    if(guest){
      const e=extra(guest,guest)
      e.x=0;e.z=-.61;e.obj.position.set(0,0,e.z);e.obj.rotation.y=0;e.obj.scale.setScalar(['seal','bell','collector'].includes(guest)?1.53:1.11)
      e.obj.visible=e.shadow.visible=true
    }
  }
  function extra(id,kind){
    const key=kind+id
    if(!extras.has(key)){
      const obj=Cast.foe(kind)
      scene.add(obj);extras.set(key,{obj,kind,shadow:contact(scene)})
    }
    return extras.get(key)
  }
  function sync(s,reset=false,who){
    still=false;nextShadow=0
    level=s
    signs.clear()
    for(const e of extras.values())e.obj.visible=e.shadow.visible=false
    for(const b of bubbles)b.visible=false
    if(!script){
      for(let y=0;y<height;y++)for(let x=0;x<width;x++){
        const id=y*width+x,c=s.map[y][x],v=c==='|'&&s.open?'.':c
        const [u,z]=at(x,y)
        if(cells.get(id)?.key!==v){
          if(cells.has(id))sets.remove(cells.get(id).g)
          if(v===' '){cells.delete(id);continue}
          const g=ground(v,u,z,(x*13+y*7+s.index*3)%5,chapter)
          sets.add(g);cells.set(id,{key:v,g})
        }
      }
      if(s.lip){
        const [x,y,dx,dy,flyer]=s.lip,[u,z]=at(x,y)
        const col=flyer?0x065dbb:0xe94016
        ring(signs,col,u,.035,z,1)
        for(const k of [-1,1])box(signs,col,u+dx*.615+dy*.117*k,.035,z+dy*.615+dx*.117*k,.37,.059,.083).rotation.y=dx?k*.68:pi*.5-k*.68
      }
      for(const b of s.beams){
        const [u,z]=at(b.x,b.y)
        box(signs,lightMat,u,.195,z,b.dx?1:.063,.055,b.dy?1:.063)
      }
      for(const p of s.lit){
        const [u,z]=at(p.x,p.y);put(signs,diamond,lightMat,u,.23,z)
      }
      for(const p of s.danger){
        const [u,z]=at(p.x,p.y)
        for(const k of [-1,1]){
          box(signs,warning,u,.03,z+k*.381,.72,.04,.052)
          box(signs,warning,u+.22*k,.038,z,.13,.044,.13).rotation.y=.785
        }
      }
      for(const p of s.enemies){
        const e=extra(p.id,p.kind)
        e.obj.scale.setScalar(['bell','seal','collector'].includes(p.kind)?1.26:.89)
        e.obj.rotation.y=-.29
        e.obj.visible=e.shadow.visible=true
        ;[e.x,e.z]=at(p.x,p.y)
        if(reset)e.obj.position.set(e.x,0,e.z)
      }
    }
    for(let i=0;i<2;i++){
      const a=actors[i],p=s.players[i],sh=shells[i],home=s.houses.find(h=>h.id===i)
      sh.visible=!!home&&!script
      if(sh.visible){
        const [x,z]=at(home.x,home.y),under=s.players.some(q=>q.x===home.x&&q.y===home.y)
        sh.position.set(x+(under?.17:0),s.map[home.y][home.x]==='~'?-.17:.023,z-(under?.19:0))
        sh.scale.setScalar(under?.53:.87)
        sh.rotation.y=i?-1.1:.98
      }
      a.house=script?i:p.house;a.stuck=!script&&p.stuck
      const [x,z]=at(p.x,p.y)
      if(reset){
        a.obj.position.set(x,.015,z);a.face=i?-.95:.79;a.obj.rotation.y=a.face
        a.hit=a.speed=a.action=0
      }else if(x!==a.x||z!==a.z){
        a.face=Math.sign(x-a.x||(.5-i))*(x===a.x?.38:1.19)
        a.speed=1;a.leap=s.event==='slide'&&Math.hypot(x-a.x,z-a.z)>=2
      }
      a.x=x;a.z=z;a.y=script?0:s.houses.some(h=>h.x===p.x&&h.y===p.y)?.15:.013
      if(!reset&&(who===i||s.event==='swap'||s.won)){
        if(a.stuck)a.hit=1
        if(s.event!=='move')a.action=1
      }
      if(a.stuck)for(let j=0;j<3;j++)ring(signs,warning,x,.14+.15*j,z,1-.115*j)
    }
    if(!reset&&who!=null&&s.event!=='move'){
      const a=actors[who]
      for(let i=0;i<(s.won?36:13);i++){
        if(!bubbles[i])bubbles[i]=put(scene,ball,i%2?ivory:0xffb322,0,0,0,.034)
        const q=bubbles[i]
        q.visible=true;q.userData={x:a.x,z:a.z,born:time,a:i*2.39,v:1.5+i%5*.58}
      }
    }
  }
  function settingsWidth(){return options?.touch?332:200}
  function resize(){
    still=false
    W=canvas.clientWidth;H=canvas.clientHeight
    if(!W||!H)return
    const pixels=lightFrame?420000:1800000
    dpr=Math.min(lightFrame?1.1:1.65,devicePixelRatio,Math.sqrt(pixels/(W*H)))
    r.setPixelRatio(dpr);r.setSize(W,H,false)
    lens.aspect=W/H;lens.updateProjectionMatrix()
    const top=H>W?Math.min(147,H*.23):H<490?56:78,bottom=H>W?Math.min(246,H*.401):H<490?22:68
    const viewH=Math.max(1,H-top-bottom),viewW=W-(W>H?Math.min(W*.46,settingsWidth()):16)
    const unit=Math.min(viewW/(width+.18),(viewH)/(.839*height+1.24))
    const x=W/unit/2,y=H/unit/2
    const offset=(top-bottom)*.5/unit
    Object.assign(wide,{left:-x,right:x,top:y+offset,bottom:-y+offset,near:.1,far:90})
    wide.position.set(0,12,7.85);wide.lookAt(0,.23,0);wide.updateProjectionMatrix()
  }
  function tick(dt,reduced,elapsed=dt){
    if(W!==canvas.clientWidth||H!==canvas.clientHeight)resize()
    if(reduced&&still)return
    if(!reduced)budget(elapsed)
    still=reduced
    time+=dt
    r.shadowMap.autoUpdate=!lightFrame
    if(lightFrame&&(time>=nextShadow||reduced)){
      r.shadowMap.needsUpdate=true
      nextShadow=time+.28
    }
    const anim=reduced?0:time
    town.userData.tick?.(anim)
    water.material.uniforms.time.value=anim
    const ease=reduced?1:1-Math.exp(-dt*17)
    for(const [i,a] of actors.entries()){
      if(reduced)a.speed=a.action=a.hit=0
      const v=a.obj.position
      v.x+=(a.x-v.x)*ease;v.z+=(a.z-v.z)*ease
      a.obj.rotation.y+=(a.face-a.obj.rotation.y)*ease
      v.y=a.y+(reduced?0:(a.leap?.46:.159)*Math.sin(pi*a.speed)+(level.won&&!script?.24*Math.abs(Math.sin(anim*6+i)):0))
      a.shadow.position.set(v.x,.012,v.z)
      a.obj.userData.pose({time:anim,mood:script?(speaker===String(i)?cue?.mood:cue?.listen):a.stuck?'shock':level.won?'happy':'calm',speed:a.speed,hit:a.stuck?.44:a.hit,house:a.house,action:a.action,talk:speaker===String(i)?1:0})
      a.hit=Math.max(0,a.hit-3*dt);a.action=Math.max(0,a.action-dt*2.6);a.speed=Math.max(0,a.speed-dt*4.9)
    }
    details(script,cue,chapter,anim,actors[cue?.side>0?1:0].grip)
    for(const e of extras.values())if(e.obj.visible){
      const pos=e.obj.position
      pos.x+=(e.x-pos.x)*ease;pos.z+=(e.z-pos.z)*ease
      e.obj.userData.pose({time:anim,mood:script?cue?.mood:'angry',action:script?0:.24,hit:0,talk:speaker===e.kind?1:0})
      e.shadow.position.set(pos.x,.011,pos.z)
    }
    for(const {g} of cells.values())if(g.userData.loot){
      g.userData.loot.position.y=.33+.063*Math.sin(3*anim+g.position.x)
      g.userData.loot.rotation.z=.21*Math.sin(2*anim)
    }
    for(const q of bubbles)if(q.visible){
      const {x,z,a,born,v}=q.userData,t=time-born
      q.position.set(x+Math.cos(a)*t*1.4,.36+t*v-5*t*t,z+Math.sin(a)*t*1.4)
      if(t>.99||q.position.y<0||reduced)q.visible=false
    }
    if(script){
      shot+=dt;const mult=finalShot?1.37:other?1.23:1
      const close=cue?.tight&&!reduced&&!finalShot&&lens.aspect>.92,side=cue?.side||0
      focusX+=(side*(close?.55:.11)-focusX)*(reduced?1:1-Math.exp(-4.2*dt))
      push+=((close?.715:1)-push)*(reduced?1:1-Math.exp(-3.2*dt))
      const dist=Math.max(3.61,4.89/lens.aspect)*mult*push*(reduced?1:1+.041*Math.exp(-shot*1.7))
      lens.position.set(-focusX*1.84+.084*Math.sin(anim*.6)+(reduced||level.index%3!==1?0:.44),.71+dist*(finalShot?.24:cue?.elevation||.13),dist)
      lens.lookAt(focusX,other?.67:.49,0);scene.fog.near=dist+1.6;scene.fog.far=dist+15
      lens.setViewOffset(W,H,0,H*(H>W?.038:.088),W,H)
    }
    r.render(scene,script?lens:wide)
  }
  function ping(x,y){
    const ray=new T.Raycaster()
    ray.setFromCamera(new T.Vector2(x/W*2-1,1-y/H*2),wide)
    const p=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),0),new T.Vector3())
    if(p)return {x:Math.round(p.x+(width-1)/2),y:Math.round(p.z+(height-1)/2)}
  }
  return {draw:(scene,camera,elapsed)=>{
    if(W!==canvas.clientWidth||H!==canvas.clientHeight)resize()
    if(elapsed){
      budget(elapsed)
      time+=Math.min(.15,elapsed)
    }
    still=false
    r.shadowMap.autoUpdate=!lightFrame
    if(!elapsed||time>=nextShadow){
      r.shadowMap.needsUpdate=true
      nextShadow=time+.11
    }
    r.render(scene,camera)
  },mount,tick,sync,audioCue,ping,resize,stats:()=>({...r.info.render,...r.info.memory})}
}
