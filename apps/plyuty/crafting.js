import {box,local,overlap,intersects,at,dist,clamp} from './physics.js'
import {height,roadX,dryLand} from './terrain.js'
import {width,roadY} from './street.js'
import {items} from './layout.js'

// Inventory additions live on the player, not in the notebook. Old saves
// receive these defaults before validation. A spent kit cannot be opened twice.
export function freshKit(){
 return {shotgun:false,stock:false,wrap:false,shells:0,loaded:0,parts:0,ammoBox:0,armor:0,decoys:0}
}
export function validKit(p){
 return !!p&&['shotgun','stock','wrap'].every(k=>typeof p[k]==='boolean')&&
  ['loaded','shells','parts','ammoBox','armor','decoys'].every(k=>Number.isSafeInteger(p[k])&&p[k]>=0)&&
  p.loaded<=(p.shotgun?2:0)&&p.armor<=3&&p.decoys<=6&&(p.weapon!=='shotgun'||p.shotgun)
}

export const labels={
 planks:'Доски',scrap:'Металл',cloth:'Ткань',meds:'Бинты',rations:'Еда',agua:'Вода',
 reserve:'Пистолетные',axe:'Топор',pry:'Ломик',club:'Дубинка',shotgun:'Двустволка',
 shells:'Дробь',stock:'Упор',wrap:'Оплётка',armor:'Броня',decoys:'Приманки',parts:'Детали',ammoBox:'Ящик патронов'
}
export const groups={tools:'Оружие',field:'Запасы',mods:'Усиления',shelter:'Укрытие',repair:'Ремонт',salvage:'Разбор'}

// Single-use supplies create a choice between ranged, defensive and
// diversion tactics. Ammunition is recovered from damaged boxes in the field.
export const recipes=[
 {id:'pry',group:'tools',name:'Ломик',description:'Тише топора. Используй у запертой калитки. Выдержит 14 попыток.',cost:{scrap:2,cloth:1}},
 {id:'club',group:'tools',name:'Окованная дубинка',description:'Быстро отбрасывает заражённых. Достаёт дальше топора.',cost:{planks:1,scrap:1,cloth:1}},
 {id:'shotgun',group:'tools',name:'Двустволка',description:'Для ближнего боя. При сборке заряжается из запаса дроби, до двух патронов.',cost:{parts:1,planks:2,scrap:2,cloth:1}},
 {id:'bandage',group:'field',name:'Бинт',description:'Останавливает кровотечение. Хранится в аптечке.',cost:{cloth:2},gain:{meds:1}},
 {id:'decoy',group:'field',name:'Шумовая приманка',description:'Звенит несколько раз. Отводит заражённых от входа. Бросается раньше бутылки.',cost:{scrap:1,cloth:1},gain:{decoys:1}},
 {id:'pistolAmmo',group:'field',name:'Пистолетные × 4',description:'В повреждённом ящике можно спасти четыре пистолетных патрона. Дробь пропадёт.',cost:{ammoBox:1},gain:{reserve:4},verb:'Вскрыть ящик'},
 {id:'buckshot',group:'field',name:'Дробь × 2',description:'В повреждённом ящике уцелеют два патрона для ружья. Пистолетные пропадут.',cost:{ammoBox:1},gain:{shells:2},verb:'Вскрыть ящик'},
 {id:'armor',group:'mods',name:'Нагрудник',description:'Смягчает три удара, затем ломается. Надевается сразу.',cost:{scrap:3,cloth:2,planks:1}},
 {id:'stock',group:'mods',name:'Упор пистолета',description:'Гасит отдачу. После выстрела проще вернуть мушку на цель.',cost:{scrap:2,planks:1,cloth:1}},
 {id:'wrap',group:'mods',name:'Оплётка рукояти',description:'Топор и дубинка меньше утомляют руки. Работает с обоими орудиями.',cost:{cloth:2}},
 {id:'wall',group:'shelter',name:'Стена',description:'Перекрывает проход. Примыкает к настилу. Заражённые могут её проломить.',cost:{planks:3,scrap:1},place:true},
 {id:'floor',group:'shelter',name:'Настил',description:'Сухой пол для отдыха. На нём быстрее возвращаются силы.',cost:{planks:2},place:true},
 {id:'sharpen',group:'repair',name:'Заточка топора',sketch:'axe',description:'Возвращает лезвию остроту и силу удара.',cost:{scrap:1},verb:'Заточить'},
 {id:'rebind',group:'repair',name:'Починить дубинку',sketch:'club',description:'Вернёт дубинке полную прочность. После поломки придётся собрать новую.',cost:{scrap:1,cloth:1},verb:'Починить'},
 {id:'straighten',group:'repair',name:'Выправить ломик',sketch:'pry',description:'Восстанавливает запас прочности до 14 применений.',cost:{scrap:1},verb:'Починить'},
 {id:'patch',group:'repair',name:'Заплата на броню',sketch:'armor',description:'Вернёт повреждённому нагруднику защиту на три удара.',cost:{scrap:2,cloth:1},verb:'Починить'},
 {id:'stripClub',group:'salvage',name:'Снять оковку',sketch:'club',description:'Вернёшь доску и металл. Дубинка исчезнет, оплётка останется.',cost:{club:1},gain:{planks:1,scrap:1}},
 {id:'stripPry',group:'salvage',name:'Разобрать ломик',sketch:'pry',description:'Получишь металл. Снова взламывать замки сможешь после сборки нового ломика.',cost:{pry:1},gain:{scrap:1}},
 {id:'stripStock',group:'salvage',name:'Снять упор',sketch:'stock',description:'Вернёшь доску и металл. Отдача пистолета усилится.',cost:{stock:1},gain:{planks:1,scrap:1}},
 {id:'stripDecoy',group:'salvage',name:'Разобрать приманку',sketch:'decoy',description:'Вернёшь металл. Ткань придётся искать заново.',cost:{decoys:1},gain:{scrap:1}},
 {id:'stripGun',group:'salvage',name:'Разобрать ружьё',sketch:'shotgun',description:'Двустволка исчезнет. Детали, доска и металл вернутся в рюкзак, дробь останется в запасе.',cost:{shotgun:1},gain:{parts:1,planks:1,scrap:1}},
 {id:'stripParts',group:'salvage',name:'Перебрать детали',sketch:'parts',description:'Получишь металл. Для двустволки понадобится другой комплект деталей.',cost:{parts:1},gain:{scrap:3}}
]
const kit={
 home: ['axe','Топор на верстаке',{axe:1}],
 mill: ['components','Оружейный кофр',{parts:1,shells:2,scrap:4,cloth:2,reserve:2}],
 garden: ['ration','Корзина из сада',{rations:3,agua:1,cloth:2}],
 pine: ['bag','Походная сумка',{meds:2,reserve:3,cloth:1,ammoBox:1}],
 well: ['water','Запечатанные бутылки',{agua:3,rations:1,cloth:2}],
 shed: ['components','Охотничий кофр',{parts:1,shells:2,scrap:3,planks:3,reserve:2}]
}

// Loot coordinates share a single yard plan with the geometry and obstacles.
export function supplies(yards){
 const result=[]
 function add(id,point,type,name,contents){
  result.push({id,...point,type,name,contents})
 }
 for(const [key,yard] of Object.entries(yards)){
  add('key_'+key,yard.keySpot,'key','Ключ · '+yard.name,{key})
  add('supply_'+key,yard.loot,...kit[key])
  add('boards_'+key,yard.timber,'timber','Сухие доски',{planks:key==='mill'?5:3})
  add('spare_'+key,yard.reserve,'bag','Запас в сумке',
   ['home','garden','well'].includes(key)?{cloth:2,scrap:1,ammoBox:1}:{rations:1,agua:1,cloth:1})
 }
 const roadside=z=>({x:-2.32,z,y:height(-2.32,z)+.13})
 add('repairTin',roadside(9.2),'scrap','Банка с крепежом',{scrap:3})
 add('repairWood',roadside(10.3),'timber','Обрезки досок',{planks:3})
 add('repairBag',roadside(11.9),'bag','Ветошь и фляга',{cloth:2,agua:1,ammoBox:1})
 return result
}
export function give(game,b){
 const {p,taken}=game.s,c=b.contents
 if(taken[b.id])return
 taken[b.id]=true
 if(c.key){
  if(!p.keys.includes(c.key))p.keys.push(c.key)
  game.note(b.name)
 }else if(c.axe){
  p.axe=true;p.wear=0
  if(!game.hand.reload&&!game.hand.attack)p.weapon='axe'
  game.note('Топор · рубит дерево и сбивает замки')
 }else{
  for(const [id,n] of Object.entries(c))p[id]+=n
  game.note(Object.entries(c).map(([id,n])=>labels[id]+' +'+n).join(' · '))
 }
}

export function handsBusy({hand:h,s}){
 return !!(s?.grapple||h.reload||h.attack||h.shove||['heal','eat','drink','pry','throw','switch'].includes(h.contact?.kind))
}
export function reason(game,id){
 const r=recipes.find(t=>t.id===id),{p,walk,end}=game.s
 if(!r||walk||end)return 'Недоступно'
 if(handsBusy(game))return 'Руки заняты'
 if(['pry','club','shotgun','wrap','stock','armor'].includes(id)&&p[id])return 'Уже есть'
 if(id==='decoy'&&p.decoys>=6)return 'Приманок хватает'
 if(id==='sharpen'&&!p.axe)return 'Сначала найди топор'
 if(id==='sharpen'&&p.wear<.001)return 'Лезвие острое'
 if(id==='rebind'&&!p.club)return 'Нет дубинки'
 if(id==='rebind'&&p.clubWear<.001)return 'Дубинка цела'
 if(id==='straighten'&&!p.pry)return 'Нет ломика'
 if(id==='straighten'&&p.pryUses>=14)return 'Ломик цел'
 if(id==='patch'&&!p.armor)return 'Нет нагрудника'
 if(id==='patch'&&p.armor>=3)return 'Нагрудник цел'
 if(r.place&&game.built.length>=96)return 'Нет места для новых построек'
 const short=Object.entries(r.cost).filter(([k,n])=>(Number(p[k])||0)<n)
 return short.map(([k,n])=>labels[k]+' −'+(n-(Number(p[k])||0))).join(' · ')
}
export function craft(game,id){
 if(game.build)return false
 const failure=reason(game,id)
 if(failure){game.note(failure);return false}
 const r=recipes.find(t=>t.id===id),{p}=game.s
 if(r.place){game.build=id;game.rotation=0;return true}
 const before=p.weapon
 for(const [k,n] of Object.entries(r.cost)){
  if(typeof p[k]==='boolean')p[k]=false
  else p[k]-=n
 }
 for(const [k,n] of Object.entries(r.gain||{}))p[k]=(p[k]||0)+n
 switch(id){
 case 'sharpen':p.wear=0;break
 case 'club':p.club=true;p.clubWear=0;p.weapon='club';break
 case 'pry':case 'straighten':p.pry=true;p.pryUses=14;break
 case 'rebind':p.clubWear=0;break
 case 'stock':case 'wrap':p[id]=true;break
 case 'shotgun':
  p.shotgun=true;p.weapon='shotgun'
  p.loaded=Math.min(2,p.shells);p.shells-=p.loaded
  break
 case 'armor':case 'patch':p.armor=3;break
 case 'stripClub':p.clubWear=0;if(p.weapon==='club')p.weapon=p.axe?'axe':'gun';break
 case 'stripPry':p.pryUses=0;break
 case 'stripGun':
  p.shells+=p.loaded;p.loaded=0
  if(p.weapon==='shotgun')p.weapon='gun'
  break
 }
 if(before!==p.weapon)Object.assign(game.hand,{guard:0,parry:0,riposte:0,aim:0})
 const quiet=id==='bandage'||id==='wrap'
 game.touch('craft')
 game.sound(quiet?'pickup':'metal',null,.74)
 game.noise(p,quiet?2:12)
 const gain=r.gain&&Object.entries(r.gain).map(([k,n])=>labels[k]+' +'+n).join(' · ')
 game.note(gain||({sharpen:'Топор заточен',straighten:'Ломик выправлен',rebind:'Дубинка починена',patch:'Нагрудник восстановлен'})[id]||r.name+' · готово')
 return true
}

const span=2.2,spin=Math.PI/12
function piece(id,kind,x,z,y,yaw,support=null){
 const floor=kind==='floor',h=floor?.14:2.12,max=floor?125:185
 return box(x,z,span,floor?span:.15,yaw,
  {id,kind,h,y,lo:y-.03,hi:y+h,pass:floor,hp:max,max,support,material:'wood'})
}
function install(game,b){
 b.built=true
 game.built.push(b)
 game.layout.parts.push(b)
 game.layout.space.add(b)
}
export function restore(game,records){
 if(!Array.isArray(records)||records.length>96)throw Error('buildings')
 for(const a of records){
  const {kind,x,z,y,yaw,support}=a
  if(!['wall','floor'].includes(kind)||![x,z,y,yaw].every(Number.isFinite)||
    !dryLand(x,z)||Math.abs(y-height(x,z))>1||
    support!=null&&(!game.built.some(b=>b.id===support&&b.kind==='floor')||kind!=='wall'))throw Error('building')
  install(game,piece('build'+game.built.length,kind,x,z,y,yaw,support))
 }
}
function surface(x,z){
 return Math.abs(z)<174&&Math.abs(x-roadX(z))<width(z)*.5?roadY(x,z):height(x,z)+.065
}
// Snap a floor to an adjacent floor. Walls can sit flush on any of the four
// edges. Deliberate rotation overrides automatic alignment.
function align(game,q,yaw){
 let best=game.build==='wall'?1.06:.88,snap=null
 if(game.rotation)return null
 for(const b of game.built){
  if(b.broken)continue
  if(b.kind==='wall'){
   if(game.build==='wall'&&Math.abs(Math.sin(b.yaw-yaw))<.3){
    for(const sign of [-1,1]){
     const pos=at(b,sign*span,0),delta=dist(q,pos)
     if(delta<best){best=delta;snap={...pos,yaw:b.yaw}}
    }
   }
   continue
  }
  const wall=game.build==='wall',radius=wall?(span-.15)/2:span
  for(const [u,v] of [[0,1],[0,-1],[1,0],[-1,0]]){
   const pos=at(b,u*radius,v*radius),delta=dist(q,pos)+dist(game.s.p,pos)*.001
   if(delta<best){
    best=delta
    snap={...pos,yaw:b.yaw+(wall&&u?Math.PI/2:0),y:wall?b.hi:b.y,support:wall?b.id:null}
   }
  }
 }
 return snap
}
export function preview(game){
 if(!game.build)return null
 const {p}=game.s,wall=game.build==='wall'
 const range=clamp(2.5+p.pitch*1.28,wall?1.2:1.65,3)
 const q={x:p.x-range*Math.sin(p.yaw),z:p.z-range*Math.cos(p.yaw)}
 const yaw=Math.round(p.yaw/spin)*spin+game.rotation*spin
 const snap=align(game,q,yaw)
 const b=piece('build'+game.built.length,game.build,snap?.x??q.x,snap?.z??q.z,0,snap?.yaw??yaw,snap?.support)
 const corners=[[1,1],[-1,1],[-1,-1],[1,-1],[0,0]].map(([a,z])=>at(b,b.w*a/2,b.d*z/2))
 const elevations=corners.map(o=>surface(o.x,o.z))
 const high=Math.max(...elevations),low=Math.min(...elevations)
 b.y=snap?.y??(wall?low-.025:high-.042)
 b.lo=b.y-.03;b.hi=b.y+b.h
 const fail=msg=>({...b,valid:false,reason:msg})
 if(corners.some(o=>!dryLand(o.x,o.z)))return fail('Вне сухого участка')
 if(!b.support&&(high-low>(wall?.39:.24)||high>b.hi-.015||b.y-low>.28))return fail('Слишком большой уклон')
 const s=game.layout.space,d=dist(p,b)
 if(d>3.72||s.ray(p,(b.x-p.x)/d,(b.z-p.z)/d,d,height(p.x,p.z)+1.02))return fail('Нет доступа')
 if(overlap(b,p.x,p.z,.4)||game.s.infected.some(a=>a.hp>0&&overlap(b,a.x,a.z,.36)))return fail('Место занято')
 for(const other of s.near(b.x,b.z,b.r+2)){
  if(other.id===b.support)continue
  if(other.hinge&&overlap(b,other.hinge.x,other.hinge.z,other.w+.22))return fail('Оставь место для створки')
  if(other.support&&b.support===other.support&&Math.abs(Math.sin(b.yaw-other.yaw))>.99)continue
  if(intersects(b,other,other.kind==='wall'||other.kind==='floor'?0:.035))return fail('Мешает преграда')
 }
 if([...items,...game.loot].some(a=>!game.s.taken[a.id]&&overlap(b,a.x,a.z,.39)))return fail('Здесь остались вещи')
 const failure=reason(game,b.kind)
 return {...b,valid:!failure,reason:failure}
}
export function place(game){
 const b=preview(game)
 if(!b?.valid){if(b)game.note(b.reason);return false}
 const r=recipes.find(t=>t.id===b.kind)
 for(const [k,n] of Object.entries(r.cost))game.s.p[k]-=n
 install(game,b)
 game.build=null
 game.touch('brace',b)
 game.sound('wood',b)
 game.noise(b,28,9)
 game.note(r.name+' · готово')
 return true
}
export function floorY(game,x,z){
 for(const b of game.built){
  if(b.broken||b.kind!=='floor'||Math.abs(b.x-x)>b.r||Math.abs(b.z-z)>b.r)continue
  const [u,v]=local(b,x,z)
  if(Math.max(Math.abs(u),Math.abs(v))<=span/2+.001)return b.hi
 }
 return null
}
