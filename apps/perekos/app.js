import {installMobileRuntime} from '../../shared/mobile-runtime.js'
import {getPocketIdentity} from '../../shared/capabilities/identity.js'
import {DEFAULT_APPEARANCE,normalizeAppearance,decodeAppearance} from './avatar-profile.mjs'
import {MAGE_PIXEL_CLASSES} from './mage-pixel.mjs'
import {OnlineDuel,incomingCode,inviteCode} from './net-client.mjs'
import {titles as scenes} from './scenes.mjs'
import {openPractice,openTide,receiveTide,tideActive,refreshTideLooks,lostTide,setTideAudio} from './tide-play.mjs'
import {sound,unlock,silence} from './tide-sound.mjs'
import {installValley} from './valley.mjs'

installMobileRuntime()
const $=id=>document.getElementById(id)
const prefsKey='pocket-works:perekos:prefs'
const read=key=>{try{return JSON.parse(localStorage.getItem(key))}catch{return null}}
const prefs=read(prefsKey)||{}
const id=MAGE_PIXEL_CLASSES.includes(prefs.mage)?prefs.mage:'kindle'
let look=DEFAULT_APPEARANCE,rival,loading,rivalKey='',scene='menu'
const refresh=installValley(()=>({look,id}))
const audio={
 get:()=>prefs.sound!==false,
 set(value){
  prefs.sound=value
  $('menu-audio').setAttribute('aria-pressed',String(value))
  $('menu-audio').querySelector('use').setAttribute('href',value?'#sound':'#mute')
  try{localStorage.setItem(prefsKey,JSON.stringify(prefs))}catch{}
 }
}
audio.set(audio.get())
setTideAudio(audio)
$('menu-audio').onclick=()=>{unlock();audio.set(!audio.get());if(audio.get())sound(0);else silence()}

async function portrait(user,path){
 let social
 if(user?.complete){
  try{
   const res=await fetch(path,{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(3500)})
   if(res.ok)social=await res.json()
  }catch{}
 }
 return decodeAppearance(normalizeAppearance(user,social))
}
function updateIdentity(){
 if(loading)return loading
 loading=(async()=>{
  const me=await getPocketIdentity({force:true}).catch(()=>null)
  look=await portrait(me,'/pocket-social/me')
  $('identity').textContent=look.name
  refreshTideLooks(look,rival)
  if(scene==='menu')refresh()
 })().finally(()=>{loading=null})
 return loading
}
async function updateRival(view){
 const other=view.players.find(p=>p.id===view.seats[1-view.me])
 const key=other?.id||''
 if(rivalKey===key)return
 rivalKey=key;rival=undefined
 if(!other?.verified||!other.accountId)return
 const next=await portrait({id:other.accountId,complete:true,nickname:other.name,avatar:other.avatar},
  '/pocket-social/user?id='+encodeURIComponent(other.accountId))
 if(key===rivalKey&&net.active){rival=next;refreshTideLooks(look,rival)}
}
document.addEventListener('pocket-social:portrait',updateIdentity)
window.addEventListener('pageshow',event=>{if(event.persisted)updateIdentity()})
window.addEventListener('focus',()=>{if(scene==='menu')updateIdentity()})
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&scene==='menu')updateIdentity()})
updateIdentity()

function show(name){
 scene=name
 $('app').dataset.screen=name
 for(const key of ['menu','help','training','online-lobby'])$(key).hidden=name!==key
 if(name==='menu')refresh()
}
function home(){
 if(incomingCode())history.replaceState(null,'',location.pathname)
 show('menu')
 $('open-tide').focus({preventScroll:true})
}
$('tips').onclick=()=>show('help')
$('help-back').onclick=()=>{show('menu');$('tips').focus()}
$('practice').onclick=()=>{show('training');$('scene').focus()}
$('practice-back').onclick=()=>{show('help');$('practice').focus()}
scenes.forEach((name,i)=>$('scene').add(new Option(name,i)))
for(const key of ['watch','try']){
 $(key).onclick=()=>{
  if(net.active)net.leave()
  show('tide')
  openPractice(home,id,look,+$('scene').value,key==='watch')
 }
}
$('open-tide').onclick=()=>{
 if(net.active)net.leave()
 show('tide');openTide(home,id,look)
}

const message=text=>{$('net-feedback').textContent=text}
function busy(value){
 for(const el of $('net-choice').elements)el.disabled=value
}
function roster(players=[],disconnected){
 const box=$('net-players')
 box.replaceChildren()
 for(let i=0;i<2;i++){
  const p=players[i],label=document.createElement('span')
  label.textContent=p?(p.id===disconnected?'Нет связи':p.name):'Ждём друга…'
  box.append(label)
 }
}
function room(code){
 busy(false)
 $('net-choice').hidden=!!code
 $('net-room-info').hidden=!code
 $('net-copy-code').querySelector('strong').textContent=inviteCode(code)
 $('net-resume').hidden=!read('perekos-net:pocket-net:'+location.origin+'/pocketnet')?.roomId
 if(!code){rivalKey='';rival=undefined}
}
let incompatible=false
const net=new OnlineDuel({
 onRoom:room,
 onStatus:text=>{if(!incompatible&&scene==='online-lobby'&&text!=='В комнате')message(text)},
 onError:text=>{
  busy(false)
  if(!net.active){
   lostTide()
   room(null);show('online-lobby')
  }
  message(text)
 },
 onPresence:roster,
 onView(view){
  if(view.rulesVersion<21||view.me<0||view.phase!=='lobby'&&view.gameMode!=='confluence'){
   incompatible=true;net.leave()
   message('Эта комната из старой версии игры. Создайте новую.')
   return
  }
  void updateRival(view)
  if(view.match&&view.phase!=='lobby'){
   show('tide');receiveTide(view,net,home,look,rival)
   return
  }
  const host=view.seats[view.me]===view.host,full=view.seats.length===2&&view.seats.every(Boolean)
  $('net-start').hidden=!host||!full
  $('net-back').textContent='Покинуть комнату'
  message(!full?'Отправь другу код или ссылку.':host?'':'Друг запускает дуэль.')
  roster(view.players)
 }
})
// PocketNet creates the social invite asynchronously. Give it a real row in the room.
new MutationObserver(()=>{
 const invite=document.querySelector('body > .pw-net-social-invite')
 if(invite)$('social').append(invite)
}).observe(document.body,{childList:true})
function lobby(code=''){
 room(null);show('online-lobby')
 $('net-code').value=code
 $('net-back').textContent='В меню'
 message('')
}
function connect(kind,code){
 incompatible=false;unlock();busy(true)
 net.open(kind,code).catch(()=>{busy(false);message('Не удалось подключиться. Попробуй снова.')})
}
$('online-open').onclick=()=>lobby()
$('net-create').onclick=()=>connect('create')
$('net-resume').onclick=()=>connect('resume')
$('net-choice').onsubmit=e=>{
 e.preventDefault()
 const field=$('net-code'),code=field.value.trim().toUpperCase()
 if(!/^(?:[A-F0-9]{8}|[A-F0-9-]{36})$/.test(code)){
  message('Введите 8 символов из приглашения.');field.focus();return
 }
 field.blur();connect('join',code)
}
$('net-start').onclick=()=>net.send({type:'start',gameMode:'confluence'})
$('net-back').onclick=()=>{
 net.leave()
 home()
}
async function copy(link){
 const code=inviteCode(net.room)
 if(!code)return
 const text=link?location.origin+location.pathname+'?room='+code:code
 try{await navigator.clipboard.writeText(text);message(link?'Ссылка скопирована':'Код скопирован')}
 catch{message(text)}
}
$('net-copy-code').onclick=()=>copy(false)
$('net-copy-link').onclick=()=>copy(true)
window.addEventListener('keydown',e=>{
 if(e.code!=='Escape'||tideActive()||document.querySelector('.workshop-mode.is-open'))return
 if(scene==='help')$('help-back').click()
 else if(scene==='training')$('practice-back').click()
 if(scene==='online-lobby')$('net-back').click()
})
if(incomingCode())lobby(incomingCode())
