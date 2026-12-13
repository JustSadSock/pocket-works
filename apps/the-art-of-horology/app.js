import {installMobileRuntime} from '../../shared/mobile-runtime.js';
import {createWorkshopMode} from '../../shared/workshop-mode.js';
import {TYPES,PARTS,COST,ORDERS,clamp,initial,validSave,createMovement,health,readings,wind,shake,advance,action,blockers,evaluate,geometry,ratios} from './mechanics.js';
import {render,animate} from './renderer.js';
import {audio} from './audio.js';
function appMain(){
 installMobileRuntime();
 const $=id=>document.getElementById(id),KEY='pocket-works:the-art-of-horology:save-v1';
 const clone=x=>JSON.parse(JSON.stringify(x));
 let s=initial();try{const parsed=JSON.parse(localStorage.getItem(KEY));if(validSave(parsed))s=parsed}catch{}
 let page='bench',selected='case',dial=false,tech=false,exploded=0,explodedTarget=0,zoom=1,rotation=0,light=2.1,pan={x:0,y:0},speed=1,paused=false,dirty=true,last=performance.now(),lastUI=0,lastSave=0,report=null;
 const M=()=>s.movement, O=()=>ORDERS.find(o=>o.id===s.active);
 const names=id=>PARTS[id]?.name||id;
 const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const fmt=n=>Math.round(n).toLocaleString('ru');
 const button=(text,tool,cls='')=>`<button class="${cls}" data-tool="${tool}" data-native-press>${text}</button>`;
 const label=(k,v)=>`<div><span>${k}</span><strong>${v}</strong></div>`;
 const req=(k,v)=>`<div><span>${k}</span><b>${v}</b></div>`;
 function save(){try{localStorage.setItem(KEY,JSON.stringify(s));$('saveStatus').textContent='Сохранено локально'}catch{$('saveStatus').textContent='Хранилище недоступно'}}
 function note(msg,bad=false){$('notice').textContent=msg;$('notice').classList.toggle('bad',bad);if(bad)audio.effect('error')}
 function stats(){
  const m=M(),h=readings(m),o=O(),pct=h.capacity?clamp(m.turns/h.capacity):0;
  $('money').textContent=fmt(s.money)+' ₣';$('rep').textContent='Репутация '+s.rep;
  $('charge').style.width=pct*100+'%';$('chargeText').textContent=(pct*100).toFixed(0)+'% · '+m.turns.toFixed(2)+' об.';$('runState').textContent=h.running?'ХОД':'СТОП';
  const sec=Math.floor(((h.seconds%86400)+86400)%86400),clock=[Math.floor(sec/3600),Math.floor(sec/60)%60,sec%60].map(n=>String(n).padStart(2,'0')).join(':');
  $('clockStats').innerHTML=label('Время',clock)+label('Точность',h.running?(h.rate>0?'+':'')+Math.round(h.rate)+' с/сут':'—')+label('Запас при полном заводе',h.reserve.toFixed(1)+' ч')+label('Эффективность',Math.round(h.efficiency*100)+'%')+(s.equipment||s.lab?label(m.spec.pendulum?'Размах маятника':'Амплитуда',h.amplitude.toFixed(0)+'°')+label('Ошибка ритма',h.beatError.toFixed(2)+' мс')+label('Частота',(h.frequency*3600).toFixed(0)+' пк/ч'):'');
  $('shake').hidden=!m.spec.automatic;$('testHour').textContent=s.equipment||s.lab?'Испытание +12 ч':'Испытание +1 ч';$('deliver').hidden=s.lab||!o;
  $('reportNote').textContent=s.lab?'Эксперименты не расходуют деньги.':o?'Проверьте часы, затем закройте корпус и сдайте заказ.':'Выберите новый заказ в журнале.';
 }
 function updateJournal(){const m=M(),o=O();$('jobtitle').textContent=s.lab?'Экспериментальная лаборатория':o?.title||'Работа завершена';$('jobclient').textContent=s.lab?'Свободная работа · без бюджета':o?.client||'Журнал заказов';$('story').textContent=s.lab?'Изменяйте передаточные отношения и проверяйте ход на реальном механизме.':o?.story||'Принятые работы хранятся в коллекции мастерской.';$('requirements').innerHTML=s.lab?req('Тип',m.spec.kind)+req('Секундное колесо','60 об/ч'):o?req('Оплата',o.pay+' ₣')+req('Точность','±'+o.limit+' с/сут')+req('Запас хода','≥ '+o.reserve+' ч')+req('Оригиналы','≥ '+Math.round(o.original*100)+'%')+req('Чистота','≥ '+Math.round(o.clean*100)+'%')+(o.auto?req('Автоподзавод','исправен'):''):req('Выполнено',s.done.length+' / '+ORDERS.length);$('caliber').textContent=m.spec.kind;$('movementName').textContent=m.spec.name;$('caseBtn').textContent=m.parts.case.installed?'Открыть крышку':'Закрыть крышку';stats()}
 function inspect(){
  const m=M(),p=m.parts[selected];if(!p){selected='case';return inspect()}
  const part=PARTS[selected],isCase=selected==='case',on=p.installed,seen=p.inspected;
  $('partTitle').textContent=selected==='balance'&&m.spec.pendulum?'Маятник':part.name;$('partState').textContent=on?(p.loose?'Ослаблено крепление':'Установлена'):'На лотке';
  let info=seen?label('Износ',Math.round(p.wear*100)+'%')+label('Загрязнение',Math.round(p.dirt*100)+'%')+label('Смазка',Math.round(p.oil*100)+'%')+label('Посадка',p.fit===1?'совместима':'не подходит')+label('Происхождение',p.original?'оригинал':'замена'):'Осмотрите деталь лупой, чтобы оценить её состояние.';
  if(seen&&selected==='balance')info+=label('Регулировка',Math.round(p.adjust)+' с/сут');
  if(part.kind==='gear'){const g=geometry(m).find(x=>x.id===selected);info+=label('Зубья колеса',g.z)+(g.pin?label('Триб',g.pin):'')+(tech?label('Отн. скорость',ratios(m)[selected].toFixed(2)+'×'):'')}
  if(on&&!isCase){const b=blockers(m,selected);if(b.length)info+=`<p>Доступ: ${esc(b.join(' · '))}</p>`;else if(m.turns>1e-6)info+='<p>Перед разборкой спустите пружину.</p>'}
  $('detail').innerHTML=info;
  let tools=button('Лупа','inspect','full');
  if(isCase){tools+=button(on?'Открыть крышку':'Закрыть крышку','open','primary full')+button('Очистить · 2 ₣','clean')+button('Полировать · 5 ₣','restore')}
  else if(on){if(part.kind==='screw')tools+=button(p.loose?'Затянуть винт':'Ослабить винт','screw','full');
   tools+=button('Извлечь','lift','primary full');
   if(selected==='balance'){tools+=button('− 50 с','regulate:-50')+button('+ 50 с','regulate:50')+button('− 5 с','regulate:-5')+button('+ 5 с','regulate:5')}
  }else{
   tools+=button('Установить','place','primary full')+button('Щётка · 2 ₣','clean')+button('Маслёнка · 3 ₣','oil')+button('Восстановить · 5 ₣','restore')+button('Заменить · '+COST[selected]+' ₣','replace');
   if(s.lab&&part.kind==='gear')tools+=button('Другой модуль','mismatch','full');
  }
  $('tools').innerHTML=tools.replaceAll(s.lab?' ₣':'\u0000',s.lab?'':'');
  $('partsList').innerHTML=Object.entries(m.parts).map(([id,part])=>`<button data-select="${id}" class="${id===selected?'chosen':''}"><span>${names(id)}</span><span>${part.installed?'на месте':'лоток'}</span></button>`).join('');
  const removed=Object.keys(m.parts).filter(k=>!m.parts[k].installed&&k!=='case');$('trayCount').textContent=removed.length;$('trayList').innerHTML=removed.length?removed.map(id=>`<button data-select="${id}" class="${id===selected?'primary':''}">${names(id)}</button>`).join(''):'<span class="empty">Снятые детали будут здесь.</span>';
 }
 function view(){const m=M();$('world').innerHTML=render(m,selected,dial,tech);dirty=true;$('dial').classList.toggle('on',dial);$('tech').classList.toggle('on',tech);$('exploded').classList.toggle('on',explodedTarget>0);$('viewLabel').textContent=dial?'ЦИФЕРБЛАТ':tech?'КИНЕМАТИКА':'ВИД СЗАДИ';$('zoomText').textContent=zoom.toFixed(1)+'×'}
 function refresh(){updateJournal();inspect();view();save()}
 function choose(id){if(!M().parts[id])return;selected=id;inspect();view()}
 function use(tool){
  const m=M(),[key,arg]=tool.split(':'),price=({clean:2,oil:3,restore:5,replace:COST[selected],mismatch:0})[key]||0;
  if(!s.lab&&price>s.money){note('Недостаточно средств для обслуживания.',true);return}
  if(key==='open')dial=false;
  const result=action(m,selected,key,Number(arg)||0);
  if(result.ok){if(!s.lab){s.money-=price;m.spent+=price}audio.effect(key);refresh();note(result.msg)}
  else note(result.msg,true);
 }
 function changePage(next){page=next;for(const b of document.querySelectorAll('[data-page]'))b.classList.toggle('active',b.dataset.page===next);$('bench').hidden=next!=='bench';$('deskPage').hidden=next==='bench';if(next==='bench'){refresh()}else renderPage();window.scrollTo(0,0)}
 function resetView(){zoom=1;rotation=0;pan={x:0,y:0};explodedTarget=0;view()}
 function beginOrder(id){const o=ORDERS.find(x=>x.id===id);if(!o||s.active||s.done.includes(id))return;const index=ORDERS.indexOf(o);if(index>s.done.length)return;s.lab=false;delete s.backup;s.active=id;s.movement=createMovement(o.type,o.faults);selected='case';dial=false;tech=false;report=null;resetView();changePage('bench');note('Новый заказ принят. Осмотрите механизм.')}
 function enterLab(m){if(!s.lab)s.backup={movement:clone(s.movement),active:s.active};s.lab=true;s.movement=m;selected='case';dial=false;tech=false;resetView();changePage('bench');note('Лаборатория: детали и обслуживание бесплатны.')}
 function leaveLab(){if(!s.lab)return;if(s.backup){s.movement=s.backup.movement;s.active=s.backup.active}else{s.movement=createMovement('pocket');s.active=null}delete s.backup;s.lab=false;selected='case';dial=false;resetView();changePage('bench');note('Рабочий заказ восстановлен.')}
 function reportHtml(result){return `<div class="report"><h2>${result.pass?'Работа принята':'Работа пока не принята'} · ${result.score}%</h2>${result.checks.map(c=>`<p class="${c.ok?'pass':'fail'}">${c.ok?'✓':'×'} ${c.label}: ${esc(c.value)}</p>`).join('')}</div>`}
 function renderPage(){
  const el=$('deskContent');
  if(page==='orders'){
   el.innerHTML=`<span class="eyebrow">ЖУРНАЛ КЛИЕНТОВ</span><h1>Заказы мастерской</h1><p>${s.active?'Один механизм на верстаке. Закончите действующий заказ прежде, чем принять новый.':'Выберите следующую работу.'}</p>${s.lab?'<button data-desk="return">Вернуться к заказу</button>':''}${report?reportHtml(report):''}<div class="ledger">${ORDERS.map((o,i)=>`<article><div><h2>${o.title}</h2><p>${o.client} · ${o.pay} ₣ · ±${o.limit} с/сут · ≥${o.reserve} ч</p><p>${o.story}</p></div><button data-order="${o.id}" ${s.done.includes(o.id)||s.active||s.lab||i>s.done.length?'disabled':''}>${s.done.includes(o.id)?'Принято':s.active===o.id?'На верстаке':i>s.done.length?'Закрыто':'Принять'}</button></article>`).join('')}</div><h2>Оборудование</h2><p>Хронокомпаратор показывает амплитуду, ошибку ритма, частоту и позволяет проводить 12-часовое испытание.</p><button class="primary" data-desk="equipment" ${s.equipment||s.money<85?'disabled':''}>${s.equipment?'Хронокомпаратор установлен':'Купить хронокомпаратор · 85 ₣'}</button>`;
  }else if(page==='lab'){
   const m=M(),type=s.lab?m.type:'pocket';el.innerHTML=`<span class="eyebrow">ЧЕРТЁЖНАЯ</span><h1>Калибр собственного изготовления</h1><p>Изменяйте числа зубьев и трибов. В каждой паре колёс модуль рассчитывается из межосевого расстояния; изменение передаточного отношения меняет реальный ход. Требуется ровно один оборот центрального колеса в час.</p>${s.lab?'<button data-desk="return">Вернуться к заказу</button>':''}<label>Архитектура<select id="designType">${Object.entries(TYPES).map(([k,v])=>`<option value="${k}" ${k===type?'selected':''}>${v.kind}</option>`).join('')}</select></label><div id="designFields" class="design-grid"></div><div class="report" id="designPreview"></div><button class="primary" data-desk="build">Собрать этот калибр</button><p class="tiny">Новая сборка заменит текущий эксперимент, но не ваш клиентский заказ.</p>`;
   renderDesign(type,s.lab?m.spec:null);
  }else if(page==='collection'){
   el.innerHTML=`<span class="eyebrow">АРХИВ МАСТЕРА</span><h1>Коллекция механизмов</h1><p>Снимки принятых часов сохраняются. Открывайте их в лаборатории, чтобы изучить движение, не меняя оригинал.</p><div class="ledger">${s.collection.length?s.collection.map((c,i)=>`<article><div><h2>${esc(c.title)}</h2><p>${esc(c.movement.spec.name)} · ${c.score}% · ${c.pay} ₣</p></div><button data-collection="${i}">Осмотреть</button></article>`).join(''):'<p>В витрине пока нет часов. Выполните первый заказ.</p>'}</div>`;
  }else if(page==='settings'){
   el.innerHTML=`<span class="eyebrow">МАСТЕРСКАЯ</span><h1>Настройки</h1><p>Звуки механизма, оригинальная камерная пьеса и приглушённое окружение имеют отдельные уровни.</p>${[['music','Музыка'],['fx','Механические звуки'],['ambient','Окружение']].map(([k,n])=>`<label>${n}<input type="range" min="0" max="1" step=".05" value="${s.vol[k]}" data-volume="${k}"></label>`).join('')}<button data-desk="mute">Отключить все звуки</button><h2>Сохранение</h2><p>Заказы, эксперимент, финансы, состояние деталей и коллекция сохраняются в этом браузере.</p><button data-desk="save">Сохранить сейчас</button><p class="tiny" id="settingsFeedback"></p>`;
  }
 }
 function renderDesign(type,spec){const base=spec||TYPES[type],field=(id,title,v,min,max)=>`<label>${title}<input type="number" id="${id}" min="${min}" max="${max}" step="1" value="${v}"></label>`;$('designFields').innerHTML=base.teeth.map((v,i)=>field('z'+i,['Барабан','Центральное','Промежуточное','Секундное'][i]+' · зубья',v,20,120)+field('p'+i,'Триб '+(i+1),base.pinions[i],6,45)).join('')+field('escZ','Анкерное · зубья',base.escape,10,45)+field('bph','Удары в секунду',base.beats,1,10);designPreview()}
 function designSpec(){const read=(id,a,b)=>clamp(Math.round(Number($(id).value)||a),a,b);return {teeth:Array.from({length:4},(_,i)=>read('z'+i,20,120)),pinions:Array.from({length:4},(_,i)=>read('p'+i,6,45)),escape:read('escZ',10,45),beats:read('bph',1,10)}}
 function designPreview(){const m=createMovement($('designType').value,{},designSpec()),h=health(m);$('designPreview').innerHTML=label('Расчётная частота',m.spec.beats*3600+' пк/ч')+label('Ход',Math.round(h.rate)+' с/сут')+label('Отношение барабан → спуск',Math.abs(h.ratios.escape).toFixed(1)+' : 1')+label('Запас',h.reserve.toFixed(1)+' ч')}
 function deliver(){const o=O();if(!o||s.lab)return;const result=evaluate(M(),o);report=result;
  if(result.pass){s.money+=o.pay;s.rep+=1;s.done.push(o.id);s.collection.push({title:o.title,movement:clone(M()),score:result.score,pay:o.pay});s.active=null;audio.effect('success');save();changePage('orders')}
  else{note('Заказ не соответствует требованиям. Отчёт открыт в журнале.',true);changePage('orders')}
 }
 $('caseBtn').addEventListener('click',()=>{selected='case';use('open')});
 $('wind').addEventListener('click',()=>{if(wind(M(),.8)){audio.effect('wind');stats();save();note(health(M()).running?'Анкерный механизм отпускает зубья.':'Пружина заведена. Если ход не начался, проверьте механизм.')}else note('Нет барабана или пружины.',true)});
 $('unwind').addEventListener('click',()=>{action(M(),'spring','unwind');dirty=true;audio.effect('screw');stats();inspect();save();note('Энергия пружины безопасно спущена.')});
 $('shake').addEventListener('click',()=>{if(shake(M())){audio.effect('wind');stats();save();note('Ротор передал энергию барабану.')}else note('Ротор не передаёт энергию.',true)});
 $('testHour').addEventListener('click',()=>{const m=M(),before=readings(m).seconds;let hours=s.equipment||s.lab?12:1;for(let i=0;i<hours;i++)advance(m,3600);const error=readings(m).seconds-before-hours*3600;dirty=true;stats();save();note('Испытание '+hours+' ч: отклонение '+Math.round(error)+' с. '+(health(m).running?'Ход продолжается.':'Механизм остановился.'))});
 $('deliver').addEventListener('click',deliver);
 $('dial').addEventListener('click',()=>{dial=!dial;view()});
 $('exploded').addEventListener('click',()=>{if(dial)dial=false;explodedTarget=explodedTarget?0:1;view()});
 $('tech').addEventListener('click',()=>{tech=!tech;if(tech)dial=false;view();inspect()});
 $('speed').addEventListener('click',()=>{speed=({1:4,4:16,16:.25,.25:1})[speed]||1;$('speed').textContent=speed+'×'});
 $('pause').addEventListener('click',()=>{paused=!paused;$('pause').textContent=paused?'Продолжить':'Пауза';$('pause').classList.toggle('on',paused)});
 $('light').addEventListener('click',()=>{light+=Math.PI/3;dirty=true});
 $('rotate').addEventListener('click',()=>{rotation=(rotation+30)%360;dirty=true});
 const scale=f=>{zoom=clamp(zoom*f,.75,6);$('zoomText').textContent=zoom.toFixed(1)+'×';dirty=true};
 $('zoomOut').addEventListener('click',()=>scale(1/1.3));$('zoomIn').addEventListener('click',()=>scale(1.3));$('resetView').addEventListener('click',resetView);
 document.addEventListener('pointerdown',()=>audio.start(),{capture:true,passive:true});
 document.addEventListener('click',ev=>{
  const b=ev.target.closest('button');if(!b)return;audio.start();audio.setVolumes(s.vol);
  if(b.dataset.page)changePage(b.dataset.page);
  else if(b.dataset.select)choose(b.dataset.select);
  else if(b.dataset.tool)use(b.dataset.tool);
  else if(b.dataset.order)beginOrder(b.dataset.order);
  else if(b.dataset.collection!=null){const c=s.collection[Number(b.dataset.collection)];if(c)enterLab(clone(c.movement))}
  else if(b.dataset.desk==='equipment'&&!s.equipment&&s.money>=85){s.money-=85;s.equipment=1;save();renderPage()}
  else if(b.dataset.desk==='return')leaveLab();
  else if(b.dataset.desk==='build'){const m=createMovement($('designType').value,{},designSpec());enterLab(m)}
  else if(b.dataset.desk==='mute'){s.vol={music:0,fx:0,ambient:0};audio.setVolumes(s.vol);save();renderPage()}
  else if(b.dataset.desk==='save'){save();$('settingsFeedback').textContent='Состояние сохранено.'}
 });
 $('deskContent').addEventListener('input',ev=>{const el=ev.target;if(el.dataset.volume){s.vol[el.dataset.volume]=Number(el.value);audio.start();audio.setVolumes(s.vol);save()}else if(el.id==='designType'){renderDesign(el.value)}else if(page==='lab'&&el.type==='number')designPreview()});
 const pointers=new Map();let gesture=null;
 const distance=()=>{const a=[...pointers.values()];return a.length>1?Math.hypot(a[1].x-a[0].x,a[1].y-a[0].y):0};
 const svg=$('watch');
 const compact=matchMedia('(max-width:690px)');
 const placePower=()=>{const block=$('powerBlock'),home=$(compact.matches?'powerMobile':'powerHome');if(block.parentElement!==home)home.append(block)};
 placePower();if(compact.addEventListener)compact.addEventListener('change',placePower);else compact.addListener(placePower);
 svg.addEventListener('pointerdown',e=>{if(e.button!==0)return;audio.start();pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===1)gesture={x:e.clientX,y:e.clientY,part:e.target.closest('[data-part]')?.dataset.part,moved:false};else{gesture.moved=true;gesture.distance=distance()}try{svg.setPointerCapture(e.pointerId)}catch{}});
 svg.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId)||!gesture)return;const prev=pointers.get(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});const box=svg.getBoundingClientRect(),unit=460/Math.min(box.width,box.height);
  if(pointers.size>1){const d=distance();if(gesture.distance>0)scale(d/gesture.distance);gesture.distance=d;gesture.moved=true}
  else if(gesture.moved||Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)>6){gesture.moved=true;pan.x=clamp(pan.x+(e.clientX-prev.x)*unit,-900,900);pan.y=clamp(pan.y+(e.clientY-prev.y)*unit,-900,900);dirty=true}
 });
 function endPointer(e,cancel=false){if(!pointers.has(e.pointerId))return;pointers.delete(e.pointerId);if(!pointers.size){if(!cancel&&gesture&&!gesture.moved&&gesture.part)choose(gesture.part);gesture=null}else if(gesture){gesture.moved=true;gesture.distance=distance()}}
 svg.addEventListener('pointerup',e=>endPointer(e));svg.addEventListener('pointercancel',e=>endPointer(e,true));svg.addEventListener('lostpointercapture',e=>endPointer(e,true));
 svg.addEventListener('wheel',e=>{e.preventDefault();scale(Math.exp(-e.deltaY*.0015))},{passive:false});
 let lastMeasured=0;
 function frame(t){const dt=Math.min(.12,Math.max(0,(t-last)/1000));last=t;
  if(!document.hidden){const m=M();let count=0;if(!paused&&page==='bench')count=advance(m,dt*speed);
   if(count){audio.effect('tick',m.beats%2);dirty=true}
   audio.update(page==='bench'&&health(m).running&&!paused);
   if(page==='bench'){if(Math.abs(exploded-explodedTarget)>.002){exploded+= (explodedTarget-exploded)*(matchMedia('(prefers-reduced-motion: reduce)').matches?1:Math.min(1,dt*8));dirty=true}else if(exploded!==explodedTarget){exploded=explodedTarget;dirty=true}
    if(dirty||(!paused&&health(m).running)){animate(svg,m,exploded,rotation,zoom,pan,light);dirty=false}
    if(t-lastUI>350){stats();lastUI=t}
   }
   if(t-lastSave>3000){save();lastSave=t}
  }
  requestAnimationFrame(frame)
 }
 window.addEventListener('pagehide',save);document.addEventListener('visibilitychange',()=>{if(document.hidden){save();audio.suspend()}else last=performance.now()});
 createWorkshopMode({appName:'The Art of Horology',version:'0.1.0',cachePrefix: 'the-art-of-horology-',storageNamespace: 'pocket-works:the-art-of-horology',onReset(){s=initial();report=null;selected='case';save();changePage('bench')}});
 audio.setVolumes(s.vol);refresh();requestAnimationFrame(frame);
}
appMain();
