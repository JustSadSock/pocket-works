import {createWorkshopMode} from '../../shared/workshop-mode.js';
import {installMobileRuntime} from '../../shared/mobile-runtime.js';
import {Flight,chapters,clamp} from './flight.js';
import {Print} from './print.js';
import {Score} from './score.js';

installMobileRuntime();
const $=id=>document.getElementById(id);
const render=new Print($('world')),sound=new Score(),key='pocket-works:tsuru';
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const today=()=>Number(new Date().toISOString().slice(0,10).replaceAll('-',''));
const settings={music:82,effects:80,detail:'auto',buzz:true,unlocked:0,chapter:0,records:[0,0,0,0],day:today()};
let mode='home',back='home',game=null,heldId=null,last=0,time=0,acc=0,drawAt=0,slow=0,auto=2,toastId;
function toast(s){
  $('notice').textContent=s;$('notice').hidden=false;clearTimeout(toastId);
  toastId=setTimeout(()=>$('notice').hidden=true,3200);
}
try{
  const data=JSON.parse(localStorage.getItem(key));
  if(data){
    for(const k of ['music','effects','chapter','unlocked'])if(Number.isInteger(data[k]))settings[k]=clamp(data[k],0,k==='music'||k==='effects'?100:3);
    settings.chapter=Math.min(settings.chapter,settings.unlocked);
    if(['low','high','auto'].includes(data.detail))settings.detail=data.detail;
    if(typeof data.buzz==='boolean')settings.buzz=data.buzz;
    if(Array.isArray(data.records))settings.records=settings.records.map((_,i)=>Number.isSafeInteger(data.records[i])&&data.records[i]>0&&(i!==3||settings.day===data.day)?data.records[i]:0);
  }
}catch{toast('Не удалось прочитать рекорды. Можно играть без сохранения.')}
function save(){try{localStorage.setItem(key,JSON.stringify(settings))}catch{toast('Рекорды доступны до закрытия игры.')}}
function mix(){sound.mix(settings.music/100,settings.effects/100)}
mix();
function resize(){
  const w=innerWidth,h=innerHeight;
  const cap=settings.detail==='low'?1:settings.detail==='high'?2:auto;
  render.size(w,h,Math.max(.65,Math.min(devicePixelRatio||1,cap,Math.sqrt(3200000/(w*h)))),settings.chapter);
  render.draw(game,time,!reduced.matches);
}
window.addEventListener('resize',resize);
function chapter(index){
  settings.chapter=index;
  if(settings.day!==today()){settings.records[3]=0;settings.day=today()}
  $('prev').disabled=index===0;$('next').disabled=index>=settings.unlocked;
  $('name').textContent=['I','II','III','IV'][index]+'　'+chapters[index].name;
  $('record').textContent=settings.records[index]?'Рекорд · '+settings.records[index]:'';
  resize();
}
function screen(next,title='',text='',action=''){
  mode=next;heldId=null;acc=0;
  const home=next==='home',play=next==='flight',opts=next==='options';
  $('home').hidden=$('tune').hidden=!home;
  $('exit').hidden=play;$('hud').hidden=!play;$('sheet').hidden=home||play;
  $('options').hidden=$('diagnose').hidden=!opts;$('actions').hidden=opts;
  $('settings').hidden=next!=='pause';$('again').hidden=next==='loss';
  $('heading').textContent=title;$('copy').textContent=text;$('copy').hidden=!text;
  $('primary').textContent=action;
  if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
  if(next==='pause'||opts)$('primary').focus({preventScroll:true});
  drawAt=0;
}
function home(){
  game=null;chapter(settings.chapter);screen('home');sound.scene('menu');
}
function hud(){
  const g=game;
  const b=g.bells[g.next];
  const intro=g.chapter===0;
  let hint='';
  if(g.breach>=0)hint=g.breach<1.5?'Ещё три звона на бис':'';
  else if(g.time<1.6)hint='Позови кита · собери '+g.level.goal+' звонов';
  else if(intro&&g.next===0)hint=g.wet?'Держи до звона':'Зажми экран или пробел — вниз';
  else if(intro&&g.next===1)hint=g.held?'Отпусти — взлетишь':'Лети сквозь колокольчик';
  else if(intro&&g.next===2)hint='Короткое касание меняет высоту';
  else if(b?.gold&&g.chapter<2)hint=g.wet?'Отпусти для высокого взлёта':'Для взлёта коснись воды';
  else if(g.chapter>=2&&g.time<3.4)hint='Следи за порывами ветра';
  if(b?.fork&&g.breach<0)hint='Выбери один · золотой дороже вдвое';
  const count=g.count>=g.level.goal?'✓ '+g.count:g.count+' / '+g.level.goal;
  const streak=g.chain>1?'×'+g.chain:'';
  for(const [id,label] of [['count',count],['streak',streak],['lesson',hint]])if($(id).textContent!==label)$(id).textContent=label;
}
function event(name,b){
  const g=game;
  if(name==='bell'&&!reduced.matches)$('goal').animate?.([{transform:'scale(1.12)'},{transform:'scale(1)'}],{duration:220});
  if(name==='breach')sound.scene('breach');
  if(name==='finish'||name==='loss'){
    const won=g.won,i=g.chapter;
    const record=g.points>settings.records[i];
    if(record)settings.records[i]=g.points;
    if(won)settings.unlocked=Math.max(settings.unlocked,Math.min(i+1,3));
    save();
    sound.scene(won?'win':'loss');
    const title=won?['Кит услышал','За проливом','Путь пройден','Песня дня'][i]:'Море молчит';
    screen(won?'win':'loss',title,
      'Собрано '+g.count+' / '+g.bells.filter(b=>!b.bonus).length+' · серия '+g.bestChain+'\n'+(record?'Новый рекорд · ':'Счёт · ')+g.points+
      (won?'':'\nЗажми до воды и отпусти, чтобы взмыть.'),
      won&&i<3?(i===2?'Ветер дня':'Дальше'):'Ещё раз');
    $('again').hidden=!won||i===3;
  }
  sound.hit(name,b?.hit===-1?-.7:-.25,g.chain);
  if(settings.buzz&&navigator.vibrate&&['bell','skim','breach'].includes(name))navigator.vibrate(name==='breach'?[16,60,22]:8);
}
function start(i=settings.chapter){
  if(mode==='pause')sound.scene('menu');
  const phase=.08+2.75*(1-Math.cos(time*1.6));
  if(settings.chapter!==i){settings.chapter=i;resize()}
  if(settings.day!==today()){settings.records[3]=0;settings.day=today()}
  save();game=new Flight(i,settings.day,event);game.phase=phase;
  sound.unlock();sound.scene('flight',i);
  screen('flight');hud();
}
function pause(){
  if(mode!=='flight')return;
  game.press(false);sound.scene('pause');
  screen('pause','Пауза','Зажми, чтобы снизиться. Отпусти для взлёта. Касание воды даёт разгон.\nЗолотой звон приносит вдвое больше очков.','Продолжить');
}
function resume(){
  screen('flight');sound.unlock();sound.scene(game.breach>=0?'breach':'flight',game.chapter);
}
function options(){
  back=mode;screen('options','Настройки','','Готово');
}
function action(id,fn){
  $(id).onclick=()=>{sound.unlock();sound.hit('ui');fn()};
}
action('prev',()=>{chapter(settings.chapter-1);save()});
action('next',()=>{chapter(settings.chapter+1);save()});
action('tune',options);action('settings',options);
action('start',()=>start());action('pause',pause);
action('again',()=>start());action('menu',home);
function leaveOptions(){
  save();
  if(back==='home')home();
  else {mode='flight';pause()}
}
action('primary',()=>{
  if(mode==='options')leaveOptions();
  else if(mode==='pause')resume();
  else start(mode==='win'?Math.min(3,settings.chapter+1):settings.chapter);
});
for(const k of ['effects','music','buzz','detail']){
  const input=$(k);
  if(k==='buzz'){input.checked=settings.buzz;input.parentElement.hidden=!navigator.vibrate}
  else input.value=settings[k];
  input.oninput=()=>{
    settings[k]=k==='buzz'?input.checked:k==='detail'?input.value:+input.value;
    if(k==='detail')resize();else mix();
  };
  input.onchange=()=>{save();sound.hit('ui')};
}
const field=$('world');
field.oncontextmenu=e=>e.preventDefault();
field.onpointerdown=e=>{
  if(mode!=='flight'||heldId!==null||e.button!==0)return;
  e.preventDefault();heldId=e.pointerId;field.setPointerCapture(heldId);
  game.press(true);
};
field.onpointerup=field.onlostpointercapture=field.onpointercancel=e=>{
  if(heldId===e.pointerId){heldId=null;if(mode==='flight')game.press(false)}
};
window.addEventListener('keydown',e=>{
  if(e.repeat||document.querySelector('.workshop-mode.is-open'))return;
  if(e.code==='Escape'){
    if(mode==='flight')pause();else if(mode==='pause')resume();else if(mode==='options')leaveOptions();
    return;
  }
  if(e.code==='Space'||e.code==='ArrowDown'){
    if(mode==='home'&&e.target===document.body){e.preventDefault();start()}
    else if(mode==='flight'&&heldId===null){e.preventDefault();heldId=e.code;game.press(true)}
  }
});
window.addEventListener('keyup',e=>{
  if(e.code===heldId){heldId=null;if(mode==='flight')game.press(false)}
});
window.addEventListener('blur',pause);
document.addEventListener('visibilitychange',()=>{
  last=0;
  if(document.hidden){pause();sound.suspend()}else if(mode==='home'&&sound.ctx)sound.unlock()
});
window.addEventListener('pagehide',()=>{pause();sound.suspend()});
function frame(now){
  const delta=last?(now-last)/1000:0;last=now;
  if(!document.hidden&&(mode==='flight'||mode==='home')){
    const live=mode==='flight',dt=Math.min(.08,delta);
    if(live||!reduced.matches)time+=dt;
    if(live){
      acc+=dt;
      while(acc>=1/120&&mode==='flight'){acc-=1/120;game.step(1/120)}
      hud();sound.update(clamp((game.speed-.84)*1.65),clamp((game.y-.26)*2),game.dive,clamp(game.count/game.level.goal));
      slow=clamp(slow+(delta>.026?1:-.5),0,30);
      if(slow>=26&&auto>1&&settings.detail==='auto'&&render.q>1){
        auto=Math.max(1,render.q-.45);slow=0;resize();
      }
    }
    if(live||!drawAt||(!reduced.matches&&now-drawAt>32)){
      render.draw(game,time,!reduced.matches);drawAt=now;
    }
  }
  requestAnimationFrame(frame);
}
createWorkshopMode({
  appName: 'TSURU · Цуру', version: '1.0.0',
  cachePrefix: 'tsuru-', storageNamespace: 'pocket-works:tsuru',
  shortcut: false,
  onReset(){ location.reload() }
});
try{home();$('loading').hidden=true;requestAnimationFrame(frame)}
catch(e){$('loading').textContent='Не удалось открыть пейзаж. Перезагрузи игру.';$('exit').hidden=false;console.error(e)}
