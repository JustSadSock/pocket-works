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
  const sun=new T.DirectionalLight(0xffdfb0,2.37)
  sun.position.set(-5,9,4);sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-9,right:9,top:9,bottom:-9,near:.2,far:30})
  sun.shadow.mapSize.set(1024,1024);sun.shadow.bias=-.00022;sun.shadow.normalBias=.014
  const rim=new T.DirectionalLight(0xffe9bf,1.35);rim.position.set(1,4,-6)
  scene.add(sun,rim,town,water,new T.HemisphereLight(0xfff6dc,0xfad0b4,2.11))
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
  const boats=[red,blue].map((c,i)=>{
    const raft=group(),actor=crab(i)
    part(raft,'cup',()=>new T.LatheGeometry([[0,-.3],[.54,-.22],[.74,.09],[.72,.15],[.64,.15],[.58,.01],[0,.01]].map(p=>new T.Vector2(...p)),30),ivory,0,0,0)
    hoop(raft,c,.708,.069,.115);hoop(raft,gold,.632,.034,-.06)
    for(let n=0;n<10;n++)pearl(raft,n%2?c:gold,.708*cos(PI*n/5),.05,.708*sin(PI*n/5),.046)
    actor.rotation.y=i?-.39:.39;actor.position.y=.075;raft.add(actor)
    const wake=hoop(raft,ivory,.82,.027,-.216)
    const rod=box(scene,c,0,0,0,.01,.074,.06)
    return {raft,actor,wake,rod}
  })
  const ring=group()
  hoop(ring,red,.375,.119,0)
  for(let n=0;n<4;n++){
    const band=part(ring,'band',()=>new T.TorusGeometry(.375,.122,8,8,.7),ivory,0,0,0)
    band.rotation.set(PI/2,0,n*PI/2-.35)
  }
  const roof=group()
  disk(roof,0xcc6e3f,0,-1.1,0,1.29,2,1.29)
  for(let i=0;i<12;i++){
    const a=i*PI/6
    const p=box(roof,i%2?ivory:teal,1.29*sin(a),-.58,1.29*cos(a),.35,.68,.064)
    p.rotation.y=a
  }
  disk(roof,ivory,0,-.108,0,1.39,.19,1.39)
  hoop(roof,gold,1.33,.07,-.059)
  const target=hoop(roof,gold,1.08,.075,.028)
  const people=['urchin','eel','seal'].map(k=>{
    const p=foe(k);roof.add(p);return p
  })
  const trail=Array.from({length:19},(_,j)=>pearl(scene,ivory,0,0,0,.056+.012*(j%2)))
  const shadow=group()
  const sight=hoop(shadow,ivory,.53,.04,.018)
  box(shadow,ink,0,.01,0,.44,.051,.097);box(shadow,ink,0,.01,0,.097,.051,.44)
  for(let n=0;n<17;n++)pearl(scene,n%2?ivory:gold,(n-8)*.86,-.249,.34,.077,.091,.077)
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
    for(const p of people){
      p.visible=p.name===l.who
      if(!p.visible)continue
      p.userData.pose({time:t,mood:s.rescue?'happy':'shock',action:s.rescue?.85:.36+.21*sin(t*5)})
      p.position.y=.06+sin(s.rescue*PI)*.75
      p.rotation.y=.16*sin(t*2.5)-.14*l.x
    }
    const start=aim(s)
    for(const [i,{raft,wake,rod,actor}] of boats.entries()){
      const p=s.pair[i],v=hypot(p.vx,p.vz)/4
      raft.position.set(p.x,-.045+(reduced?0:.66*swell(p.x,p.z,t)+.015*sin(t*2+i)),p.z)
      raft.rotation.set(reduced?0:-p.vz*.025,0,reduced?0:-p.vx*.03+.024*sin(t*2))
      wake.scale.setScalar(1+.09*sin(t*5)+.16*v)
      wake.material=dye(p.ready?mint:ivory)
      const motion=riders[i](p,actor.rotation.y,dt,reduced)
      motion.lookX=clamp((l.x-p.x)*.21,-1,1)
      motion.lookY=s.shot?.81:.22
      motion.reach=s.shot?0:p.ready*.83
      motion.event=s.rescue?'win':s.shot?'pass':null
      motion.phase=s.rescue||min(1,(q.flight||0)*3)
      actor.userData.pose({time:t,motion,action:s.shot?0:p.ready*.9,mood:s.rescue?'happy':'calm'})
      rod.position.set((p.x+start.x)*.5,.47,(p.z+start.z)*.5)
      rod.scale.x=hypot(start.x-p.x,start.z-p.z)
      rod.rotation.y=-atan2(start.z-p.z,start.x-p.x)
      rod.material=dye(p.ready?mint:i?blue:red)
    }
    for(const [j,d] of trail.entries()){
      d.visible=!s.shot
      if(d.visible){
        arc(q,range*(j+(t*3)%1)/trail.length,d.position)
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
