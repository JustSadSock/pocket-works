import {plan,inside,items,engine} from './layout.js'
import {height,roadX,waterY} from './terrain.js'
import {clamp,dist,damp,turn,overlap} from './physics.js'
import {spawn,noise,tickEnemies} from './enemies.js'
export const goal=s=>s.walk?'Из дома по брусчатке налево к калитке. На улице направо — поворот у сосны, налево — старый штакетник.':s.broadcast?'Эфир. Выдержать ещё '+Math.ceil(s.left)+' с или остановить ленту на магнитофоне.':
 s.power?'Вернуться в дом и поставить ленту в эфир. Закрыть за собой ворота и дверь.':
 s.taken.can?'Генератор у рупора на повороте. От ворот направо, около 75 м по улице.':
 s.tape?'Канистра в открытом багажнике фургона. От ворот налево, 30 м по улице.':'Прослушать ленту на столе у окна.'
export const texts={
 radio:['Сторона А  /  05:17','«Когда отключили свет, мы стали читать в рупор имена тех, кто дошёл к воде. Каждый час. И каждый раз они приходили за своим именем».','«Лёша, если вернёшься, на обороте последние девять фамилий. Их всё ещё ждут на другом берегу. Канистра в фургоне слева от ворот. Генератор справа, на повороте. Когда запустишь, вернись к столу».'],
 log:['Рейс 07  /  путевой лист','Девять мест. Десять человек у машины. Марта отдала своё место и осталась у микрофона.','В графе «водитель» детской рукой дописано «мама». На обороте полоска магнитной ленты.'],
 letter:['Почтовая открытка','«Я нарисовал дом с реки. Видишь маленькое чёрное окно? Зажги там лампочку, когда придёшь. Чтобы я знал, что можно грести».','Внизу остался след кнопки. Карточка висела здесь ещё до того, как все стали бояться шума.'],
 bank:['Водостойкий пакет','Пустой спасательный жилет. Внутри девять картонных бирок, насквозь пробитых одним гвоздём.','На каждой одно и то же имя. Марта записывала всех как членов своей семьи. Иначе лодка их не брала.'],
 can:['Запах бензина','Канистра почти полная. На ручке грязный скотч с надписью «Для генератора у поворота».'],
 full:['Сторона Б','За последним именем слышно, как Марта долго дышит. «Я тоже здесь».','На другом берегу один за другим зажигаются девять фонариков. У окна, которое весь день было тёмным, кто-то стучит веслом о подоконник.'],
 cut:['Чистая лента','Ты останавливаешь катушки. С улицы ещё долго доносится последнее имя. Теперь его повторяют сами пришедшие.','К утру у воды остаётся лодка. На скамье аккуратно лежат девять сухих одеял.']
}
export function fresh(){
 return {time:0,minutes:317,rain:0,tape:false,power:false,broadcast:false,left:36,taken:{},threat:0,
 p:{x:14.45,z:-1.05,yaw:1.2,pitch:-.23,vx:0,vz:0,eye:1.62,speed:0,stamina:1,health:1,food:.88,water:.82,bleed:0,ammo:7,reserve:5,weapon:'axe',planks:0,meds:1,wear:0,light:false,crouch:false},infected:spawn()}
}
export class Game{
 constructor(events=()=>{},snapshot,walk=false){
  this.emit=events;this.layout=plan(walk)
  this.s=fresh()
  this.hand={attack:0,reload:0,interact:0,recoil:0,aim:0,inspect:0,hurt:0}
  this.step=0;this.pulse=0
  if(walk){
   Object.assign(this.s,{walk:true,minutes:607,infected:[]})
   Object.assign(this.s.p,{x:13.57,z:0,yaw:1.56,pitch:-.06})
   for(const id of ['can','log','pack','engine','tools','cache','bank'])this.s.taken[id]=true
  }else if(snapshot)this.load(snapshot)
 }
 save(){
  const panels={}
  for(const b of this.layout.parts)if(b.movable||b.hinge||b.hp!==b.max||b.boards)panels[b.id]={hp:b.hp,open:b.open,boards:b.boards,boardDamage:b.boardDamage,x:b.x,z:b.z}
  return JSON.stringify({state:this.s,panels,v:1})
 }
 load(data){
  const {state:s,panels,v}=JSON.parse(data)
  if(v!==1||!s?.p||!panels||!s.taken||!Array.isArray(s.infected)||s.infected.length!==this.s.infected.length||
     ![s.time,s.minutes,s.left,...Object.keys(this.s.p).filter(k=>typeof this.s.p[k]==='number').map(k=>s.p[k])].every(Number.isFinite)||
     s.infected.some((a,i)=>a.id!==i||![a.x,a.z,a.angle,a.hp].every(Number.isFinite))||
     Math.abs(s.p.x)>152||Math.abs(s.p.z)>158||s.p.health<=0||s.end||!['gun','axe'].includes(s.p.weapon))throw Error('save')
  this.s=s
  for(const b of this.layout.parts){
   const a=panels[b.id];if(!a)continue
   b.hp=clamp(a.hp,0,b.max);b.broken=!b.hp;b.boards=clamp(a.boards||0,0,3);b.boardDamage=clamp(a.boardDamage||0,0,50)
   if(b.hinge){b.open=!!a.open;turn(b,b.angle+(b.open?b.side*1.63:0))}
   if(b.movable){b.x=a.x;b.z=a.z}
  }
 }
 sound(name,at,volume=1){
  this.emit('sound',{name,at,volume,blocked:at&&!!this.layout.space.blocked(this.s.p,at,1.37)})
 }
 note(label){this.emit('notice',label)}
 noise(at,radius,seconds=7){noise(this,at,radius,seconds)}
 focus(){
  const {p,taken}=this.s,space=this.layout.space
  let best=null,score=4
  for(const b of [...items,...this.layout.parts]){
   if(this.s.walk&&!b.hinge)continue
   if((b.id==='can'||b.id==='pack')&&p.z<37.95)continue
   if(b.broken||taken[b.id]||b.kind==='metal'||b.kind==='wood')continue
   const d=dist(p,b),door=b.kind==='door',reach=door?2.45:b.kind?2.1:2.32
   if(d>reach)continue
   const x=b.x-p.x,z=b.z-p.z,dy=(b.y??(b.movable?.65:1.35))-(height(p.x,p.z)+p.eye)
   const dot=(-(x*Math.sin(p.yaw)+z*Math.cos(p.yaw))*Math.cos(p.pitch)+dy*Math.sin(p.pitch))/(Math.hypot(d,dy)||1)
   if(dot<(door?.52:b.kind?.68:.72)&&!(d<.89&&dot>.04))continue
   const q=d*.23+(1-dot)*2.25+(b.kind?.19:0)
   if(q>=score||space.blocked(p,b,height(p.x,p.z)+1.27,b))continue
   score=q;best=b
  }
  return best
 }
 actionName(b){
  if(!b)return ''
  const s=this.s
  if(b.hinge)return (b.boards?'Снять доску':b.open?'Закрыть':'Открыть')+(b.id==='gate'?' ворота':' дверь')
  if(b.movable)return 'Подвинуть стул'
  if(b.kind==='glass')return b.boards?'Снять доску':'Заколотить окно'
  if(b.id==='radio')return s.broadcast?'Прервать передачу':s.power?'Начать передачу':'Прослушать кассету'
  if(b.id==='engine')return s.power?'Проверить генератор':'Запустить генератор'
  return b.name
 }
 brace(b=this.focus()){
  const p=this.s.p
  if(!b||!(b.hinge||b.kind==='glass'))return this.note('Подойди к двери или окну')
  if(b.open)return this.note('Сначала закрой створку')
  if(b.boards===3)return this.note('Три доски уже прибиты')
  if(!p.planks)return this.note('Нужны доски. Проверь диван или ящик у генератора')
  b.boards++;p.planks--;this.sound('wood');this.noise(b,15);this.hand.interact=.01
  this.note('Прибита доска · осталось '+p.planks)
 }
 use(){
  const s=this.s,p=s.p,b=this.focus(),h=this.hand
  if(!b)return this.note('Посмотри на предмет ближе')
  if(h.interact>.05)return
  h.interact=.01
  if(b.boards){b.boards--;b.boardDamage=0;p.planks++;this.sound('wood');return}
  if(b.hinge){b.open=!b.open;this.sound(b.open?'door':'doorClose',b);this.noise(b,9);return}
  if(b.kind==='glass')return this.brace(b)
  if(b.movable){
   const d=dist(p,b)||1
   this.layout.space.move(b,(b.x-p.x)/d*.63,(b.z-p.z)/d*.63,.31)
   this.sound('wood');this.noise(b,10);return
  }
  if(b.id==='radio'){
   this.sound('radio')
   if(s.broadcast){this.finish('cut');return}
   if(!s.power){s.tape=true;this.emit('read','radio');return}
   s.broadcast=true;this.noise(p,112,44);this.note('Лента пошла. Не дай им войти.');return
  }
  if(b.id==='engine'){
   if(s.power)return this.note('Работает. Осталось вернуться к магнитофону.')
   if(!s.taken.can)return this.note('Пустой бак. Бензин в белом фургоне.')
   s.power=true;this.sound('power',engine);this.noise(engine,68,14)
   this.note('Питание есть. Теперь к магнитофону.');return
  }
  this.sound('pickup');s.taken[b.id]=true
  if(['letter','log','bank','can'].includes(b.id)){this.emit('read',b.id);return}
  if(['pack','cache','med'].includes(b.id))p.meds++
  if(['ammo','cache','pack'].includes(b.id))p.reserve+=7
  if(b.id==='tools'||b.id==='nails')p.planks+=4
  if(b.id==='water'){p.water=1;p.stamina=1;p.bottle=true;this.note('Пустая бутылка · бросок отвлечёт их');return}
  if(b.id==='food'){p.food=1;p.health=clamp(p.health+.18)}
  this.note(b.name+({pack:' · бинт и 7 патронов',med:' · H перевязка',ammo:' · +7',tools:' · +4 доски',nails:' · B укрепить',cache:' · бинт и 7 патронов'}[b.id]||''))
 }
 finish(id){this.s.end=id;this.emit('end',id)}
 hurt(amount,a){
  const h=this.hand,p=this.s.p
  if(h.hurt>.44)return
  p.health=clamp(p.health-amount*(this.story?.48:1));h.hurt=1;p.bleed=clamp(p.bleed+(this.story?.08:.21))
  this.sound('hurt');this.emit('rumble',80)
  if(a){const d=dist(p,a)||1;this.layout.space.move(p,(p.x-a.x)*.15/d,(p.z-a.z)*.15/d)}
 }
 damage(b,amount,at){
  const mat=b.kind==='glass'&&!b.boards?'glass':b.kind==='metal'||b.id==='gate'?'metal':'wood'
  if(b.boards>0){
   b.boardDamage=(b.boardDamage||0)+amount
   if(b.boardDamage>=50){b.boardDamage=0;b.boards--}
  }else if(b.hp>0){
   b.hp=Math.max(0,b.hp-amount);b.broken=!b.hp
  }
  if(b.kind)b.shake=1
  this.emit('chips',{...at,mat,count:b.broken?18:5})
  this.sound(mat,at,.84)
 }
 command(code){
  const {p}=this.s,h=this.hand
  if(this.s.walk&&!['use','light','crouch'].includes(code))return
  switch(code){
   case 'throw':{
    if(!p.bottle)return this.note('Сначала возьми воду у окна')
    if(h.attack||h.reload||this.s.bottle)return
    const d=11.3*Math.cos(p.pitch)
    this.s.bottle={x:p.x,z:p.z,y:height(p.x,p.z)+p.eye-.1,vx:-Math.sin(p.yaw)*d,vz:-Math.cos(p.yaw)*d,vy:4.3+8*Math.sin(p.pitch)}
    p.bottle=false;h.interact=.001;this.sound('swing',null,.47);return
   }
   case 'use':return this.use()
   case 'brace':return this.brace()
   case 'light':p.light=!p.light;this.sound('click');return
   case 'crouch':p.crouch=!p.crouch;return
   case 'heal':
    if(!p.meds||p.health>.98)return this.note(!p.meds?'Бинтов нет':'Ран нет')
    p.health=clamp(p.health+.49);p.bleed=0;p.meds--;this.sound('pickup');h.interact=.01;this.note('Рана перевязана');return
   case 'switch':case 'gun':case 'axe':
    if(h.attack||h.reload)return
    p.weapon=code==='switch'?(p.weapon==='axe'?'gun':'axe'):code
    h.interact=.01;this.sound('metal',null,.43);return
   case 'reload':
    if(h.attack||h.reload||p.weapon!=='gun')return
    if(p.ammo>=8||!p.reserve)return this.note(!p.reserve?'Запас пуст':'Магазин полон')
    h.reload=.001;this.sound('reload');return
   case 'attack':
    if(h.attack||h.reload||h.inspect>.5)return
    if(p.weapon==='gun'){
     if(!p.ammo){this.sound('empty');return this.note(p.reserve?'R · Сменить магазин':'Патронов нет')}
     p.ammo--;h.recoil=1;this.sound('gun');this.noise(p,84,11);this.strike(true)
     p.pitch=clamp(p.pitch+.038,-1.5,1.48)
    }else{
     if(p.stamina<.055)return
     p.stamina=clamp(p.stamina-(this.story?.062:.115));this.sound('swing')
    }
    h.attack=.001;this.emit('rumble',32)
  }
 }
 strike(gun){
  const {p,infected}=this.s,sp=this.layout.space
  const yaw=p.yaw+(gun?(Math.random()-.5)*(.056-this.hand.aim*.045):0)
  const dx=-Math.sin(yaw),dz=-Math.cos(yaw),y=height(p.x,p.z)+p.eye,sy=Math.tan(p.pitch)
  const range=gun?72:2.09
  const block=sp.ray(p,dx,dz,range,y,sy)
  let nearest=(block?.t??range)+.03,target=null,head=false
  for(const a of infected){
   if(a.hp<=0)continue
   const x=a.x-p.x,z=a.z-p.z,t=dx*x+dz*z,l=Math.abs(dx*z-dz*x)
   if(t<=0||t>nearest||l>(gun?.31:.47+t*.2))continue
   const hitY=y+t*sy-(gun?.000065*t*t:0)-height(a.x,a.z)
   if(gun&&(hitY<0||hitY>1.88||(hitY>1.55&&l>.192)))continue
   nearest=t;target=a;head=hitY>1.5
  }
  if(!gun){this.noise(p,9);p.wear=Math.min(1,p.wear+.014)}
  if(target){
   target.hp-=head&&gun?3:gun?(this.story?1.8:1.04):1.14-p.wear*.36
   target.hit=1;target.attack=0
   sp.move(target,dx*(gun?.21:.4),dz*(gun?.21:.4))
   this.emit('chips',{x:target.x,z:target.z,y:height(target.x,target.z)+(head?1.59:1.2),mat:'blood',count:9})
   this.sound(target.hp<=0?'death':'hit',target)
  }else if(block)this.damage(block.b,gun?29:48,block)
 }
 tick(dt,i){
  const s=this.s,p=s.p,h=this.hand,sp=this.layout.space
  if(s.end)return
  s.time+=dt;s.minutes=s.walk?607:(317+s.time*.64)%1440
  s.rain=s.walk?0:clamp((Math.sin(s.time*.029-2.42)+.12)*1.4)
  for(const b of this.layout.parts){
   if(b.shake)b.shake=Math.max(0,b.shake-dt*5)
   if(!b.hinge||b.broken)continue
   const next=b.angle+(b.open?b.side*1.63:0),old=b.yaw
   if(Math.abs(next-old)<.0001)continue
   turn(b,damp(old,next,6.7,dt))
   if(overlap(b,p.x,p.z,.315)&&!b.open){turn(b,old);b.open=true;this.note('Отступи от створки')}
  }
  const side=i.x||0,forward=i.z||0,len=Math.max(1,Math.hypot(side,forward))
  const sprint=i.run&&p.stamina>.025&&!p.crouch&&!i.aim
  const speed=(p.crouch?1.32:sprint?5.52:i.aim?1.66:3.03)*(p.health<.26?.73:1)/len
  const c=Math.cos(p.yaw),u=Math.sin(p.yaw)
  p.vx=damp(p.vx,(side*c-forward*u)*speed,13,dt);p.vz=damp(p.vz,(-side*u-forward*c)*speed,13,dt)
  const [x,z]=[p.x,p.z]
  sp.move(p,p.vx*dt,p.vz*dt)
  if(p.x< -115||p.x>123||p.z< -127||p.z>114||height(p.x,p.z)<waterY+.05){
   p.x=x;p.z=z
   if(!this.edge){this.note('Дальше путь закрыт. Сверься с картой.');this.edge=2}
  }
  this.edge=Math.max(0,(this.edge||0)-dt)
  p.speed=Math.min(6,Math.hypot(p.x-x,p.z-z)/dt)
  p.eye=damp(p.eye,p.crouch?1.03:1.62,10,dt)
  p.stamina=clamp(p.stamina+dt*(sprint&&p.speed>3?-.095:(.045+.059*p.water)))
  p.water=clamp(p.water-dt*(.0006+p.speed*.00024));p.food=clamp(p.food-dt*.0008)
  if(s.walk)p.food=p.water=1
  p.health=clamp(p.health-dt*(p.bleed*.0016+(!p.food||!p.water?.001:0)))
  this.step+=p.speed*dt
  if(this.step>(sprint?1.75:1.38)){
   this.step=0;this.sound(inside(p.x,p.z)?'stepWood':Math.abs(p.x-roadX(p.z))<3?'stepRoad':'stepGrass',null,p.crouch?.32:.81)
   this.noise(p,p.crouch?2.4:sprint?21:9,4)
  }
  h.hurt=clamp(h.hurt-dt*1.32);h.recoil=clamp(h.recoil-dt*5.6)
  h.aim=damp(h.aim,i.aim?1:0,16,dt);h.inspect=damp(h.inspect,i.inspect?1:0,12,dt)
  if(h.inspect<.001)h.inspect=0
  if(h.interact&&(h.interact+=dt*2.4)>=1)h.interact=0
  if(h.reload&&(h.reload+=dt/1.63)>=1){
   const n=Math.min(8-p.ammo,p.reserve);p.ammo+=n;p.reserve-=n;h.reload=0
  }
  if(h.attack){
   const pre=h.attack
   h.attack+=dt/(p.weapon==='gun'?.32:.78)
   if(pre<.5&&h.attack>=.5&&p.weapon==='axe')this.strike(false)
   if(h.attack>=1)h.attack=0
  }
  if(s.bottle){
   const a=s.bottle,d=Math.hypot(a.vx,a.vz)||1
   const stop=sp.ray(a,a.vx/d,a.vz/d,d*dt+.03,a.y,a.vy/d)
   a.x+=a.vx*dt;a.z+=a.vz*dt;a.y+=a.vy*dt;a.vy-=9.81*dt
   if(stop||a.y<height(a.x,a.z)+.13){
    this.noise(a,45,10);this.sound('glass',a)
    this.emit('chips',{...a,mat:'glass',count:14});s.bottle=null
   }
  }
  tickEnemies(this,dt)
  if(p.health<=0)return this.finish('dead')
  if(s.broadcast){
   s.left-=dt
   if((this.pulse-=dt)<=0){this.sound('radio',items[0]);this.pulse=8}
   if(s.left<=0)this.finish('full')
  }
 }
}
