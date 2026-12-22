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
export function marchNotice(u){
 if(!u.march||u.contact||u.rout||!u.order.path?.length)return '';
 const id=Number.isInteger(u.march.other)?' №'+(u.march.other%100+1):'';
 if(u.navStatus==='detour')return 'Обходит свой полк'+id;
 if(u.navStatus==='yield')return 'Уступает дорогу полку'+id;
 if(u.navStatus==='blocked')return 'Проход закрыт полком'+id+' · укажите обход';
 return '';
}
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
  const notice=marchNotice(u);
  if(notice&&moved!==null&&moved<8)reasons.push(notice+' · смещение '+Math.round(moved)+' м за раунд');
  else if(moving&&moved!==null&&moved<8&&!u.contact&&['group','terrain','crowding','passage','reshape'].includes(u.delay))reasons.push(({group:'Ожидает группу',terrain:'Местность замедляет',crowding:'Затор своих полков',passage:'Проход заблокирован',reshape:'Перестроение'})[u.delay]+' · смещение '+Math.round(moved)+' м за раунд');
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
 if(o.scoring){
  const goal=o.scoring==='strength'?'К концу боя опередите врага на 8 п. п. по доле оставшихся в строю.':'К концу боя опередите врага на 8 п. п. по боеспособности и на 3 п. п. по доле оставшихся в строю.';
  return goal+' Бегущие не учитываются. Боеспособность зависит от численности, морали и строя. Ниже 15% — разгром. Лимит — '+o.seconds+' с.';
 }
 if(o.requireFarBank)return 'Займите переправу. После появления противника удерживайте контроль 90 секунд подряд. Внутри сплошного круга на суше восточного берега должен оставаться хотя бы один полк помимо свиты со строем от 40%. Лимит — '+o.seconds+' секунд.';
 if(o.mission==='crossing'||o.mission==='assault')return (o.mission==='crossing'?'Переправа':'Наступление')+': контролируйте пунктирный круг 90 секунд подряд после появления противника. Внутри сплошного круга нужен боевой полк со строем от 40%.';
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

// Intent v2: translate new UI actions into the authoritative order grammar.
export function compileIntent({verb,prior={},unit,spec,path=[],target,options={},angle}){
 const ranged=spec.range>0,point=path.at(-1),o={...prior,kind:verb,path:path.map(p=>({x:p.x,y:p.y})),target:target?.id,nav:false,intentVersion:2};
 delete o.stages;delete o.allowPursuit;delete o.approachLimit;
 if(ranged){o.firePolicyVersion=1;o.fireAllowed=prior.kind!=='cease'&&!(prior.firePolicyVersion===1&&prior.fireAllowed===false)}
 if(verb==='move'){o.kind=options.pace==='run'?'run':'move';o.nav=!!options.navigation}
 else if(verb==='hold'){o.kind=options.posture==='brace'?'brace':'hold';o.path=[];delete o.target;o.a=unit.a}
 else if(verb==='retreat'){o.kind='retreat';delete o.target}
 else if(verb==='attack'){
  if(ranged){
   o.kind='shoot';
   if(target?.rout){o.path=[];delete o.target;o.a=angle(unit,target)}else if(target){
    const d=Math.hypot(target.x-unit.x,target.y-unit.y),reach=spec.range*.82;
    o.approachLimit=Math.max(0,d-reach)+Math.min(60,spec.range*.4);
    o.path=d>reach?[{x:target.x+(unit.x-target.x)*reach/d,y:target.y+(unit.y-target.y)*reach/d}]:[];
    o.a=angle(unit,target);
   }else if(point)o.a=angle(unit,point);
  }else if(target?.rout&&options.pursuit){o.allowPursuit=true;o.kind='pursue';o.path=[];o.a=angle(unit,target)}
  else if(target?.rout){o.kind='advance';o.path=[];delete o.target;o.a=angle(unit,target)}
  else if(options.intensity==='charge'){o.kind='charge';if(target){o.allowPursuit=!!options.pursuit;o.path=[];o.a=angle(unit,target)}}
  else if(options.intensity==='advance'){o.kind='advance';if(target){o.allowPursuit=!!options.pursuit;o.path=[];o.a=angle(unit,target)}}
  else {o.kind='attack';if(target){o.allowPursuit=!!options.pursuit;o.path=[];o.a=angle(unit,target)}}
 }
 if(o.path.length>1)o.a=angle(o.path.at(-2),o.path.at(-1));
 return o;
}
export function changeFirePermission(order,allowed){
 const o={...order,firePolicyVersion:1,fireAllowed:!!allowed};
 if(o.kind==='cease'&&allowed)o.kind='hold';
 if(Array.isArray(o.stages))o.stages=o.stages.map(s=>changeFirePermission(s,allowed));
 return o;
}
export function squareFrontage(F,u){let best=null;for(let cols=4;cols<=28;cols++){let d=F.dims({...u,form:'block',cols}),error=Math.abs(d.w-d.d);if(!best||error<best.error)best={cols,w:d.w,d:d.d,error,exact:error<1e-6}}return best}
