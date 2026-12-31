// Transient poses are evaluated from simulation time. The inventory, lock,
// health and collision decisions remain in the simulation.
import * as T from './three.js'
import {Kit,V,PI} from './materials.js'
import {height} from './terrain.js'

const steel=0x8e8b78,bronze=0xba8752,black=0x292624
const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
const phase=(x,a,b)=>ease((x-a)/(b-a))

// Inventory items follow a rising arc towards the left palm. End below the
// view frustum rather than shrinking a full-size object at its origin.
export function collect(id,root,size=.16){
 const pos=root.position.clone(),yaw=root.rotation.y
 const shadow=root.children.find(o=>o.material?.transparent&&o.material?.depthWrite===false&&!o.isSprite)
 let moving=false
 return (state,hand,range)=>{
  const {p,taken}=state
  const picking=taken[id]&&hand?.contact?.id===id&&hand.interact>0
  if(!picking){
   root.visible=!taken[id]&&Math.hypot(pos.x-p.x,pos.z-p.z)<range
   if(moving){
    moving=false;root.position.copy(pos);root.rotation.set(0,yaw,0)
    if(shadow)shadow.visible=true
   }
   return
  }
  moving=true
  const t=hand.interact,grip=phase(t,.26,.65),lower=phase(t,.61,.98)
  const d=.47+size*.53,side=-.118-.128*lower,down=.14+lower*(1.02+size)
  const depth=d*Math.cos(p.pitch)+down*Math.sin(p.pitch)
  const x=p.x+side*Math.cos(p.yaw)-depth*Math.sin(p.yaw)
  const z=p.z-side*Math.sin(p.yaw)-depth*Math.cos(p.yaw)
  const y=height(p.x,p.z)+.086+p.eye+d*Math.sin(p.pitch)-down*Math.cos(p.pitch)-size*.35
  root.visible=t<.95
  if(shadow)shadow.visible=grip<.02
  root.position.set(pos.x+(x-pos.x)*grip,pos.y+(y-pos.y)*grip+.115*Math.sin(grip*PI),pos.z+(z-pos.z)*grip)
  root.rotation.set(-.31*grip,yaw+.48*grip,.26*grip-.55*lower,'YXZ')
 }
}

function lever(parent,m,b){
 const root=new T.Group(),k=new Kit(root,m)
 root.position.set(.36*b.w,1.19,0);parent.add(root)
 for(const s of [-1,1]){
  const at=(x,y,z)=>V(x,y,s*z)
  k.rod(at(0,0,.103),at(0,0,.126),.046,'brass',black,.042,18)
  k.rod(at(0,0,.124),at(0,0,.138),.037,'brass',bronze,.031,20)
  k.rod(at(0,0,.13),at(0,0,.184),.022,'brass',steel,.019,14)
  k.rod(at(.008,0,.18),at(-.053,0,.19),.022,'brass',bronze,.017,12)
  k.rod(at(-.05,0,.19),at(-.176,.009,.19),.017,'brass',0xe7b968,.022,12)
  k.rod(at(-.172,.009,.19),at(-.191,.016,.154),.022,'brass',bronze,.012,12)
 }
 k.finish()
 return t=>{root.rotation.z=.49*(phase(t,.16,.39)-phase(t,.43,.78))}
}

function lockTool(lock,m,face){
 const root=new T.Group(),key=new T.Group(),bar=new T.Group()
 lock.add(root);root.rotation.y=face<0?PI:0
 root.position.y=-.141
 root.add(key,bar)
 const k=new Kit(key,m),c=new Kit(bar,m)
 k.box(0,0,.074,.012,.024,.116,'brass',0xe8be75)
 k.box(0,.001,.139,.022,.058,.052,'brass',0xc19655)
 k.rod(V(-.013,0,.143),V(.013,0,.143),.013,'plain',black)
 const ring=i=>V(.036*Math.sin(i*PI/7),0,.182+.036*Math.cos(i*PI/7))
 for(let n=0;n<14;n++)k.rod(ring(n),ring(n+1),.004,'brass',steel)
 k.box(0,-.061,.209,.008,.137,.047,'plain',0xc0381a)
 k.box(0,-.073,.209,.01,.086,.03,'plain',0xe7cfa1)
 k.finish()
 // A bent, worn tip engages behind the shackle, with a striped grip.
 const points=[[.044,.167,-.056],[.042,.164,.052],[.041,.132,.085],[.028,-.249,.187],[.022,-.386,.231]]
 for(let i=1;i<points.length;i++)c.rod(V(...points[i-1]),V(...points[i]),.019,'brass',i===1?steel:0x444542,.019,8)
 for(let j=0;j<10;j++){
  const grip=i=>V(.029-i*.001,-.191-i*.018,.172+i*.0054)
  c.rod(grip(j),grip(j+1),.026,'plain',j%5===0?0xd19340:0x572017,.026)
 }
 c.finish()
 return (t,pry)=>{
  const u=phase(t,.11,.37)-phase(t,.55,.77)
  root.visible=u>0
  key.visible=!pry;bar.visible=pry
  root.position.z=face*(1-u)*.18
  key.rotation.z=1.48*(phase(t,.32,.5)-phase(t,.5,.71))
  bar.rotation.x=-.68*(phase(t,.29,.47)-phase(t,.49,.68))
  bar.rotation.z=-.23
 }
}

function plank(m,w,i){
 const p=new T.Group(),k=new Kit(p,m)
 const shade=[0xd2b389,0xb89672,0xdcc6a2][i]
 const l=w+.227-i*.011
 k.box(0,0,0,l,.161,.07,'wood',shade)
 for(const s of [-1,1]){
  const x=s*(w/2-.03)
  for(const f of [-1,1]){
   for(const j of [-1,1]){
    const at=z=>V(x+s*j*.024,j*.039+.004*i,z*f)
    k.rod(at(.034),at(.038),.018,'wood',0x3c2820,.016)
    k.rod(at(.038),at(.043),.012,'brass',0xb5afa1,.012,10)
   }
   k.box(s*(l/2-.081),-.047,f*.035,.16,.006,.002,'plain',0x4b3427,0,0,.068*s)
   k.box(s*(l/2-.047),-.032,f*.035,.097,.004,.002,'plain',0x503929,0,0,.16*s)
  }
  k.box(s*(l/2-.04),-.079,0,.11,.016,.066,'wood',shade,0,0,.041*s)
 }
 return k.finish()
}

export function fittings(g,m,b,lock){
 const moveLever=b.kind==='door'&&!b.key?lever(g,m,b):null
 const tool=lock?lockTool(lock,m,b.key==='home'?1:b.side):null
 const boards=Array.from({length:3},(_,i)=>{
  const obj=plank(m,b.w,i)
  g.add(obj)
  return obj
 })
 let lastBoard=b.boards,boardCount=b.boards,gesture=null,wasLocked=b.locked,release=null
 return (t,h)=>{
  const active=h?.contact?.id===b.id&&h.interact>0
  const step=active?h.interact:0
  if(moveLever)moveLever(h?.contact?.kind==='door'?step:0)
  if(lock){
   const pry=h?.contact?.kind==='pry'
   const swing=(pry||b.locked)?.72:.33
   if(!release&&wasLocked&&!b.locked&&(!active||step>=.39)){
    // Detach before the leaf swings away. The freed padlock drops in world
    // space and comes to rest on its side after a small second bounce.
    g.parent.attach(lock)
    const from=lock.position.clone(),floor=height(from.x,from.z)+.135
    const travel=Math.sqrt(Math.max(0,from.y-floor)/4.905)
    const face=b.key==='home'?1:b.side
    release={t,from,floor,travel,face}
   }
   lock.visible=!!b.locked||!!wasLocked||!!release
   if(release){
    const {from,floor,travel,face}=release
    const drop=Math.max(0,t-release.t),bounce=Math.max(0,drop-travel)
    const drift=Math.min(travel+.19,drop)*face*.43
    lock.position.set(from.x+Math.sin(b.angle)*drift,
     drop<travel?from.y-4.905*drop*drop:floor+Math.max(0,.88*bounce-4.905*bounce*bounce),
     from.z+Math.cos(b.angle)*drift)
    lock.rotation.set(phase(drop,0,travel+.12)*PI*.5,b.angle+.57*Math.min(.55,drop),phase(drop,0,travel)*.83,'YXZ')
   }else{
    lock.rotation.z=(b.shake||0)*.62+Math.sin(step*PI*4)*swing*phase(step,.2,.46)*(1-step)
   }
   tool(active&&wasLocked&&(pry||!b.locked)?step:0,pry)
   if(!active)wasLocked=b.locked
  }
  if(active&&gesture!==h.contact)lastBoard=boardCount
  if(!active)lastBoard=b.boards
  boardCount=b.boards;gesture=active?h.contact:null
  for(let i=0;i<3;i++){
   const q=boards[i],changing=i>=Math.min(lastBoard,b.boards)&&i<Math.max(lastBoard,b.boards)
   const add=lastBoard<b.boards
   const travel=changing?(add?1-phase(step,.03,.42):phase(step,.31,.89)):0
   q.visible=(b.boards>i||changing)&&travel<.998
   if(!q.visible)continue
   const y0=(b.ground||0)+(b.gateStyle==='oldGate'?.63:1.11)+i*.363
   q.position.set(-.24*travel,y0-.54*travel,-.214-.46*travel)
   q.rotation.set(-.48*travel,.67*travel,(i===1?-.145:.085)+(i===b.boards-1?(b.boardDamage||0)*.006:0)+.31*travel)
  }
 }
}
