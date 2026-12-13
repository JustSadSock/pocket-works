// Versioned only for an in-memory, loopback pilot. Not an import/save format.
const finite=(...values)=>values.every(Number.isFinite);
const countMorale=u=>Number.isInteger(u.morale)&&u.morale>=0&&u.morale<=10000;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const model='native-game-checkpoint-v2';
const supported=['archer','crossbow','spear','sword','pike'];
const terrainIdentity=s=>JSON.stringify({bounds:s.bounds,terrain:s.terrain,custom:s.custom?.config});
const rawSummary=u=>[u.id,u.team,u.regiment,u.role,u.x,u.y,u.face,u.hp,u.exit,u.stamina,u.ammo,u.morale,u.action,u.timeNext,u.think,u.target,u.readied,...(u.role==='crossbow'?[u.nextBoltAt]:[])];
// The trusted local worker writes this engine-local seal. It detects accidental
// state replacement/loss in the UI transfer, not malicious save edits.
const joinTime=before=>before.round*30;
function checkpointSeal(c){
 const index=new WeakMap();let id=0;
 return JSON.stringify(c,(_,v)=>{
  if(v===null||typeof v!=='object')return v;
  if(index.has(v))return {'$ref':index.get(v)};
  index.set(v,id++);
  if(v instanceof Map)return {'$map':[...v]};
  if(v instanceof Set)return {'$set':[...v]};
  return v;
 });
}

export function packPilotContinuation({before,checkpoint,frames,events,finalGroups,regiments,art,carriedShots=[],carriedArrowMisses=[]}){
 const end=joinTime(before);
 const liveShots=[...carriedShots,...events.filter(e=>e.kind==='arrow-release'||e.kind==='bolt-release')].filter(e=>e.until+(art?22:5)>=end);
 return {kind:model,seed:before.seed,terrainIdentity:terrainIdentity(before),checkpoint,join:frames.at(-1),regiments,liveShots,
  finalGroups,...(art?{artLead:frames.filter(f=>f.t>=end-.55&&f.t<end),artArrowMisses:[...new Set([...carriedArrowMisses,...events.filter(e=>(e.kind==='arrow-miss'||e.kind==='bolt-miss')).map(e=>e.shot)])].filter(id=>liveShots.some(q=>q.shot===id))}:{}),checkpointSeal:checkpointSeal(checkpoint),turn:before.round};
}

export function validatePilotContinuation(o,before,clips=null){
 if(!o||o.kind!==model||o.turn+1!==before?.round||!before?.localFirstTurnPilot||before.time!==(before.round-1)*30||
    o.seed!==before.seed||o.terrainIdentity!==terrainIdentity(before))
  return 'checkpoint-battle-mismatch';
 const c=o.checkpoint,end=before.time;
 if(!c||c.kind!=='alder-fighter-state-v1'||c.moraleVersion!==1||c.tick!==end/.05||c.dt!==.05||
    !Number.isInteger(c.rng)||!Array.isArray(c.units)||!Array.isArray(c.arrows)||!Array.isArray(c.commands)||
    !(c.openings instanceof Map)||!(c.sealedOpenings instanceof Set)||
    (c.previousPose!==null&&(!Array.isArray(c.previousPose)||c.previousPose.length!==c.units.length))||
    !Array.isArray(o.regiments)||!Array.isArray(o.finalGroups)||!Array.isArray(o.liveShots)||
    !Array.isArray(o.join?.units)||o.join.t!==end||o.join.units.length!==c.units.length)
  return 'checkpoint-shape';
 const actors=new Map(c.units.map(u=>[u.id,u])),groups=new Map(o.regiments.map(r=>[r.id,r])),headers=new Map(before.units.map(u=>[u.id,u]));
 if(actors.size!==c.units.length||groups.size!==o.regiments.length||headers.size!==groups.size||
    o.finalGroups.length!==groups.size||o.regiments.reduce((n,r)=>n+r.n,0)!==actors.size)
  return 'checkpoint-roster';
 for(const r of o.regiments){
  const v=headers.get(r.id),g=o.finalGroups.find(g=>g.id===r.id);
  if(!v||!g||r.team!==v.side||r.role!==v.type||!supported.includes(r.role)||
     !same([v.n,v.x,v.y,v.a,v.morale,(v.type==='archer'||v.type==='crossbow')?v.ammo:null],[g.n,g.x,g.y,g.a,g.morale?.mean??null,g.bolts??g.arrows]))
    return 'checkpoint-roster';
 }
 const center=[before.bounds.width/2,before.bounds.height/2],count=new Map(),ammo=new Map();
 const within=(a,b)=>Math.abs(a-b)<=5.001e-7;
 for(const [i,u] of c.units.entries()){
  const r=groups.get(u.regiment),v=o.join.units[i];
  if(!r||u.index!==i||!u.id.startsWith(r.id+':')||u.team!==r.team||u.role!==r.role||
    !finite(u.x,u.y,u.face,u.hp,u.stamina,u.timeNext,u.think)||u.stamina<0||u.stamina>1||
    !countMorale(u)||u.exit!==null&&(!Number.isFinite(u.exit)||u.exit>end)||
    (u.role==='archer'||u.role==='crossbow')&&(!Number.isInteger(u.ammo)||u.ammo<0||u.ammo>(u.role==='archer'?4:18)||u.role==='crossbow'&&!Number.isFinite(u.nextBoltAt))||
    v.id!==u.id||!within(v.x,u.x+center[0])||!within(v.y,u.y+center[1])||
    !within(v.hp,u.hp)||!within(v.a,u.face)||v.alive!==(u.exit===null)||v.morale!==u.morale/100||v.ammo!==u.ammo)
    return 'checkpoint-actor';
  if(u.exit===null){
   count.set(r.id,(count.get(r.id)??0)+1);ammo.set(r.id,(ammo.get(r.id)??0)+(u.ammo??0));
   if(u.action&&(!finite(u.action.from,u.action.until)||u.action.until<=end||u.action.from>end||
       typeof u.action.used!=='boolean'||u.action.wind!==null&&!Number.isFinite(u.action.wind)||
       typeof u.action.key!=='string'||clips&&!clips[u.action.key]||
       u.action.target!==null&&!actors.has(u.action.target)))return 'checkpoint-action';
  }
  if(u.target!==null&&!actors.has(u.target))return 'checkpoint-target';
  if(u.breach&&c.openings.get(u.breach.id)!==u.breach&&![...c.openings.values()].includes(u.breach))return 'checkpoint-breach';
 }
 for(const g of o.finalGroups)if((count.get(g.id)??0)!==g.n||(g.bolts??g.arrows)!==null&&(ammo.get(g.id)??0)!==(g.bolts??g.arrows))return 'checkpoint-count';
 const shots=new Map(o.liveShots.map(q=>[q.shot,q]));
 if(shots.size!==o.liveShots.length)return 'checkpoint-projectiles';
 for(const p of c.arrows){
  const cue=shots.get(p.id);
  if(!p.u||!p.v||actors.get(p.u.id)!==p.u||actors.get(p.v.id)!==p.v||
    !finite(p.x,p.y,p.ox,p.oy,p.until)||p.until<=end||!cue||cue.until!==p.until||cue.actor!==p.u.id||(p.kind==='bolt')!==(cue.projectile==='bolt')||
    !within(cue.x0,p.ox+center[0])||!within(cue.y0,p.oy+center[1])||
    !within(cue.x1,p.x+center[0])||!within(cue.y1,p.y+center[1]))return 'checkpoint-projectiles';
 }
 if(o.liveShots.some(s=>s.until>end&&!c.arrows.some(a=>a.id===s.shot)))return 'checkpoint-projectiles';
 try{
  const prior=JSON.parse(c.executed);
  if(!Array.isArray(prior)||prior.length<groups.size||prior.some((q,i)=>q.i!==i||!Number.isFinite(q.t)||q.t<0||q.t>end||!groups.has(q.regiment)))
   return 'checkpoint-orders';
 }catch{return 'checkpoint-orders';}
 if(checkpointSeal(c)!==o.checkpointSeal)return 'checkpoint-changed';
 return null;
}
export function summarizePilotJoin(o){
 const c=o.checkpoint;
 return {actors:c.units.map(rawSummary),projectiles:c.arrows.map(q=>[q.id,q.u.id,q.v.id,q.x,q.y,q.ox,q.oy,q.until,...(q.kind==='bolt'?['bolt']:[])]),
    tick:c.tick,rng:c.rng,openings:c.openings.size,commands:c.commands.filter(Boolean).length};
}
