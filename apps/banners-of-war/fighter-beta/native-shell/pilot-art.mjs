// Existing infantry frame/pivot banks; this module only projects traced poses.
const base=new URL('../art/',import.meta.url);
const finiteClamp=p=>Math.max(0,Math.min(1,p));
const asset=file=>new URL(file,base);
const json=file=>fetch(asset(file)).then(r=>{if(!r.ok)throw Error(file);return r.json()});
const held='archer-ready-hold';
export function frameIndex(clip,progress){
 if(typeof progress!=='number'||!Number.isFinite(progress))throw Error('Некорректная фаза анимации');
 return Math.max(0,Math.min(clip.n-1,Math.floor(progress*clip.n)));
}
export function clipKey(role,name,progress){
 if(!Number.isFinite(progress))throw Error('Нет фазы кадра');
 if(role==='archer'&&name===held)return ['archer-shot',0];
 if(role==='pike'&&name==='pike-back')return ['walk',(1-progress)%1];
 if(role==='spear'&&/^attack-[13]$/.test(name))return ['attack-2',progress];
 if(role==='sword'&&name==='guard-hold')return ['shield-hit',.41];
 if(role==='sword'&&name==='body-heavy')return ['body-hit',progress];
 return [name,progress];
}
export async function loadPilotArt(includeCrossbow=false){
 const [archer,continuous,pike,pikeRed,spear,foot,blueBoards,swords]=await Promise.all(
 ['archer','archer-continuous','pike','pike-alder-red','spear-trial','foot-motion','mixed-blue-boards','sprites'].map(k=>json(k+'.json')));
 const swordBank=team=>Object.fromEntries(swords.clips.map(([name,n,x,y])=>[name,
   {file:'clip-'+name+'-'+team+'.webp',n,columns:swords.cols,px:swords.px,pivot:[x*swords.px,y*swords.px],width:3.12}]));
 const aliveArcher={...archer,...continuous,idle:continuous['archer-carry'],'archer-back':foot['archer-back'],remove:foot['archer-exit']};
 const byRole={
  archer:[aliveArcher,aliveArcher],
  pike:[pike,pikeRed],
  spear:[spear,spear],
  sword:[{...swordBank(0),remove:foot['sword-exit'],...blueBoards},{...swordBank(1),remove:foot['sword-exit'],...foot}],
 };
 if(includeCrossbow){const c=await json('crossbow-approved.json');byRole.crossbow=[c,c];}
 const unique=new Map();
 for(const pair of Object.values(byRole))for(const bank of pair)for(const meta of Object.values(bank)){
  if(!unique.has(meta.file))unique.set(meta.file,(async()=>{
   const r=await fetch(asset(meta.file));if(!r.ok)throw Error(meta.file);
   const img=await createImageBitmap(await r.blob());
   if(img.width!==meta.columns*meta.px||img.height!==Math.ceil(meta.n/meta.columns)*meta.px)
    throw Error('Размер банка не совпал: '+meta.file);
   return img;
  })());
  meta.image=unique.get(meta.file);
 }
 await Promise.all(unique.values());
 for(const pair of Object.values(byRole))for(const bank of pair)for(const meta of Object.values(bank))meta.image=await meta.image;
 return byRole;
}
export function pilotArtProjection(trace,banks){
 const history=[...(trace.artLead??[]),...trace.frames],lead=history.length-trace.frames.length;
 const actorClips=trace.actors.map(()=>[]);
 const exits=new Map();
 let phases=new Set(),viewActors=new Set(),lastRender=null;
 const stop=trace.actors.map(()=>null);
 for(const [j,frame] of history.entries()){
  for(const [i,u] of frame.units.entries()){
   const actor=trace.actors[i],v=history[j-1]?.units[i];
   if(u.exit!==null&&!u.alive&&!exits.has(u.id))
    exits.set(u.id,{...u,role:actor.type,variant:(+u.id.split(':')[1]*7+u.team*3)%10});
   if(actor.id!==u.id||actor.team!==u.team)throw Error('Сторона/боец сменились в повторе');
   let name=u.clip,progress=u.progress;
   if(u.render&&actor.type==='archer'&&u.alive){
    if(v?.clip==='walk'&&name==='idle')stop[i]={t:frame.t,index:Math.round(v.progress*8)%8};
    if(name!=='idle')stop[i]=null;
    else if(stop[i]&&frame.t-stop[i].t<.36){
     name='archer-stop-'+stop[i].index;progress=finiteClamp((frame.t-stop[i].t)/.36);
    }
   }
   let [key,p]=clipKey(actor.type,name,progress),c=banks[actor.type]?.[actor.team]?.[key];
   if(u.render&&!c)throw Error('Нет собственного кадра: '+actor.type+'/'+name);
   const prev=actorClips[i].at(-1);
   const seam=u.render&&prev?.c&&c!==prev.c&&u.alive?{time:frame.t,from:prev}:prev?.seam;
   actorClips[i].push({c,p,key,seam});
  }
 }
 const remains=[...exits.values()].sort((a,b)=>a.exit-b.exit||a.id.localeCompare(b.id));
 const shots=[...(trace.carriedDrawShots??[]),...trace.events.filter(e=>e.kind==='arrow-release'||e.kind==='bolt-release')];
 const misses=new Set([...(trace.carriedArrowMisses??[]),...trace.events.filter(e=>(e.kind==='arrow-miss'||e.kind==='bolt-miss')).map(e=>e.shot)]);
 const step=trace.frames[1].t-trace.frames[0].t;
 function painter(ctx,t,box){
  const cursor=Math.max(0,Math.min(trace.frames.length-1,(t-trace.frames[0].t)/step));
  const i=Math.floor(cursor+1e-7),f=Math.max(0,cursor-i),j=Math.min(trace.frames.length-1,i+1);
  const a=trace.frames[i],b=trace.frames[j];
  const scale=Math.hypot(ctx.getTransform().a,ctx.getTransform().b);
  const width=Math.min(.57/scale,Math.max(.0105,.46/scale));
  const drawArrow=(q,ground)=>{
   const dx=q.x1-q.x0,dy=q.y1-q.y0,l=Math.hypot(dx,dy);
   if(l<.001)return;
   const u=ground?1:(t-q.t)/(q.until-q.t);
   const x=q.x0+dx*u,y=q.y0+dy*u-(ground?0:4*(q.arc??0)*u*(1-u));
   ctx.save();ctx.strokeStyle=ground?'#423429':'#37352a';ctx.lineWidth=q.projectile==='bolt'?width*1.1:width;ctx.lineCap='butt';ctx.globalAlpha=.86;
   ctx.beginPath();ctx.moveTo(x-dx/l*(ground?.19:q.projectile==='bolt'?.22:.28),y-dy/l*(ground?.19:q.projectile==='bolt'?.22:.28)-(ground?.09:0));ctx.lineTo(x,y);ctx.stroke();ctx.restore();
  };
  for(const q of shots)if(t>=q.until&&misses.has(q.shot))drawArrow(q,true);
  const lined=[];
  for(const [k,u] of a.units.entries())if(u.render&&u.x>=box.sx-6&&u.x<=box.ex+6&&u.y>=box.sy-6&&u.y<=box.ey+6)lined.push(k);
  lined.sort((i,j)=>a.units[i].y-a.units[j].y);
  function paint(c,p,alpha,x=0,y=0){
   if(alpha<=0)return;
   const frame=frameIndex(c,p),{px,columns,pivot,width,image}=c;
   ctx.globalAlpha=alpha;
   ctx.drawImage(image,(frame%columns)*px,Math.floor(frame/columns)*px,px,px,x-pivot[0]*width/px,y-pivot[1]*width/px,width,width);
  }
  for(const d of remains){
   const age=t-d.exit;if(age<0||d.x<box.sx-3||d.x>box.ex+3||d.y<box.sy-3||d.y>box.ey+3)continue;
   ctx.save();ctx.translate(d.x,d.y);ctx.rotate(Math.PI/2+d.a);
   ctx.globalAlpha=finiteClamp((age-.19)*3)*.65;ctx.fillStyle='#672027';ctx.beginPath();
   const radius=.126+d.variant*.006;
   for(let k=0;k<9;k++){
    const a=k*2*Math.PI/9,r=radius*(.82+.16*Math.sin((k+1)*(d.variant+2)*1.37));
    const x=.04+r*Math.cos(a),y=.06+r*.76*Math.sin(a);
    if(k)ctx.lineTo(x,y);else ctx.moveTo(x,y);
   }
   ctx.closePath();ctx.fill();
   if(d.role==='sword'||d.role==='spear'){
    const key=d.role==='spear'?'spear-board':(d.team===0?'blue-board-':'board-')+d.variant;
    const prop=banks[d.role][d.team][key];
    if(prop)paint(prop,Math.min(1,age/(d.role==='spear'?.67:.88)),1);
   }
   ctx.restore();
  }
  const current=new Set();
  for(const k of lined){
   const u=a.units[k],v=b.units[k],m=actorClips[k][lead+i],n=actorClips[k][lead+j],role=trace.actors[k].type;
   const angleJump=Math.atan2(Math.sin(v.a-u.a),Math.cos(v.a-u.a));
   let progress=m.p;
   if(m.key===n.key&&n.p>=m.p)progress+=(n.p-m.p)*f;
   const fade=!u.alive?Math.min(1,Math.max(0,(1-progress)/.41)):1;
   const seam=m.seam,tween=seam&&t-seam.time<.075&&t>=seam.time?finiteClamp((t-seam.time)/.075):1;
   ctx.save();ctx.translate(u.x+(v.x-u.x)*f,u.y+(v.y-u.y)*f);ctx.rotate(Math.PI/2+u.a+angleJump*f);
   // Same actor and origin for both layers. Once the sampled action has started
   // no other unit can inherit its strike clip.
   if(tween<1)paint(seam.from.c,seam.from.p,1);
   paint(m.c,progress,tween*fade);
   ctx.restore();
   const stamp=role+':'+m.key;current.add(stamp);phases.add(stamp);viewActors.add(u.id);
  }
  for(const q of shots)if(t>=q.t&&t<q.until)drawArrow(q,false);
  lastRender={t,actors:lined.length,phases:[...current].sort()};
  return lined.length;
 }
 return {painter,receipt:()=>({lastRender,phases:[...phases].sort(),actors:viewActors.size,thinArc:true})};
}
