import {recipes,labels} from './crafting.js'
import {yards} from './layout.js'

// Ink diagrams for the field notebook, in local paper coordinates.
const outlines={
 pry:'M17 65L84 17Q93 9 104 16L116 26 111 30 98 22Q94 20 89 25L23 72 10 74 15 68 M21 66L90 17 M103 20L98 25',
 club:'M13 64L61 34 77 20 105 8 118 27 95 46 72 47 21 74Z M20 61L28 69M25 57L34 65 M30 55L39 62 M35 52L43 59 M40 48L48 56 M65 31L76 47M71 26L84 47 M91 15L106 36 M96 12L111 33 M73 31L75 31 M98 25L99 25 M95 45L106 50 103 39 M77 20L75 10 85 16',
 bandage:'M15 42Q17 26 42 25L94 16Q110 15 112 33L109 55Q108 62 98 63L43 71Q13 73 15 42ZM42 26C70 24 79 66 44 70M32 26Q7 53 39 68M42 34C24 34 25 61 43 60C62 60 60 36 42 34 M43 41C33 42 34 54 43 54C52 54 52 42 43 41M53 25Q77 45 57 68M69 32L107 26M76 40L110 34M78 49L103 45M78 56L106 52',
 wall:'M19 13L107 7 109 65 20 73Z M24 14L24 72M31 13L32 72M44 12L45 71 M57 10L58 69 M70 10L71 68M83 10L84 67M97 9L98 65 M17 21L110 14 M17 27L110 20 M18 60L111 53 M17 66L110 59 M31 59L88 23M43 57L97 21 M13 75L117 65',
 floor:'M8 49L56 17 125 33 75 67Z M8 49L9 55 75 74 125 40 125 33 M75 67L75 73 M19 52L66 19 M30 54L77 22 M40 57L88 25 M51 60L99 27 M63 64L110 30 M29 44L32 44M47 49L49 49 M71 56L74 56',
 sharpen:'M15 69L85 19 92 26 24 76Z M63 24L83 11 93 24 Q97 33 113 31 Q114 46 99 54 Q90 36 71 36Z M108 32Q107 43 96 49 M35 63L69 55 76 61 43 72 35 69Z M43 72L42 79 75 69 76 61M42 66L62 61',
 pack:'M29 53L29 17Q33 11 55 11L84 12Q98 12 99 25L101 61 89 74 40 74 30 65Z M48 12L50 6 77 6 81 12 M29 19Q57 43 99 22M39 31L40 63 90 63 89 31M44 37L84 37 85 57 43 57Z M46 13L46 31 54 31 54 13M78 13L78 31 85 31 85 13M31 38L19 34 17 63 31 65 M99 34L111 30 115 59 100 62M62 41V52M56 46H69'
}
function sketch(id){
 const path=outlines[id]
 return '<svg viewBox="0 0 134 84" aria-hidden="true" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.4"><path d="'+path+'"/><path opacity=".3" transform="translate(.9 -.6)" d="'+path+'"/></svg>'
}
const button=(action,label,cl='',off=false)=>'<button class="'+cl+'" data-action="'+action+'" '+(off?'disabled':'')+'>'+label+'</button>'
export function fieldbook(game,page,selected,feedback,touch){
 const p=game.s.p,work=page==='work'
 const close=button('resume',touch?'Закрыть':'Закрыть · I','closeBook')
 const head='<div class="folio">'+button('pack','Рюкзак',!work?'current':'')+button('work','Крафт',work?'current':'')+close+'</div>'
 const stats=['planks','scrap','cloth'].map(k=>labels[k]+' <strong>'+p[k]+'</strong>').join('　')
 const keys=p.keys.map(k=>yards[k]?.name).filter(Boolean).join(', ')
 let a,b
 if(work){
  a=recipes.map(r=>button('select-'+r.id,r.name+'<i>'+(!game.reason(r.id)?'✓':'')+'</i>',r.id===selected?'chosen':'')).join('')
  const r=recipes.find(r=>r.id===selected),problem=game.reason(selected)
  const list=Object.entries(r.cost).map(([k,n])=>'<span class="'+(p[k]<n?'missing':'')+'">'+labels[k]+' '+p[k]+'/'+n+'</span>').join(' · ')
  b=sketch(selected)+'<div class="needs">'+list+'</div><p>'+r.description+'</p>'+
    button('make',feedback||(problem&&problem.includes('−')?'Мало материалов':problem)||(r.place?'Выбрать место':'Сделать'),'gold',!!problem)
 }else{
  a=sketch('pack')+'<p>Пистолет · '+p.ammo+' / '+p.reserve+(p.axe?'<br>Топор · '+Math.round(100*(1-p.wear))+'%':'')+
    (p.club?'<br>Дубинка · '+Math.round(100*(1-p.clubWear))+'%':'')+(p.pry?'<br>Ломик · '+p.pryUses+' примен.':'')+'</p>'+
    '<div class="needs">Ключи · '+(keys||'нет')+'</div>'
  b='<p>'+[p.bleed?'Кровотечение':p.health<.98?'Ранен':'Без ран',p.food<.3?'Голоден':p.food<.65?'Хочется есть':'Сыт',p.water<.33?'Жажда':p.water<.7?'Хочется пить':'Воды хватает'].join(' · ')+'</p>'+
   button('dress','Перевязать <i>'+p.meds+'</i>','',!p.meds||(!p.bleed&&p.health>=.99))+
   button('eat','Поесть <i>'+p.rations+'</i>','',!p.rations||p.food>=.99)+
   button('drink','Выпить воды <i>'+p.agua+'</i>','',!p.agua||p.water>=.99)+
   ((p.axe||p.club)?button('equip','Сменить оружие'):'')
 }
 return head+'<div class="stock">'+stats+'</div><section class="spread"><div>'+a+'</div><div>'+b+'</div></section>'
}
