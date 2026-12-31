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
const cooldown=sp=>round([61,118,176,157,212,141,107,105][sp.f]*(1+.046*sp.m.length))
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
  return fs.slice(0,3).map((f,j)=>({slot:a.spells.length,sp:def((k()+j)%7,f)}))
 }
 if(!a.spells[slot])return []
 const base=a.spells[slot],f=base.f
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
 w.fx.push({id,x:round(p.x),y:round(p.y),k,r,type,t:w.ticks,...(q?{ex:round(q.x),ey:round(q.y)}:{})})
}
function damage(w,a,n,k,src){
 if(a.hp<=0||w.preview)return
 let block=min(a.shield,n);a.shield-=block
 n=(n-block)*(a.ward>0?.33:1)
 if(!n){fx(w,a,k,21,'block');return}
 a.hp=max(0,a.hp-n);a.flash=8;a.ward=14;w.hits++
 if(k===3)a.slow=max(a.slow,39)
 if(k===5&&src){a.vx+=cos(src.th)*2.7;a.vy+=sin(src.th)*2.7}
 if(src&&has(src,'leech')&&src.id!==a.id){let owner=w.actors[src.id];if(owner.hp>0)owner.hp=min(100,owner.hp+n*.25)}
 fx(w,a,k,25,'hurt')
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
  w.tiles[i]=[material,w.ticks+(material===7?61:material===4?170:237),id,cell?.[3]||0]
 }
}
function conduct(w,o,foe){
 let i=index(o)
 if(w.tiles[i]?.[0]!==0)return
 let q=[i],parent={[i]:-1},last=i,d=1000
 for(let n=0;n<q.length&&n<260;n++){
  let j=q[n],v=distance(center(j),foe)
  if(v<d){d=v;last=j}
  w.tiles[j][3]=w.ticks+24
  for(let next of [j+1,j-1,j+36,j-36])if(!(next in parent)&&w.tiles[next]?.[0]===0){parent[next]=j;q.push(next)}
 }
 if(q.length<3)return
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
function emit(w,id,slot,th,echo=false){
 let a=w.actors[id],sp=a.spells[slot],{k,f,m}=sp,fan=has(sp,'fan')?3:1,count=f===6?fan+2:fan
 let dest=target(w,id,a)
 fx(w,a,k,15,'cast')
 for(let j=0;j<count&&w.shots.length<72;j++){
  let spread=(j-(count-1)/2)*(f===2?.86:f===5?.32:.34),angle0=th+spread
  let r=[8,12,17,13,19,16,7,14][f]*(has(sp,'giant')?1.46:1)*(k===4?1.17:1)
  let v=[3.69,3.21,0,2.48,2.03,0,3.23,3.68][f]*[1,1,1.36,.92,.75,1.22,.88][k]
  let power=[2.96,5,0,0,4.2,5.12,2.4,3.22][f]*(fan>1?.62:1)*(echo?.62:1)*(has(sp,'giant')?1.17:1)
  let at=pt(a,f===2?33:18,angle0),q=pt(a,min(300,distance(a,dest)),angle0)
  if(f===5){q.x=clamp(q.x,38,322);q.y=clamp(q.y,110,470);at={x:q.x-22,y:71}}
  w.shots.push({...at,id,slot,k,f,m,th:angle0,spread,r,v,power,uid:++w.serial,age:0,life:[135,237,154,201,200,67,159,110][f],mass:r*(k===4?2.1:1),stamina:f===2?3:f===3?2:1,energy:0,q})
 }
 if(!echo&&has(sp,'echo')&&w.casts.length<12)w.casts.push({id,slot,th,at:w.ticks+24})
}
function shard(w,o,t,power,k=o.k){
 if(w.shots.length>=72||w.spawned>=24)return
 w.spawned++
 w.shots.push({x:o.x,y:o.y,k,f:0,id:o.id,slot:-1,m:[],mass:5,th:t,v:4.15,r:5,power,uid:++w.serial,age:0,life:49,stamina:1,energy:0,spread:0})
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
 if(o.f===2){a.shield=min(12,a.shield+o.energy*1.7);fx(w,a,o.k,32,'block')}
 if(!utility&&!o.zappedHit&&!o.pierced&&distance(o,b)<r+13)damage(w,b,scale*o.power*(1+.14*o.energy),o.k,o)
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
 a.x=clamp(a.x+a.vx,39,321);a.y=clamp(a.y+a.vy,116,466)
 let to=target(w,i,a),th=input.aim??angle(a,to)
 a.face=th
 let sp=a.spells[input.slot]
 if(sp&&a.cd===0&&!a.cool[input.slot]){
  emit(w,i,input.slot,th);a.cd=16;a.cast=16;a.cool[input.slot]=cooldown(sp)
 }
}
function motion(w,o,input){
 let {k,f,id}=o,a=w.actors[id],b=w.actors[1-id],to=target(w,id,o)
 o.age++
 let guide=input.slot===o.slot&&input.aim!=null&&o.slot>=0
 if(f===5){
  if(input.slot===o.slot&&input.aim!=null&&o.age<37){let aim=pt(a,min(300,distance(a,to)),input.aim+o.spread);o.q.x=clamp(aim.x,38,322);o.q.y=clamp(aim.y,110,470)}
  o.x=o.q.x-22*(1-o.age/o.life);o.y=71+(o.q.y-71)*(o.age/o.life)**1.91
  if(o.age>=o.life)burst(w,o)
  return
 }
 if(f===2){
  o.th=guide?input.aim+o.spread:o.th+.044
  Object.assign(o,pt(a,39,o.th))
 }else{
  if(f===3&&o.age>32)o.v=.29
  if(f===1&&o.age>36)o.v=0
  if(f===4&&o.age>76)o.v=guide?.94:0
  if(f===6||has(o,'hunt'))o.th=toward(o.th,angle(o,to),.035)
  if(guide)o.th=toward(o.th,input.aim+o.spread*.78,.054)
  if(has(o,'return')&&o.age>min(84,205/max(1,o.v)))o.th=toward(o.th,angle(o,a),.14)
  if(has(o,'orbit')&&o.age<53)Object.assign(o,pt(a,24+o.age*.83,o.th+o.age*.116))
  else{o.x+=cos(o.th)*o.v;o.y+=sin(o.th)*o.v}
 }
 if(has(o,'split')&&o.age===32){
  for(let t of [-.45,.45])shard(w,o,o.th+t,o.power*.51)
 }
 if(o.x<24||o.x>336||o.y<91||o.y>487){
  if(has(o,'bounce')&&!o.bounced){
   if(o.x<24||o.x>336)o.th=PI-o.th
   if(o.y<91||o.y>487)o.th=-o.th
   o.bounced=true
  }else if(f!==2&&f!==4){burst(w,o);return}
  o.x=clamp(o.x,25,335);o.y=clamp(o.y,92,486)
 }
 if((has(o,'trail')||k===0||k===1||k===3||k===6)&&o.age%(k===1?2:3)===0){
  deposit(w,o,k,has(o,'trail')?2:k===0?1:0,id)
  if(has(o,'trail')&&![0,1,3,4,6].includes(k))deposit(w,o,k===2?0:3,1,id)
 }
 if(k===2&&o.age%7===0&&o.f!==2&&o.f!==3){conduct(w,o,b);if(o.dead){o.dead=false;burst(w,o);return}}
 const d=distance(o,b)
 if(has(o,'pulse')&&o.age%48===0){
  fx(w,o,k,51,'block')
  if(d<58)damage(w,b,max(.94,o.power*.51),k,o)
 }
 if((has(o,'magnet')||f===4||has(o,'repel'))&&d<99){
  let t=angle(o,b),force=has(o,'repel')?-.36:.21
  b.vx+=cos(t)*force;b.vy+=sin(t)*force
 }
 if(f!==2&&f!==3&&f!==4&&d<(f===1&&o.age>36?39:o.r+13)){
  if(has(o,'pierce')&&!o.pierced){damage(w,b,o.power,k,o);o.pierced=true}
  else if(!o.pierced)burst(w,o)
 }
 if(o.age>=o.life)burst(w,o)
}
function contact(w,p,q,d){
 if(p.f===5&&p.age<59||q.f===5&&q.age<59)return
 if(q.f===4&&p.f!==4)[p,q]=[q,p]
 if(p.f===4&&q.f!==4&&d<95){
  q.th=toward(q.th,angle(q,p),.19*min(1,13/q.mass))
  if(d<p.r+10&&p.energy<5&&q.f!==2){q.dead=true;p.energy++;fx(w,q,p.k,20,'absorb');return}
 }
 if(p.id===q.id){
  // Crossing another slot imprints its material. A shield or decoy works as a lens.
  if(d<=p.r+q.r+3&&p.slot>=0&&q.slot>=0&&p.slot!==q.slot){
   for(let [a,b] of [[p,q],[q,p]])if(a.charge==null&&a.power>0&&a.age>=2){
    a.charge=b.k;fx(w,a,b.k,21,'imprint',b)
   }
  }
  if(p.slot===q.slot&&has(p,'fuse')&&p.age>12&&q.age>12&&p.energy<5&&d<p.r+q.r+7){
   p.r=min(42,p.r+q.r*.32);p.power=min(13,p.power+q.power*.68);p.mass+=q.mass;p.energy++;q.dead=true;fx(w,p,p.k,26,'absorb')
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
   q.id=p.id;q.slot=-1;q.th=angle(q,w.actors[1-p.id]);if(q.f===5)q.q=pt(w.actors[1-p.id],0,0);q.reflected=true;q.power*=.82
  }else{q.dead=true;p.energy++}
  fx(w,p,p.k,30,'block')
  if(--p.stamina<=0)burst(w,p)
  return
 }
 if(p.k===0&&q.k===1||p.k===1&&q.k===0)fx(w,p,0,36,'steam')
 if(p.k===5||q.k===5){
  if(q.k===5)[p,q]=[q,p]
  q.th=p.th+sin(q.uid)*.53;p.dead=true;fx(w,p,p.k,39,'block');return
 }
 if(p.mass>q.mass*1.6){p.mass*=.61;burst(w,q,.5)}
 else if(q.mass>p.mass*1.6){q.mass*=.61;burst(w,p,.5)}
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
return {fresh,offers,pick,stages,duration,forms,mats,mods,tick,def,cooldown,deposit,emit,angle,pt,center,target}
}
export const flow=confluenceRules()
