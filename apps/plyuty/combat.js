import {gaze,surface} from './cover.js'
import {driveLeaf,canDrive} from './hinges.js'
import {impulse} from './momentum.js'
import {height} from './terrain.js'
import {clamp,dist,damp} from './physics.js'
import {headY,roleOf} from './enemies.js'

export const firearm=w=>w==='gun'||w==='shotgun'
const ground=(g,p)=>g.floorY(p.x,p.z)??height(p.x,p.z)
const headLead=e=>.21*(e.kneel||0)+.5*(e.crawl||0)+.3*(e.grab||0)
const forward=(p,e,d)=>((p.x-e.x)*Math.sin(p.yaw)+(p.z-e.z)*Math.cos(p.yaw))/d
const ammo=p=>p.weapon==='shotgun'?['loaded','shells',2]:['ammo','reserve',8]

function stagger(g,e,time,force,zone){
 const p=g.s.p,d=dist(p,e)||1
 const rush=e.rushing,run=rush?.24:Math.min(e.speed||0,3)*.023
 const dx=(e.x-p.x)/d,dz=(e.z-p.z)/d
 e.attack=e.rushing=e.calling=e.windup=e.sidestep=0
 e.hit=1;e.stun=Math.max(e.stun||0,time)
 e.hitSerial=(e.hitSerial||0)+1
 e.impactZone=zone;e.impactHigh=zone==='head'
 e.impactPower=clamp(.19+force*.74+(e.impactHigh?.24:0)+(rush?.16:0))
 const flank=Math.cos(p.yaw)*(e.x-p.x)-Math.sin(p.yaw)*(e.z-p.z)
 e.impactSide=clamp(flank*2.6,-1,1)
 const weight=roleOf(e.id)==='breaker'?.79:1
 // A runner carries some forward travel into a leg hit. A stopped upper
 // body and the runner's feet no longer reverse simultaneously.
 const carry=run*(zone==='leg'?1.28:.5),distance=force*weight
 impulse(e,dx*distance+Math.sin(e.angle)*carry,dz*distance+Math.cos(e.angle)*carry,
   .165+Math.min(.16,distance*.16))
 e.walkX=e.walkZ=0
}
function wound(g,e,{damage,head,leg,arm,side,y},force,stun){
 e.hp-=damage
 e.impactHigh=head
 if(leg){
  e.limp=Math.max(e.limp||0,6.5);e.legSide=side
  e.legWounds=(e.legWounds||0)+1;e.kneeTime=1.18
 }else if(arm){
  e.armSide=side;e.armHurt=9.5
 }
 g.emit('chips',{x:e.x,z:e.z,y,mat:'blood',count:head?13:7})
 stagger(g,e,stun,force,head?'head':leg?'leg':arm?'arm':'torso')
 g.sound(e.hp<=0?'death':'hit',e)
}

// Intersect each pellet with the live pose. Resolve the whole pattern before
// recoil or knockback can move the muzzle, a target or the cover behind it.
function shoot(g){
 const {p,infected}=g.s,h=g.hand,sp=g.layout.space
 const double=p.weapon==='shotgun',range=double?37:72
 const eye=gaze(g),y=surface(g,p.x,p.z)+eye.eye, victims=new Map(), surfaces=new Map()
 const spread=(.002+.0022*p.speed+.019*h.heat)*(1-.86*h.aim)*(p.crouch?.69:1)
 const spin=(p.fired||0)*2.39996
 const candidates=infected.filter(e=>e.hp>0&&dist(e,p)<range+1)
 let soil
 for(let i=0;i<(double?11:1);i++){
  const arc=spin+i*2.39996,r=spread+Math.sqrt(i/10)*(.069-.018*h.aim)
  const yaw=p.yaw+Math.cos(arc)*r,dx=-Math.sin(yaw),dz=-Math.cos(yaw)
  const pitch=clamp(p.pitch+Math.sin(arc)*r,-1.53,1.53),sy=Math.tan(pitch)
  let t=range*Math.cos(pitch),target,injury
  for(const e of candidates){
   const x=e.x-eye.x,z=e.z-eye.z,mid=x*dx+z*dz,off=Math.abs(dx*z-dz*x)
   if(mid<-.55||mid>t+.55||off>.86)continue
   const sin=Math.sin(e.angle),cos=Math.cos(e.angle)
   const lead=headLead(e)
   const neck=mid+lead*(sin*dx+cos*dz),width=dx*(z+cos*lead)-dz*(x+sin*lead)
   const floor=surface(g,e.x,e.z),cranial=headY(e)
   const head=neck>0&&neck<t&&(width/.19)**2+((y+sy*neck-.000065*neck*neck-floor-cranial)/.229)**2<=1
   const d=head?neck:mid
   if(d<=0||d>=t)continue
   const level=y+sy*d-.000065*d*d,relative=level-floor
   const leg=!head&&relative<.78-.29*(e.kneel||0)-.64*(e.crawl||0)
   if(!head&&(relative>cranial-.12||relative<.03||off>(leg?.235:.31)))continue
   const side=Math.sign((dx*d-x)*cos-(dz*d-z)*sin)||1
   const arm=!head&&!leg&&off>.2
   const damage=double?(head?.82:leg?.21:arm?.18:.355)*clamp((32-d)/20,.4,1):head?3:leg?.72:arm?.56:g.story?1.8:1.04
   t=d;target=e;injury={damage,head,leg,arm,side,y:level}
  }
  let impact=sp.ray(eye,dx,dz,t,y,sy)
  const stop=impact?.t??t
  let dirt
  for(let s=Math.min(.85,stop);s<=stop;s=Math.min(stop,s+1.15)){
   const x=eye.x+dx*s,z=eye.z+dz*s,level=height(x,z)
   if(y+sy*s-.000065*s*s<=level){dirt={x,z,y:level};break}
   if(s===stop)break
  }
  if(dirt){soil=dirt;continue}
  if(impact){
   const {b}=impact
   const prev=surfaces.get(b)
   if(prev)prev.count++
   else surfaces.set(b,{impact,count:1})
   // A round can pierce a single unboarded pane, never a second obstacle.
   if(!target||b.kind!=='glass'||b.boards||b.hp>29||sp.ray(eye,dx,dz,t,y,sy,false,b))continue
   injury.damage*=.72
  }
  if(target){
   const hit=victims.get(target)
   if(!hit)victims.set(target,injury)
   else {
    hit.damage+=injury.damage;hit.leg||=injury.leg;hit.arm||=injury.arm
    if(injury.head){hit.head=true;hit.y=injury.y}
   }
  }
 }
 for(const [b,{impact,count}] of surfaces)g.damage(b,double?Math.min(96,23+8*count):29,impact,'gun')
 if(soil)g.emit('chips',{...soil,mat:'wood',count:double?12:5})
 for(const [e,hit] of victims)wound(g,e,hit,double?Math.min(.94,hit.damage*.36):.21,hit.leg?.66:double?.48:.21)
 p.fired=(p.fired||0)+1
}

// Each candidate needs its own unobstructed path. A central ray alone
// lets a wide swing clip through posts and closed gates at the arc's edge.
function shoveTargets(g){
 const {p,infected}=g.s,sp=g.layout.space
 const y=ground(g,p)+p.eye,range=1.86*Math.cos(p.pitch*.86)
 const block=sp.ray(p,-Math.sin(p.yaw),-Math.cos(p.yaw),range,y,Math.tan(p.pitch))
 const hits=[]
 for(const e of infected){
  if(e.hp<=0)continue
  const d=dist(p,e)||.001,dot=forward(p,e,d)
  if(d>range||dot<.36||e.crawl>.5)continue
  const level=ground(g,e)+1.17
  if(sp.ray(p,(e.x-p.x)/d,(e.z-p.z)/d,d,y,(level-y)/d))continue
  hits.push({e,score:d-dot*1.13,y:level})
 }
 return {block,hits}
}
export function shoveLeaf(g){
 const {block,hits}=shoveTargets(g)
 return !hits.length&&canDrive(block?.b,g.s.p)?block.b:null
}
function push(g){
 const {p}=g.s,h=g.hand
 const {block,hits}=shoveTargets(g)
 hits.sort((a,b)=>a.score-b.score)
 if(!hits.length&&block?.b.hinge&&driveLeaf(g,block.b))return
 g.noise(p,13)
 if(!hits.length&&!block)return
 const metal=!hits.length&&!block.b.boards&&(block.b.material==='metal'||block.b.kind==='metal')
 h.impact=metal?1:hits.length?.59:.81
 for(const {e} of hits.slice(0,3)){
  const large=roleOf(e.id)==='breaker'
  stagger(g,e,large?.37:.92,large?.33:1.19,'push')
 }
 g.sound(hits.length?'hit':metal?'metal':'wood',null,.76);g.emit('rumble',35)
}

// Blade yaw is sampled at the same keyframes as the weapon in actors.js.
// Subdivide the entire travelled arc, even after a dropped render frame.
// A stopped blade cannot pass through a post or hit the same victim twice.
function sweep(g,start,end,arc){
 if(arc.done||end<=start)return
 const {p,infected}=g.s,h=g.hand,club=p.weapon==='club',sp=g.layout.space
 const y=ground(g,p)+p.eye,wide=club||h.heavy
 const reach=(club?2.34:2.09)*Math.cos(p.pitch*.86)
 const power=h.counter?2.46:h.heavy?1.64:1
 const yaw=t=>{
  const [a,b,c]=wide?[29,10,-21]:[18,6,-13]
  return (t<.4?a+(b-a)*(t-.3)*10:t<.46?b*(.46-t)/.06:c*(t-.46)/.16)*Math.PI/180
 }
 const n=Math.max(1,Math.ceil(Math.abs(yaw(start)-yaw(end))/.036))
 if(!arc.started){arc.started=true;g.noise(p,h.heavy?18:9)}
 for(let j=0;j<=n&&!arc.done;j++){
  const t=start+(end-start)*j/n,a=p.yaw-yaw(t)
  const dx=-Math.sin(a),dz=-Math.cos(a)
  const sy=Math.tan(clamp(p.pitch-.116*Math.cos(p.pitch)-(t-.46)*(wide?.54:1.35),-1.49,1.4))
  const length=reach*(t<.46?.28+.72*(t-.30)/.16:1-6.7*(t-.46)**2)
  const block=sp.ray(p,dx,dz,length,y,sy)
  let victim,contact,distance=block?.t??length
  for(const e of infected){
   if(e.hp<=0||arc.ids.includes(e.id))continue
   const x=e.x-p.x,z=e.z-p.z,lead=headLead(e)
   const top=ground(g,e)+headY(e)
   const hx=x+Math.sin(e.angle)*lead,hz=z+Math.cos(e.angle)*lead
   const q=(hx*dx+hz*dz+(top-y)*sy)/(1+sy*sy)
   const skull=q>0&&q<distance&&(hx-dx*q)**2+(hz-dz*q)**2+(top-y-sy*q)**2<.218**2
   const d=skull?q:x*dx+z*dz
   if(d<=0||d>distance||!skull&&Math.abs(x*dz-z*dx)>.245)continue
   const level=y+d*sy,r=level-ground(g,e)
   if(!skull&&(r<.015||level>top+.18))continue
   const cx=skull?hx:x,cz=skull?hz:z,len=Math.hypot(cx,cz)||.001
   if(sp.ray(p,cx/len,cz/len,len,y,((skull?top:level)-y)/len))continue
   distance=d;victim=e;contact={head:skull,damage:(club?.94:1.14-p.wear*.36)*power*(arc.ids.length?.64:1),
    y:level,leg:!skull&&r<.75&&!e.crawl,side:Math.sign((dx*d-x)*Math.cos(e.angle)-(dz*d-z)*Math.sin(e.angle))||1}
  }
  if(!victim&&!block)continue
  const metal=!victim&&!block.b.boards&&(block.b.material==='metal'||block.b.kind==='metal')
  h.impact=metal?1:victim?.59:.81
  h.contactHold=metal?.061:h.heavy?.05:.029
  if(!arc.ids.length){
   if(club)p.clubWear=clamp(p.clubWear+(metal?.12:.046))
   else p.wear=clamp(p.wear+(metal?.06:.022))
  }
  if(victim){
   const strength=h.heavy?.84:club?.57:.32
   wound(g,victim,contact,strength,strength)
   arc.ids.push(victim.id)
   arc.done=arc.ids.length>=(h.heavy?2:1)
  }else{
   g.damage(block.b,48*power*(arc.ids.length?.46:1),block,p.weapon)
   arc.done=true
  }
  if(club&&p.clubWear>=1){
   arc.done=true;p.club=false;p.weapon=p.axe?'axe':'gun';g.note('Дубинка сломалась')
  }
 }
}
export function strike(g,gun){if(gun)shoot(g);else sweep(g,.30,.62,{ids:[]})}


export function defend(g,amount,e){
 const p=g.s.p,h=g.hand
 if(e&&h.guard>.24&&!firearm(p.weapon)&&!h.attack&&!h.shove&&!h.interact&&forward(p,e,dist(p,e)||1)>.35){
  const perfect=h.parry>0,cost=(perfect?.065:roleOf(e.id)==='breaker'?.48:.25)*(p.wrap?.72:1)
  if(p.stamina>=cost){
   p.stamina-=cost;h.impact=1
   stagger(g,e,perfect?1.26:.31,perfect?.34:.15,'parry')
   g.sound('parry',null,perfect?1:.56);g.noise(p,perfect?22:12);g.emit('rumble',perfect?54:26)
   if(perfect){h.parry=0;h.riposte=1.18;return 0}
   return amount*(roleOf(e.id)==='breaker'?.52:.24)
  }
  h.guard=0;p.stamina=0
 }
 if(p.armor){
  p.armor--;g.sound('metal')
  if(!p.armor)g.note('Последняя пластина треснула')
  return amount*.19
 }
 return amount
}

const attackTime=(h,w)=>w==='shotgun'?.67:w==='gun'?.32:h.counter?.55:h.heavy?.91:w==='club'?.59:.78
const contactTime=h=>h.contact?.kind==='heal'?.89:['drink','eat'].includes(h.contact?.kind)?.94:h.contact?.kind==='switch'?.32:.52
const combatKeys=['switch','axe','club','gun','shotgun','reload','attack','shove']
// One short request at the end of the current action. No stockpiling hits,
// firing into a menu or automatically using a target which may have moved.
export function busy(g,code){
 const h=g.hand,w=g.s.p.weapon
 if(code==='light'||code==='crouch')return false
 const remaining=Math.max(
  h.attack?(1-h.attack)*attackTime(h,w)+(h.contactHold||0):0,
  h.shove?(1-h.shove)*.5:0,
  h.reload?(1-h.reload)*(w==='shotgun'?2.15:1.63):0,
  h.interact?(1-h.interact)*contactTime(h):0)
 if(!remaining)return false
 const switching=h.contact?.kind==='switch'
 if(combatKeys.includes(code)){
  if(h.contact?.kind==='heal')return true
  if(remaining<=(switching?.33:.161)&&!h.next)h.next=code
  return true
 }
 return !!(h.attack||h.shove||h.reload||h.interact&&(h.interact<.79||h.contact?.kind==='heal'))
}
export function command(g,code){
 const {p}=g.s,h=g.hand,w=p.weapon,double=w==='shotgun',gun=firearm(w)
 if(h.attack||h.shove||h.reload)return
 if(code==='switch'||['gun','axe','club','shotgun'].includes(code)){
  const arsenal=['gun','axe','club','shotgun'].filter(id=>id==='gun'||p[id])
  if(code==='switch'&&arsenal.length===1)return g.note('Найди топор во дворе или сделай дубинку')
  if(code!=='switch'&&!arsenal.includes(code))return g.note(code==='axe'?'Топор во дворе на верстаке':code==='shotgun'?'Собери двустволку в мастерской':'Сначала сделай дубинку')
  p.weapon=code==='switch'?arsenal[(arsenal.indexOf(w)+1)%arsenal.length]:code
  if(p.weapon===w)return
  h.guard=h.parry=h.riposte=h.aim=0
  g.touch('switch');g.sound('metal',null,.43);return
 }
 const [mag,supply,max]=ammo(p)
 if(code==='reload'){
  if(!gun)return
  if(p[mag]>=max||!p[supply])return g.note(!p[supply]?'Запас пуст':double?'Стволы заряжены':'Магазин полон')
  h.reload=.001;g.sound(double?'click':'reload');return
 }
 if(h.inspect>.12&&['attack','shove'].includes(code)){h.next??=code;return}
 if(code==='shove'){
  if(h.interact)return
  const cost=p.wrap?.148:.195
  if(p.stamina<cost)return g.note('Переведи дух')
  p.stamina-=cost;h.shove=.001;h.guard=h.parry=0
  g.sound('swing',null,.62);return
 }
 if(code!=='attack')return
 if(gun){
  if(!p[mag]){g.sound('empty');return g.note(p[supply]?'Нужна перезарядка':double?'Дробь кончилась':'Патронов нет')}
  p[mag]--;g.sound(double?'shotgun':'gun');g.noise(p,double?129:84,double?16:11)
  strike(g,true)
  h.recoil=1
  const kick=(double?.113:p.stock?.023:.044)*(1-.32*h.aim)*(p.crouch?.8:1)
  p.pitch=clamp(p.pitch+kick,-1.5,1.48);h.lift+=kick*.82
  h.kickLag=(h.kickLag||0)+kick
  h.heat=clamp(h.heat+(double?1:p.stock?.34:.63))
 }else{
  h.counter=h.riposte>0;h.heavy=h.counter||h.guard>.46
  const cost=(g.story?.062:.115)*(w==='club'?.72:1)*(p.wrap?.72:1)*(h.counter?.5:h.heavy?1.94:1)
  if(p.stamina<cost*.84)return g.note('Переведи дух')
  h.parry=h.guard=h.riposte=0
  p.stamina=clamp(p.stamina-cost);g.sound('swing',null,h.heavy?1.25:1)
 }
 h.attack=.001;g.emit('rumble',double?74:32)
}

export function advanceFight(g,dt,i){
 const {p}=g.s,h=g.hand,w=p.weapon,gun=firearm(w),double=w==='shotgun'
 h.hurt=clamp(h.hurt-dt*1.32);h.recoil=clamp(h.recoil-dt*(double?2.78:5.6))
 const drop=h.lift*(1-Math.exp(-dt*9))
 h.kickLag=(h.kickLag||0)*Math.exp(-dt*34)
 h.lift-=drop;p.pitch=clamp(p.pitch-drop,-1.5,1.48)
 h.heat=clamp(h.heat-dt*1.04)
 h.impact=clamp(h.impact-dt*5.4)
 for(const k of ['parry','rest','riposte'])h[k]=Math.max(0,h[k]-dt)
 const free=!g.s.grapple&&!h.interact&&!h.shove&&!h.reload&&!g.build&&!g.s.walk
 const guard=free&&i.aim&&!gun&&!h.attack&&p.stamina>.045
 if(guard&&!h.raised&&!h.rest){h.parry=.25;h.rest=.69}
 h.raised=!!i.aim
 h.guard=damp(h.guard,guard?1:0,24,dt)
 h.aim=damp(h.aim,!g.s.grapple&&!h.shove&&!g.build&&i.aim&&gun?1:0,16,dt)
 h.inspect=damp(h.inspect,free&&i.inspect&&!h.next&&!h.attack&&!i.aim?1:0,12,dt)
 if(h.inspect<.001)h.inspect=0
 if(h.interact&&(h.interact+=dt/contactTime(h))>=1){h.interact=0;h.contact=null}
 if(h.reload){
  const pre=h.reload
  h.reload+=dt/(double?2.15:1.63)
  if(double)for(const [t,name] of [[.14,'metal'],[.245,'click'],[.62,'metal'],[.88,'click']]){
   if(pre<t&&h.reload>=t)g.sound(name,null,t===.88?1:.46)
  }
  if(h.reload>=1){
   const [mag,supply,max]=ammo(p),n=Math.min(max-p[mag],p[supply])
   p[mag]+=n;p[supply]-=n;h.reload=0
  }
 }
 if(h.shove){
  const pre=h.shove
  h.shove+=dt/.5
  if(pre<.34&&h.shove>=.34)push(g)
  if(h.shove>=1)h.shove=0
 }
 if(h.attack){
  const pre=h.attack
  const hold=Math.min(h.contactHold||0,dt)
  if(hold)h.contactHold-=hold
  h.attack+=(dt-hold)/attackTime(h,w)
  if(!gun&&h.attack>.30&&pre<.62)sweep(g,Math.max(.30,pre),Math.min(.62,h.attack),h.arc??={ids:[]})
  if(h.attack>=1){h.arc=null;h.attack=0;h.heavy=h.counter=false}
 }
 if(h.next&&h.inspect<=.12&&!h.attack&&!h.interact&&!h.reload&&!h.shove){
  const command=h.next
  h.next=null
  if(!g.build)g.command(command)
 }
}
