import {installMobileRuntime} from '../../shared/mobile-runtime.js';
import {createWorkshopMode} from '../../shared/workshop-mode.js';
import {start,restore,sim,score,weather,timeLabel,KEY,HOURS,VALVES,BEDS} from './model.mjs';
installMobileRuntime();
const by=id=>document.getElementById(id);
const station=document.querySelector('.instrument'), menu=by('menu');
let state=start(), choice='rest', last='', flashTimer;
try { state=restore(JSON.parse(localStorage.getItem(KEY)))??state }catch{}
const persist=()=>{try{localStorage.setItem(KEY,JSON.stringify({seed:state.seed,history:state.history}))}catch{}};
const glyph={
 rest:'M3 10h18m-14 4h10M8 5h8',
 west:'M13 4v12m-8-6h13m-10-4-4 4 4 4m9-9h3v10h-3',
 both:'M12 4v12m0-6H3m9 0h9M6 7l-3 3 3 3m12-6 3 3-3 3',
 east:'M11 4v12m8-6H6m10-4 4 4-4 4M7 5H4v10h3',
 vent:'M3 13q9-11 18 0M5 16q7-7 14 0M10 5l2-3 2 3'
};
const icon=(path,cls='')=>'<svg class="'+cls+'" viewBox="0 0 24 20" aria-hidden="true" focusable="false"><path d="'+path+'" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
by('valves').innerHTML=VALVES.map(v=>'<button class="valve" type="button" id="valve-'+v.id+'" data-native-press aria-pressed="false" aria-label="'+v.name+': '+v.title+' · '+v.cost+' угля" title="'+v.title+'">'+icon(glyph[v.id])+'<span>'+v.name+'</span><small>'+(v.cost?'−'+v.cost+' угля':'без угля')+'</small></button>').join('');
const forecast=()=>{
 by('forecast').innerHTML=weather(state.seed).map(([temp,wind,fog],i)=>{
  const desc=[wind&&'ветер',fog&&'туман'].filter(Boolean).join(', ');
  const path=wind&&fog?'M2 5h12q5 0 3-3M5 9h12q4 0 3 3M2 14h12M6 18h13':wind?'M2 8h12q5 0 3-4m-12 8h13q5 0 3 4':fog?'M2 6h16M6 10h16M3 14h16':'';
  return '<li '+(i===state.step?'aria-current="step"':i<state.step?'data-past="true"':'')+' aria-label="'+timeLabel(i)+', '+temp+'°'+(desc?', '+desc:'')+'"><time>'+timeLabel(i)+'</time><strong>'+temp+'°</strong>'+(path?icon(path):'')+'</li>';
 }).join('');
};
const preview=()=>{
 let next=sim(state,choice);
 if(!next)return;
 const issues=[];if(next.dew>=5)issues.push('сырость');if(next.temps.some((t,i)=>t<BEDS[i].lo))issues.push('холод');if(next.temps.some((t,i)=>t>BEDS[i].hi))issues.push('перегрев');
 station.dataset.choice=choice;
 by('projection').innerHTML='Через час: <b>'+next.temps.join('° / ')+'° · '+next.dew+'/9</b>'+(issues.length?' · '+issues.join(', '):'');
 for(const v of VALVES)by('valve-'+v.id).setAttribute('aria-pressed',String(v.id===choice));
};
const render=()=>{
 const ended=state.step>=HOURS;
 by('hour').textContent=timeLabel(state.step);
 by('coal').textContent=state.coal;
 by('dew').textContent=state.dew+'/9';by('dew').parentElement.dataset.risk=String(state.dew>=5);
 for(const [i,key] of ['west','east'].entries()){
  by('temp-'+key).textContent=state.temps[i]+'°';
  by('bed-'+key).dataset.risk=String(state.temps[i]<BEDS[i].lo||state.temps[i]>BEDS[i].hi);
 }
 by('event').textContent=last;
 by('console').hidden=ended;by('result').hidden=!ended;
 forecast();
 if(ended){
  station.dataset.choice='rest';
  const points=score(state);
  by('result-title').textContent=points>=100?'Безупречный рассвет':points>=72?'Коллекция сохранена':'Тяжёлая ночь';
  by('result-copy').textContent=points+' очков · Стресс растений '+state.stress.join(' / ')+' · Угля осталось '+state.coal+'.';
 }else{
  if(!sim(state,choice))choice='rest';
  for(const v of VALVES)by('valve-'+v.id).disabled=v.cost>state.coal;
  preview();
 }
};
for (const v of VALVES) by('valve-'+v.id).addEventListener('click',()=>{choice=v.id;preview()});
by('advance').onclick=()=>{
 const next=sim(state,choice);if(!next)return;
 const used=choice;
 const delta=next.stress.map((s,i)=>s-state.stress[i]);
 state=next;persist();
 last=timeLabel(state.step)+' · '+(delta.some(Boolean)?'Стресс: '+delta.join(' / '):'Обе коллекции в порядке.');
 render();
 clearTimeout(flashTimer);station.removeAttribute('data-flash');
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
  requestAnimationFrame(()=>{station.dataset.flash=used;flashTimer=setTimeout(()=>station.removeAttribute('data-flash'),500)});
 }
 if(state.step===HOURS)by('replay').focus();
};
const restart=seed=>{state=start(seed);choice='rest';last='';persist();render();by('advance').focus()};
by('replay').onclick=()=>restart(state.seed);
by('new-night').onclick=()=>restart(crypto.getRandomValues(new Uint32Array(1))[0]);
by('open-menu').onclick=()=>{by('seed').value=state.seed;menu.showModal()};
by('close-menu').onclick=()=>menu.close();
by('seed-form').onsubmit=event=>{event.preventDefault();if(!event.currentTarget.reportValidity())return;menu.close();restart(by('seed').valueAsNumber)};
addEventListener('pagehide',persist);
createWorkshopMode({appName:'Ночная оранжерея',version:'0.1.0',cachePrefix: 'night-glasshouse-',storageNamespace: 'pocket-works:night-glasshouse',onReset:()=>restart(1)});
render();
