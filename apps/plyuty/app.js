import {installMobileRuntime} from '../../shared/mobile-runtime.js'
import {createWorkshopMode} from '../../shared/workshop-mode.js'
import {firearm,shoveLeaf} from './combat.js'
import {roleOf} from './enemies.js'
import {Game,goal,texts} from './game.js'
import {Descent} from './descent.js'
import {fieldbook} from './fieldbook.js'
import {chart} from './map.js'
import {makeView} from './view.js'
import {Soundscape} from './audio.js'
import {engine,inside,items} from './layout.js'
import {atlas} from './atlas.js'
import {landing} from './district.js'
import {dryLand} from './terrain.js'
import {dist,clamp,overlap} from './physics.js'

// serviceWorker.register('./sw.js') is owned by shared/update-manager.js.
installMobileRuntime()
createWorkshopMode({
 appName:'PLYUTY — After the Silence',
 version:'1.7.0',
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
let leanTouch=null
let pointers=new Map(),keys=new Set(),pad={x:0,z:0},aim=false,watch=false
const btn=(label,action,primary=false)=>'<button data-action="'+action+'" class="'+(primary?'gold':'')+'">'+label+'</button>'
const exit='<a class="link" href="../../">← Pocket Works</a>'
const back=()=>btn('Назад',game?'pause':'menu',true)
function notice(msg){$('notice').textContent=msg;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('notice').textContent='',3200)}
function save(force=false){
 if(!game||game.drop?.active||game.s.walk||game.s.end||game.s.p.health<=0)return
 saved=game.save()
 if(!write('continue',saved)){saveFault=true;notice('Хранилище недоступно. Игра идёт без записи.')}
 if(force||(!game.s.broadcast&&game.s.threat<.15&&game.s.p.health>.52)){
  checkpoint=saved;write('checkpoint',saved)
 }
 lastSave=game.s.time
}
function clearInput(){
 if(game)game.hand.next=null
 keys.clear();pointers.clear();leanTouch=null;pad={x:0,z:0};aim=watch=false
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
  else {game.continueSurvival();save(true)}
  const [title,...body]=texts[data]||['Тишина','За забором ещё слышны шаги.']
  overlay('end',title,body.map(t=>'<p>'+t+'</p>').join('')+btn(death?'С последней тихой минуты':'Остаться в Плютах',death?'retry':'resume',true)+(death?'':btn('В главное меню','home'))+exit)
 }
}
function showTitle(){
 stop('menu');$('new').hidden=!saved;$('primary-action').textContent=saved?'Продолжить':'Начать игру'
}
audio.setMuted(muted)
showTitle()

let page='pack',selected='pry'
function openPack(next='pack',feedback=''){
 page=next
 audio.play('page')
 overlay('gear','Полевой блокнот',fieldbook(game,page,selected,feedback,touch),true)
}
function travel(x,z,look){
 if(!game.s.walk)return
 const space=game.layout.space
 const dest=landing(x,z,(u,v)=>dryLand(u,v)&&!space.near(u,v,.48).some(b=>!b.pass&&overlap(b,u,v,.48)))
 if(!dest)return
 if(look)dest.yaw=Math.atan2(dest.x-look[0],dest.z-look[1])
 Object.assign(game.s.p,dest,{vx:0,vz:0,speed:0,pitch:-.053})
 space.surround(dest.x,dest.z)
 resume()
}
function panel(action){
 const s=game?.s,p=s?.p
 if(action?.startsWith('select-')){selected=action.slice(7);return openPack('work')}
 switch(action){
 case 'gear':case 'pack':openPack();break
 case 'threats':openPack('threats');break
 case 'work':openPack('work');break
 case 'make':{
  const problem=game.reason(selected)
  if(problem)return openPack('work',problem)
  if(game.craft(selected)){save();resume()}
  else openPack('work',game.reason(selected))
  break
 }
 case 'eat':case 'drink':case 'dress':case 'equip':{
  game.command(action==='dress'?'heal':action==='equip'?'switch':action)
  save();resume();break
 }
 case 'menu':showTitle();break
 case 'home':location.reload();break
 case 'retry':try{sessionStorage.setItem(prefix+'retry','1')}catch{} location.reload();break
 case 'resume':resume();break
 case 'new':overlay('confirm','Стереть сохранение?', '<p>Прежний маршрут и все изменения домов будут потеряны.</p>'+btn('Начать заново','erase')+back());break
 case 'erase':write('continue',null);write('checkpoint',null);saved=checkpoint=null;launch();break
 case 'pause':
  save();overlay('pause','Пауза','<p>'+(game.drop?.active?'Высадка в Плютах. '+(game.drop.label||'Приготовься к прыжку.'):goal(s))+'</p>'+btn('Продолжить','resume',true)+(game.drop?.active?btn('Перейти к высадке','skip'):btn('Карта','map')+(s.walk?'':btn('Рюкзак и крафт','gear')))+btn('Управление','controls')+btn('Настройки','options')+btn('В главное меню','home')+exit+(saveFault?'<p>Записать прогресс не удалось.</p>':''));break
 case 'skip':resume();actionInWorld('skip');break
 case 'map':case 'local':case 'atlas':{
  audio.play('page')
  const near=Math.abs(p.x)<146&&p.z> -148&&p.z<137
  if(action==='atlas'||!near||s.walk&&action!=='local'){
   const hint=s.walk?'Нажми на карту, чтобы начать прогулку с ближайшей дороги.':'Стрелка показывает твоё положение и направление взгляда.'
   overlay('map','Карта села',atlas(s)+'<div class="mapTools"><p>'+hint+'</p>'+
    (s.walk?btn('Поворот Малишка','go-bend')+btn('Музей','go-museum')+btn('Лугова','go-north')+btn('Київська','go-south'):'<p>'+goal(s)+'</p>'+(p.health<.98&&p.meds?btn('Перевязать рану','heal'):''))+
    (near?btn('План у дома','local'):'')+btn(touch?'Сложить карту':'Сложить карту · M','resume',true)+
    '<small>© OpenStreetMap contributors · ODbL<br>Планировка дворов и фасады реконструированы.</small></div>',true)
   if(s.walk)$('atlas').onclick=e=>{
    const m=$('atlas').getScreenCTM()
    if(!m)return
    const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse())
    if(pt.x>=-720&&pt.x<=720&&pt.y>=-1210&&pt.y<=1010)travel(pt.x,pt.y)
   }
   break
  }
  if(s.walk){
   overlay('map','Малишка',chart(s,game.built)+btn('Карта села','atlas')+btn('Сложить карту','resume',true),true)
   break
  }
  overlay('map','Плюти',chart(s,game.built)+btn('Карта села','atlas')+'<p>'+goal(s)+'</p><p id="stats">'+(p.health<.38?'Тяжёлое ранение':p.health<.98?'Ранен':'Без ран')+' · '+(p.water<.27?'Жажда':p.food<.25?'Голод':'Силы есть')+(p.bottle?touch?' · Есть бутылка':' · G бросить бутылку':'')+' · Бинты '+p.meds+' · Доски '+p.planks+'</p>'+
   (p.health<.98&&p.meds?btn('Перевязать рану','heal'):'')+btn(touch?'Сложить карту':'Сложить карту · M','resume',true),true);break
 }
 case 'go-bend':travel(2,-53,[17,-112]);break
 case 'go-museum':travel(271,-558,[262,-521]);break
 case 'go-north':travel(-204,-668,[-167,-745]);break
 case 'go-south':travel(-106,484,[-35,455]);break
 case 'heal':game.command('heal');resume();break
 case 'controls':overlay('controls','Управление',touch?
 '<p>Веди левым пальцем, чтобы идти. До упора — бег. Правым пальцем осматривайся. Наведи взгляд на предмет, чтобы взять его. Веди по кнопке «Ниже» вбок, чтобы выглянуть из укрытия. В приседе дверь приоткроется тихо. Встань и нажми ещё раз, чтобы пройти. Толчок распахнёт незапертую створку по ходу петель.</p><p>⇄ меняет оружие, ⊕ включает прицел, R перезаряжает. Включи блок перед укусом, затем сразу ударь в ответ. Толчок отбрасывает группу. Если схватили, несколько раз нажми «Вырваться» и отступай. На карте можно перевязать рану. В рюкзаке можно мастерить, есть и пить. Чтобы поставить стену или настил, выбери чертёж, найди место и подтверди. Замки открываются ключом или ломиком. Шум привлекает заражённых.</p>'+back():
 '<p>WASD · шаг &nbsp; Shift · бег &nbsp; C · присесть<br>Мышь или стрелки · обзор<br>E · взять, открыть, прочесть<br>В приседе E приоткрывает дверь или тихо закрывает её. Встань и нажми E, чтобы открыть полностью.<br>Z / X · выглянуть влево или вправо<br>V · толкнуть створку по ходу петель<br>M · карта &nbsp; I · рюкзак и крафт<br>E · прыжок или раскрытие купола<br>Enter · пропустить высадку</p><p>G · бросить приманку или бутылку<br>Левая кнопка · удар или выстрел<br>Правая · прицел или блок &nbsp; R · перезарядка<br>1 / 2 / 3 / 4 · топор / пистолет / дубинка / двустволка<br>V · толчок &nbsp; Блок + удар · сильный замах<br>Подними блок перед укусом и сразу контратакуй.<br>Если схватили, отступай и несколько раз нажми V или левую кнопку.<br>Q · часы и патроны &nbsp; L · фонарь<br>H · перевязка &nbsp; B · укрепить или починить</p><p>Стройка · E поставить, R повернуть, X отменить<br>Замок · ключ, ломик или удар по створке<br>Esc · пауза &nbsp; F · полный экран</p>'+back());break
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
 case 'credits':overlay('credits','Плюты','<p>Улицы, часть оград, водоёмы, рельеф и контуры строений основаны на открытых данных. Положение отдельных деревьев приблизительное.</p><p>Участок Малишка сверяли с панорамами мая 2015 года и фотографией поворота от апреля 2016 года. Фасады, дворы и интерьер реконструированы. Герои и события вымышлены. В этой главе доступен один жилой интерьер.</p><div class="sheetlinks"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors · ODbL</a><a href="./GEOGRAPHY.txt" target="_blank">Источники и точность</a></div>'+back());break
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
  if(!walk&&(!saved||reset)){game.land();game.drop=new Descent(game,audio)}
  game.story=forgiving
  view=await makeView(canvas,game,quality,n=>document.querySelector('progress').value=95*n)
  view.draw(.01,still)
  if(!saved||reset)save(true)
  resume();if(!game.drop?.active||reset)notice(reset?'Повреждённое сохранение. Начат новый маршрут.':walk?(touch?'Пауза → Карта · выбери начало прогулки':'M · карта села и выбор места прогулки'):touch?'Веди слева, чтобы идти. Справа — обзор.':'WASD · идти     E · действие     M · карта'+(walk?'':'     I · рюкзак'))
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
 const s=game.s,p=s.p,flight=game.drop?.active,placing=!!game.build
 const b=flight||placing||s.grapple?null:game.focus()
 const name=s.grapple?(touch?'Вырваться':'Вырваться · нажимай несколько раз'):flight?game.drop.label:placing?'Поставить':game.hand.inspect>.2?'':game.actionName(b)
 const hud=$('hud')
 hud.classList.toggle('flight',!!flight);hud.classList.toggle('placing',placing)
 $('radioLine').textContent=game.drop?.caption||''
 $('skip').hidden=!flight
 $('gear').hidden=!!s.walk||!!s.grapple
 $('placement').textContent=placing?[(game.preview()?.reason||''),touch?'':'R · поворот    X · отмена'].filter(Boolean).join('    '):''
 $('near').textContent=name?'E  ·  '+name:''
 $('take').hidden=!name;$('take').textContent=name
 $('strike').hidden=!!s.walk;$('swap').hidden=!!s.walk||!!s.grapple
 const gun=firearm(p.weapon)
 $('shove').hidden=!!s.walk
 $('shove').textContent=b?.hinge&&shoveLeaf(game)===b?(b.open?'Захлопнуть':'Распахнуть'):'Толчок'
 $('strike').textContent=s.grapple?'Толкай':gun?'Огонь':'Удар'
 const fixing=b?.hp<b?.max&&!b.boards
 $('brace').hidden=!(fixing&&(b.material==='metal'||b.kind==='metal')?p.scrap:p.planks)||!(b?.hinge||b?.kind==='glass'||b?.hp<b?.max)||!!b.open||!!b.ajar||!!s.walk
 $('brace').textContent=fixing?'Ремонт':'Доска'
 $('throw').hidden=!!s.grapple||!p.bottle&&!p.decoys
 $('throw').textContent=p.decoys?'Манок':'Бросок'
 $('reload').hidden=!gun||!!s.walk||!!s.grapple;$('aim').hidden=!!s.walk||!!s.grapple
 $('aim').classList.toggle('guard',!gun)
 $('aim').textContent=gun?'⊕':'Блок'
 $('aim').ariaLabel=gun?'Прицелиться':'Поднять блок'
 $('duck').hidden=!!s.grapple
 $('duck').textContent=leanTouch?.moved?'Наклон':p.crouch?'Встать':'Ниже'
 $('duck').classList.toggle('active',p.crouch)
 $('aim').classList.toggle('active',aim)
 $('dot').style.opacity=aim||b?'1':'.48'
}
function simulate(dt){
 const down=k=>keys.has(k)?1:0
 const p=game.s.p
 p.yaw+=(down('ArrowLeft')-down('ArrowRight'))*dt*1.89
 p.pitch=clamp(p.pitch+(down('ArrowUp')-down('ArrowDown'))*dt*1.4,-1.38,1.31)
 const movement={x:pad.x+down('KeyD')-down('KeyA'),z:pad.z+down('KeyW')-down('KeyS')}
 if(game.drop?.active){
  game.drop.tick(dt,movement)
  if(!game.drop.active)landed()
  return
 }
 game.drop?.after(dt)
 const lean=leanTouch?.value||down('KeyX')-down('KeyZ')
 game.tick(dt,{...movement,lean,aim,inspect:watch||keys.has('KeyQ'),run:Math.hypot(pad.x,pad.z)>.92||keys.has('ShiftLeft')||keys.has('ShiftRight')})
}
function advance(dt){
 if(mode!=='play')return
 const n=Math.ceil(dt*60)||1
 for(let j=0;j<n&&mode==='play';j++)simulate(dt/n)
 const {p,rain,time,threat,power}=game.s
 if(mode==='play'&&game.s.broadcast)audio.tape('b',36-game.s.left)
 if(!game.drop?.active)audio.update({...p,rain,time,threat,indoor:inside(p.x,p.z),generator:power&&dist(p,engine)<115?{...engine,occluded:!!game.layout.space.blocked(p,engine)}:null})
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
function landed(){
 clearInput();save(true)
 if(!touch)notice('WASD · идти   E · взять   I · рюкзак   M · карта')
}
function actionInWorld(a){
 if(mode!=='play')return
 if(game.drop?.active){
  if(a==='skip')game.drop.skip()
  else if(a==='use')game.drop.act()
  if(!game.drop.active)landed()
  return
 }
 if(game.build){
  if(a==='reload')a='rotate'
  if(a==='attack')a='use'
  if(!['use','cancel','rotate'].includes(a))return
 }
 if(game.s.grapple&&(a==='gear'||a==='map'))return
 if(a==='gear'||a==='map'){if(!game.s.walk||a==='map')panel(a);return}
 game.command(a)
 if(['use','eat','drink','brace'].includes(a))save()
}
$('skip').onclick=()=>actionInWorld('skip')
const bindings={KeyV:'shove',Digit4:'shotgun',Digit3:'club',KeyX:'cancel',KeyG:'throw',KeyB:'brace',KeyE:'use',Digit1:'axe',Digit2:'gun',KeyR:'reload',KeyH:'heal',KeyL:'light',KeyC:'crouch',Space:'attack'}
addEventListener('keydown',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey||e.repeat)return
 const k=e.code
 if(k==='Escape'||k==='KeyP'){
  e.preventDefault()
  if(mode==='play'&&game.build)actionInWorld('cancel')
  else if(mode==='play')panel('pause')
  else if(['map','read','pause','gear'].includes(mode))resume()
  else if(['controls','options','credits','confirm'].includes(mode))panel(game?'pause':'menu')
  return
 }
 if(mode==='gear'&&k==='KeyI'){e.preventDefault();resume();return}
 if((mode==='read'&&k==='KeyE')||(mode==='map'&&k==='KeyM')){resume();return}
 if(mode!=='play')return
 e.preventDefault();keys.add(k)
 if(game.drop?.active&&['KeyE','Space','Enter'].includes(k))actionInWorld(k==='Enter'?'skip':'use')
 else if(k==='KeyI'||k==='Tab')actionInWorld('gear')
 else if(k==='KeyM')actionInWorld('map')
 else if(k==='KeyF')fullscreen()
 else if(k==='KeyX'&&!game.build)return
 else if(bindings[k])actionInWorld(bindings[k])
})
addEventListener('keyup',e=>keys.delete(e.code))
function look(dx,dy,type){
 const p=game.s.p,mul=(type==='touch'?.0052:.0022)*sensitivity*(aim?.58:1)
 p.yaw-=dx*mul;p.pitch=clamp(p.pitch-dy*mul,-1.38,1.31)
}
canvas.oncontextmenu=e=>e.preventDefault()
// Mouse events, unlike pointerdown, fire for additional buttons while
// another is held. Keep the unlocked drag/tap fallback separate.
addEventListener('mousedown',e=>{
 if(mode!=='play'||(e.target!==canvas&&document.pointerLockElement!==canvas)||e.sourceCapabilities?.firesTouchEvents)return
 if(e.button===2)aim=true
 if(e.button===1){e.preventDefault();actionInWorld('shove')}
 if(e.button===0&&(document.pointerLockElement===canvas||e.buttons&2))actionInWorld('attack')
})
addEventListener('mouseup',e=>{if(e.button===2)aim=false})
canvas.onpointerdown=e=>{
 if(mode!=='play'||e.pointerType==='mouse'&&(document.pointerLockElement||e.button===1))return
 const stick=e.pointerType!=='mouse'&&e.clientX<innerWidth*.45
 if(stick)$('stick').style.cssText='left:'+(e.clientX-51)+'px;top:'+(e.clientY-51)+'px'
 if(e.button===2)aim=true
 pointers.set(e.pointerId,{stick,button:e.button,x:e.clientX,y:e.clientY,travel:0})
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
$('duck').onpointermove=e=>{
 if(leanTouch?.id!==e.pointerId)return
 const x=e.clientX-leanTouch.start
 if(Math.abs(x)>8)leanTouch.moved=true
 if(leanTouch.moved)leanTouch.value=clamp(x/28,-1,1)
}
function release(e){
 if(e.pointerId===leanTouch?.id){
  const tap=!leanTouch.moved&&e.type==='pointerup'
  leanTouch=null
  if(tap)actionInWorld('crouch')
  return
 }
 if(e.button===2)aim=false
 const a=pointers.get(e.pointerId);if(!a)return
 if(a.stick){
  pad={x:0,z:0};$('stick').style.cssText='';$('stick').firstElementChild.style.transform=''
 }else if(a.button===0&&a.travel<5&&e.pointerType==='mouse'&&e.type==='pointerup'&&!e.button&&mode==='play'){
  actionInWorld('attack');capture()
 }
 pointers.delete(e.pointerId)
}
addEventListener('pointerup',release);addEventListener('pointercancel',release)
for(const b of document.querySelectorAll('#touch button'))b.onpointerdown=e=>{
 if(mode!=='play')return
 const a=b.dataset.do
 if(a==='crouch'){
  leanTouch={id:e.pointerId,start:e.clientX,value:0,moved:false}
  b.setPointerCapture(e.pointerId)
  return
 }
 if(a==='watch'){watch=!watch;aim=false;return}
 if(a==='aim'){aim=!aim;watch=false;return}
 if(a==='switch')aim=false
 watch=false;actionInWorld(a)
}
document.addEventListener('pointerlockchange',()=>{
 if(document.pointerLockElement&&mode!=='play'){document.exitPointerLock();return}
 if(!document.pointerLockElement&&mode==='play'&&!touch)panel('pause')
})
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
 return {mode,phase:game.drop?.phase||'ground',altitude:game.drop?.altitude,caption:game.drop?.caption,placement:game.preview(),crafting:mode==='gear'?{page,selected}:undefined,walk:!!game.s.walk,coords:'metres, north is -Z, east +X, yaw 0 looks north',player:p,hands:{...game.hand},goal:goal(game.s),time,rain,power,broadcast,left,end,
  focus:game.drop?.active?null:game.focus()?.id,items:[...items,...game.loot].filter(a=>!taken[a.id]&&dist(a,p)<18),infected:infected.filter(a=>dist(p,a)<28).map(({id,x,z,mode,hp,stun,limp,calling,windup,rushing,attack})=>({id,x,z,mode,hp,stun,limp,calling,windup,rushing,attack,role:roleOf(id)})),
  panels:game.layout.parts.filter(b=>(!b.regional||dist(p,b)<35)&&(b.hinge||b.hp<b.max||b.boards)).map(({id,hp,boards,open,ajar,locked})=>({id,hp,boards,open,ajar,locked})),built:game.built.map(({kind,x,z,hp})=>({kind,x,z,hp}))}
}
window.render_game_to_text=()=>JSON.stringify(report())
Object.defineProperty(window,'__AI_TEST_STATE__',{get:report,configurable:true})
window.advanceTime=ms=>{if(ms>0&&Number.isFinite(ms))advance(Math.min(ms,60000)/1000);last=performance.now()}
