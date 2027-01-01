// Escaped post in the fish market. One metre is about one shell wide.
// The two sticks drive independent runners. Their net is an actual moving
// segment in space, with a different contact law for a heavy mail bag.
import * as T from './three.js'
import {crab} from './cast.js'
import {harbour,seasons} from './harbour.js'
import {sea} from './glaze.js'

const {abs,max,min,hypot,sin,cos,PI,exp,atan2}=Math
const tau=2*PI,dx=8.55,dz=5.55,limit=8.7,sides=[-1,1]
const clamp=(x,l,h)=>max(l,min(h,x))
const point=(x,z,y=0)=>({x,y,z})
const distance=(p,q)=>hypot(p.x-q.x,p.z-q.z)
const mix=(a,b,k)=>a+(b-a)*k
const copy=o=>JSON.parse(JSON.stringify(o))
const colors=[0xf13e25,0x1477c2],gold=0xffb225,cream=0xfff0c9,indigo=0x16364c
const pine=0x107070,amber=0xbd5a21,mint=0x39f5c0,clay=0xba4527
const title='Побег писем'
const hint='У писем выросли лапки! Заходите с двух сторон, нажмите «Сачок» по разу и бегите так, чтобы письмо попало между вами. Несите его к золотой метке. Повторное нажатие убирает сачок. Если разбежались, сблизьтесь. Прыжком можно напугать письма или перепрыгнуть арбуз.'
const layouts=[
  [[0,.2]],
  [[-5.35,2.6],[5.2,.7]],
  [[.5,-1.55]],
  [[-1.65,1.47]],
  [[-5,-.42],[.18,3.88],[5.15,.26]]
]
function letters(stage){
  return layouts[stage].map(([x,z],i)=>({
    x,z,y:stage===2?2.61:.54,vx:0,vz:0,vy:0,angle:i?-.25:.38,
    caught:false,pulse:0,grace:0,slot:stage===1?(i?.82:.18):stage===4?.24+i*.26:.5
  }))
}
function runner(i){
  return {...point(sides[i]*2.1,4.13),vx:0,vy:0,vz:0,facing:PI,action:0,hit:0,
    jump:0,armed:false,grounded:true}
}
function newMarket(index){
  return {version:1,kind:'flock',index,time:0,stage:0,elapsed:0,flash:0,
    players:[runner(0),runner(1)],mail:letters(0),loose:0,smacked:false,finished:false,closing:0}
}

function spots(s){
  if(s.stage===0)return [point(0,-4.35)]
  if(s.stage===1)return [point(2.04,-3.84),point(-2.04,-3.84)]
  if(s.stage===2)return [point(5.22,3.57,1.3)]
  if(s.stage===3)return [point(0,-4.8)]
  return [point(2.63*sin(.53*s.elapsed),-4.44)]
}

// Ramps are carved out of two upturned crates on either side.
function floorAt(x,z){
  return max(0,min(1,1.95-abs(abs(x)-5.79),1.74-abs(z)))*.83
}
function melons(s){
  if(s.stage===2)return [point(7.98*sin(s.elapsed*.93),1.57,.48)]
  if(s.stage===3||s.stage===4)return [point(7.98*sin(s.elapsed*.87),-1.86,.48),
    point(8.12*sin(s.elapsed*.65+2.7),2.05,.48)]
  return []
}
function line(s,u){
  const [a,b]=s.players
  return point(mix(a.x,b.x,u),mix(a.z,b.z,u),mix(a.y,b.y,u)+.68-.15*sin(PI*u))
}
function nearest(s,m){
  const [a,b]=s.players,x=b.x-a.x,z=b.z-a.z
  return line(s,clamp(((m.x-a.x)*x+(m.z-a.z)*z)/max(.00001,x*x+z*z),0,1))
}
function raised(s){return s.players.every(p=>p.armed)&&distance(...s.players)<=limit}
function airborne(s){return s.players.every(p=>!p.grounded&&p.y>.81)}
function bound(p,w,h,k){
  for(const [axis,cap] of [['x',w],['z',h]]){
    if(abs(p[axis])<=cap)continue
    p[axis]=clamp(p[axis],-cap,cap)
    p['v'+axis]*=-k
  }
}
function move(p,held,s,dt,i,fruit,fx,stride){
  const oldX=p.x,oldZ=p.z
  const x=+held.has('right')-held.has('left'),z=+held.has('down')-held.has('up')
  const n=hypot(x,z)
  const speed=(s.mail.some(m=>m.caught)?5.34:6.35)/max(1,n)
  const rate=1-exp(-dt*(p.hit>.47?3:p.grounded?n?12.2:17:7.2))
  p.vx+=(x*speed-p.vx)*rate;p.vz+=(z*speed-p.vz)*rate
  p.hit=max(0,p.hit-dt*2.24);p.action=max(0,p.action-dt*3.7)
  if(n>0){
    const diff=atan2(x,z)-p.facing
    p.facing+=atan2(sin(diff),cos(diff))*(1-exp(-dt*18))
    p.facing=atan2(sin(p.facing),cos(p.facing))
  }
  if(p.jump&&p.grounded){
    p.vy=9.57;p.jump=0;p.grounded=false;p.action=1
    stride[i]=0
    fx('jump',i,p.y>.025?'wood':'sand',.68)
  }
  p.jump=max(0,p.jump-dt)
  p.x+=p.vx*dt;p.z+=p.vz*dt
  bound(p,dx,dz,.06)
  const floor=floorAt(p.x,p.z)
  // Count the actual ground covered after the wall clamp. No running
  // in mid-air, against walls or during the flight of a watermelon hit.
  if(p.grounded){
    const travel=hypot(p.x-oldX,p.z-oldZ)
    stride[i]+=travel
    if(stride[i]>=1.39){
      stride[i]%=1.39
      fx('foot',i,floor>.025?'wood':'sand',min(1,travel/(6.35*dt)))
    }
  }else{
    p.y+=(p.vy-11.83*dt)*dt;p.vy-=23.66*dt
    if(p.y<=floor){
      p.grounded=true;p.action=.42
      stride[i]=0
      fx('land',i,floor>.025?'wood':'sand',clamp(-p.vy/12,.19,1))
      // A stomp scatters timid envelopes even when the net is down.
      for(const m of s.mail){
        const d=distance(p,m)
        if(m.caught||d>2.67||s.stage===2||s.stage===3)continue
        const k=(2.67-d)*2.37/max(.19,d)
        m.vx+=(m.x-p.x)*k;m.vz+=(m.z-p.z)*k;m.vy=2.3
      }
    }
  }
  if(p.grounded){p.y=floor;p.vy=0}
  for(const f of fruit)if(!p.hit&&p.y<.68&&distance(p,f)<.79){
    const away=atan2(p.x-f.x,p.z-f.z)
    p.vx=sin(away)*4.86;p.vz=cos(away)*4.86
    p.hit=1;p.grounded=false;p.vy=3.83
    fx('hit',i)
  }
}

function escape(s,m,j,dt){
  const t=s.elapsed
  // Gull mail swoops in a figure eight above the shopping arcade.
  if(s.stage===2){
    m.x=5.32*sin(t*.57);m.z=-1.55+1.58*sin(1.14*t)
    m.y=2.57+.28*cos(t*2.49)
    m.angle=atan2(3.03*cos(t*.57),1.8*cos(t*1.14))
    return
  }
  const heavy=s.stage===3
  const pace=heavy?.09:s.stage===4?.65:1
  let x=1.1*cos(t*1.22+j*2.5),z=1.28*sin(t*1.69+j*2.37)
  // Flee close runners, avoid a dead end and loosely follow the flock.
  for(const p of s.players){
    const d=distance(p,m),f=3.46*max(0,1-d/3.94)/max(.3,d)
    x+=(m.x-p.x)*f;z+=(m.z-p.z)*f
  }
  for(const o of s.mail)if(m!==o&&!o.caught){
    const d=distance(m,o),k=d<1.34?-1.47/max(.3,d):.096
    x+=(o.x-m.x)*k;z+=(o.z-m.z)*k
  }
  if(heavy&&abs(m.x)>4.2)x=-Math.sign(m.x)*10
  if(!heavy){
    x-=Math.sign(m.x)*max(0,abs(m.x)-5.36)*1.8
    z-=Math.sign(m.z)*max(0,abs(m.z)-3.47)*2.8
  }
  const cap=pace/max(1,hypot(x,z)/3.12)
  const k=1-exp(-dt*(heavy?1.37:3.28))
  m.vx+=(x*cap-m.vx)*k;m.vz+=(z*cap-m.vz)*k
  m.x+=m.vx*dt;m.z+=m.vz*dt
  bound(m,heavy?7.2:7.36,heavy?4.76:4.62,.71)
  const floor=floorAt(m.x,m.z)+(heavy?.7:.54)
  m.y+=m.vy*dt;m.vy-=dt*18
  if(m.y<floor){m.y=floor;m.vy=0}
  if(hypot(m.vx,m.vz)>.12)m.angle=atan2(m.vx,m.vz)
}

function knock(s,m,q,fx){
  // The bag is too heavy to carry. The centre of the net acts as a
  // springy bumper, transferring both runners' velocity to the sack.
  const [a,b]=s.players
  if(m.grace>0||distance(q,m)>1.01||q.y>1.55)return
  const vx=(a.vx+b.vx)/2,vz=(a.vz+b.vz)/2,speed=hypot(vx,vz)
  if(speed<.64)return
  const d=max(.24,distance(q,m))
  const x=(m.x-q.x)/d,z=(m.z-q.z)/d
  if(vx*x+vz*z<-.4)return
  const pace=min(9.38,speed+4.34)
  m.vx=(.79*vx/speed+.21*x)*pace
  m.vz=(.79*vz/speed+.21*z)*pace
  m.vy=3.34;m.pulse=1;m.grace=.37;s.smacked=true
  for(const p of s.players)p.action=.77
  fx('bounce',0)
}
function ball(s,dt,fx){
  const net=raised(s),goals=spots(s)
  s.loose=net?0:s.loose+dt
  s.mail.forEach((m,j)=>{
    m.pulse=max(0,m.pulse-dt*2.4);m.grace=max(0,m.grace-dt)
    if(m.caught&&s.loose>.64){
      m.caught=false;m.vy=1.24;m.grace=.32;fx('drop',j%2)
    }
    if(!m.caught){
      escape(s,m,j,dt)
      if(!net||m.grace>0)return
      const q=nearest(s,m)
      if(s.stage===3){knock(s,m,q,fx);return}
      if(s.stage===2&&!airborne(s))return
      if(distance(q,m)>(s.stage===2?1.24:.84)||abs(q.y-m.y)>1.36)return
      m.caught=true;m.pulse=1
      fx('take',j%2)
    }
    const h=line(s,m.slot)
    const k=1-exp(-dt*13)
    m.vx=(h.x-m.x)*11;m.vz=(h.z-m.z)*11;m.vy=0
    m.x+=(h.x-m.x)*k;m.z+=(h.z-m.z)*k
    m.y+=(h.y+.47-m.y)*k
    m.angle=.27*sin(s.time*3+j)
  })
  const atGoal=(v,r)=>distance(v,goals[0])<r
  let complete=false
  if(s.stage===3)complete=s.smacked&&atGoal(s.mail[0],1.67)
  else if(net&&s.mail.every(m=>m.caught)){
    if(s.stage===1)complete=s.mail.every((m,i)=>distance(m,goals[i])<1.19)
    else if(s.stage===2)complete=atGoal(s.mail[0],1.72)&&airborne(s)
    else if(s.stage===4)complete=atGoal(line(s,.5),1.96)&&airborne(s)
    else complete=atGoal(s.mail[0],1.49)
  }
  if(complete){
    s.flash=1;s.smacked=false
    for(const p of s.players)p.action=1
    if(s.stage===4){s.finished=true;fx('win',0)}
    else{
      fx('gate',s.stage%2)
      s.elapsed=0;s.stage++;s.mail=letters(s.stage)
    }
  }
}
function step(s,keys,dt,fx,stride){
  s.time+=dt
  if(s.finished){s.closing+=dt;return}
  s.elapsed+=dt;s.flash=max(0,s.flash-dt*1.8)
  const fruit=melons(s)
  s.players.forEach((p,i)=>move(p,keys[i],s,dt,i,fruit,fx,stride))
  ball(s,dt,fx)
}
function objective(s){
  if(s.finished)return 'Счастливого плавания!'
  const count=(s.stage+1)+'/5 · '
  if(!s.players[0].armed&&!s.players[1].armed)return count+'Оба нажмите «Сачок»'
  if(!s.players[0].armed||!s.players[1].armed)return count+(s.players[0].armed?'Тюк':'Луша')+', раскрой сачок'
  if(!raised(s))return count+'Сблизьтесь, чтобы натянуть сетку'
  const free=s.mail.filter(m=>!m.caught).length
  if(s.stage===0)return count+(free?'Накройте письмо сеткой между вами':'Несите письмо в золотой круг')
  if(s.stage===1)return count+(free?'Соберите оба письма в сеть':'Луша справа, Тюк слева. Письма в круги')
  if(s.stage===2)return count+(free?'Прыгните вдвоём под летучим письмом':'Вдвоём подпрыгните над золотым кругом')
  if(s.stage===3)return count+'Толкайте мешок сеткой в ворота'
  return count+(free?'Нет адреса? Соберите всех в сеть · '+(3-free)+'/3':'Прыгните вместе у лодки. На волю!')
}

function valid(s,index){
  const bounded=(n,l,h)=>Number.isFinite(n)&&n>=l&&n<=h
  const body=p=>p&&bounded(p.x,-9,9)&&bounded(p.z,-6,6)&&bounded(p.y,-.2,8)&&
    ['vx','vy','vz'].every(k=>bounded(p[k],-116,116))
  return !!s&&s.kind==='flock'&&s.version===1&&s.index===index&&
    Number.isInteger(s.stage)&&bounded(s.stage,0,4)&&bounded(s.elapsed,0,1e7)&&
    bounded(s.time,0,1e7)&&bounded(s.loose,0,1e7)&&bounded(s.flash,0,1)&&
    bounded(s.closing,0,.79)&&typeof s.finished==='boolean'&&typeof s.smacked==='boolean'&&
    Array.isArray(s.players)&&s.players.length===2&&s.players.every(p=>body(p)&&
      bounded(p.facing,-PI,PI)&&bounded(p.action,0,1)&&bounded(p.hit,0,1)&&bounded(p.jump,0,.19)&&
      typeof p.armed==='boolean'&&typeof p.grounded==='boolean')&&
    Array.isArray(s.mail)&&s.mail.length===layouts[s.stage].length&&s.mail.every(m=>body(m)&&
      bounded(m.angle,-PI,PI)&&bounded(m.pulse,0,1)&&bounded(m.grace,0,.5)&&
      bounded(m.slot,.14,.86)&&typeof m.caught==='boolean')
}

export function flock(index,fx,done,checkpoint){
  const s=valid(checkpoint,index)?copy(checkpoint):newMarket(index)
  const stage=market(),keys=[new Set(),new Set()],stride=[.91,.32]
  let stopped=false
  function press(i,key,down){
    if(stopped||s.finished||!keys[i]||!['left','right','up','down','act','alt'].includes(key))return
    const p=s.players[i]
    if(!down){keys[i].delete(key);return}
    if(keys[i].has(key))return
    keys[i].add(key)
    if(key==='act')p.jump=.18
    if(key==='alt'){p.armed=!p.armed;p.action=1;fx(p.armed?'switch':'drop',i)}
  }
  function tick(dt,ratio,reduced){
    if(stopped)return
    for(let t=clamp(dt,0,.12);t>1e-9;t-=1/120)step(s,keys,min(t,1/120),fx,stride)
    stage.draw(s,ratio||1.7,!!reduced)
    if(s.closing>.65){stopped=true;done()}
  }
  const save=()=>copy(s)
  const snapshot=()=>copy({...s,goal:objective(s),net:raised(s),fruit:melons(s),goals:spots(s)})
  function dispose(){stopped=true;stage.dispose()}
  tick(0,1.7,false)
  return {scene:stage.scene,camera:stage.camera,press,tick,save,snapshot,dispose,title,hint,
    get cue(){
      if(!s.finished&&s.players.some(p=>!p.armed))return [s.players[0].armed?'ok':'alt',(s.stage+1)+'/5',s.players[1].armed?'ok':'alt']
    },
    act:'Прыжок',alt:'Сачок',get goal(){return objective(s)}}
}

function market(){
  const browser=typeof document!=='undefined'
  const scene=new T.Scene(),camera=new T.OrthographicCamera(),trash=new Set()
  const keep=o=>(trash.add(o),o)
  const geometry=new Map(),materials=new Map()
  const palette=seasons[1]
  const seaMesh=sea(palette)
  scene.add(seaMesh)
  seaMesh.position.y=-.8
  const city=browser?harbour(19,12,1,15):null
  if(city)scene.add(city)
  const sun=new T.DirectionalLight(0xffedd2,2.09)
  sun.position.set(-7,14,7)
  sun.castShadow=true;sun.shadow.mapSize.set(1024,1024)
  Object.assign(sun.shadow.camera,{left:-13,right:13,top:13,bottom:-13,near:.1,far:43})
  sun.shadow.normalBias=.014
  const edge=new T.DirectionalLight(0xadebff,1.55)
  edge.position.set(1,5,-8)
  scene.add(sun,edge,new T.HemisphereLight(0xfff9ec,0xffb986,1.37))
  scene.background=new T.Color(palette[5])
  scene.fog=new T.Fog(palette[5],29,48)
  function geo(type,...args){
    const key=type.name+JSON.stringify(args)
    if(!geometry.has(key))geometry.set(key,keep(new type(...args)))
    return geometry.get(key)
  }
  function coat(tone){
    if(tone.isMaterial)return tone
    if(!materials.has(tone))materials.set(tone,keep(new T.MeshPhongMaterial({
      color:tone,specular:0x40271b,shininess:34,emissive:tone===gold?0x7e4713:tone===mint?0x29aa8a:0
    })))
    return materials.get(tone)
  }
  const ink=(color,opacity=1)=>keep(new T.MeshBasicMaterial({color,opacity,transparent:opacity<1,depthWrite:opacity===1}))
  const shade=ink(0x4a291b,.32),bright=ink(0xffeb82),lights=colors.map(c=>ink(c))
  function add(parent,m,x=0,y=0,z=0){parent.add(m);m.position.set(x,y,z);return m}
  const group=(parent,...coords)=>add(parent,new T.Group(),...coords)
  function solid(parent,shape,color,x,y,z,w=1,h=w,d=w){
    const o=add(parent,new T.Mesh(shape,coat(color)),x,y,z)
    o.scale.set(w,h,d);o.castShadow=o.receiveShadow=!o.material.isMeshBasicMaterial
    return o
  }
  const orb=(p,c,x,y,z,w,h=w,d=w)=>solid(p,geo(T.SphereGeometry,1,12,8),c,x,y,z,w,h,d)
  const box=(p,c,x,y,z,w,h,d)=>solid(p,geo(T.BoxGeometry,1,1,1),c,x,y,z,w,h,d)
  const rod=(p,c,x,y,z,w,h,d=w)=>solid(p,geo(T.CylinderGeometry,1,1,1,20),c,x,y,z,w,h,d)
  const ring=(p,c,x,y,z,r,t=.047)=>solid(p,geo(T.TorusGeometry,r,t,6,46),c,x,y,z)
  const hoop=(...a)=>{const o=ring(...a);o.rotation.x=PI/2;return o}
  const drop=(p,r)=>{const m=solid(p,geo(T.CircleGeometry,r,28),shade,0,.025,0);m.rotation.x=-PI/2;return m}
  function bake(parent){
    // One batch for each enamel used on fixed joints and the market stalls.
    parent.updateWorldMatrix(true,true)
    const inv=parent.matrixWorld.clone().invert(),byCoat=new Map()
    parent.traverse(m=>{
      if(!m.isMesh)return
      const a=byCoat.get(m.material)||[]
      const transform=new T.Matrix4().multiplyMatrices(inv,m.matrixWorld)
      const source=m.geometry.clone().applyMatrix4(transform)
      if(!source.index)source.setIndex(Array.from({length:source.attributes.position.count},(_,i)=>i))
      a.push(source)
      byCoat.set(m.material,a)
    })
    parent.clear()
    for(const [mat,parts] of byCoat){
      solid(parent,keep(T.mergeGeometries(parts)),mat,0,0,0)
      for(const part of parts)part.dispose()
    }
  }
  const floor=group(scene),board=keep(new T.MeshPhongMaterial({color:0xffe8c1,shininess:6}))
  if(browser){
    const page=document.createElement('canvas')
    page.width=1536;page.height=1024
    const c=page.getContext('2d')
    let seed=345
    const rand=()=>((seed=seed*16807%2147483647)/2147483647)
    c.fillStyle='#875036';c.fillRect(0,0,1536,1024)
    for(let i=0;i<16;i++){
      for(let j=-1;j<5;j++){
        const x=384*j+(i%3)*128,y=i*64
        c.fillStyle=['#f8cd90','#ffdca3','#f9d093','#f4bf83','#fcd197'][Math.floor(rand()*5)]
        c.fillRect(x+1,y+1,382,62)
        c.fillStyle='#fff5db';c.fillRect(x+1,y+1,382,2)
        c.fillStyle='#76403340';c.fillRect(x+1,y+58,382,5)
        for(let k=0;k<22;k++){
          c.fillStyle=k%2?'#a7662e33':'#fff3d747'
          c.beginPath();c.ellipse(x+36+rand()*300,y+5+rand()*49,4+rand()*61,.53+rand(),.02*rand(),0,tau);c.fill()
        }
        for(const end of [9,375])for(const a of [13,50]){
          c.fillStyle='#825132';c.beginPath();c.arc(x+end,y+a,2.2,0,tau);c.fill()
        }
      }
    }
    c.translate(768,512)
    c.strokeStyle='#ab512d72';c.lineWidth=6
    for(const r of [142,206,218]){c.beginPath();c.arc(0,0,r,0,tau);c.stroke()}
    for(let n=0;n<16;n++){
      c.rotate(PI/8)
      c.fillStyle=n%2?'#127f8550':'#a84c3048'
      c.beginPath();c.moveTo(0,0);c.lineTo(-36,44);c.lineTo(0,n%2?151:114);c.closePath();c.fill()
      c.fillStyle='#fff8cc85'
      c.beginPath();c.moveTo(0,0);c.lineTo(36,44);c.lineTo(0,n%2?151:114);c.closePath();c.fill()
    }
    c.fillStyle='#ffebb8';c.beginPath();c.arc(0,0,49,0,tau);c.fill();c.stroke()
    c.strokeStyle='#18717f89';c.lineWidth=11;c.strokeRect(-739,-482,1478,964)
    // Carved scrolls and flaked stripes along the margin of the
    // market board. Keep the running lanes pale and unlettered.
    for(const d of sides){
      c.save();c.scale(d,1)
      for(const v of sides){
        c.save();c.scale(1,v);c.translate(729,474)
        c.fillStyle='#126271b8'
        c.beginPath();c.moveTo(0,0);c.lineTo(-238,0)
        c.bezierCurveTo(-151,-3,-156,-21,-109,-18)
        c.bezierCurveTo(-44,-8,-6,-55,-15,-123)
        c.quadraticCurveTo(-21,-178,0,-217)
        c.closePath();c.fill()
        for(let j=0;j<7;j++){
          c.fillStyle=j%2?'#9d4d34c4':'#ffeebe'
          c.beginPath();c.arc(-22-j*19,-12,4.8,0,tau);c.fill()
          c.beginPath();c.arc(-11,-22-j*19,4.8,0,tau);c.fill()
        }
        c.lineWidth=4;c.strokeStyle='#92523898'
        for(let i=0;i<3;i++){
          c.beginPath();c.arc(-62-i*7,-61-i*7,38+i*7,.14,1.43);c.stroke()
        }
        c.restore()
      }
      for(let j=0;j<24;j++){
        const z=j*26-300
        c.fillStyle=j%2?'#d94d3077':'#13557688'
        c.beginPath();c.moveTo(711,z);c.lineTo(728,z-9);c.lineTo(728,z+5);c.lineTo(711,z+14);c.fill()
      }
      c.restore()
    }
    const tex=keep(new T.CanvasTexture(page));tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
    board.map=tex
  }
  box(floor,amber,0,-.6,0,18.55,1,12.5)
  const deck=solid(scene,geo(T.PlaneGeometry,18.42,12.29),board,0,0,0)
  deck.rotation.x=-PI/2
  const iron=0x254965,red=0xdd421f,turquoise=0x158486
  for(const d of sides){
    box(floor,turquoise,9.18*d,-.2,0,.24,.52,12.38)
    box(floor,iron,0,-.28,6.16*d,18.41,.48,.23)
    box(floor,gold,0,-.17,6.32*d,18.41,.073,.083)
    for(let k=-4;k<=4;k++){
      rod(floor,iron,k*2.2,-.48,6.24*d,.136,1.34)
      rod(floor,gold,k*2.2,.21,6.24*d,.154,.086)
    }
    // Brass plates and nails on the rim of each wooden skate ramp.
    for(const edge of sides)for(let k=0;k<5;k++){
      const y=.129+k*.118,w=3.78-k*.265
      for(const front of sides){
        const x=d*5.79+edge*(w*.5-.176),z=front*(1.62-k*.132)
        box(floor,amber,x,y,z,.262,.054,.208)
        rod(floor,gold,x,y+.035,z,.051,.038)
      }
    }
    // Matching slopes for the two painted fish crates.
    for(let level=0;level<7;level++){
      const f=level/7
      box(floor,level%2?turquoise:pine,d*5.79,(level+.5)*.118,0,3.9-2*f,.118,3.48-2*f)
    }
    box(floor,cream,d*5.79,.834,0,2.02,.035,1.62)
    for(let k=-3;k<=3;k++)box(floor,k%2?turquoise:cream,d*5.79+k*.27,.861,0,.272,.028,1.42)
    // The fishmongers' mark painted on the striped crate lid.
    const badge=group(floor,d*5.79,.886,0)
    rod(badge,iron,0,0,0,.544,.02)
    hoop(badge,gold,0,.014,0,.501,.034)
    orb(badge,cream,.053*d,.018,0,.281,.021,.156)
    for(const k of sides)orb(badge,cream,-.236*d,.02,.082*k,.137,.018,.062).rotation.y=d*k*.47
    orb(badge,iron,.197*d,.049,-.039,.031,.014,.031)
    for(const z of [-4.07,3.94]){
      const booth=group(floor,10.4*d,-.07,z)
      booth.rotation.y=-d*PI/2
      const tint=z>0?red:turquoise
      box(booth,amber,0,.54,0,3.44,1.2,1.68)
      box(booth,cream,0,1.14,0,3.57,.17,1.76)
      for(const side of sides){
        rod(booth,iron,side*1.54,1.81,0,.067,2.97)
        orb(booth,gold,side*1.54,3.45,0,.144)
      }
      for(let k=-4;k<=4;k++){
        const color=k%2?cream:tint
        box(booth,color,k*.4,3,.09,.403,.16,2.08).rotation.x=.25
        orb(booth,color,k*.4,2.69,1.08,.201,.24,.055)
        for(let j=-1;j<2;j++){
          const x=k*.354,y=1.42+.096*cos(k*4.28+j),z=j*.39
          orb(booth,[0xef6031,gold,0x70a447][j+1],x,y,z,.19)
          orb(booth,pine,x+.064,y+.17,z,.092,.042,.063)
        }
      }
    }
  }
  for(const d of sides){
    const g=group(floor,d*6.38,.04,-6.2)
    for(const side of sides){
      const x=side*2.41
      rod(g,amber,x,.93,0,.06,1.92)
      orb(g,gold,x,1.9,0,.118)
    }
    for(let j=-5;j<=5;j++){
      const height=1.53+j*j*.009
      box(g,amber,j*.432,height,0,.441,.039,.039).rotation.z=j*.042
      const tone=[red,cream,turquoise,gold][(j+5)%4]
      solid(g,geo(T.ConeGeometry,.243,.436,4),tone,j*.432,height-.174,0).rotation.z=PI
    }
  }
  bake(floor)

  const seal=(p,tint,x,y,z,r)=>{
    orb(p,tint,x,y,z,r,r,.072)
    ring(p,gold,x,y,z+.056,r*.63,.014)
  }
  function costume(j){
    const root=group(scene),shell=group(root)
    const paper=group(shell)
    box(paper,cream,0,0,0,1.17,.77,.125)
    for(const d of sides){
      box(paper,gold,d*.292,.17,.069,.72,.035,.039).rotation.z=.566*d
      box(paper,amber,d*.423,-.23,.07,.414,.023,.034).rotation.z=-.69*d
      for(let k=-4;k<=4;k++){
        box(paper,k%2?red:iron,k*.121,d*.343,.072,.064,.069,.021).rotation.z=-.39
      }
    }
    bake(paper)
    const stamp=orb(shell,red,0,-.051,.086,.18,.18,.079)
    ring(shell,gold,0,-.051,.153,.121,.016)
    const eyes=sides.map(d=>{
      const eye=group(shell,d*.241,.432,.012)
      orb(eye,cream,0,0,0,.159)
      orb(eye,indigo,0,0,.104,.116)
      orb(eye,0xffffff,-.029,.052,.209,.037)
      return eye
    })
    const arms=sides.map(d=>{
      const arm=group(shell,d*.52,-.116,0)
      rod(arm,clay,d*.072,-.05,0,.029,.19).rotation.z=d*.83
      for(const k of sides)orb(arm,red,d*(.183+.018*k),-.058+k*.058,0,.106,.055,.076).rotation.z=d*k*.28
      return arm
    })
    const legs=sides.map(d=>{
      const leg=group(shell,d*.299,-.319,0)
      rod(leg,indigo,0,-.104,0,.032,.223)
      orb(leg,red,0,-.201,.063,.104,.065,.148)
      return leg
    })
    const wings=sides.map(d=>{
      const arm=group(shell,.49*d,.071,0)
      for(let k=0;k<3;k++){
        const feather=orb(arm,k%2?0xffdb8c:cream,d*(.26+k*.061),k*.103,-.045*k,.399,.113,.086)
        feather.rotation.z=d*(.19+k*.22)
      }
      return arm
    })
    const shadow=drop(scene,.557)
    const token=hoop(root,bright,0,0,0,.77,.043)
    return (s,m,t)=>{
      root.visible=shadow.visible=!!m&&s.stage!==3
      if(!root.visible)return
      const marked=s.stage===1,tint=marked?colors[j]:red
      token.material=marked?lights[j]:bright
      stamp.material=coat(tint)
      const phase=t*15.8+j
      const lift=s.finished?s.closing:0
      root.position.set(m.x,m.y+.045*sin(phase),m.z)
      if(s.finished){
        root.position.y+=lift*5.1-lift*lift*7.4
        root.position.z-=lift*5.47
      }
      shadow.position.set(m.x,floorAt(m.x,m.z)+.031,m.z)
      shadow.visible=!s.finished
      shell.rotation.set(-.31+.082*cos(phase),sin(m.angle)*.48,.13*sin(t*6.6+j))
      shell.scale.setScalar(1+.18*m.pulse)
      token.position.y=m.caught?-.45:shadow.position.y-root.position.y+.032
      token.scale.setScalar(m.caught?.72:1+.077*cos(t*4))
      token.visible=!s.finished
      eyes.forEach((m,i)=>{m.scale.y=cos(t*2.75+j*4+i*.02)>.986?.23:1})
      arms.forEach((m,i)=>m.rotation.z=sin(phase+i*PI)*.49)
      legs.forEach((m,i)=>m.rotation.x=sin(phase+i*PI)*.79)
      wings.forEach((m,i)=>{
        m.visible=s.stage===2||s.finished
        m.rotation.z=sides[i]*(.23+.74*sin(phase))
      })
    }
  }
  const mail=Array.from({length:3},(_,i)=>costume(i))
  const sack=group(scene),sackBody=group(sack)
  orb(sackBody,0xd6975b,0,-.022,0,.83,.81,.71)
  orb(sackBody,0xf5c781,0,.67,0,.41,.217,.41)
  hoop(sackBody,clay,0,.55,0,.43,.098)
  for(let j=0;j<6;j++)orb(sackBody,cream,.27*cos(tau*j/6),.793,.27*sin(tau*j/6),.183,.157,.18)
  box(sackBody,cream,0,0,.673,.91,.488,.08)
  for(const d of sides)box(sackBody,clay,d*.216,.105,.721,.49,.036,.02).rotation.z=d*.47
  seal(sackBody,clay,0,-.044,.744,.132)
  for(let i=0;i<4;i++){
    const d=sides[i%2],z=i<2?-.36:.36
    rod(sackBody,indigo,d*.517,-.559,z,.179,.16).rotation.z=PI/2
  }
  bake(sackBody)
  const sackShade=drop(sack,.878)
  const melonsOnDeck=sides.map(()=>{
    const g=group(scene),ball=group(g,0,.481,0)
    orb(ball,0x7ac650,0,0,0,.483,.447,.435)
    for(let i=0;i<8;i++){
      const section=group(ball)
      section.rotation.y=tau*i/8
      const stripe=ring(section,0x25652f,0,0,0,.455,.039)
      stripe.scale.y=.932
    }
    orb(ball,pine,0,.447,0,.078,.107,.081)
    bake(ball);drop(g,.421)
    return (p)=>{
      g.visible=!!p
      if(!p)return
      g.position.set(p.x,floorAt(p.x,p.z),p.z)
      ball.rotation.z=-p.x*1.68
    }
  })
  const targets=sides.map((d,i)=>{
    const base=group(scene)
    const plate=group(base)
    rod(plate,indigo,0,.023,0,1.48,.027)
    rod(plate,pine,0,.043,0,1.236,.02)
    hoop(plate,gold,0,.067,0,1.089,.025)
    for(let k=0;k<16;k++){
      const a=tau*k/16
      box(plate,cream,1.36*sin(a),.085,1.36*cos(a),.063,.023,.128).rotation.y=a
    }
    // The envelope in the landing stamp tells where the catch belongs.
    box(plate,cream,0,.068,.22,1.35,.034,.858)
    for(const d of sides)box(plate,clay,d*.324,.091,.074,.801,.023,.063).rotation.y=d*.581
    rod(plate,red,0,.118,.257,.146,.05)
    bake(plate)
    const circle=hoop(base,gold,0,.054,0,1.47,.087)
    hoop(base,cream,0,.048,0,1.316,.037)
    const arrow=group(base,0,.64,-.46)
    for(const sign of sides)box(arrow,bright,.177*sign,0,0,.5,.148,.145).rotation.z=sign*.68
    const sign=hoop(base,gold,0,0,0,1.05,.037)
    const landing=group(base,0,-1.3,0)
    hoop(landing,bright,0,.038,0,1.44,.036)
    for(const side of sides){
      rod(landing,iron,1.44*side,.663,0,.05,1.31)
      for(let j=0;j<3;j++)rod(landing,gold,1.44*side,.22+.39*j,0,.066,.16)
    }
    const chips=Array.from({length:12},(_,k)=>{
      const a=PI*k/6
      return orb(base,cream,1.66*cos(a),.054,1.66*sin(a),.069)
    })
    return (p,s,t)=>{
      base.visible=!!p&&!s.finished
      if(!base.visible)return
      base.position.copy(p)
      const both=s.stage===1
      landing.visible=s.stage===2
      const delivered=s.stage===3?s.smacked:s.mail.every(m=>m.caught)
      const shade=both?lights[i]:coat(delivered?mint:gold)
      for(const m of [circle,...arrow.children])m.material=shade
      arrow.position.y=.75+.18*sin(t*4)
      sign.visible=s.stage===2||s.stage===4
      sign.position.y=.37+.32*sin(t*4)
      for(let j=0;j<chips.length;j++)chips[j].material=(j+Math.floor(t*4))%3===0?shade:coat(cream)
      base.scale.setScalar(both?.86:1)
    }
  })
  const posts=group(scene,0,0,-5.86)
  for(const d of sides){
    rod(posts,cream,d*1.92,.78,0,.135,1.67)
    for(let j=0;j<3;j++)rod(posts,red,d*1.92,.23+.44*j,0,.141,.183)
    orb(posts,gold,d*1.92,1.66,0,.183)
  }
  for(let j=-5;j<=5;j++)box(posts,j%2?red:cream,j*.342,.311,0,.345,.573,.24)
  bake(posts)
  const boat=group(scene)
  orb(boat,indigo,0,-.04,0,2.28,.71,1.02)
  orb(boat,clay,0,.12,0,2.34,.61,.99)
  orb(boat,gold,0,.283,0,2.18,.52,.944)
  rod(boat,amber,0,1.33,-.228,.073,2.46)
  const sail=new T.Shape()
  sail.moveTo(0,0);sail.lineTo(-1.41,0);sail.lineTo(0,1.54);sail.closePath()
  solid(boat,keep(new T.ExtrudeGeometry(sail,{depth:.06,bevelEnabled:false})),cream,-.071,.892,-.186)
  seal(boat,clay,-.55,1.29,-.099,.216)
  for(let j=-3;j<=3;j++)box(boat,amber,0,.566,j*.15,3.38-.1*j*j,.50,.143)
  for(const [x,z,w] of [[.93,-.09,.62],[.39,.185,.42]]){
    box(boat,cream,x,.81+.4*w,z,w,.8*w,w)
    box(boat,red,x,.81+.4*w,z,.08,.8*w+.02,w+.02)
    box(boat,clay,x,.81+.4*w,z,w+.02,.8*w+.025,.08)
  }
  orb(boat,gold,0,2.54,-.228,.117)
  for(const d of sides){
    const wheel=ring(boat,cream,d*1.24,.21,.834,.218,.057)
    wheel.rotation.x=-.32
  }
  bake(boat)
  const streamer=group(boat,0,2.33,-.228)
  for(let j=0;j<6;j++)box(streamer,j===1?cream:red,.08+.15*j,0,0,.155,.31-.028*j,.056)
  bake(streamer)
  const runners=sides.map((d,i)=>{
    const actor=add(scene,crab(i))
    const shadow=drop(scene,.738)
    const marker=hoop(scene,lights[i],0,0,0,.789,.05)
    const baton=group(scene)
    rod(baton,indigo,0,0,0,.067,.88)
    for(const side of sides){
      rod(baton,colors[i],0,.331*side,0,.084,.156)
      orb(baton,gold,0,.47*side,0,.095)
    }
    bake(baton)
    let grounded=true,land=0,last=0
    return (p,t,s,reduced)=>{
      const pace=min(1,hypot(p.vx,p.vz)/6.3)
      actor.position.set(p.x,p.y+.046,p.z)
      actor.rotation.set(-.078*pace+.029*p.vy,p.facing,p.hit*.38,'YXZ')
      actor.scale.set(1.41,1.42-.124*p.action,1.41)
      const dt=max(0,t-last);last=t
      land=!grounded&&p.grounded?.83:land*Math.exp(-dt*13)
      grounded=p.grounded
      const motion={dt,land,reduced,air:grounded?0:1,rise:max(-1,min(1,p.vy*.12)),
        side:(cos(p.facing)*p.vx-sin(p.facing)*p.vz)/6.3,forward:pace,reach:p.action}
      actor.userData.pose({time:t,speed:pace,motion,action:max(p.action,!p.grounded?.6:0),hit:p.hit,house:i,mood:p.hit?'shock':s.finished||s.flash?'happy':'calm'})
      shadow.position.set(p.x,floorAt(p.x,p.z)+.036,p.z)
      marker.position.copy(shadow.position)
      marker.scale.setScalar(1+.08*p.action)
      baton.visible=p.armed
      const o=s.players[1-i],angle=atan2(o.x-p.x,o.z-p.z)
      baton.position.set(p.x+.39*sin(angle),p.y+.69,p.z+.39*cos(angle))
    }
  })
  // A bowed mesh of criss-crossing thread. Endpoints track the hands;
  // small swells and the stitched red border keep the web legible on sand.
  const web=group(scene)
  // The coloured mesh bows with the same centre line as the catch.
  // Fold the lower seam into a pouch when a moving letter snags it.
  const fabric=keep(new T.PlaneGeometry(1,1,26,2))
  const trim=keep(new T.MeshBasicMaterial({color:indigo,transparent:true,depthWrite:false,opacity:.31,side:T.DoubleSide}))
  trim.forceSinglePass=true
  const net=add(web,new T.Mesh(fabric,trim))
  net.frustumCulled=false
  const threads=fabric.attributes.position
  const cords=[]
  for(const tint of [0xffffd9,0xffd165]){
    const g=keep(new T.BufferGeometry())
    const array=new T.Float32BufferAttribute(new Float32Array(26*12),3)
    g.setAttribute('position',array)
    const thread=add(web,new T.LineSegments(g,keep(new T.LineBasicMaterial({color:tint,transparent:true,opacity:.985,depthWrite:false}))))
    thread.frustumCulled=false;thread.renderOrder=2
    cords.push(array)
  }
  const floats=Array.from({length:13},(_,i)=>orb(web,i%2?gold:cream,0,0,0,.061))
  function thread(s,t){
    web.visible=raised(s)
    if(!web.visible)return
    const catchCount=s.mail.filter(o=>o.caught).length
    const [a,b]=s.players
    const flex=clamp(1-distance(a,b)/limit,0,1)
    const ripple=s.flash*sin(s.flash*PI*3)
    trim.color.setHex(distance(a,b)>limit-.7?clay:catchCount?pine:0x0c486b)
    const bow=(u,top)=>{
      const h=line(s,u)
      const bow=sin(PI*u),sag=(flex*.14*sin(tau*u+t*3.4)+.22*ripple)*bow
      h.y+=(top?.394:-.34)+sag
      h.z+=bow*(.086*sin(tau*u+t)+(top?-.057:.154)+min(1,catchCount)*.089)
      return h
    }
    for(let k=0;k<26;k++){
      const p=bow(k/26,true),q=bow((k+1)/26,true)
      const r=bow(k/26,false),v=bow((k+1)/26,false)
      for(let i=0;i<2;i++){
        const row=i?[p,q,r,v]:[p,v,r,q]
        for(let j=0;j<4;j++)cords[i].setXYZ(k*4+j,row[j].x,row[j].y,row[j].z)
      }
    }
    for(let j=0;j<=26;j++){
      const high=bow(j/26,true),low=bow(j/26,false)
      threads.setXYZ(j,high.x,high.y,high.z)
      threads.setXYZ(j+27,high.x,(high.y+low.y)/2,(high.z+low.z)/2+.09)
      threads.setXYZ(j+54,low.x,low.y,low.z)
    }
    threads.needsUpdate=true
    floats.forEach((m,i)=>{
      m.position.copy(bow(i/12,true))
      m.material=coat(i%2?gold:catchCount?mint:cream)
    })
    for(const a of cords)a.needsUpdate=true
  }

  const burst=Array.from({length:28},(_,j)=>box(scene,[gold,cream,mint,clay][j%4],0,0,0,.122,.062,.052))
  const hud=globalThis.document?.getElementById('hud')
  const task=hud?.querySelector('#task'),pads=hud?.querySelectorAll('.pad')
  let aspect=0
  const observe=task&&pads.length===2&&globalThis.ResizeObserver?
    new ResizeObserver(()=>{aspect=0}):null
  if(observe)for(const el of [hud,task,...pads])observe.observe(el)
  function fit(ratio){
    aspect=ratio
    let h=max(6.21,10.77/ratio),pan=ratio<1?-h*.13:.1
    if(observe&&hud.clientHeight&&task.offsetHeight){
      const {width,height,left,top}=hud.getBoundingClientRect()
      const [a,b]=[...pads].map(el=>el.getBoundingClientRect())
      const roof=task.getBoundingClientRect().bottom-top+5
      const floor=min(a.top,b.top)-top-6
      const gap=2*min(left+width/2-a.right,b.left-left-width/2)-7
      const above=min((floor-roof)/10.9,(width-10)/19.23)
      const between=min((height-roof-6)/10.9,gap/19.23)
      const scale=max(above,between)
      if(scale>0){
        h=max(h,height/(2*scale))
        pan=clamp(pan,6.02+2*h*roof/height-h,-4.88+2*h*(above>between?floor:height-6)/height-h)
      }
    }
    Object.assign(camera,{left:-h*ratio,right:h*ratio,top:h+pan,bottom:-h+pan,near:-30,far:75})
    camera.position.set(0,17,17)
    camera.lookAt(0,.81,0);camera.updateProjectionMatrix()
  }
  function draw(s,ratio,reduced){
    if(aspect!==ratio)fit(ratio)
    const t=reduced?0:s.time
    seaMesh.material.uniforms.time.value=t
    const fruit=melons(s),goals=spots(s)
    runners.forEach((draw,i)=>draw(s.players[i],t,s,reduced))
    mail.forEach((draw,i)=>draw(s,s.mail[i],t))
    targets.forEach((draw,i)=>draw(goals[i],s,t))
    melonsOnDeck.forEach((draw,i)=>draw(fruit[i]))
    posts.visible=s.stage===3
    boat.visible=s.stage===4
    boat.position.set(goals[0].x,-.27+.061*sin(3*t),-7.22-s.closing*1.65)
    boat.rotation.z=.042*cos(3.72*t)
    streamer.rotation.set(0,.19*sin(t*6),.13*sin(t*8))
    sack.visible=s.stage===3
    if(sack.visible){
      const m=s.mail[0]
      sack.position.set(m.x,m.y,m.z)
      sackBody.rotation.z=-m.vx*.057;sackBody.rotation.x=m.vz*.042
      sackBody.scale.y=1-.14*m.pulse
      sackShade.position.y=floorAt(m.x,m.z)+.041-m.y
    }
    thread(s,t)
    burst.forEach((m,j)=>{
      m.visible=!reduced&&(s.finished||s.flash>0)
      if(!m.visible)return
      const k=s.finished?s.closing*1.4:1-s.flash,origin=line(s,.5)
      m.position.set(origin.x+cos(j*2.39)*k*3.23,origin.y+k*(j%6+3)-6*k*k,origin.z+sin(j*2.39)*k*2.49)
      m.rotation.set(j,t*3.1,j*2.2+t*5)
    })
  }
  function dispose(){
    observe?.disconnect()
    for(const o of trash)o.dispose()
    for(const o of [city,seaMesh])o?.traverse(m=>{m.geometry?.dispose();m.material?.dispose()})
    scene.traverse(m=>{if(m.isMesh&&m.name==='Smile')m.geometry.dispose()})
    sun.shadow.dispose()
    scene.clear()
  }
  return {scene,camera,draw,dispose}
}
