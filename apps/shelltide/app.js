import {installMobileRuntime} from '../../shared/mobile-runtime.js'
import {createWorkshopMode} from '../../shared/workshop-mode.js'
import {create,step,actions,help} from './game.js'
import {makeWorld} from './world.js'
import {scenes,banter,voices} from './story.js'
import {sound} from './sound.js'
import {controllers} from './input.js'

// Service worker registration is owned by shared/update-manager.js.
installMobileRuntime()
const ns='pocket-works:shelltide'
createWorkshopMode({appName:'Квартирный прилив',version:'1.0.0',cachePrefix: 'shelltide-', storageNamespace: 'pocket-works:shelltide',shortcut:false,onReset(){location.reload()}})
const $=id=>document.getElementById(id)
const names=['Луша','Тюк'],chapters=['До первого удара','Цены плывут','Опись чужих вещей','Тёплый лёд','До востребования','Кто моргнёт первым','Между ударами','По обе стороны моря']
const intro=$('primary-action'),paper=$('paper'),hud=$('hud'),dim=$('dim'),canvas=$('sea')
let settings={music:true,fx:true,voice:true,auto:true,reduced:matchMedia('(prefers-reduced-motion:reduce)').matches,touch:matchMedia('(pointer:coarse)').matches,slow:false}
let save={reached:0,stars:[],current:null,complete:false,seconds:0}
let bossKey=null
let mode='home',state,world,line=0,history=[],active=null,age=0,live=0,guest,noticeTimer,last=0,sceneNo=0,lock=false,run
function toast(text){
  $('toast').textContent=text
  clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>{$('toast').textContent=''},2650)
}
try{
  const raw=JSON.parse(localStorage.getItem(ns+':1'))
  if(raw){
    for(const key in settings)if(typeof raw.settings?.[key]==='boolean')settings[key]=raw.settings[key]
    const p=raw.save
    if(p&&Number.isInteger(p.reached)&&p.reached>=0&&p.reached<96&&Array.isArray(p.stars)){
      save={...save,...p}
      if(save.current){
        const c=save.current
        if(!Number.isInteger(c.index)||c.index<0||c.index>p.reached||!Array.isArray(c.moves)||!['cut','play','win','end','cross','duet'].includes(c.mode))save.current=null
      }
    }
  }
}catch{toast('Не удалось прочитать сохранение. Можно начать заново.')}
const audio=sound(settings)
const input=controllers({press,paused:()=>!dim.hidden,mode:()=>mode,slow:()=>settings.slow,changed:()=>{if(state)update();if(!dim.hidden&&paper.dataset.view==='settings')options()},disconnected:()=>{pause();toast('Геймпад отключён. Можно продолжить с клавиатуры.')}})
function persist(){
  try{localStorage.setItem(ns+':1',JSON.stringify({save,settings}))}
  catch{toast('Запись недоступна. Не закрывайте игру до конца сеанса.')}
}
function record(){
  if(mode==='home'||mode==='credits')return
  save.current={index:state.index,moves:history.map(h=>h.command),mode,line,checkpoint:run?.save?.(),bossKey}
  persist()
}
function menu(){
  stopLine();mode='home';input.release();audio.pause(true)
  $('home').hidden=false;hud.hidden=dim.hidden=true
  intro.textContent=save.current?'Продолжить':save.complete?'Сыграть снова':'Играть вдвоём'
  $('chapters').hidden=!save.current&&!save.complete
  canvas.hidden=true
}
function sheet(heading,view,body=''){
  input.release();audio.pause(true);dim.hidden=false
  paper.dataset.view=view
  paper.innerHTML='<h2 id="heading">'+heading+'</h2>'+body
  paper.scrollTop=0
}
function option(label,fn,cls='',disabled=false){
  const b=document.createElement('button')
  b.className=cls;b.innerHTML=label;b.disabled=disabled
  b.onclick=fn;paper.append(b);return b
}
function leave(){const a=document.createElement('a');a.href='../../';a.textContent='← Pocket Works';paper.append(a)}
function resume(){
  dim.hidden=true
  if(mode!=='home'){audio.pause(false);world.resize();update();if(active&&settings.voice&&audio.actor.paused){age=0;audio.voice(active)}}
  input.release()
}
function back(){
  if(dim.hidden){pause();return}
  if(mode==='credits'){menu();return}
  if(mode==='home'||['pause','cross','duet'].includes(paper.dataset.view))resume()
  else pause()
}
function pause(){
  if(mode==='home'||mode==='credits')return
  record()
  sheet(state.title,'pause','<small>Глава '+(Math.floor(state.index/12)+1)+' · '+chapters[Math.floor(state.index/12)]+'</small>')
  option('Продолжить',resume,'primary')
  if(mode==='play'||mode==='cross'||mode==='duet'){
    option('Подсказки и управление',guide)
    if(mode==='play')option('Начать причал заново',()=>confirm('Вернуть оба дома на старт?',()=>enter(state.index,{mode:'play',moves:[]})),'',!history.length)
  }
  option('Настройки',options)
  option('К выбору глав',list)
  option('Главное меню',menu)
  leave()
}
function confirm(text,fn){
  sheet(text,'confirm','<p>Ходы на этом причале сбросятся. Пройденные улицы останутся открыты.</p>')
  option('Отмена',back);option('Начать',fn,'primary')
}
function options(){
  sheet('Настройки','settings','<small>Геймпады · '+input.count()+' из 2. Нажмите любую кнопку для подключения.</small>')
  for(const [key,label] of Object.entries({music:'Музыка',voice:'Речь',fx:'Шумы и море',auto:'Диалоги идут сами',touch:'Сенсорные кнопки',reduced:'Меньше движения',slow:'Медленный повтор шага'})){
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
    option((j%12+1)+'. '+create(j).title+(save.stars.includes(j)?' ★':''),()=>{
      const fn=()=>enter(idx)
      if(save.current?.mode==='play'&&save.current.moves.length)confirm('Начать с этой улицы?',fn)
      else fn()
    })
  }
  option('Все главы',list,'back')
}
function guide(){
  sheet('На этом причале','help','<p>'+(run?.goal||state.goal)+'</p>')
  option('Вернуться',resume,'primary')
  if(!run)option('Дать подсказку',e=>{
    const p=document.createElement('p');p.textContent=run?.hint||state.hint;e.target.replaceWith(p)
  })
  const rules=document.createElement('div')
  rules.innerHTML='<p><b>Луша</b> · WASD, E и Q<br><b>Тюк</b> · стрелки, Enter и Shift</p><p>Геймпад · крестовина или стик, A для дома, X для встречи. Y или Z отменяет ход. Пауза по Start или Esc.</p><p>Коснитесь места на воде или причале, чтобы показать его напарнику.</p>'+(run?'<p>'+run.hint+'</p>':help(state).split('\n\n').map(t=>'<p>'+t+'</p>').join(''))
  paper.append(rules)
  option('Продолжить',resume,'primary')
}
function credits(){
  stopLine();mode='credits';save.complete=true;save.current=null;persist()
  sheet('Улица Навстречу','credits','<p>По обе стороны моря</p><p>Луша и Тюк · в главных ролях<br>Фая, Мотя, Шпиль и Нерпа Палыч<br>Донна Динь и Семён Сборщик</p><p>Сценарий, постановка и разработка<br>Pocket Works · Codex</p><p>Музыка и море · OpenAI Sound<br>Русские голоса · Piper<br>Иллюстрации · OpenAI ImageGen<br>Графика · Three.js</p><p>Все 96 причалов пройдены вдвоём.<br>Звёзд найдено · '+save.stars.length+'</p><p>Спасибо, что донесли оба дома.</p>')
  audio.cue(96);audio.pause(false)
  option('В главное меню',menu,'primary');leave()
}
function stopLine(){
  active=null;audio.voice(null);$('speech').classList.remove('visible')
}
function say(l){
  if(!l){stopLine();return}
  active=l;age=0;audio.voice(l)
  $('speech').firstElementChild.textContent=l.who
  $('speech').lastElementChild.textContent=l.text
  $('speech').classList.add('visible')
  const imminent=scenes[sceneNo]?.[line+1]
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
  hud.classList.toggle('touch',settings.touch)
  hud.classList.toggle('victory',mode==='win')
  $('won').hidden=mode!=='win'
  $('task').firstElementChild.textContent=(state.index+1)+' · '+(run?.title||state.title)
  $('task').lastElementChild.textContent=run?.goal||state.goal
  $('undo').disabled=!history.length
  $('undo').hidden=mode==='cross'||mode==='duet'
  for(let i=0;i<2;i++)input.labels(i,names[i],run||actions(state,i))
}
function enter(index,c){
  input.release();stopLine();run?.dispose();run=null
  state=create(index);history=[];live=0;line=c?.line||0;guest=null
  mode=c?.mode||'cut'
  for(const command of c?.moves||[]){
    if(!Array.isArray(command)||command.length!==2||!['up','down','left','right','alt','act'].includes(command[1]))break
    const n=step(state,...command)
    if(state===n)break
    history.push({state,command});state=n
  }
  if(mode==='win'&&!state.won)mode='play'
  $('home').hidden=dim.hidden=true;canvas.hidden=hud.hidden=false
  audio.pause(false)
  sceneNo=mode==='end'?96:index
  audio.cue(sceneNo,state.enemies.some(e=>['collector','bell','seal'].includes(e.kind)))
  if(mode==='cut'||mode==='end'){
    world.mount(state,true)
    if(!Number.isInteger(line)||!scenes[sceneNo][line])line=0
    guest=scenes[sceneNo].map(l=>voices[l.who]).find(v=>v!=='1'&&v!=='0')
    if(scenes[sceneNo].length)say(scenes[sceneNo][line])
    else play()
  }else{
    world.mount(state)
    if(mode==='cross')cross(c.checkpoint)
    if(mode==='duet')duel(c.bossKey,c.checkpoint)
  }
  update();record()
}
function play(){
  stopLine();line=0
  if(mode==='end'){credits();return}
  mode='play';world.mount(state);input.release()
  update();record()
  if(state.index===0&&banter[0].length)say(banter[0][live++])
}
function next(){
  if(mode==='win'){proceed();return}
  if(!['cut','end'].includes(mode))return
  if(++line>=scenes[sceneNo].length)play()
  else{say(scenes[sceneNo][line]);record()}
}
async function cross(checkpoint){
  if(lock)return
  lock=true;stopLine()
  try{
    const {crossing}=await import('./crossing.js')
    mode='cross';input.release()
    run=crossing(Math.floor(state.index/12),audio.fx,()=>{queueMicrotask(()=>{if(mode==='cross'){save.reached=Math.max(save.reached,state.index+1);enter(state.index+1)}})},checkpoint)
    update();record()
    sheet(run.title,'cross','<p>'+run.hint+'</p>');option('К переправе',resume,'primary')
  }catch(err){console.error(err);mode='win';toast('Не удалось загрузить переправу. Повторите попытку.')}
  finally{lock=false}
}
function proceed(){
  if(state.index===95)enter(95,{mode:'end',moves:[]})
  else if(state.index%12===5&&world.draw)cross()
  else enter(state.index+1)
}
async function duel(i,checkpoint){
  lock=true;stopLine()
  try{
    mode='duet';input.release()
    const {duet}=await import('./duet.js')
    bossKey=i
    run=duet(state.index,audio.fx,()=>queueMicrotask(()=>{
      if(mode!=='duet')return
      input.release();run.dispose();run=null;mode='play'
      command(bossKey,'alt',false,true)
      audio.cue(state.index)
      bossKey=null
    }),checkpoint)
    update();record()
    sheet(run.title,'duet','<p>'+run.hint+'</p>');option('Вступить в дуэт',resume,'primary')
  }catch(e){mode='play';update();toast('Не удалось загрузить дуэт. Попробуйте ещё раз.');console.error(e)}
  finally{lock=false}
}
function command(i,key,repeat,resolved=false){
  const n=step(state,i,key)
  if(n===state){
    if(!repeat)audio.fx('no',i)
    return
  }
  if(!resolved&&key==='alt'&&[35,59,94].includes(state.index)&&state.enemies.some(e=>['seal','bell','collector'].includes(e.kind)&&!n.enemies.some(a=>a.id===e.id))){
    duel(i)
    return
  }
  history.push({state,command:[i,key]})
  const enemy=state.enemies.find(e=>!n.enemies.some(a=>a.id===e.id))||state.enemies[0]
  state=n
  if(n.won){
    mode='win';input.release();stopLine()
    if(state.secret&&!save.stars.includes(state.index))save.stars.push(state.index)
    if(state.index%12!==5)save.reached=Math.max(save.reached,Math.min(state.index+1,95))
    $('won').firstElementChild.textContent=n.secret?'Вместе ★':'Вместе!'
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
  if(mode==='play'||mode==='cross'||mode==='duet'){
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
intro.onclick=()=>enter(save.current?.index||0,save.current)
$('chapters').onclick=list;$('setup').onclick=options
$('pause').onclick=pause;$('help').onclick=guide;$('undo').onclick=undo
$('next').onclick=next;$('skip').onclick=play;$('sail').onclick=next
let timer
canvas.onpointerdown=e=>{
  if(mode!=='play')return
  const node=$('mark')
  node.style.left=e.clientX+'px';node.style.top=e.clientY+'px'
  node.hidden=false;audio.fx('mark')
  clearTimeout(timer);timer=setTimeout(()=>node.hidden=true,1750)
}
function frame(dt,real=dt,paint=true){
  input.poll(dt)
  if(mode==='home'||document.hidden||(!dim.hidden&&mode!=='credits'))return
  if(mode!=='credits')save.seconds+=real
  audio.mix(dt)
  if(active){
    age+=real
    const clip=audio.actor
    const duration=settings.voice&&Number.isFinite(clip.duration)?clip.duration+.17:Math.max(2.2,active.text.length/14+.54)
    if(age>duration&&(!settings.voice||clip.ended||clip.error||age>duration+.7)){
      if(mode==='play')stopLine()
      else if(settings.auto)next()
    }
  }
  if(run){
    run.tick(dt,canvas.clientWidth/canvas.clientHeight,settings.reduced)
    if(paint)world.draw(run.scene,run.camera)
    if($('task').lastElementChild.textContent!==run.goal){update();record()}
  }else world.tick(dt,settings.reduced,real)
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
window.addEventListener('resize',()=>{if(mode!=='home')world?.resize()})
const status=()=>({mode:dim.hidden?mode:paper.dataset.view,gameMode:mode,crossing:run?.snapshot(),index:state?.index,reached:save.reached,stars:save.stars,pads:input.count(),line,dialog:active,steps:history.length,coords:'x right y down, origin top left',state,run:run?.goal,render:world?.stats?.()})
window.render_game_to_text=()=>JSON.stringify(status())
Object.defineProperty(window,'__AI_TEST_STATE__',{get:status})
window.advanceTime=ms=>{for(let n=0;n<ms;n+=1000/60)frame(1/60,1/60,false)}
try{
  world=await makeWorld(canvas,settings)
  menu();intro.disabled=false;requestAnimationFrame(animation)
}catch(err){
  console.error(err);intro.textContent='Повторить загрузку';intro.disabled=false
  intro.onclick=()=>location.reload()
  toast(err.message==='WebGL 2'?'Для игры нужен WebGL 2. Включите аппаратное ускорение в браузере.':'Не удалось загрузить пристань. Проверьте подключение.')
}
