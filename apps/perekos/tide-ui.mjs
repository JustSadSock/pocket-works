import {flow} from './confluence.mjs'
import {render,previewFrame,sealArt,playerName,paintPortrait,colors,names,titles,labels,meanings,schoolNotes} from './tide-art.mjs'

const $=id=>document.getElementById(id)
const el=(tag,style='',text='')=>{
 const node=document.createElement(tag)
 if(style)node.className=style
 if(text)node.textContent=text
 return node
}
function text(node,value){if(node.textContent!==String(value))node.textContent=value}
function art(size=160){
 const canvas=el('canvas','seal')
 canvas.width=canvas.height=size;canvas.setAttribute('aria-hidden','true')
 return canvas
}
const title=sp=>sp.title||(sp.f?titles[sp.f]:names[sp.k])
const seconds=t=>Math.ceil(Math.max(0,t)/60)
const three=fn=>[0,1,2].map(fn)
const skills=three(i=>{
 const key=el('button','skill'),icon=art(),label=el('span'),count=el('b'),cool=el('i')
 key.dataset.index=i
 key.append(icon,cool,count,label,el('kbd','',i+1))
 $('spells').append(key)
 return {key,icon,label,count,cool}
})
const previews=three(i=>{
 const card=el('button','option'),film=el('canvas','film'),icon=art()
 const name=el('strong'),note=el('span'),caption=el('div')
 film.width=354;film.height=627;film.setAttribute('aria-hidden','true')
 card.dataset.index=i;caption.append(icon,name,note)
 card.append(film,caption);$('choices').append(card)
 return {card,film,icon,name,note}
})
const markers=flow.stages.map((_,i)=>{
 const mark=el('i',[0,2,4].includes(i)?'major':'')
 $('draft').querySelector('.steps').append(mark)
 return mark
})
const health=[...document.querySelectorAll('.health')].map(node=>({
 portrait:node.querySelector('canvas'),name:node.querySelector('span'),hp:node.querySelector('b'),
 bar:node.querySelector('i'),guard:node.querySelector('em')
}))
const stick=$('stick').querySelector('i'),line=document.querySelector('.timeline i'),time=document.querySelector('#hud time')
const stage=$('battle'),draft=$('draft'),pause=$('pause')
function draftLayout(ui){
 const {w,me,slot,choices}=ui,spells=w.actors[me].spells
 const unlock=!ui.training&&[0,2,4].includes(w.stage)
 text($('question'),!w.stage?'Выбери стихию':unlock?'Новое заклинание':'Эволюция')
 markers.forEach((el,i)=>el.dataset.step=i===w.stage?'now':i<w.stage?'done':'')
 choices.forEach(({sp,mod,element,upgrade},i)=>{
  const {name,note,card,icon}=previews[i],j=flow.mods.indexOf(mod),base=element||!w.stage
  if(sp.trait){
   const action={feed:'Держи и дави',bind:'Лови и отпусти',link:'Прегради путь'}
   const rank={feed:'Больше силы',bind:'Шире дуга',link:'Крепче стена'}
   text(name,element?names[sp.k]:sp.title)
   text(note,upgrade?rank[sp.trait]:element?sp.title:action[sp.trait])
  }else{
   text(name,mod?labels[j]:base?names[sp.k]:titles[sp.f])
   text(note,mod?meanings[j]:base?schoolNotes[sp.k]:names[sp.k])
  }
  card.style.setProperty('--hue',colors[sp.k]);sealArt(icon,sp,mod)
 })
 const target=$('target')
 target.replaceChildren()
 if(ui.training)target.append(el('p','','Одна искра · выбери её судьбу'))
 else if(w.stage===0)target.append(el('p','','Коснись заклинания, чтобы начать'))
 else if(unlock)target.append(el('p','','Выбери '+(w.stage===2?'вторую':'третью')+' печать'))
 else if(spells.length===1)target.append(el('p','','Усиль заклинание «'+title(spells[0])+'»'))
 else{
  target.append(el('p','','Что усилить?'))
  spells.forEach((sp,i)=>{
   const key=el('button'),icon=art()
   key.dataset.index=i;key.setAttribute('aria-pressed',String(i===slot))
   sealArt(icon,sp);key.append(icon,el('span','',title(sp)));target.append(key)
  })
 }
}
function showDraft(ui){
 const {w,me,choices,pending}=ui,wait=w.picked[me]
 if(choices!==draft.last){draftLayout(ui);draft.last=choices}
 $('choices').hidden=wait
 $('target').hidden=wait
 if(wait)text($('question'),'Друг выбирает…')
 $('deadline').hidden=!ui.online
 if(ui.online)text($('deadline'),ui.left+' с')
 if(wait)return
 previews.forEach(({card,film},i)=>{
  if(card.picked!==pending){
   card.picked=pending;card.classList.toggle('picked',pending===i)
   card.disabled=pending>=0&&pending!==i
  }
  previewFrame(film,ui.previews[i],ui.clock)
 })
}
function fight(ui){
 const {w,me,held,move,online}=ui,actor=w.actors[me]
 health.forEach(({portrait,name,hp,bar,guard},i)=>{
  const id=i?1-me:me,a=w.actors[id]
  text(name,playerName(id,online));text(hp,Math.ceil(a.hp));paintPortrait(portrait,id)
  bar.style.transform='scaleX('+Math.max(0,a.hp/100)+')'
  bar.parentNode.style.setProperty('--chip',Math.max(a.hp,a.chip||0)/100)
  hp.style.color=a.chipAge<7&&a.chip>a.hp?'#fff5d5':''
  guard.style.transform='scaleX('+Math.min(1,a.shield/12)+')'
 })
 const t=seconds(flow.duration-w.ticks),lo=ui.training?w.ticks-w.lab.t:flow.stages[w.stage-1],hi=flow.stages[w.stage]??flow.duration
 text(time,Math.floor(t/60)+':'+String(t%60).padStart(2,'0'))
 line.style.transform='scaleX('+((w.ticks-lo)/(hi-lo))+')'
 stick.style.transform='translate('+move.x*68+'%,'+move.y*68+'%)'
 skills.forEach(({icon,label,key,cool,count},i)=>{
  const sp=actor.spells[i]
  if(!sp){
   key.disabled=true
   text(count,seconds(flow.stages[i*2]-w.ticks)+' с')
   const hint='До новой печати '+count.textContent
   if(key.title!==hint){key.title=hint;key.setAttribute('aria-label',hint)}
   return
  }
  key.disabled=false;key.classList.toggle('held',held?.slot===i)
  sealArt(icon,sp)
  const rest=actor.cool[i]/flow.cooldown(sp)
  cool.style.setProperty('--turn',rest.toFixed(3)+'turn')
  text(count,actor.cool[i]>60?seconds(actor.cool[i]):'')
  text(label,title(sp))
  if(key.title!==label.textContent){key.title=label.textContent;key.setAttribute('aria-label',key.title)}
 })
}
function overlay(ui){
 const {w,online,me,sound}=ui,end=w.phase==='result',mine=w.actors[me]
 const stamp=[w.seed,w.stage,w.phase,online,sound,ui.rematch,ui.abandoned].join('/')
 if(pause.stamp!==stamp){
  pause.stamp=stamp
  text($('headline'),end?w.champion===null?'Ничья':w.champion===me?'Победа':'Поражение':online?'Дуэль в сети':'Пауза')
  $('resume').hidden=end
  $('winner').hidden=!end
  $('pause-audio').hidden=end
  $('replay').hidden=!end||online&&!ui.rematch
  text($('replay'),ui.training?'Сыграть самому':online?'Реванш':'Сыграть ещё')
  text($('pause-audio'),sound?'Звук включён':'Звук выключен')
  text($('summary'),end?ui.abandoned?'Соперник покинул дуэль':('Вы  '+Math.ceil(mine.hp)+'   ·   '+(online?'Друг':'Заря')+'  '+Math.ceil(w.actors[1-me].hp)):
    online?'Пока меню открыто, бой продолжается.':w.phase==='pick'?'Выбери один из трёх вариантов.':'Потяни печать, чтобы направить удар.')
  $('loadout').replaceChildren(...mine.spells.map(sp=>{
   const canvas=art()
   sealArt(canvas,sp);canvas.title=title(sp)
   return canvas
  }))
 }
 if(end)paintPortrait($('winner'),w.champion??me,true)
}
export function present(ctx,ui){
 const {w,paused,online}=ui,end=w.phase==='result',pick=w.phase==='pick'
 const showSheet=end||paused
 const enteringFight=stage.hidden&&!pick
 stage.hidden=pick
 draft.hidden=!pick
 stage.inert=showSheet
 draft.inert=showSheet
 if(enteringFight&&!showSheet)ctx.canvas.focus({preventScroll:true})
 if(!pick){render(ctx,ui);fight(ui)}
 else if(!paused)showDraft(ui)
 if(showSheet)overlay(ui)
 if(pause.hidden===showSheet){
  pause.hidden=!showSheet
  if(showSheet)(end?$('replay').hidden?$('to-menu'):$('replay'):$('resume')).focus({preventScroll:true})
 }
 $('network').hidden=!(online&&!end&&(ui.stale||ui.disconnected))
 if(!$('network').hidden)text($('network'),ui.disconnected?'Восстанавливаем связь…':'Ждём подключения…')
}
