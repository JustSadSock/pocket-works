// Commander presentation and explicit per-order choice. No new game state,
// physics, automatic orders or access to concealed enemy information.
export function marchGroup(ids,independent=false,condition=null){
 if(ids.length<2)return undefined;
 return independent&&condition!=='groupReady'?undefined:'group-'+[...ids].sort((a,b)=>a-b).join('-');
}
export function regimentReview(F,s,u,prior,queued,canObserve){
 const active=F.alive(u)&&!u.rout&&!u.escaped,order=queued||u.order||{},reasons=[];
 if(!active)return {active:false,waiting:false,attention:false,reasons:[u.rout?'Бегство — приказы недоступны':'Полк выбыл']};
 if(u.morale<40)reasons.push('Низкая мораль '+Math.round(u.morale)+'%');
 if(u.cohesion<40)reasons.push('Строй нарушен '+Math.round(u.cohesion)+'%');
 if(u.fatigue>=75)reasons.push('Высокая усталость '+Math.round(u.fatigue)+'%');
 if(!queued){
  const moving=['move','run','advance','attack','charge','retreat','pursue'].includes(order.kind);
  const old=prior?.units?.find(v=>v.id===u.id);
  const moved=old?F.dist(u,old):null;
  if(moving&&moved!==null&&moved<8&&!u.contact&&['group','terrain','crowding','passage','reshape'].includes(u.delay))reasons.push(({group:'Ожидает группу',terrain:'Местность замедляет',crowding:'Затор своих полков',passage:'Проход заблокирован',reshape:'Перестроение'})[u.delay]+' · '+Math.round(moved)+' м за раунд');
  if(order.target!==undefined&&['attack','charge','shoot','pursue'].includes(order.kind)){
   const target=s.units.find(v=>v.id===order.target);
   if((!target&&!s.fog)||(target&&canObserve(target)&&(!F.alive(target)||target.rout||target.escaped)))reasons.push('Цель выбыла или бежит; проверьте задачу');
  }
  if(order.kind==='shoot'&&F.spec(u).range&&u.ammo<=0)reasons.push('Боеприпасы закончились');
 }
 const waiting=!queued&&u.type!=='guard'&&!u.contact&&order.kind==='hold'&&!(u.program||[]).length;
 return {active,waiting,attention:reasons.length>0,reasons};
}
export function objectiveText(o){
 if(!o)return 'Военная задача определяется сценарием.';
 if(o.mission==='withdrawal')return 'Отход: переведите 65% состава за тыловой рубеж; удержите его 60 секунд при боеспособности не ниже 50%. Победа возможна после 120 секунд.';
 if(o.mission==='crossing'||o.mission==='assault')return (o.mission==='crossing'?'Переправа':'Наступление')+': занять целевой рубеж и удерживать 90 секунд после появления противника.';
 if(o.kind==='zones')return (o.zones||[]).map(z=>z.name).join(', ')+': контроль рубежа и боеспособность к концу срока.';
 if(o.kind==='territory')return 'Задача: контролировать больше территории к концу срока. Не обязательно уничтожать противника.';
 return 'Задача: сохранить большую долю боеспособности своей армии к концу срока. Разгром завершает бой раньше.';
}
export function campaignContinuity(s){
 const c=s.custom?.campaign;if(!c)return null;
 const prev=c.records?.at(-1),ours=s.units.filter(u=>u.side===0&&u.type!=='guard'),first=(c.records?.[0]?.men||ours.map(u=>({id:u.campaignId,initial:u.initial,type:u.type}))).filter(u=>u.type!=='guard');
 const rows=ours.map(u=>{const before=prev?.men?.find(v=>v.id===u.campaignId);return {id:u.campaignId,type:u.type,initial:u.initial,n:Math.max(0,Math.floor(u.n)),capacity:u.campaignCapacity??u.initial,experience:u.campaignExperience??0,added:before?Math.max(0,u.initial-before.n):0,recruited:!!prev&&!before}});
 return {rows,lost:first.filter(u=>!rows.some(v=>v.id===u.id&&v.n>=1)).map(u=>({id:u.id,type:u.type})),prev:prev?{stage:prev.stage,result:prev.result,decision:prev.decision,spent:prev.spent,reward:prev.reward,resourceAfter:prev.resourceAfter}:null};
}
