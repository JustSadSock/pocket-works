// Isolated, loopback-only bridge for one controlled infantry round.
import {regimentSpriteAtlas as atlas} from '../../regiment-sprite-atlas.js';

export function pilotConfig(){
 return {seed:'Open Field Bow Motion',armies:[0,1].map(()=>({roster:['spear','sword','pike','archer'],size:.75,quality:'regular'})),
 style:'defensive',landscape:'dry-plain',front:'close',rules:'coordinated',difficulty:'recruit',fog:false,objective:'battle',
 seconds:1800,observer:false,campaign:false};
}
export function controlledPilot(createCustom,{crossbow=false}={}){
 const config=pilotConfig();
 if(crossbow)config.armies[0].roster[3]='crossbow';
 const stock=createCustom(config);
 // Authored trial starts with infantry only; never touch a player-built roster.
 const units=stock.units.filter(u=>u.type!=='guard').map(u=>{
  const slot=u.id%100;
  return {...u,x:u.side?(slot===1?507:510):(slot===3?491:497),y:430+slot*22-(slot===3?38:0)};
 });
 return {...stock,units,localFirstTurnPilot:true,...(crossbow?{localCrossbowPilot:true}:{})};
}
export function toNativePlayback(before,round){
 if(!round.authority||round.scope!==(before.round>1?'local-continuing-round':'local-first-turn-pilot')||round.snapshots.length!==31||
    ![151,301].includes(round.trace.frames.length)||round.report.time!==30)throw Error('Invalid local round');
 const frames=round.snapshots.map(({t,units})=>{
  const byId=new Map(units.map(u=>[u.id,u]));
  return {...before,time:t,shots:[],units:before.units.map(u=>{
   const v=byId.get(u.id);if(!v)throw Error('Missing regiment');
   return {...u,x:v.x,y:v.y,a:v.a,n:v.n,morale:v.morale?.mean??null,...((v.bolts??v.arrows)===null?{}:{ammo:v.bolts??v.arrows})};
  })};
 });
 return {frames,state:{...frames.at(-1),...(round.finish??{}),aiIntent:round.aiIntent??before.aiIntent,units:frames.at(-1).units.map(u=>({...u,order:round.orders?.[u.id]??u.order}))},pilot:{trace:round.trace,report:round.report,continuation:round.continuation??null}};
}
export function pilotPainter(wake){
 const bank=new Map(),shotCache=new WeakMap(),root=new URL('../../assets/regiment-sprites/',import.meta.url);
 function clip(role,variant){
  const d=atlas[role][variant]??atlas[role].idle;
  if(!bank.has(d[0])){
   const img=new Image();img.onload=wake;img.src=new URL(d[0],root);bank.set(d[0],img);
  }
  return [bank.get(d[0]),d];
 }
 return (ctx,trace,t,box)=>{
  const end=trace.frames.length-1, step=trace.frames[1].t-trace.frames[0].t;
  const cursor=Math.max(0,Math.min(end,(t-trace.frames[0].t)/step)),i=Math.floor(cursor+1e-7),f=Math.max(0,cursor-i);
  const a=trace.frames[i].units,b=trace.frames[Math.min(end,i+1)].units;
  let shots=shotCache.get(trace);
  if(!shots){shots=[...(trace.carriedDrawShots??[]),...trace.events.filter(e=>e.kind==='arrow-release'||e.kind==='bolt-release')];shotCache.set(trace,shots)}
  const scale=Math.hypot(ctx.getTransform().a,ctx.getTransform().b);
  for(const q of shots){
   if(t<q.t||t>q.until+5)continue;
   const f=Math.min(1,(t-q.t)/(q.until-q.t)),x=q.x0+(q.x1-q.x0)*f,y=q.y0+(q.y1-q.y0)*f;
   const a=Math.atan2(q.y1-q.y0,q.x1-q.x0);
   ctx.save();ctx.translate(x,y);ctx.rotate(a);
   ctx.strokeStyle=f<1?'#51402be0':'#54452c9e';ctx.lineWidth=Math.max(.04,.55/scale);
   ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(f<1?-.76:-.42,0);ctx.stroke();ctx.restore();
  }
  let drawn=0;
  for(let j=0;j<a.length;j++){
   const u=a[j],v=b[j];
   if(!u.render||u.x<box.sx-6||u.x>box.ex+6||u.y<box.sy-6||u.y>box.ey+6)continue;
   const role=trace.actors[j].type,variant=u.clip==='walk'||u.clip==='pike-back'?'walk':(u.clip==='archer-shot'||u.clip==='crossbow-cycle')?'release':u.clip==='guard-hold'?'brace':'idle';
   const [img,[,n,cols,px,pX,pY,,span]]=clip(role,variant);
   if(!img.complete||!img.naturalWidth)continue;
   const k=Math.min(n-1,Math.floor(n*u.progress)),da=Math.atan2(Math.sin(v.a-u.a),Math.cos(v.a-u.a));
   ctx.save();ctx.translate(u.x+(v.x-u.x)*f,u.y+(v.y-u.y)*f);ctx.rotate(u.a+da*f);
   if(!u.alive)ctx.globalAlpha=Math.max(0,1-(t-u.exit)/1.14);
   ctx.fillStyle=u.team?'#ad564b':'#487c9a';ctx.fillRect(-.25,.24,.5,.11);
   ctx.drawImage(img,(k%cols)*px,Math.floor(k/cols)*px,px,px,-span*pX/px,-span*pY/px,span,span);ctx.restore();drawn++;
  }
  return drawn;
 };
}

export function chosenInfantryConfig(c,E,{allowCrossbow=false}={}){
 if(c.retinue!==false)return {error:'Отключите конные свиты обеих армий: в экспериментальном движке конница ещё не поддерживается.'};
 if(c.observer||c.fog||c.campaign||c.objective!=='battle')
  return {error:'Опыт поддерживает открытый одиночный бой, без кампании или наблюдения.'};
 if(!['dry-plain','dry-ridge'].includes(c.landscape))
  return {error:'Выберите сухую равнину или холмистую сушу.'};
 if(c.armies.some(a=>a.roster.some((_,i)=>(a.overrides?.[i]?.quality??a.quality)!=='regular')))return {error:'Пока поддерживаются только регулярные полки.'};
 const all=c.armies.flatMap(a=>a.roster.map((type,i)=>({type,size:a.overrides?.[i]?.size??a.size})));
 const rejected=[...new Set(all.filter(u=>!['archer','spear','pike','sword'].includes(u.type)&&!(allowCrossbow&&u.type==='crossbow')).map(u=>u.type))];
 if(rejected.length)return {error:'Неподдерживаемые полки: '+rejected.map(r=>E.types[r].name).join(', ')+'. Измените состав обеих армий.'};
 if(all.reduce((n,u)=>n+Math.round(E.types[u.type].n*u.size),0)>950)
  return {error:'Для опыта нужно не более 950 бойцов суммарно, без личной свиты.'};
 return {eligible:true};
}
