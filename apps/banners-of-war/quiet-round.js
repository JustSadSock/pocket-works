const pace = {hold:0, move:1, run:1.22};
const delays = new Set(['terrain','group','crowding','passage','reshape']);

function directOrder(unit) {
 const order=unit.order;
 if(!order||!Object.hasOwn(pace,order.kind)||order.nav||order.group||
  order.target!=null||order.stages?.length||unit.program?.length||!Array.isArray(order.path))return false;
 return order.kind==='hold' ? order.path.length===0 :
  order.path.length===1&&Number.isFinite(order.path[0]?.x)&&Number.isFinite(order.path[0]?.y);
}

// Observe the ordinary native ticks. The watch neither plans orders nor changes state.
export function watchQuietRound(start,field) {
 const visible=new Set(start.fog?start.vision?.[0]:[]);
 const owns=new Map();
 let reason=start.fog&&!Array.isArray(start.vision?.[0])?'unknown':null;
 let elapsed=0;
 for(const u of start.units){
  if(u.side!==0||!field.alive(u))continue;
  const moving=u.order?.kind!=='hold';
  if(!directOrder(u))reason??='unknown';
  owns.set(u.id,{n:u.n,ammo:u.ammo,kind:u.order?.kind,moving,delayed:0,slow:0,
   point:u.order?.path?.[0],distance:moving&&u.order?.path?.[0]?field.dist(u,u.order.path[0]):0});
 }
 if(!owns.size)reason??='unknown';

 function observe(state,dt=0) {
  if(reason)return;
  elapsed+=dt;
  if(state.result){reason='result';return}
  if(state.fog){
   const sight=state.vision?.[0];
   if(!Array.isArray(sight)){reason='unknown';return}
   if(sight.some(id=>!visible.has(id))){reason='sighting';return}
  }
  const vision=state.vision?.[0];
  if(state.shots?.some(shot=>owns.has(shot.id)||(state.fog?vision.includes(shot.id):true))){
   reason='contact';return;
  }
  const found=new Set();
  for(const u of state.units){
   if(u.side!==0)continue;
   const prior=owns.get(u.id);
   if(!prior)continue;
   found.add(u.id);
   if(!Number.isFinite(u.n)||!Number.isFinite(u.cohesion)){reason='unknown';break}
   if(u.contact||u.ammo<prior.ammo){reason='contact';break}
   if(u.n<prior.n||!field.alive(u)){reason='loss';break}
   if(u.rout||u.cohesion<35){reason='formation';break}
   if(prior.moving&&u.order?.path?.length===0){reason='order';break}
   if(!directOrder(u)||u.order.kind!==prior.kind){reason='unknown';break}
   if(!prior.moving)continue;
   const point=u.order.path[0];
   if(point.x!==prior.point.x||point.y!==prior.point.y){reason='unknown';break}
   const distance=field.dist(u,point);
   let marked=delays.has(u.delay);
   if(u.delay&&!marked&&u.delay!=='detour'&&u.delay!=='yield'){reason='unknown';break}
   if(marked)prior.delayed+=dt;
   const expected=field.spec(u).speed*pace[prior.kind]*(1-u.fatigue/150);
   if(!Number.isFinite(expected)||!Number.isFinite(distance)){reason='unknown';break}
   // A short grace period allows starting and turning. Measure progress
   // along the assigned leg so lateral motion cannot hide a stall.
   if(dt&&elapsed>3)prior.slow=prior.distance-distance<expected*dt*.6?prior.slow+dt:0;
   prior.distance=distance;
   if(prior.delayed>=2||prior.slow>=3){reason='delay';break}
  }
  if(!reason&&found.size!==owns.size)reason='unknown';
 }
 return {observe,result:()=>reason||(Math.abs(elapsed-field.DT*field.STEPS)<1e-7?'quiet':'unknown')};
}
