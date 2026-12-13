// Deterministic state contract for mounted guards. No engine/UI route is enabled.
const version=1,dismountOffset=1;
const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
const pos=(x,y)=>Number.isFinite(x)&&Number.isFinite(y);
const sort=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;
const riders=['mounted','foot','dead'],horses=['occupied','loose','fleeing','dead'];
export function validateRetinueState(s){
 assert(s?.version===version&&Number.isInteger(s.tick)&&s.tick>=0,'mounted checkpoint format');
 assert(Array.isArray(s.riders)&&Array.isArray(s.horses)&&s.riders.length>0&&s.riders.length===s.horses.length,'mounted checkpoint roster');
 const entities=new Map([...s.riders,...s.horses].map(v=>[v.id,v]));
 assert(entities.size===s.riders.length+s.horses.length,'duplicate entity');
 const base=(v,type)=>{
  assert(typeof v.id==='string'&&v.id.endsWith(':'+type)&&v.kind===type&&Number.isSafeInteger(v.regiment)&&[0,1].includes(v.side)&&v.role==='guard'&&pos(v.x,v.y)&&Number.isFinite(v.yaw),'mounted entity identity');
  const origin=entities.get(v.id.slice(0,-type.length)+(type==='horse'?'rider':'horse'));
  assert(origin&&origin.origin===v.origin&&origin.regiment===v.regiment&&origin.side===v.side&&v.id===v.origin+':'+type&&v.origin.startsWith(v.regiment+':'),'mounted original pairing');
  assert(v.silhouette===(type==='horse'?'retinue-horse':'retinue-rider'),'mounted silhouette identity');
 };
 for(const r of s.riders){
  base(r,'rider');assert(riders.includes(r.status),'rider status');
  if(r.status!=='mounted'){assert(r.mountId===null,'inactive rider mount');continue}
  const h=entities.get(r.mountId);
  assert(h?.kind==='horse'&&h.status==='occupied'&&h.riderId===r.id&&h.side===r.side&&r.x===h.x&&r.y===h.y&&r.yaw===h.yaw,'broken rider occupancy');
 }
 for(const h of s.horses){
  base(h,'horse');assert(horses.includes(h.status),'horse status');
  if(h.status!=='occupied'){assert(h.riderId===null,'unoccupied horse rider');continue}
  const r=entities.get(h.riderId);
  assert(r?.kind==='rider'&&r.status==='mounted'&&r.mountId===h.id,'broken horse occupancy');
 }
 return s;
}
export function createRetinueState(groups){
 assert(Array.isArray(groups)&&groups.length&&groups.every(g=>g.type==='guard'),'unsupported mounted roster');
 const s={version,tick:0,riders:[],horses:[]};
 for(const g of groups){
  assert(g.n===g.slots.length,'regiment slot drift');
  for(const v of g.slots){
   const origin=v.rider.id.slice(0,-6);
   assert(v.rider.regimentId===g.id&&v.horse.originalRegimentId===g.id&&v.rider.side===g.side&&v.rider.type===g.type&&v.horse.originalType===g.type&&v.rider.alive===true&&v.horse.alive===true&&v.mountId===v.horse.id&&v.mountedRiderId===v.rider.id,'original slot drift');
   const b={origin,regiment:g.id,side:g.side,role:g.type,x:v.x,y:v.y,yaw:g.heading};
   s.riders.push({...b,id:v.rider.id,kind:'rider',silhouette:'retinue-rider',status:'mounted',mountId:v.horse.id});
   s.horses.push({...b,id:v.horse.id,kind:'horse',silhouette:'retinue-horse',status:'occupied',riderId:v.rider.id});
  }
 }
 s.riders.sort(sort);s.horses.sort(sort);return validateRetinueState(s);
}
function groundRider(r,h,ground){
 const x=h.x-Math.sin(h.yaw)*dismountOffset,y=h.y+Math.cos(h.yaw)*dismountOffset;
 assert(ground(x,y),'no valid foot placement');
 Object.assign(r,{status:'foot',mountId:null,x,y});
}
export function applyRetinueEvent(prev,e,ground){
 validateRetinueState(prev);
 assert(Number.isInteger(e?.tick)&&e.tick>prev.tick,'nonmonotonic mounted event');
 assert(typeof ground==='function','ground validation required');
 const s=structuredClone(prev);s.tick=e.tick;
 const r=s.riders.find(v=>v.id===e.riderId),h=s.horses.find(v=>v.id===e.horseId);
 switch(e.kind){
 case 'dismount':
 case 'rider-lost':
  assert(r?.status==='mounted'&&h?.riderId===r.id&&r.mountId===h.id,'not a mounted pair');
  if(e.kind==='dismount'){groundRider(r,h,ground);h.status='loose'}
  else{r.status='dead';r.mountId=null;h.status='fleeing'}
  h.riderId=null;break;
 case 'horse-lost':
  assert(h&&h.status!=='dead','horse unavailable');
  if(h.status==='occupied'){
   assert(r?.mountId===h.id&&r.id===h.riderId,'missing current rider');
   groundRider(r,h,ground);
  }else assert(e.riderId===undefined,'unexpected current rider');
  h.status='dead';h.riderId=null;break;
 case 'mount':
  assert(r?.status==='foot'&&h?.status==='loose'&&h.side===r.side&&Math.hypot(r.x-h.x,r.y-h.y)<=2.25&&ground(h.x,h.y),'horse cannot be reassigned');
  Object.assign(r,{status:'mounted',mountId:h.id,x:h.x,y:h.y,yaw:h.yaw});
  h.status='occupied';h.riderId=r.id;break;
 case 'horse-settled':
  assert(h?.status==='fleeing','only a fleeing horse can settle');
  h.status='loose';break;
 default:throw Error('unsupported mounted event');
 }
 return validateRetinueState(s);
}
export function encodeRetinueCheckpoint(s){
 validateRetinueState(s);
 return JSON.stringify({...s,riders:[...s.riders].sort(sort),horses:[...s.horses].sort(sort)});
}
export function decodeRetinueCheckpoint(raw,initial){
 const s=validateRetinueState(JSON.parse(raw));
 validateRetinueState(initial);
 const identity=a=>a.map(v=>[v.id,v.origin,v.regiment,v.side,v.role,v.kind,v.silhouette]).sort(([a],[b])=>a<b?-1:a>b?1:0);
 assert(JSON.stringify(identity([...s.riders,...s.horses]))===JSON.stringify(identity([...initial.riders,...initial.horses])),'mounted identity changed at checkpoint');
 return s;
}
export function retinuePlaybackFrame(s){
 validateRetinueState(s);
 // Keep both records even when paired; paint each horse and rider once.
 return {tick:s.tick,entities:[...s.riders,...s.horses].sort(sort).map(v=>({...v}))};
}
