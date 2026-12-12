import {
  installMobileRuntime
} from '../../shared/mobile-runtime.js';
import { createVersionedStore } from '../../shared/capabilities/storage.js';
import { createWorkshopMode } from '../../shared/workshop-mode.js';
import { watchConnectivity } from '../../shared/pwa-utils.js';

// serviceWorker.register('./sw.js') is owned by shared/update-manager.js.
installMobileRuntime();

const storage = createVersionedStore({
  namespace: 'pocket-works:embermark',
  version: 1,
  defaults: {}
});
import {paint,indexAt,strike,ignite} from './scene.js';
const $=id=>document.getElementById(id), canvas=document.querySelector('canvas');
const designs=[
 ['Первый луч','Гильдия зари',[69,69,69,69,66,63,59,51,35]],
 ['Лист ясеня','Лесной двор',[55,59,67,78,88,89,79,62,37]],
 ['Тихая волна','Капитан прилива',[81,75,64,58,61,73,80,67,39]],
 ['Ледяная игла','Хранитель севера',[88,82,76,68,60,54,48,40,29]],
 ['Два солнца','Дом близнецов',[88,93,80,64,60,73,91,82,49]],
 ['Сердце гор','Старейшина',[63,58,56,62,82,98,99,84,58]]
];
const blank=()=>({w:[42,42,42,42,42,42,42,36,25],heat:100,rings:0,hits:0,done:false});
let s=storage.get('game',null);
if(!s||!Array.isArray(s.w)||s.w.length!==9||!s.w.every(v=>Number.isFinite(v)&&v>=18&&v<=110)||
 !['heat','rings','hits','gold','level'].every(k=>Number.isSafeInteger(s[k])&&s[k]>=0)||s.heat>100||typeof s.done!=='boolean')
 s={...blank(),gold:0,level:0};
let sound=storage.get('sound',true),audio,hold=null,focus=-1,history=[];
const design=()=>designs[s.level%designs.length];
const goal=()=>design()[2].map((v,i)=>v+(s.level<6?0:Math.round(7*Math.sin(s.level*1.4+i*.9))));
const need=()=>Math.min(7,2+Math.floor(s.level/2));
const minimum=()=>Math.min(95,84+s.level);
const score=()=>Math.max(0,Math.round(100-goal().reduce((sum,v,i)=>sum+Math.abs(v-s.w[i]),0)/3));
const ready=()=>score()>=minimum()&&s.rings>=need();
function awaken(){
 if(!sound||!window.AudioContext)return;
 audio??=new AudioContext();
 if(audio.state==='suspended')audio.resume().catch(()=>{});
}
function ring(freq,p,clear=false){
 if(!sound||!audio)return;
 const t=audio.currentTime;
 for(const [ratio,vol,length] of [[.19,.19,.09],[1,.106,.52],[2.71,.059,.36],[4.18,.032,.21],[6.24,.018,.11]]){
 const o=audio.createOscillator(),g=audio.createGain();
 o.frequency.value=freq*ratio;
 if(ratio<1)o.frequency.exponentialRampToValueAtTime(38,t+.078);
 const end=t+length*(clear?2.1:1);
 g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(vol*(.45+p),t+.003);
 g.gain.exponentialRampToValueAtTime(.0001,end);o.connect(g).connect(audio.destination);o.start(t);o.stop(end)
 }
}
function hiss(duration){
 if(!audio||!sound)return;
 const b=audio.createBuffer(1,Math.floor(duration*audio.sampleRate),audio.sampleRate),d=b.getChannelData(0);
 for(let i=0;i<d.length;i++)d[i]=(Math.random()-.5)*.28*(1-i/d.length)**2;
 const src=audio.createBufferSource(),filter=audio.createBiquadFilter();src.buffer=b;
 filter.frequency.value=duration>.1?900:6000;src.connect(filter).connect(audio.destination);src.start()
}
function show(message){
 $('client').textContent='Заказ '+(s.level+1)+' · '+design()[1];
 $('title').textContent=design()[0];
 $('sound').textContent=sound?'Звук вкл':'Звук выкл';
 $('gold').textContent='◆ '+s.gold;
 const stat=(label,v,n)=>label+' <strong class="'+(v>=n?'ok':'')+'">'+v+'/'+n+'</strong>';
 $('stats').innerHTML='<span>'+stat('Форма',score(),minimum())+'</span><span>'+stat('Звон',s.rings,need())+'</span><span>'+(s.done?'Удары '+s.hits:'Жар '+s.heat+'%')+'</span>';
 $('hint').textContent=s.done?'Клеймо поставлено · +'+s.reward+' монет · '+(score()>=95?'Шедевр':'Заказ принят'):
 message||(ready()?'Можно ставить клеймо. Точнее форма — выше оплата.':
 s.heat<15?'Металл остыл. Верни жар.':!s.hits?'Зажми клинок и отпусти на зелёной метке для звона.':
 'Бей у пунктирного края. + расширяет, − сужает.');
 $('undo').hidden=$('fire').hidden=s.done;
 $('undo').disabled=!history.length;$('fire').disabled=s.heat===100;
 $('fire').className=s.heat<15?'lit':'';
 $('seal').disabled=!s.done&&!ready();$('seal').textContent=s.done?'Следующий заказ ›':'Клеймить';
 storage.set('game',s)
}
function force(t){return hold?Math.abs(1-Math.abs(((t-hold.start)/690)%2-1)):0}
function start(i,id){
 if(s.done||hold)return;
 awaken();
 if(s.heat<15){show('Сначала разогрей заготовку');ring(185,.1);return}
 hold={i,id,start:performance.now()};focus=-1;
 $('hint').textContent='Отпусти на зелёной метке · дольше замах — сильнее удар'
}
function remember(){history.push({...s,w:s.w.slice()});if(history.length>40)history.shift()}
function finish(id){
 if(!hold||hold.id!==id)return;
 const t=performance.now(),p=force(t),i=hold.i,clear=p>=.55&&p<=.8;
 hold=null;remember();
 const target=goal(), before=score();
 const amount=(7+30*p)*(.56+.44*s.heat/100)*Math.sign(target[i]-s.w[i]||1);
 s.w=s.w.map((v,k)=>Math.max(18,Math.min(110,Math.round(v+amount*([1,.19,.04][Math.abs(i-k)]||0)))));
 s.hits++;s.heat=Math.max(0,s.heat-Math.round(8+p*7));
 if(clear)s.rings=Math.min(need(),s.rings+1);
 strike(t,i,p);ring(478+i*28+s.heat*1.5,p,clear);hiss(.046);
 navigator.vibrate?.(Math.round(10+p*22));
 const delta=score()-before;
 show(ready()||s.heat<15?null:(clear?'Чистый звон! ':p<.55?'Лёгкий удар. ':'Тяжёлый удар. ')+
 (delta<0?'Перебор. Ударь ещё раз, чтобы сузить или расширить.':'Форма +'+delta+' · бей по участкам с + или −'))
}
function cancel(){if(hold){hold=null;show()}}
canvas.onpointerdown=e=>{
 if(e.button!==0||hold)return;
 canvas.setPointerCapture(e.pointerId);start(indexAt(e),e.pointerId)
};
canvas.onpointermove=e=>{if(hold?.id===e.pointerId)hold.i=indexAt(e)};
canvas.onpointerup=e=>finish(e.pointerId);
canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(hold?.id===e.pointerId)cancel()};
canvas.onkeydown=e=>{
 if(e.code==='Space'){e.preventDefault();if(!e.repeat){const pos=focus<0?4:focus;start(pos,'key');focus=pos}}
 if(!hold&&e.key.startsWith('Arrow')){e.preventDefault();focus=Math.max(0,Math.min(8,(focus<0?4:focus)+(['ArrowRight','ArrowUp'].includes(e.key)?1:-1)))}
};
canvas.onkeyup=e=>{if(e.code==='Space')finish('key')};
canvas.onblur=window.onblur=cancel;
$('undo').onclick=()=>{cancel();if(history.length){s=history.pop();show('Последнее действие отменено');awaken();ring(245,.2)}};
$('fire').onclick=()=>{cancel();remember();s.heat=100;ignite(performance.now());awaken();hiss(.87);show('Жар восстановлен · отпусти на зелёной метке')};
$('seal').onclick=()=>{
 cancel();awaken();
 if(s.done){s={...blank(),level:s.level+1,gold:s.gold};ring(370,.2)}
 else if(ready()){
 s.reward=score()+need()*5+Math.max(0,25-s.hits);s.gold+=s.reward;s.done=true;
 history=[];ignite(performance.now());ring(620,1,true);hiss(.53)
 }
 show()
};
$('sound').onclick=()=>{sound=!sound;storage.set('sound',sound);if(!sound)audio?.suspend();else{awaken();ring(530,.3)}show()};
show();
function frame(t){paint(t,s,goal(),hold,force(t),focus);requestAnimationFrame(frame)}
requestAnimationFrame(frame);
createWorkshopMode({
  appName: 'Клеймо',
  version: '0.1.0',
  cachePrefix: 'embermark-',
  storageNamespace: 'pocket-works:embermark',
  onReset() {
    storage.reset();
    location.reload();
    window.dispatchEvent(new CustomEvent('appdatareset'));
  }
});

watchConnectivity((online) => {
  document.documentElement.dataset.network = online ? 'online' : 'offline';
});

