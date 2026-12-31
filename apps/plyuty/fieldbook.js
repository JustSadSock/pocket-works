import {recipes,labels,groups,handsBusy} from './crafting.js'
import * as threats from './enemies.js'
import {yards} from './layout.js'

// Ink diagrams for the field notebook, in local paper coordinates.
const outlines={
 pry:'M17 65L84 17Q93 9 104 16L116 26 111 30 98 22Q94 20 89 25L23 72 10 74 15 68 M21 66L90 17 M103 20L98 25',
 club:'M13 64L61 34 77 20 105 8 118 27 95 46 72 47 21 74Z M20 61L28 69M25 57L34 65 M30 55L39 62 M35 52L43 59 M40 48L48 56 M65 31L76 47M71 26L84 47 M91 15L106 36 M96 12L111 33 M73 31L75 31 M98 25L99 25 M95 45L106 50 103 39 M77 20L75 10 85 16',
 bandage:'M15 42Q17 26 42 25L94 16Q110 15 112 33L109 55Q108 62 98 63L43 71Q13 73 15 42ZM42 26C70 24 79 66 44 70M32 26Q7 53 39 68M42 34C24 34 25 61 43 60C62 60 60 36 42 34 M43 41C33 42 34 54 43 54C52 54 52 42 43 41M53 25Q77 45 57 68M69 32L107 26M76 40L110 34M78 49L103 45M78 56L106 52',
 wall:'M19 13L107 7 109 65 20 73Z M24 14L24 72M31 13L32 72M44 12L45 71 M57 10L58 69 M70 10L71 68M83 10L84 67M97 9L98 65 M17 21L110 14 M17 27L110 20 M18 60L111 53 M17 66L110 59 M31 59L88 23M43 57L97 21 M13 75L117 65',
 floor:'M8 49L56 17 125 33 75 67Z M8 49L9 55 75 74 125 40 125 33 M75 67L75 73 M19 52L66 19 M30 54L77 22 M40 57L88 25 M51 60L99 27 M63 64L110 30 M29 44L32 44M47 49L49 49 M71 56L74 56',
 axe:'M15 69L85 19 92 26 24 76Z M63 24L83 11 93 24 Q97 33 113 31 Q114 46 99 54 Q90 36 71 36Z M108 32Q107 43 96 49 M35 63L69 55 76 61 43 72 35 69Z M43 72L42 79 75 69 76 61M42 66L62 61',
 pack:'M29 53L29 17Q33 11 55 11L84 12Q98 12 99 25L101 61 89 74 40 74 30 65Z M48 12L50 6 77 6 81 12 M29 19Q57 43 99 22M39 31L40 63 90 63 89 31M44 37L84 37 85 57 43 57Z M46 13L46 31 54 31 54 13M78 13L78 31 85 31 85 13M31 38L19 34 17 63 31 65 M99 34L111 30 115 59 100 62M62 41V52M56 46H69',
 shotgun:'M6 58L29 48 39 48 54 38 62 34 122 9 126 16 88 32 86 37 62 47 57 46 53 51 40 57 37 56 17 77 12 75Z M10 57L17 73 M58 42L124 13 M63 35L67 44 M45 45L48 53 M41 54L49 48 M50 53Q67 59 65 47 M57 50L58 53 M27 54L34 53 M31 58L23 65 M88 32L68 40 M117 11L116 8 120 7 121 10',
 stock:'M16 31L75 25 83 20 109 18 116 24 115 41 100 43 93 39 83 43 76 43 74 38 41 43 23 66 17 67Z M20 31L22 65 M29 34L64 31 62 37 38 39 29 49Z M68 27L70 40 M75 26L79 41 M84 25L88 41 M89 22L94 38 M104 21L105 40 M109 24L110 35 M97 29L100 28',
 wrap:'M21 60L86 21 93 28 26 70Z M27 56L31 65 M33 53L37 62 M39 49L44 59 M45 45L50 55 M51 41L55 52 M57 39L62 48 M64 35L68 44 M69 31L74 41 M74 28L79 38 M31 67Q40 55 55 63T92 64L91 72Q77 79 56 71T32 74Z M69 22Q56 -4 44 14Q31 36 57 39M65 24Q55 6 48 16T55 32 M101 44Q88 32 102 20Q122 8 123 34T101 44Z M107 20Q95 32 112 46 M116 22Q105 31 118 39',
 armor:'M43 6L56 8Q62 22 77 8L91 7Q88 29 101 32L101 64 92 73 43 76 31 68 31 34Q46 31 43 6Z M46 16L56 20 63 27 72 26 81 17 89 15 M37 39L94 35 95 66 40 69Z M41 43L90 40M43 48L90 45 M55 43L56 66M76 40L78 66 M43 56L89 53 M44 62L89 59 M46 10L51 12M82 11L88 10 M34 51L37 52 M97 54L100 52',
 decoy:'M38 24C38 13 88 10 89 22L94 63C95 74 43 82 42 68Z M38 24C38 34 89 30 89 21 M42 24C41 16 84 16 84 22 M39 31Q56 37 89 27 M40 39Q65 42 90 35M42 62Q64 67 93 56 M43 67Q66 71 94 61 M49 43L50 57M54 43L55 60 M49 19L51 6 58 8 56 17 M66 16L69 5 81 8 78 17 M27 29Q16 43 29 54 M21 22Q3 46 24 64 M101 26Q112 37 104 46M108 21Q124 36 111 54',
 pistolAmmo:'M23 36L74 23 107 36 51 53Z M23 36L23 63 52 77 107 59 107 36M51 52L52 77M26 43L47 54 M56 58L101 44 M56 65L80 57 M27 53L43 60 M31 33L31 19Q35 6 40 16L41 31 M31 21L40 19 M47 29L47 14Q51 3 56 12L57 28 M47 16L56 15 M63 26L63 10Q68 0 72 10L73 24 M63 15L72 13 M71 39L84 35 M83 65L82 44 51 29 M89 64L88 42 58 28',
 buckshot:'M50 64L31 22C29 15 53 5 56 11L76 53 M31 22C36 28 58 17 56 11 M45 55Q60 55 72 44 M49 64C56 70 78 58 76 53L78 57Q74 68 51 68Z M35 27L46 51 M41 27L51 48 M84 69L86 29C86 23 111 24 111 31L110 70 M86 29C86 36 111 37 111 31 M84 58Q96 63 110 60 M84 69Q96 74 110 70 L110 74Q99 78 84 72Z M89 36L88 56 M93 36L92 57 M108 38L107 55',
 parts:'M14 32L82 15 119 31 52 52Z M14 32L14 55 52 75 119 54 119 31 M52 52L52 75 M14 38L52 58 119 37 M37 44L37 54 29 51 29 40 M71 46L70 56 62 59 62 50 M105 36L105 46 96 48 96 38 M52 34L52 23 78 16 78 28 M56 32L56 27 74 22 74 27 M83 51L87 54M88 49L92 52M93 48L97 51'
}
function sketch(id){
 const path=outlines[id]
 return '<svg class="etch" viewBox="0 0 134 84" aria-hidden="true" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.35"><path opacity=".35" stroke-width=".6" d="M0 8H18M8 1V15 M116 75H134M126 68V83 M8 77H44 M92 7H124"/><path d="'+path+'"/><path opacity=".32" stroke-width=".8" transform="translate(.9 -.6)" d="'+path+'"/></svg>'
}
const button=(action,label,cl='',off=false)=>'<button class="'+cl+'" data-action="'+action+'"'+
 (off?' disabled':'')+(cl==='marked'||cl==='ink'?' aria-current="true"':'')+'>'+label+'</button>'
const count=(p,k)=>Number(p[k])||0
const stats=(p,list)=>list.map(k=>'<span>'+labels[k]+' <strong>'+count(p,k)+'</strong></span>').join('')

// Search only what is actually left in the current game. No HUD markers.
function trail(game,missing){
 const {p,taken}=game.s
 let nearest,distance=Infinity
 for(const drop of game.loot){
  if(taken[drop.id]||!missing.some(k=>drop.contents[k]))continue
  const d=Math.hypot(drop.x-p.x,drop.z-p.z)
  if(d<distance){distance=d;nearest=drop}
 }
 if(!nearest)return ''
 const direction=['С','СВ','В','ЮВ','Ю','ЮЗ','З','СЗ'][Math.round(Math.atan2(nearest.x-p.x,p.z-nearest.z)*4/Math.PI+8)%8]
 return nearest.name+' · '+direction+' '+Math.max(1,Math.round(distance))+' м'
}
// Flag the trade-off before the player commits any resources. Suggestions
// are based on current stock, not on a fixed list of crafting combinations.
function marginNote(game,r,missing,problem){
 const p=game.s.p
 if(missing.length&&problem.includes('−')){
  const recycle=recipes.find(t=>t.group==='salvage'&&!game.reason(t.id)&&missing.some(k=>t.gain[k]))
  if(recycle)return 'Часть материалов можно вернуть. См. «Разбор» → «'+recycle.name+'».'
 }
 if(problem||r.group==='salvage')return ''
 const other=recipes.find(t=>t!==r&&!game.reason(t.id)&&Object.keys(t.cost).some(k=>r.cost[k]&&p[k]-r.cost[k]<t.cost[k]))
 return other?'Придётся отложить «'+other.name+'».':''
}
function recipeHint(game,r,problem,missing,touch){
 const p=game.s.p
 if(problem.includes('−'))return trail(game,missing)
 if(r.place)return 'Установи в подходящем месте'
 if(r.group==='salvage'){
  if(problem)return ''
  return 'Вернёшь '+Object.entries(r.gain).map(([k,n])=>labels[k].toLowerCase()+' × '+n).join(', ')
 }
 switch(r.id){
 case 'shotgun':return 'Дробь в запасе · '+p.shells
 case 'decoy':return 'Есть '+p.decoys+' / 6'+(touch?'':' · бросить G')
 case 'patch':return 'Защита · '+p.armor+' / 3'
 case 'straighten':return 'Прочность · '+p.pryUses+' / 14'
 case 'rebind':return p.club?'Прочность · '+condition(p.clubWear):''
 case 'sharpen':return p.axe?'Острота · '+condition(p.wear):''
 default:return ''
 }
}
function craftAction(r,problem,feedback){
 const salvage=r.group==='salvage'
 if(problem){
  const shortage=salvage?'Нет в рюкзаке':'Нужны материалы'
  return button('make',feedback||(problem.includes('−')?shortage:problem),'execute',true)
 }
 if(salvage){
  return '<details class="dismantle"><summary><span>Разобрать</span><span>Отмена</span></summary>'+
   button('make','Подтвердить','execute')+'</details>'
 }
 return button('make',r.verb||(r.place?'Выбрать место':'Сделать'),'execute')
}
function workshop(game,selected,feedback,touch){
 const p=game.s.p,r=recipes.find(t=>t.id===selected)||recipes[0],problem=game.reason(r.id)
 const tabs=Object.entries(groups).map(([group,name])=>{
  if(group===r.group)return '<span aria-current="page">'+name+'</span>'
  const set=recipes.filter(t=>t.group===group),next=set.find(t=>!game.reason(t.id))||set[0]
  return button('select-'+next.id,name)
 }).join('')
 const list=recipes.filter(t=>t.group===r.group).map(t=>{
  const check=!game.reason(t.id)?'<i aria-label="Доступно">✓</i>':''
  return button('select-'+t.id,t.name+check,t.id===r.id?'marked':'')
 }).join('')
 const missing=[]
 const needs=Object.entries(r.cost).map(([k,n])=>{
  const have=count(p,k)
  if(have<n)missing.push(k)
  return '<span class="'+(have<n?'lack':'')+'">'+labels[k]+' <strong>'+have+'/'+n+'</strong></span>'
 }).join('')
 const hint=recipeHint(game,r,problem,missing,touch)
 const note=marginNote(game,r,missing,problem)
 const commit=craftAction(r,problem,feedback)
 const sound=r.place?'На месте':['bandage','wrap'].includes(r.id)?'Тихо':'Шумно'
 return '<div class="categories">'+tabs+'</div><div class="leaves">'+
  '<section class="index"><div class="ledger">'+stats(p,['planks','scrap','cloth','parts','ammoBox'])+'</div>'+list+(note?'<aside>'+note+'</aside>':'')+'</section>'+
  '<section class="blueprint"><div class="plate">'+sketch(r.sketch||r.id)+'<em>№ '+String(recipes.indexOf(r)+1).padStart(2,'0')+'<br>'+sound+'</em></div>'+
  '<h3>'+r.name+'</h3><p>'+r.description+'</p><div class="ingredients">'+needs+'</div><small>'+hint+'</small>'+
  commit+'</section></div>'
}
function condition(wear){return Math.round(100*(1-wear))+'%'}
function pack(game){
 const p=game.s.p,busy=handsBusy(game),keys=p.keys.map(k=>yards[k]?.name).filter(Boolean).join(', ')
 const row=(weapon,name,detail)=>'<div class="arm'+(p.weapon===weapon?' marked':'')+'">'+name+'<strong>'+detail+'</strong></div>'
 return '<div class="leaves"><section>'+sketch('pack')+
  row('gun','Пистолет'+(p.stock?' с упором':''),p.ammo+' / '+p.reserve)+
  row('shotgun',p.shotgun?'Двустволка':'Дробь',p.shotgun?p.loaded+' / '+p.shells:p.shells)+
  (p.axe?row('axe','Топор',condition(p.wear)):'')+(p.club?row('club','Дубинка',condition(p.clubWear)):'')+
  (p.pry?row('pry','Ломик',p.pryUses+' / 14'):'')+
  '<p>'+[p.wrap?'Оплётка':null,'Броня '+p.armor+'/3','Приманки '+p.decoys,p.bottle?'Бутылка':null].filter(Boolean).join(' · ')+'</p>'+
  ((p.axe||p.club||p.shotgun)?button('equip','Сменить оружие','execute',busy):'')+'</section>'+
  '<section><div class="ledger">'+stats(p,['planks','scrap','cloth','parts','ammoBox'])+'</div>'+
  '<p>'+[p.bleed?'Кровотечение':p.health<.98?'Ранен':'Без ран',p.food<.3?'Голоден':p.food<.65?'Хочется есть':'Сыт',p.water<.33?'Жажда':p.water<.7?'Хочется пить':'Воды хватает'].join(' · ')+'</p>'+
  button('dress','Перевязать <i>'+p.meds+'</i>','',busy||!p.meds||(!p.bleed&&p.health>=.99))+
  button('eat','Поесть <i>'+p.rations+'</i>','',busy||!p.rations||p.food>=.99)+
  button('drink','Выпить воды <i>'+p.agua+'</i>','',busy||!p.agua||p.water>=.99)+
  (busy?'<p class="lack">Руки заняты. Закрой блокнот, чтобы закончить действие.</p>':'')+
  '<p>Ключи · '+(keys||'нет')+'</p></section></div>'
}

// Colored pencil singles out the visible identifying detail at street distance.
const portraits={
 drifter:['#a04822','M17 46L25 42 33 58 39 43 47 46 55 52 57 66H7L9 52Z','M25 44L35 59 39 45M32 53L31 66 M14 49L19 52 19 65 M48 49L45 54 44 65 M26 19L30 17M38 27L43 22'],
 runner:['#f7e9bd','M9 53L24 43 26 46 9 58Z M12 59L26 49 27 51 12 64Z M45 46L55 52 56 58 43 50Z','M27 44L34 53 41 42 M34 53L32 64 M12 55L15 65 M49 54L46 65 M20 16L25 11 38 12 42 17 M22 22L29 19 M39 17L43 20'],
 breaker:['#c99324','M14 21L17 18Q17 8 28 6L28 3 37 3 38 6Q48 8 48 18L52 20 50 23 15 24Z','M19 18L43 16 M24 16L23 9 M39 7L40 15 M34 6L34 16 M20 47L24 61 M41 48L39 60 M18 60L47 60 M7 54L10 49 21 45 22 42 M41 42L56 48 60 60'],
 caller:['#9d3124','M21 39L31 43 45 38 48 46 40 54 29 52 22 48Z M41 51L46 53 53 64 45 65Z','M22 42L31 49 42 45M39 49L45 47 M17 17Q15 9 26 7L39 9 46 17 M28 36Q30 27 36 34L34 40 30 40Z M10 33L4 31 M13 39L8 42 M49 37L56 35 M48 31L55 28'],
 flanker:['#696653','M15 47L12 36 15 16 25 6 38 4 49 13 53 34 47 48 39 51 42 35 45 23 37 16 27 17 20 22 22 34 28 46 30 51Z','M19 43L15 33 19 16 31 7 M45 42L50 30 47 20 M26 49L24 61 M38 51L41 64 M25 25L29 26 M36 26L39 24'],
 listener:['#4c4939','M18 22L45 18 46 26 20 30 15 35 14 29 8 27Z','M21 25L45 21 M28 14L35 12 42 16 M14 32L11 40 M10 29L7 36 M43 29L39 31 M30 45L32 56 38 45 M14 51L19 60 M50 49L47 60']
}
function portrait(id){
 const [color,patch,detail]=portraits[id]
 const base='M7 65L10 52 22 44 26 40 22 34 19 22 21 14 29 9 40 12 45 18 44 29 40 36 39 42 54 51 58 66 M22 32L30 41 38 38 M23 23L30 25 26 27 M42 22L35 24 39 26 M32 25L30 31 33 31 M29 35L36 34 M11 59L14 53 M13 61L16 54 M48 54L53 62 M49 52L54 59 M23 18L26 15 M25 19L28 16'
 return '<svg viewBox="0 0 64 70" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.35"><path d="'+base+'"/><path opacity=".36" transform="translate(1 -.8)" d="'+base+'"/><path fill="'+color+'" d="'+patch+'"/><path d="'+detail+'"/></svg>'
}
function sightings(){
 return '<div class="observations">'+Object.entries(threats.roles).map(([id,t])=>
  '<article>'+portrait(id)+'<div><h3>'+t.name+'</h3><p>'+t.tell+'</p><p>'+t.counter+'</p></div></article>').join('')+'</div>'
}
export function fieldbook(game,page,selected,feedback,touch){
 const tabs=[['pack','Рюкзак'],['work','Крафт'],['threats','Угрозы']]
 const head=tabs.map(([key,name])=>button(key,name,key===page?'ink':'')).join('')+
  button('resume',touch?'Закрыть':'Закрыть<span> · I</span>','return')
 const body=page==='work'?workshop(game,selected,feedback,touch):page==='threats'?sightings():pack(game)
 return '<div class="notebook"><header>'+head+'</header>'+body+'</div>'
}
