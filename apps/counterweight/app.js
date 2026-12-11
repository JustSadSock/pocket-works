import {installMobileRuntime} from '../../shared/mobile-runtime.js';
import {createWorkshopMode} from '../../shared/workshop-mode.js';
import {masses,moment,puzzle,fresh,load,solved,put,next} from './model.mjs';
installMobileRuntime();
const storageNamespace = 'pocket-works:counterweight';
const $=s=>document.querySelector(s);
let state=fresh(),selected=0,volatile=false;
try{state=load(JSON.parse(localStorage.getItem(storageNamespace)||'null'));}catch{volatile=true;}
function save(){try{localStorage.setItem(storageNamespace,JSON.stringify(state));}catch{volatile=true;}}
const pins=Array.from({length:6},(_,i)=>{
 const p=i+1,b=document.createElement('button');b.className='pin';b.id='pin-'+p;b.textContent=p;
 b.onclick=()=>apply(selected,p);$('#pins').append(b);return b;
});
const weights=masses.map((m,i)=>{
 const b=document.createElement('button');b.className='mass';b.type='button';b.innerHTML='<span>'+m+'</span><small></small>';
 b.onclick=()=>{selected=i;render();};$('#weights').append(b);return b;
});
function apply(i,p){
 const n=put(state,i,p);
 if(n===state){if(!solved(state)&&state.pins[i]!==p)$('#feedback').textContent='Сначала сними одну из установленных гирь.';return;}
 state=n;$('#fixture').classList.add('has-moved');save();
 if(p&&state.pins.filter(Boolean).length<puzzle(state.id).count){
  const spare=state.pins.findIndex(x=>x===0);if(spare>=0)selected=spare;
 }
 render();
}
function render(){
 const {target,count}=puzzle(state.id), value=moment(state.pins), done=solved(state), used=state.pins.filter(Boolean).length;
 $('#number').textContent='Груз '+String(state.id).padStart(2,'0');
 $('#instruction').textContent=['','Уравновесь груз одной гирей.','Уравновесь груз двумя гирями.','Уравновесь груз тремя гирями.','Уравновесь груз четырьмя гирями.'][count];
 $('#target').textContent=target;$('#goal').textContent='/ '+target;$('#amount').textContent=value;
 $('#fixture').style.setProperty('--tilt',Math.max(-13,Math.min(13,(value-target)*1.6))+'deg');
 $('#fitted').innerHTML=state.pins.map((p,i)=>{
  if(!p)return '';
  const x=192+p*26,h=9+masses[i]*2.6,w=13+masses[i]*.8;
  return '<g transform="translate('+x+' 90)"><path d="M0 0v-5m-3 0h6" fill="none" stroke="#6c502e" stroke-width="2"/><path d="M'+(-w/2)+' -5h'+w+'l2 -'+h+'h-'+(w+4)+'z" fill="url(#metal)" stroke="#6a502a"/><text y="'+(-6-h*.29)+'" font-size="9" font-weight="700" fill="#322717" text-anchor="middle">'+masses[i]+'</text></g>';
 }).join('');
 $('#fixture').toggleAttribute('data-level',done);
 for(let i=0;i<pins.length;i++){
  const found=state.pins.indexOf(i+1);
  pins[i].toggleAttribute('data-used',found>=0);pins[i].disabled=done;
  pins[i].setAttribute('aria-label','Насечка '+(i+1)+(found>=0?', гиря '+masses[found]:''));
 }
 weights.forEach((b,i)=>{b.disabled=done;b.setAttribute('aria-pressed',String(i===selected));b.setAttribute('aria-label','Гиря '+masses[i]+(state.pins[i]?', насечка '+state.pins[i]:', в наборе'));b.querySelector('small').textContent=state.pins[i]?'№'+state.pins[i]:'в запасе';});
 $('#remove').disabled=done||!state.pins[selected];
 $('#feedback').textContent=done?'Балка в равновесии.':value===target?'Вес совпал. Нужное число гирь: '+count+'.':used<count?'Выбери гирю, затем насечку.':value<target?'Перевесь гирю дальше от опоры.':'Перевесь гирю ближе к опоре.';
 if(volatile)$('#feedback').textContent+=' Прогресс не сохранён.';
 $('#next').hidden=!done;
 $('#history').textContent=state.best?'Уравновешено грузов: '+state.best+'.':'В журнале пока нет уравновешенных грузов.';
 window.__AI_TEST_STATE__={phase:done?'complete':'play',id:state.id,pins:[...state.pins],value,target,used,required:count,completed:state.best};
}
 $('#remove').onclick=()=>apply(selected,0);
 $('#next').onclick=()=>{state=next(state);selected=0;save();render();pins[0].focus();};
 $('#guide').onclick=()=>$('#help').showModal();
createWorkshopMode({appId:'counterweight',appName:'Контргруз',cachePrefix: 'counterweight-', storageNamespace: 'pocket-works:counterweight',getState:()=>window.__AI_TEST_STATE__});
render();
