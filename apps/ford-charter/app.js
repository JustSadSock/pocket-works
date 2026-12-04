import { installMobileRuntime } from '../../shared/mobile-runtime.js';
import { createWorkshopMode } from '../../shared/workshop-mode.js';
import { FIRST_SEED,WEEKS,ORDERS,UPKEEP,REPAIR,SITES,GOODS,CROSSINGS,WEATHER,CHARTERS,
  EDGES,createGame,activeJobs,delivery,repairReason,crossingCost,done,step,outcome,restore } from './game.mjs';
import { icon, landmark, mapArt } from './art.mjs';

installMobileRuntime();
const KEY='pocket-works:ford-charter:book-v1';
const $=id=>document.getElementById(id);
let storageOK=true;
function load(){
  try {return JSON.parse(localStorage.getItem(KEY)||'null');}
  catch(e){if(e.name!=='SyntaxError') storageOK=false;return null;}
}
const saved=load();
let state=restore(saved)||createGame(FIRST_SEED);
let records=Array.isArray(saved?.records)?saved.records.filter(r=>Array.isArray(r)&&
  Number.isInteger(r[0])&&r[0]>=0&&r[0]<=0xFFFFFFFF&&Number.isInteger(r[1])&&r[1]>=0&&r[1]<500).slice(0,50):[];
let picked=null, lastPath=null, animation=0, resultReturnFocus=null;
let message=state.history.length?'Книга открыта с сохранённого места.':'';
const dialogs=['help','book','result'];
const money=n=>n>0?'+'+n:n<0?'−'+Math.abs(n):'0';
const iconMarkup=icon('coin');
const pose=(x,y)=>'--x:'+(x/6.4).toFixed(2)+'%;--y:'+(y/4.88).toFixed(2)+'%';
function persist(){
  try {localStorage.setItem(KEY,JSON.stringify({version:1,seed:state.seed,history:state.history,records}));}
  catch {storageOK=false;}
}
function note(text){
  message=text;
  $('last-event').textContent=storageOK?message:'Сохранение недоступно в этом браузере.';
}
function record(){
  const best=records.find(r=>r[0]===state.seed)?.[1]??0;
  records=[[state.seed,Math.max(outcome(state).score,best)],...records.filter(r=>r[0]!==state.seed)].slice(0,50);
}
function resolvePicked(jobs){
  if(picked?.kind==='receipt'&&!done(state)) return picked;
  if(picked?.kind==='cross'&&!done(state)) return picked;
  if(picked?.kind==='job'&&jobs.some(j=>j.id===picked.id)) return picked;
  return jobs.length?{kind:'job',id:jobs.find(j=>!delivery(state,j).reason)?.id??jobs[0].id}:null;
}
function press(active){return ' aria-pressed="'+active+'"';}
function goal(label,now,target,kind){
 return '<span class="goal '+(now>=target?'met':'')+'" aria-label="'+label+': '+now+' из '+target+'">'+
   icon(now>=target?'check':kind)+'<b>'+now+'/'+target+'</b><small>'+label+'</small></span>';
}
function redrawOverview(){
  const charter=CHARTERS[state.campaign.charter];
  $('series').textContent='Книга № '+state.seed;
  $('charter').textContent=charter.name;
  $('goals').innerHTML=goal('Поставки',state.delivered.length,charter.jobs,'seal')+
    goal('Города',state.served.length,charter.towns,'book')+goal('Серебро',state.silver,charter.silver,'coin');
  $('week').innerHTML=(done(state)?'Срок истёк':'Неделя '+(state.week+1)+' / '+WEEKS)+
    '<span aria-hidden="true" class="week-track">'+Array.from({length:WEEKS},(_,i)=>
    '<i class="'+(i<state.week?'past':i===state.week?'now':'')+'"></i>').join('')+'</span>';
  const forecast=i=>{const w=WEATHER[state.campaign.calendar[i].weather];return '<span>'+icon(w.icon)+w.name+'</span>';};
  $('forecast').innerHTML=done(state)?'Сезон окончен':forecast(state.week)+
    (state.week+1<WEEKS?icon('arrow','forecast-arrow')+forecast(state.week+1):'');
  $('forecast').setAttribute('aria-label',done(state)?'Сезон окончен':
    'Сейчас: '+WEATHER[state.campaign.calendar[state.week].weather].name+
      (state.week+1<WEEKS?'. Следующая неделя: '+WEATHER[state.campaign.calendar[state.week+1].weather].name:''));
  $('stocks').innerHTML='<span class="stock-lead">Запасы недели</span>'+GOODS.map((g,i)=>
    '<span>'+icon(g.icon)+g.name+' <b>'+state.stock[i]+'</b></span>').join('');
  $('orders').innerHTML=Array.from({length:ORDERS},(_,i)=>icon('seal',i<state.orders?'':'spent')).join('')+
    '<span>Указы '+state.orders+'/'+ORDERS+'</span>';
}
function drawMap(jobs,job,routeOption){
  const sites=SITES.map((site,i)=>{
    const target=job?.town===i?job:jobs.find(j=>j.town===i);
    const active=job?.town===i;
    const content=landmark(site.icon)+'<span class="name">'+site.name+'</span>'+
      (target?'<span class="town-dot">'+icon(GOODS[target.good].icon)+'</span>':'');
    const attrs=' class="point'+(active?' selected':'')+(state.served.includes(i)?' served':'')+
      '" style="'+pose(site.x,site.y)+'"';
    return target?'<button type="button"'+attrs+' data-ui-action="job" data-id="'+target.id+
      '" aria-label="'+site.name+' · заявка: '+GOODS[target.good].name+'"'+press(active)+'>'+content+'</button>':
      '<span'+attrs+' aria-hidden="true">'+content+'</span>';
  });
  const crossings=CROSSINGS.map((c,i)=>{
    const cost=crossingCost(state,i),closed=cost===null, active=picked?.kind==='cross'&&picked.id===i;
    $('edge-'+(EDGES.length-CROSSINGS.length+i)).dataset.closed=String(closed);
    $('edge-'+(EDGES.length-CROSSINGS.length+i)).dataset.repaired=String(state.repaired.includes(i));
    const content='<span class="cross-mark">'+icon(closed?'close':c.icon)+'</span><span class="name">'+c.label+'</span>';
    const attrs=' class="point cross'+(closed?' closed':'')+(active?' selected':'')+
      '" style="'+pose(c.x,c.y)+'"';
    return done(state)?'<span'+attrs+' aria-hidden="true">'+content+'</span>':'<button type="button"'+attrs+
      ' data-ui-action="cross" data-id="'+i+'" aria-label="'+c.name+' · '+(closed?'закрыто':cost+' серебра')+
      '"'+press(active)+'>'+content+'</button>';
  });
  $('markers').innerHTML=sites.concat(crossings).join('');
  const path=lastPath||routeOption?.path;
  $('trace').innerHTML=path?path.edges.map(({id})=>{
    const d=EDGES[id][3];
    return '<path class="trace-halo" d="'+d+'"/><path class="trace-core'+(lastPath?' trace-sent':'')+'" d="'+d+'"/>';
  }).join(''):'';
}
function drawLedger(jobs,job,routeOption){
  $('jobs').innerHTML=jobs.length?'<h3 class="jobs-label">Заявки на поставку</h3>'+jobs.map(j=>
    '<button class="job-row" type="button" data-ui-action="job" data-id="'+j.id+'"'+press(job?.id===j.id)+'>'+
      icon(GOODS[j.good].icon,'goods')+'<span><span class="job-title">'+SITES[j.town].name+' · '+GOODS[j.good].name.toLowerCase()+
      '</span><small'+(j.until===state.week?' class="urgent"':'')+'>'+
      (j.until===state.week?'До конца недели':'Срок: неделя '+(j.until+1))+'</small></span>'+
      '<span class="earn">'+j.reward+iconMarkup+'</span></button>').join(''):
    '<p class="empty">'+(done(state)?'Торговая книга закрыта.':'Все заявки этой недели закрыты.')+'</p>';
  let content='';
  if(job){
    const cross=routeOption.path?.edges.find(e=>EDGES[e.id][2]<0);
    const via=cross?CROSSINGS[-EDGES[cross.id][2]-1].label:'';
    content='<div class="title-line"><h3>Поставка</h3>'+
      (routeOption.path?'<span class="net'+(routeOption.net<0?' loss':'')+'">'+money(routeOption.net)+' '+iconMarkup+'</span>':'')+
      '</div><p class="place-chain">'+SITES[job.good].name+' → '+SITES[job.town].name+'</p>'+
      (routeOption.path?'<p>Через '+via.toLowerCase()+' · дорога '+routeOption.path.cost+' · выплата '+job.reward+'</p>':'')+
      (routeOption.reason?'<p class="reason">'+routeOption.reason+'</p>':'')+
      '<button type="button" class="primary" id="primary-action" data-ui-action="deliver" data-id="'+job.id+'"'+
      (routeOption.reason?' disabled':'')+'>'+icon('seal')+'Отправить товар</button>';
  } else if(picked?.kind==='receipt'){
    const {job,net}=picked;
    const next=jobs.find(j=>!delivery(state,j).reason);
    content='<div class="title-line"><h3 class="receipt">Товар доставлен</h3><span class="net'+(net<0?' loss':'')+'">'+
      money(net)+' '+iconMarkup+'</span></div><p>'+SITES[job.town].name+' · '+GOODS[job.good].name.toLowerCase()+'</p>'+
      (next?'<button type="button" class="primary" id="primary-action" data-ui-action="job" data-id="'+next.id+'">'+
       icon('arrow')+'Следующая заявка</button>':'<p>Заверши неделю или выбери переправу.</p>');
  } else if(picked?.kind==='cross'){
    const i=picked.id,c=CROSSINGS[i],cost=crossingCost(state,i),reason=repairReason(state,i);
    content='<div class="title-line"><h3>'+c.name+'</h3></div>'+
      '<p class="place-chain">'+(cost===null?'Сейчас закрыто':'Проезд: '+cost+' серебра')+'</p>'+
      '<p>'+c.repair+'. '+c.benefit+'</p>'+
      (reason?'<p class="reason">'+reason+'</p>':'')+
      '<button type="button" class="primary" id="primary-action" data-ui-action="repair" data-id="'+i+'"'+
      (reason?' disabled':'')+'>'+icon('wrench')+'Улучшить · '+REPAIR+' серебра</button>';
  }
  $('action').hidden=!content;$('action').innerHTML=content;
  $('routes').innerHTML=done(state)?'':CROSSINGS.map((c,i)=>{
    const cost=crossingCost(state,i);
    return '<button type="button" data-ui-action="cross" data-id="'+i+'"'+press(picked?.kind==='cross'&&picked.id===i)+
      (cost===null?' class="closed"':'')+'>'+icon(cost===null?'close':c.icon)+'<span>'+c.label+
      ' · '+(cost===null?'закр.':cost)+'</span></button>';
  }).join('');
  $('routes').parentElement.hidden=done(state);
  $('turn-info').textContent=done(state)?'Книга № '+state.seed:state.orders?'Осталось указов: '+state.orders+' · содержание '+UPKEEP:'Содержание: '+UPKEEP+' серебра';
  $('end-week').dataset.uiAction=done(state)?'result':'week';
  $('end-week').innerHTML=(done(state)?'Смотреть итог':state.week===WEEKS-1?'Закрыть книгу':
     state.orders?'Завершить неделю':'Следующая неделя')+icon('arrow');
}
function render(){
  const jobs=activeJobs(state);
  picked=resolvePicked(jobs);
  const job=picked?.kind==='job'?jobs.find(j=>j.id===picked.id):null;
  const plan=job?delivery(state,job):null;
  redrawOverview();drawMap(jobs,job,plan);drawLedger(jobs,job,plan);
  note(message);
}
const motion=matchMedia('(prefers-reduced-motion: reduce)');
function stopVoyage(){
  cancelAnimationFrame(animation);
  $('voyage').setAttribute('visibility','hidden');
}
function voyage(path){
  stopVoyage();
  if(motion.matches||document.hidden) return;
  const pieces=path.edges.map(e=>{
    const svg=$('edge-'+e.id);
    return {...e,svg,length:svg.getTotalLength()};
  });
  const total=pieces.reduce((sum,p)=>sum+p.length,0), start=performance.now();
  const vessel=$('voyage');
  function frame(now){
    const progress=Math.min(1,Math.max(0,(now-start)/660));
    let distance=total*progress;
    for(const p of pieces){
      if(distance<=p.length+.001){
        distance=Math.min(distance,p.length);
        const point=p.svg.getPointAtLength(p.reverse?p.length-distance:distance);
        vessel.setAttribute('transform','translate('+point.x+' '+point.y+')');
        vessel.setAttribute('visibility','visible');break;
      }
      distance-=p.length;
    }
    if(progress<1&&!document.hidden&&!motion.matches) animation=requestAnimationFrame(frame);
    else vessel.setAttribute('visibility','hidden');
  }
  animation=requestAnimationFrame(frame);
}
function open(id){for(const name of dialogs) if(name!==id&&$(name).open) $(name).close(); if(!$(id).open) $(id).showModal();}
function showBook(){
  $('book-note').textContent='Текущая книга: № '+state.seed+'. Открытие новой заменит текущее прохождение.';
  $('seed-input').value=String(state.seed);$('seed-error').textContent='';
  open('book');
}
function fresh(seed){
  stopVoyage();lastPath=null;state=createGame(seed);picked=null;persist();
  for(const name of dialogs) if($(name).open) $(name).close();
  message='Открыта книга № '+seed+'.';render();
  $('jobs').querySelector('button')?.focus({preventScroll:true});
}
function randomBook(){
  const x=new Uint32Array(1);
  let seed;
  do{seed=crypto.getRandomValues(x)[0];}while(seed===state.seed);
  fresh(seed);
}
function showResult(){
  const score=outcome(state), charter=CHARTERS[state.campaign.charter];
  const labels=[
    'Поставки: '+state.delivered.length+' из '+charter.jobs,
    'Разные города: '+state.served.length+' из '+charter.towns,
    'Серебро: '+state.silver+' из '+charter.silver,
  ];
  $('result-title').textContent=score.won?'Печать остаётся у тебя':'Хартию не продлили';
  $('result-details').innerHTML='<p class="result-score">'+score.score+' очк.</p><p>Рекорд книги № '+state.seed+
    ': '+(records.find(r=>r[0]===state.seed)?.[1]??score.score)+'</p><ul class="result-goals">'+
    labels.map((label,i)=>'<li class="'+(score.goals[i]?'met':'unmet')+'">'+icon(score.goals[i]?'check':'close')+label+'</li>').join('')+
    '</ul><p>Просрочено заявок: '+state.expired+' · улучшено переправ: '+state.repaired.length+'</p>';
  resultReturnFocus=$('end-week');open('result');
}
const focusControl=(parent,verb,id)=>parent.querySelector('[data-ui-action="'+verb+'"][data-id="'+id+'"]')?.focus({preventScroll:true});
document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-ui-action]');
  if(!b||b.disabled) return;
  const id=Number(b.dataset.id);
  const action=b.dataset.uiAction;
  if(action==='close'){b.closest('dialog')?.close();return;}
  if(action==='help'||action==='book'||action==='result'){
    if(action==='help') open('help');else if(action==='book') showBook();else showResult();
    return;
  }
  if(action==='new'||action==='replay'){if(action==='new') randomBook();else fresh(state.seed);return;}
  if(action==='job'||action==='cross'){
    const parent=b.parentElement;stopVoyage();lastPath=null;picked={kind:action,id};render();
    if(parent===$('action')||parent.classList.contains('title-line')) $('primary-action')?.focus({preventScroll:true});
    else focusControl(parent,action,id);
    return;
  }
  const job=action==='deliver'?activeJobs(state).find(j=>j.id===id):null;
  const plan=job?delivery(state,job):null;
  const next=step(state,{type:action,id});if(next===state) return;
  stopVoyage();lastPath=plan?.path??null;state=next;
  if(done(state)) record();
  persist();
  if(job){
    picked={kind:'receipt',job,net:plan.net};
    message=SITES[job.town].name+': товар доставлен, '+money(plan.net)+' серебра.';
  } else if(action==='repair'){message=CROSSINGS[id].name+': улучшение готово.';}
  else{picked=null;message=done(state)?'Торговый сезон окончен.':'Наступила неделя '+(state.week+1)+'.';}
  render();
  if(done(state)){showResult();return;}
  if(action==='deliver'||action==='repair'){
    ($('primary-action')?.disabled?$('end-week'):$('primary-action')||$('end-week')).focus({preventScroll:true});
  }
  if(plan?.path) voyage(plan.path);
});
$('seed-form').addEventListener('submit',e=>{
  e.preventDefault();
  const value=$('seed-input').value.trim(), seed=Number(value);
  if(!/^\d{1,10}$/.test(value)||!Number.isInteger(seed)||seed>0xFFFFFFFF){
    $('seed-error').textContent='Введи целое число от 0 до 4294967295.';return;
  }
  fresh(seed);
});
$('result').addEventListener('close',()=>{if(done(state)) resultReturnFocus?.focus({preventScroll:true});});
document.addEventListener('visibilitychange',()=>{if(document.hidden) stopVoyage();});

$('map-art').innerHTML=mapArt();
for(const id of dialogs) $(id).querySelector('.x').innerHTML=icon('close');
render();
if(done(state)) showResult();

createWorkshopMode({
  appName: 'Право переправы',
  version: '0.1.0',
  cachePrefix: 'ford-charter-',
  storageNamespace: 'pocket-works:ford-charter',
  onReset() {
    records = [];
    fresh(FIRST_SEED);
  }
});
