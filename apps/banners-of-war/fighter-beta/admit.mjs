// Local integration pilot. No simulation authority or save schema changes.
const supportedRoles=new Set(['archer','spear','sword','pike']);
const supportedOrders=new Set(['hold','advance','attack','move','shoot','brace','retreat']);
const fallback=(code,ids=[])=>({mode:'regiments',code,ids});
const point=(x,y,b)=>Number.isFinite(x)&&Number.isFinite(y)&&x>=0&&y>=0&&x<=b.width&&y<=b.height;
export function admitNativeRound(packet,{allowCrossbow=false}={}){
 if(packet?.observer!==false||packet?.quiet!==false)return fallback('mode');
 const s=packet?.before, orders=packet?.orders;
 if(!s?.custom||s.custom.campaign||s.commandHierarchy||!Array.isArray(s.units)||!s.terrain||!orders||Array.isArray(orders))return fallback('scope');
 if(s.result)return fallback('ended');
 if(!Number.isSafeInteger(s.round)||!Number.isFinite(s.time)||!Number.isFinite(s.bounds?.width)||!Number.isFinite(s.bounds?.height))return fallback('shape');
 const live=s.units.filter(u=>u.n>0&&!u.escaped),guards=live.filter(u=>u.type==='guard'),units=live.filter(u=>u.type!=='guard');
 const map=new Map(live.map(u=>[String(u.id),u]));
 if(map.size!==live.length||live.some(u=>!Number.isSafeInteger(u.n)||!Number.isSafeInteger(u.id)||![0,1].includes(u.side)||!point(u.x,u.y,s.bounds)||!Number.isSafeInteger(u.cols)||u.cols<1))return fallback('roster-shape');
 const unknown=units.filter(u=>!supportedRoles.has(u.type)&&!(allowCrossbow&&u.type==='crossbow'));
 if(unknown.length)return fallback('unsupported-roster',unknown.map(u=>u.id));
 if(!units.some(u=>u.side===0)||!units.some(u=>u.side===1))return fallback('empty-side');
 for(const [k,o] of Object.entries(orders)){
  const u=map.get(k);
  if(!u||u.side!==0||u.type==='guard'||!o||!supportedOrders.has(o.kind)||o.stages?.length||o.group||o.waitFor||o.condition)return fallback('unsupported-command',[k]);
  if(o.path&&(!Array.isArray(o.path)||o.path.some(v=>!point(v.x,v.y,s.bounds))))return fallback('invalid-path',[k]);
  if(o.target!==null&&o.target!==undefined&&(!map.has(String(o.target))||map.get(String(o.target)).side===u.side))return fallback('invalid-target',[k]);
 }
 const actors=units.reduce((n,u)=>n+u.n,0);
 if(actors>950)return fallback('pilot-size');
 return {mode:'infantry-shadow',seed:s.seed,clock:{round:s.round,time:s.time},bounds:{...s.bounds},actors,
  nativeOnlyGuards:guards.map(u=>u.id),regiments:units.map(u=>({id:u.id,side:u.side,role:u.type,n:u.n,cols:u.cols,x:u.x,y:u.y,form:u.form,
   explicit:Object.hasOwn(orders,u.id),draft:structuredClone(orders[u.id]??null),standing:structuredClone(u.order??null)}))};
}
