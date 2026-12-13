import {mountedBodyHit} from './mounted-body-hit.mjs';
import {encodeRetinueCheckpoint,decodeRetinueCheckpoint,retinuePlaybackFrame,validateRetinueState} from '../native-shell/retinue-lifecycle.mjs';
import {moraleStart,moraleValue,updateMorale} from './pilot-morale.mjs';
import {SpatialBuckets} from '../worker-assets/spatial.mjs';
import {impactRecipient,landingPoint,volleyCues,volleyFacesShot} from '../worker-assets/ranged-game.mjs';
/* Banners experimental local-unit model. All values are game tuning, not historical measurements. */
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const wrap=(x)=>Math.atan2(Math.sin(x),Math.cos(x));
const round=(x)=>+x.toFixed(6);
const reach=1.22, clearance=.895;
export function simulate({seed=917, clips, center, terrain, size=28, dt=.05, duration=34, orders=[], index=false, layout=null,roles=null,contactFix=false,shieldBalance=false,readyFix=false,grounded=false,regiments=null,volleyGuard=false,pikeStance=false,pikeYield=false,localNativeMarch=false,nativeCourse=false,retainStride=1,resume=null,captureCheckpoint=false,booleanSpatial=false,captureAmmo=false,individualMorale=false,crossbow=null,mountedContact=null}){
 // Exact opposite headings have two equally short turns. The ranged
 // branch can back directly away; choose a stable side on that tie only.
 const phaseWrap=(roles||orders.some(o=>o.support))?angle=>{const w=wrap(angle);return Math.abs(Math.abs(w)-Math.PI)<1e-9?Math.PI:w;}:wrap;
 const groupIds=regiments?new Set(regiments.map(r=>r.id)):null;
 const orderGroup=u=>regiments?u.regiment:u.team;
 const cmdGroup=o=>regiments?o.regiment:o.team;
 const feetFor=c=>c?.mode==='withdraw';
 const acceptsCourse=c=>nativeCourse&&c?.mode==='native-route';
 const acceptingMarch=c=>acceptsCourse(c)||c?.mode==='archer-walk'||c?.mode==='regiment-walk'||c?.mode==='regroup';
 if(!Number.isSafeInteger(retainStride)||retainStride<1)throw RangeError('retainStride');
 const queue=orders.map((o,i)=>{
  if(!Number.isFinite(o.t)||o.t<0||o.t>duration||![0,1].includes(o.team)||groupIds&&!groupIds.has(o.regiment)||!['native-contact','native-route','hold','rally','advance','archer-walk','regiment-walk','regroup','withdraw'].includes(o.mode)||o.mode==='native-contact'&&(!nativeCourse||!groupIds?.has(o.targetRegiment)||o.targetRegiment===o.regiment)||o.mode==='native-route'&&(!nativeCourse||!groupIds||!Array.isArray(o.points)||!o.points.length||o.points.length>64||o.points.some(p=>!Number.isFinite(p.dx)||!Number.isFinite(p.dy)))||o.mode==='regiment-walk'&&(!groupIds||!Number.isFinite(o.dx)||!Number.isFinite(o.dy)||(localNativeMarch?Math.hypot(o.dx,o.dy)>65:Math.abs(o.dx)>8||Math.abs(o.dy)>12))||o.mode==='archer-walk'&&((regiments?!regiments.some(r=>r.id===o.regiment&&r.team===o.team&&r.role==='archer'):roles?.[o.team]!=='archer')||!Number.isFinite(o.dx)||!Number.isFinite(o.dy)||Math.abs(o.dx)>4||Math.abs(o.dy)>8)||['regroup','withdraw'].includes(o.mode)&&(!regiments?.some(r=>r.id===o.regiment&&r.team===o.team&&['sword','pike'].includes(r.role))||!Number.isFinite(o.x)||!Number.isFinite(o.y)||Math.hypot(o.x-center[0],o.y-center[1])>25)|| (o.mode==='rally'&&(!Number.isFinite(o.x)||Math.abs(o.x)>39||Math.sign(o.x)!==(o.team===0?-1:1))))throw new RangeError('Invalid team order '+i);
  return {...o,i};
 }).sort((a,b)=>a.t-b.t||a.i-b.i);
 const cursor=resume===null?null:structuredClone(resume);
 if(individualMorale&&(!regiments||cursor&&(cursor.moraleVersion!==1||!Array.isArray(cursor.units)||
    !cursor.units.every(u=>Number.isInteger(u.morale)&&u.morale>=0&&u.morale<=10000))))
   throw new RangeError('Checkpoint has no individual morale');
 const lastTick=Math.round(duration/dt);
 if(cursor&&(cursor.kind!=='alder-fighter-state-v1'||cursor.dt!==dt||!Number.isSafeInteger(cursor.tick)||cursor.tick<0||cursor.tick>=lastTick||
   !(cursor.openings instanceof Map)||!(cursor.sealedOpenings instanceof Set)||!Array.isArray(cursor.commands)||!Array.isArray(cursor.units)||!Array.isArray(cursor.arrows)||
   !Number.isInteger(cursor.rng)||cursor.rng<0||cursor.rng>0xffffffff||
   JSON.stringify(queue.filter(c=>c.t<=cursor.tick*dt+1e-9))!==cursor.executed))throw new RangeError('Invalid fighter checkpoint or changed history');
 const firstTick=cursor?cursor.tick+1:0;
 const commands=cursor?.commands??[null,null],openings=cursor?.openings??new Map(),sealedOpenings=cursor?.sealedOpenings??new Set(),orderLog=[];
 const sweptAfter=queue.find(c=>c.mode==='hold'&&c.refill===true)?.t??Infinity;
 let nextOrder=cursor?queue.filter(c=>c.t<=cursor.tick*dt+1e-9).length:0,previousPose=cursor?.previousPose??null,swept=false;
 let state=cursor?.rng??(seed>>>0);
 if(layout&&(!(Number.isInteger(layout.columns)&&layout.columns>=4&&Number.isFinite(layout.start))))throw new RangeError('Invalid test layout');
 const columns=layout?.columns??4, start=layout?.start??20.2;
 const rnd=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296};
 const [cx,cy]=center, units=cursor?.units??[],events=[],frames=[];
 if(!cursor&&!regiments)for(let team=0;team<2;team++)for(let n=0;n<size;n++){
  const dir=team?-1:1, row=Math.floor(n/columns), c=n%columns;
  const role=roles?.[team]??'sword', px=-dir*(start+row*1.49+rnd()*.36+(team?.52:0)),py=(c-(columns-1)/2)*1.2+(rnd()-.5)*(layout?.nativeOrigins ? .18 : .38);
  const formationX=layout?.nativeOrigins?.[team];
  const fx=formationX===undefined?px:formationX+px+dir*(start+(team?.52:0)+(Math.ceil(size/columns)-1)*1.49*.5+.18);
  units.push({id:(team?'R':'B')+n,index:units.length,team,dir,role,x:fx,y:py,face:team?Math.PI:0,vx:0,vy:0,
   rank:row,lane:c,pace:1.54+rnd()*.52, orderY:py*.84, bias:rnd()*2-1, hp:2.0+rnd()*.72,
   stamina:.81+rnd()*.19,timeNext:.15+rnd(),think:0,target:null,from:null,action:null,exit:null,since:0,
   clip:'idle', phase:rnd(), walking:false, waited:0, retreats:0, bodyPressure:0,...(role==='archer'?{ammo:4}:{})});
 }
 if(!cursor&&regiments)for(const r of regiments)for(let n=0;n<r.n;n++){
  const dir=r.team?-1:1,row=Math.floor(n/r.cols),col=n%r.cols;
  const heading=Number.isFinite(r.heading)?r.heading:(r.team?Math.PI:0);
  const dx=-(row-(Math.ceil(r.n/r.cols)-1)*.5)*(r.gap??1.49),dy=(col-(r.cols-1)*.5)*(r.gap??1.20);
  const x=r.x-cx+dx*Math.cos(heading)-dy*Math.sin(heading)+(rnd()-.5)*.18;
  const y=r.y-cy+dx*Math.sin(heading)+dy*Math.cos(heading)+(rnd()-.5)*.18;
  units.push({id:r.id+':'+n,regiment:r.id,index:units.length,team:r.team,dir,role:r.role,x,y,face:heading,vx:0,vy:0,
   rank:row,lane:col,pace:1.54+rnd()*.52,orderY:y*.98,bias:rnd()*2-1,hp:2+rnd()*.72,
   stamina:.81+rnd()*.19,timeNext:.15+rnd(),think:0,target:null,from:null,action:null,exit:null,since:0,
   clip:'idle',phase:rnd(),walking:false,waited:0,retreats:0,bodyPressure:0,...(r.role==='archer'?{ammo:4}:r.role==='crossbow'?{ammo:crossbow.ammo,nextBoltAt:0}:{})});
 }
 if(individualMorale&&!cursor){
  const moraleByGroup=new Map(regiments.map(r=>[r.id,moraleStart(r.morale)]));
  for(const u of units)u.morale=moraleByGroup.get(u.regiment);
 }
 if(!cursor&&pikeStance)for(const u of units)if(u.role==='pike')u.dirAngle=u.dir>0?0:Math.PI;
 let mount=null;
 if(mountedContact){
  const trial=validateRetinueState(mountedContact.deployment);
  if(!regiments||trial.riders.length!==1||trial.tick!==0||units.length!==2||units.filter(u=>u.role==='guard').length!==1||
     units.some(u=>!['guard','pike'].includes(u.role))||trial.riders[0].regiment!==units.find(u=>u.role==='guard').regiment||
     trial.riders[0].id!==units.find(u=>u.role==='guard').id+':rider'||trial.riders[0].side!==units.find(u=>u.role==='guard').team||
     orders.some(o=>o.regiment===trial.riders[0].regiment)||cursor&&!cursor.mountedContact)
   throw RangeError('unsupported mounted contact trial');
  mount=cursor?.mountedContact??{life:structuredClone(trial),hp:Object.fromEntries([...trial.riders,...trial.horses].map(v=>[v.id,units.find(u=>u.role==='guard').hp])),ended:false};
  decodeRetinueCheckpoint(encodeRetinueCheckpoint(mount.life),trial);
  if(!Object.values(mount.hp).every(n=>Number.isFinite(n)&&n>=0)||Object.keys(mount.hp).length!==2||
     [...mount.life.riders,...mount.life.horses].some(v=>!(v.id in mount.hp)||(mount.hp[v.id]===0)!==(v.status==='dead'))||
     (mount.life.tick>0)!==mount.ended||cursor&&mount.life.tick>cursor.tick)throw RangeError('invalid mounted checkpoint effects');
  const wrapper=units.find(u=>u.role==='guard'),r=mount.life.riders[0];
  Object.assign(wrapper,{x:r.x-cx,y:r.y-cy,face:r.yaw});
 }else if(cursor?.mountedContact||units.some(u=>u.role==='guard'))throw RangeError('mounted contact opt-in required');
 const initial=cursor?.initial??(regiments?units.map(u=>[u.id,round(u.x+cx),round(u.y+cy)]):null);
 const spatial=index?new SpatialBuckets():null;
 if(spatial)for(const u of units)spatial.move(u);
 const box=(a,b,c,d)=>spatial?spatial.box(a,b,c,d):units;
 const anyBox=(x,y,X,Y,p)=>spatial&&booleanSpatial?spatial.anyInBox(x,y,X,Y,p):box(x,y,X,Y).some(p);
 const nearby=(x,y,r)=>box(x-r,y-r,x+r,y+r);
 const emit=(t,kind,u,v=null,extra={})=>events.push({t:round(t),kind,actor:u.id,target:v?.id??null,...extra});
 const alive=u=>u.exit===null;
 const shieldRole=u=>u.role==='sword'||u.role==='spear';
 const meleeReach=(actor,foe)=>actor.role==='pike'?(pikeStance?1.96:1.78):actor.role==='spear'?1.54:actor.role==='militia'?1.14:contactFix&&foe.role==='archer'?1.06:reach;
 const arrows=cursor?.arrows??[], shotRange=20; // Fictional game tuning.
 const threat=u=>nearby(u.x,u.y,2.15).find(v=>v.team!==u.team&&alive(v)&&d(u,v)<2.15);
 const byID=new Map(units.map(u=>[u.id,u]));
 const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const lineFree=(u,v)=>{
   const dx=v.x-u.x,dy=v.y-u.y,den=dx*dx+dy*dy;
   return den>0&&!anyBox(Math.min(u.x,v.x)-.43,Math.min(u.y,v.y)-.43,Math.max(u.x,v.x)+.43,Math.max(u.y,v.y)+.43,a=>{
    if(a===u||a===v||!solid(a))return false;
    const k=((a.x-u.x)*dx+(a.y-u.y)*dy)/den;
    return !(k<.06||k>.94||Math.hypot(u.x+dx*k-a.x,u.y+dy*k-a.y)>.43);
   });
 };
 let time=0;
 const solid=u=>u.exit===null||time<u.exit+.35+(swept?dt+1e-8:0);
 function action(u,key,t,target=null,wind=null){
  u.action={key,from:t,until:t+clips[key].duration,target,wind,used:false};
 }
 // A pike held ready retains its threat through short occlusions from allies.
 // The attack itself still requires an open line, valid arc and real reach.
 function plantedPikeTarget(u,t){
  const prev=byID.get(u.target), prevDist=prev?d(u,prev):Infinity;
  const eligible=v=>v&&v.team!==u.team&&alive(v)&&d(u,v)<5.65&&((v.x-u.x)*u.dir> -2.2||d(u,v)<2.25);
  const previous=eligible(prev);
  if(previous&&lineFree(u,prev))u.pikeUnseenAt=null;
  else if(previous)u.pikeUnseenAt??=t;
  else u.pikeUnseenAt=null;
  const locked=previous&&((u.pikeUnseenAt===null)||(t-u.pikeUnseenAt<.54));
  let pick=locked?prev:null, score=locked?prevDist-.58:Infinity;
  for(const v of nearby(u.x,u.y,5.4)){
   if(!eligible(v)||v===prev)continue;
   const r=d(u,v);
   const clear=lineFree(u,v);
   if(!clear&&r<2.25)continue;
   const offset=Math.abs(wrap(Math.atan2(v.y-u.y,v.x-u.x)-u.dirAngle));
   const rating=r+offset*.13+(clear?0:.95);
   if(rating<score){pick=v;score=rating;}
  }
  if(pick!==prev)u.pikeUnseenAt=null;
  return pick;
 }
 function targetFor(u){
  let best=null,score=Infinity;
  // A common order suggests a direction; each soldier only considers nearby visible opponents.
  const ranged=u.role==='archer',bolts=u.role==='crossbow',limit=bolts?crossbow.range:ranged?shotRange:5.1;
  const designation=commands[orderGroup(u)]?.targetRegiment;
  if(bolts&&!Number.isInteger(designation))return null;
  for(const v of nearby(u.x,u.y,limit)){
   if(u.team===v.team||!alive(v)||bolts&&v.regiment!==designation)continue;
   const dst=d(u,v), forward=(v.x-u.x)*u.dir;
   if(dst>limit||forward<-1.8)continue;
   const bearing=Math.atan2(v.y-u.y,v.x-u.x);
   const blocked=!ranged&&!bolts&&!lineFree(u,v);
   if(blocked&&dst<2.4)continue;
   const q=dst+Math.abs(wrap(bearing-u.face))*.39+(v.id===u.target?-.25:0)+(blocked?.72:0);
   if(q<score){best=v;score=q;}
  }
  return best;
 }
 const valid=(u,x,y)=>{
  if(!terrain(x+cx,y+cy,.40))return false;
  // At a curved bank, two legal endpoints can straddle an invalid substep.
  if(queue.length)for(const f of [.25,.5,.75]){
   if(!terrain(u.x+(x-u.x)*f+cx,u.y+(y-u.y)*f+cy,.40))return false;
  }
  return !anyBox(x-1.22,y-1.22,x+1.22,y+1.22,v=>{
   const i=v.index; if(u===v||!solid(v))return false;
   if(Math.hypot(v.x-x,v.y-y)<clearance)return true;
   if(previousPose&&Math.hypot(v.x-x,v.y-y)<1.22){
    const [vx,vy]=previousPose[i], [ux,uy]=previousPose[u.index], dx=ux-vx,dy=uy-vy;
    const mx=x-v.x-dx,my=y-v.y-dy, ss=mx*mx+my*my;
    const z=ss?clamp(-(dx*mx+dy*my)/ss,0,1):0;
    if(Math.hypot(dx+z*mx,dy+z*my)<.801)return true;
   }
   return false;
  });
 };
 for(let tick=firstTick;tick<=lastTick;tick++){
  const t=time=tick*dt; swept=t+1e-9>=sweptAfter;
  while(nextOrder<queue.length&&queue[nextOrder].t<=t+1e-9){
   let cmd=queue[nextOrder++];const group=cmdGroup(cmd);
   if(acceptsCourse(cmd)&&cmd.recenter){
    const roster=units.filter(u=>orderGroup(u)===group&&alive(u));
    if(roster.length){
     const x=cx+roster.reduce((v,u)=>v+u.x,0)/roster.length;
     const y=cy+roster.reduce((v,u)=>v+u.y,0)/roster.length;
     cmd={...cmd,points:cmd.points.map(p=>({dx:p.dx+cmd.recenter.x-x,dy:p.dy+cmd.recenter.y-y}))};
    }
   }
   commands[group]=cmd.mode==='advance'?null:{...cmd,anchors:new Map(units.filter(u=>orderGroup(u)===group&&alive(u)).map(u=>[u.id,[u.x,u.y]]))};
   if(acceptsCourse(cmd)){for(const u of units)if(orderGroup(u)===group)u.routeLeg=0;}
   if(regiments&&(cmd.mode==='archer-walk'||acceptsCourse(cmd))){
    for(const u of units){
     if(orderGroup(u)!==group||!alive(u))continue;
     if(u.role==='crossbow'){
      if(u.action?.key==='crossbow-cycle'&&!u.action.used){emit(t,'bolt-order-interrupt',u);u.action=null;}
      u.target=null;continue;
     }
     if(u.role!=='archer')continue;
     if(u.action?.key==='archer-shot'&&!u.action.used)emit(t,'archer-order-interrupt',u);
     u.action=null;u.target=null;u.readied=false;
    }
   }
   if(cmd.mode==='hold'&&cmd.support){
    const anchors=commands[group].anchors;
    const ranks=units.filter(u=>orderGroup(u)===group&&alive(u));
    const frontRank=ranks.reduce((rank,u)=>Math.min(rank,u.rank),Infinity);
    // Reissuing hold after losing the original line uses the first surviving rank.
    // A depleted group still records the order, but has no fighter to dress.
    if(ranks.length){
     const line=ranks.filter(u=>u.rank===frontRank);
     const edge=line.reduce((total,u)=>total+u.x,0)/line.length;
     const mid=regiments?line.reduce((a,u)=>a+u.y,0)/line.length:0;
     if(cmd.shieldWall){
      // Keep fixed frontage; dress around the same front point rather than chasing the enemy.
      const ordered=line.sort((a,b)=>a.y-b.y), frontage=ordered.map((_,j)=>mid+(j-(ordered.length-1)/2)*(cmd.adaptiveWall?.84:.88));
      for(const u of ranks){
       const rank=u.rank-frontRank,j=Math.min(frontage.length-1,u.lane),bend=.11*Math.cos((j-(frontage.length-1)/2)*.9);
       const stagger=rank===0?0:(rank%2?-.26:.26)+.10*u.bias;
       const physical=[edge-u.dir*(rank*1.23+bend+(rank===0?(j%2?(cmd.adaptiveWall?-.17:-.105):(cmd.adaptiveWall?.17:.105)):.10*u.bias)),frontage[j]+stagger];
       if(terrain(physical[0]+cx,physical[1]+cy,.4))anchors.set(u.id,physical);
      }
      Object.assign(commands[group],{wallEdge:edge,wallMid:mid,frontage});
      emit(t,'shield-wall-dress',ordered[0],null,{x:round(cx+edge),y:round(cy+mid)});
     }else for(const [id,[x,y]] of anchors)anchors.set(id,[edge+(x-edge)*.73,mid+(y-mid)*.88]);
     emit(t,'dress-ranks',line[0]);
    }
   }
   if(cmd.mode==='regroup'||cmd.mode==='withdraw'){
    const formation=regiments.find(r=>r.id===group);
    const retreating=cmd.mode==='withdraw';
    const survivors=units.filter(u=>orderGroup(u)===group&&alive(u)).sort((a,b)=>(b.x-a.x)*a.dir||a.y-b.y||a.index-b.index);
    const depth=Math.ceil(survivors.length/formation.cols);
    for(let i=0;i<survivors.length;i+=formation.cols){
     const row=survivors.slice(i,i+formation.cols).sort((a,b)=>a.y-b.y||a.index-b.index);
     row.forEach((u,c)=>{
      const x=cmd.x-cx-u.dir*(Math.floor(i/formation.cols)-(depth-1)*.5)*1.31;
      const y=cmd.y-cy+(c-(row.length-1)*.5)*1.16;
      if(terrain(x+cx,y+cy,.4)){
       commands[group].anchors.set(u.id,[x,y]);
       emit(t,retreating?'withdraw-slot':'regroup-slot',u,null,{x:round(x+cx),y:round(y+cy)});
      }
      if(cmd.planted){
       u.backPhase=(u.index%2)*.5;
       u.backStart=t+.052*(u.index%4)+.075*(u.rank%3)+.110*Math.abs(u.bias);
       u.backHalf=.315+.075*Math.abs(u.bias);
      }
      if(!u.action)u.target=null;
     });
    }
   }
   if(cmd.mode==='rally'){
    const survivors=units.filter(u=>orderGroup(u)===group&&alive(u)).sort((a,b)=>(a.x-b.x)*(cmd.team===0?1:-1)||a.y-b.y);
    const lead=survivors.slice(0);
    const slots=new Map();
    // Near-bank fighters clear to the furthest open row first; avoid a jam at the rally point.
    for(let i=0;i<lead.length;i+=5){
     const row=lead.slice(i,i+5).sort((a,b)=>a.y-b.y);
     row.forEach((u,c)=>slots.set(u.id,[cmd.x-u.dir*(Math.ceil(lead.length/5)-1-Math.floor(i/5))*1.21,(c-(row.length-1)/2)*1.23]));
    }
    commands[group].slots=slots;
   }
   orderLog.push({command:cmd.mode,t:round(t),team:cmd.team,x:cmd.x??null,...(regiments?{regiment:group}:{})});
  }
  // Test order: a leading vacancy can be claimed by one defender and one advancing foe.
  for(const command of commands){
   if(!command||command.mode!=='hold'||command.refill!==true||tick%(command.adaptiveWall?2:4)!==0)continue;
   command.replacing??=new Map();
   command.retryAfter??=new Map();
   for(const [id,r] of command.replacing){
    const u=byID.get(id);
    const expired=t-r.time>=(command.adaptiveWall?2.75:3.8)&&Math.hypot(r.sx-u.x,r.sy-u.y)>=.45;
    if(r.entered||(!r.liveOwner&&!alive(u))||(alive(u)&&!expired))continue;
    // Yield a repeatedly blocked claim, do not freeze a fighter indefinitely.
    command.replacing.delete(id);
    command.anchors.set(id,r.old);
    command.anchors.set(r.vacated,[r.sx,r.sy]);command.localHolds?.delete(r.vacated);
    command.retryAfter.set(id,t+(command.adaptiveWall?.55:2.2));
    emit(t,'reserve-yield',u,byID.get(r.vacated));
   }
   const team=command.team;
   if(command.adaptiveWall){command.vacantSince??=new Map();command.localHolds??=new Set();}
   for(const [id,slot] of command.adaptiveWall?[...command.anchors]:command.anchors){
    const fallen=byID.get(id);
    if(!fallen||command.localHolds?.has(id))continue;
    const living=alive(fallen);
    const [sx,sy]=slot;
    if(living&&!command.adaptiveWall||command.adaptiveWall&&Math.abs(sx-command.wallEdge)>.55)continue;
    if(living){
     const physicalGap=Math.hypot(sx-fallen.x,sy-fallen.y);
     // Ignore early dressing and tiny kicks. A real displaced owner must leave
     // this established part of the line visibly open while an enemy can reach it.
     if(t-command.t<1.35||command.replacing.has(id)&&!command.replacing.get(id).entered||physicalGap<.56||!nearby(sx,sy,2.35).some(v=>v.team!==team&&alive(v)&&d(v,{x:sx,y:sy})<2.35)){
      command.vacantSince.delete(id);continue;
     }
     if(!command.vacantSince.has(id)){command.vacantSince.set(id,t);continue;}
     if(t-command.vacantSince.get(id)<.20)continue;
    }else if(command.adaptiveWall){
     if(!openings.has(id)&&!sealedOpenings.has(id))openings.set(id,{id,sx,sy,dir:fallen.dir,team,dead:fallen.exit,holder:null});
    }else if(solid(fallen)||t-fallen.exit<.48)continue;
    if(!nearby(sx,sy,2.9).some(v=>v.team!==team&&alive(v)&&Math.hypot(sx-v.x,sy-v.y)<2.9))continue;
    if(nearby(sx,sy,.62).some(v=>v.team===team&&alive(v)&&Math.hypot(sx-v.x,sy-v.y)<.62))continue;
    let best=null,score=Infinity;
    for(const u of nearby(sx,sy,4)){
     if(u===fallen||orderGroup(u)!==cmdGroup(command)||!alive(u)||u.action||command.replacing.has(u.id)||(command.retryAfter.get(u.id)??0)>t||u.stamina<.34)continue;
     const depth=(sx-u.x)*u.dir,lateral=Math.abs(sy-u.y),dist=Math.hypot(depth,lateral);
     if(depth<(living?.36:.64)||dist>4.0||lateral>(living?1.90:1.55))continue;
     // Select only neighbours able to enter the opening without passing through a body.
     const probe={x:sx,y:sy};
     const direct=lineFree(u,probe);
     if(!direct&&(!command.adaptiveWall||living))continue;
     if(!direct&&nearby(u.x,u.y,1.30).some(v=>v!==fallen&&v.team!==u.team&&alive(v)&&d(u,v)<1.30))continue;
     const weight=dist+.62*lateral+(1-u.stamina)*.3+(direct?0:1.8);
     if(weight<score){best=u;score=weight;}
    }
    if(!best)continue;
    const old=command.anchors.get(best.id);
    if(living){
     command.anchors.set(id,[fallen.x,fallen.y]); // wounded defender holds locally; no head-on swap path
     command.vacantSince.delete(id);command.localHolds.add(id);
    }else command.anchors.delete(id);
    command.anchors.set(best.id,slot);command.localHolds?.delete(best.id);
    command.replacing.set(best.id,{vacated:id,sx,sy,old,time:t,liveOwner:living});
    if(command.adaptiveWall&&openings.has(id))openings.get(id).defender=best.id;
    emit(t,'reserve-order',best,fallen,{x:round(sx+cx),y:round(sy+cy),...(command.adaptiveWall?{cause:living?'displaced':'casualty'}:{})});
   }
  }
  if(openings.size&&tick%2===0)for(const [id,opening] of openings){
   const {sx,sy,team,dir,dead}=opening;
   const occupant=nearby(sx,sy,.58).find(v=>alive(v)&&d(v,{x:sx,y:sy})<.58);
   if(occupant||t-dead>3.0){
    if(occupant?.id===opening.holder)emit(t,'breach-entry',occupant,byID.get(id));
    if(opening.holder){const claimant=byID.get(opening.holder);if(claimant)claimant.breach=null;}
    openings.delete(id);sealedOpenings.add(id);continue;
   }
   if(opening.holder){
    const u=byID.get(opening.holder);
    if(alive(u)&&t-opening.since<1.6)continue;
    u.breach=null;opening.holder=null;
   }
   if(opening.lastClaim&&t-opening.lastClaim<1.8)continue;
   const entrants=nearby(sx,sy,2.7).filter(u=>u.team!==team&&alive(u)&&!u.action&&!u.breach&&u.role!=='archer'&&!commands[orderGroup(u)]&&u.stamina>.26&&(u.x-sx)*dir>-.3&&d(u,{x:sx,y:sy})<2.7).sort((a,b)=>d(a,{x:sx,y:sy})-d(b,{x:sx,y:sy})||a.index-b.index);
   const u=entrants[0];
   if(u){opening.holder=u.id;opening.since=t;opening.lastClaim=t;u.breach=opening;emit(t,'breach-attempt',u,byID.get(id));}
  }
  const boltCue=volleyGuard?volleyCues(arrows,t,(x,y)=>nearby(x,y,.87),u=>shieldRole(u)&&u.stamina>.30&&(!u.action||u.action.key==='guard-hold')):null;
  if(boltCue)for(const u of units)if(alive(u)){
   const q=boltCue.get(u.id);
   if(!q){u.lastVolleyCue=null;continue;}
   if(q.id!==u.lastVolleyCue){
    u.lastVolleyCue=q.id;
    emit(t,'volley-guard',u,q.u,{shot:q.id,until:q.until});
   }
  }
  if(roles||volleyGuard&&regiments)for(let i=0;i<arrows.length;){
   const q=arrows[i];if(q.until>t+1e-9){i++;continue;}
   arrows.splice(i,1);
   const {u,v:intent,x,y}=q;
   const v=readyFix?impactRecipient(x,y,nearby(x,y,.87)):intent;
   const hit=readyFix?!!v:alive(v)&&Math.hypot(v.x-x,v.y-y)<1.05;
   const bolt=q.kind==='bolt';
   emit(t,hit?(bolt?'bolt-contact':'arrow-contact'):(bolt?'bolt-miss':'arrow-miss'),u,v,{shot:q.id,...(bolt?{projectile:'bolt'}:{}),...(readyFix?{intended:intent.id,friendly:!!v&&v.team===u.team}:{})});
   if(hit){
    const shielded=shieldBalance&&shieldRole(v)&&v.stamina>.3&&(!volleyGuard||(!v.action||v.action.key==='guard-hold')&&v.clip==='guard-hold'&&volleyFacesShot(q,v));
    if(shielded)emit(t,bolt?'bolt-shield':'arrow-shield',u,v,{shot:q.id,...(bolt?{projectile:'bolt'}:{})});
    v.hp-=bolt?(shielded?.496:.992):(shielded?.31:.62);v.stamina=clamp(v.stamina-(shielded?.055:.1),0,1);
    if(v.hp<=0){v.exit=t;v.clip='remove';v.since=t;action(v,'remove',t);}
    else if(shielded&&volleyGuard){action(v,'shield-hit',t,u.id);v.timeNext=Math.max(v.timeNext,t+.27);}
    else if(!shielded){if(readyFix&&v.role==='archer')v.readied=false;action(v,'body-hit',t);v.timeNext=t+.45;}
   }
  }
  for(const u of units){
   if(!alive(u))continue;
   if(t>=u.think&&!u.action){
    const pike=pikeStance&&u.role==='pike';
    const best=commands[orderGroup(u)]?.mode==='rally'||acceptingMarch(commands[orderGroup(u)])?null:pike?plantedPikeTarget(u,t):targetFor(u);
    if((best?.id??null)!==u.target){
     if(best&&u.from!==null&&u.from!==best.id)emit(t,'retarget',u,best,{old:u.from});
     if(best){u.from=best.id;emit(t,'acquire',u,best);}
     u.target=best?.id??null;
    }
    u.think=pike?t+.29+rnd()*.16:t+.15+rnd()*.11;
   }
   const a=u.action;
   if(!a)continue;
   // Only the nearby archer cancels a wind-up. Do not pause the entire regiment.
   if(regiments&&u.role==='archer'&&(a.key==='archer-ready'||a.key==='archer-shot'&&!a.used)){
    const foe=threat(u);
    if(foe){u.action=null;u.readied=false;u.timeNext=Math.max(u.timeNext,t+.23);emit(t,'archer-close-interrupt',u,foe,{clip:a.key});continue;}
   }
   if(regiments&&u.role==='crossbow'&&a.key==='crossbow-cycle'&&!a.used&&threat(u)){
    u.action=null;u.timeNext=Math.max(u.timeNext,t+.23);emit(t,'bolt-close-interrupt',u,null,{clip:a.key});continue;
   }
   if(a.wind!==null&&!a.used&&t+1e-9>=a.wind){
    a.used=true;
    const v=byID.get(a.target);
    if(a.key==='crossbow-cycle'){
     const order=commands[orderGroup(u)];
     if(!v||!alive(v)||!u.ammo||d(u,v)>crossbow.range||!crossbow.sight(u,v)||
        !order?.volley||order.targetRegiment!==v.regiment){
      emit(t,'bolt-withheld',u,v,{projectile:'bolt'});continue;
     }
     u.ammo--;
     u.nextBoltAt=t+crossbow.reload;  // stock cadence measured release to release
     const distance=d(u,v),id=String(u.id)+':bolt:'+u.ammo;
     const rand=salt=>{let k=Math.imul(seed^(u.index*4093+u.ammo*239+salt),0x45d9f3b);k=Math.imul(k^(k>>>16),0x45d9f3b);return ((k^(k>>>16))>>>0)/4294967296;};
     const [sampleX,sampleY]=landingPoint(v.x,v.y,20*distance/crossbow.range,rand(251),rand(407));
     const x=round(sampleX),y=round(sampleY),ox=u.x+Math.cos(u.face)*.60,oy=u.y+Math.sin(u.face)*.60;
     const until=round(t+clamp(distance*.014,.18,1.80));
     arrows.push({u,v,x,y,until,id,ox,oy,kind:'bolt'});
     emit(t,'bolt-release',u,v,{projectile:'bolt',shot:id,until,x0:round(ox+cx),y0:round(oy+cy),x1:round(x+cx),y1:round(y+cy),arc:0,distance:round(distance)});
     continue;
    }
    if(a.key==='archer-shot'){
     if(!v||!alive(v)||!u.ammo||d(u,v)>shotRange){emit(t,'arrow-withheld',u,v);continue;}
     u.ammo--;
     const dist=d(u,v), scatter=readyFix?clamp((dist-4)/16,0,1):0;
     const random=salt=>{let k=Math.imul(seed^(u.index*4093+u.ammo*239+salt),0x45d9f3b);k=Math.imul(k^(k>>>16),0x45d9f3b);return ((k^(k>>>16))>>>0)/4294967296;};
     const [sampleX,sampleY]=readyFix?landingPoint(v.x,v.y,dist,random(151),random(901)):[v.x+v.vx*.34,v.y+v.vy*.34];
     const xx=round(sampleX),yy=round(sampleY);
     const origin=[u.x+Math.cos(u.face)*.53,u.y+Math.sin(u.face)*.53];
     const until=round(t+clamp(d(u,v)*.031,.23,.69)), id=String(u.id)+':'+u.ammo;
     arrows.push({u,v,x:xx,y:yy,until,id,...(volleyGuard?{ox:origin[0],oy:origin[1]}:{})});
     emit(t,'arrow-release',u,v,{shot:id,until,x0:round(origin[0]+cx),y0:round(origin[1]+cy),x1:round(xx+cx),y1:round(yy+cy),...(readyFix?{arc:round(scatter*.8),distance:round(dist)}:{})});
     continue;
    }
    if(!v||!alive(v)||d(u,v)>(['pike','spear','militia'].includes(u.role)?meleeReach(u,v)+.11:contactFix&&v.role==='archer'?1.17:reach+.13)||!lineFree(u,v)){emit(t,'whiff',u,v);continue;}
    if(mount&&v.role==='guard'){
     if(mount.ended)continue;
     const roll=rnd(),out=roll<.54&&v.stamina>.22?'evade':'body-hit';
     if(out==='evade'){emit(t,out,u,v);continue}
     const damage=.82+rnd()*.40;
     const result=mountedBodyHit({source:{id:u.id,x:u.x+cx,y:u.y+cy},target:v.id+':rider',life:mount.life,damage,
        reach:meleeReach(u,v)+.11,tick,ground:(x,y)=>terrain(x,y),hp:mount.hp});
     if(!result){emit(t,'whiff',u,v);continue}
     emit(t,out,u,v,{damage,d:round(d(u,v)),mounted:result.event});
     mount.life=result.life;
     const r=mount.life.riders[0];Object.assign(v,{x:r.x-cx,y:r.y-cy,face:r.yaw});spatial?.move(v);
     mount.ended=result.event.effect!=='damage';
     // Stop the narrow interaction on first casualty; leave both body records for replay.
     continue;
    }
    const faceDiff=Math.abs(wrap(Math.atan2(u.y-v.y,u.x-v.x)-v.face));
    const guard=commands[orderGroup(v)];
    const covering=guard?.support&&shieldRole(v)&&faceDiff<1.32?
      nearby(v.x,v.y,1.48).find(a=>a!==v&&a.team===v.team&&alive(a)&&shieldRole(a)&&!a.action&&a.stamina>.40&&d(a,v)<1.48&&d(a,u)<1.94&&(!guard.adaptiveWall||lineFree(a,u))&&Math.abs(wrap(Math.atan2(u.y-a.y,u.x-a.x)-a.face))<1.0):null;
    const roll=rnd(), out=v.role!=='pike'&&v.role!=='militia'&&(!contactFix||v.role!=='archer')&&roll<(covering?.54:.39)&&faceDiff<1.32?'shield-hit':roll<.54&&v.stamina>.22?'evade':'body-hit';
    if(covering&&out==='shield-hit'&&roll>=.39){
     covering.stamina-=.12;action(covering,'guard-hold',t,u.id);emit(t,'ally-cover',covering,v,{against:u.id});
    }
    const damage=out==='body-hit'?.82+rnd()*.40:0;
    v.hp-=damage;v.stamina=clamp(v.stamina-.16,0,1);
    if(readyFix&&v.role==='archer')v.readied=false;
    if(v.action&&v.action.wind!==null&&!v.action.used)emit(t,'interrupt',v,u);
    emit(t,out,u,v,{damage,d:round(d(u,v))});
    if(v.hp<=0){v.exit=t;v.clip='remove';v.since=t;action(v,'remove',t);continue;}
    action(v,out==='body-hit'&&damage>1.10?'body-heavy':out,t);
    v.timeNext=t+.49+rnd()*.57;
   }
  }
  const groupCenters=new Map();
  if(nativeCourse&&queue.some(c=>c.mode==='native-contact')){
   for(const u of units)if(alive(u)){const r=groupCenters.get(u.regiment)??{x:0,y:0,n:0};r.x+=u.x;r.y+=u.y;r.n++;groupCenters.set(u.regiment,r);}
   for(const r of groupCenters.values()){r.x/=r.n;r.y/=r.n;}
  }
  for(const u of units)if(u.action&&t>=u.action.until&&alive(u)){
   if(readyFix&&u.action.key==='archer-ready')u.readied=true;
   u.action=null;
  }
  previousPose=swept?units.map(u=>[u.x,u.y]):null;
  // Alternate processing order and rotate it, so geometry and space—not insertion order—drive the crowd.
  const order=units.map((_,i)=>units[(tick+(tick%2?i:units.length-i))%units.length]);
  for(const u of order){
   if(!alive(u)||mount&&(u.role==='guard'||mount.ended))continue;
   const command=commands[orderGroup(u)];
   const relief=command?.replacing?.get(u.id);
   const v=byID.get(u.action?.target??u.target), target=v&&alive(v)?v:null;
   const wall=command?.shieldWall===true&&shieldRole(u);
   const wallNear=wall?nearby(command.wallEdge,command.wallMid,5.25).filter(e=>e.team!==u.team&&alive(e)&&(e.x-command.wallEdge)*u.dir>-.65):[];
   const wallPressure=wallNear.some(e=>Math.hypot(e.x-command.wallEdge,e.y-command.wallMid)<=4.8);
   const firstRank=wall&&!command.localHolds?.has(u.id)&&Math.abs(command.anchors.get(u.id)[0]-command.wallEdge)<.42&&(!command.adaptiveWall||Math.abs(u.x-command.wallEdge)<.67);
   const side=wall&&u.y>=command.wallMid?1:-1;
   const neighbors=wall&&command.adaptiveWall&&!firstRank?nearby(u.x,u.y,1.45):[];
   const exposed=neighbors.length&&!neighbors.some(v=>v!==u&&v.team===u.team&&alive(v)&&(v.y-u.y)*side>.36&&Math.abs(v.x-u.x)<.95);
   const exposedRear=neighbors.length&&!neighbors.some(v=>v!==u&&v.team===u.team&&alive(v)&&(v.x-u.x)*u.dir<-.36&&Math.abs(v.y-u.y)<.95);
   const flank=exposed||exposedRear?nearby(u.x,u.y,2.55).filter(v=>v.team!==u.team&&alive(v)&&((exposed&&(v.y-u.y)*side>.52)||(exposedRear&&(v.x-u.x)*u.dir<-.52))&&d(u,v)<2.55&&lineFree(u,v)).sort((a,b)=>d(u,a)-d(u,b)||a.index-b.index)[0]:null;
   if(flank&&!u.flankGuard)emit(t,'wall-flank-guard',u,flank);
   u.flankGuard=!!flank;
   const wallFacing=u.dir>0?0:Math.PI;
   const dst=target?d(u,target):Infinity;
   const bearing=target?Math.atan2(target.y-u.y,target.x-u.x):u.dir>0?0:Math.PI;
   const ranged=u.role==='archer'||u.role==='crossbow',engaged=dst<2.25;
   const closeCover=command?.support&&!target&&nearby(u.x,u.y,1.65).find(w=>w!==u&&w.team===u.team&&alive(w)&&w.target&&d(u,w)<1.65);
   const coverBearing=closeCover?byID.get(closeCover.target):null;
   const plant=grounded&&u.role==='archer';
   if(plant&&!u.action&&!acceptsCourse(command)&&command?.mode!=='archer-walk'&&target&&dst>1.25&&dst<3.12&&t>=(u.nextBack??0)&&Math.abs(wrap(bearing-u.face))<.68){
    action(u,'archer-back',t,target.id);
    u.action.bearing=u.face;
    u.readied=false;
    u.nextBack=t+1.52+.34*Math.abs(u.bias);
    emit(t,'archer-backstep',u,target);
   }
   const velocityFace=Math.atan2(u.vy,Math.abs(u.vx)+Math.abs(u.vy)>.08?u.vx:u.dir);
   const facingForward=u.dir>0?0:Math.PI;
   const withdrawBearing=target?facingForward+clamp(wrap(bearing-facingForward),-.86,.86):facingForward;
   const shotCue=boltCue?.get(u.id);
   const nativeVolley=nativeCourse&&ranged&&command?.mode==='hold'&&command.volley===true&&target&&target.regiment===command.targetRegiment;
   let faceGoal=nativeCourse&&Number.isFinite(command?.facing)&&(command.withdrawing||!nativeVolley&&!engaged&&(!acceptsCourse(command)||u.routeLeg>=command.points.length))?command.facing:shotCue&&!engaged&&!flank?Math.atan2(shotCue.oy-u.y,shotCue.ox-u.x):command?.mode==='withdraw'?withdrawBearing:u.action?.key==='archer-back'?u.action.bearing:command?.mode==='rally'&&!u.action?velocityFace:(engaged||ranged&&target)?bearing:coverBearing&&alive(coverBearing)?Math.atan2(coverBearing.y-u.y,coverBearing.x-u.x):flank?Math.atan2(flank.y-u.y,flank.x-u.x):wall?wallFacing:velocityFace;
   const pike=pikeStance&&u.role==='pike'&&(!command||command.mode==='hold');
   if(pike){
    // Walking direction is not an aiming instruction. A pike planted at the
    // line retains its established stance, with staggered real aim decisions.
    u.pikeAim??=u.dirAngle;
    if(target&&dst<3.35){
     const attacking=u.action?.key.startsWith('attack');
     if(!attacking&&t>=(u.nextPikeAim??0)){
      const gap=wrap(bearing-u.pikeAim);
      if(Math.abs(gap)>.14)u.pikeAim=bearing;
      u.nextPikeAim=t+.17+(u.index%7)*.023+Math.abs(u.bias)*.055;
     }
     faceGoal=u.pikeAim;
    }else if(!u.action){
     if(Math.hypot(u.vx,u.vy)>.28&&(!target||dst>3.8))u.pikeAim=u.dirAngle;
     faceGoal=u.pikeAim;
    }else faceGoal=u.pikeAim;
   }
   const yieldPike=pikeYield&&pikeStance&&u.role==='pike'&&!feetFor(command);
   if(yieldPike&&!u.action&&command?.mode==='rally'){
    // Keep the upper body oriented along the route while yielding to allies.
    const route=u.groupHeading??Math.atan2(u.vy,u.vx||u.dir);
    faceGoal=route;
   }
   const turnRate=pike||yieldPike?3.12+(u.index%5)*.157+Math.abs(u.bias)*.24:4.6;
   if(nativeCourse&&command?.brace&&!engaged&&Number.isFinite(command.facing))faceGoal=command.facing;
   u.face=phaseWrap(u.face+clamp(phaseWrap(faceGoal-u.face),-dt*turnRate,dt*turnRate));
   if(!ranged&&!acceptingMarch(command)&&command?.mode!=='rally'&&(!relief||relief.entered||dst<1.01)&&!u.action&&target&&dst<=meleeReach(u,target)&&(!command||command.mode==='withdraw'||command.mode==='native-contact'||d(u,{x:command.anchors.get(u.id)[0],y:command.anchors.get(u.id)[1]})<=1.1)&&lineFree(u,target)&&t>=u.timeNext&&u.stamina>.24&&Math.abs(wrap(bearing-u.face))<.58){
    const k=['pike','spear'].includes(u.role)?'attack-2':'attack-'+(1+Math.floor(rnd()*3));const wind=t+clips[k].duration*[0,.41,.39,.48][+k.at(-1)];
    action(u,k,t,target.id,wind);u.timeNext=t+clips[k].duration+.20+rnd()*.76;u.stamina-=.24;
    emit(t,'attack',u,target,{d:round(dst),clip:k});
   }
   const pressed=regiments&&ranged&&threat(u);
   if(pressed)u.readied=false;
   if(u.role==='crossbow'&&!pressed&&nativeVolley&&!u.action&&u.ammo&&dst>3.7&&dst<=crossbow.range&&
       t>=u.timeNext&&t+clips['crossbow-cycle'].release>=u.nextBoltAt-1e-8&&Math.abs(wrap(bearing-u.face))<.28&&crossbow.sight(u,target)){
    action(u,'crossbow-cycle',t,target.id,t+clips['crossbow-cycle'].release);
    emit(t,'bolt-prepare',u,target,{clip:'crossbow-cycle',projectile:'bolt'});
   }
   if(readyFix&&u.role==='archer'&&!pressed&&!u.readied&&!u.action&&(!command||nativeVolley)&&target&&dst>3.7&&Math.hypot(u.vx,u.vy)<.15&&Math.abs(wrap(bearing-u.face))<.28){
    action(u,'archer-ready',t,target.id);emit(t,'bow-ready',u,target);
   }
   if(u.role==='archer'&&!pressed&&(!readyFix||u.readied)&&command?.mode!=='archer-walk'&&!acceptsCourse(command)&&!u.action&&target&&dst<shotRange&&dst>3.7&&t>=u.timeNext&&u.ammo&&Math.abs(wrap(bearing-u.face))<.3){
    action(u,'archer-shot',t,target.id,t+clips['archer-shot'].release);
    u.timeNext=t+clips['archer-shot'].duration+.27+rnd()*.98;
    emit(t,'arrow-prepare',u,target,{clip:'archer-shot'});
   }
   let gx=u.dir,gy=(u.orderY-u.y)*.21, speed=u.pace,resting=false,nextBack=null;
   const feet=command?.mode==='withdraw'&&command.planted;
   const halfStepTravel=f=>{const i=Math.floor(f),p=f-i;return i+.25*p+.75*p*p*(3-2*p);};
   const factor=clamp((Math.abs(u.x)-14.9)/7,0,1);
   gy+=(u.orderY*(1+factor*.7)-u.y)*.57;
   if(target&&dst<4.3){gx=Math.cos(bearing);gy=Math.sin(bearing);}
   if(command){
    const [ox,oy]=command.anchors.get(u.id);
    if(command.mode==='native-contact'){
      const enc=groupCenters.get(command.targetRegiment);
      if(target){gx=target.x-u.x;gy=target.y-u.y;speed=dst>meleeReach(u,target)?Math.min(u.pace,Math.max(.12,dst-meleeReach(u,target)+.15)):0;}
      else if(enc){gx=enc.x-u.x;gy=enc.y-u.y;speed=u.pace;}
      else{gx=0;gy=0;speed=0;}
    }else if(command.mode==='regroup'||command.mode==='withdraw'){
     gx=ox-u.x;gy=oy-u.y;
     const dist=Math.hypot(gx,gy);
     speed=dist<.10?0:Math.min(command.mode==='withdraw'?Math.min(u.pace,1.34):u.pace,dist*1.7);
     if(feet){
      speed=0;
      if(t+1e-9>=u.backStart&&!u.action&&dist>=.10){
       nextBack=u.backPhase+dt/(2*u.backHalf);
       const delta=.32*(halfStepTravel(2*nextBack)-halfStepTravel(2*u.backPhase));
       speed=Math.min(delta/dt,dist/dt)*Math.min(1,dist/.32);
       const len=Math.max(1e-8,dist);gx/=len;gy/=len;
      }
     }
    }else if(acceptsCourse(command)){
     // Preserve native waypoint order. Slot offsets stay relative to the
     // original formation; a nearby ally may delay only that one actor.
     let point=command.points[u.routeLeg];
     while(point&&Math.hypot(ox+point.dx-u.x,oy+point.dy-u.y)<.19){
      emit(t,'native-waypoint',u,null,{leg:u.routeLeg});
      point=command.points[++u.routeLeg];
     }
     if(point){gx=ox+point.dx-u.x;gy=oy+point.dy-u.y;speed=Math.min(command.withdrawing?Math.min(u.pace,1.15):u.pace,Math.hypot(gx,gy)*1.7);}
     else{gx=0;gy=0;speed=0;}
    }else if(acceptingMarch(command)){
     gx=ox+command.dx-u.x;gy=oy+command.dy-u.y;speed=Math.min(u.pace,Math.hypot(gx,gy)*1.7);
    }else if(command.mode==='hold'){
     let x=ox,y=oy;
     if(wall&&wallPressure&&!firstRank&&!relief){
      // Reserves shadow local pressure but do not charge, and can backfill fixed openings.
      const closest=wallNear.reduce((best,e)=>!best||Math.abs(e.y-oy)<Math.abs(best.y-oy)?e:best,null);
      const adjusted=closest?clamp(closest.y-oy,-.32,.32):0;
      x+=u.dir*Math.max(0,Math.min(.27,.29-(u.rank-1)*.046));
      y+=adjusted;
     }
     gx=(x-u.x)*1.9;gy=(y-u.y)*1.9;speed=Math.min(command.adaptiveWall&&relief&&!relief.entered?2.18:1.12,Math.hypot(gx,gy)+.2);
     if(Math.hypot(x-u.x,y-u.y)<.09){gx=0;gy=0;speed=0;}
    }else{
     // Narrow crossing takes priority over the loose muster slots on dry ground.
     const [rx,ry]=command.slots.get(u.id);
     const inLane=Math.abs(u.x)<15.25;
     gx=rx-u.x;gy=inLane?-u.y*.15:ry-u.y;
     if(Math.abs(gx)<.15)gx=0;if(Math.abs(gy)<.15)gy=0;
     speed=u.pace*1.09*Math.min(1,Math.hypot(gx,gy)*1.5);
    }
   }
   if(u.breach&&!command&&!u.action){
    const {sx,sy}=u.breach;
    gx=sx-u.x;gy=sy-u.y;
    speed=Math.min(u.pace*1.08,Math.hypot(gx,gy)*1.9);
   }
   if(ranged&&!u.action&&command?.mode!=='archer-walk'&&!(localNativeMarch&&command?.mode==='regiment-walk')&&!acceptsCourse(command)){gx=0;gy=0;speed=0;if(!plant&&engaged&&(!contactFix||dst>1.32)){gx=-Math.cos(bearing);gy=-Math.sin(bearing);speed=.72;}}
   if(pike&&!command&&target&&dst<3.1){
    // Stop at usable pike reach, yielding a little when an opponent closes.
    // Push-throughs still happen on blocked ground; the motion solver never
    // teleports or makes crossing a collision legal.
    const preferred=1.89+u.bias*.055;
    const radial=dst-preferred;
    const approach=radial>.055;
    gx=(approach?1:-1)*Math.cos(bearing);gy=(approach?1:-1)*Math.sin(bearing);
    speed=approach?Math.min(u.pace,radial*2.8):radial<-.18?Math.min(.75,(-radial-.12)*1.7):0;
   }else if(u.role==='pike'&&!command&&dst<=1.60){gx=0;gy=0;speed=0;}
   if(u.action){
    if(u.action.key==='archer-back'){
     gx=-Math.cos(u.action.bearing);gy=-Math.sin(u.action.bearing);
     const f=clamp((t-u.action.from)/clips['archer-back'].duration,0,1);
     speed=.87*Math.pow(Math.sin(2*Math.PI*f),2);
    }
    else if(plant&&(u.action.key==='evade'||u.action.key.startsWith('body-'))){gx=0;gy=0;speed=0;}
    else if(u.action.key==='evade'){gx=-Math.cos(u.face);gy=-Math.sin(u.face)+u.bias*.48;speed=.73;}
    else if(u.action.key.startsWith('body-')){gx=-Math.cos(u.face);gy=-Math.sin(u.face);speed=.43;}
    else speed=0;
   }else if(!plant&&!command&&engaged&&u.stamina<.25){
    gx=-Math.cos(bearing);gy=-Math.sin(bearing)+u.bias*.6;speed=.61;resting=true;
    if(t-u.retreats>1.0){u.retreats=t;emit(t,'catch-breath',u,target);}
   }else if(!pike&&!plant&&!command&&target&&dst<(contactFix&&target.role==='archer'?1.02:1.08)){
    const step=t<u.timeNext&&u.waited>.16&&u.bodyPressure>.4;
    gx=step?-Math.cos(bearing)*.35:0;gy=step?u.bias:0;speed=step?.43:0;
   }else if(!pike&&!plant&&!command&&target&&dst<1.75&&!(contactFix&&target.role==='archer'))speed*=.67;
   const norm=Math.max(1,Math.hypot(gx,gy));gx/=norm;gy/=norm;
   const oldX=u.x,oldY=u.y;
   const accel=feet&&nextBack!==null?18:command?.adaptiveWall&&relief&&!relief.entered?9:6;
   let placed=false,move=0;
   if(yieldPike){
    let tx=gx*speed,ty=gy*speed;
    const demand=Math.hypot(tx,ty);
    if(!u.action&&demand>.12){
     const ux=tx/demand,uy=ty/demand;
     u.groupHeading=Math.atan2(uy,ux);
     let blocker=null,dist=Infinity,side=0;
     for(const ally of nearby(u.x,u.y,1.66)){
      if(ally===u||ally.team!==u.team||!solid(ally))continue;
      const x=ally.x-u.x,y=ally.y-u.y,r=Math.hypot(x,y);
      const f=x*ux+y*uy,l=y*ux-x*uy;
      if(f>.16&&f<1.58&&Math.abs(l)<.85&&r<dist){blocker=ally;dist=r;side=l;}
     }
     if(blocker){
      if(!(t<(u.yieldUntil??0)))u.yieldSide=Math.abs(side)>.10?-Math.sign(side):u.bias>0?1:-1;
      u.yieldUntil=t+.25;
      const weight=clamp((1.60-dist)/.68,0,1);
      const ang=u.yieldSide*.64*weight;
      const scale=1-.33*weight;
      tx=demand*scale*(ux*Math.cos(ang)-uy*Math.sin(ang));
      ty=demand*scale*(uy*Math.cos(ang)+ux*Math.sin(ang));
     }
    }
    // Resolve candidates around the intended velocity, not around a one-tick
    // deflection. Never accelerate diagonally or teleport around an ally.
    const step=4.6*dt,vd=Math.hypot(tx-u.vx,ty-u.vy),m=Math.min(1,step/Math.max(1e-9,vd));
    const vx=u.vx+(tx-u.vx)*m,vy=u.vy+(ty-u.vy)*m;
    const mag=Math.hypot(vx,vy);move=mag*dt;
    const angle=Math.atan2(vy,vx), sign=t<(u.yieldUntil??0)?u.yieldSide:u.bias>0?1:-1;
    if(move>.0006)for(const [delta,ratio] of [[0,1],[sign*.18,.86],[0,.68],[sign*.34,.65],[-sign*.18,.67],[0,.38],[sign*.48,.43]]){
     const jx=Math.cos(angle+delta)*mag*ratio,jy=Math.sin(angle+delta)*mag*ratio;
     if(Math.hypot(jx,jy)>Math.hypot(u.vx,u.vy)+step+1e-8||
        Math.hypot(jx-u.vx,jy-u.vy)>step*(Math.hypot(jx,jy)<Math.hypot(u.vx,u.vy)?1.30:1)+1e-8)continue;
     const nx=u.x+jx*dt,ny=u.y+jy*dt;
     if((!localNativeMarch&&Math.abs(nx)>42)||!valid(u,nx,ny))continue;
     u.x=nx;u.y=ny;spatial?.move(u);placed=true;break;
    }
   }else{
    const ax=clamp(gx*speed-u.vx,-dt*accel,dt*accel),ay=clamp(gy*speed-u.vy,-dt*accel,dt*accel);
    const mvx=u.vx+ax,mvy=u.vy+ay,base=Math.atan2(mvy,mvx);
    move=Math.hypot(mvx,mvy)*dt;
    if(move>.0006)for(const a of [0,u.bias>0?.38:-.38,u.bias>0?-.38:.38,u.bias>0?.86:-.86,u.bias>0?-.86:.86]){
     const delta=move*(a===0?1:Math.abs(a)<.5?.84:.62);
     const nx=u.x+Math.cos(base+a)*delta, ny=u.y+Math.sin(base+a)*delta;
     if((!localNativeMarch&&Math.abs(nx)>42)||!valid(u,nx,ny))continue;
     u.x=nx;u.y=ny;spatial?.move(u);placed=true;break;
    }
   }
   let dist=Math.hypot(u.x-oldX,u.y-oldY);
   const prev=u.walking;
   u.walking=nextBack!==null?(dist>.002||prev&&speed>.09):dist>.020;
   if(nextBack!==null&&dist>.002)u.backPhase=nextBack%1;
   u.vx=(u.x-oldX)/dt;u.vy=(u.y-oldY)/dt;
   if(u.walking)u.phase=(u.phase+dist/1.12)%1;
   const blocked=speed>.35&&move>.008&&!placed;
   u.waited=blocked?u.waited+dt:Math.max(0,u.waited-dt*2);
   u.bodyPressure=blocked?clamp(u.bodyPressure+dt,0,1):Math.max(0,u.bodyPressure-dt*.7);
   if(blocked&&u.waited>=.20&&u.waited<.20+dt){const ally=nearby(u.x,u.y,1.13).find(w=>w!==u&&w.team===u.team&&alive(w)&&d(u,w)<1.13&&(w.x-u.x)*(command?.mode==='rally'?-u.dir:u.dir)>0);if(ally)emit(t,'yield',u,ally);}
   if(relief&&!relief.entered&&Math.hypot(u.x-relief.sx,u.y-relief.sy)<.32){
    relief.entered=true;
    emit(t,'reserve-arrival',u,byID.get(relief.vacated),{x:round(u.x+cx),y:round(u.y+cy),...(command.adaptiveWall?{cause:relief.liveOwner?'displaced':'casualty'}:{})});
   }
   u.stamina=clamp(u.stamina+dt*(resting?.32:u.action?.key.startsWith('attack')?.055:.17),0,1);
   // Nearby allies' target selection is not itself a reason to raise a shield.
   // On this opt-in track show it raised only for one locally attributable cue.
   const strictShields=(volleyGuard||command?.adaptiveWall===true)&&shieldRole(u);
   const guardReason=strictShields&&(firstRank?'front':flank?'flank':shotCue?'projectile':
     target&&dst<1.9&&lineFree(u,target)&&Math.abs(wrap(bearing-u.face))<1.15?'melee':null);
   if(strictShields)u.visibleGuard=guardReason||null;
   const k=u.action?u.action.key:strictShields?
    (guardReason?'guard-hold':u.walking?(command?.mode==='withdraw'?'pike-back':'walk'):u.role==='spear'?'spear-rest':'idle'):
    (firstRank||flank||shotCue)?'guard-hold':u.walking?(command?.mode==='withdraw'?'pike-back':'walk'):readyFix&&u.role==='archer'&&u.readied?'archer-ready-hold':(engaged||closeCover)&&u.role!=='militia'?'guard-hold':'idle';
   if(k!==u.clip){u.clip=k;u.since=t;}
  }
  if(individualMorale&&tick>0){
   const fallen=units.filter(u=>u.exit===t),pulse=tick%Math.round(1/dt)===0;
   if(fallen.length||pulse)updateMorale({living:units.filter(alive),fallen,near:(u,r)=>nearby(u.x,u.y,r),pulse});
  }
  if(tick===firstTick||tick===lastTick||tick%retainStride===0)frames.push({t:round(t),...(mount?{mountedBodies:retinuePlaybackFrame(mount.life).entities.map(v=>({...v,hp:mount.hp[v.id]}))}:{}),units:(mount?units.filter(u=>u.role!=='guard'):units).map(u=>{
   const render=u.exit===null||t-u.exit<clips.remove.duration;
   const clip=render?u.clip:'shield-fall';const src=u.action?.key===clip?u.action.from:u.since;
   const progress=clip==='pike-back'&&commands[orderGroup(u)]?.planted?u.backPhase:clip==='walk'||clip==='pike-back'?u.phase:clip==='idle'||clip==='spear-rest'||clip==='guard-hold'?(t*.57+u.phase)%1:clip==='shield-fall'?1:clamp((t-src)/clips[clip].duration,0,1);
   return {id:u.id,team:u.team,x:round(u.x+cx),y:round(u.y+cy),a:round(u.face),clip,progress:round(progress),hp:round(u.hp),alive:alive(u),render,exit:u.exit===null?null:round(u.exit),target:u.action?.target??u.target,...(individualMorale?{morale:moraleValue(u)}:{}),...(captureAmmo&&(u.role==='archer'||u.role==='crossbow')?{ammo:u.ammo}:{}),...((volleyGuard||commands[orderGroup(u)]?.adaptiveWall)&&shieldRole(u)?{guardReason:u.clip==='guard-hold'?(u.action?'active-cover':u.visibleGuard):null}:{})};
  })});
 }
 const checkpoint=captureCheckpoint?structuredClone({kind:'alder-fighter-state-v1',tick:lastTick,dt,rng:state,
  executed:JSON.stringify(queue.slice(0,nextOrder)),units,openings,sealedOpenings,commands,previousPose,arrows,initial,...(mount?{mountedContact:mount}:{}),...(individualMorale?{moraleVersion:1}:{})}):null;
 return {frames,events,...(initial?{initial}:{}),...(orders.length?{orderLog}:{}),actors:(mount?units.filter(u=>u.role!=='guard'):units).map(u=>({id:u.id,team:u.team,type:u.role,...(regiments?{regimentId:u.regiment}:{})})),...(checkpoint?{checkpoint}:{})};
}
