import {combatStateMark,drawCombatStates,drawFriendlyContact,friendlyContactPartners,hasFriendlyCongestion} from './combat-state-marks.js';
import {E} from '../../engine.js';
// Hand-authored SVG vocabulary. These are the native buttons, not proxy actions.
const glyphs={
 move:'<path d="M3 17h9V8h-3l7-6 7 6h-4v13H3z"/><path d="M6 17v-5h3"/>',
 attack:'<path d="m4 3 14 14 3-1-1 3 1 2-2-1-3 1 1-3L3 4zM20 3 6 17l-3-1 1 3-1 2 2-1 3 1-1-3L21 4z"/>',
 hold:'<path d="M12 3 21 6v7c0 4-5 7-9 9-4-2-9-5-9-9V6z"/><path d="M12 6v12M7 11h10"/>',
 retreat:'<path d="M20 20v-5c0-4-3-6-7-6H8v5L2 8l6-6v5h5c6 0 9 3 9 8v5z"/>',
 spear:'<path d="M4 21 17 8m-2-2 6-3-3 6z"/><path d="m7 18-2-2"/>',
 bow:'<path d="M6 3c12 0 15 10 4 18L6 3zm2 9h12m-3-3 3 3-3 3"/>',
 horse:'<path d="M4 20h15l-2-5 2-7-5-4-1-2-3 4-5 6 3 3 4-3-2 5z"/><path d="M15 8h1"/>',
 guard:'<path d="M12 3v18M12 4h9l-3 4 3 4h-9M8 21h8"/>',
 infantry:'<path d="M5 3h14v9c0 4-4 7-7 9-3-2-7-5-7-9z"/><path d="m8 15 8-8m-7 1 7 7"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',
 fit:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
 focus:'<circle cx="12" cy="12" r="6"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/>',
 herald:'<path d="M3 3h18v9c0 5-4 8-9 11-5-3-9-6-9-11z"/><path d="M7 8h10M12 5v12"/>'
};
const role=u=>u?.type==='guard'?'guard':u&&E.spec(u).horse?'horse':u&&E.spec(u).range?'bow':u?.type==='spear'||u?.type==='pike'?'spear':'infantry';
function svg(key){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+glyphs[key]+'</svg>'}
const by=id=>document.getElementById(id);
function decorate(button,key,label){if(!button)return;button.replaceChildren();button.insertAdjacentHTML('afterbegin',svg(key));const span=document.createElement('span');span.textContent=label;button.append(span);button.setAttribute('aria-label',label);button.title=label;}
export function mountCommandHUD(){
 const desk=by('desk'),line=desk.querySelector('.unitline'),title=line.firstElementChild;
 const crest=document.createElement('span');crest.id='hud-crest';crest.setAttribute('aria-hidden','true');crest.innerHTML=svg('herald');title.prepend(crest);
 if(document.documentElement.dataset.alderPresentation){
  const formation=document.createElement('small');formation.id='hud-formation';formation.hidden=true;
  by('unitstats').before(formation)
 }
 const details=document.createElement('details');details.id='hud-regiment-details';details.innerHTML='<summary>Состояние полка</summary>';details.append(by('command-context'));title.append(details);
 for(const [kind,label] of [['move','Марш'],['attack','Атака'],['hold','Удержать'],['retreat','Отход']])decorate(by('orders').querySelector('[data-kind="'+kind+'"]'),kind,label);
 for(const [id,label] of [['plus','Приблизить'],['minus','Отдалить'],['fit','Обзор'],['focus','Полк']])decorate(by(id),id,label);
 const tools=document.querySelector('.maptools'),extra=document.createElement('details');extra.id='hud-map-tools';extra.innerHTML='<summary aria-label="Настройки карты">Карта</summary><div></div>';const body=extra.lastElementChild;
 for(const id of ['layer','integrated-view','integrated-camera','integrated-status']){const node=by(id);if(node)body.append(node)}tools.append(extra);
 // Keep direct access to the native camera toggle for browser QA and keyboard.
 if(by('integrated-camera'))tools.insertBefore(by('integrated-camera'),extra);
 by('playback').insertAdjacentHTML('afterbegin','<div id="hud-playback-status" hidden><span id="hud-playback-phase" role="status"></span><output id="hud-playback-time" aria-label="Время раунда" aria-live="off"></output></div>');
 by('speed').setAttribute('aria-label','Скорость воспроизведения');
 const planning=by('planning');
 by('unitstats').insertAdjacentHTML('afterend','<small id="hud-plan-condition" hidden></small>');
 by('orders').insertAdjacentHTML('afterend','<output id="hud-plan-mode" hidden></output>');
 planning.insertAdjacentHTML('beforeend','<details id="hud-plan-tools" hidden><summary>Строй и параметры</summary></details>');
}
const roundTime=seconds=>{const t=Math.max(0,Math.floor(seconds));return Math.floor(t/60)+':'+String(t%60).padStart(2,'0')};

function updateBattleExecution(active,phase,time,playback){
 const execution=active&&['compute','play','replay'].includes(phase);
 document.documentElement.dataset.hudExecution=execution?phase:'';
 const status=by('hud-playback-status'),pause=by('pause'),speed=by('speed'),scrub=by('scrub'),skip=by('skip');
 status.hidden=!execution;
 const computing=execution&&phase==='compute';
 const finished=execution&&!!playback?.atEnd;
 pause.hidden=speed.hidden=scrub.hidden=skip.hidden=computing;
 pause.disabled=finished;
 skip.textContent=finished?(phase==='replay'?'Закрыть':playback.result?'К итогу':'К плану'):'К концу';
 if(!execution)return;
 if(computing)by('playback').hidden=false;
 const stage=computing?'Расчёт раунда':finished?(phase==='replay'?'Повтор завершён':'Раунд завершён'):playback.playing?(phase==='replay'?'Повтор':'Исполнение'):'Пауза';
 by('phase').textContent=stage;
 const phaseText=by('hud-playback-phase');
 if(phaseText.textContent!==stage)phaseText.textContent=stage;
 const clock=by('hud-playback-time');
 clock.hidden=computing;
 if(playback){
  const elapsed=roundTime(time-playback.startTime),duration=roundTime(playback.endTime-playback.startTime);
  clock.textContent=elapsed+' / '+duration;
  scrub.setAttribute('aria-label','Время раунда');
  scrub.setAttribute('aria-valuetext',elapsed+' из '+duration);
 }
}
const routePrompts={
 move:'Укажите точку или проведите маршрут.',
 attack:'Выберите цель или проведите маршрут.',
 retreat:'Укажите точку отхода или проведите маршрут.'
};
const routeHints=[
 'Нарисуйте маршрут пальцем. Нажмите ещё раз для отмены.',
 'Коснитесь вражеского полка или проведите маршрут.'
];
function updatePlanningHUD(planning,own,mode){
 const tools=by('hud-plan-tools'),parent=by('planning');
 const details=by('hud-regiment-details');
 if(tools.hidden===planning){
  const advanced=by('intent-advanced'),formation=by('intent-formation');
  if(planning){
   for(const item of [formation,advanced,details])if(item)tools.append(item);
  }else{
   for(const item of [advanced,formation])if(item)parent.insertBefore(item,tools);
   by('unitstats').parentElement.append(details);
   tools.open=false;
  }
  tools.hidden=!planning;
 }
 if(!own.length)tools.open=false;
 const condition=by('hud-plan-condition');
 condition.hidden=!planning||!own.length;
 if(!condition.hidden)condition.textContent=['Мораль','Строй','Усталость'].map((label,i)=>
  label+' '+by(['command-morale','command-cohesion','command-fatigue'][i]).value+'%'
 ).join(' · ');
 const prompt=by('hud-plan-mode'),message=planning&&own.length&&routePrompts[mode];
 const text=message||'';
 if(prompt.textContent!==text)prompt.textContent=text;
 const clear=by('clear'),clearLabel=message?'Отмена':'Сброс';
 if(clear.textContent!==clearLabel)clear.textContent=clearLabel;
 prompt.hidden=!message;
 const hint=by('maphint');
 if(message&&!parent.hidden&&routeHints.includes(hint.textContent))hint.textContent='';
}
export function updateCommandHUD({state,unit,selected,own,phase,mode,observer,playback}){
 const desk=by('desk');if(!desk)return;const active=!!state.custom&&!state.commandHierarchy&&!observer;
 document.documentElement.dataset.hudBattle=String(active);
 updateBattleExecution(active,phase,state.time,playback);
 desk.dataset.hudSelected=String(!!unit);desk.dataset.hudPhase=phase;desk.dataset.hudSide=String(unit?.side??0);
 const crest=by('hud-crest');if(crest){const key=role(unit);if(crest.dataset.role!==key){crest.dataset.role=key;crest.innerHTML=svg(key)}}
 const details=by('hud-regiment-details');if(details){details.hidden=!unit||unit.side!==0||!active;if(!unit)details.open=false}
 if(unit&&unit.side===0&&own.length&&active){const group=state.units.filter(u=>u.side===0&&selected.includes(u.id)),men=group.reduce((n,u)=>n+Math.round(u.n),0),max=group.reduce((n,u)=>n+u.initial,0);by('unitstats').textContent=men+' / '+max+' бойцов'+(group.length===1&&E.spec(unit).range?' · стрелы '+unit.ammo:'')+(unit.contact?' · контакт':'')+(unit.rout?' · бегство':'');}
 const formation=by('hud-formation');if(formation){
  formation.hidden=!unit;
  if(unit){
   const form=E.forms[unit.form]?.name;
   formation.textContent=selected.length>1?selected.length+' полка':[
    form,unit.rout?'Бегство':unit.contact?'В бою':phase==='play'&&Math.abs(unit.v||0)>.18?'Движение':null
   ].filter(Boolean).join(' · ')
  }
 }
 updatePlanningHUD(active&&phase==='plan',own,mode);
 for(const button of by('orders').children)button.setAttribute('aria-pressed',String(button.dataset.kind===mode));
}
const pathCache=new Map();function rolePaths(key){if(!pathCache.has(key))pathCache.set(key,Array.from(glyphs[key].matchAll(/<path d="([^"]+)"/g),m=>new Path2D(m[1])));return pathCache.get(key);}
function mark(g,key,x,y,size,color){
 g.save();g.translate(x,y);g.scale(size/24,size/24);g.strokeStyle=color;g.lineWidth=1.7;g.lineCap='round';g.lineJoin='round';
 for(const p of rolePaths(key))g.stroke(p);g.restore();
}
// Landscape captions share the occupied HUD and flag space.
export function planningAnnotations(canvas){
 if(!matchMedia('(orientation:landscape)').matches)return null;
 const compact=matchMedia('(max-width:1000px) and (max-height:520px)').matches;
 const map=canvas.getBoundingClientRect(),obstacles=[];
 let left=6,right=map.width-6;
 for(const box of document.querySelectorAll('#desk .unitline, #desk #planning, #desk .actionline, #battle .statusbar, #mapwrap .maptools, #hud-map-tools[open]>div, #maphint')){
  const rect=box.getBoundingClientRect();
  if(!rect.width||!rect.height)continue;
  const x=rect.left-map.left,y=rect.top-map.top;
  obstacles.push({x,y,w:rect.width,h:rect.height});
  if(compact&&box.matches('.unitline, #planning'))left=Math.max(left,x+rect.width+8);
  if(compact&&box.matches('.actionline'))right=Math.min(right,x-8);
 }
 return {compact,left,right,obstacles};
}
export function standardMarks({ctx:g,s,visible,projected:P,selected,k,dpr,colors,orders={},phase,sighting,orderInk}){
 const F=E.forState(s),w=g.canvas.width/dpr,h=g.canvas.height/dpr,used=[],statuses=[];
 const alder=document.documentElement.dataset.alderPresentation&&s.terrain.geography==='alder-reach-v1';
 const annotate=alder&&document.documentElement.dataset.hudBattle==='true'&&['plan','play','replay'].includes(phase);
 const selectedUnit=annotate&&phase==='plan'&&selected.size===1?visible.find(u=>selected.has(u.id)):null;
 const partners=friendlyContactPartners(s,selectedUnit);
 const isPartner=u=>u.side===0&&F.alive(u)&&partners.has(u.id);
 const flagPriority=u=>selected.has(u.id)?2:isPartner(u)?1:0;
 let congestion=null;
 const poly=(u,b=F.dims(u))=>{let c=Math.cos(u.a),n=Math.sin(u.a);return [[-b.d/2,-b.w/2],[b.d/2,-b.w/2],[b.d/2,b.w/2],[-b.d/2,b.w/2]].map(([x,y])=>P({x:u.x+x*c-y*n,y:u.y+x*n+y*c}))};
 const path=ps=>{g.beginPath();ps.forEach((q,i)=>i?g.lineTo(q.x,q.y):g.moveTo(q.x,q.y))};
 const toward=(a,b,len)=>{let d=Math.max(.001,Math.hypot(b.x-a.x,b.y-a.y));return {x:a.x+(b.x-a.x)*Math.min(.4,len/d),y:a.y+(b.y-a.y)*Math.min(.4,len/d)}};
 g.save();g.setTransform(dpr,0,0,dpr,0,0);g.lineJoin='round';g.lineCap='round';
 // Actual physical footprint, selected corners only: no tinted rectangle over miniatures.
 for(const u of visible){if(!selected.has(u.id))continue;const q=poly(u);
  for(let i=0;i<4;i++){const a=q[i],b=toward(a,q[(i+3)%4],13),c=toward(a,q[(i+1)%4],13);path([b,a,c]);g.strokeStyle='#2c2821';g.lineWidth=5;g.stroke();g.strokeStyle='#fff0c6';g.lineWidth=2.5;g.stroke();}
 }
 if(alder&&phase!=='result'&&k>=1.8)for(const u of visible){
  if(!selected.has(u.id)||(phase==='play'&&!u.contact))continue;
  const q=poly(u),a=q[1],b=q[2],pad=Math.min(14,Math.hypot(b.x-a.x,b.y-a.y)*.18);
  path([toward(a,b,pad),toward(b,a,pad)]);
  g.strokeStyle='#302923';g.lineWidth=4;g.stroke();
  g.strokeStyle=u.contact?'#e3a87a':'#d7b67b';g.lineWidth=1.8;g.stroke()
 }
 // Real native route endpoint and order target. No invented path or target visibility.
 if(phase==='plan'&&!orderInk)for(const u of visible){if(u.side!==0||!selected.has(u.id))continue;const o=orders[u.id]||u.order,pts=[u,...(o?.path||[])];if(o?.target!==undefined&&sighting){const v=sighting(s,o.target);if(v)pts.push(v)}if(pts.length<2)continue;const a=P(pts.at(-2)),b=P(pts.at(-1)),ang=Math.atan2(b.y-a.y,b.x-a.x);g.save();g.translate(b.x,b.y);g.rotate(ang);path([{x:-12,y:-6},{x:0,y:0},{x:-12,y:6}]);g.strokeStyle='#252321';g.lineWidth=5;g.stroke();g.strokeStyle='#ffe5a5';g.lineWidth=2.5;g.stroke();g.restore();}
 for(const u of [...visible].sort((a,b)=>flagPriority(b)-flagPriority(a)||a.id-b.id)){
  const p=P(u),chosen=selected.has(u.id),partner=isPartner(u);if(p.x<-10||p.y<-10||p.x>w+10||p.y>h+10)continue;
  if(alder&&k>=7&&phase==='play'&&!chosen)continue;
  const dims=F.dims(u),z=chosen?30:23,off=Math.max(14,Math.min(50,dims.w*k*.35+9)),label=String(u.id%100+1),width=chosen?72:36;let x=p.x-width/2,y=p.y-off-z;
  const rearContact=alder&&!chosen&&!u.rout&&u.contact>0&&k>=1.8&&k<7&&(phase==='play'||phase==='replay');
  let anchor=p,stepX=0,stepY=-z-4;
  if(rearContact){
   // Keep the shield and its tether behind the physical formation during contact.
   const [left,,,right]=poly(u);
   anchor={x:(left.x+right.x)/2,y:(left.y+right.y)/2};
   const dx=anchor.x-p.x,dy=anchor.y-p.y,length=Math.max(.001,Math.hypot(dx,dy));
   const nx=dx/length,ny=dy/length,offset=9+(Math.abs(nx)*width+Math.abs(ny)*z)/2;
   x=anchor.x+nx*offset-width/2;y=anchor.y+ny*offset-z/2;
   stepX=nx*(z+4);stepY=ny*(z+4);
  }
  const occupiedWidth=width+(partner?10:0);
  const overlaps=()=>used.some(b=>x<b.x+b.w+3&&x+occupiedWidth+3>b.x&&y<b.y+b.h+3&&y+z+3>b.y);
  for(let i=0;i<3&&overlaps();i++){x+=stepX;y+=stepY}
  if(rearContact){
   x=Math.max(3,Math.min(w-width-3,x));y=Math.max(3,Math.min(h-z-3,y));
  }else if(y<3)y=p.y+off;
  if(!chosen&&overlaps())continue;
  const flag={x,y,w:width,h:z};used.push(partner?{...flag,w:occupiedWidth}:flag);
  const status=annotate?combatStateMark(u):null;
  if(status)statuses.push({flag,shield:z,status});
  if(u===selectedUnit&&hasFriendlyCongestion(u)){
   congestion={flag,shield:z,status:'crowding'};
  }
  const mid=x+z/2,edge=chosen?'#f2d695':'#cfba95',cloth=u.side===0?'#355775':'#883e38';
  const tether=rearContact
   ?{x:Math.max(x,Math.min(x+width,anchor.x)),y:Math.max(y,Math.min(y+z,anchor.y))}
   :{x:mid,y:y+z};
  g.strokeStyle='#27231f';g.lineWidth=2;path([anchor,tether]);g.stroke();
  // Heraldic shield outline with legible troop silhouette and numbered tail.
  path([{x,y},{x:x+z,y},{x:x+z,y:y+z*.62},{x:mid,y:y+z},{x,y:y+z*.62},{x,y}]);g.fillStyle=cloth;g.fill();g.strokeStyle=edge;g.lineWidth=chosen?2:1;g.stroke();mark(g,role(u),x+3,y+2,z-6,'#fff0d0');
  g.fillStyle='#262421';g.fillRect(x+z,y+1,width-z,z-4);g.fillStyle=chosen?'#f2d695':'#f2ead8';g.font=(chosen?'600 13':'600 10')+'px Georgia,serif';g.textBaseline='middle';g.textAlign='center';g.fillText(chosen?label+' · '+Math.round(u.n):label,x+z+(width-z)/2,y+z/2);
  if(partner)drawFriendlyContact(g,flag);
 }
 if(congestion)statuses.push(congestion);
 const captionBox=orderInk?.paintCaption(used);
 if(statuses.length){
  const annotations=orderInk?.annotationSpace;
  const occupied=annotations?used.concat(annotations.obstacles,captionBox?[captionBox]:[]):used;
  drawCombatStates(g,statuses,occupied,w,h);
 }
 g.restore();
}
