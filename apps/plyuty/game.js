import {plan,inside,items,engine,yards} from './layout.js'
import {pavement,inBounds} from './district.js'
import {height,roadX,dryLand,bridgeFloor} from './terrain.js'
import {clamp,dist,damp,turn,overlap,local,at} from './physics.js'
import {spawn,noise,tickEnemies} from './enemies.js'
import * as bench from './crafting.js'
export const goal=s=>s.walk?'Откройте карту и выберите дорогу или ориентир. В прогулке калитки не заперты.':s.broadcast?'Эфир. Выдержать ещё '+Math.ceil(s.left)+' с или остановить ленту на магнитофоне.':
 s.outcome?'Передача окончена. Обыщи дворы, собери запасы и укрепи убежище.':
 s.landed&&!s.entered&&!s.tape&&!s.taken.can&&!s.power?
 (s.access?'Открой дверь дома у деревянной калитки. Магнитофон стоит на столе у окна.':
 s.p.keys.includes('home')?'Ключ от деревянной калитки найден. За ней дом с магнитофоном.':
 'Дом с магнитофоном за деревянной калиткой. Ключ на ящике у столба слева от неё.'):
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
 p:{x:14.45,z:-1.05,yaw:1.2,pitch:-.23,vx:0,vz:0,eye:1.62,speed:0,stamina:1,health:1,food:.88,water:.82,bleed:0,ammo:7,reserve:5,weapon:'axe',planks:0,meds:1,wear:0,light:false,crouch:false,
  axe:true,pry:false,club:false,clubWear:0,pryUses:0,scrap:0,cloth:0,rations:0,agua:0,keys:[]},infected:spawn()}
}
export class Game{
 constructor(events=()=>{},snapshot,walk=false){
  this.emit=events;this.layout=plan(walk)
  this.s=fresh()
  this.built=[];this.loot=walk?[]:bench.supplies(yards)
  this.build=null;this.rotation=0
  for(const b of this.layout.parts)if(b.key)b.locked=!walk&&!b.quiet&&b.key!=='home'
  this.hand={contact:null,impact:0,attack:0,reload:0,interact:0,recoil:0,aim:0,inspect:0,hurt:0}
  this.step=0;this.pulse=0
  if(walk){
   Object.assign(this.s,{walk:true,minutes:607,infected:[]})
   Object.assign(this.s.p,{x:13.57,z:0,yaw:1.56,pitch:-.06})
   for(const id of ['can','log','pack','engine','tools','cache','bank'])this.s.taken[id]=true
  }else if(snapshot)this.load(snapshot)
 }
 land(){
  if(this.s.walk||this.s.landed||this.s.time)return false
  const g=yards.home,x=roadX(5.3),z=5.3
  Object.assign(this.s.p,{x,z,yaw:Math.atan2(x-g.x,z-g.z),pitch:-.08,ammo:4,reserve:0,weapon:'gun',axe:false})
  this.s.landed=true
  for(const b of this.layout.parts)if(b.key)b.locked=!b.quiet
  return true
 }
 continueSurvival(){
  const s=this.s
  if(s.end!=='full'&&s.end!=='cut')return false
  s.outcome=s.end;s.broadcast=false;s.left=0
  s.fuelLeft=300
  delete s.end
  return true
 }
 craft(id){return bench.craft(this,id)}
 reason(id){return bench.reason(this,id)}
 preview(){return bench.preview(this)}
 floorY(x,z){return (this.built.length?bench.floorY(this,x,z):null)??bridgeFloor(x,z)}
 save(){
  const panels={}
  for(const b of this.layout.parts)if(b.movable||b.hinge||b.hp!==b.max||b.boards||b.hits?.length){
   const {hp,open,boards,boardDamage,x,z,locked,bolt,hits}=b
   panels[b.id]={hp,open,boards,boardDamage,x,z,locked,bolt,hits}
  }
  const buildings=this.built.map(({kind,x,z,y,yaw,support})=>({kind,x,z,y,yaw,support}))
  return JSON.stringify({state:this.s,panels,buildings,v:2})
 }
 load(data){
  const {state:s,panels,v,buildings}=JSON.parse(data)
  if(v===1&&s?.p)s.p={...this.s.p,...s.p}
  if((v!==1&&v!==2)||!s?.p||!panels||!s.taken||s.walk||!Array.isArray(s.infected)||s.infected.length!==this.s.infected.length||
     ![s.time,s.minutes,s.left,...Object.keys(this.s.p).filter(k=>typeof this.s.p[k]==='number').map(k=>s.p[k])].every(Number.isFinite)||
     s.infected.some((a,i)=>a.id!==i||![a.x,a.z,a.angle,a.hp,a.target?.x,a.target?.z,a.home?.x,a.home?.z].every(Number.isFinite))||
     s.outcome&&(!['cut','full'].includes(s.outcome)||!Number.isFinite(s.fuelLeft)||s.fuelLeft<0||s.fuelLeft>300)||
     !inBounds(s.p.x,s.p.z)||s.p.health<=0||s.end||!['gun','axe','club'].includes(s.p.weapon)||
     ['axe','club','pry'].some(k=>typeof s.p[k]!=='boolean')||s.p.weapon!=='gun'&&!s.p[s.p.weapon]||
     !Array.isArray(s.p.keys)||s.p.keys.some(k=>typeof k!=='string'||!Object.hasOwn(yards,k))||
     ['planks','scrap','cloth','rations','agua','ammo','reserve','meds','pryUses'].some(k=>!Number.isSafeInteger(s.p[k])||s.p[k]<0))throw Error('save')
  this.s=s
  if(v===2)bench.restore(this,buildings)
  for(const b of this.layout.parts){
   // Old numbered fence sections may have moved when a new gate was cut.
   const a=v===1&&b.style?Object.values(panels).find(o=>dist(o,b)<.05):panels[b.id]
   if(!a)continue
   if(v===2&&b.key&&typeof a.locked!=='boolean'||
    ![a.x,a.z,a.hp,a.boards??0,a.boardDamage??0,a.bolt??0].every(Number.isFinite)||
    (b.regional?Math.hypot(a.x-b.hinge.x,a.z-b.hinge.z)>1.8:Math.abs(a.x)>300||Math.abs(a.z)>300)||a.hits&&(!Array.isArray(a.hits)||a.hits.length>6||
    a.hits.some(o=>![o.u,o.v,o.y].every(Number.isFinite))))throw Error('panel')
   b.hp=clamp(a.hp,0,b.max);b.broken=!b.hp;b.boards=clamp(a.boards||0,0,3);b.boardDamage=clamp(a.boardDamage||0,0,50)
   if(a.hits)b.hits=a.hits
   if(b.key){b.locked=!b.broken&&!a.open&&!!a.locked;b.bolt=clamp(a.bolt||0,0,100)}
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
  if(this.build)return null
  let best=null,score=4
  const eye=(this.floorY(p.x,p.z)??height(p.x,p.z))+p.eye
  for(const b of [...items,...this.loot,...this.layout.parts]){
   if(this.s.walk&&!b.hinge||b.regional&&dist(p,b)>3.5)continue
   if((b.id==='can'||b.id==='pack')&&p.z<37.95)continue
   if(b.broken||taken[b.id]||((b.kind==='metal'||b.kind==='wood')&&b.hp===b.max))continue
   const door=b.kind==='door',reach=door?2.45:b.kind?2.1:2.32
   // The centre of an open door can be hidden behind the gatepost. Use the
   // near edge of the leaf for the hands without reaching through the fence.
   const targets=door&&b.open?[at(b,clamp(local(b,p.x,p.z)[0],-.4*b.w,.4*b.w),0),b]:[b]
   for(const target of targets){
    const d=dist(p,target)
    if(d>reach)continue
    const x=target.x-p.x,z=target.z-p.z
    const aim=b.kind==='wall'?b.y+1.09:b.kind==='floor'?b.hi:b.y??(b.movable?.65:height(b.x,b.z)+1.35)
    const dy=aim-eye
    const dot=(-(x*Math.sin(p.yaw)+z*Math.cos(p.yaw))*Math.cos(p.pitch)+dy*Math.sin(p.pitch))/(Math.hypot(d,dy)||1)
    if(dot<(door?.52:b.kind?.68:.72)&&!(d<.89&&dot>.04))continue
    const q=d*.23+(1-dot)*2.25+(b.kind?.19:0)
    if(q>=score||space.ray(p,x/(d||1),z/(d||1),d-.06,eye,0,false,b))continue
    score=q;best=b
   }
  }
  return best
 }
 actionName(b){
  if(this.build)return 'Установить'
  if(!b)return ''
  const s=this.s,p=s.p
  if(b.locked&&!b.boards)return p.keys.includes(b.key)?'Отпереть ключом':p.pry?'Поддеть ломиком':'Проверить замок'
  if(b.hinge)return b.boards?'Снять доску':(b.open?'Закрыть':'Открыть')+(b.key?' калитку':' дверь')
  if(b.kind==='wall'||b.kind==='floor')return b.hp<b.max?'Починить':'Разобрать'
  if(b.kind==='metal'||b.kind==='wood')return 'Починить ограду'
  if(b.movable)return 'Подвинуть стул'
  if(b.kind==='glass')return b.boards?'Снять доску':'Заколотить окно'
  if(b.id==='radio')return s.outcome?'Проверить эфир':s.broadcast?'Прервать передачу':s.power?'Начать передачу':'Прослушать кассету'
  if(b.id==='engine'){
   if(s.outcome&&!s.fuelLeft)return 'Проверить бак'
   return s.power?(s.outcome?'Заглушить мотор':'Проверить генератор'):'Запустить генератор'
  }
  return b.name
 }
 // Keep only a snapshot of what was touched. A salvaged prop may disappear
 // from the spatial index before the next frame is drawn.
 touch(kind,b){
  const h=this.hand,p=this.s.p
  h.interact=.001
  h.contact={kind}
  if(!b)return
  const pos=b.hinge?at(b,b.w/2-.20,.06):b
  const y=b.hinge?height(b.x,b.z)+1.13:b.kind==='floor'?b.hi:b.y??height(b.x,b.z)+1.16
  Object.assign(h.contact,{id:b.id,x:pos.x,z:pos.z,y,locked:!!b.locked,hasKey:p.keys.includes(b.key),open:!!b.open})
 }
 brace(b=this.focus()){
  const p=this.s.p
  if(b?.kind&&b.hp<b.max&&!b.broken&&!b.boards)return this.repair(b)
  if(!b||!(b.hinge||b.kind==='glass'))return this.note('Подойди к двери или окну')
  if(b.locked)return this.note('Сначала открой замок')
  if(b.open||b.hinge&&Math.abs(b.yaw-b.angle)>.12)return this.note('Сначала закрой створку')
  if(b.boards===3)return this.note('Три доски уже прибиты')
  if(!p.planks)return this.note('Нужны доски. Проверь диван или ящик у генератора')
  b.boards++;p.planks--;this.sound('wood');this.noise(b,15);this.touch('brace',b)
  this.note('Прибита доска · осталось '+p.planks)
 }
 repair(b=this.focus()){
  if(!b?.kind||b.hp===b.max||b.broken)return this.note('Нужна повреждённая конструкция')
  const p=this.s.p,metal=b.material==='metal'||b.kind==='metal',id=metal?'scrap':'planks'
  if(!p[id])return this.note(metal?'Нужен металл':'Нужна доска')
  p[id]--;b.hp=Math.min(b.max,b.hp+(metal?72:85))
  if(b.hp===b.max){b.hits=[];b.bolt=0}
  this.touch('repair',b)
  this.noise(b,19);this.sound(metal?'metal':'wood',b)
  this.note(b.hp===b.max?'Починено':'Укреплено · ещё есть трещины')
 }
 latch(b,amount){
  b.bolt=Math.min(100,(b.bolt||0)+amount)
  if(b.bolt<100)return false
  b.open=true;b.locked=false
  if(b.key==='home')this.s.access=true
  this.sound('metal',b);this.note('Замок сорван')
  return true
 }
 unlock(b){
  const p=this.s.p
  if(p.keys.includes(b.key)){
   b.locked=false
   if(b.key==='home')this.s.access=true
   this.sound('click',b)
   return true
  }
  if(!p.pry){
   this.sound('metal',b,.38);this.noise(b,5)
   this.note(b.regional?'Заперто · нужен ломик или удар по створке':'Заперто · ключ '+b.hint.toLowerCase())
   return false
  }
  if(p.stamina<.08||this.hand.attack||this.hand.reload){this.note('Переведи дух');return false}
  p.stamina-=.08
  const contact={...at(b,b.w/2-.2,.07),y:height(b.x,b.z)+1.13}
  this.damage(b,8,contact)
  this.noise(b,14,6)
  if(!b.broken&&!this.latch(b,b.material==='metal'?36:50))this.note('Замок подался · нажми ещё')
  if(--p.pryUses<=0){p.pry=false;this.note('Ломик погнулся')}
  return false
 }
 use(){
  const s=this.s,p=s.p,b=this.focus(),h=this.hand
  if(!b)return this.note('Посмотри на предмет ближе')
  if(h.interact&&h.interact<.79)return
  const pry=b.locked&&!p.keys.includes(b.key)&&p.pry&&p.stamina>=.08&&!h.attack&&!h.reload
  this.touch(b.boards?'brace':b.hinge?pry?'pry':'door':b.kind||b.id==='radio'||b.id==='engine'?'use':'pickup',b)
  if(b.boards){b.boards--;b.boardDamage=0;p.planks++;this.sound('wood');return}
  if(b.hinge){
   const quiet=b.locked
   if(quiet&&!this.unlock(b))return
   b.open=!b.open
   this.sound(b.open?'door':'doorClose',b,quiet?.42:1);this.noise(b,quiet?3:9);return
  }
  if(b.kind==='wall'||b.kind==='floor'){
   if(b.hp<b.max)return this.repair(b)
   if(this.built.some(o=>o.support===b.id&&!o.broken))return this.note('Сначала разбери опорные стены')
   this.damage(b,b.max,{x:b.x,z:b.z,y:b.y+b.h*.5})
   p.planks++;this.noise(b,19);this.note('Разобрано · доска +1');return
  }
  if(b.kind==='wood'||b.kind==='metal')return this.repair(b)
  if(b.kind==='glass')return this.brace(b)
  if(b.movable){
   const d=dist(p,b)||1
   this.layout.space.move(b,(b.x-p.x)/d*.63,(b.z-p.z)/d*.63,.31)
   this.sound('wood');this.noise(b,10);return
  }
  if(b.id==='radio'){
   this.sound('radio')
   if(s.outcome)return this.note(s.outcome==='full'?'Эфир пуст. На том берегу горит свет.':'На ленте осталось только шипение.')
   if(s.broadcast){this.finish('cut');return}
   if(!s.power){s.tape=true;this.emit('read','radio');return}
   s.broadcast=true;this.noise(p,112,44);this.note('Лента пошла. Не дай им войти.');return
  }
  if(b.id==='engine'){
   // The transmission is complete. Leftover fuel can keep the lights on or
   // be saved for a deliberate distraction later in the night.
   if(s.outcome){
    if(!s.fuelLeft)return this.note('Бак пуст')
    s.power=!s.power
    if(s.power){this.sound('power',engine);this.noise(engine,68,14)}
    else this.sound('click',engine)
    return this.note((s.power?'Мотор работает':'Мотор заглушён')+' · топлива на '+Math.ceil(s.fuelLeft/60)+' мин')
   }
   if(s.power)return this.note('Работает. Осталось вернуться к магнитофону.')
   if(!s.taken.can)return this.note('Пустой бак. Бензин в белом фургоне.')
   s.power=true;this.sound('power',engine);this.noise(engine,68,14)
   this.note('Питание есть. Теперь к магнитофону.');return
  }
  this.sound('pickup')
  if(b.contents)return bench.give(this,b)
  s.taken[b.id]=true
  if(['letter','log','bank','can'].includes(b.id)){this.emit('read',b.id);return}
  if(['pack','cache','med'].includes(b.id))p.meds++
  if(['ammo','cache','pack'].includes(b.id))p.reserve+=s.landed?(b.id==='ammo'?4:3):7
  if(b.id==='tools'||b.id==='nails')p.planks+=4
  if(b.id==='water'){p.water=1;p.stamina=1;p.bottle=true;this.note('Пустая бутылка · бросок отвлечёт их');return}
  if(b.id==='food'){p.food=1;p.health=clamp(p.health+.18)}
  if(b.id==='tools'||b.id==='nails')p.scrap++
  const pack=s.landed?' · бинт и 3 патрона':' · бинт и 7 патронов'
  this.note(b.name+({pack,med:' · бинт +1',ammo:s.landed?' · +4':' · +7',tools:' · +4 доски',nails:' · можно укрепить дверь',cache:pack}[b.id]||''))
 }
 finish(id){this.s.end=id;this.emit('end',id)}
 hurt(amount,a){
  const h=this.hand,p=this.s.p
  if(h.hurt>.44)return
  p.health=clamp(p.health-amount*(this.story?.48:1));h.hurt=1;p.bleed=clamp(p.bleed+(this.story?.08:.21))
  this.sound('hurt');this.emit('rumble',80)
  if(a){const d=dist(p,a)||1;this.layout.space.move(p,(p.x-a.x)*.15/d,(p.z-a.z)*.15/d)}
 }
 damage(b,amount,point,source=''){
  if(!b||b.broken||amount<=0)return
  const mat=b.boards?'wood':b.kind==='glass'?'glass':b.material==='metal'||b.kind==='metal'?'metal':'wood'
  const [u,v]=local(b,point.x,point.z)
  const x=point.x,z=point.z,y=point.y??height(x,z)+1.14
  const player=['axe','club','gun'].includes(source)
  const masonry=['solid','cream','lime','ironwork'].includes(b.style)
  if(player&&!b.boards){
   if(masonry)amount*=source==='club'?.2:.43
   else if(mat==='metal')amount*=source==='axe'?.59:source==='club'?.32:.82
   else if(source==='axe')amount*=1-this.s.p.wear*.62
   else if(source==='club')amount*=.54
  }
  if(b.boards>0){
   b.boardDamage=(b.boardDamage||0)+amount
   if(b.boardDamage>=50){b.boardDamage=0;b.boards--}
  }else if(b.hp>0){
   b.hp=Math.max(0,b.hp-amount);b.broken=!b.hp
   b.hits=[...(b.hits||[]),{u,v,y}].slice(-6)
   if(b.broken){
    if(b.key){b.locked=false;if(b.key==='home')this.s.access=true}
    if(b.kind==='floor')for(const child of this.built){
     if(!child.broken&&child.support===b.id)this.damage(child,child.max,{x:child.x,z:child.z,y:child.y+.44})
    }
    if(player&&source!=='gun'&&!masonry&&['metal','wood','chair','door'].includes(b.kind)){
     this.s.p[mat==='metal'?'scrap':'planks']++
     this.note(mat==='metal'?'Вырван лист · металл +1':'Доска +1')
    }
   }else if(player&&b.locked&&Math.abs(u-b.w*.5+.20)<.26&&Math.abs(y-height(b.x,b.z)-1.13)<.28){
    this.latch(b,source==='club'?35:source==='axe'?64:58)
   }
  }
  if(b.kind)b.shake=1
  this.emit('chips',{x,y,z,mat,count:b.broken?18:5})
  this.sound(mat,{x,y,z},b.broken?1:.84)
  if(player||b.broken)this.noise({x,z},(b.broken?39:mat==='metal'?32:23)+(mat==='glass'?10:0),9)
 }
 command(code){
  const {p}=this.s,h=this.hand
  if(this.s.end)return
  if(this.s.walk&&!['use','light','crouch'].includes(code))return
  if(this.build){
   if(code==='cancel'){this.build=null;return}
   if(code==='rotate'){this.rotation=(this.rotation+1)%24;return}
   if(code==='use')return bench.place(this)
   if(code!=='light'&&code!=='crouch')return
  }
  const treating=h.contact?.kind==='heal'
  const both=code==='heal'||code==='drink'||code==='eat'
  if((h.reload&&['use','brace','throw','heal','eat','drink','repair'].includes(code))||
     (h.attack&&both)||(treating&&code!=='light'&&code!=='crouch')||
     (code==='reload'&&['drink','eat','throw','pry','door'].includes(h.contact?.kind))){
   return this.note('Руки заняты')
  }
  switch(code){
   case 'eat':
    if(!p.rations||p.food>=.99)return this.note(!p.rations?'Еда закончилась':'Сейчас сыт')
    p.rations--;p.food=clamp(p.food+.58);p.health=clamp(p.health+.07);this.touch('eat')
    this.sound('pickup');return this.note('Поел. В запасе · '+p.rations)
   case 'drink':
    if(!p.agua||p.water>=.99)return this.note(!p.agua?'Вода закончилась':'Пить пока не хочется')
    p.agua--;p.water=clamp(p.water+.66);p.stamina=1;p.bottle=true;this.touch('drink')
    this.sound('pickup');return this.note('Попил. В запасе · '+p.agua)
   case 'repair':return this.repair()
   case 'throw':{
    if(!p.bottle)return this.note('Сначала возьми воду у окна')
    if(h.attack||h.reload||this.s.bottle)return
    const d=11.3*Math.cos(p.pitch)
    this.s.bottle={x:p.x,z:p.z,y:height(p.x,p.z)+p.eye-.1,vx:-Math.sin(p.yaw)*d,vz:-Math.cos(p.yaw)*d,vy:4.3+8*Math.sin(p.pitch)}
    p.bottle=false;this.touch('throw');this.sound('swing',null,.47);return
   }
   case 'use':return this.use()
   case 'brace':return this.brace()
   case 'light':p.light=!p.light;this.sound('click');return
   case 'crouch':p.crouch=!p.crouch;return
   case 'heal':
    if(!p.meds||(!p.bleed&&p.health>=.99))return this.note(!p.meds?'Бинтов нет':'Ран нет')
    p.health=clamp(p.health+.49);p.bleed=0;p.bandaged=true;p.meds--;this.sound('pickup');this.touch('heal');this.note('Рана перевязана');return
   case 'switch':case 'gun':case 'axe':case 'club':{
    if(h.attack||h.reload)return
    const arsenal=['gun','axe','club'].filter(id=>id==='gun'||p[id])
    if(code==='switch'&&arsenal.length===1)return this.note('Найди топор во дворе или сделай дубинку')
    if(code!=='switch'&&!arsenal.includes(code))return this.note(code==='axe'?'Топор во дворе на верстаке':'Сначала сделай дубинку')
    p.weapon=code==='switch'?arsenal[(arsenal.indexOf(p.weapon)+1)%arsenal.length]:code
    this.touch('switch');this.sound('metal',null,.43);return
   }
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
     p.stamina=clamp(p.stamina-(this.story?.062:.115)*(p.weapon==='club'?.72:1));this.sound('swing')
    }
    h.attack=.001;this.emit('rumble',32)
  }
 }
 strike(gun){
  const {p,infected}=this.s,sp=this.layout.space
  const yaw=p.yaw+(gun?(Math.random()-.5)*(.056-this.hand.aim*.045):0)
  const dx=-Math.sin(yaw),dz=-Math.cos(yaw),y=(this.floorY(p.x,p.z)??height(p.x,p.z))+p.eye,sy=Math.tan(p.pitch)
  const club=p.weapon==='club'
  const range=gun?72:(club?2.34:2.09)*Math.cos(p.pitch)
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
  if(!gun){
   this.noise(p,9)
   if(target||block){
    const metal=!target&&!block?.b.boards&&(block?.b.material==='metal'||block?.b.kind==='metal')
    this.hand.impact=metal?1:target?.59:.81
    if(club)p.clubWear=clamp(p.clubWear+(metal?.12:.046))
    else p.wear=clamp(p.wear+(metal?.06:.022))
   }
  }
  if(target){
   target.hp-=head&&gun?3:gun?(this.story?1.8:1.04):club?.94:1.14-p.wear*.36
   target.hit=1;target.attack=0
   target.impactSide=clamp((dx*(target.z-p.z)-dz*(target.x-p.x))*2.6,-1,1)
   target.impactHigh=head
   const force=gun?.21:club?.67:.4
   for(let i=0;i<3;i++)sp.move(target,dx*force/3,dz*force/3)
   this.emit('chips',{x:target.x,z:target.z,y:height(target.x,target.z)+(head?1.59:1.2),mat:'blood',count:9})
   this.sound(target.hp<=0?'death':'hit',target)
  }else if(block)this.damage(block.b,gun?29:48,block,p.weapon)
  if(club&&p.clubWear>=1){
   p.club=false;p.weapon=p.axe?'axe':'gun';this.note('Дубинка сломалась')
  }
 }
 tick(dt,i){
  const s=this.s,p=s.p,h=this.hand,sp=this.layout.space
  if(s.end)return
  s.time+=dt;s.minutes=s.walk?607:(317+s.time*.64)%1440
  if(s.outcome&&s.power){
   s.fuelLeft=Math.max(0,s.fuelLeft-dt)
   if(!s.fuelLeft){s.power=false;this.sound('metal',engine,.38)}
  }
  s.rain=s.walk?0:clamp((Math.sin(s.time*.029-2.42)+.12)*1.4)
  for(const b of this.layout.parts){
   if(b.shake)b.shake=Math.max(0,b.shake-dt*5)
   if(!b.hinge||b.broken)continue
   const next=b.angle+(b.open?b.side*1.63:0),old=b.yaw
   if(Math.abs(next-old)<.0001)continue
   const held=h.contact?.id===b.id&&h.interact
   const rate=held?8*clamp((held-.25)/.26):6.7
   turn(b,damp(old,next,rate,dt))
   if(!b.open){
    const blocked=overlap(b,p.x,p.z,.315)
    if(blocked||s.infected.some(a=>a.hp>0&&overlap(b,a.x,a.z,.28))){
     turn(b,old);b.open=true
     this.note(blocked?'Отступи от створки':'Кто-то мешает закрыть створку')
    }
   }
  }
  const side=i.x||0,forward=i.z||0,len=Math.max(1,Math.hypot(side,forward))
  const sprint=i.run&&p.stamina>.025&&!p.crouch&&!i.aim
  const speed=(p.crouch?1.32:sprint?5.52:i.aim?1.66:3.03)*(p.health<.26?.73:1)/len
  const c=Math.cos(p.yaw),u=Math.sin(p.yaw)
  p.vx=damp(p.vx,(side*c-forward*u)*speed,13,dt);p.vz=damp(p.vz,(-side*u-forward*c)*speed,13,dt)
  const [x,z]=[p.x,p.z]
  sp.surround(x,z)
  sp.move(p,p.vx*dt,p.vz*dt)
  if(!dryLand(p.x,p.z)){
   p.x=x;p.z=z
   if(!this.edge){this.note('Дальше путь закрыт. Сверься с картой.');this.edge=2}
  }
  this.edge=Math.max(0,(this.edge||0)-dt)
  p.speed=Math.min(6,Math.hypot(p.x-x,p.z-z)/dt)
  p.eye=damp(p.eye,p.crouch?1.03:1.62,10,dt)
  const deck=this.floorY(p.x,p.z)!==null
  if(!s.entered&&inside(p.x,p.z))s.entered=true
  p.stamina=clamp(p.stamina+dt*(sprint&&p.speed>3?-.095:(.045+.059*p.water)*(deck?1.9:1)))
  const thirsty=p.water<.22,hungry=p.food<.2
  p.water=clamp(p.water-dt*(.0006+p.speed*.00024)*(s.landed?2.6:1));p.food=clamp(p.food-dt*(s.landed?.0015:.0008))
  if(!thirsty&&p.water<.22)this.note('Пересохло во рту. Бутылки ищи во дворе с колодцем.')
  if(!hungry&&p.food<.2)this.note('Пора поесть. Загляни в сад.')
  if(s.walk)p.food=p.water=1
  p.health=clamp(p.health-dt*(p.bleed*.0016+(!p.food||!p.water?.001:0)))
  this.step+=p.speed*dt
  if(this.step>(sprint?1.75:1.38)){
   this.step=0;this.sound(deck||inside(p.x,p.z)?'stepWood':pavement(p.x,p.z).d<0?'stepRoad':'stepGrass',null,p.crouch?.32:.81)
   this.noise(p,p.crouch?2.4:sprint?21:9,4)
  }
  h.hurt=clamp(h.hurt-dt*1.32);h.recoil=clamp(h.recoil-dt*5.6)
  h.aim=damp(h.aim,i.aim?1:0,16,dt);h.inspect=damp(h.inspect,i.inspect&&!h.interact&&!h.reload&&!h.attack?1:0,12,dt)
  if(h.inspect<.001)h.inspect=0
  h.impact=clamp(h.impact-dt*5.4)
  if(h.interact&&(h.interact+=dt/(h.contact?.kind==='heal'?.89:['drink','eat'].includes(h.contact?.kind)?.94:.52))>=1){h.interact=0;h.contact=null}
  if(h.reload&&(h.reload+=dt/1.63)>=1){
   const n=Math.min(8-p.ammo,p.reserve);p.ammo+=n;p.reserve-=n;h.reload=0
  }
  if(h.attack){
   const pre=h.attack
   h.attack+=dt/(p.weapon==='gun'?.32:p.weapon==='club'?.59:.78)
   if(pre<.5&&h.attack>=.5&&p.weapon!=='gun')this.strike(false)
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
