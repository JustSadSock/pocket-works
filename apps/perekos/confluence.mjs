// Self-contained deterministic rules. The identical factory is embedded in the pinned PocketNet module.
export function confluenceRules(){
const {cos,sin,PI,abs,hypot,atan2,max,min,round,floor}=Math,U=PI*2
const clamp=(v,l,h)=>max(l,min(h,v)),distance=(a,b)=>hypot(a.x-b.x,a.y-b.y),angle=(a,b)=>atan2(b.y-a.y,b.x-a.x)
const toward=(a,b,r)=>a+clamp(atan2(sin(b-a),cos(b-a)),-r,r)
const pt=(p,r,t)=>({x:p.x+cos(t)*r,y:p.y+sin(t)*r})
const stages=[0,390,840,1290,1770,2250,2730,3210,3690,4170,4650],duration=5700
const forms=['bolt','mine','ward','lure','well','comet','swarm','wave']
const mats=['tide','ember','arc','ice','stone','gale','bloom']
const mods=['fan','echo','return','hunt','burst','orbit','bounce','giant','shards','leech','trail','magnet','split','fuse','repel','pulse','mirror','pierce']
const def=(k,f=0,m=[])=>({k,f,m})
const has=(o,m)=>o.m.includes(m)
const cooldown=sp=>sp.rest||round([61,118,176,157,212,141,107,105][sp.f]*(1+.046*sp.m.length))
function rng(seed){let n=seed>>>0;return ()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)}
function fresh(seed){
 return {seed:seed>>>0,ticks:0,serial:0,phase:'pick',stage:0,champion:null,score:[0,0],picked:[false,false],casts:[],shots:[],tiles:{},fx:[],hits:0,
 actors:[0,1].map(i=>({id:i,x:129+102*i,y:421-272*i,vx:0,vy:0,hp:100,cd:0,cast:0,flash:0,shield:0,slow:0,ward:0,face:i?1.87:-1.24,spells:[],cool:[]}))}
}
function shuffle(a,r){a=[...a];for(let i=a.length-1;i>0;i--){let j=floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function offers(w,i,slot=0){
 const a=w.actors[i],n=w.stage,r=rng(w.seed+n*23893+slot*871),k=()=>floor(r()*7)
 if([0,2,4].includes(n)&&slot!==0)return []
 if(n===0)return [def(0),def(1),def(2)].map(sp=>({sp,slot:0}))
 if((n===2||n===4)&&a.spells.length<3){
  let fs=shuffle(n===2?[2,3,1]:[4,5,6,7],r)
  const options=fs.slice(0,3).map((f,j)=>({slot:a.spells.length,sp:def((k()+j)%7,f)}))
  if(w.lab){
   const seen=t=>a.spells.some(s=>s.trait===t)
   const path=(n===2?['bind','feed','link']:['link','feed','bind']).find(t=>!seen(t))
   const k0=path==='link'?4:path==='bind'?0:a.spells[0].k===1?0:1
   options[0].sp=evolve(def(k0),path)
   for(const op of options.slice(1))if(op.sp.k===k0&&op.sp.f===options[0].sp.f)op.sp.k=(k0+2)%7
  }
  return options
 }
 if(!a.spells[slot])return []
 const base=a.spells[slot],f=base.f
 const paths=['feed','bind','link']
 if(w.lab&&n===1)return paths.map(trait=>({sp:evolve(base,trait),slot}))
 if(w.lab&&base.trait){
  const rank=base.rank||0
  const alternatives=paths.filter(t=>t!==base.trait)
  const choices=alternatives.map(trait=>({sp:evolve(base,trait),slot}))
  if(rank<3)choices[1]={sp:evolve({...base,rank:rank+1},base.trait),slot,upgrade:true}
  choices[0]={sp:evolve(base,alternatives[n%2]),slot}
  if(rank>=3)choices[1]={sp:evolve(base,alternatives[1-n%2]),slot}
  choices.push({sp:evolve({...base,k:(base.k+1+floor(r()*6))%7},base.trait),element:true,slot})
  return choices
 }
 const pool=mods.filter(m=>!has(base,m)&&
 (!['orbit','hunt','return','bounce','split','pierce'].includes(m)||[0,6,7].includes(f))&&
 (m!=='fuse'||f===6||has(base,'echo')||has(base,'fan')&&f===2)&&
 (m!=='mirror'||[1,2,3].includes(f))&&
 (f!==5||!['trail','magnet','pulse','repel','fuse'].includes(m))&&
 (m!=='trail'||![1,2,3].includes(f))&&
 (m!=='leech'||![2,3].includes(f))&&
 (m!=='shards'||!has(base,'split'))&&
 (!['repel','magnet'].includes(m)||!has(base,m==='repel'?'magnet':'repel')))
 const values=shuffle(pool,r)
 if(n===1)values.splice(0,values.length,'fan','return','echo')
 let opts=values.slice(0,3).map(m=>({sp:def(base.k,f,[...base.m,m]),slot,mod:m}))
 if(n>1){
  const other=shuffle(forms.map((_,j)=>j).filter(j=>j!==f),r)
  if((n%3===0||opts.length<3)&&!has(base,"mirror")){
   const ff=other.find(x=>[0,6,7].includes(x))??other[0]
   opts[2]={slot,sp:def(base.k,ff,[...base.m]),shape:true}
  }else if(n%2===0||opts.length<3)opts[2]={slot,sp:def((base.k+1+floor(r()*6))%7,f,[...base.m]),element:true}
 }
 for(let j=0;j<3;j++)if(!opts[j])opts[j]={slot,sp:def((base.k+j+1)%7,f,[...base.m]),element:true}
 return opts
}
function pick(w,i,slot,index){
 if(w.phase!=='pick'||![0,1].includes(i)||w.picked[i]||![0,1,2].includes(slot)||![0,1,2].includes(index))return false
 let choice=offers(w,i,slot)[index];if(!choice)return false
 let a=w.actors[i];a.spells[choice.slot]=choice.sp;a.cool[choice.slot]=min(20,a.cool[choice.slot]||0)
 w.picked[i]=true
 if(w.picked.every(Boolean)){w.stage++;w.phase='fight';w.picked=[false,false]}
 return true
}
function fx(w,p,k,r,type='hit',q=null){
 let id=++w.serial
 if(w.fx.length>=64)w.fx.shift()
 w.fx.push({id,x:round(p.x),y:round(p.y),k,r,type,t:w.ticks,...(p.uid?{uid:p.uid,th:p.th,v:p.v,size:p.r}:{}),...(q?{ex:round(q.x),ey:round(q.y)}:{})})
}
function damage(w,a,n,k,src){
 if(a.hp<=0||w.preview)return
 let block=min(a.shield,n);a.shield-=block
 n=(n-block)*(a.ward>0?.33:1)
 if(!n){fx(w,a,k,21,'block');return}
 const dot=!src&&n<1
 if(w.lab){
  a.chip=max(a.chip||0,a.hp);a.chipAge=0
  if(src&&Number.isFinite(src.th))w.lab.contacts.push({x:a.x,y:a.y-5,id:a.id,th:src.th,k,n,
   strength:src.impact||0,breach:!!src.breach,stream:!!src.stream})
 }
 a.hp=max(0,a.hp-n);w.hits++
 if(!dot){a.flash=8;a.ward=14}
 if(k===3)a.slow=max(a.slow,39)
 if(k===5&&src){a.vx+=cos(src.th)*2.7;a.vy+=sin(src.th)*2.7}
 if(src&&has(src,'leech')&&src.id!==a.id){let owner=w.actors[src.id];if(owner.hp>0)owner.hp=min(100,owner.hp+n*.25)}
 if(!w.lab||!src)fx(w,a,k,25,'hurt')
}
const index=p=>floor(p.x/10)+36*floor(p.y/10)
const center=i=>({x:i%36*10+5,y:floor(i/36)*10+5})
function deposit(w,p,k,width,id){
 if(![0,1,3,4,6].includes(k))return
 const start=index(p)
 for(let dx=-width;dx<=width;dx++)for(let dy=-width;dy<=width;dy++){
  if(dx*dx+dy*dy>width*width+1)continue
  let i=start+dx+36*dy,q=center(i)
  if(q.x<25||q.x>335||q.y<95||q.y>485)continue
  let cell=w.tiles[i],old=cell?.[0],material=k
  if(old!==undefined&&old!==k){
   let heat=old===1||k===1,cold=old===3||k===3,wet=old===0||k===0
   if(heat&&(wet||cold)){material=cold?0:7;if(i%4===0)fx(w,q,0,21,'steam')}
   else if(heat&&(old===6||k===6)){material=1;if(i%3===0)fx(w,q,1,18,'burn')}
   else if(wet&&cold)material=3
   else if(wet&&(old===6||k===6))material=6
   else if(old===7)continue
  }
  w.tiles[i]=[material,w.ticks+(material===7?61:material===4?170:237),id,cell?.[3]||0,old===material?cell[4]:w.ticks]
 }
}
function conduct(w,o,foe,origin=o){
 let i=index(origin)
 if(w.tiles[i]?.[0]!==0)return
 let q=[i],parent={[i]:-1},last=i,d=1000
 for(let n=0;n<q.length&&n<260;n++){
  let j=q[n],v=distance(center(j),foe)
  if(v<d){d=v;last=j}
  w.tiles[j][3]=w.ticks+24
  for(let next of [j+1,j-1,j+36,j-36])if(!(next in parent)&&w.tiles[next]?.[0]===0){parent[next]=j;q.push(next)}
 }
 if(q.length<3)return
 if(origin!==o)fx(w,o,2,2,'arc',center(i))
 for(let n=0,j=last;n<16&&parent[j]!==-1;n++){
  let start=j;for(let h=0;h<4&&parent[j]!==-1;h++)j=parent[j]
  fx(w,center(start),2,2,'arc',center(j))
 }
 if(d<34){o.zappedHit=true;damage(w,foe,o.power*1.14,2,o);fx(w,center(last),2,3,'arc',foe);o.dead=true}
}
function target(w,id,from){
 const other=w.actors[1-id]
 let best=other,d=distance(other,from)
 for(let b of w.shots)if(!b.dead&&b.id!==id&&b.f===3&&distance(b,from)*.48<d){best=b;d=distance(b,from)*.48}
 return best
}
// Materials have distinct thrust, air resistance and steering authority.
// Speeds are in arena units per 60 Hz tick. Distances and contact radii stay authoritative.
const speed=[4.9,5.1,9.4,6.55,3.7,5.8,3.85]
const response=[.25,.095,.46,.14,.055,.21,.28]
const launch=[.43,.09,.06,.06,.17,.4,.08]
const agility=[.048,.055,.027,.023,.019,.078,.062]
const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)}
function staff(a,th){return {x:a.x+(cos(th)<-.38268343?-9:9),y:a.y-12}}
function emit(w,id,slot,th,echo=false){
 let a=w.actors[id],sp=a.spells[slot],{k,f,m}=sp,fan=has(sp,'fan')?3:1,count=f===6?fan+2:fan
 let dest=target(w,id,a),at=staff(a,th)
 if(w.shots.length>=72)return
 a.cast=16;a.castK=k;a.castTh=th
 fx(w,at,k,9,'cast')
 for(let j=0;j<count&&w.shots.length<72;j++){
  let spread=(j-(count-1)/2)*(f===2?.86:f===5?.32:.34),aim=th+spread
  let base=[8,12,17,13,19,16,7,14][f]*(has(sp,'giant')?1.46:1)*(k===4?1.17:1)
  const q=pt(a,min(300,distance(a,dest)),aim)
  const heading=angle(at,q)
  if(f===5){q.x=clamp(q.x,38,322);q.y=clamp(q.y,110,470)}
  const v=f===2?0:speed[k]*launch[k]
  const power=[2.96,5,0,0,4.2,5.12,2.4,3.22][f]*(fan>1?.62:1)*(echo?.62:1)*(has(sp,'giant')?1.17:1)
  w.shots.push({...at,id,slot,k,f,m,th:f===2?aim:heading,spread,r:1.2,base,v,power,uid:++w.serial,age:0,
   life:[156,237,154,201,200,67,159,110][f],mass:base*(k===4?2.1:1),stamina:f===2?3:f===3?2:1,energy:0,q,
   sx:at.x,sy:at.y,z:0})
 }
 if(!echo&&has(sp,'echo')&&w.casts.length<12)w.casts.push({id,slot,th,at:w.ticks+24})
}
function shard(w,o,t,power,k=o.k){
 if(w.shots.length>=72||w.spawned>=24)return
 w.spawned++
 const vx=cos(t)*3.35+.32*cos(o.th)*o.v,vy=sin(t)*3.35+.32*sin(o.th)*o.v
 w.shots.push({x:o.x,y:o.y,sx:o.x,sy:o.y,k,f:0,id:o.id,slot:-1,m:[],mass:5,th:atan2(vy,vx),v:min(6.4,hypot(vx,vy)),r:5,z:0,power,uid:++w.serial,age:0,life:49,stamina:1,energy:0,spread:0})
}
function burst(w,o,scale=1){
 if(o.dead)return
 o.dead=true
 let a=w.actors[o.id],b=w.actors[1-o.id],size=has(o,'burst'),utility=o.f===2||o.f===3
 let r=([15,49,31,24,59,50,19,29][o.f]+(size?32:0)+4*o.energy)*(has(o,'giant')?1.2:1)
 fx(w,o,o.k,round(r+6),size||o.f===5?'blast':'hit')
 if(o.charge!=null){
  // A carrier can store one foreign material. These fragments never inherit a slot.
  for(let t of [-.54,.54])shard(w,o,o.th+t,max(.75,o.power*.4),o.charge)
  deposit(w,o,o.charge,2,o.id)
 }
 if(o.k===2&&!utility&&!o.zappedHit)conduct(w,o,b)
 else deposit(w,o,o.k,r>=42?2:1,o.id)
 if(o.f===2&&o.energy){a.shield=min(12,a.shield+o.energy*1.7);fx(w,o,o.k,16,'transfer',a)}
 if(!utility&&!o.zappedHit&&!o.pierced&&distance(o,b)<max(r,o.r)+13)damage(w,b,scale*o.power*(1+.14*o.energy),o.k,o)
 if(o.k===5||size||has(o,'repel')){
  for(let b of w.actors)if(distance(o,b)<r+20){let t=angle(o,b);b.vx+=cos(t)*3.5;b.vy+=sin(t)*3.5}
 }
 if(o.energy&&o.f===4||has(o,'shards')||utility&&size){
  let n=min(7,3+o.energy)
  for(let j=0;j<n;j++)shard(w,o,angle(o,b)+(j-(n-1)/2)*.42,utility?.82:max(.66,o.power*.34))
 }
}
function pilot(w,i,input){
 const a=w.actors[i],cell=w.tiles[index(a)],k=cell?.[0]
 for(let prop of ['flash','cast','ward','slow','cd'])a[prop]=max(0,a[prop]-1)
 a.cool=a.cool.map(c=>max(0,c-1))
 if(k===1&&w.ticks%30===0)damage(w,a,.76,1)
 if(k===6&&w.ticks%30===0&&cell[2]===i)a.shield=min(12,a.shield+.45)
 let inertia=k===3?.946:.68,speed=(a.slow?.62:1)*(k===4?.6:1)*2.14
 let scale=speed*(1-inertia)/max(1,hypot(input.x,input.y))
 a.vx=clamp(a.vx*inertia+input.x*scale,-5,5);a.vy=clamp(a.vy*inertia+input.y*scale,-5,5)
 let dx=0,dy=0
 if(a.impact){
  const h=a.impact,u=w.ticks-h.t
  if(u>h.pin&&u<h.pin+15){
   const push=h.push*(.806**(u-h.pin-1))
   dx=cos(h.th)*push;dy=sin(h.th)*push
  }
  if(u>32)a.impact=null
 }
 if(a.chip&&++a.chipAge>10)a.chip=max(a.hp,a.chip-1.3)
 a.x=clamp(a.x+a.vx+dx,39,321);a.y=clamp(a.y+a.vy+dy,116,466)
 let to=target(w,i,a),th=input.aim??angle(a,to)
 a.face=th
 let sp=a.spells[input.slot]
 if(sp&&a.cd===0&&!a.cool[input.slot]){
  emit(w,i,input.slot,th);a.cd=16;a.cast=16;a.cool[input.slot]=cooldown(sp)
 }
}
function moveBody(w,o,a,to,input){
 const {age,k,f}=o
 const guide=o.slot>=0&&input.slot===o.slot&&input.aim!=null
 if(!o.base){
  o.x+=cos(o.th)*o.v;o.y+=sin(o.th)*o.v;return
 }
 if(o.drop)o.z=max(0,o.z-3)
 const build=smooth(age/([9,9,6,12,14,9,10][k]))
 o.r=1.2+(o.base-1.2)*build
 if(f===5){
  // A single continuous ballistic flight. Aim moves the landing mark, never the projectile.
  const u=age/o.life
  if(guide&&age<37){
   const aim=pt(a,min(300,distance(a,to)),input.aim+o.spread)
   const dx=clamp(aim.x,38,322)-o.q.x,dy=clamp(aim.y,110,470)-o.q.y
   const n=min(.18,3/max(.01,hypot(dx,dy)))
   o.q.x+=dx*n;o.q.y+=dy*n
  }
  const dx=(o.q.x-o.x)/(o.life-age+1),dy=(o.q.y-o.y)/(o.life-age+1)
  o.v=hypot(dx,dy);o.th=atan2(dy,dx)
  o.x+=dx;o.y+=dy
  o.z=4*u*(1-u)*min(98,max(20,(o.sy+o.q.y)*.5-92))
  return
 }
 if(f===2){
  o.th=guide?toward(o.th,input.aim+o.spread,.106):o.th+.044
  const p=pt(a,39,o.th),reach=smooth(age/12)
  o.x=o.sx+(p.x-o.sx)*reach;o.y=o.sy+(p.y-o.sy)*reach
  return
 }
 let goal=speed[k]*([1,.87,0,.67,.63,1,.86,1][f])
 const travelling=f===0||f===6||f===7
 if(travelling){
  // A crest spends forward momentum to spread. An updraft sustains itself.
  if(k===0){const spread=smooth(age/62);goal*=1-.46*spread;o.r*=1+.74*spread}
  if(k===1)goal*=1-.27*smooth((age-34)/65)
  if(k===2)goal*=.13+.87*smooth((age-3)/6)
  if(k===3)goal*=.13+.87*smooth((age-6)/9)
  if(k===4&&!o.drop){
   // Damped hops, each with a ballistic rise and fall.
   const u=(age%24)/24
   o.z=36*u*(1-u)*(.49**floor(age/24))
   if(!u&&age<=72){o.v*=.86;fx(w,o,k,9,'land')}
  }
  if(k===5)o.r*=1+.44*smooth(age/30)
  if(k===6)goal*=.82+.23*cos(age*.42)
 }
 if(f===1||f===3||f===4){
  const rest=f===1?38:f===3?34:76
  const drag=smooth((age-rest+18)/18)
  const brake=f===3?.29:f===4&&guide?.94:0
  goal+=(brake-goal)*drag
  o.v+=(goal-o.v)*max(response[k],.48*drag)
  if(abs(o.v)<.002)o.v=0
 }else o.v+=(goal-o.v)*response[k]
 let turn=agility[k]*(has(o,'giant')?.82:1)
 if(f===6||has(o,'hunt'))o.th=toward(o.th,angle(o,to),.035)
 if(guide)o.th=toward(o.th,input.aim+o.spread*.78,turn)
 if(has(o,'return')&&age>min(84,205/max(1,o.v)))o.th=toward(o.th,angle(o,a),.14)
 if(has(o,'orbit')&&age<53){
  // Integrate a curving path about the moving caster. Keep tangent velocity on release.
  const radial=angle(a,o),d=distance(a,o)
  const tangential=radial+PI/2+clamp((d-42)/31,-1.3,1.3)
  o.th=toward(o.th,tangential,.18)
 }else if(travelling&&k===6&&!guide)o.th+=.041*sin(age*.37+o.spread*4)
 o.x+=cos(o.th)*o.v;o.y+=sin(o.th)*o.v
}
function motion(w,o,input){
 let {k,f,id}=o,a=w.actors[id],b=w.actors[1-id],to=target(w,id,o)
 o.age++
 moveBody(w,o,a,to,input)
 if(f===5){
  if(o.age>=o.life)burst(w,o)
  return
 }
 if(has(o,'split')&&o.age===32){
  for(let t of [-.45,.45])shard(w,o,o.th+t,o.power*.51)
 }
 if(o.x<24||o.x>336||o.y<91||o.y>487){
  if(has(o,'bounce')&&!o.bounced){
   if(o.x<24||o.x>336)o.th=PI-o.th
   if(o.y<91||o.y>487)o.th=-o.th
   o.bounced=true;o.v*=.8;fx(w,o,k,10,'land')
  }else if(f!==2&&f!==4){burst(w,o);return}
  o.x=clamp(o.x,25,335);o.y=clamp(o.y,92,486)
 }
 if(o.age>4&&distance(a,o)>20&&(has(o,'trail')||k===0||k===1||k===3||k===6)&&o.age%(k===3?1:k===1||k===6?2:3)===0){
  deposit(w,o,k,has(o,'trail')?2:k===0?1:0,id)
  if(has(o,'trail')&&![0,1,3,4,6].includes(k))deposit(w,o,k===2?0:3,1,id)
 }
 if(k===2&&o.age%4===0&&o.f!==2&&o.f!==3){conduct(w,o,b);if(o.dead){o.dead=false;burst(w,o);return}}
 const d=distance(o,b)
 if(has(o,'pulse')&&o.age%48===0){
  fx(w,o,k,51,'block')
  if(d<58)damage(w,b,max(.94,o.power*.51),k,o)
 }
 if((has(o,'magnet')||f===4||has(o,'repel'))&&d<99){
  let t=angle(o,b),force=(has(o,'repel')?-.48:.29)*smooth(1-d/99)*smooth(o.age/12)
  b.vx+=cos(t)*force;b.vy+=sin(t)*force
 }
 if(f!==2&&f!==3&&f!==4&&d<(f===1&&o.age>36?39:o.r+13)){
  if(has(o,'pierce')&&!o.pierced){damage(w,b,o.power,k,o);o.pierced=true}
  else if(!o.pierced)burst(w,o)
 }
 if(o.age>=o.life)burst(w,o)
}
function contact(w,p,q,d){
 if((p.f===5||q.f===5)&&abs(p.z-q.z)>p.r+q.r)return
 if(q.f===4&&p.f!==4)[p,q]=[q,p]
 if(p.f===4&&q.f!==4&&d<95&&p.age>7){
  q.th=toward(q.th,angle(q,p),.21*smooth(1-d/95)*min(1,13/q.mass))
  if(d<p.r+10&&p.energy<5&&q.f!==2){q.dead=true;p.energy++;fx(w,q,p.k,20,'absorb',p);return}
 }
 if(p.id===q.id){
  // Crossing another slot imprints its material. A shield or decoy works as a lens.
  if(d<=p.r+q.r+3&&p.slot>=0&&q.slot>=0&&p.slot!==q.slot){
   for(let [a,b] of [[p,q],[q,p]])if(a.charge==null&&a.power>0&&a.age>=2){
    a.charge=b.k;fx(w,a,b.k,21,'imprint',b)
   }
  }
  if(p.slot===q.slot&&has(p,'fuse')&&p.age>12&&q.age>12&&p.energy<5&&d<p.r+q.r+7){
   p.base=min(32,(p.base??p.r)+(q.base??q.r)*.32);p.r=min(42,p.r+q.r*.32);p.power=min(13,p.power+q.power*.68);p.mass+=q.mass;p.energy++;q.dead=true;fx(w,q,p.k,26,'absorb',p)
  }
  return
 }
 for(let [a,b] of [[p,q],[q,p]])if(d<77&&(has(a,'repel')||has(a,'magnet')))b.th=toward(b.th,angle(b,a)+(has(a,'repel')?PI:0),.11)
 if(d>p.r+q.r)return
 let barrier=o=>o.f===2||o.f===3||o.f===1&&has(o,'mirror')
 if(barrier(q))[p,q]=[q,p]
 if(barrier(p)){
  if(barrier(q))return
  if(has(p,'mirror')&&!q.reflected){
   q.id=p.id;q.slot=-1;q.th=angle(q,w.actors[1-p.id]);q.reflected=true;q.power*=.82
   if(q.f===5){q.f=0;q.life=q.age+96;q.v=min(q.v,5);q.drop=q.z}
  }else{q.dead=true;p.energy++}
  fx(w,q,p.k,22,'block',p)
  if(--p.stamina<=0)burst(w,p)
  return
 }
 // A moving conductor connects to its footprint at the point of contact.
 // The path must still be contiguous all the way to the struck actor.
 if((p.k===2&&q.k===0)||(q.k===2&&p.k===0)){
  const spark=p.k===2?p:q,wet=p.k===0?p:q
  deposit(w,wet,0,1,wet.id)
  conduct(w,spark,w.actors[1-spark.id],wet)
  if(spark.zappedHit){spark.dead=false;burst(w,spark);burst(w,wet,.58);return}
 }
 if(p.k===0&&q.k===1||p.k===1&&q.k===0)fx(w,{x:(p.x+q.x)/2,y:(p.y+q.y)/2},0,36,'steam')
 if(p.k===5||q.k===5){
  if(q.k===5)[p,q]=[q,p]
  // Transfer transverse impulse along the actual approach, independent of creation order.
  const force=p.mass*p.v/max(1,q.mass)
  const vx=cos(q.th)*q.v+cos(p.th)*force,vy=sin(q.th)*q.v+sin(p.th)*force
  q.th=atan2(vy,vx);q.v=min(10,hypot(vx,vy));p.dead=true;fx(w,p,p.k,39,'block');return
 }
 if(max(p.mass,q.mass)>min(p.mass,q.mass)*1.6){
  if(q.mass>p.mass)[p,q]=[q,p]
  const vx=cos(p.th)*p.mass*p.v+cos(q.th)*q.mass*q.v
  const vy=sin(p.th)*p.mass*p.v+sin(q.th)*q.mass*q.v
  p.v=hypot(vx,vy)/(p.mass+q.mass)
  p.th=atan2(vy,vx);p.mass*=.61;burst(w,q,.5)
 }
 else{burst(w,p,.58);burst(w,q,.58)}
}
const idle={x:0,y:0,slot:-1}
function tick(w,inputs=[]){
 if(w.phase!=='fight')return
 w.ticks++;w.spawned=0;w.fx=w.fx.filter(e=>w.ticks-e.t<33)
 for(let j in w.tiles)if(w.tiles[j][1]<=w.ticks)delete w.tiles[j]
 for(let i=0;i<2;i++)pilot(w,i,inputs[i]||idle)
 const [left,right]=w.actors,overlap=27-distance(left,right)
 if(overlap>0){
  const t=angle(left,right)
  for(let a of w.actors){let p=pt(a,(a.id?1:-1)*overlap*.51,t);a.x=clamp(p.x,39,321);a.y=clamp(p.y,116,466)}
 }
 for(let q of w.casts)if(q.at===w.ticks)emit(w,q.id,q.slot,q.th,true)
 w.casts=w.casts.filter(q=>q.at>w.ticks)
 for(let o of w.shots.slice())motion(w,o,inputs[o.id]||idle)
 if(inputs.beforeContact)inputs.beforeContact(w)
 const bins=new Map()
 for(let o of w.shots.slice()){
  if(o.dead)continue
  let ix=floor(o.x/100),iy=floor(o.y/100)
  for(let y=iy-1;y<=iy+1;y++)for(let x=ix-1;x<=ix+1;x++){
   for(let q of bins.get(y*10+x)||[])if(!o.dead&&!q.dead)contact(w,o,q,distance(o,q))
  }
  let key=iy*10+ix;if(!bins.has(key))bins.set(key,[]);bins.get(key).push(o)
 }
 w.shots=w.shots.filter(o=>!o.dead)
 if(!w.preview){
  let [a,b]=w.actors
  if(!a.hp||!b.hp||w.ticks>=duration){
   w.phase='result';w.champion=a.hp===b.hp?null:a.hp>b.hp?0:1
   w.score=w.actors.map(a=>Math.ceil(a.hp))
  }else if(w.ticks===stages[w.stage])w.phase='pick'
 }
}
const cl=(x,l,h)=>min(h,max(l,x)),dist=(a,b)=>hypot(b.x-a.x,b.y-a.y)
const dif=(a,b)=>atan2(sin(a-b),cos(a-b))
const project=(p,q,th)=>(q.x-p.x)*cos(th)+(q.y-p.y)*sin(th)
function evolve(sp,trait){
 const [f,title,rest]={feed:[7,'Напор',76],bind:[2,'Перехват',108],link:[1,'Гряда',238]}[trait]
 const rank=sp.rank||0
 return {...sp,trait,f,title,rank,rest:rest-6*rank}
}
function prepare(w){
 w.lab={t:0,jets:[null,null],arcs:[null,null],front:null,walls:[],debris:[],returns:[],echoes:[],events:[],history:[],recent:[],contacts:[],scars:[]}
 return w
}
function event(w,kind,p,v=1){
 const l=w.lab
 if(l.events.length<40)l.events.push({t:l.t,kind,x:Math.round(p.x),y:Math.round(p.y),k:p.k??-1,v})
}
function signal(w,p,k,type='hit',r=16){fx(w,p,k,r,type)}
function recoil(a,th,f){a.vx-=cos(th)*f;a.vy-=sin(th)*f}
function ground(w,a,sp,slot,th){
 const l=w.lab,o=staff(a,th),center=pt(o,95,th)
 const ridge={o,th,center,k:sp.k,id:a.id,age:0,uid:++w.serial,pieces:[]}
 const half=3+Math.min(2,sp.rank)
 for(let i=-half;i<=half;i++){
  const p=pt(pt(center,i*22,th+PI/2),-1.25*i*i,th)
  if(p.x<26||p.x>334||p.y<97||p.y>481)continue
  ridge.pieces.push({...p,i,id:a.id,uid:++w.serial,k:sp.k,th,start:17+abs(i)*4,
   rise:0,hp:1+sp.rank*.16,flash:0,vx:0,vy:0})
 }
 if(l.walls.length>=4)l.walls.shift()
 l.walls.push(ridge)
 a.cd=18;a.cool[slot]=sp.rest;recoil(a,th,1.2)
 event(w,'raise',o)
}
function crumble(w,b,q,strength){
 const l=w.lab
 b.hp=max(0,b.hp-strength);b.flash=12
 const impulse=min(4,q.v*.47)
 b.vx+=cos(q.th)*impulse*.45*min(1,strength*4)
 b.vy+=sin(q.th)*impulse*.45*min(1,strength*4)
 if(b.hp>0){
  event(w,'crack',b);signal(w,b,q.k,'hit',21)
  return
 }
 event(w,'break',b);signal(w,b,b.k,'blast',38)
 deposit(w,b,b.k,1,b.id)
 // Mass-weighted incoming momentum and alternating pairs of lateral impulses.
 for(let i=0;i<8&&l.debris.length<72;i++){
  const t=q.th+(i%2?1:-1)*(.45+(i>>1)*.68)
  const s=1.5+(i>>1)*.46,p=pt(b,5,t)
  l.debris.push({...p,id:q.id,k:b.k,z:6,r:6-i*.47,
   vx:cos(t)*s+cos(q.th)*impulse*.67,vy:sin(t)*s+sin(q.th)*impulse*.67,
   vz:1.4+abs(cos(i*13))*2.9,spin:(i%2?1:-1)*(.05+i*.014),th:t,age:0})
 }
}
function geology(w){
 const l=w.lab
 for(const g of l.walls){
  g.age++
  if(g.age<17&&g.age%2===0)deposit(w,pt(g.o,g.age*5.6,g.th),g.k,0,g.id)
  for(const b of g.pieces){
   if(b.hp<=0)continue
   const age=g.age-b.start
   if(age===0){event(w,'stone',b);signal(w,b,b.k,'land',11);deposit(w,b,b.k,1,b.id)}
   b.rise=cl(min(age/14,(407-g.age)/23),0,1)
   b.flash=max(0,b.flash-1)
   b.x+=b.vx;b.y+=b.vy;b.vx*=.73;b.vy*=.73
  }
 }
 l.walls=l.walls.filter(g=>g.age<408&&g.pieces.some(b=>b.hp>0))
 for(const g of l.walls)for(const b of g.pieces){
  if(b.hp<=0||b.rise<.6)continue
  for(const a of w.actors)if(dist(a,b)<21){
   const p=pt(b,21,angle(b,a));a.x=cl(p.x,39,321);a.y=cl(p.y,116,466)
  }
 }
 for(const d of l.debris){
  d.x+=d.vx;d.y+=d.vy;d.z+=d.vz;d.vz-=.205;d.th+=d.spin;d.age++
  if(d.z<0){
   d.z=0;d.vz=-d.vz*.36;d.vx*=.66;d.vy*=.66;d.spin*=.63
   if(d.vz>1)signal(w,d,d.k,'land',6)
  }
  for(const a of w.actors)if(d.age>4&&d.z<16&&!d.spent&&dist(d,a)<d.r+12){
   d.spent=true;damage(w,a,1.6,d.k,{th:atan2(d.vy,d.vx),m:[],id:d.id});d.vx*=-.4;d.vy*=-.4;d.vz=2
  }
 }
 l.debris=l.debris.filter(d=>d.age<90&&d.x>19&&d.x<341&&d.y>88&&d.y<490)
}
const arcPoint=(s,t=0)=>pt(s,s.r-5*cos(t*2)*s.kick,s.th+t)
function bind(w,a,s,active,th){
 const l=w.lab
 s.age++;s.th+=cl(dif(th,s.th),-.073,.073)
 s.x=a.x;s.y=a.y-7;s.kick*=.88
 s.r=(64+s.rank*5)*min(1,s.age/18)**.78
 for(const bead of s.stock){bead.age++;bead.offset+=(bead.to-bead.offset)*.078}
 if(active&&s.age<277+s.rank*24)return
 a.cool[s.slot]=s.rest
 if(s.stock.length)event(w,'loose',a)
 for(const [j,bead] of s.stock.entries()){
  const p=arcPoint(s,bead.offset)
  const end=pt(s,dist(s,w.actors[1-a.id]),s.th)
  if(l.returns.length>=8)break
  l.returns.push({...p,at:l.t+j*11,id:a.id,k:bead.k,v:cl(bead.v*1.15,5.6,9.5),
    th:angle(p,end),r:bead.r,power:bead.power*(1+.1*s.rank),mass:bead.mass})
 }
 l.echoes.push({...s,fade:12})
 l.arcs[a.id]=null
}
function harvest(w,s,q){
 s.kick=1
 const bead={k:q.k,v:q.v,r:q.r,power:q.power,mass:q.mass,age:0,offset:dif(angle(s,q),s.th)}
 s.stock.push(bead)
 s.stock.forEach((b,i)=>b.to=(i-(s.stock.length-1)*.5)*.39)
 recoil(w.actors[s.id],s.th,.9)
 signal(w,q,q.k,'block',17);event(w,'catch',q,s.stock.length)
}
function release(w){
 const l=w.lab
 l.echoes=l.echoes.filter(s=>--s.fade>0)
 for(const q of l.returns)if(q.at===l.t&&w.shots.length<72){
  w.shots.push({...q,uid:++w.serial,m:[],slot:-1,age:0,life:100,sx:q.x,sy:q.y,spread:0,z:0,
   f:0,stamina:1,energy:0,r:cl(q.r,5,14),power:min(10,q.power*1.5),returned:true})
  signal(w,q,q.k,'cast',13);event(w,'fire',q)
 }
 l.returns=l.returns.filter(q=>q.at>l.t)
}
function stopShots(w){
 const l=w.lab
 for(const q of w.shots){
  if(q.dead||q.z>24||![0,6,7].includes(q.f))continue
  let nearest=null,near=Infinity
  for(const g of l.walls)for(const b of g.pieces){
   if(b.hp<=0||b.rise<.38)continue
   const d=dist(b,q)
   if(d<near&&d<10*b.rise+q.r*.54){nearest=b;near=d}
  }
  if(nearest){
   q.dead=true;crumble(w,nearest,q,cl(q.mass*q.v/107,.26,.84));signal(w,q,q.k,'block',11)
   continue
  }
  const s=l.arcs[1-q.id]
  if(!s||s.r<25||s.stock.length>=4||abs(dif(angle(s,q),s.th))>1.14)continue
  if(abs(dist(q,s)-s.r)<q.r*.7+5&&project(q,s,q.th)>0){
   q.dead=true;harvest(w,s,q)
  }
 }
}
function command(w,a,u){
 const l=w.lab,i=a.id,sp=a.spells[u.slot],to=w.actors[1-i]
 const th=u.aim??angle(a,to),o=staff(a,th)
 const active=sp?.trait&&!a.cool[u.slot]&&a.cd<=0
 if(active){
  a.cast=11;a.castK=sp.k;a.castTh=th
  if(sp.trait==='link')ground(w,a,sp,u.slot,th)
  if(sp.trait==='bind'&&!l.arcs[i]){
   l.arcs[i]={...o,rank:sp.rank,id:i,k:sp.k,slot:u.slot,rest:sp.rest,th,r:0,age:0,kick:0,stock:[]}
   event(w,'bind',o)
  }
  if(sp.trait==='feed'&&!l.jets[i]){
   l.jets[i]={...o,rank:sp.rank,id:i,k:sp.k,slot:u.slot,rest:sp.rest,age:0,th,len:0,fade:1,v:6.7,m:[],force:1}
   event(w,'start',{...o,k:sp.k})
  }
 }
 if(l.arcs[i])bind(w,a,l.arcs[i],active&&sp.trait==='bind'&&u.slot===l.arcs[i].slot,th)
 const j=l.jets[i]
 if(j){
  const on=active&&sp.trait==='feed'&&u.slot===j.slot&&j.age<322&&!j.off
  if(!on&&!j.off){j.off=true;a.cool[j.slot]=j.rest}
  j.age++
  if(j.off)j.fade=max(0,j.fade-.065)
  if(j.fade<=0){l.jets[i]=null;return}
  if(!j.off){
   // Keep the emitting hand stable while the body turns through a facing sector.
   j.x+=cl(o.x-j.x,-2,2);j.y=o.y
   const target=staff(to,angle(to,a))
   const desired=u.aim??angle(j,target)
   // After a strike the jet has forward momentum. Sidesteps beat auto-lock.
   const transverse=Math.abs(to.vy*cos(j.th)-to.vx*sin(j.th))
   // A jet that's hit its mark carries on. Fast lateral movement can escape
   // the automatic lock. Manually dragging the seal still tracks promptly.
   const shedding=w.ticks<j.recover+20&&w.ticks-j.lastTouch<42&&transverse>1.35
   if(shedding)j.freeUntil=w.ticks+16
   const slew=u.aim!=null?.056:w.ticks<j.freeUntil?.0004:w.ticks<j.recover?.0015:j.contact?.006:.042
   j.th+=cl(dif(desired,j.th),-slew,slew)
  }
  j.len=min(415,j.len+j.v*j.fade*min(1,j.age/13))
  const effort=cl(u.x*cos(j.th)+u.y*sin(j.th),-1,1)
  j.force+=((1+j.rank*.11+effort*1.54+.0008*min(120,j.age))*j.fade-j.force)*.1
  j.power=cl(j.force,.38,2.3)
  j.hit=null
 }
}
function limits(w,j){
 let best=500,body=null
 function test(b,r){
  const f=project(j,b,j.th),h=project(j,b,j.th+PI/2)
  if(f>0&&abs(h)<r){
   const d=max(0,f-Math.sqrt(r*r-h*h))
   if(d<best){best=d;body=b}
  }
 }
 for(const g of w.lab.walls)for(const b of g.pieces)if(b.rise>.4&&b.hp>0)test(b,12*b.rise+3)
 const s=w.lab.arcs[1-j.id]
 if(s&&s.r>=26&&s.stock.length<4&&abs(dif(angle(s,j),s.th))<1.04)test(s,s.r)
 test(w.actors[1-j.id],21)
 const dx=cos(j.th),dy=sin(j.th)
 const border=min((dx>0?340-j.x:20-j.x)/(dx||1e-9),(dy>0?492-j.y:87-j.y)/(dy||1e-9))
 if(border>0&&border<best){best=border;body=null}
 j.stop=best;j.body=body
}
// Momentum is carried by the moving front. Only the material between the
// front and a real body can collapse. Bracing early or lowering the load vents it.
function compress(w,f,winner,loser,sign){
 const a=w.actors[loser.id],gap=winner.stop-winner.len
 if(winner.body!==a||gap>19||winner.off||loser.off){
  loser.strain=0;return false
 }
 const impulse=max(0,sign*f.v)+.85*(winner.force-loser.force)
 const stress=cl((19-gap)/13,0,1)*cl(impulse,-2,2.8)
 loser.strain=cl((loser.strain||0)*.96+stress-.11,0,6)
 if(loser.strain<5.1||gap>9)return false
 // Collapse the last length into droplets at the measured pressure front.
 const l=w.lab
 a.cast=0;a.cool[loser.slot]=50
 l.jets[loser.id]=null
 l.scars.push({...f,kind:'rupture',t:w.ticks,th:winner.th,k:loser.k,scale:1})
 event(w,'rupture',f)
 winner.breach=6
 return true
}
function bodyHit(w,j,q){
 const fresh=j.victim!==q.id||j.lastTouch==null||w.ticks-j.lastTouch>4
 j.lastTouch=w.ticks;j.victim=q.id
 if(w.ticks<(j.pulseAt||0)&&!j.breach)return
 const breach=j.breach>0
 const intensity=cl(j.power,.55,1.65)
 const n=(breach?11.8:fresh?5.8:2.35)*Math.sqrt(intensity)
 damage(w,q,n,j.k,{th:j.th,id:j.id,m:[],impact:breach?1.55:fresh?.93:.44,breach,stream:true})
 if(fresh||breach)j.recover=w.ticks+(breach?21:14)
 j.pulseAt=w.ticks+(breach?26:19)
 j.breach=0
}
function reactions(w){
 const l=w.lab
 for(const h of l.contacts){
  const a=w.actors[h.id],felt=h.strength||cl(.28+h.n*.116,.32,1)
  const power=felt*(h.n<1.2?.6:1)
  const punch=h.breach||power>.77
  if(!a.impact||w.ticks-a.impact.t>7||power>a.impact.power){
   const pin=h.breach?3:punch?2:0
   a.impact={t:w.ticks,power,th:h.th,pin,k:h.k,breach:h.breach,
    push:h.breach?5.55:h.stream&&!punch?.25:power*(h.k===0?3.5:2.4)}
  }
  if(h.k===1&&power>.38)a.heat=max(a.heat||0,h.breach?66:punch?39:21)
  if(h.k===0)a.heat=0
  const p=pt(h,-8,h.th)
  l.scars.push({...p,t:w.ticks,kind:'strike',th:h.th,k:h.k,scale:power,breach:h.breach,id:h.id})
  event(w,h.breach?'slam':punch?'hard':'tap',h,power)
 }
 for(const a of w.actors){
  const h=a.impact
  if(h&&h.power>.75&&w.ticks-h.t===h.pin+13){
   l.scars.push({x:a.x,y:a.y+9,th:h.th,t:w.ticks,kind:'land',k:4,scale:h.power})
   event(w,'foot',a,h.power)
  }
  if(a.heat>0){
   const tile=w.tiles[floor(a.x/10)+floor(a.y/10)*36]?.[0]
   a.heat=max(0,a.heat-(tile===0||tile===3?8:1))
  }
 }
 l.scars=l.scars.filter(q=>w.ticks-q.t<(q.kind==='strike'?90:36)).slice(-32)
}
function streams(w){
 const l=w.lab,[a,b]=l.jets
 for(const j of l.jets)if(j)limits(w,j)
 let touch=false
 if(a&&b){
  const d=dist(a,b),th=angle(a,b)
  let f=l.front
  const part=f?f.portion:cl((a.len+d-b.len)/(2*d||1),.04,.96)
  const p=pt(a,d*part,th)
  const aligned=[a,b].every(j=>abs(project(j,p,j.th+PI/2))<16&&project(j,p,j.th)>0)
  const left=max(0,d-b.stop),right=min(d,a.stop)
  if(d>26&&left<=right&&(aligned||(f&&[a,b].every(j=>abs(project(j,p,j.th+PI/2))<23)))&&a.len+b.len>=d-(f?10:1)&&right>=d*part-7&&left<=d*part+7){
   if(!f){
    f=l.front={portion:part,v:0,age:0}
    event(w,'clash',p);signal(w,p,a.k,'steam',31)
   }
   f.age++
   f.v=cl(f.v*.942+.16*(a.force-b.force)+(.5-f.portion)*.036,-5.5,5.5)
   f.portion=cl(f.portion+f.v/d,.02,.98)
   const x=cl(f.age>1?d*f.portion:cl(d*f.portion,d-b.len,a.len),left,right)
   if(abs(x-d*f.portion)>.01)f.v*=.36
   f.portion=x/d
   Object.assign(f,pt(a,x,th),{th})
   a.len=x;b.len=d-x;touch=true
   if(compress(w,f,a,b,1)||compress(w,f,b,a,-1))touch=false
   if(l.t%5===0){
    deposit(w,f,a.k,0,a.id);deposit(w,f,b.k,0,b.id)
   }
  }
 }
 if(!touch){for(const jet of l.jets)if(jet)jet.strain=0;l.front=null;l.history=[]}else{l.history.push({x:l.front.x,y:l.front.y});if(l.history.length>40)l.history.shift()}
 for(const j of l.jets){
  if(!j)continue
  if(j.breach)j.breach--;j.contact=false
  let end=pt(j,j.len,j.th)
  if(touch)end={x:l.front.x,y:l.front.y}
  else if(j.len>=j.stop){
   j.len=j.stop;end=pt(j,j.len,j.th)
   const q=j.body
   j.hit=true
   if(q&&!j.off&&j.fade>.6){
    if(q.stock){
     if(j.age%24===0)harvest(w,q,{...end,k:j.k,v:6,r:9,power:3.4,mass:11})
    }else if(q.rise!=null){
     if(j.age%8===0)crumble(w,q,j,.145*j.power)
    }else{
     bodyHit(w,j,q)
     j.contact=true
     end=pt({x:q.x,y:q.y-5},-9,j.th)
    }
   }
   if(l.t%6===0)deposit(w,end,j.k,1,j.id)
  }
  j.end=end
  if(l.t%4===0&&j.len>24)deposit(w,pt(j,j.len-14,j.th),j.k,0,j.id)
  delete j.body
 }
}
function advance(w,pair=[]){
 const inputs=[pair[0]||idle,pair[1]||idle]
 if(w.phase!=='fight')return
 const l=w.lab
 l.t++;l.events=[];l.contacts=[]
 const pass=inputs.map((u,i)=>w.actors[i].spells[u.slot]?.trait?{...u,slot:-1}:u)
 pass.beforeContact=()=>{
  geology(w)
  w.actors.forEach((a,i)=>command(w,a,inputs[i]))
  release(w);stopShots(w);streams(w)
 }
 tick(w,pass)
 reactions(w)
 for(const e of w.fx)if(e.t===w.ticks&&['cast','hurt','blast','hit'].includes(e.type))event(w,e.type,e)
 l.recent=l.recent.filter(e=>e.t>l.t-16).concat(l.events).slice(-56)
}
return {fresh:seed=>prepare(fresh(seed)),offers,pick,stages,duration,forms,mats,mods,tick:advance,def,cooldown,deposit,emit,angle,pt,center,target,evolve,arcPoint}
}
export const flow=confluenceRules()
