const pace={move:1,run:1.22,advance:.78};
const stationary=new Set(['hold','brace','rally','cease']);
const delays=new Set(['crowding','passage','terrain']);
const routine=new Set(['group','reshape','detour','yield','condition']);
const reasons={
 contact:'начался бой или обстрел',loss:'потери',sighting:'замечен противник',
 formation:'строй нарушен или полк бежит',delay:'марш задержан',order:'маршрут завершён',
 stage:'начался следующий этап приказа',approach:'враг в пределах 120 м',morale:'падает мораль',
 fatigue:'высокая усталость',capture:'началось удержание цели',reset:'удержание прервано',
 deadline:'осталось 60 секунд',unknown:'проверьте приказы',result:'бой завершён'
};
export function describeStop(event){
 const unit=Number.isInteger(event?.unit)?' · полк №'+(event.unit%100+1):'';
 return 'Авто · '+(reasons[event?.reason]||reasons.unknown)+unit;
}
export function autoBudget(s){
 const remaining=s.objective?.seconds-s.time;
 return Number.isFinite(remaining)&&remaining>0?Math.ceil(remaining/30):0;
}
function supported(u,s){
 const o=u.order;
 if(!o||!Array.isArray(o.path)||o.target!=null||o.nav&&!s.marchAssist)return false;
 if(stationary.has(o.kind))return !o.path.length;
 return Object.hasOwn(pace,o.kind)&&o.path.every(p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y));
}

// The first event survives the rest of this simultaneous round. Never
// inspect hidden formations, change orders, or replace normal simulation.
export function watchQuietRound(start,field){
 const visible=new Set(start.fog&&Array.isArray(start.vision?.[0])?start.vision[0]:[]);
 const owns=new Map();
 let event=null,elapsed=0;
 const stop=(reason,unit)=>{event??={reason,unit,seconds:elapsed}};
 const capturing=(start.missionProgress?.held??0)>0;
 const startTime=start.time,deadline=start.objective?.seconds-60;
 if(start.fog&&!Array.isArray(start.vision?.[0]))stop('unknown');
 for(const u of start.units){
  if(u.side!==0||!field.alive(u))continue;
  if(!supported(u,start))stop('unknown',u.id);
  const point=u.order?.path?.[0];
  owns.set(u.id,{n:u.n,ammo:u.ammo,kind:u.order?.kind,stage:u.stageIndex,
   fatigue:u.fatigue,morale:u.morale,delayed:0,slow:0,count:u.order?.path?.length,
   point:point&&{...point},distance:point?field.dist(u,point):0});
 }
 if(!owns.size)stop('unknown');
 function observe(s,dt=0){
  if(event)return;
  elapsed+=dt;
  if(s.result)return stop('result');
  const sight=s.vision?.[0];
  if(s.fog){
   if(!Array.isArray(sight))return stop('unknown');
   if(sight.some(id=>!visible.has(id)))return stop('sighting');
  }
  if(s.shots?.some(shot=>owns.has(shot.id)||!s.fog||sight.includes(shot.id)))return stop('contact');
  if(capturing!==((s.missionProgress?.held??0)>0))return stop(capturing?'reset':'capture');
  if(startTime<deadline&&s.time>=deadline)return stop('deadline');
  const friends=[];
  for(const u of s.units){
   if(u.side!==0)continue;
   const prior=owns.get(u.id);
   if(!prior)continue;
   friends.push(u);
   if(!Number.isFinite(u.n)||!Number.isFinite(u.cohesion))return stop('unknown',u.id);
   if(u.n<prior.n||!field.alive(u))return stop('loss',u.id);
   if(u.contact||u.ammo<prior.ammo)return stop('contact',u.id);
   if(u.rout||u.cohesion<35)return stop('formation',u.id);
   if(prior.morale>=40&&u.morale<40)return stop('morale',u.id);
   if(prior.fatigue<75&&u.fatigue>=75)return stop('fatigue',u.id);
   if(u.stageIndex!==prior.stage)return stop('stage',u.id);
   if(!supported(u,s)||u.order.kind!==prior.kind)return stop('unknown',u.id);
   if(!prior.point)continue;
   const point=u.order.path[0];
   if(!point)return stop('order',u.id);
   const distance=field.dist(u,point);
   if(u.order.path.length<prior.count){
    Object.assign(prior,{point:{...point},distance,count:u.order.path.length,slow:0,delayed:0});
    continue;
   }
   if(point.x!==prior.point.x||point.y!==prior.point.y)return stop('unknown',u.id);
   const marked=delays.has(u.delay);
   if(u.delay&&!marked&&!routine.has(u.delay))return stop('unknown',u.id);
   const expected=field.spec(u).speed*pace[prior.kind]*(1-u.fatigue/150);
   if(!Number.isFinite(expected)||!Number.isFinite(distance))return stop('unknown',u.id);
   const progress=prior.distance-distance;
   // Woodland and marsh slow an otherwise successful march. Compare to
   // the surface-adjusted pace instead of treating every terrain tick as a jam.
   const surface=u.delay==='terrain'?field.sample?.(s.terrain,u.x,u.y)?.move??1:1;
   const fallingBehind=progress<expected*surface*dt*.6;
   prior.delayed=marked&&(u.delay!=='terrain'||fallingBehind)?prior.delayed+dt:0;
   if(dt&&elapsed>3){
    prior.slow=fallingBehind?prior.slow+dt:0;
   }
   prior.distance=distance;
   const grace=u.delay==='detour'||u.delay==='yield'||u.delay==='group'||u.delay==='reshape'?10:3;
   if(prior.delayed>=2||prior.slow>=grace)return stop('delay',u.id);
  }
  if(friends.length!==owns.size)return stop('unknown');
  for(const v of s.units){
   if(v.side!==1||s.fog&&!field.visible?.(s,0,v)||!field.alive(v)||v.rout)continue;
   const near=friends.find(u=>field.dist(u,v)<=120);
   if(near)return stop('approach',near.id);
  }
 }
 return {observe,event:()=>event,result:()=>event?.reason??(Math.abs(elapsed-field.DT*field.STEPS)<1e-7?'quiet':'unknown')};
}
