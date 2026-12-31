import {box,local,overlap,intersects,at,dist,clamp} from './physics.js'
import {height,roadX,waterY} from './terrain.js'
import {width,roadY} from './street.js'
import {items} from './layout.js'

export const labels={
 planks:'Доски',scrap:'Металл',cloth:'Ткань',meds:'Бинты',rations:'Еда',agua:'Вода',
 reserve:'Патроны',axe:'Топор',pry:'Ломик',club:'Дубинка'
}
export const recipes=[
 {id:'pry',name:'Ломик',description:'Отжимает замки тише топора. Применяй у запертой калитки.',cost:{scrap:2,cloth:1}},
 {id:'club',name:'Окованная дубинка',description:'Быстрые удары отбрасывают заражённых. Достаёт дальше топора.',cost:{planks:1,scrap:1,cloth:1}},
 {id:'bandage',name:'Бинт',description:'Останавливает кровотечение. Хранится в аптечке.',cost:{cloth:2}},
 {id:'wall',name:'Стена',description:'Закрывает проход. Заражённые могут её проломить.',cost:{planks:3,scrap:1},place:true},
 {id:'floor',name:'Настил',description:'Сухой пол для отдыха. На нём быстрее возвращаются силы.',cost:{planks:2},place:true},
 {id:'sharpen',name:'Заточка топора',description:'Возвращает лезвию остроту и силу удара.',cost:{scrap:1}}
]
const kit={
 home: ['axe','Топор на верстаке',{axe:1}],
 mill: ['crate','Ящик мастерской',{scrap:4,cloth:2,reserve:2}],
 garden: ['ration','Корзина из сада',{rations:3,agua:1}],
 pine: ['bag','Походная сумка',{meds:2,reserve:3,cloth:1}],
 well: ['water','Запечатанные бутылки',{agua:3,rations:1}],
 shed: ['crate','Запас из сарая',{scrap:3,planks:3,reserve:2}]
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
   ['home','garden','well'].includes(key)?{cloth:2,scrap:1}:{rations:1,agua:1,cloth:1})
 }
 const roadside=z=>({x:-2.32,z,y:height(-2.32,z)+.13})
 add('repairTin',roadside(9.2),'scrap','Банка с крепежом',{scrap:3})
 add('repairWood',roadside(10.3),'timber','Обрезки досок',{planks:3})
 add('repairBag',roadside(11.9),'bag','Ветошь и фляга',{cloth:2,agua:1})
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

export function reason(game,id){
 const r=recipes.find(t=>t.id===id),{p,walk,end}=game.s
 if(!r||walk||end)return 'Недоступно'
 if(game.hand.reload||game.hand.contact?.kind==='heal')return 'Руки заняты'
 if(id==='pry'&&p.pry||id==='club'&&p.club)return 'Уже есть'
 if(id==='sharpen'&&!p.axe)return 'Сначала найди топор'
 if(id==='sharpen'&&p.wear<.001)return 'Лезвие острое'
 if(r.place&&game.built.length>=96)return 'Нет места для новых построек'
 const short=Object.entries(r.cost).filter(([k,n])=>p[k]<n)
 return short.map(([k,n])=>labels[k]+' −'+(n-p[k])).join(' · ')
}
export function craft(game,id){
 const failure=reason(game,id)
 if(failure){game.note(failure);return false}
 const r=recipes.find(t=>t.id===id),{p}=game.s,h=game.hand
 if(r.place){game.build=id;game.rotation=0;return true}
 for(const [k,n] of Object.entries(r.cost))p[k]-=n
 if(id==='bandage')p.meds++
 if(id==='sharpen')p.wear=0
 if(id==='pry'){p.pry=true;p.pryUses=14}
 if(id==='club'){
  p.club=true;p.clubWear=0
  if(!h.attack&&!h.reload)p.weapon='club'
 }
 game.touch('craft')
 game.sound(id==='bandage'?'pickup':'metal',null,.74)
 game.noise(p,id==='bandage'?2:12)
 game.note(id==='sharpen'?'Топор заточен':r.name+' · готово')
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
    x< -115||x>123||z< -127||z>114||Math.abs(y-height(x,z))>1||
    support!=null&&(!game.built.some(b=>b.id===support&&b.kind==='floor')||kind!=='wall'))throw Error('building')
  install(game,piece('build'+game.built.length,kind,x,z,y,yaw,support))
 }
}
function surface(x,z){
 return Math.abs(x-roadX(z))<width(z)*.5?roadY(x,z):height(x,z)+.065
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
 if(corners.some(o=>o.x< -115||o.x>123||o.z< -127||o.z>114)||low<waterY+.12)return fail('Вне сухого участка')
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
