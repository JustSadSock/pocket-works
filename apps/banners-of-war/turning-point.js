// Compare only the player's regiments. A simultaneous change is not proof of causation.
export function battleEpisodes(history,state){
 const episodes=[];
 for(const [index,record] of history.entries()){
  const start=record?.before,end=index+1<history.length?history[index+1]?.before:state;
  if(!start?.units||!end?.units||!(end.time>start.time))continue;
  const own=new Map(end.units.filter(u=>u.side===0).map(u=>[u.id,u]));
  let best=null;
  for(const u of start.units){
   if(u.side!==0||u.n<=0||u.rout)continue;
   const v=own.get(u.id);
   if(!v||!Number.isFinite(v.n))continue;
   const issued=record.orders?.[u.id],order=issued||u.order;
   const loss=Math.max(0,Math.round(u.n)-Math.round(v.n));
   const distance=Math.round(Math.hypot(v.x-u.x,v.y-u.y));
   const goal=order?.path?.at(-1);
   const arrived=goal&&distance>0&&v.order?.path?.length===0&&Math.hypot(v.x-goal.x,v.y-goal.y)<=5;
   const event=v.n<=0?'out':v.rout?'rout':loss?'loss':arrived?'arrival':null;
   if(!event)continue;
   const priority=event==='arrival'?0:event==='loss'?1:2;
   if(best&&(best.priority>priority||best.priority===priority&&best.loss>=loss))continue;
   best={index,round:start.round,u,v,loss,distance,event,priority,issued:!!issued,order,goal};
  }
  if(best)episodes.push(best);
 }
 return episodes.sort((a,b)=>b.priority-a.priority||b.loss-a.loss||a.index-b.index);
}

export function episodeFrame(frames,{u,event,goal}){
 const moment=frames.find(f=>{
  const v=f.units.find(w=>w.side===0&&w.id===u.id);
  if(!v)return false;
  if(event==='rout')return v.rout;
  if(event==='out')return v.n<=0;
  if(event==='arrival')return Math.hypot(v.x-goal.x,v.y-goal.y)<=5;
  return Math.round(v.n)<Math.round(u.n);
 });
 return moment?Math.max(0,frames.findLastIndex(f=>f.time<=moment.time-4)):0;
}

export function showEpisodes(brief,episodes,selected,{name,commands,combat,watch}){
 if(!brief||!episodes.length)return;
 const box=document.createElement('section');
 box.className='battle-episode';
 box.innerHTML='<div class="episode-title"><strong></strong><select aria-label="Эпизоды по ходам"></select></div><b></b><p></p><button type="button">Смотреть эпизод</button>';
 const pick=box.querySelector('select'),button=box.querySelector('button');
 const labels={out:'Полк выбыл',rout:'Бегство',loss:'Потери',arrival:'Маршрут завершён'};
 for(const e of [...episodes].sort((a,b)=>a.index-b.index)){
  pick.add(new Option('Ход '+e.round+(e===episodes[0]?' ★':''),String(e.index)));
 }
 const single=episodes.length===1;
 if(single)pick.remove();
 function display(e){
  const {u,v,event,loss,distance,order,issued}=e;
  pick.value=String(e.index);
  box.querySelector('strong').textContent=(e===episodes[0]?'Ключевой эпизод':'Эпизод')+(single?' · ход '+e.round:'');
  box.querySelector('b').textContent=name(u)+' · '+labels[event];
  const damage=combat(u,v,loss);
  const facts=[(issued?'Новый приказ':'На начало хода')+' «'+(commands[order?.kind]||'На позиции')+'»'];
  if(loss)facts.push(Math.round(u.n)+' → '+Math.round(v.n)+' чел. (−'+loss+')');
  if(loss&&damage?.arrows>0)facts.push('под обстрелом');
  if(loss&&damage?.melee>0)facts.push('ближний бой');
  if(distance>0)facts.push('смещение '+distance+' м');
  box.querySelector('p').textContent=facts.join(' · ');
  button.onclick=()=>watch(e);
 }
 pick.onchange=()=>display(episodes.find(e=>e.index===+pick.value));
 display(episodes.find(e=>e.index===selected)||episodes[0]);
 brief.after(box);
 if(Number.isInteger(selected))button.focus();
}
