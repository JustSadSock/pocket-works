import {installMobileRuntime} from '../../shared/mobile-runtime.js'
import {createWorkshopMode} from '../../shared/workshop-mode.js'
import {Game,goal,texts} from './game.js'
import {chart} from './map.js'
import {makeView} from './view.js'
import {Soundscape} from './audio.js'
import {engine,inside,items} from './layout.js'
import {dist,clamp} from './physics.js'

// serviceWorker.register('./sw.js') is owned by shared/update-manager.js.
installMobileRuntime()
createWorkshopMode({
 appName:'PLYUTY — After the Silence',
 version:'1.0.0',
 cachePrefix: 'plyuty-',
 storageNamespace: 'pocket-works:plyuty',
 shortcut:false,
 onReset(){location.reload()}
})
const $=id=>document.getElementById(id),canvas=$('stage'),sheet=$('sheet'),audio=new Soundscape()
const prefix='pocket-works:plyuty:'
function read(key){try{return localStorage.getItem(prefix+key)}catch{return null}}
function write(key,value){try{if(value===null)localStorage.removeItem(prefix+key);else localStorage.setItem(prefix+key,value);return true}catch{return false}}
const touch=matchMedia('(pointer: coarse)').matches||navigator.maxTouchPoints>0
document.body.classList.toggle('touch',touch)
let forgiving=read('story')==='1'
let muted=read('mute')==='1',still=(read('still')??(matchMedia('(prefers-reduced-motion:reduce)').matches?'1':'0'))==='1'
let quality=read('quality')||'auto',sensitivity=Number(read('sense'))||1
let game,view,mode='menu',saved=read('continue'),checkpoint=read('checkpoint'),last=0,lastSave=0,frameId,noticeTimer,saveFault=false
let pointers=new Map(),keys=new Set(),pad={x:0,z:0},aim=false,watch=false
const btn=(label,action,primary=false)=>'<button data-action="'+action+'" class="'+(primary?'gold':'')+'">'+label+'</button>'
const exit='<a class="link" href="../../">← Pocket Works</a>'
const back=()=>btn('Назад',game?'pause':'menu',true)
function notice(msg){$('notice').textContent=msg;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('notice').textContent='',3200)}
function save(force=false){
 if(!game||game.s.walk||game.s.end||game.s.p.health<=0)return
 saved=game.save()
 if(!write('continue',saved)){saveFault=true;notice('Хранилище недоступно. Игра идёт без записи.')}
 if(force||(!game.s.broadcast&&game.s.threat<.15&&game.s.p.health>.52)){
  checkpoint=saved;write('checkpoint',saved)
 }
 lastSave=game.s.time
}
function clearInput(){
 keys.clear();pointers.clear();pad={x:0,z:0};aim=watch=false
 $('stick').style.cssText='';$('stick').firstElementChild.style.transform=''
}
function stop(next){
 audio.tape()
 mode=next;cancelAnimationFrame(frameId);clearInput()
 if(document.pointerLockElement)document.exitPointerLock()
 $('hud').hidden=true;$('overlay').hidden=true;$('menu').hidden=next!=='menu';$('loading').hidden=next!=='loading'
 audio.pause(!['read','end','loading'].includes(next))
}
function overlay(id,heading,html,paper=false){
 stop(id);$('overlay').hidden=false;$('overlay').classList.toggle('paper',paper)
 sheet.innerHTML='<h2>'+heading+'</h2>'+html;sheet.scrollTop=0
}
function event(type,data){
 if(type==='sound')audio.play(data.name,data.at?.x,data.at?.z,data.volume*(data.name==='radio'?.11:1),data.blocked)
 if(type==='chips')view?.chips(data)
 if(type==='rumble'&&touch&&!still)navigator.vibrate?.(data)
 if(type==='notice')notice(data)
 if(type==='read'){
  save();const [title,...body]=texts[data]
  overlay('read',title,body.map(t=>'<p>'+t+'</p>').join('')+btn(touch?'Убрать':'Убрать · E','resume',true),true)
  if(data==='radio')audio.tape('a')
 }
 if(type==='end'){
  const death=data==='dead'
  if(death){saved=checkpoint;write('continue',saved)}
  else {write('continue',null);write('checkpoint',null)}
  const [title,...body]=texts[data]||['Тишина','За забором ещё слышны шаги.']
  overlay('end',title,body.map(t=>'<p>'+t+'</p>').join('')+btn(death?'С последней тихой минуты':'В главное меню',death?'retry':'home',true)+exit)
 }
}
function showTitle(){
 stop('menu');$('new').hidden=!saved;$('primary-action').textContent=saved?'Продолжить':'Начать игру'
}
audio.setMuted(muted)
showTitle()

function panel(action){
 const s=game?.s,p=s?.p
 switch(action){
 case 'menu':showTitle();break
 case 'home':location.reload();break
 case 'retry':try{sessionStorage.setItem(prefix+'retry','1')}catch{} location.reload();break
 case 'resume':resume();break
 case 'new':overlay('confirm','Стереть сохранение?', '<p>Прежний маршрут и все изменения домов будут потеряны.</p>'+btn('Начать заново','erase')+back());break
 case 'erase':write('continue',null);write('checkpoint',null);saved=checkpoint=null;launch();break
 case 'pause':
  save();overlay('pause','Пауза','<p>'+goal(s)+'</p>'+btn('Продолжить','resume',true)+btn(s.walk?'Карта':'Карта и припасы','map')+btn('Управление','controls')+btn('Настройки','options')+btn('В главное меню','home')+exit+(saveFault?'<p>Записать прогресс не удалось.</p>':''));break
 case 'map':
  audio.play('page')
  if(s.walk){
   overlay('map','Малишка',chart(s)+'<p>'+goal(s)+'</p><p>Ориентиры по съёмкам 2015–2016 годов. Дворы и интерьер условны.</p>'+btn('Сложить карту','resume',true),true)
   break
  }
  overlay('map','Плюти',chart(s)+'<p>'+goal(s)+'</p><p id="stats">'+(p.health<.38?'Тяжёлое ранение':p.health<.98?'Ранен':'Без ран')+' · '+(p.water<.27?'Жажда':p.food<.25?'Голод':'Силы есть')+(p.bottle?touch?' · Есть бутылка':' · G бросить бутылку':'')+' · Бинты '+p.meds+' · Доски '+p.planks+'</p>'+
   (p.health<.98&&p.meds?btn('Перевязать рану','heal'):'')+btn(touch?'Сложить карту':'Сложить карту · M','resume',true),true);break
 case 'heal':game.command('heal');resume();break
 case 'controls':overlay('controls','Управление',touch?
 '<p>Веди левым пальцем, чтобы идти. До упора — бег. Правым пальцем осматривайся. Наведи взгляд на предмет, чтобы взять его.</p><p>⇄ меняет оружие, ⊕ включает прицел, R меняет магазин. На карте можно перевязать рану. С досками в руках подойди к закрытой двери или окну.</p>'+back():
 '<p>WASD · шаг &nbsp; Shift · бег &nbsp; C · присесть<br>Мышь или стрелки · обзор<br>E · взять, открыть, прочесть<br>M · карта, цель и припасы</p><p>G · бросить пустую бутылку<br>Левая кнопка · удар или выстрел<br>Правая · прицел &nbsp; R · перезарядка<br>1 / 2 · топор / пистолет<br>Q · часы и патроны &nbsp; L · фонарь<br>H · перевязка &nbsp; B · прибить доску</p><p>Esc · пауза &nbsp; F · полный экран</p>'+back());break
 case 'options':
  overlay('options','Настройки',btn('Сложность <b>'+(forgiving?'История':'Выживание')+'</b>','story')+btn('Звук <b>'+(muted?'Выкл':'Вкл')+'</b>','mute')+btn('Качание камеры <b>'+(still?'Выкл':'Вкл')+'</b>','motion')+
   btn('Обзор <b>'+Math.round(sensitivity*100)+'%</b>','sense')+(!game?btn('Графика <b>'+({auto:'Авто',high:'Высокая',low:'Лёгкая'})[quality]+'</b>','quality'):'')+
   (document.fullscreenEnabled?btn('Полный экран <b>'+(document.fullscreenElement?'Вкл':'Выкл')+'</b>','screen'):'')+back());break
 case 'screen':fullscreen();break
 case 'mute':muted=!muted;write('mute',+muted);audio.setMuted(muted);panel('options');break
 case 'story':forgiving=!forgiving;write('story',+forgiving);if(game)game.story=forgiving;panel('options');break
 case 'motion':still=!still;write('still',+still);panel('options');break
 case 'quality':quality=({high:'low',low:'auto',auto:'high'})[quality];write('quality',quality);panel('options');break
 case 'sense':sensitivity=sensitivity>=1.75?.5:sensitivity+.25;write('sense',sensitivity);panel('options');break
 case 'credits':overlay('credits','Улица Малишка','<p>Плюти, Киевская область. Ось дороги, часть ограды, водоём, рельеф и контуры зданий основаны на открытых данных. Кроны оценены по снимкам.</p><p>Внешний вид улицы сверяли с панорамами мая 2015 года и фотографией поворота от апреля 2016 года. Фасады, дворы и интерьер реконструированы. Герои и события вымышлены. В этой главе доступен один жилой интерьер.</p><div class="sheetlinks"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors · ODbL</a><a href="./GEOGRAPHY.txt" target="_blank">Источники и точность</a></div>'+back());break
 }
}
async function fullscreen(){
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
 catch{if(mode==='play')notice('Полный экран недоступен');else return overlay('options','Полный экран','<p>Браузер запретил переход.</p>'+back())}
 if(mode==='options')panel('options')
}
async function launch(walk=false){
 stop('loading');audio.start()
 let reset=false
 try{game=new Game(event,saved,walk)}catch{game=new Game(event);reset=true}
 try{
  game.story=forgiving
  view=await makeView(canvas,game,quality,n=>document.querySelector('progress').value=95*n)
  view.draw(.01,still)
  if(!saved||reset)save(true)
  resume();notice(reset?'Повреждённое сохранение. Начат новый маршрут.':touch?'Веди слева, чтобы идти. Справа — обзор.':'WASD · идти     E · действие     M · карта')
 }catch(e){
  console.error(e)
  overlay('error','Не удалось открыть игру','<p>Проверь доступность WebGL 2, аппаратного ускорения и загрузку ресурсов.</p>'+btn('Перезагрузить','home',true)+exit)
 }
}
function capture(){
 if(!touch&&!document.pointerLockElement&&canvas.requestPointerLock){
  try{canvas.requestPointerLock()?.catch(()=>{})}catch{}
 }
}
function resume(){
 if(!game||!view)return
 audio.tape(game.s.broadcast?'b':null,36-game.s.left)
 mode='play';$('overlay').hidden=true;$('loading').hidden=true;$('hud').hidden=false
 audio.pause(false);clearInput();last=performance.now();capture();refresh();frameId=requestAnimationFrame(loop)
}
function refresh(){
 const s=game.s,p=s.p,b=game.focus(),name=game.hand.inspect>.2?'':game.actionName(b)
 $('near').textContent=name?'E  ·  '+name:''
 $('take').hidden=!b;$('take').textContent=name
 $('strike').hidden=$('swap').hidden=!!s.walk
 $('strike').textContent=p.weapon==='gun'?'Огонь':'Удар'
 $('brace').hidden=!p.planks||!(b?.hinge||b?.kind==='glass')||!!b.open
 $('throw').hidden=!p.bottle
 $('reload').hidden=p.weapon!=='gun';$('aim').hidden=p.weapon!=='gun'
 $('duck').classList.toggle('active',p.crouch)
 $('aim').classList.toggle('active',aim)
 $('dot').style.opacity=aim||b?'1':'.48'
}
function simulate(dt){
 const down=k=>keys.has(k)?1:0
 const p=game.s.p
 p.yaw+=(down('ArrowLeft')-down('ArrowRight'))*dt*1.89
 p.pitch=clamp(p.pitch+(down('ArrowUp')-down('ArrowDown'))*dt*1.4,-1.38,1.31)
 game.tick(dt,{x:pad.x+down('KeyD')-down('KeyA'),z:pad.z+down('KeyW')-down('KeyS'),aim,inspect:watch||keys.has('KeyQ'),run:Math.hypot(pad.x,pad.z)>.92||keys.has('ShiftLeft')||keys.has('ShiftRight')})
}
function advance(dt){
 if(mode!=='play')return
 const n=Math.ceil(dt*60)||1
 for(let j=0;j<n&&mode==='play';j++)simulate(dt/n)
 const {p,rain,time,threat,power}=game.s
 if(mode==='play'&&game.s.broadcast)audio.tape('b',36-game.s.left)
 audio.update({...p,rain,time,threat,indoor:inside(p.x,p.z),generator:power?{...engine,occluded:!!game.layout.space.blocked(p,engine)}:null})
 if(!game.s.walk&&time-lastSave>6)save()
 view.draw(Math.min(dt,.12),still);refresh()
}
function loop(now){
 if(mode!=='play')return
 const dt=clamp((now-last)/1000,.001,.1);last=now
 advance(dt)
 if(mode==='play')frameId=requestAnimationFrame(loop)
}
$('primary-action').onclick=()=>launch()
$('walk').onclick=()=>launch(true)
try{
 if(sessionStorage.getItem(prefix+'retry')){
  sessionStorage.removeItem(prefix+'retry')
  launch()
 }
}catch{}
for(const id of ['controls','options','new','credits','pause'])$(id).onclick=()=>panel(id)
sheet.onclick=e=>{const b=e.target.closest('button');if(b)panel(b.dataset.action)}
const bindings={KeyG:'throw',KeyB:'brace',KeyE:'use',Digit1:'axe',Digit2:'gun',KeyR:'reload',KeyH:'heal',KeyL:'light',KeyC:'crouch',Space:'attack'}
addEventListener('keydown',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey||e.repeat)return
 const k=e.code
 if(k==='Escape'||k==='KeyP'){
  e.preventDefault()
  if(mode==='play')panel('pause')
  else if(['map','read','pause'].includes(mode))resume()
  else if(['controls','options','credits','confirm'].includes(mode))panel(game?'pause':'menu')
  return
 }
 if((mode==='read'&&k==='KeyE')||(mode==='map'&&k==='KeyM')){resume();return}
 if(mode!=='play')return
 e.preventDefault();keys.add(k)
 if(k==='KeyM')panel('map')
 else if(k==='KeyF')fullscreen()
 else if(bindings[k])game.command(bindings[k])
})
addEventListener('keyup',e=>keys.delete(e.code))
function look(dx,dy,type){
 const p=game.s.p,mul=(type==='touch'?.0052:.0022)*sensitivity*(aim?.58:1)
 p.yaw-=dx*mul;p.pitch=clamp(p.pitch-dy*mul,-1.38,1.31)
}
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onpointerdown=e=>{
 if(mode!=='play')return
 if(e.pointerType==='mouse'&&document.pointerLockElement){
  if(e.button===2)aim=true;else if(e.button===0)game.command('attack')
  return
 }
 const stick=e.pointerType!=='mouse'&&e.clientX<innerWidth*.45
 if(stick)$('stick').style.cssText='left:'+(e.clientX-51)+'px;top:'+(e.clientY-51)+'px'
 if(e.button===2)aim=true
 pointers.set(e.pointerId,{stick,x:e.clientX,y:e.clientY,travel:0})
 canvas.setPointerCapture(e.pointerId)
}
addEventListener('mousemove',e=>{if(mode==='play'&&document.pointerLockElement)look(e.movementX,e.movementY,'mouse')})
canvas.onpointermove=e=>{
 const a=pointers.get(e.pointerId);if(!a||mode!=='play')return
 const dx=e.clientX-a.x,dy=e.clientY-a.y
 if(a.stick){
  const len=Math.max(39,Math.hypot(dx,dy));pad={x:dx/len,z:-dy/len}
  $('stick').firstElementChild.style.transform='translate('+pad.x*39+'px,'+(-pad.z*39)+'px)'
 }else{
  look(dx,dy,e.pointerType);a.x=e.clientX;a.y=e.clientY;a.travel+=Math.hypot(dx,dy)
 }
}
function release(e){
 if(e.button===2)aim=false
 const a=pointers.get(e.pointerId);if(!a)return
 if(a.stick){
  pad={x:0,z:0};$('stick').style.cssText='';$('stick').firstElementChild.style.transform=''
 }else if(a.travel<5&&e.pointerType==='mouse'&&e.type==='pointerup'&&!e.button&&mode==='play'){
  game.command('attack');capture()
 }
 pointers.delete(e.pointerId)
}
addEventListener('pointerup',release);addEventListener('pointercancel',release)
for(const b of document.querySelectorAll('#touch button'))b.onpointerdown=e=>{
 if(mode!=='play')return
 const a=b.dataset.do
 if(a==='watch'){watch=!watch;return}
 if(a==='aim'){aim=!aim;return}
 if(a==='map'){panel(a);return}
 watch=false;game.command(a)
}
document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement&&mode==='play'&&!touch)panel('pause')})
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&mode==='play')panel('pause')
 if(document.hidden)audio.pause(true)
 else if(mode==='read'||mode==='end')audio.pause(false)
})
addEventListener('blur',()=>{clearInput()})
addEventListener('pagehide',()=>{if(mode==='play')save();audio.pause(true)})
addEventListener('resize',()=>{if(view){view.resize();if(mode!=='play')view.draw(0,still)}})
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();save();overlay('error','Прерван вывод 3D',btn('Перезагрузить','home',true)+exit)})
function report(){
 if(!game)return {mode}
 const {p,infected,taken,rain,time,power,broadcast,left,end}=game.s
 return {mode,walk:!!game.s.walk,coords:'metres, north is -Z, east +X, yaw 0 looks north',player:p,goal:goal(game.s),time,rain,power,broadcast,left,end,
  focus:game.focus()?.id,items:items.filter(a=>!taken[a.id]&&dist(a,p)<18),infected:infected.filter(a=>dist(p,a)<28).map(({id,x,z,mode,hp})=>({id,x,z,mode,hp})),
  panels:game.layout.parts.filter(b=>b.hinge||b.hp<b.max||b.boards).map(({id,hp,boards,open})=>({id,hp,boards,open}))}
}
window.render_game_to_text=()=>JSON.stringify(report())
Object.defineProperty(window,'__AI_TEST_STATE__',{get:report,configurable:true})
window.advanceTime=ms=>{if(ms>0&&Number.isFinite(ms))advance(Math.min(ms,60000)/1000);last=performance.now()}
