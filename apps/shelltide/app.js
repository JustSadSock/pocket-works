import {installMobileRuntime} from '../../shared/mobile-runtime.js'
import {createWorkshopMode} from '../../shared/workshop-mode.js'
import {create,step,actions,help} from './game.js'
import {makeWorld} from './world.js'
import {ports,chart} from './charts.js'
import {harbourMap} from './harbourmap.js'
import {pageTurn} from './surf.js'
import {titleBay} from './quay.js'
import {scenes,banter,voices} from './story.js'
import {sound} from './sound.js'
import {expedition} from './tideview.js'
import {guidance} from './guidance.js'
import {stamp,duetMarks} from './stamps.js'
import {controllers} from './input.js'

// Service worker registration is owned by shared/update-manager.js.
installMobileRuntime()
const ns='pocket-works:shelltide'
const workshop=createWorkshopMode({appName:'Квартирный прилив',version:'1.6.0',cachePrefix: 'shelltide-', storageNamespace: 'pocket-works:shelltide',shortcut:false,onReset(){location.reload()}})
const $=id=>document.getElementById(id)
const home=$('home')
let returnTo
const names=['Луша','Тюк'],chapters=['До первого удара','Цены плывут','Опись чужих вещей','Тёплый лёд','До востребования','Кто моргнёт первым','Между ударами','По обе стороны моря']
const intro=$('primary-action'),paper=$('paper'),hud=$('hud'),dim=$('dim'),canvas=$('sea')
let settings={music:true,fx:true,chatter:true,voice:true,captions:true,guided:false,auto:true,reduced:matchMedia('(prefers-reduced-motion:reduce)').matches,touch:matchMedia('(pointer:coarse)').matches,slow:false}
let save={reached:0,stars:[],current:null,complete:false,seconds:0}
let trial=null
let bossKey=null,walk,acc=0,autosave=0,spoken=[],lastPrompt='',freeStart=0
const staged=new Set([0,5,12,21,24,31,35,36,41,43,48,53,59,60,66,72,77,83,84,90,94,95])
const duels=[35,59,94]
const landing={95:'Навстречу',8:'К лодке',15:'На рынок',54:'К колоколам',50:'Нырнуть',70:'Зажечь маяк',82:'Взлететь'}
const specials={54:()=>import('./chimes.js').then(m=>m.chimes),95:()=>import('./postflight.js').then(m=>m.postflight),8:()=>import('./lifeboat.js').then(m=>m.lifeboat),15:()=>import('./flock.js').then(m=>m.flock),70:()=>import('./beacon.js').then(m=>m.beacon),50:()=>import('./dive.js').then(m=>m.dive),82:()=>import('./flight.js').then(m=>m.flight)}
let quay,mode='home',state,world,line=0,history=[],active=null,age=0,live=0,guest,noticeTimer,last=0,sceneNo=0,lock=false,run
function toast(text){
  $('toast').textContent=text
  clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>{$('toast').textContent=''},2650)
}
try{
  const raw=JSON.parse(localStorage.getItem(ns+':2'))
  if(raw){
    for(const key in settings)if(typeof raw.settings?.[key]==='boolean')settings[key]=raw.settings[key]
    const p=raw.save
    if(p&&Number.isInteger(p.reached)&&p.reached>=0&&p.reached<96&&Array.isArray(p.stars)){
      save={...save,...p}
      if(save.current){
        const c=save.current
        if(!Number.isInteger(c.index)||c.index<0||c.index>p.reached||!Array.isArray(c.moves)||!['cut','roam','end','cross','duet','special'].includes(c.mode))save.current=null
      }
    }
  }
}catch{toast('Не удалось прочитать сохранение. Можно начать заново.')}
if(!save.practices||typeof save.practices!=='object'||Array.isArray(save.practices))save.practices={}
const audio=sound(settings)
const surf=pageTurn(canvas,settings,audio)
function turnPage(){
  surf.start(()=>{
    if(run)world.draw(run.scene,run.camera)
    else if(walk&&mode==='roam'){
      walk.view(0,canvas.clientWidth/Math.max(1,canvas.clientHeight),settings.reduced)
      world.draw(walk.scene,walk.camera)
    }else{world.resize();world.tick(0,settings.reduced,0)}
  })
}
const input=controllers({press,rowing:()=>run?.dash===true,paused:()=>!dim.hidden,mode:()=>mode,slow:()=>settings.slow,changed:()=>{if(state)update();if(!dim.hidden&&paper.dataset.view==='settings')options()},disconnected:()=>{pause();toast('Геймпад отключён. Можно продолжить с клавиатуры.')}})
const direct=guidance(hud,input,settings)
for(const id of ['pause','next','skip']){
  const b=$(id)
  b.title=b.getAttribute('aria-label')||b.textContent
  b.setAttribute('aria-label',b.title)
  b.innerHTML=stamp(id)
}
function persist(){
  try{localStorage.setItem(ns+':2',JSON.stringify({save,settings}))}
  catch{toast('Запись недоступна. Не закрывайте игру до конца сеанса.')}
}
function record(){
  if(['home','credits','play','win'].includes(mode)||lock&&!run)return
  const checkpoint={index:state.index,moves:[],mode,line,checkpoint:walk?.sim.save()||run?.save?.(),bossKey,spoken:spoken.filter(l=>l.src).map(l=>l.src)}
  if(trial){
    if(state.index!==trial.index)return
    Object.assign(save.practices[trial.index],{checkpoint,misses:trial.misses})
  }else save.current=checkpoint
  persist()
}
function releaseJourney(){
  run?.dispose();run=null
  walk?.dispose();walk=null
  spoken=[]
}
function menu(){
  surf.cancel()
  releaseJourney();trial=null
  stopLine();mode='home';input.release();audio.pause(true)
  home.inert=home.hidden=false;hud.hidden=dim.hidden=true
  intro.querySelector("span").textContent=save.current?'Продолжить':save.complete?'Сыграть снова':'Играть вдвоём'
  $('chapters').hidden=!save.current&&!save.complete
  canvas.hidden=false
  quay?.tick(0,true)
  pointTo(null);returnTo=null
}
function sheet(heading,view,body=''){
  input.release();audio.pause(true);dim.hidden=false
  paper.dataset.view=view
  paper.innerHTML='<h2 id="heading">'+heading+'</h2>'+body
  paper.scrollTop=0
  if(mode==='home'){
    home.inert=true
    paper.focus({preventScroll:true})
  }
}
function option(label,fn,cls='',disabled=false){
  const b=document.createElement('button')
  b.className=cls;b.innerHTML=label;b.disabled=disabled
  b.onclick=fn;paper.append(b);return b
}
function leave(){const a=document.createElement('a');a.href='../../';a.textContent='← Pocket Works';paper.append(a)}
function resume(){
  if(run)surf.cancel()
  dim.hidden=true
  if(mode==='home'){
    home.inert=false
    returnTo?.focus({preventScroll:true})
    returnTo=null
  }else{audio.pause(false);world.resize();update();if(active&&settings.voice&&audio.actor.paused){age=0;audio.voice(active)}}
  input.release()
}
function back(){
  if(dim.hidden){pause();return}
  if(mode==='credits'){menu();return}
  if(paper.dataset.view==='retry'){menu();return}
  if(mode==='home'||['pause','cross','duet','special'].includes(paper.dataset.view))resume()
  else pause()
}
function pause(){
  if(mode==='home'||mode==='credits'||lock)return
  record()
  sheet(mode==='roam'?walk.map.title:state.title,'pause','<small>Глава '+(Math.floor(state.index/12)+1)+' · '+chapters[Math.floor(state.index/12)]+'</small>')
  option('Продолжить',resume,'primary')
  if(['roam','play','cross','duet','special'].includes(mode)){
    option('Подсказки и управление',guide)
    if(mode==='roam'){
      option('Вернуться на берег',()=>confirm('Начать этот участок с берега?',()=>trial?startPractice(trial.item,true):enter(state.index,{mode:'roam'})))
      if(!trial)option('Сыграть в «Два дома»',mini)
    }
    if(mode==='play'){
      option('Вернуться в приключение',exitMini)
      option('Начать партию заново',()=>confirm('Вернуть оба дома на старт?',mini),'',!history.length)
    }
  }
  option('Настройки',options)
  if(trial&&run)option('Сначала',()=>confirm('Начать испытание заново?',()=>startPractice(trial.item,true)))
  if(trial)option('К испытаниям',practiceMenu)
  else if(mode!=='play')option('К выбору глав',list)
  option('Главное меню',menu)
  leave()
}
function confirm(text,fn){
  sheet(text,'confirm','<p>Ходы на этом причале сбросятся. Пройденные улицы останутся открыты.</p>')
  option('Отмена',back);option('Начать',fn,'primary')
}
function options(){
  sheet('Настройки','settings','<small>Геймпады · '+input.count()+' из 2. Нажмите любую кнопку для подключения.</small>')
  for(const [key,label] of Object.entries({music:'Музыка',voice:'Речь',captions:'Субтитры',guided:'Подробные цели',fx:'Звуки игры',chatter:'Писки крабов',auto:'Диалоги идут сами',touch:'Сенсорные кнопки',reduced:'Меньше движения',slow:'Медленный повтор шага'})){
    const b=option(label+'<span>'+(settings[key]?'Да':'Нет')+'</span>',()=>{
      settings[key]=!settings[key];persist();options()
      Array.from(paper.children).find(el=>el.textContent.startsWith(label))?.focus()
    },settings[key]?'on':'')
    b.setAttribute('aria-pressed',String(settings[key]))
  }
  if(document.fullscreenEnabled)option(document.fullscreenElement?'В окне':'Полный экран',async()=>{
    try{await full();options()}catch{toast('Устройство не поддерживает полный экран')}
  })
  option('Назад',back,'back')
}
function full(){return document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()}
// Short, spoiler-free access to the harder co-op routes. Every route has
// its own checkpoint. Never move the story cursor or award story stars.
const challenges=[
  [10,'lever','Шлюз на двоих',1],
  [19,'send','Встречная почта',1],
  [32,'height','Живая лебёдка',2],
  [54,'note','Позывной парома',2],
  [91,'sun','Зеркальные печати',3],
  [93,'envelope','Последний рейс',3]
]
function practiceMenu(){
  if(mode!=='home')menu()
  sheet('Испытания','trials','<small>Отдельно от сюжета. Звезда за чистое прохождение.</small>')
  for(const item of challenges){
    const [index,sign,title,tier]=item,progress=save.practices[index]
    const result=progress?.checkpoint?'next':progress?.clean?'star':progress?.done?'ok':''
    const button=option(stamp(sign)+'<b>'+title+'</b><i aria-hidden="true">'+'◆'.repeat(tier)+'</i>'+
      (result?stamp(result):'<span></span>'),()=>startPractice(item))
    const status=progress?.checkpoint?'Продолжить':progress?.clean?'Без ошибок':progress?.done?'Пройдено':''
    button.setAttribute('aria-label',[title,'Сложность '+tier,status].join(' ').trim())
  }
  option('Назад',back,'back')
}
function startPractice(item,fresh=false){
  const [index]=item
  const slot=save.practices[index]??={}
  const c=!fresh&&slot.checkpoint
  const type=index===54?'special':'roam'
  const resume=c&&c.index===index&&c.mode===type
  trial={item,index,misses:resume?slot.misses||0:0}
  enter(index,resume?c:{mode:type,spoken:[]})
}
function award(){
  const {item,index,misses}=trial
  const n=misses+(run?.snapshot().misses||0),clean=!n
  const slot=save.practices[index]
  slot.done=true;slot.clean=slot.clean||clean;delete slot.checkpoint
  persist();menu()
  sheet(clean?'Чистая работа!':'Доставлено!','prize',
    '<div>'+stamp(clean?'star':'ok')+'</div><p>'+item[2]+(n?' · Промахи '+n:'')+'</p>')
  audio.finish()
  const next=challenges[challenges.indexOf(item)+1]
  if(next)option('Следующее испытание',()=>startPractice(next),'primary')
  option('Сыграть ещё раз',()=>startPractice(item,true),next?'':'primary')
  option('К испытаниям',practiceMenu)
  option('Главное меню',back,'back')
}
function list(){
  sheet('Улицы на спине','list','<small>Открыто '+(save.reached+1)+' из 96 · Звёзды '+save.stars.length+'</small>')
  chapters.forEach((ch,i)=>{
    const enabled=i*12<=save.reached
    option(i+1+'. '+ch+'<span>'+(enabled?Math.min(12,save.reached-i*12+1)+'/12':'—')+'</span>',()=>chapter(i),'',!enabled)
  })
  if(save.complete)option('Эпилог',()=>enter(95,{mode:'end',moves:[]}))
  option('Назад',back,'back')
}
function chapter(i){
  sheet(chapters[i],'chapter')
  for(let j=i*12;j<Math.min((i+1)*12,save.reached+1);j++){
    const idx=j
    const label=ports.includes(j)?chart(j,i).title:create(j).title
    option((j%12+1)+'. '+label+(save.stars.includes(j)?' ★':''),()=>{
      const fn=()=>enter(idx)
      if(save.current&&mode!=='home')confirm('Начать с этой улицы?',fn)
      else fn()
    })
  }
  option('Все главы',list,'back')
}
function guide(){
  if(mode==='roam'){
    sheet(walk.map.title,'help','<p>'+walk.sim.goal+'</p>')
    if(walk.sim.bay){
      paper.prepend(harbourMap(walk.sim))
      option('Продолжить',resume,'primary')
      option('Подсказка',e=>{
        const p=document.createElement('p')
        p.textContent=walk.map.hint
        e.currentTarget.replaceWith(p)
        p.scrollIntoView({block:'nearest'})
      })
      return
    }
    const tips=document.createElement('div')
    tips.innerHTML='<p><b>Луша</b> · WASD, пробел для прыжка, E для действия, Q для рывка.</p><p><b>Тюк</b> · стрелки, Enter для прыжка, правый Shift для действия, / для рывка.</p><p><b>Геймпад</b> · левый стик, A / × для прыжка, X / □ для действия, B / ○ или RB / R1 для рывка. У каждого героя свой геймпад.</p><p>Вместе доберитесь до флагов. Прыгните вдвоём и удерживайте прыжок, чтобы планировать на письме. Подойдите к товарищу и нажмите действие, чтобы помочь, подбросить его или передать посылку. Покажите цель касанием экрана.</p>'
    paper.append(tips)
    option('Подсказка для этого участка',e=>{const p=document.createElement('p');p.textContent=walk.map.hint;e.target.replaceWith(p)})
    option('Продолжить',resume,'primary')
    return
  }
  sheet('На этом причале','help','<p>'+(run?.goal||state.goal)+'</p>')
  option('Вернуться',resume,'primary')
  if(run){const p=document.createElement('p');p.textContent=run.hint;paper.append(p);return}
  if(!run)option('Дать подсказку',e=>{
    const p=document.createElement('p');p.textContent=run?.hint||state.hint;e.target.replaceWith(p)
  })
  const rules=document.createElement('div')
  rules.innerHTML='<p><b>Луша</b> · WASD, E и Q<br><b>Тюк</b> · стрелки, Enter и Shift</p><p>Геймпад · крестовина или стик, A / × для дома, X / □ для встречи. Y / △ или Z отменяет ход. Пауза по Start или Esc.</p><p>Коснитесь места на воде или причале, чтобы показать его напарнику.</p>'+(run?'<p>'+run.hint+'</p>':help(state).split('\n\n').map(t=>'<p>'+t+'</p>').join(''))
  paper.append(rules)
  option('Продолжить',resume,'primary')
}
function credits(){
  releaseJourney()
  hud.hidden=true;stopLine();mode='credits';save.complete=true;save.current=null;persist()
  sheet('Улица Навстречу','credits','<p>По обе стороны моря</p><p>Луша и Тюк · в главных ролях<br>Фая, Мотя, Шпиль и Нерпа Палыч<br>Донна Динь и Семён Сборщик</p><p>Сценарий, постановка и разработка<br>Pocket Works · Codex</p><p>Музыка, море и шумы · OpenAI Sound<br>Русские голоса · Piper<br>Иллюстрации · OpenAI ImageGen<br>Графика · Three.js</p><p>Все 96 причалов пройдены вдвоём.<br>Звёзд найдено · '+save.stars.length+'</p><p>Спасибо, что донесли оба дома.</p>')
  audio.cue(96);audio.pause(false)
  option('В главное меню',menu,'primary');leave()
}
function stopLine(){
  active=null;audio.voice(null);$('speech').classList.remove('visible')
}
function say(l){
  if(!l){stopLine();return}
  active=l;age=0;audio.voice(l,voices[l.who])
  $('speech').firstElementChild.textContent=l.who
  $('speech').lastElementChild.textContent=l.text
  $('speech').classList.add('visible')
  const imminent=mode==='roam'?spoken[0]:scenes[sceneNo]?.[line+1]
  if(mode!=='play'&&settings.voice&&imminent)audio.prepare(imminent.src)
  if(mode==='cut'||mode==='end'){
    const v=voices[l.who]
    if(v!=='0'&&v!=='1')guest=v
    world.audioCue(v,guest,sceneNo,line,l.text)
  }
}
function update(){
  const cut=mode==='cut'||mode==='end'
  hud.classList.toggle('cut',cut)
  hud.classList.toggle('episode',!!run)
  hud.classList.toggle('detailed',settings.guided)
  hud.classList.toggle('noSubs',settings.voice&&!settings.captions)
  hud.classList.toggle('calm',settings.reduced)
  hud.classList.toggle('touch',settings.touch)
  hud.classList.toggle('victory',mode==='win')
  $('won').hidden=mode!=='win'
  hud.classList.toggle('roam',mode==='roam')
  $('task').firstElementChild.textContent=mode==='roam'?walk.map.title:(state.index+1)+' · '+(run?.title||state.title)
  $('task').lastElementChild.textContent=mode==='roam'?walk.sim.goal:run?.goal||state.goal
  duetMarks($('task'),run,input,settings)
  $('undo').disabled=!history.length
  $('undo').hidden=mode!=='play'
  for(let i=0;i<2;i++)input.labels(i,names[i],mode==='roam'?walk.sim.actions(i):run||actions(state,i))
}
function enter(index,c){
  input.release();stopLine();releaseJourney()
  state=create(index);history=[];live=0;line=c?.line||0;guest=null
  mode=c?.mode||(staged.has(index)?'cut':'roam')
  home.hidden=dim.hidden=true;canvas.hidden=hud.hidden=false
  audio.pause(false)
  sceneNo=mode==='end'?96:index
  audio.cue(sceneNo,duels.includes(index))
  world.resize()
  if(mode==='cut'||mode==='end'){
    world.mount(state,true)
    if(!Number.isInteger(line)||!scenes[sceneNo][line])line=0
    guest=scenes[sceneNo].map(l=>voices[l.who]).find(v=>v!=='1'&&v!=='0')
    if(scenes[sceneNo].length)say(scenes[sceneNo][line])
    else play()
  }else if(mode==='roam'){
    play(c)
    return
  }else if(mode==='cross')return cross(c.checkpoint)
  else if(mode==='duet'||mode==='special')return duel(c.checkpoint)
  update();record()
}
// Keep ordinary conversation in order. The delivery cue belongs to the
// period between Lusha lifting the packet and Tyuk taking it.
const packetCue=banter[3][0]
function playNextLine(){
  if(active)return
  if(spoken[0]===packetCue){
    const s=walk.sim
    if(s.index!==3||s.players[1].cargo||s.things.some(t=>t.kind==='socket'&&t.done))spoken.shift()
    else if(!s.players[0].cargo||s.players.some(p=>p.fallen||p.reel))return
  }
  if(spoken.length)say(spoken.shift())
}
function effects(e){
  if(trial&&(e.type==='fall'||e.type==='smudge'))trial.misses++
  if(e.type==='swap'&&walk.sim.index===3){
    spoken=spoken.filter(line=>line!==packetCue)
    if(active===packetCue)stopLine()
  }
  audio.fx(e.type,e.i,e.enemy||e.material,e.intensity,e.note)
  if(!settings.reduced&&['bump','brush','land','dash','hit','fight','attack','rescue','win','switch'].includes(e.type))
    input.rumble(e.i,e.type==='win'||e.type==='hit',e.intensity)
  if(!settings.reduced&&['brush','rescue'].includes(e.type))input.rumble(1-e.i,false,e.intensity)
}
function play(c){
  const cut=mode==='cut'
  stopLine();line=0
  if(mode==='end'){credits();return}
  mode='roam';input.release()
  walk=expedition(state.index,c?.checkpoint,effects,i=>!trial&&i%12!==5&&i%12!==11&&!staged.has(i+1)&&!duels.includes(i)&&!specials[i])
  acc=0;autosave=0;freeStart=walk.sim.time
  const lines=[...(cut?[]:scenes[state.index]),...banter[state.index]]
  spoken=trial?[]:c?.spoken?lines.filter(l=>c.spoken.includes(l.src)):lines
  if(!cut)playNextLine()
  lastPrompt=''
  update();record()
}
function adventure(){
  if(trial){award();return}
  if(walk.sim.star&&!save.stars.includes(state.index))save.stars.push(state.index)
  if(duels.includes(state.index)||specials[state.index]||state.index%12===5)turnPage()
  if(duels.includes(state.index)||specials[state.index]){
    stopLine();input.release();releaseJourney()
    duel()
    return
  }
  proceed()
}
function rollForward(){
  const i=state.index+1
  save.reached=Math.max(i,save.reached)
  if(walk&&!staged.has(i)&&i%12){
    walk.onward()
    sceneNo=i;state=create(i);live=line=0;history=[];freeStart=walk.sim.time
    audio.cue(i,duels.includes(i))
    spoken.push(...scenes[i],...banter[i])
    playNextLine()
    update();record()
  }else enter(i)
}
function mini(){
  if(mode==='roam'){record();turnPage()}
  stopLine();history=[];input.release();state=create(state.index)
  mode='play';live=0;world.mount(state);resume()
}
function exitMini(){
  turnPage()
  state=create(state.index);history=[];mode='roam';input.release()
  stopLine();resume();update()
}
function next(){
  if(mode==='win'){exitMini();return}
  if(!['cut','end'].includes(mode))return
  if(++line>=scenes[sceneNo].length)play()
  else{say(scenes[sceneNo][line]);record()}
}
// Show the playable space before handing the controls back to both players.
const arrival={
  5:['aim','Тросом накройте винт'],
  8:['buoy','Натяните резинку и бросьте круг вместе'],
  15:['net','Растяните сачок между собой'],
  17:['send','Передайте письмо с борта на борт'],
  29:['spiral','В луче прячьтесь под дом'],
  35:['height','Наклоняйте весы вместе'],
  41:['send','Два касания и в лунку!'],
  50:['pearl','Найдите свои раковины на глубине'],
  53:['note','Бейте на зелёный'],
  54:['note','Поверните трубы. На третий звон прыгните по знаку'],
  59:['eye','Откройте одинаковые ракушки'],
  65:['boat','Сведите лучи на лодке'],
  70:['height','Каждый поднимает лист напарника'],
  77:['buoy','Один держит паром, другой везёт ежонка'],
  82:['sail','Луша рулит, Тюк меняет высоту'],
  89:['across','Крутите барабан по стрелкам'],
  94:['ring','Совместите стрелки и ударьте в такт'],
  95:['envelope','Ведите свой край письма к печати']
}
function preview(label){
  const [sign,line]=arrival[state.index]
  run.tick(0,canvas.clientWidth/Math.max(1,canvas.clientHeight),settings.reduced)
  world.draw(run.scene,run.camera)
  update();record()
  sheet(run.title,mode,'<p>'+stamp(sign)+line+'</p>')
  const go=option(stamp('next'),resume,'primary')
  go.title=label
  go.setAttribute('aria-label',label)
  const more=option('?',guide,'more')
  more.setAttribute('aria-label','Как играть')
  surf.reveal()
}
async function cross(checkpoint){
  if(lock)return
  lock=true;stopLine();mode='cross'
  try{
    const {crossing}=await import('./crossing.js')
    mode='cross';input.release()
    run=crossing(Math.floor(state.index/12),audio.fx,()=>{queueMicrotask(()=>{if(mode==='cross'){turnPage();save.reached=Math.max(save.reached,state.index+1);enter(state.index+1)}})},checkpoint)
    preview('К переправе')
  }catch(err){console.error(err);retryScene('Переправа',()=>cross(checkpoint))}
  finally{lock=false}
}
function proceed(){
  if(state.index===95)enter(95,{mode:'end'})
  else if(state.index%12===5){
    releaseJourney();input.release();cross()
  }else rollForward()
}
async function duel(checkpoint){
  lock=true;stopLine()
  try{
    const extra=specials[state.index]
    mode=extra?'special':'duet';input.release()
    const duet=extra?await extra():(await import('./duet.js')).duet
    run=duet(state.index,audio.fx,()=>queueMicrotask(()=>{
      if(mode!=='duet'&&mode!=='special')return
      if(trial){award();return}
      turnPage()
      input.release();releaseJourney();proceed()
    }),checkpoint)
    preview(extra?landing[state.index]:'Вступить в дуэт')
  }catch(e){console.error(e);retryScene('Дуэт',()=>duel(checkpoint))}
  finally{lock=false}
}
function retryScene(title,fn){
  surf.cancel()
  sheet(title,'retry','<p>Сцена не загрузилась. Проверьте соединение.</p>')
  option('Повторить',fn,'primary');option('В главное меню',menu)
}
function command(i,key,repeat){
  const n=step(state,i,key)
  if(n===state){
    if(!repeat)audio.fx('no',i)
    return
  }
  history.push({state,command:[i,key]})
  const enemy=state.enemies.find(e=>!n.enemies.some(a=>a.id===e.id))||state.enemies[0]
  state=n
  if(n.won){
    mode='win';input.release();stopLine()
    $('won').firstElementChild.textContent=n.secret?'Вместе ★':'Вместе!'
    $('sail').textContent='К приключению'
  }else if(!active&&banter[n.index][live]&&(n.turn===1||n.event!=='move'||n.turn>3)){
    say(banter[n.index][live++])
  }
  audio.fx(n.event,i,enemy?.kind)
  if(!settings.reduced&&n.event!=='move')input.rumble(i,n.won||n.event==='hit')
  world.sync(state,false,i);update();record()
}
function undo(){
  if(!history.length||mode!=='play')return
  state=history.pop().state
  world.sync(state);audio.fx('undo');update();record()
}
function press(i,key,down,repeat){
  if(!down){run?.press(i,key,false);return}
  if(lock)return
  if(key==='pause'){back();return}
  if(key==='full'){full().catch(()=>toast('Полный экран недоступен'));return}
  if(!dim.hidden)return
  if(mode==='roam'){
    if(key==='help')guide()
    else if(key==='back')pause()
    return
  }
  if(['play','cross','duet','special'].includes(mode)){
    if(key==='help')guide()
    else if(key==='undo')undo()
    else if(key==='back')pause()
    else if(!['next'].includes(key)){
      if(run)run.press(i,key,true)
      else command(i,key,repeat)
    }
  }else if(key==='next'||key==='act')next()
  else if(key==='back'&&(mode==='cut'||mode==='end'))play()
}
// Hover and directional controls move the same pennant.
const choices=intro.closest('.menu')
choices.addEventListener('click',e=>{returnTo=e.target.closest('button')},true)
// The shared diagnostics panel sits outside the game and has its own controls.
const diagnostics=document.querySelector('.workshop-mode')
if(diagnostics){
  new MutationObserver(()=>{
    const open=diagnostics.classList.contains('is-open')
    $('game').inert=open
    if(!open)$('workshop').focus({preventScroll:true})
  }).observe(diagnostics,{attributes:true,attributeFilter:['class']})
  window.addEventListener('keydown',e=>{
    if($('game').inert&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();workshop.close()}
  },true)
}
function pointTo(target){
  choices.querySelector('.pointed')?.classList.remove('pointed')
  target?.closest('button')?.classList.add('pointed')
}
choices.addEventListener('pointerover',e=>{
  if(e.pointerType==='mouse'&&e.target.closest('button')){
    if(home.contains(document.activeElement))e.target.closest('button').focus({preventScroll:true})
    pointTo(e.target)
  }
})
choices.addEventListener('pointerleave',()=>pointTo(choices.contains(document.activeElement)?document.activeElement:null))
choices.addEventListener('focusin',e=>pointTo(e.target))
choices.addEventListener('focusout',()=>pointTo(null))
intro.onclick=()=>enter(save.current?.index||0,save.current)
$('trials').onclick=practiceMenu
$('chapters').onclick=list;$('setup').onclick=options
$('pause').onclick=pause;$('help').onclick=guide;$('undo').onclick=undo
$('next').onclick=next;$('skip').onclick=play;$('sail').onclick=next
let timer
canvas.onpointerdown=e=>{
  if(mode!=='play'&&mode!=='roam')return
  const node=$('mark')
  node.style.left=e.clientX+'px';node.style.top=e.clientY+'px'
  node.hidden=false;audio.fx('mark')
  clearTimeout(timer);timer=setTimeout(()=>node.hidden=true,1750)
}
function frame(dt,real=dt,paint=true){
  input.poll(dt)
  if(lock||document.hidden)return
  if(mode==='home'){
    if(paint&&dim.hidden&&!$('game').inert)quay?.tick(dt)
    return
  }
  // A texture can finish loading under the entrance card or while paused.
  // Redraw the composed frame without advancing the challenge clock.
  if(run&&paint){
    const loading=run.scene.userData
    if(loading.waitForSky?.()||loading.refreshSky){
      delete loading.refreshSky
      if(!dim.hidden)world.draw(run.scene,run.camera)
    }
  }
  if(!dim.hidden&&mode!=='credits')return
  if(!trial&&mode!=='credits')save.seconds+=real
  audio.mix(dt)
  if(active){
    age+=real
    const clip=audio.actor
    const duration=settings.voice&&Number.isFinite(clip.duration)?clip.duration+.17:Math.max(2.2,active.text.length/14+.54)
    if(age>duration&&(!settings.voice||clip.ended||clip.error||age>duration+.7)){
      if(mode==='play'||mode==='roam')stopLine()
      else if(settings.auto)next()
    }
  }
  if(mode==='roam'){
    acc+=Math.min(.125,real)
    while(acc>=1/60-1e-9){
      walk.tick(1/60,[input.read(0),input.read(1)])
      acc-=1/60
      if(walk.sim.won){
        adventure()
        if(mode!=='roam')return
        break
      }
    }
    const sim=walk.sim
    if(!active&&spoken.length&&sim.time-freeStart>.93)playNextLine()
    const prompt=sim.goal+sim.actions(0).act+sim.actions(1).act
    if(prompt!==lastPrompt){lastPrompt=prompt;update()}
    if(paint){
      walk.view(dt,canvas.clientWidth/Math.max(1,canvas.clientHeight),settings.reduced,voices[active?.who],settings.touch?canvas.clientHeight:0,audio.calling)
      world.draw(walk.scene,walk.camera,real)
      direct(walk,dt)
    }
    autosave+=real
    if(autosave>3){autosave=0;record()}
  }else if(run){
    run.tick(dt,canvas.clientWidth/canvas.clientHeight,settings.reduced)
    if(paint)world.draw(run.scene,run.camera)
    autosave+=real
    if($('task').lastElementChild.textContent!==run.goal){update();record();autosave=0}
    else if(autosave>3){record();autosave=0}
  }else world.tick(dt,settings.reduced,real)
  if(paint&&surf.pending)surf.reveal()
}
function animation(t){
  const dt=(t-last)/1000
  if(dt>=.014){
    last=t
    frame(Math.min(dt,.08),Math.min(1,dt))
  }
  requestAnimationFrame(animation)
}
function suspend(){
  if(mode==='credits')audio.pause(true)
  else if(mode!=='home'&&dim.hidden)pause()
  record()
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();else if(mode==='credits')audio.pause(false)})
window.addEventListener('pagehide',suspend)
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();suspend();toast('Потерян доступ к графике. Прогресс сохранён.')})
canvas.addEventListener('webglcontextrestored',()=>location.reload())
window.addEventListener('resize',()=>{
  if(mode==='home')quay?.tick(0,true)
  else world?.resize()
  if(run&&!dim.hidden){
    run.tick(0,canvas.clientWidth/Math.max(1,canvas.clientHeight),settings.reduced)
    world.draw(run.scene,run.camera)
  }
})
const status=()=>({trial:trial?.index,mode:dim.hidden?mode:paper.dataset.view,gameMode:mode,crossing:run?.snapshot(),index:state?.index,reached:save.reached,stars:save.stars,pads:input.count(),line,dialog:active,steps:history.length,coords:mode==='roam'?'x right, y up, -z forward in metres':'x right y down, origin top left',state:mode==='roam'?walk?.sim:state,run:run?.goal,render:world?.stats?.()})
window.render_game_to_text=()=>JSON.stringify(status())
Object.defineProperty(window,'__AI_TEST_STATE__',{get:status})
window.advanceTime=ms=>{for(let n=0;n<ms;n+=1000/60)frame(1/60,1/60,false)}
try{
  world=await makeWorld(canvas,settings)
  quay=titleBay(world,$('home'),settings)
  menu();intro.disabled=false;$('trials').disabled=false;requestAnimationFrame(animation)
}catch(err){
  console.error(err);intro.querySelector("span").textContent='Повторить загрузку';intro.disabled=false
  intro.onclick=()=>location.reload()
  toast(err.message==='WebGL 2'?'Для игры нужен WebGL 2. Включите аппаратное ускорение в браузере.':'Не удалось загрузить пристань. Проверьте подключение.')
}
