// Orders for new custom battles only. This layer sees the commander's
// filtered report, including the age of each sighting, never the battle state.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const ready=u=>!u.contact&&u.cohesion>=62&&u.morale>=55&&u.fatigue<54;
const strength=u=>u.n*(.3+.007*u.cohesion)*(.3+.007*u.morale)*(1-u.fatigue/160);
const spears=u=>u.type==='pike'||u.type==='spear';
const frontArc=(E,u,v)=>Math.cos(E.angle(u,v)-u.a)>.45;

export function selectScout(E,p,b,reserve){
 if(b.foes.some(u=>u.confidence===1))return null;
 return p.own.filter(u=>u.type!=='guard'&&u!==reserve&&u.cohesion>55&&!u.contact)
  .sort((a,c)=>E.spec(c).speed-E.spec(a).speed||a.id-c.id)[0];
}

export function makeFieldPlan(E,p,b,chosen,traits,level={}){
 const f=p.front,prior=p.memory?.field;
 const safe=(x,y)=>({x:clamp(x,28,E.W-28),y:clamp(y,28,E.H-28)});
 const ground=q=>E.sample(p.terrain,q.x,q.y);
 const walkable=q=>{const g=ground(q);return !g.water&&g.move>.42};
 const visible=b.foes.filter(v=>v.confidence===1);
 const line=b.foot.slice().sort((a,c)=>f*(a.y-c.y)||a.id-c.id);
 // Keep the anti-cavalry screen when a flexible unit can cover the centre.
 const mounted=visible.filter(v=>E.spec(v).horse&&v.type!=='guard');
 const reserveScore=u=>strength(u)*.35+u.morale*.18-u.fatigue*.5-
  Math.abs(u.y-b.home.y)*.38-f*(u.x-b.home.x)*.28-
  (spears(u)&&mounted.length?24:0)+(prior?.reserve===u.id?22:0);
 const reserve=line.length<3?null:line.filter(ready).sort((a,c)=>reserveScore(c)-reserveScore(a)||a.id-c.id)[0]??null;
 const active=line.filter(u=>u!==reserve);
 const target=chosen.objective.target;
 const objective=target??(p.objective==='zones'?p.goals.filter(z=>(z.activeAt??0)<=p.time)
  .sort((a,c)=>c.weight-a.weight||distance(a,b.home)-distance(c,b.home))[0]:null);
 const focus=objective??b.enemy;
 const exhausted=active.filter(u=>u.fatigue>64||u.cohesion<48).length;
 const urgent=!!target&&p.remaining<240;
 const stalled=prior&&p.round===p.memory.round+1&&distance(prior.home,b.home)<10&&prior.advancing&&!b.near?
  Math.min(4,prior.stalled+1):0;
 // Compare approach corridors at the army's actual frontage, including
 // the intervening ground. The endpoint alone can hide a river or woods.
 const width=clamp(active.reduce((n,u)=>n+E.dims(u).w+12,0)/2,35,140);
 const towards=clamp(f*(focus.x-b.home.x),-100,210);
 const step=objective?towards:Math.max(0,towards-35);
 const centerY=b.home.y+clamp(focus.y-b.home.y,-110,110);
 const corridors=[0,-1,1].map(wing=>{
  const q=safe(b.home.x+f*step,centerY+f*wing*Math.min(125,Math.abs(step)*.68));
  let mobility=0,water=0,cover=0,exposure=0;
  for(const offset of [-width,0,width])for(let k=1;k<=6;k++){
   const sample=safe(b.home.x+(q.x-b.home.x)*k/6,b.home.y+(q.y-b.home.y)*k/6+offset);
   const g=ground(sample);
   mobility+=g.move;water+=Number(!!g.water);cover+=Number(!!g.wood);
   exposure+=b.field(sample,b.foes,115)/Math.max(80,b.field(sample,p.own,160)+100);
  }
  const height=clamp((ground(q).h-ground(b.home).h)/24,-1,1);
  const travel=distance(q,b.home)+distance(q,focus)-distance(b.home,focus);
  const continuity=prior?.wing===wing?(stalled>=2?-1.2:.32):0;
  const score=mobility/6-water*.52-cover*.025+height*.46-exposure*(1-traits.risk*.55)/12-
   travel*(objective?.009:.004)+continuity+(wing===chosen.wing*f?traits.maneuver*.18:0);
  return {wing,q,score,water};
 }).sort((a,c)=>c.score-a.score||Math.abs(a.wing)-Math.abs(c.wing)||a.wing-c.wing);
 let axis=corridors[0].q;
 const ford=p.terrain.ford;
 if(corridors.every(q=>q.water)&&Number.isFinite(ford)&&p.terrain.hasRiver!==false){
  const x=E.riverX(p.terrain,ford);
  if(f*(x-b.home.x)>0&&f*(focus.x-x)>0)axis=safe(x+f*35,ford);
 }
 const advancing=chosen.posture!=='withdraw'&&(urgent||!!target||['maneuver','assault'].includes(chosen.posture))&&
  (urgent||exhausted<Math.max(1,active.length*.6));
 const assignments=new Map(),claims=new Map();
 const assign=(u,role,kind,reason,dest=null,enemy=null)=>{
  assignments.set(u.id,{role,kind,reason,dest,target:enemy?.id});
  if(enemy)claims.set(enemy.id,(claims.get(enemy.id)??0)+1);
 };
 // Keep one regiment on the objective even when enemies are visible
 // elsewhere. Prefer the current occupier and avoid switching every turn.
 const keeper=objective&&chosen.posture!=='withdraw'&&active.filter(u=>!u.contact&&u.morale>=42&&u.cohesion>=40&&u.fatigue<80)
  .map(u=>({u,cost:distance(u,objective)-(prior?.keeper===u.id?45:0)}))
  .sort((a,c)=>a.cost-c.cost||a.u.id-c.u.id)[0]?.u;
 if(keeper){
  const inside=distance(keeper,objective)<objective.r*.21;
  const goal=[0,-.15,.15,-.35,.35].map(d=>safe(objective.x,objective.y+f*d*objective.r)).find(walkable);
  if(inside)assign(keeper,'objective','brace','hold objective core');
  else if(goal)assign(keeper,'objective','advance','secure objective core',goal);
 }
 const danger=visible;
 for(const [i,u] of active.entries()){
  if(assignments.has(u.id)||u.contact||u.cohesion<40||u.morale<42||u.fatigue>70)continue;
  const near=danger.filter(v=>distance(u,v)<95);
  const rank=v=>distance(u,v)+Math.abs(u.y-v.y)*.42+45*(claims.get(v.id)??0)-
   (spears(u)&&E.spec(v).horse?35:0)-(prior?.targets?.[u.id]===v.id?12:0);
  const v=near.sort((a,c)=>rank(a)-rank(c)||a.id-c.id)[0];
  if(v&&chosen.posture!=='withdraw'){
   if(spears(u)&&E.spec(v).horse&&frontArc(E,u,v))assign(u,'screen','brace','meet cavalry in formation',null,v);
   else if(advancing||distance(u,v)<45)assign(u,'line','attack','engage across assigned frontage',null,v);
  }else if(advancing&&!b.near&&step>30){
   const dy=f*(i-(active.length-1)/2)*2*width/Math.max(1,active.length);
   const slot=[dy,dy*.6,dy*1.3].map(y=>safe(axis.x,axis.y+y)).find(walkable);
   if(slot)assign(u,'line','advance','advance on traversable frontage',slot);
  }
 }
 // A fresh regiment can cover an exposed flank even when the centre
 // is still intact. Reserve commitment is driven by local forces.
 const dangerScore=u=>{
  const local=b.field(u,danger,125),support=b.field(u,active,125);
  return local-support*.86+(100-u.cohesion)*.6+(u.contact?22:0);
 };
 const crisis=active.filter(u=>danger.some(v=>distance(v,u)<125))
  .map(u=>({u,score:dangerScore(u)})).sort((a,c)=>c.score-a.score||a.u.id-c.u.id)[0];
 let purpose='held';
 // A distant capture point can fall before the centre comes under
 // pressure. Estimate the race from visible formations only.
 const race=target&&keeper&&level.variants>=7&&chosen.posture!=='withdraw'&&
  danger.some(v=>v.type!=='guard'&&distance(v,target)<target.r+(level.variants>=9?230:125))&&
  !active.some(v=>v!==keeper&&distance(v,target)<target.r*.75);
 if(reserve&&chosen.posture!=='withdraw'){
  if(crisis&&crisis.score>50-traits.reserve*26){
   const u=crisis.u,offset=(E.dims(u).w+E.dims(reserve).w)*.5+12;
   const options=[f,-f].map(sign=>safe(u.x-f*16,u.y+sign*offset))
    .filter(q=>walkable(q)&&active.every(v=>distance(q,v)>E.dims(v).w*.75))
    .sort((a,c)=>distance(reserve,a)-distance(reserve,c));
   if(options.length){
    assign(reserve,'reserve','advance','cover threatened regiment #'+u.id,options[0]);
    purpose='relief';
   }
  }
  // A mounted threat to the bow line may arrive before the centre
  // registers a crisis. Screen the threatened battery from the front.
  if(level.variants>=9&&purpose==='held'&&!race){
   const threat=p.own.filter(v=>E.spec(v).range&&v.ammo>0&&!v.contact)
    .flatMap(v=>mounted.map(enemy=>({v,enemy,d:distance(enemy,v)})))
    .filter(({v,enemy,d})=>d>42&&d<160&&distance(v,reserve)<120&&
     !active.some(w=>distance(w,enemy)<d*.65&&distance(w,v)<d*.65))
    .sort((a,c)=>a.d-c.d||a.v.id-c.v.id)[0];
   if(threat){
    const {v,enemy,d}=threat;
    const q=safe(v.x+(enemy.x-v.x)*34/d,v.y+(enemy.y-v.y)*34/d);
    if(walkable(q)&&distance(reserve,q)<d*.8&&active.every(w=>distance(w,q)>24)){
     const hold=distance(reserve,q)<10;
     assign(reserve,'reserve',hold?'brace':'advance','screen missiles from cavalry',hold?null:q,hold?enemy:null);
     purpose='screen';
    }
   }
  }
  if(purpose==='held'&&race){
   // Send the second rank to a separate shoulder of the objective.
   const post=[-1,1].map(sign=>safe(target.x-f*target.r*.27,target.y+sign*target.r*.38))
    .filter(q=>walkable(q)&&p.own.every(v=>v===reserve||distance(v,q)>32))
    .sort((a,c)=>distance(a,reserve)-distance(c,reserve))[0];
   if(post){
    assign(reserve,'reserve',distance(reserve,post)<12?'brace':'advance','reinforce contested objective',
     distance(reserve,post)<12?null:post);
    purpose='objective';
   }
  }
  if(purpose==='held'){
   const breach=advancing&&danger.filter(v=>v.cohesion<42&&distance(reserve,v)<118&&
    b.field(v,danger,92)<strength(reserve)*.8).sort((a,c)=>distance(a,reserve)-distance(c,reserve))[0];
   if(breach){assign(reserve,'reserve','attack','exploit isolated weak unit',null,breach);purpose='exploitation'}
   else{
    const q=safe(b.home.x-f*72,b.home.y);
    const follow=distance(q,reserve)>44&&walkable(q);
    assign(reserve,'reserve',follow?'move':reserve.fatigue>30?'rally':'hold','keep reserve behind centre',follow?q:null);
   }
  }
 }
 // Keep command retinues out of the reserve slot. A nearby enemy
 // takes priority over marching back to a new support point.
 for(const u of p.own.filter(u=>u.type==='guard'&&ready(u))){
  const q=safe(b.home.x-f*120,b.home.y);
  if(walkable(q)&&!danger.some(v=>distance(v,u)<75)){
   const move=distance(q,u)>28;
   assign(u,'command',move?'move':'hold','support behind reserve',move?q:null);
  }
 }
 const horses=p.own.filter(u=>E.spec(u).horse&&u.type!=='guard'&&!u.contact);
 const hazard=(v,q)=>spears(v)&&v.cohesion>=60&&distance(v,q)<100&&frontArc(E,v,q);
 for(const u of horses){
  if(chosen.posture==='withdraw')continue;
  const sign=u.y<b.home.y?-1:u.y>b.home.y?1:f;
  const close=danger.filter(v=>distance(v,u)<65);
  // Recover before a detached wing loses its remaining cohesion.
  // Judge support at the actual infantry line, excluding the reserve.
  const support=active.slice().sort((a,c)=>distance(a,u)-distance(c,u)||a.id-c.id)[0];
  const detached=support&&distance(support,u)>125&&f*(u.x-support.x)>55;
  const exposedToFire=danger.some(v=>E.spec(v).range&&E.lineOfSight(p.terrain,v,u,E.spec(v).range));
  if(detached&&(exposedToFire||u.cohesion<62||u.n<u.initial*.88)){
   const back=safe(support.x-f*24,support.y+sign*50);
   if(walkable(back)){
    assign(u,'wing',close.length?'retreat':'move','regain infantry support',back);
    continue;
   }
  }
  if(!ready(u)){
   if(close.some(v=>hazard(v,u)))assign(u,'wing','brace','avoid unsupported charge');
   continue;
  }
  const options=close.filter(v=>!hazard(v,u)&&!danger.some(w=>w!==v&&hazard(w,u)&&distance(w,v)<40))
   .filter(v=>[.25,.5,.75,1].every(t=>{
    const g=ground({x:u.x+(v.x-u.x)*t,y:u.y+(v.y-u.y)*t});
    return !g.water&&!g.wood&&g.move>.63;
   }));
  const rank=v=>distance(v,u)+(claims.get(v.id)??0)*44-
   (E.spec(v).range?38:0)-(frontArc(E,v,u)?0:20)+b.field(v,danger,80)*.09;
  const victim=options.sort((a,c)=>rank(a)-rank(c)||a.id-c.id)[0];
  if(victim){assign(u,'wing','charge','charge along clear approach',null,victim);continue}
  if(close.length){
   const lateral=[sign,-sign].map(d=>safe(u.x-f*24,u.y+d*68))
    .filter(q=>walkable(q)&&!ground(q).wood&&!danger.some(v=>hazard(v,q)));
   assign(u,'wing',lateral.length?'move':'brace','avoid defended charge lane',lateral[0]);
   continue;
  }
  // Intercept a horse threatening a missile unit. A screen moves
  // between the two formations rather than chasing a distant target.
  const exposed=p.own.filter(v=>E.spec(v).range&&sign*(v.y-b.home.y)>=0)
   .flatMap(v=>mounted.map(enemy=>({v,enemy,d:distance(v,enemy)})))
   .filter(q=>q.d<125&&q.d>30&&distance(q.enemy,u)<175)
   .sort((a,c)=>a.d-c.d||a.v.id-c.v.id)[0];
  if(exposed){
   const {v,enemy}=exposed;
   const q=safe(v.x+(enemy.x-v.x)*.48,v.y+(enemy.y-v.y)*.48);
   if(walkable(q)&&!danger.some(w=>hazard(w,q))){
    assign(u,'wing','move','cover threatened missiles #'+v.id,q);continue;
   }
  }
  // A fast wing can contest an exposed approach until the foot arrives.
  // Never drive through a formed spear screen or send a second wing.
  if(race&&level.variants>=9&&distance(keeper,target)>target.r*.5&&
     ![...assignments.values()].some(a=>a.reason==='screen threatened objective')){
   const q=safe(target.x-f*target.r*.36,target.y);
   if(distance(u,q)/E.spec(u).speed<distance(keeper,target)/E.spec(keeper).speed&&
      !danger.some(v=>hazard(v,q))&&[.25,.5,.75,1].every(t=>{
       const point={x:u.x+(q.x-u.x)*t,y:u.y+(q.y-u.y)*t};
       return walkable(point)&&!ground(point).wood&&!danger.some(v=>hazard(v,point));
      })){
    assign(u,'wing',distance(u,q)<12?'brace':'move','screen threatened objective',distance(u,q)<12?null:q);
    continue;
   }
  }
  if(!danger.length||!advancing)continue;
  const flank=danger.filter(v=>E.spec(v).range||v.cohesion<46)
   .sort((a,c)=>sign*(c.y-a.y)||a.id-c.id)[0]??focus;
  // Limit the lead over the infantry, then turn towards an exposed rear.
  const lead=clamp(f*(flank.x-b.home.x)-30,0,b.near?180:96);
  const y=sign>0?Math.max(b.home.y+width+34,flank.y+42):Math.min(b.home.y-width-34,flank.y-42);
  const dest=safe(b.home.x+f*lead,y);
  if(walkable(dest)&&!ground(dest).wood)assign(u,'wing','move','screen outside infantry frontage',dest);
 }
 for(const u of p.own.filter(u=>E.spec(u).range&&u.ammo>0&&!u.contact&&u.morale>=42&&u.fatigue<75)){
  const range=E.spec(u).range;
  if(chosen.posture==='withdraw'||danger.some(v=>distance(u,v)<Math.min(65,range*.42)))continue;
  const candidates=danger.filter(v=>distance(u,v)<range*.92&&E.lineOfSight(p.terrain,u,v,range));
  const rank=v=>distance(u,v)*.37+v.cohesion*.4+(claims.get(v.id)??0)*14-
   (E.spec(v).horse?20:0)-(active.some(w=>distance(w,v)<55)?24:0);
  const target=candidates.sort((a,c)=>rank(a)-rank(c)||a.id-c.id)[0];
  if(target)assign(u,'missiles','shoot','support visible engagement',null,target);
 }
 // No repeated stop orders when a formation is already recovering.
 // Each pause lasts one command interval, then it can march again.
 const paused=[];
 for(const u of p.own){
  if(u.type==='guard'||u.contact||u.cohesion>=44||urgent||u===keeper||u===reserve||
    prior?.paused?.includes(u.id)||chosen.posture==='withdraw'||assignments.get(u.id)?.reason==='regain infantry support')continue;
  if(!visible.length||visible.some(v=>distance(v,u)<185))continue;
  assign(u,'recover','rally','restore cohesion before contact');
  paused.push(u.id);
 }
 const posts=p.objective==='territory'&&chosen.posture!=='withdraw'?
  coverGround(E,p,b,assignments,reserve,assign,walkable):{};
 const targets=Object.fromEntries([...assignments].filter(([,a])=>a.target!=null).map(([id,a])=>[id,a.target]));
 const memory={posts,paused,home:b.home,wing:corridors[0].wing,axis,stalled,advancing:!!advancing,
  reserve:reserve?.id??null,keeper:keeper?.id??null,targets,purpose,crisis:crisis?.u.id??null};
 return {memory,reserve,assignments};
}

// Predict the change in controlled cells from moving one free formation.
// The live control tally would reveal hidden enemies. Estimate the same
// influence from this commander's sightings and decayed reports only.
function coverGround(E,p,b,assignments,reserve,assign,walkable){
 const influence=(u,q,at=u)=>u.n*u.cohesion*.01*(u.confidence??1)*Math.max(0,1-distance(at,q)/180);
 const owner=(a,e)=>Math.max(a,e)<1||Math.abs(a-e)<Math.max(a,e)*.18?0:a>e?1:-1;
 const cells=b.cells.map(q=>({q,own:p.own.reduce((n,u)=>n+influence(u,q),0),
  enemy:b.foes.reduce((n,u)=>n+influence(u,q),0)}));
 const posts={};
 const prior=p.memory?.field?.posts??{};
 const scout=selectScout(E,p,b,reserve);
 const roster=p.own.filter(u=>u!==scout&&u!==reserve&&u.type!=='guard'&&ready(u)&&u.fatigue<=48&&
  !b.foes.some(v=>distance(v,u)<(E.spec(u).range?E.spec(u).range:106))&&
  !['charge','retreat','shoot','attack','rally'].includes(assignments.get(u.id)?.kind)&&
  !assignments.get(u.id)?.reason.startsWith('cover threatened'));
 // Fast wings choose first. Reserve their influence before evaluating
 // the next unit so two regiments don't race for the same empty ground.
 roster.sort((u,v)=>E.spec(v).speed-E.spec(u).speed||u.id-v.id);
 for(const u of roster){
  const t=E.spec(u),span=Math.min(t.horse?142:85,t.speed*p.remaining*.85);
  if(span<10)continue;
  const candidates=[u];
  if(prior[u.id]&&distance(u,prior[u.id])<=span)candidates.push(prior[u.id]);
  for(const step of [span,span*.56])for(let k=0;k<12;k++){
   const a=k*Math.PI/6;
   candidates.push({x:u.x+p.front*Math.cos(a)*step,y:u.y+p.front*Math.sin(a)*step});
  }
  const local=cells.filter(c=>distance(c.q,u)<180+span+.01);
  let best=null,score=-Infinity;
  for(const q of candidates){
   if(q.x<40||q.y<40||q.x>E.W-40||q.y>E.H-40)continue;
   const reach=distance(q,u),lead=p.front*(q.x-b.home.x);
   if(q!==u&&(lead>(t.horse?138:t.range?35:108)||lead< -135||!walkable(q)))continue;
   if(q!==u&&!p.own.some(v=>v!==u&&distance(q,posts[v.id]??v)<(t.horse?238:180)))continue;
   if(q!==u&&p.own.some(v=>v!==u&&distance(q,posts[v.id]??v)<40))continue;
   if(q!==u&&b.foes.some(v=>distance(q,v)<(t.horse?90:75)))continue;
   let value=0;
   for(const c of local){
    const rest=c.own-influence(u,c.q),next=rest+influence(u,c.q,q);
    value+=owner(next,c.enemy)-owner(c.own,c.enemy);
   }
   // Preserve the centre, avoid disorderly long marches and prefer
   // continuing a useful order to zigzagging between equal sites.
   if(q!==u){
    const land=E.sample(p.terrain,q.x,q.y);
    const mid=E.sample(p.terrain,(u.x+q.x)/2,(u.y+q.y)/2);
    if(mid.water||mid.move<.42)continue;
    value-=reach/span*.65+(1-Math.min(land.move,mid.move))*1.2+(t.horse&&land.wood?.7:0);
    value-=b.field(q,b.foes,165)*.007;
    // Prefer pressing towards the centre to scattering backwards
    // when two reachable posts offer similar coverage.
    value+=clamp((Math.abs(u.x-E.W/2)-Math.abs(q.x-E.W/2))/span,-1,1)*.75;
    if(prior[u.id]===q)value+=.45;
   }
   if(value>score+1e-8){score=value;best=q}
  }
  if(!best)continue;
  const moving=best!==u&&distance(best,u)>9;
  if(!moving&&b.near&&!t.horse)continue;
  const q=moving?best:u;
  posts[u.id]={x:q.x,y:q.y};
  for(const c of local)c.own+=influence(u,c.q,q)-influence(u,c.q);
  assign(u,'sector',moving?'move':'brace',moving?'extend territorial control':'hold controlled sector',moving?posts[u.id]:null);
 }
 return posts;
}
