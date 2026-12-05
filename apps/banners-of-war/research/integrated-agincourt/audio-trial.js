// Private, opt-in Banners of War consumer. Four command cues only.
import {EventLedger} from './audio-runtime/ledger.mjs';
import {Delivery} from './audio-runtime/delivery.mjs';
import {EventAuthority} from './audio-runtime/authority.mjs';
const defs={
 'field-select':{path:'frozen/field-select.wav',gain:.72,priority:20,ttl:1.8},
 'field-order':{path:'frozen/field-order.wav',gain:.85,priority:85,ttl:4},
 refusal:{path:'refusal.wav',gain:.78,priority:40,ttl:2},
 'operation-result':{path:'operation-result.wav',gain:.85,priority:95,ttl:5}
};
const LEDGER_KEY='pocket-works:banners-of-war:audio-ledger:v1',META_KEY='pocket-works:banners-of-war:audio-meta:v1',VOLUME_KEY='pocket-works:banners-of-war:audio-volume:v1',LOCK_NAME='pocket-works:banners-of-war:command-audio-writer-v1';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function volumeFromStorage(){try{const raw=localStorage.getItem(VOLUME_KEY);if(raw===null||typeof raw!=='string'||!raw.trim()||!/^(?:0(?:\.\d+)?|1(?:\.0+)?|\.\d+)$/.test(raw.trim()))return .7;const value=Number(raw);return Number.isFinite(value)&&value>=0&&value<=1?value:.7}catch{return .7}}
function actorFor(c){const lineage=JSON.stringify([c.battleId,c.branchId]);let h=14695981039346656037n;for(const b of new TextEncoder().encode(lineage)){h^=BigInt(b);h=BigInt.asUintN(64,h*1099511628211n)}return 'bow-'+h.toString(16).padStart(16,'0')}
function exclusiveLock(){
 if(!navigator.locks?.request)return Promise.reject(new Error('Web Locks недоступен'));
 let announce,fail,release;const ready=new Promise((resolve,reject)=>{announce=resolve;fail=reject}),held=new Promise(resolve=>{release=resolve});let request;
 try{request=navigator.locks.request(LOCK_NAME,{mode:'exclusive',ifAvailable:true},async lock=>{if(!lock){announce(false);return}announce(true);await held})}catch(e){return Promise.reject(e)}
 request.catch(fail);
 return ready.then(ok=>{if(!ok)throw Object.assign(new Error('Звуковой профиль уже активен в другой вкладке'),{code:'LOCK_BUSY'});return async()=>{release();await request}});
}
class GameDelivery extends Delivery{
 clearPending(){for(const lane of this.lanes){for(const r of lane.q){this.count.cancelled++;if(r.important)this.count.importantMissed++}lane.q.length=0}for(const r of this.pending.values())if(!r.started)r.controller.abort();this.active.clear()}
}
export function createAudioTrial(){
 let ctx=null,master=null,general=null,critical=null,delivery=null,ledger=null,authority=null,lockRelease=null;
 let enabled=false,busy=false,epoch=0,volume=volumeFromStorage(),status='Выключено',entries=[],pumpTimer=null,activeActor=null;
 let contextInfo={eligible:false,battleId:null,branchId:null,phase:'setup'},selectionAt=-Infinity,recentRefusals=new Map();
 const record=(id,outcome,sequence=null,priority=null,latency=null)=>{entries.push({id,outcome,sequence,priority,latency});if(entries.length>128)entries.shift()};
 const show=()=>{const s=document.getElementById('bow-audio-status'),b=document.getElementById('bow-audio-toggle'),v=document.getElementById('bow-audio-volume');if(s)s.textContent=status;if(b){b.disabled=busy;b.textContent=enabled?'Выключить звуки':'Включить звуки';b.setAttribute('aria-pressed',String(enabled))}if(v&&document.activeElement!==v)v.value=String(volume)};
 const eligibleActor=()=>contextInfo.eligible&&typeof contextInfo.battleId==='string'&&contextInfo.battleId.length>=8&&typeof contextInfo.branchId==='string'&&contextInfo.branchId.length>0?actorFor(contextInfo):null;
 async function stop(reason='Выключено'){
  epoch++;enabled=false;busy=false;if(pumpTimer!==null)clearInterval(pumpTimer);pumpTimer=null;
  const d=delivery;delivery=null;d?.close();general=null;critical=null;master=null;ledger=null;authority=null;activeActor=null;
  const c=ctx;ctx=null;const release=lockRelease;lockRelease=null;status=reason;show();
  if(c&&c.state!=='closed')await c.close().catch(()=>{});if(release)await release().catch(()=>{});
 }
 function updateContext(next={}){const previous=activeActor;contextInfo={eligible:!!next.eligible,battleId:next.battleId??null,branchId:next.branchId??null,phase:next.phase??'setup'};const current=eligibleActor();if((enabled||busy)&&(!current||current!==previous))void stop('Профиль остановлен: сценарий вне пилота')}
 async function start(){
  if(busy||enabled)return;if(!eligibleActor()){status='Профиль доступен только в одиночном локальном бою';show();return}
  const token=++epoch;busy=true;status='Загрузка проверенных звуков…';show();let c=null,release=null,g=null,k=null,d=null,l=null,a=null,m=null;
  try{
   const C=globalThis.AudioContext||globalThis.webkitAudioContext;if(!C)throw Error('Web Audio недоступен');c=new C();ctx=c;
   const resumePromise=c.resume(),lockPromise=exclusiveLock(),pair=await Promise.all([resumePromise,lockPromise]);release=pair[1];
   if(token!==epoch){await release();return}if(c.state!=='running')throw Error('AudioContext не перешёл в running');lockRelease=release;release=null;
   const actor=eligibleActor();if(!actor)throw Error('Сценарий изменился во время запуска');const lineage=JSON.stringify([contextInfo.battleId,contextInfo.branchId]);
   l=new EventLedger({read:()=>localStorage.getItem(LEDGER_KEY),write:v=>localStorage.setItem(LEDGER_KEY,v),maxActors:64});
   a=new EventAuthority({ledger:l,read:()=>localStorage.getItem(META_KEY),write:v=>localStorage.setItem(META_KEY,v),actor,lineage,maxActors:64});
   const mod=await import('/audio-evidence/frozen/sound-family.js');if(token!==epoch)throw Error('Запуск отменён');
   m=c.createGain();m.gain.value=volume;m.connect(c.destination);
   const family=id=>({[id]:{variants:['/audio-evidence/'+defs[id].path],pitchCents:0,gainSpread:0}});
   g=mod.createSoundFamilyPlayer({context:c,destination:m,maxVoices:3,maxBuffers:2,random:()=>.5,families:{...family('field-select'),...family('refusal')}});
   k=mod.createSoundFamilyPlayer({context:c,destination:m,maxVoices:1,maxBuffers:2,random:()=>.5,families:{...family('field-order'),...family('operation-result')}});
   for(const id of Object.keys(defs)){const player=defs[id].priority>=80?k:g;if(!await player.preload(id))throw Error('Ресурс недоступен: '+id);if(token!==epoch)throw Error('Запуск отменён')}
   if(eligibleActor()!==actor)throw Error('Сценарий изменился во время загрузки');
   ledger=l;authority=a;general=g;critical=k;master=m;delivery=d=new GameDelivery({ledger:l,general:g,critical:k,clock:()=>c.currentTime,ordinarySlots:3,criticalSlots:1,maxQueue:24});
   d.onStart=r=>record(r.family,'played',r.sequence,r.priority,Math.max(0,r.start-r.arrival));
   activeActor=actor;enabled=true;status='Готово · Command Audio Pilot';pumpTimer=setInterval(()=>{if(ctx===c&&c.state==='running')delivery?.pump()},20);
   c.addEventListener('statechange',()=>{if(ctx!==c)return;if(c.state==='running')delivery?.pump();else if(enabled){delivery?.clearPending();general?.stopAll();critical?.stopAll();void stop('Звук приостановлен; включите профиль повторно')}});
  }catch(e){if(token===epoch){await stop();status=e?.code==='LOCK_BUSY'?e.message:'Звук недоступен: '+(e?.message||'ошибка загрузки');show()}}
  finally{if(token===epoch){busy=false;show()}else{if(release)await release().catch(()=>{});if(c&&c!==ctx&&c.state!=='closed')await c.close().catch(()=>{})}}
 }
 function cue(id,key){
  const def=defs[id];if(!def)return;if(!contextInfo.eligible||!enabled||!ledger||!authority||!delivery||!ctx){record(id,'silent');return}
  const phase=contextInfo.phase;if(id==='field-select'&&!['deploy','plan'].includes(phase))return;if(id==='field-order'&&phase!=='compute')return;if(id==='operation-result'&&phase!=='result')return;if(id==='refusal'&&!['deploy','plan'].includes(phase))return;
  const now=performance.now(),token=String(key??'');
  if(id==='field-select'){if(now-selectionAt<100){record(id,'debounced');return}selectionAt=now}
  if(id==='refusal'){if(recentRefusals.has(token)&&now-recentRefusals.get(token)<350){record(id,'debounced');return}recentRefusals.set(token,now);while(recentRefusals.size>128)recentRefusals.delete(recentRefusals.keys().next().value)}
  let identity;try{identity=authority.issue(id+':'+token,{dedupe:id==='field-order'||id==='operation-result'})}catch(e){record(id,'dropped');void stop('Звуковой журнал недоступен');return}
  if(!identity){record(id,'duplicate');return}
  if(volume===0||ctx.state!=='running'){const claimed=ledger.claim(identity);record(id,claimed==='claimed'?'silent':claimed,identity.sequence,def.priority);return}
  try{const outcome=delivery.submit({...identity,family:id,priority:def.priority,ttl:def.ttl,gain:def.gain});if(outcome!=='queued')record(id,outcome,identity.sequence,def.priority);else delivery.pump()}
  catch(e){record(id,'dropped',identity.sequence,def.priority);void stop('Доставка звука остановлена')}
 }
 function playerStats(){if(!enabled)return null;const g=general?.stats??{},k=critical?.stats??{};return {voices:(g.voices||0)+(k.voices||0),pending:(g.pending||0)+(k.pending||0),buffers:(g.buffers||0)+(k.buffers||0),decodes:(g.decodes||0)+(k.decodes||0),accepted:(g.accepted||0)+(k.accepted||0),decodedBytes:(g.decodedBytes||0)+(k.decodedBytes||0),general:g,critical:k}}
 return {cue,stop,updateContext,html:()=>!eligibleActor()?'':'<section class="battle-detail" id="bow-audio-section"><h3>Звук · командный пилот</h3><button id="bow-audio-toggle" aria-pressed="'+enabled+'">'+(enabled?'Выключить звуки':'Включить звуки')+'</button><label>Громкость <input id="bow-audio-volume" type="range" min="0" max="1" step=".05" value="'+volume+'"></label><p id="bow-audio-status" role="status">'+status+'</p><small>Только четыре сигнала командного интерфейса. Профиль действует до закрытия вкладки или отключения.</small></section>',bind(){const b=document.getElementById('bow-audio-toggle'),v=document.getElementById('bow-audio-volume');if(!b||!v)return;b.onclick=()=>enabled?void stop():void start();v.oninput=()=>{volume=clamp(+v.value,0,1);try{localStorage.setItem(VOLUME_KEY,String(volume))}catch{}if(master&&ctx)master.gain.setTargetAtTime(volume,ctx.currentTime,.012);if(!volume){delivery?.clearPending();general?.stopAll();critical?.stopAll()}show()},show()},stats:()=>({enabled,busy,volume,status,eligible:!!eligibleActor(),entries:entries.map(x=>({...x})),player:playerStats(),delivery:delivery?{...delivery.count,queued:delivery.queued,activeReceipts:delivery.activeReceipts,voices:delivery.voices}:null,ledger:ledger?.stats??null,authority:authority?.stats??null})};
}
