// Only the private loopback preview loads this opt-in profile.
const defs={'field-select':{path:'frozen/field-select.wav',gain:.72,priority:2,cooldown:100},'field-order':{path:'frozen/field-order.wav',gain:.85,priority:5},refusal:{path:'refusal.wav',gain:.78,priority:4,cooldown:350},'operation-result':{path:'operation-result.wav',gain:.85,priority:7}};
export function createAudioTrial(){
 let ctx=null,master=null,player=null,enabled=false,busy=false,epoch=0,volume=.7,status='Выключено',entries=[],seen=new Set(),recent=new Map();
 const record=(id,outcome)=>{entries.push({id,outcome});if(entries.length>128)entries.shift()};
 const show=()=>{const e=document.getElementById('bow-audio-status');if(e)e.textContent=status;const b=document.getElementById('bow-audio-toggle');if(b){b.disabled=busy;b.textContent=enabled?'Выключить звуки':'Включить звуки';b.setAttribute('aria-pressed',String(enabled))}};
 async function stop(){epoch++;enabled=false;busy=false;player?.destroy();player=null;const c=ctx;ctx=null;master=null;status='Выключено';show();if(c&&c.state!=='closed')await c.close().catch(()=>{})}
 async function start(){
  if(busy||enabled)return;const generation=++epoch;busy=true;status='Загрузка проверенных звуков…';show();let c,p;
  try{
   const C=globalThis.AudioContext||globalThis.webkitAudioContext;if(!C)throw Error('Web Audio недоступен');
   c=new C();ctx=c;await c.resume();if(generation!==epoch)return;
   const mod=await import('/audio-evidence/frozen/sound-family.js');if(generation!==epoch)return;
   master=c.createGain();master.gain.value=volume;master.connect(c.destination);
   p=mod.createSoundFamilyPlayer({context:c,destination:master,maxVoices:4,maxBuffers:4,random:()=>.5,families:Object.fromEntries(Object.entries(defs).map(([id,d])=>[id,{variants:['/audio-evidence/'+d.path],pitchCents:0,gainSpread:0}]))});
   player=p;for(const id of Object.keys(defs)){if(!await p.preload(id))throw Error('Ресурс недоступен: '+id);if(generation!==epoch)return}
   enabled=true;status='Готово · экспериментальный звуковой профиль';
  }catch(e){if(generation===epoch){await stop();status='Звук недоступен. Запустите лаунчер с --audio-fetch.';show()}}
  finally{if(generation===epoch){busy=false;show()}else{p?.destroy();if(c&&c.state!=='closed')await c.close().catch(()=>{})}}
 }
 async function cue(id,key){
  const d=defs[id];if(!d)return;
  if(!d.cooldown){const token=id+':'+key;if(seen.has(token)){record(id,'duplicate');return}seen.add(token);if(seen.size>1024)seen.delete(seen.values().next().value)}
  else{const token=id+':'+(id==='field-select'?'selection':key),now=performance.now();if(recent.has(token)&&now-recent.get(token)<d.cooldown){record(id,'debounced');return}recent.set(token,now);while(recent.size>128)recent.delete(recent.keys().next().value)}
  const current=player;if(!enabled||!current||volume===0){record(id,'silent');return}
  try{const ok=await current.play(id,{gain:d.gain,priority:d.priority,canStart:()=>enabled&&player===current&&volume>0});record(id,ok?'played':'dropped')}catch{record(id,'dropped')}
 }
 return {cue,stop,html:()=>'<section class="battle-detail"><h3>Звук · эксперимент</h3><button id="bow-audio-toggle" aria-pressed="'+enabled+'">'+(enabled?'Выключить звуки':'Включить звуки')+'</button><label>Громкость <input id="bow-audio-volume" type="range" min="0" max="1" step=".05" value="'+volume+'"></label><p id="bow-audio-status" role="status">'+status+'</p></section>',
 bind(){const b=document.getElementById('bow-audio-toggle'),v=document.getElementById('bow-audio-volume');if(!b||!v)return;b.onclick=()=>enabled?stop():start();v.oninput=()=>{volume=+v.value;if(master&&ctx)master.gain.setTargetAtTime(volume,ctx.currentTime,.012);if(!volume)player?.stopAll()};show()},
 stats:()=>({enabled,busy,volume,status,entries:entries.map(x=>({...x})),player:player?.stats??null})};
}
