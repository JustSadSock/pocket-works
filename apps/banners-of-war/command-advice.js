// Commander presentation and explicit per-order choice. No new game state,
// physics, automatic orders or access to concealed enemy information.
export function marchGroup(ids,independent=false,condition=null){
 if(ids.length<2)return undefined;
 return independent&&condition!=='groupReady'?undefined:'group-'+[...ids].sort((a,b)=>a-b).join('-');
}
// Existing groupReady waits on the current group only. It does not represent
// an independent approach followed by rendezvous. Prevent newly authored
// later barriers whose predecessor would carry no group or a different group.
export function groupArrivalIssue(priors,group,editIndex){
 if(!group||priors.length<2)return 'Для общего прибытия выберите несколько полков.';
 const indexes=priors.map(p=>Number.isInteger(editIndex)?editIndex:(p.stages||[]).length);
 if(indexes.some((i,n)=>i!==indexes[0]||i>(priors[n].stages||[]).length))return 'У полков разные этапы. Сначала согласуйте их планы.';
 if(indexes[0]>0&&priors.some(p=>p.group!==group||(p.stages||[]).slice(0,indexes[0]).some(v=>v.group!==group)))return 'Общее прибытие после раздельного или другого группового этапа не поддерживается. Начните согласованный маршрут.';
 return '';
}
export const GROUP_ARRIVAL_NOTICE='Общее прибытие синхронизирует исходный маршрут: полки ждут медленных. Следующий этап начнётся, когда действующие участники этой группы завершат путь и перестроение. Бегущие, выбывшие и сменившие группу больше не задерживают остальных.';
export function regimentReview(F,s,u,prior,queued,canObserve){
 const active=F.alive(u)&&!u.rout&&!u.escaped,order=queued||u.order||{},reasons=[];
 if(!active)return {active:false,waiting:false,attention:false,reasons:[u.rout?'Бегство — приказы недоступны':'Полк выбыл']};
 if(u.morale<40)reasons.push('Низкая мораль '+Math.round(u.morale)+'%');
 if(u.cohesion<40)reasons.push('Строй нарушен '+Math.round(u.cohesion)+'%');
 if(u.fatigue>=75)reasons.push('Высокая усталость '+Math.round(u.fatigue)+'%');
 if(!queued){
  const moving=['move','run','advance','attack','charge','retreat','pursue'].includes(order.kind)&&(!!order.path?.length||(['attack','charge','pursue'].includes(order.kind)&&order.target!==undefined));
  const old=prior?.units?.find(v=>v.id===u.id);
  const moved=old?F.dist(u,old):null;
  if(moving&&moved!==null&&moved<8&&!u.contact&&['group','terrain','crowding','passage','reshape'].includes(u.delay))reasons.push(({group:'Ожидает группу',terrain:'Местность замедляет',crowding:'Затор своих полков',passage:'Проход заблокирован',reshape:'Перестроение'})[u.delay]+' · смещение '+Math.round(moved)+' м за раунд');
  if(order.target!==undefined&&['attack','charge','shoot','pursue'].includes(order.kind)){
   const target=s.units.find(v=>v.id===order.target);
   if((!target&&!s.fog)||(target&&canObserve(target)&&(!F.alive(target)||target.rout||target.escaped)))reasons.push('Цель выбыла или бежит; проверьте задачу');
  }
  if(order.kind==='shoot'&&F.spec(u).range&&u.ammo<=0)reasons.push('Боеприпасы закончились');
 }
 const waiting=!queued&&u.type!=='guard'&&!u.contact&&order.kind==='hold'&&!(u.program||[]).length;
 return {active,waiting,attention:reasons.length>0,reasons};
}
export function objectiveText(o,rules){
 if(!o)return 'Военная задача определяется сценарием.';
 if(o.mission==='withdrawal')return 'Отход: '+(rules==='mission-v2'?'переведите 65% начального состава с передовых позиций за тыловой рубеж; ':'сохраните 65% начального состава за тыловым рубежом; ')+'строй не ниже 40%, боеспособность армии не ниже 50%. Для досрочной победы удерживайте безопасный рубеж 60 секунд без противника в тылу; не ранее 120 секунд.'+(rules==='mission-v2'?' Для победы по времени также нужны 60 секунд удержания.':' По прежним правилам при истечении срока достаточно 65% состава за рубежом и 50% боеспособности.');
 if(o.mission==='crossing'||o.mission==='assault')return (o.mission==='crossing'?'Переправа':'Наступление')+': занять целевой рубеж и удерживать 90 секунд после появления противника.';
 if(o.kind==='zones')return (o.zones||[]).map(z=>z.name).join(', ')+': контроль рубежа и боеспособность к концу срока.';
 if(o.kind==='territory')return 'Задача: контролировать больше территории к концу срока. Не обязательно уничтожать противника.';
 return 'Задача: сохранить большую долю боеспособности своей армии к концу срока. Разгром завершает бой раньше.';
}
export function campaignContinuity(s){
 const c=s.custom?.campaign;if(!c)return null;
 const prev=c.records?.at(-1),ours=s.units.filter(u=>u.side===0&&u.type!=='guard'),first=(c.records?.[0]?.men||ours.map(u=>({id:u.campaignId,initial:u.initial,type:u.type}))).filter(u=>u.type!=='guard');
 const rows=ours.map(u=>{const before=prev?.men?.find(v=>v.id===u.campaignId);return {id:u.campaignId,type:u.type,initial:u.initial,n:Math.max(0,Math.floor(u.n)),capacity:u.campaignCapacity??u.initial,experience:u.campaignExperience??0,added:before?Math.max(0,u.initial-before.n):0,recruited:!!prev&&!before}});
 const capacity=first.reduce((n,u)=>n+u.initial,0),filled=first.reduce((n,u)=>n+Math.min(u.initial,rows.find(v=>v.id===u.id)?.n||0),0);
 return {rows,reserve:c.resource??160,originalFill:filled/Math.max(1,capacity),lost:first.filter(u=>!rows.some(v=>v.id===u.id&&v.n>=1)).map(u=>({id:u.id,type:u.type})),prev:prev?{stage:prev.stage,result:prev.result,decision:prev.decision,spent:prev.spent,reward:prev.reward,resourceAfter:prev.resourceAfter}:null};
}

export function campaignAvailabilityText(s,opts){
 const reason=opts.length===3?'Прежний горизонт: доступны защищённый рубеж и дальний рейд независимо от исхода.':s.result==='loss'?'После поражения: оборона, переправа и возможный отход.':s.result==='draw'?'После ничьей: оборона, переправа, рейд и возможный отход.':'После победы доступны наступление, переправа, рейд, оборона и возможный отход.';
 return reason+(opts.length===5&&s.custom.campaign.route==='withdraw'?' Повторный отход подряд недоступен.':'');
}
export function campaignOutcomeText(s,opts,outcome){
 if(!opts.canContinue)return 'Кампания прекращена: армия утратила боеспособность.';
 const v2=s.custom.config.campaignRules==='mission-v2';
 return 'Операционная победа: не менее '+(opts.length+2)+' очков'+(v2?' и укомплектованность исходных полков не ниже 60%.':' по прежним правилам, без порога укомплектованности.')+' Набрано '+outcome.points+'/'+outcome.max+'. '+(v2?'Отход не приносит операционных очков даже при ничьей или победе.':'Победа в операции отхода или ничья дают 1 очко, обычная победа — 2.')+' Укомплектованность учитывает пополнения и не является долей выживших первоначальных бойцов.';
}
