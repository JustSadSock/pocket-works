import {croftBlocked,croftDetour} from "./croft-layout.js";
import {crossingAt,planDeck,deckGeometry} from "./road-crossing.js";
import {watchQuietRound} from './quiet-round.js';
import {applyLabEvents} from './battle-events.js';
import {plannedOrders} from './battle-plans.js';
import {plan as enemyPlan, deploy as enemyDeploy, delegate as staffOrders} from './commander.js';
import {enqueueCommand,tickCommand,hqObserves,withHierarchy,historicalOpponentPlan} from './historical-command.js';
import {historicalScore} from './chronicles.js';
import {historicalProfiles,troopSpec,weaponGeometry} from './historical-profiles.js';
function engine(W=1400,H=900){
 const DT=.25,STEPS=120,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x),wrap=a=>{let v=Math.atan2(Math.sin(a),Math.cos(a));return Math.abs(Math.abs(v)-Math.PI)<1e-9?Math.PI:v},copy=x=>JSON.parse(JSON.stringify(x));
 const types={
 militia:{name:"Ополчение",n:140,cost:70,armor:.08,skill:.62,discipline:.55,morale:72,speed:1.65,reach:1.1,attack:1.1,range:0,horse:0},
 spear:{name:"Копейщики",n:120,cost:110,armor:.26,skill:1,discipline:.9,morale:88,speed:1.5,reach:2.8,attack:1.4,range:0,horse:0},
 sword:{name:"Мечники",n:100,cost:130,armor:.42,skill:1.16,discipline:1,morale:92,speed:1.65,reach:1.1,attack:1.8,range:0,horse:0},
 pike:{name:"Пикинёры",n:120,cost:150,armor:.29,skill:1.14,discipline:1.05,morale:91,speed:1.32,reach:4,attack:1.55,range:0,horse:0},
 archer:{name:"Лучники",n:80,cost:105,armor:.1,skill:.85,discipline:.74,morale:78,speed:1.65,reach:.7,attack:.65,range:165,horse:0,reload:5,ammo:24},
 crossbow:{name:"Арбалетчики",n:80,cost:125,armor:.24,skill:.93,discipline:.83,morale:82,speed:1.48,reach:.7,attack:.7,range:150,horse:0,reload:9,ammo:18},
 knight:{name:"Рыцари",n:60,cost:220,armor:.62,skill:1.25,discipline:1.02,morale:96,speed:4.9,reach:2,attack:2.1,range:0,horse:1},
 lightHorse:{name:"Лёгкая конница",n:60,cost:140,armor:.18,skill:1,discipline:.8,morale:85,speed:5.8,reach:1.5,attack:1.4,range:0,horse:1},
 horseArcher:{name:"Конные лучники",n:60,cost:160,armor:.13,skill:1.05,discipline:.82,morale:83,speed:5.3,reach:.8,attack:.75,range:125,horse:1,reload:6,ammo:22},
 guard:{name:"Свита",n:48,cost:0,armor:.55,skill:1.3,discipline:1.2,morale:100,speed:3.1,reach:1.7,attack:2,range:0,horse:1}
 };
 const spec=u=>troopSpec(types,u);
 function canUseShieldWall(u){
  if(!u||!Object.hasOwn(types,u.type))return false;
  const t=spec(u), profile=Object.hasOwn(historicalProfiles,u.profile)?historicalProfiles[u.profile]:null;
  if(t.horse||t.mount||t.range)return false;
  if(Number.isFinite(u.customSpec?.arms?.shield))return u.customSpec.arms.shield>0;
  return profile?.base===u.type?!!profile.shield&&profile.shield!=="none":["spear","sword"].includes(u.type);
 }
 function allowedFieldForms(unit){
  const u=typeof unit==="string"?{type:unit}:unit,t=spec(u);
  return t.horse?["wedge","line","column","loose"]:t.range?["loose","line","column","block"]:
   ["line","column","block",...(canUseShieldWall(u)?["shield"]:[]),...(["spear","pike"].includes(u.type)?["spears"]:[]),"loose"];
 }
 // Version 1 replays use the archived rules; read old forms without rewriting them.
 const strictShieldRules=s=>s.physicsVersion===2;
 const activeShieldWall=(u,strict)=>u.form==="shield"&&(!strict||canUseShieldWall(u));
 const forms={line:{name:"Линия",cols:20,gap:1.45},column:{name:"Колонна",cols:6,gap:1.35},block:{name:"Блок",cols:12,gap:1.15},shield:{name:"Стена щитов",cols:18,gap:1.06},spears:{name:"Стена копий",cols:16,gap:1.15},loose:{name:"Рассыпной",cols:14,gap:2.6},wedge:{name:"Клин",cols:12,gap:1.75}};
 function rng(seed){let n=2166136261;for(const c of String(seed)){n=Math.imul(n^c.charCodeAt(0),16777619)}return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}}
 function terrain(seed){const r=rng(seed),hills=Array.from({length:7},()=>({x:180+r()*1040,y:90+r()*720,r:100+r()*210,h:15+r()*42})),woods=Array.from({length:5},()=>({x:240+r()*920,y:85+r()*730,r:45+r()*58}));return {hills,woods,river:430+r()*420,phase:r()*6,ford:180+r()*540}}
 // Connected terrain on a 20 m heightfield; the carved channel has a continuous descending profile.
 const landscapes={plain:{name:"Равнина",relief:14,wet:.28,wood:.30},valley:{name:"Речная долина",relief:39,wet:.48,wood:.38},ridge:{name:"Горный рубеж",relief:66,wet:.18,wood:.46},marsh:{name:"Заболоченная низина",relief:9,wet:.8,wood:.24},"dry-plain":{name:"Сухая равнина",relief:10,wet:.14,wood:.08,dry:true},"dry-ridge":{name:"Холмистая суша",relief:42,wet:.19,wood:.22,dry:true},forest:{name:"Лесные проходы",relief:24,wet:.25,wood:.58,dry:true}};
 function interpGrid(t,x,y,field){let xx=clamp(x/t.cell,0,t.cols-1),yy=clamp(y/t.cell,0,t.rows-1),i=Math.min(t.cols-2,Math.floor(xx)),j=Math.min(t.rows-2,Math.floor(yy)),a=xx-i,b=yy-j,q=t[field],k=j*t.cols+i;return q[k]*(1-a)*(1-b)+q[k+1]*a*(1-b)+q[k+t.cols]*(1-a)*b+q[k+t.cols+1]*a*b}
 function riverX(t,y){if(!t.channel)return t.river+Math.sin(y/145+t.phase)*60;let q=clamp(y/t.cell,0,t.rows-1),i=Math.min(t.rows-2,Math.floor(q));return t.channel[i]+(t.channel[i+1]-t.channel[i])*(q-i)}
 function riverHeight(t,y){return t.channelBase+t.channelGrade*(H-clamp(y,0,H))}
 function landscape(seed,kind="valley"){kind=landscapes[kind]?kind:"valley";let cfg=landscapes[kind],r=rng(seed+"|"+kind),cell=20,cols=W/cell+1,rows=H/cell+1,phase=r()*6.28,base=(620+r()*160)*(W/1400),ford=(9+Math.floor(r()*25))*cell,channel=Array.from({length:rows},(_,i)=>base+55*Math.sin(i*.12+phase)+24*Math.sin(i*.27+phase*.7)),t={kind,cell,cols,rows,channel,channelBase:4,channelGrade:kind==="marsh"?.012:.035,ford,river:base,phase,height:[],moisture:[],canopy:[],road:[],roadMask:[],woods:[],hills:[],settlements:[],fields:[]};
 let f1=r()*6.28,f2=r()*6.28,f3=r()*6.28;if(cfg.dry)t.hasRiver=false;
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){let x=i*cell,y=j*cell,d=Math.abs(x-channel[j]),valley=cfg.dry?1:1-Math.exp(-d*d/(kind==="ridge"?170**2:240**2)),wave=.46+.25*Math.sin(x/168+y/310+f1)+.18*Math.sin(x/83-y/130+f2)+.11*Math.cos(x/48+y/65+f3),gullyZ=(y-170-Math.sin(x/160+f3)*70)/34,ridge=cfg.relief*valley*(.35+Math.max(0,wave)),gully=Math.exp(-gullyZ*gullyZ)*Math.min(13,cfg.relief*.19)*valley;
 t.height.push((cfg.dry?4:riverHeight(t,y))+ridge-gully);t.moisture.push(clamp(cfg.wet+(cfg.dry?0:.43*Math.exp(-d*d/12500))+.18*Math.sin(x/150-y/95+f2)-Math.max(0,ridge)*.008,0,1));let trees=clamp(.5+.24*Math.sin(x/120+y/170+f2)+.22*Math.sin(x/58-y/91+f1)-(cfg.dry?0:.35*Math.exp(-d*d/5000)),0,1);t.canopy.push(clamp((trees-(.74-cfg.wood))/.42,0,1));}
 const point=i=>({x:i%cols*cell,y:Math.floor(i/cols)*cell}),index=(x,y)=>clamp(Math.round(y/cell),0,rows-1)*cols+clamp(Math.round(x/cell),0,cols-1);
 function roadPath(start,end){let n=cols*rows,d=new Float64Array(n).fill(Infinity),prev=new Int32Array(n).fill(-1),done=new Uint8Array(n),heap=[];const push=v=>{heap.push(v);let i=heap.length-1;while(i){let p=(i-1)>>1;if(heap[p][0]<=v[0])break;heap[i]=heap[p];i=p;heap[i]=v}};const pop=()=>{let root=heap[0],last=heap.pop();if(heap.length){let i=0;heap[0]=last;while(true){let l=i*2+1,r=l+1;if(l>=heap.length)break;let k=r<heap.length&&heap[r][0]<heap[l][0]?r:l;if(heap[k][0]>=heap[i][0])break;[heap[k],heap[i]]=[heap[i],heap[k]];i=k}}return root};
 d[start]=0;push([0,start]);while(heap.length){let [,i]=pop();if(done[i])continue;done[i]=1;if(i===end)break;let p=point(i);for(let [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){let x=p.x+dx*cell,y=p.y+dy*cell;if(x<0||y<0||x>W||y>H)continue;let j=index(x,y),mx=(x+p.x)/2,my=(y+p.y)/2,water=!cfg.dry&&[{x,y},{x:mx,y:my}].some(q=>Math.abs(q.x-riverX(t,q.y))<18&&Math.abs(q.y-ford)>42);if(water||done[j])continue;let slope=Math.abs(t.height[i]-t.height[j])/cell,cost=Math.hypot(dx,dy)*(1+slope*7+t.moisture[j]*1.8+t.canopy[j]*.6),v=d[i]+cost;if(v<d[j]){d[j]=v;prev[j]=i;push([v,j])}}}let out=[];if(!Number.isFinite(d[end]))return out;for(let i=end;i!==-1;i=prev[i])out.push(point(i));return out.reverse()}
 let crossing=index(riverX(t,ford),ford);t.road=cfg.dry?roadPath(index(0,ford+80),index(W,ford-100)):roadPath(index(0,ford+80),crossing).concat(roadPath(crossing,index(W,ford-100)).slice(1));t.roadMask=Array(cols*rows).fill(0);for(let p of t.road)t.roadMask[index(p.x,p.y)]=1;
 for(let i of [Math.floor(t.road.length*.22),Math.floor(t.road.length*.77)]){let p=t.road[i];if(!p)continue;t.settlements.push({x:p.x,y:p.y,r:14});t.fields.push({x:clamp(p.x+30,30,W-30),y:clamp(p.y+35,30,H-30),w:54,h:34},{x:clamp(p.x-35,30,W-30),y:clamp(p.y-38,30,H-30),w:52,h:27})}return t}

 function sample(t,x,y){if(t.lab){let h=interpGrid(t,x,y,"height"),wet=clamp(interpGrid(t,x,y,"moisture")+(t.rain||0)*.15,0,1),canopy=interpGrid(t,x,y,"canopy"),road=interpGrid(t,x,y,"roadMask")>.48,water=interpGrid(t,x,y,"waterMask")>.48,ford=interpGrid(t,x,y,"crossingMask")>.48,village=interpGrid(t,x,y,"villageMask")>.48,stakes=interpGrid(t,x,y,"obstacleMask")>.48,wood=canopy>.61,marsh=wet>.72&&!water,move=water&&!ford?.16:ford?.76:stakes?.46:road?1.08:village?.68:marsh?.49:wood?.57:1;return {h,wet,canopy,water:water&&!ford,wood,marsh,stakes,road,village,move}}if(t.historical){let h=interpGrid(t,x,y,"height"),wet=interpGrid(t,x,y,"moisture"),canopy=interpGrid(t,x,y,"canopy"),d=t.hasRiver?Math.abs(x-riverX(t,y)):Infinity,ford=t.hasRiver&&Math.abs(y-t.ford)<(t.fordWidth??42),water=d<11&&!ford,wood=canopy>.61,marsh=wet>.72&&!water,stakes=t.stakes?.some(q=>Math.abs(x-q.x)<q.w/2&&Math.abs(y-q.y)<q.h/2)||false,move=water?.16:ford&&d<22?.76:stakes?.46:marsh?.49:wood?.57:1;return {h,wet,canopy,water,wood,marsh,stakes,road:false,village:false,move}}if(t.height){let d=t.hasRiver===false?Infinity:Math.abs(x-riverX(t,y)),ford=t.hasRiver!==false&&(t.roadCrossing?crossingAt(t,x,y):Math.abs(y-t.ford)<42),h=interpGrid(t,x,y,"height"),wet=interpGrid(t,x,y,"moisture"),canopy=interpGrid(t,x,y,"canopy"),channel=clamp(d/33,0,1);h=riverHeight(t,y)*(1-channel)+h*channel;let water=d<11&&!ford,wood=canopy>.61&&d>25,marsh=wet>.72&&d>11&&(t.hasRiver===false||d<170),road=interpGrid(t,x,y,"roadMask")>.48,village=t.settlements.some(p=>Math.hypot(p.x-x,p.y-y)<p.r);let house=croftBlocked(t,{x,y},{x,y}),move=house?0:water?.16:ford&&t.roadCrossing?.kind==="bridge"?1.08:ford&&d<22?.76:road?1.08:village?.68:marsh?.49:wood?.57:1;return {h,wood,water,wet,marsh,road,village,canopy,move,...(house?{house:true}:{})}}let h=0;for(const q of t.hills)h+=q.h*Math.exp(-((x-q.x)**2+(y-q.y)**2)/(q.r*q.r));let wood=t.woods.some(q=>Math.hypot(x-q.x,y-q.y)<q.r),water=Math.abs(x-riverX(t,y))<12&&Math.abs(y-t.ford)>44;return {h,wood,water,move:water?.16:wood?.56:Math.abs(x-riverX(t,y))<22?.72:1}}
 function lineOfSight(t,a,b,max=420){let d=dist(a,b);if(d>max)return false;if(d<12)return true;let x=sample(t,a.x,a.y),y=sample(t,b.x,b.y),h0=x.h+(spec(a)?.horse?2.7:1.8),h1=y.h+(spec(b)?.horse?2.7:1.8),steps=Math.ceil(d/12),forest=0;for(let i=1;i<steps;i++){let f=i/steps,q=sample(t,a.x+(b.x-a.x)*f,a.y+(b.y-a.y)*f),ray=h0+(h1-h0)*f;if(q.h>ray+.4)return false;if(q.wood){forest+=d/steps;if(forest>40)return false}}return true}
 function visibility(s,side){if(!s.fog)return s.units.filter(alive).map(u=>u.id);let own=s.units.filter(u=>u.side===side&&alive(u)),other=s.units.filter(u=>u.side!==side&&alive(u));return own.map(u=>u.id).concat(other.filter(v=>own.some(u=>!u.rout&&lineOfSight(s.terrain,u,v,spec(u).horse?460:350))).map(u=>u.id)).sort((a,b)=>a-b)}
 function refreshVisibility(s){if(!s.fog)return;s.vision=[visibility(s,0),visibility(s,1)];s.known??=[{},{}];for(let side=0;side<2;side++)for(let u of s.units){if(u.side===side)continue;if(s.vision[side].includes(u.id))s.known[side][u.id]={id:u.id,x:u.x,y:u.y,a:u.a,type:u.type,profile:u.profile??null,side:u.side,time:s.time}}s.visionTime=s.time}
 function visible(s,side,u){return !s.fog||u.side===side||!!s.vision?.[side]?.includes(u.id)}
 function dims(u){const deck=deckGeometry(u);if(deck)return deck;if(u.geometry)return u.geometry;const t=spec(u),f=forms[u.form];if(t.mount){let teams=Math.max(1,Math.ceil(u.n/t.crew)),gap=t.teamGap,cols=clamp(u.cols||4,1,teams);return {w:cols*gap,d:Math.ceil(teams/cols)*t.depthGap,cols,gap}}const gap=f.gap*(t.horse?1.75:1),cols=clamp(u.cols||f.cols,3,Math.max(3,Math.ceil(u.n)));return {w:Math.max(gap,cols*gap),d:Math.max(gap,Math.ceil(u.n/cols)*gap*(t.horse?1.5:1)),cols,gap}}
 function unit(type,side,i,x,y){const t=types[type],form=t.horse?"wedge":t.range?"loose":type==="pike"?"spears":"line";return {id:side*100+i,side,type,x,y,a:side?Math.PI:0,form,cols:forms[form].cols,n:t.n,initial:t.n,morale:t.morale,cohesion:100,fatigue:0,ammo:t.ammo||0,v:0,shot:0,rout:false,escaped:false,recovered:0,order:{kind:"hold",path:[]},last:"",contact:0}}
 // Terrain terms shared by actual locomotion and the route overlay.
 function movementTerrain(terrain,point,heading,t,land=sample(terrain,point.x,point.y)){
  const slope=sample(terrain,point.x+Math.cos(heading)*12,point.y+Math.sin(heading)*12).h-land.h;
  let surface=land.stakes&&t.horse?.12:land.marsh&&t.horse?.72:land.wood&&t.horse&&terrain.height?.length?.77:1;
  if(t.mount==="chariot")surface*=land.wood||land.marsh||land.water?.12:Math.max(.15,1-Math.abs(slope)*.12);
  if(t.mount==="elephant")surface*=land.wood||land.marsh?.48:1;
  return {land,slope,surface,grade:clamp(1-slope*.055,.5,1.15)}
 }
 function create(seed,roster,enemy,style="adaptive",arch="legacy"){const t=arch==="legacy"?terrain(seed):landscape(seed,arch);function deploy(list,side){let arr=[...list,"guard"];return arr.map((type,i)=>{let row=Math.floor(i/8),col=i%8,count=Math.min(8,arr.length-row*8);return unit(type,side,i,(side?W-380:380)+(side?1:-1)*row*90,450+(col-(count-1)/2)*82)})}return {seed,terrain:t,physicsVersion:2,...(W===1400&&H===900?{}:{bounds:{width:W,height:H}}),units:[...deploy(roster,0),...deploy(enemy,1)],round:1,time:0,events:[],shots:[],style,result:null,control:[0,0]}}
 function alive(u){return u.n>=1&&!u.escaped}
 function power(s,side){return s.units.filter(u=>u.side===side&&alive(u)&&!u.rout).reduce((a,u)=>a+u.n*(.35+.65*u.morale/100)*(.45+.55*u.cohesion/100),0)}
 function total(s,side){return s.units.filter(u=>u.side===side&&!u.pendingArrival).reduce((a,u)=>a+u.initial,0)}
 function emit(s,u,text){s.events.push({round:s.round,time:Math.round(s.time),side:u.side,id:u.id,text,...(s.fog?{seen:[visible(s,0,u),visible(s,1,u)]}:{}),...(s.commandHierarchy?{hqSeen:hqObserves(api,s,u)}:{})});if(s.events.length>400){const i=s.events.findIndex(e=>e.text==="Вступил в рукопашную");s.events.splice(i<0?0:i,1)}}
 // Decisions use only current, executed physical state; pending player orders are never inspected.
 function ai(s,side){
 const own=s.units.filter(u=>u.side===side&&alive(u)&&!u.rout).sort((a,b)=>a.id-b.id),foes=s.units.filter(u=>u.side!==side&&alive(u)&&!u.rout&&visible(s,side,u)).sort((a,b)=>a.id-b.id),orders={};if(!own.length)return orders;if(!foes.length){let front=side?-1:1;for(let u of own){let known=Object.values(s.known?.[side]||{}).sort((a,b)=>dist(a,u)-dist(b,u)||a.id-b.id)[0];orders[u.id]=u.type==="guard"?{kind:"hold",path:[]}:{kind:"advance",path:[{x:clamp(known?.x??u.x+front*100,20,W-20),y:known?.y??u.y}]}}return orders}
 const front=side?-1:1,style=s.styleBySide?.[side]||s.style,foot=own.filter(u=>!spec(u).horse&&!spec(u).range),line=foot.slice().sort((a,b)=>front*(a.y-b.y)||a.id-b.id),enemyLine=foes.filter(u=>!spec(u).range).sort((a,b)=>front*(a.y-b.y)||a.id-b.id);
 const strength=u=>u.n*(.3+.7*u.cohesion/100)*(.3+.7*u.morale/100)*(1-u.fatigue/160);
 const local=(u,list,r)=>list.reduce((n,v)=>n+(dist(u,v)<r?strength(v)*(1-dist(u,v)/r*.6):0),0);
 const center=list=>({x:list.reduce((n,u)=>n+u.x,0)/list.length,y:list.reduce((n,u)=>n+u.y,0)/list.length});
 const home=center(foot.length?foot:own),enemy=center(foes),nearby=foes.some(u=>dist(u,home)<150);
 const weak=foot.filter(u=>u.morale<43||u.cohesion<42||u.fatigue>72).sort((a,b)=>strength(a)-strength(b)||a.id-b.id)[0];
 const candidates=foot.filter(u=>u!==weak&&!u.contact&&u.cohesion>65&&u.fatigue<50);
 const reserve=candidates.sort((a,b)=>front*(a.x-b.x)||b.morale-a.morale||a.id-b.id)[0];
 // A fresh reserve protects a threatened part of the front, rather than blindly attacking.
 const threatened=foot.filter(u=>u!==reserve&&u.contact&&local(u,foes,95)>local(u,own,95)*1.2).sort((a,b)=>strength(a)-strength(b)||a.id-b.id)[0];
 const memory=s.aiIntent?.[side];let wing=memory?.wing??(Math.abs(enemy.y-home.y)<1e-8?front:enemy.y<home.y?1:-1);
 if(!memory||s.round-memory.round>=4){let hi={x:enemy.x,y:clamp(enemy.y+100,30,H-30)},lo={x:enemy.x,y:clamp(enemy.y-100,30,H-30)};let h=local(hi,foes,140),l=local(lo,foes,140);wing=Math.abs(h-l)<1e-8?front:h<l?1:-1;}
 // Persistent intent is stored by resolve after both decisions, not mutated in this function.
 const ratio=local(home,own,230)/Math.max(1,local(home,foes,230)),posture=ratio<.65&&nearby?"withdraw":style==="defensive"&&(!nearby||ratio<1.4)?"hold":style==="aggressive"?"assault":"maneuver";
 const retreatPoint=u=>{let candidates=[-45*front,0,45*front].map(dy=>({x:clamp(u.x-front*65,30,W-30),y:clamp(u.y+dy,30,H-30)}));return candidates.sort((a,b)=>local(a,foes,110)-local(b,foes,110)+100*(sample(s.terrain,b.x,b.y).move-sample(s.terrain,a.x,a.y).move)||Math.abs(a.y-u.y)-Math.abs(b.y-u.y))[0]};
 for(const u of own){const t=spec(u),near=foes.slice().sort((a,b)=>dist(a,u)-dist(b,u)||a.id-b.id)[0],d=dist(u,near),localRatio=local(u,own,100)/Math.max(1,local(u,foes,100));let kind="advance",path=[],target=near.id,a=angle(u,near),group;
 const rearThreat=foes.some(v=>dist(u,v)<85&&front*(v.x-u.x)<-15);
 const pursuit=((near.motionX||0)*(near.x-u.x)+(near.motionY||0)*(near.y-u.y))/Math.max(1,d)>.35; // observed motion/facing only
 if(u.type==="guard"){kind=d<75?"retreat":"hold";if(kind==="retreat")path=[retreatPoint(u)];else if(dist(u,home)>95){kind="move";path=[{x:clamp(home.x-front*55,25,W-25),y:home.y}]}}
 else if(u===weak&&d<120||posture==="withdraw"&&localRatio<.8){kind="retreat";path=[retreatPoint(u)]}
 else if(u.fatigue>72&&d>75||u.cohesion<40&&d>90){kind="rally"}
 else if(u===reserve&&(weak||threatened)&&nearby){let v=weak||threatened;kind="move";path=[{x:clamp(v.x-front*20,25,W-25),y:clamp(v.y+(Math.abs(v.y-home.y)<1e-8?20*front:v.y<home.y?-20:20),25,H-25)},{x:v.x,y:v.y}];a=v.a}
 else if(t.range&&u.ammo>0){kind="shoot";if(d<Math.min(65,t.range*.45)){kind="retreat";path=[retreatPoint(u)]}else if(d>t.range*.9){kind="advance";path=[{x:near.x-front*t.range*.76,y:near.y}]}}
 else if(rearThreat){kind="brace";let threat=foes.filter(v=>dist(u,v)<85&&front*(v.x-u.x)<-15).sort((v,b)=>dist(u,v)-dist(u,b)||v.id-b.id)[0];a=angle(u,threat)}
 else if(u===reserve&&style!=="aggressive"&&!threatened&&(!nearby||ratio>1)){kind="hold"}
 else if(pursuit&&d<95&&localRatio>(style==="aggressive"?.75:style==="defensive"?2:1.3)&&u.cohesion>65&&u.fatigue<65&&(t.horse||style==="aggressive")){kind="pursue"}
 else if(posture==="hold"){kind="brace"}
 else if(t.horse){kind=d<55?"charge":"move";if(kind==="move"){let yy=clamp(enemy.y+wing*(Math.max(70,Math.abs(u.y-home.y))+45),35,H-35);path=[{x:clamp(near.x-front*30,25,W-25),y:yy},{x:clamp(near.x+front*20,25,W-25),y:yy}];}else path=[]}
 else{let assigned=enemyLine[Math.min(enemyLine.length-1,Math.floor(line.indexOf(u)*enemyLine.length/Math.max(1,line.length)))]||near;target=assigned.id;kind=dist(u,assigned)<85?"attack":"advance";path=kind==="advance"?[{x:assigned.x-front*22,y:u.y*.35+assigned.y*.65}]:[];if(kind==="advance")group="ai-line-"+side;}
 orders[u.id]={kind,path,target,group,a,...(u===reserve&&(weak||threatened)&&kind==="move"?{nav:true}:{})};
 }
 Object.defineProperty(orders,"intent",{value:{round:memory&&s.round-memory.round<4?memory.round:s.round,wing,posture,ratio},enumerable:false});return orders
 }
 // Preserve echelon offsets in the moving tangent frame instead of translating parallel paths.
 function groupPaths(units,points){if(!units.length||!points.length)return {};const anchor=units[0],first=angle(anchor,points[0]),base=dist(anchor,points[0])<3?anchor.a:first;
 const out={};for(const u of units){let dx=u.x-anchor.x,dy=u.y-anchor.y;out[u.id]=points.map((p,i)=>{const prev=i?points[i-1]:anchor,next=points[i+1];let heading=dist(prev,p)>2?angle(prev,p):base;if(next&&dist(p,next)>2)heading+=wrap(angle(p,next)-heading)*.5;let rot=wrap(heading-base);return {x:clamp(p.x+dx*Math.cos(rot)-dy*Math.sin(rot),10,W-10),y:clamp(p.y+dx*Math.sin(rot)+dy*Math.cos(rot),10,H-10)}})}return out}
 function activate(s,u,stage){
 const o=copy(stage);if(strictShieldRules(s)&&o.form==="shield"&&!canUseShieldWall(u)){delete o.form;delete o.cols}if((u.order?.intentVersion===2||o.intentVersion===2)&&u.order?.firePolicyVersion===1&&o.firePolicyVersion===undefined&&o.kind!=="cease"){o.firePolicyVersion=1;o.fireAllowed=u.order.fireAllowed!==false}delete o.when;delete o.seconds;delete o.stages;
 u.order={...o,path:Array.isArray(o.path)?o.path:[]};if(["passage","gap","allyWeak"].includes(stage.when)&&o.kind==="move")u.order.nav=true;u.stageTime=s.time;u.stageStart={x:u.x,y:u.y};u.stageIndex=(u.stageIndex??-1)+1;delete u.march;delete u.navResult;u.navTime=s.time;u.stageHadContact=false;u.waypoint=0;u.legStart={x:u.x,y:u.y};u.delay="";
 if(s.marchAssist===1&&u.side===0&&(o.form&&forms[o.form]||o.cols)){
  const form=o.form&&forms[o.form]?o.form:u.nextForm??u.form;
  const cols=o.cols?clamp(Math.round(o.cols),4,28):form===u.form?u.cols:forms[form].cols;
  if(form===u.form&&cols===u.cols){
   delete u.nextForm;delete u.nextCols;u.reshape=0;
  }else if(form!==(u.nextForm??u.form)||cols!==(u.nextCols??u.cols)){
   if(form!==u.form)u.nextForm=form;else delete u.nextForm;
   u.nextCols=cols;
   u.reshape=form===u.form?4:6+(100-u.cohesion)/18;
  }
  return;
 }
 if(o.form&&forms[o.form]&&o.form!==u.form){u.nextForm=o.form;u.reshape=6+(100-u.cohesion)/18}
 if(o.cols&&o.cols!==u.cols){u.nextCols=clamp(Math.round(o.cols),4,28);u.reshape=Math.max(u.reshape||0,4)}
 }
 function condition(s,u,old,stage){
 const a=old.find(v=>v.id===u.id),w=stage.when||"complete",elapsed=s.time-(u.stageTime??s.time);if(w==="passage")return passage(a,stage.path?.[0],old);if(w==="isolated")return (a.link?.isolation||0)>=clamp((Number(stage.seconds)||60)/100,.1,.95);if(w==="formed")return !a.reshape&&a.cohesion>=clamp(Number(stage.seconds)||70,30,100);if(w==="gap"){let p=stage.path?.[0];return !!p&&dist(a,p)<180&&passage(a,p,old)&&old.some(v=>v.side!==a.side&&(v.rout||v.cohesion<40)&&dist(v,p)<55)}
 if(w==="time")return elapsed>=clamp(Number(stage.seconds)||10,1,180);
 if(w==="contact")return a.contact>0;
 if(w==="clear")return a.stageHadContact&&a.contact===0&&elapsed>=2;
 if(w==="morale")return a.morale<=clamp(Number(stage.seconds)||45,10,90);if(w==="fatigue")return a.fatigue>=clamp(Number(stage.seconds)||65,10,95);if(w==="allyWeak")return old.some(v=>v.side===a.side&&v.id!==a.id&&v.type!=="guard"&&dist(a,v)<95&&(!alive(v)||v.rout||v.cohesion<clamp(Number(stage.seconds)||40,10,90)||v.fatigue>75));if(w==="targetBroken"){let v=old.find(v=>v.id===a.order.target);return a.order.target!==undefined&&(!s.fog&&!v||!!v&&(!alive(v)||v.rout||v.cohesion<20))}
 if(w==="enemyNear")return old.some(v=>v.side!==a.side&&!v.rout&&alive(v)&&dist(a,v)<=clamp(Number(stage.seconds)||70,15,300));
 if(w==="groupReady")return !!a.order.group&&old.filter(v=>v.side===a.side&&v.order.group===a.order.group&&alive(v)&&!v.rout).every(v=>!v.order.path.length&&!v.reshape&&v.v<.7);
 if(w==="complete"&&a.order.intentVersion===2&&a.order.target!==undefined&&["attack","charge","advance","pursue","shoot"].includes(a.order.kind)){const v=old.find(q=>q.id===a.order.target);if(!v)return !s.fog;if(!alive(v)||v.rout&&(a.order.kind==="shoot"||a.order.allowPursuit!==true))return true;return a.order.kind==="shoot"&&!a.reshape&&dist(a,v)<=spec(a).range*.90;}
 return a.order.path.length===0&&!["attack","charge","pursue"].includes(a.order.kind)&&!a.reshape;
 }
 function prepare(s,orders){if(orders.__historical)enqueueCommand(api,s,orders.__historical);if(orders.__enemyHistorical&&s.enemyHierarchy)withHierarchy(s,s.enemyHierarchy,()=>enqueueCommand(api,s,orders.__enemyHistorical));for(const u of s.units){const o=orders[u.id];if(o&&!u.rout&&alive(u)){u.program=Array.isArray(o.stages)?copy(o.stages).slice(0,s.lab?24:12):[];u.stageIndex=-1;activate(s,u,o)}}}
 // Separating-axis overlap of two physical oriented footprints, smallest separation axis.
 function overlap(a,b,reach=0){const A=dims(a),B=dims(b),axisKey=v=>{let q=((v%Math.PI)+Math.PI)%Math.PI;return q>Math.PI-1e-9?0:q},axes=[a.a,a.a+Math.PI/2,b.a,b.a+Math.PI/2].map(axisKey).sort((a,b)=>a-b);let min=Infinity,axis=0;for(const v of axes){const p=Math.abs((b.x-a.x)*Math.cos(v)+(b.y-a.y)*Math.sin(v)),ra=A.d/2*Math.abs(Math.cos(a.a-v))+A.w/2*Math.abs(Math.sin(a.a-v)),rb=B.d/2*Math.abs(Math.cos(b.a-v))+B.w/2*Math.abs(Math.sin(b.a-v)),o=ra+rb-p;if(o<=-reach+1e-8)return null;if(o<min-1e-8){min=o;axis=v}}let sign=((b.x-a.x)*Math.cos(axis)+(b.y-a.y)*Math.sin(axis))>=0?1:-1;return {depth:min,x:Math.cos(axis)*sign,y:Math.sin(axis)*sign}}
 function projection(u,x,y){const g=dims(u),f=Math.cos(u.a)*x+Math.sin(u.a)*y,l=-Math.sin(u.a)*x+Math.cos(u.a)*y;return {mid:u.x*x+u.y*y,r:Math.abs(f)*g.d/2+Math.abs(l)*g.w/2}}
 function frontage(a,b,hit){let p=projection(a,-hit.y,hit.x),q=projection(b,-hit.y,hit.x);return Math.max(0,Math.min(p.mid+p.r,q.mid+q.r)-Math.max(p.mid-p.r,q.mid-q.r))}
 function weight(u,nx,ny,strict){const t=spec(u),g=dims(u),alignment=Math.abs(Math.cos(u.a)*nx+Math.sin(u.a)*ny),braced=(u.order.kind==="brace"||u.form==="spears"||activeShieldWall(u,strict))&&alignment>.75;return Math.max(1,u.n*(t.bodyMass??(t.horse?2.2:1))*(.3+.7*u.cohesion/100)*(1-u.fatigue/180)*(braced?1.7:1)*(1+Math.min(g.d/g.gap,12)*.035))}
 // Three independently stressed strips; the outer rectangle remains a conservative collision envelope.
 function stripCount(u){return clamp(Math.round(dims(u).cols/7),2,5)}
 function sectors(u){const count=stripCount(u);if(u.sectors?.length===count)return u.sectors;let prev=u.sectors||[];return Array.from({length:count},(_,i)=>{let q=prev[Math.min(prev.length-1,Math.floor((i+.5)*prev.length/count))];return {share:1/count,cohesion:q?.cohesion??u.cohesion,bend:q?.bend??0,pressure:0,contact:0}})}
 function bodies(u){let g=dims(u),ss=sectors(u),n=ss.length;return ss.map((q,i)=>{let lateral=(i+.5-n/2)*g.w/n,bend=clamp(q.bend||0,0,g.d*.45),w=g.w/n*clamp(.58+.42*q.share*n,.55,1),d=g.d*clamp(q.share*n,.45,1.25),a=u.a,fx=Math.cos(a),fy=Math.sin(a);return {index:i,x:u.x-lateral*fy-bend*fx,y:u.y+lateral*fx-bend*fy,a,n:u.n*q.share,cohesion:q.cohesion,density:u.n*q.share/Math.max(1,w*d),geometry:{w,d,gap:g.gap,cols:g.cols/n},links:[i-1,i+1].filter(k=>k>=0&&k<n)}})}
 // Broad envelope rejects distant candidates; actual contact is the union of strip intersections.
 function sectorContact(a,b,reach=0,aa=bodies(a),bb=bodies(b)){let broad=overlap(a,b,reach+Math.max(dims(a).d,dims(b).d)*.55);if(!broad)return null;let normal=overlap(a,b,reach)||broad,parts=[],deep=-Infinity,span=0,ma=Array(aa.length).fill(0),mb=Array(bb.length).fill(0);
 for(const x of aa)for(const y of bb){let hit=overlap(x,y,reach);if(!hit)continue;let width=frontage(x,y,normal);if(width<.025)continue;let ax=projection(x,normal.x,normal.y),by=projection(y,normal.x,normal.y),depth=Math.min(ax.mid+ax.r,by.mid+by.r)-Math.max(ax.mid-ax.r,by.mid-by.r);deep=Math.max(deep,depth);span+=width;ma[x.index]+=width;mb[y.index]+=width;parts.push([x.index,y.index,width]);}
 if(!parts.length)return null;let limit=frontage(a,b,normal),actual=Math.min(span,Math.max(limit,.1));return {x:normal.x,y:normal.y,depth:deep,span:actual,mixA:ma.map(v=>v/span),mixB:mb.map(v=>v/span),parts};}

 function sectorMix(u,v){let g=dims(u),q=(-Math.sin(u.a)*(v.x-u.x)+Math.cos(u.a)*(v.y-u.y))/g.w+.5;
 let strips=stripCount(u),x=clamp(q*strips-.5,0,strips-1),i=Math.floor(x),t=x-i;return Array.from({length:strips},(_,k)=>k===i?1-t:k===i+1?t:0)}
 function connectivity(u,list){let friends=0,left=0,right=0,rear=0,flank=0,backThreat=0,congestion=0;
 const g=dims(u),fx=Math.cos(u.a),fy=Math.sin(u.a);for(const v of list){if(v.id===u.id||!alive(v))continue;let dx=v.x-u.x,dy=v.y-u.y,d=Math.hypot(dx,dy);if(d>105)continue;let f=(dx*fx+dy*fy),l=(-dx*fy+dy*fx),w=1-d/105;if(v.side===u.side){if(v.rout)continue;let q=w*v.cohesion/100;friends+=q;if(l< -g.w*.35)left+=q;if(l>g.w*.35)right+=q;if(f< -g.d*.4&&Math.abs(l)<g.w*.65){rear+=q;if(d<g.d*.5+dims(v).d*.5+8)congestion+=q}}else if(!v.rout){let q=w*v.cohesion/100;if(Math.abs(l)>Math.abs(f)*.7)flank+=q;if(f< -g.d*.35)backThreat+=q}}
 return {support:clamp(friends/2,0,1),left:clamp(left,0,1),right:clamp(right,0,1),rear:clamp(rear,0,1),flank:clamp(flank,0,2),blocked:clamp(backThreat+congestion*.45,0,1),isolation:clamp((flank+backThreat*.8)*(1-Math.min(1,friends*.65)),0,1),congestion:clamp(congestion,0,1)}}
 function spatial(list,size=128){let bins=new Map();for(const u of list){let key=Math.floor(u.x/size)+":"+Math.floor(u.y/size);if(!bins.has(key))bins.set(key,[]);bins.get(key).push(u)}return (u,r)=>{let out=[];for(let y=Math.floor((u.y-r)/size);y<=Math.floor((u.y+r)/size);y++)for(let x=Math.floor((u.x-r)/size);x<=Math.floor((u.x+r)/size);x++)out.push(...(bins.get(x+":"+y)||[]));return out.sort((a,b)=>a.id-b.id)}}
 function corridor(u,p,list,forecast=0){if(!p)return false;let d=dist(u,p),heading=angle(u,p),length=Math.min(d,42),fx=Math.cos(heading),fy=Math.sin(heading),g=dims(u);for(let m=Math.min(3,length);m<=length+.001;m+=Math.max(3,Math.min(9,g.d*.5))){let probe={...u,x:u.x+fx*m,y:u.y+fy*m,a:heading};for(const v of list){if(v.id===u.id||!alive(v)||dist(probe,v)>100)continue;let q=forecast&&v.side===u.side?{...v,x:v.x+(v.motionX||0)*forecast,y:v.y+(v.motionY||0)*forecast}:v;if(sectorContact(probe,q)?.depth>.2)return false}}return true}
 function passage(u,p,list){return !!p&&corridor(u,p,list)}
 function navigate(u,p,list,terrain){if(corridor(u,p,list))return {point:p,status:"free"};if(corridor(u,p,list,4))return {point:null,status:"wait"};let a=angle(u,p),g=dims(u),stride=Math.min(38,Math.max(16,dist(u,p))),options=[.55,-.55,1.05,-1.05].map(k=>({x:clamp(u.x+Math.cos(a+k)*stride,12,W-12),y:clamp(u.y+Math.sin(a+k)*stride,12,H-12)})).filter(q=>corridor(u,q,list)&&sample(terrain,q.x,q.y).move>.35);return options.length?{point:options.sort((a,b)=>Math.abs(dist(a,p)-dist(b,p))<1e-7?0:dist(a,p)-dist(b,p))[0],status:"detour"}:{point:null,status:"blocked"}}
 function control(s){let totals=[0,0],contested=0;for(let y=50;y<H;y+=100)for(let x=50;x<W;x+=100){let influence=[0,0];for(const u of s.units){if(!alive(u)||u.rout)continue;let d=Math.hypot(u.x-x,u.y-y);if(d<180)influence[u.side]+=u.n*u.cohesion/100*(1-d/180)}if(Math.max(...influence)<1)continue;if(Math.abs(influence[0]-influence[1])<Math.max(...influence)*.18)contested++;else totals[influence[0]>influence[1]?0:1]++}return {tiles:totals,contested,area:totals.map(n=>n*10000)}}

 function tally(u,k,v){u.causes??={};u.causes[k]=(u.causes[k]||0)+v}
 // Custom-only operation completion. Physical engine, time step and readiness thresholds are unchanged.
 function withdrawalShare(s){let own=s.units.filter(u=>u.side===0&&u.type!=="guard"),n=own.reduce((a,u)=>a+u.initial,0),qualified=s.custom?.config?.campaignRules==="mission-v2",eligible=s.missionProgress?.eligible||[];return own.filter(u=>alive(u)&&!u.rout&&u.x<=W*.25&&u.cohesion>=40&&(!qualified||eligible.includes(u.id))).reduce((a,u)=>a+u.n,0)/Math.max(1,n)}
 function missionResult(s){let o=s.objective,progress=s.missionProgress??={held:0,opposed:false};if(o.mission==="withdrawal"&&s.custom?.config?.campaignRules==="mission-v2"&&!progress.eligible)progress.eligible=s.units.filter(u=>u.side===0&&u.type!=="guard"&&u.x>W*.25+10).map(u=>u.id);if(s.time<30)return false;
 if(o.mission==="withdrawal"){let safe=withdrawalShare(s);progress.safe=safe;let threatened=s.units.some(u=>u.side===1&&alive(u)&&!u.rout&&u.x<W*.29);progress.held=safe>=.65&&!threatened&&power(s,0)/Math.max(1,total(s,0))>=.5?progress.held+DT:0;if(s.time>=120&&progress.held>=60){s.result="win";s.resultReason="operation-withdrawal";s.objectiveResult={score:1,safe,zones:[]};return true}return false}
 let detail=historicalScore(api,s),z=detail.zones[0];if(!z)return false;
 if(s.units.some(u=>u.side===1&&alive(u)&&!u.rout&&dist(u,z)<z.r*1.5))progress.opposed=true;
 const inside=s.units.filter(u=>u.side===0&&u.type!=="guard"&&alive(u)&&!u.rout&&dist(u,z)<z.r*.5);
 const formed=inside.filter(u=>u.cohesion>=40);
 const bank=!o.requireFarBank||formed.some(u=>u.x>riverX(s.terrain,u.y)&&interpGrid(s.terrain,u.x,u.y,"waterMask")<=.48);
 const blocked=!inside.length?"core":!formed.length?"cohesion":!bank?"bank":
  z.control!==1?"control":!progress.opposed?"opposition":null;
 if(blocked&&progress.held>0)progress.reset={time:s.time,seconds:progress.held,reason:blocked};
 progress.blocked=blocked;
 progress.held=blocked?0:progress.held+DT;
 if(progress.held>=90){s.result="win";s.resultReason="operation-secured";s.objectiveResult=detail;return true}return false}
 function advanceScenarioEvents(s,onArrival){if(s.lab?.events?.length)applyLabEvents(api,s,emit,onArrival);if(s.commandHierarchy)tickCommand(api,s,orders=>prepare(s,orders));if(s.enemyHierarchy)withHierarchy(s,s.enemyHierarchy,()=>tickCommand(api,s,orders=>prepare(s,orders)));}
 function step(s){if(s.result)return;const dynamic=s.physicsVersion===2,strict=strictShieldRules(s);s.time+=DT;advanceScenarioEvents(s);if(s.fog&&(!s.vision||s.time-(s.visionTime??-1)>=1))refreshVisibility(s);s.shots=s.shots.filter(q=>s.time-q.time<1.7);const us=s.units.filter(alive).sort((a,b)=>a.id-b.id),old=us.map(copy),map=new Map(old.map(u=>[u.id,u])),delta=new Map(us.map(u=>[u.id,{n:0,m:0,c:0,f:0,dx:0,dy:0,contact:0,effort:0,walk:0,intensity:0,shock:0}]));const nearbyOld=spatial(old),network=new Map(old.map(u=>[u.id,connectivity(u,nearbyOld(u,105).filter(v=>visible(s,u.side,v)))]));const ready=us.filter(u=>!u.rout&&u.program?.length&&condition(s,u,s.fog?old.filter(v=>visible(s,u.side,v)):old,u.program[0]));for(const u of ready){activate(s,u,u.program.shift());emit(s,u,"Следующий этап: "+u.order.kind)}
 const groups=new Map();for(const u of us){if(u.order.group&&!u.rout&&u.order.path.length){const key=u.side+":"+u.order.group+":"+(u.stageIndex??0),p=u.order.path[0],origin=u.legStart||u.stageStart||u,len=Math.max(3,dist(origin,p)),remain=dist(u,p),land=sample(s.terrain,u.x,u.y),t=spec(u),speed=t.speed*land.move*(1-u.fatigue/150)*(u.reshape>0?.4:1)*(u.contact?.5:1);
 let g=groups.get(key)||{min:Infinity,progress:Infinity,rate:Infinity};g.min=Math.min(g.min,u.waypoint||0);g.progress=Math.min(g.progress,1-remain/len);g.rate=Math.min(g.rate,speed/len);groups.set(key,g)}}
 for(const u of us){const a=map.get(u.id),t=spec(u),o=u.order,land=sample(s.terrain,a.x,a.y),d=delta.get(u.id);if(u.reshape>0){u.reshape-=DT;d.c-=DT*1.5;if(dynamic)d.effort+=DT*.065;if(u.reshape<=0){if(u.nextForm&&(!strict||u.nextForm!=="shield"||canUseShieldWall(u))){u.form=u.nextForm;u.cols=forms[u.form].cols}if(u.nextCols)u.cols=u.nextCols;delete u.nextForm;delete u.nextCols}}const actual=map.get(o.target),target=actual&&visible(s,u.side,actual)?actual:s.fog&&s.known?.[u.side]?.[o.target]?{...s.known[u.side][o.target],n:1,escaped:false}:undefined;let p=o.path[0],intentShot=(o.intentVersion===1||o.intentVersion===2)&&o.kind==="shoot"&&t.range>0,visibleTarget=intentShot&&actual&&visible(s,u.side,actual)&&alive(actual)&&!actual.rout?actual:null,moving=["move","run","advance","attack","charge","retreat","pursue"].includes(o.kind)||(intentShot&&!!p),back=o.kind==="retreat";if(o.intentVersion===1&&intentShot&&visibleTarget&&dist(a,visibleTarget)<=t.range*.88){o.path=[];p=null;moving=false}if(o.intentVersion===1&&o.kind!=="pursue"&&target?.rout){o.path=[];p=null;moving=false}
 const tracked=o.intentVersion===2&&o.target!==undefined&&["attack","charge","advance","pursue","shoot"].includes(o.kind);
 if(tracked&&!u.rout){const seen=actual&&actual.side!==u.side&&visible(s,u.side,actual)&&alive(actual)?actual:null;o.path=[];p=null;moving=false;
  if(seen&&intentShot&&!seen.rout&&a.ammo>0&&!a.contact){const range=t.range,distance=dist(a,seen),origin=u.stageStart||a,limit=Number.isFinite(o.approachLimit)?Math.max(0,o.approachLimit):0;
   if(distance>range*.90&&dist(a,origin)<limit){const desired={x:seen.x+(a.x-seen.x)*range*.82/distance,y:seen.y+(a.y-seen.y)*range*.82/distance};const span=dist(origin,desired);p=span>limit?{x:origin.x+(desired.x-origin.x)*limit/span,y:origin.y+(desired.y-origin.y)*limit/span}:desired;if(dist(a,p)>2&&dist(p,seen)<distance-1)moving=true;else p=null;}
  }else if(seen&&!intentShot&&(!seen.rout||o.allowPursuit===true)){p=seen;moving=true;}
 }
 if(u.rout){p={x:u.side?W+50:-50,y:u.y};moving=true;back=false}
 else if(!tracked&&(o.kind==="attack"||o.kind==="charge"||o.kind==="pursue")&&target&&alive(target)&&(o.intentVersion!==1||o.kind==="pursue"||!target.rout)&&(!p||dist(a,p)<6))p=target;
 if(!tracked&&p&&dist(a,p)<3&&!u.rout){if(o.path.length){o.path.shift();u.waypoint=(u.waypoint||0)+1;u.legStart={x:a.x,y:a.y}}p=o.path[0]||((["attack","charge","pursue"].includes(o.kind)&&target&&alive(target)&&(o.intentVersion!==1||o.kind==="pursue"||!target.rout))?target:null)}
 const b=s.terrain.roadCrossing;
 let crossing=planDeck(s.terrain,a,u.bridgeMotion,o,p,t,W);
 if(crossing&&crossing.phase==="approach"&&Math.hypot(a.x-crossing.near,a.y-b.y)<1.7){
  // Align and narrow before reaching the deck, keeping the formation nose
  // west/east of water. Existing collision still acts on the smaller body.
  crossing={...crossing,phase:"cross"};
  if(Math.abs(a.y-b.y)>.2||Math.abs(wrap((crossing.dir===1?0:Math.PI)-a.a))>.235){
   crossing.phase="align";
  }
 }
 if(crossing?.phase==="cross"&&(a.x-crossing.far)*crossing.dir>=-.25)crossing=null;
 if(crossing)u.bridgeMotion=crossing;else delete u.bridgeMotion;
 const deckActive=crossing?.phase==="cross";
 if(crossing?.phase==="approach")p={x:crossing.near,y:b.y};
 if(crossing?.phase==="align"){p={x:crossing.near+crossing.dir*2.9,y:b.y};}
 if(deckActive){p={x:crossing.far,y:b.y};moving=["move","run","advance"].includes(o.kind)&&!u.rout&&!a.contact}
 if(moving&&p&&o.nav&&!deckActive&&!u.rout&&!back&&!a.contact){if(!u.navResult||s.time-(u.navTime||0)>=1){u.navResult=navigate(a,p,nearbyOld(a,115).filter(v=>visible(s,u.side,v)),s.terrain);u.navTime=s.time}u.navStatus=u.navResult.status;if(u.navResult.point)p=u.navResult.point;else{moving=false;tally(u,"routeWait",DT)}}else u.navStatus="";if(moving&&p&&s.terrain.crofts&&!crossing){p=croftDetour(s.terrain,a,p);if(!p)moving=false;}if(moving&&p){let desired=angle(a,p)+(back?Math.PI:0),err=wrap(desired-a.a),turn=(t.turnRate??(t.horse?.44:.65))*(a.cohesion/100*.6+.4);u.a=a.a+clamp(err,-turn*DT,turn*DT);const k=o.kind==="charge"?1.45:o.kind==="run"?1.22:back?.55:o.kind==="advance"?.78:1;const {slope,surface,grade}=movementTerrain(s.terrain,a,u.a,t,land);let speed=t.speed*k*land.move*surface*grade*(1-a.fatigue/150)*(u.reshape>0?.4:1)*(Math.abs(err)>1.1?.22:1);u.delay="";if(o.group&&!u.rout&&o.path.length){let g=groups.get(u.side+":"+o.group+":"+(u.stageIndex??0)),len=Math.max(3,dist(u.legStart||a,p));if(g){const progress=1-dist(a,p)/len;if((u.waypoint||0)>g.min||progress>g.progress+.14){speed*=.18;u.delay="group"}else{let cap=g.rate*len*1.05;if(cap<speed*.9)u.delay="group";speed=Math.min(speed,cap)}}}if(u.reshape>0)u.delay="reshape";else if(land.move<.6)u.delay="terrain";if(back){let link=network.get(u.id);if(link.blocked>.3){speed*=1-link.blocked*.45;d.c-=DT*link.blocked*.24;tally(u,"blockedWithdrawal",DT*link.blocked)}}if(back&&a.contact){speed*=.8;let strain=DT*(.22+Math.max(0,1-t.discipline)*.8+Math.max(0,a.fatigue-45)/85);d.c-=strain;d.m-=strain*.5;tally(u,"withdrawal",strain)}if(u.rout)speed=t.speed*1.1*land.move*(t.mount?surface:1);u.v=a.v+clamp(speed-a.v,-2.4*DT,(t.horse?1.2:1.8)*DT);const sign=back?-1:1;u.x=a.x+Math.cos(u.a)*u.v*DT*sign;u.y=a.y+Math.sin(u.a)*u.v*DT*sign;if(dynamic){let work=clamp(u.v/Math.max(.5,t.speed),0,1.6);d.walk+=DT*(.035+.06*work*work)*(1+(t.arms?.mass??t.armor*30)/45)*(1+Math.max(0,slope)*.045)*(land.move<.7?1.5:1)*(land.marsh?1.2:1);if(u.v<.16&&!u.rout)d.walk-=DT*.025;}else d.f+=(t.arms?1+t.arms.mass/40:1)*DT*(o.kind==="charge"||o.kind==="run"?.68:.18)*(land.move<.7?1.8:1)*(s.terrain.height?1+Math.max(0,slope)*.085:1)*(land.marsh?1.35:1);d.c-=DT*(Math.abs(err)>.7?.6:0)+(land.wood&&u.form!=="loose"?DT*.55:0)}
 else{u.delay=u.navStatus==="wait"||u.navStatus==="blocked"?"passage":u.program?.length?"condition":"";u.v=Math.max(0,a.v-2.6*DT);let facing=intentShot&&visibleTarget?angle(a,visibleTarget):o.a;if(Number.isFinite(facing))u.a=a.a+clamp(wrap(facing-a.a),-.55*DT,.55*DT);if(!dynamic)d.f-=DT*(o.kind==="rally"? .85:.30);d.c+=DT*(o.kind==="rally"?1.2:.38)}
 if(crossing?.phase==="align"){
  // At walking speed move less than one normal step in the approach margin.
  // The physical bridge channel is only entered after lining up.
  const target=crossing.dir===1?0:Math.PI,err=wrap(target-a.a);
  u.x=a.x+clamp(crossing.near-a.x,-.22,.22);u.y=a.y+clamp(b.y-a.y,-.22,.22);
  u.a=a.a+clamp(err,-.18,.18);u.v=0;
  if(Math.abs(err)<.18&&Math.abs(u.y-b.y)<.15&&Math.abs(u.x-crossing.near)<.15)u.bridgeMotion={...crossing,phase:"cross"};
 }
 if(deckActive){u.y=b.y;u.a=crossing.dir===1?0:Math.PI;}
 if(u.rout&&(u.x<0||u.x>W||dynamic&&(u.side===0?u.x<=8:u.x>=W-8))){u.escaped=true;emit(s,u,"Покинул поле");}else{u.x=clamp(u.x,8,W-8);u.y=clamp(u.y,12,H-12)}
 }
 // Allocate available front-rank manpower across simultaneous contact claims.
 const contacts=[],claims=new Map(us.map(u=>[u.id,0])),loads=new Map(us.map(u=>[u.id,Array.from({length:stripCount(u)},()=>({pressure:0,loss:0,contact:0}))]));
 const bodyMap=new Map(us.map(u=>[u.id,bodies(u)])),nearby=spatial(us);for(const a of us)for(const b of nearby(a,170)){if(b.id<=a.id)continue;if(!alive(a)||!alive(b)||dist(a,b)>170)continue;const hit=sectorContact(a,b,a.side===b.side?0:(spec(a).arms||spec(b).arms?Math.max(spec(a).reach,spec(b).reach):Math.min(spec(a).reach,spec(b).reach))*.65,bodyMap.get(a.id),bodyMap.get(b.id));if(!hit)continue;let span=hit.span;contacts.push({a,b,hit,span});if(a.side!==b.side){claims.set(a.id,claims.get(a.id)+span/dims(a).gap);claims.set(b.id,claims.get(b.id)+span/dims(b).gap)}}
 // Retain only the player's friendly pairs from this tick for the map diagnostic.
 s.friendlyContactPairs=[];
 for(const {a,b,hit,span} of contacts){const da=delta.get(a.id),db=delta.get(b.id),A=map.get(a.id),B=map.get(b.id),ta=spec(a),tb=spec(b);let wa=weight(A,hit.x,hit.y,strict),wb=weight(B,hit.x,hit.y,strict),push=Math.max(0,hit.depth+.08),pa=push*wb/(wa+wb),pb=push*wa/(wa+wb);da.dx-=hit.x*pa;da.dy-=hit.y*pa;db.dx+=hit.x*pb;db.dy+=hit.y*pb;if(a.side===b.side){if(a.side===0)s.friendlyContactPairs.push([a.id,b.id]);da.c-=DT*.85;db.c-=DT*.85;tally(a,"crowding",DT*.85);tally(b,"crowding",DT*.85);if(dynamic){da.effort+=DT*.045;db.effort+=DT*.045}else{da.f+=DT*.16;db.f+=DT*.16}a.delay=b.delay="crowding";if(spec(A).mount&&A.rout){let j=DT*Math.max(.1,A.v)*spec(A).bodyMass*.025;db.n-=j;db.m-=j*1.8;db.c-=j*2;tally(b,"stampede",j)}if(spec(B).mount&&B.rout){let j=DT*Math.max(.1,B.v)*spec(B).bodyMass*.025;da.n-=j;da.m-=j*1.8;da.c-=j*2;tally(a,"stampede",j)}a.v*=.75;b.v*=.75;continue}da.contact++;db.contact++;const pair=a.id+":"+b.id;s.engagements??={};const first=s.time-(s.engagements[pair]??-100)>4;s.engagements[pair]=s.time;
 const normalA=Math.max(0,Math.cos(A.a)*hit.x+Math.sin(A.a)*hit.y),normalB=Math.max(0,-Math.cos(B.a)*hit.x-Math.sin(B.a)*hit.y);
 const momentumA=ta.horse&&A.order.kind==="charge"?A.v*normalA:0,momentumB=tb.horse&&B.order.kind==="charge"?B.v*normalB:0;
 const contactIntensity=(u,v,impact)=>{if(!dynamic)return 1;const acute=u.strain??0,physical=u.fatigue,initiative=["attack","charge","pursue","advance"].includes(u.order.kind)?1:.75;return clamp((.18+.82*Math.max(0,1-acute/85))*(.65+.35*u.cohesion/100)*(1-physical/170)*initiative+(first?.32:0)+impact*.045,.08,1)};const intensityA=contactIntensity(A,B,momentumA),intensityB=contactIntensity(B,A,momentumB);da.intensity=Math.max(da.intensity,intensityA);db.intensity=Math.max(db.intensity,intensityB);const mixA=hit.mixA,mixB=hit.mixB,sa=sectors(a),sb=sectors(b),localC=(ss,m)=>ss.reduce((n,q,i)=>n+q.cohesion*m[i],0);
 const effective=(u,w,m,ss)=>{let g=dims(u),capacity=Math.min(u.n,Math.max(1,g.cols)*2),claim=Math.max(1,claims.get(u.id)),fraction=Math.min(1,capacity/claim),link=network.get(u.id);return w*fraction*(.65+.35*localC(ss,m)/100)*(1+link.rear*.12*(1-link.congestion))};
 const ea=effective(A,wa,mixA,sa)*(1+momentumA*.15),eb=effective(B,wb,mixB,sb)*(1+momentumB*.15),pressure=(ea-eb)/Math.max(1,ea+eb);
 for(let k=0;k<mixA.length;k++){let la=loads.get(a.id)[k];la.contact+=span*mixA[k];la.pressure+=Math.max(0,-pressure)*mixA[k]}for(let k=0;k<mixB.length;k++){let lb=loads.get(b.id)[k];lb.contact+=span*mixB[k];lb.pressure+=Math.max(0,pressure)*mixB[k]}if(pressure>0){db.c-=DT*pressure*.65;db.m-=DT*pressure*.3;tally(b,"pressure",DT*pressure)}else{da.c+=DT*pressure*.65;da.m+=DT*pressure*.3;tally(a,"pressure",-DT*pressure)}
 const pushing=o=>["attack","advance","charge","pursue"].includes(o.kind);let drift=clamp(pressure,-.65,.65)*DT*.38;
 if(drift>0&&pushing(A.order)||drift<0&&pushing(B.order)){da.dx+=hit.x*drift;da.dy+=hit.y*drift;db.dx+=hit.x*drift;db.dy+=hit.y*drift;if(drift>0)tally(b,"yield",drift);else tally(a,"yield",-drift)}
 a.delay=b.delay="contact";

 function damage(src,dst,ts,td,ds,dd,impact,opposing,live){const facing=Math.abs(wrap(angle(dst,src)-dst.a)),front=Math.abs(wrap(angle(src,dst)-src.a)),g=dims(src),g2=dims(dst),contactWidth=Math.min(span,front<.8?g.w:g.d,facing<.8?g2.w:g2.d);let mixSrc=src.id===a.id?mixA:mixB,geo=weaponGeometry(ts,src,g,front,localC(src.id===a.id?sa:sb,mixSrc),sample(s.terrain,src.x,src.y).move),def=weaponGeometry(td,dst,g2,facing,localC(dst.id===a.id?sa:sb,dst.id===a.id?mixA:mixB),sample(s.terrain,dst.x,dst.y).move);if(geo&&-hit.depth>geo.reach*.65)return;if(!geo&&(ta.arms||tb.arms)&&-hit.depth>ts.reach*.65)return;let ranks=geo?.ranks??(ts.reach>2?2.1:1.25),capacity=Math.min(src.n,g.cols*ranks),allocation=Math.min(1,capacity/Math.max(1,claims.get(src.id)*ranks));let participants=Math.min(src.n,Math.max(0,contactWidth/g.gap)*ranks)*allocation;let brace=(dst.order.kind==="brace"||dst.form==="spears")&&facing<.8&&dst.cohesion>55?td.reach/2.5:0;let shock=first&&ts.horse?Math.max(0,impact-1.1)*.75*(ts.mount?Math.sqrt(ts.bodyMass/2.2):1)*(src.cohesion/100)/(1+brace*1.4+opposing*.18):0;let effectiveness=ts.attack*ts.skill*(.3+.7*src.cohesion/100)*(1-src.fatigue/135)*(front>1.1?.48:1)*(src.order.kind==='retreat'?.38:1)*(src.reshape>0?.55:1);let intensity=src.id===a.id?intensityA:intensityB;let casualties=participants*effectiveness*intensity*(geo?.efficiency??1)*(1-td.armor)*(1-(def?.shield??0)*.55)*DT*.022*(1+shock)*(!def&&activeShieldWall(dst,strict)&&facing<.8&&dst.cohesion>50?.63:1)*(dst.reshape>0?1.25:1);dd.n-=casualties;let mix=dst.id===a.id?mixA:mixB;for(let k=0;k<mix.length;k++)loads.get(dst.id)[k].loss+=casualties*mix[k];tally(live,'melee',casualties);if(facing>1)tally(live,'flank',casualties);if(shock>.2)tally(live,'shock',shock);dd.m-=DT*(.34*(dynamic?(.25+.75*intensity):1)+casualties*2.5+ (facing>2.1?2.8:facing>1?1.45:0))+shock*2.1;dd.c-=DT*(.48*(dynamic?(.25+.75*intensity):1)+(facing>1?1.05:0))+shock*2.5;if(dynamic){ds.effort+=DT*.17*intensity*(geo?1+geo.mass/40:1);dd.shock+=shock*2+casualties*.5}else ds.f+=DT*.44*(geo?1+geo.mass/40:1);if(first&&impact>2&&brace>0){let recoil=impact*brace*.28;ds.m-=recoil*1.4;ds.c-=recoil*2;tally(us.find(v=>v.id===src.id),"countershock",recoil)}}
 damage(A,B,ta,tb,da,db,momentumA,momentumB,b);damage(B,A,tb,ta,db,da,momentumB,momentumA,a);a.v*=.28;b.v*=.28;
 }
 for(const u of us){const a=map.get(u.id),t=spec(u),d=delta.get(u.id);if(u.escaped)continue;let foes=old.filter(v=>v.side!==u.side&&!v.escaped&&!v.rout&&v.n>=1&&visible(s,u.side,v)),friends=old.filter(v=>v.side===u.side&&v.id!==u.id&&!v.escaped);let general=friends.find(v=>v.type==="guard"&&!v.rout&&v.n>=1);let support=general&&dist(a,general)<140?.42:0,panic=friends.reduce((v,b)=>v+(b.rout&&dist(a,b)<95?(1-dist(a,b)/95)*.72:0),0);const link=network.get(u.id);u.link=link;let threat=link.isolation*.28+link.blocked*link.flank*.12;d.m+=DT*(support-panic/(t.discipline+.2)-threat);d.c-=DT*threat*.35;if(threat>0)tally(u,"isolation",DT*threat);if(link.isolation>.5)tally(u,"isolatedSeconds",DT);if(panic>0)tally(u,"panic",DT*panic/(t.discipline+.2));if(u.reshape>0)tally(u,"reformation",DT*1.5);if(!general&&u.type!=="guard"&&friends.some(v=>v.type==="guard"))d.m-=DT*.17;const intentRest=(u.order.intentVersion===2||s.custom?.intentRules===2&&u.order.intentVersion===undefined)&&u.side===0&&["hold","brace"].includes(u.order.kind)&&!u.order.path.length&&!d.contact&&!u.reshape&&!u.rout&&u.v<.18&&link.isolation<.3&&link.flank<.4&&!old.some(v=>v.side!==u.side&&alive(v)&&!v.rout&&dist(a,v)<Math.max(65,t.range||0));d.intentRest=intentRest;if(d.contact===0&&(u.order.kind==="rally"||intentRest)){d.m+=DT*.78*(1-link.isolation*.7)*(1-link.blocked*.35);d.c+=DT*.42*(1-link.isolation*.7);if(intentRest)d.c+=DT*.82}if(a.fatigue>70){let penalty=dynamic?.14*(a.fatigue-70)/30:.14;d.m-=DT*penalty;tally(u,"exhaustion",DT*penalty)}
 if(t.range&&a.ammo>0&&!a.rout&&d.contact===0&&a.order.kind!=="cease"&&a.order.kind!=="retreat"&&!(a.order.firePolicyVersion===1&&a.order.fireAllowed===false)){u.shot=Math.max(0,a.shot-DT);let target=map.get(a.order.target);if(!target||target.side===a.side||target.rout||dist(a,target)>t.range||!visible(s,u.side,target))target=foes.sort((v,b)=>dist(a,v)-dist(a,b)||v.id-b.id)[0];if(target&&(!s.terrain.height||lineOfSight(s.terrain,a,target,t.range))&&dist(a,target)<t.range&&Math.abs(wrap(angle(a,target)-a.a))<1.28&&u.shot<=0){let land=sample(s.terrain,target.x,target.y),height=sample(s.terrain,a.x,a.y).h-land.h,g=dims(target),density=target.n/(g.w*g.d),accuracy=clamp((1-dist(a,target)/t.range*.7)*(1-a.fatigue/150)*(a.v>.6?(t.horse?.57:.30):1)*(land.wood?.55:1)*(1+height/100),.05,1.2),cover=spec(target).arms?1-(weaponGeometry(spec(target),target,g,Math.abs(wrap(angle(target,a)-target.a)),target.cohesion)?.shield||0)*.65:activeShieldWall(target,strict)?.55:1;let loss=a.n*accuracy*clamp(density*2,.25,1.3)*(1-spec(target).armor)*cover*(u.type==="crossbow"?.12:.075);let td=delta.get(target.id);if(td){td.n-=loss;td.m-=1.0+loss*.55;td.c-=.9+loss*.35;let live=us.find(v=>v.id===target.id);if(live)tally(live,'missiles',loss)}for(const f of friends)if(dist(f,target)<16&&delta.has(f.id)){delta.get(f.id).n-=loss*.15;delta.get(f.id).m-=.6}u.ammo--;if(dynamic)d.effort+=.10;u.shot=t.reload;s.shots.push({x:a.x,y:a.y,tx:target.x,ty:target.y,time:s.time,id:u.id})}}
 }
 for(const u of us){const a=map.get(u.id),d=delta.get(u.id),friends=old.filter(v=>v.side===u.side&&v.id!==u.id&&!v.escaped),general=friends.find(v=>v.type==="guard"&&!v.rout&&v.n>=1),support=general&&dist(a,general)<140?.42:0;if(u.escaped)continue;
 u.x=clamp(u.x+d.dx,1,W-1);u.y=clamp(u.y+d.dy,1,H-1);u.n=clamp(a.n+d.n,0,u.initial);u.morale=clamp(a.morale+d.m-(a.n-u.n)*.25,0,100);u.cohesion=clamp(a.cohesion+d.c,0,100);if(dynamic){if(!d.contact)d.effort+=d.walk;let quiet=!d.contact&&!u.reshape&&!u.rout&&u.v<.18,threat=u.link?.isolation||0,safe=quiet&&threat<.3&&u.link?.flank<.4,rest=safe&&(u.order.kind==="rally"||d.intentRest),nearEnemy=old.some(v=>v.side!==u.side&&!v.rout&&dist(a,v)<65),recover=quiet?(rest&&!nearEnemy?.105:safe&&!nearEnemy?.055:.018):d.contact&&d.intensity<.35?.012:0;let strain=a.strain??0;u.strain=clamp(strain+DT*(d.contact?(d.intensity*.85-.29)+(u.link?.isolation||0)*.18:-(quiet?.48:.17))+d.shock,0,100);u.fatigue=clamp(a.fatigue+d.effort-recover*DT,0,100);u.intensity=d.intensity;u.recovery=rest&&!nearEnemy?"rest":quiet?"breather":d.contact&&d.intensity<.35?"lull":"none";if(recover>0)tally(u,"recoveredFatigue",recover*DT);if(d.contact)tally(u,"activeCombat",d.intensity*DT);if(d.effort>0)tally(u,"exertion",d.effort)}else u.fatigue=clamp(a.fatigue+d.f,0,100);u.contact=d.contact;if(u.contact)u.stageHadContact=true;
 const prior=sectors(u),load=loads.get(u.id),g=dims(u);let next=prior.map((q,i)=>{let l=load[i]||{loss:0,pressure:0,contact:0},neighbors=[prior[i-1],prior[i+1]].filter(Boolean),mean=neighbors.reduce((n,v)=>n+v.cohesion,0)/Math.max(1,neighbors.length);let localLoss=l.loss/Math.max(1,a.n*q.share),c=clamp(q.cohesion+(u.cohesion-a.cohesion)-DT*l.pressure*.8-localLoss*28+(mean-q.cohesion)*DT*.045,0,100),bend=clamp(q.bend+DT*(l.pressure*.35-(l.contact?0:q.bend*.18)),0,g.d*.35),share=Math.max(.001,q.share-l.loss/Math.max(1,a.n));return {share,cohesion:c,bend,pressure:l.pressure,contact:l.contact}});
 let sum=next.reduce((n,q)=>n+q.share,0);for(const q of next)q.share/=sum;u.sectors=next;
 u.localPressure=next.reduce((n,q)=>n+q.pressure,0);if(u.localPressure>.3)tally(u,"pressureSeconds",DT);
 if(u.contact&&next.some(q=>q.cohesion<30&&q.pressure>.1)){u.breachSeconds=(u.breachSeconds||0)+DT;u.firstBreach??=s.time;u.breachWidth=Math.max(u.breachWidth||0,g.w/next.length*next.filter(q=>q.cohesion<30&&q.pressure>.1).length);u.breachDepth=Math.max(u.breachDepth||0,...next.map(q=>q.bend))}
let yieldNow=(u.causes?.yield||0)-(a.causes?.yield||0),advance=["attack","advance","charge","pursue"].includes(u.order.kind);u.frontState=u.rout?"rout":u.order.kind==="retreat"?"withdraw":u.cohesion<35?"disordered":u.contact?(yieldNow>0?"yield":advance?"push":"engaged"):advance&&a.stageHadContact&&old.some(v=>v.side!==u.side&&alive(v)&&dist(a,v)<60&&Math.cos(a.a)*(v.x-a.x)+Math.sin(a.a)*(v.y-a.y)<-10)?"breakthrough":"free";if(u.contact)u.combatSeconds=(u.combatSeconds||0)+DT;if(u.contact&&u.order.kind==="charge"&&u.v<1)tally(u,"blockedCharge",DT);if(!a.contact&&u.contact&&s.time-(u.lastContactEvent??-100)>10){u.lastContactEvent=s.time;emit(s,u,"Вступил в рукопашную")}if(!u.rout&&(u.morale<16||u.n<u.initial*.16||(spec(u).mount==="elephant"&&u.morale<40&&u.cohesion<45))){u.rout=true;if(dynamic)u.routedAt=s.time;u.frontState="rout";u.routCount=(u.routCount||0)+1;u.program=[];emit(s,u,spec(u).mount==="elephant"?"Потеря управления слонами":"Паническое бегство")}else if(u.rout&&u.morale>34&&u.contact===0&&u.cohesion>35&&(!dynamic||s.time-(u.routedAt??0)>60&&u.link.isolation<.4&&(u.strain??0)<45&&u.fatigue<65&&u.morale>45&&u.cohesion>45&&!old.some(v=>v.side!==u.side&&alive(v)&&!v.rout&&dist(u,v)<65))){u.rout=false;u.recovered+=Math.floor(u.n);u.order={kind:"rally",path:[]};emit(s,u,"Восстановил порядок")}if(u.rout&&u.contact===0){u.morale=clamp(u.morale+DT*(support+.18),0,100);u.cohesion=clamp(u.cohesion+DT*.32,0,100)}}
 // Residual overlap correction uses simultaneous, independent body displacements.
 for(let iteration=0;iteration<3;iteration++){let adjustments=new Map(us.map(u=>[u.id,{x:0,y:0}])),any=false,near=spatial(us),shapes=new Map();for(const a of us)for(const b of near(a,170)){if(b.id<=a.id)continue;if(!alive(a)||!alive(b)||dist(a,b)>170)continue;if(!overlap(a,b,Math.max(dims(a).d,dims(b).d)*.55))continue;if(!shapes.has(a.id))shapes.set(a.id,bodies(a));if(!shapes.has(b.id))shapes.set(b.id,bodies(b));let hit=sectorContact(a,b,0,shapes.get(a.id),shapes.get(b.id));if(!hit||hit.depth<.35)continue;any=true;let wa=weight(a,hit.x,hit.y,strict),wb=weight(b,hit.x,hit.y,strict),pa=hit.depth*wb/(wa+wb)*.65,pb=hit.depth*wa/(wa+wb)*.65,da=adjustments.get(a.id),db=adjustments.get(b.id);da.x-=hit.x*pa;da.y-=hit.y*pa;db.x+=hit.x*pb;db.y+=hit.y*pb}if(!any)break;for(const u of us){if(!alive(u))continue;let d=adjustments.get(u.id);u.x=clamp(u.x+d.x,1,W-1);u.y=clamp(u.y+d.y,1,H-1)}}
 for(const u of us){const prev=map.get(u.id);if(croftBlocked(s.terrain,prev,u)){u.x=prev.x;u.y=prev.y;u.v=0;}u.motionX=(u.x-prev.x)/DT;u.motionY=(u.y-prev.y)/DT}
 checkVictory(s);
 }
 // Shared outcome policy. Both engines evaluate it four times per simulated second.
 function battleScore(s){
  const strength=[0,1].map(side=>s.units.reduce((sum,u)=>sum+
   (u.side===side&&!u.pendingArrival&&alive(u)&&!u.rout?u.n:0),0)/Math.max(1,total(s,side)));
  const readiness=[0,1].map(side=>power(s,side)/Math.max(1,total(s,side)));
  const margin=strength[0]-strength[1],gap=readiness[0]-readiness[1];
  const byStrength=s.objective.scoring==="strength";
  const score=byStrength?margin:Math.sign(gap)*margin>=.03-1e-10?gap:0;
  return {strength,readiness,score,zones:[]};
 }
 function checkVictory(s){if(s.time>5){const a=power(s,0)/total(s,0),b=power(s,1)/total(s,1);const mopUp=s.objective?.finishCapture&&a>=.15&&b<.15;
 if(mopUp)(s.missionProgress??={held:0}).opposed=true;
 if(a<.15||b<.15&&!mopUp){s.resultReason="combat-readiness";s.result=a<.15&&b<.15?"draw":a>b?(s.objective?.requireFarBank?"draw":"win"):"loss"}else if(s.custom&&s.objective?.mission&&missionResult(s)){/* operation achieved */}else if(s.time>=(s.objective?.seconds||1800)){s.resultReason="time-limit";let score=a-b;
 if(s.objective?.scoring){s.objectiveResult=battleScore(s);score=s.objectiveResult.score}
 if(s.objective?.kind==="territory"){let q=control(s);score=(q.tiles[0]-q.tiles[1])/Math.max(1,q.tiles[0]+q.tiles[1])}if(s.objective?.kind==="zones"){let detail=historicalScore(api,s);score=detail.score;s.objectiveResult=detail;}if(["crossing","assault"].includes(s.objective?.mission))score=s.objectiveResult?.zones?.[0]?.control===-1?-1:0;if(s.objective?.mission==="withdrawal"){let safe=withdrawalShare(s);score=s.custom?.config?.campaignRules==="mission-v2"?(safe>=.65&&a>=.5&&s.missionProgress?.held>=60?.2:safe>=.45&&a>=.35?0:-.2):safe>=.65&&a>=.5?.2:safe>=.45&&a>=.35?0:-.2;s.objectiveResult={score,safe,zones:[]}}s.result=Math.abs(score)<(s.objective?.scoring ? .08-1e-10 : .08)?"draw":score>0?"win":"loss"}}
 }
 function command(s,side,profile=null){if(s.enemyHierarchy?.side===side||s.lab&&s.commandHierarchy?.side===side)return historicalOpponentPlan(api,s,side,profile);return (s.aiVersionBySide?.[side]??s.aiVersion)===4?enemyPlan(api,s,side,profile):ai(s,side)}
 function deployAI(s,side){enemyDeploy(api,s,side)}
 function staff(s,ids,task,anchor){return staffOrders(api,s,ids,task,anchor)}
 function snapshot(state){let t=state.terrain;return {...copy({...state,terrain:null}),terrain:t}}
 // The intent object is immutable during execution; frames need not duplicate all alternative evaluations.
 function frameSnapshot(s){let t=s.terrain,intent=s.aiIntent;return {...copy({...s,terrain:null,aiIntent:null}),terrain:t,aiIntent:intent}}
 function planRound(s,orders,observer=false,profile=null){if(s.fog)refreshVisibility(s);let red=command(s,1,profile),blue=observer?command(s,0,profile):orders,op={...red,...blue};s.aiIntent={...(s.aiIntent||{})};if(red.intent)s.aiIntent[1]=red.intent;if(observer&&blue.intent)s.aiIntent[0]=blue.intent;if(s.lab?.plans?.length){for(let side of [0,1]){if(s.round===1){let planned=plannedOrders(api,s,side);if(side===0&&!observer)planned={...planned,...orders};let key=side===0?"__historical":"__enemyHistorical";if(planned[key]&&op[key]&&(observer||side===1))planned[key]=[...op[key].filter(q=>!planned[key].some(v=>v.group===q.group)),...planned[key]];Object.assign(op,planned)}else if(side===1||observer){for(let u of s.units.filter(u=>u.side===side&&s.lab.plans.some(q=>q.side===side&&q.group===u.groupName)&&(u.program?.length||u.order.labPlan&&u.order.path.length)))delete op[u.id]}}}return op}
 function resolveHeadless(state,orders={},observer=true,profile=null){let s=snapshot(state),op=planRound(s,orders,observer,profile);prepare(s,op);for(let i=0;i<STEPS&&!s.result;i++)step(s);if(s.fog)refreshVisibility(s);s.round++;return {state:s,orders:op}}
 function resolve(state,orders,observer=false,profile=null,quiet=false){
  const clock=profile?.clock||(()=>0),start=clock(),s=snapshot(state);
  const watch=quiet&&!observer&&!Object.keys(orders).length?watchQuietRound(s,api):null;
  watch?.observe(s);
  const op=planRound(s,orders,observer,profile);
  prepare(s,op);watch?.observe(s);
  const planned=clock(),frames=[frameSnapshot(s)];let frameMs=clock()-planned,physicsMs=0;
  for(let i=0;i<STEPS&&!s.result;i++){
   let t=clock();step(s);watch?.observe(s,DT);physicsMs+=clock()-t;
   if(i%4===3||s.result){t=clock();frames.push(frameSnapshot(s));frameMs+=clock()-t}
  }
  if(s.fog)refreshVisibility(s);
  watch?.observe(s);
  s.round++;
  if(profile){profile.planning=planned-start;profile.physics=physicsMs;profile.snapshots=frameMs}
  return {state:s,frames,orders:op,...(quiet?{quietEvent:watch?.event()??null,quietRound:watch?.result()||"unknown"}:{})}
 }

 const api={W,H,DT,STEPS,activate,advanceScenarioEvents,condition,emit,checkVictory,types,spec,forms,canUseShieldWall,allowedFieldForms,landscapes,landscape,riverHeight,lineOfSight,visibility,refreshVisibility,visible,clamp,copy,dist,angle,terrain,riverX,sample,movementTerrain,dims,create,alive,power,total,battleScore,ai,prepare,overlap,frontage,groupPaths,sectors,bodies,sectorContact,connectivity,passage,navigate,control,spatial,snapshot,step,resolve,resolveHeadless,planRound,command,deployAI,staff};return api;
}

const engines=new Map();export function engineFor(width=1400,height=900){if(!Number.isInteger(width)||!Number.isInteger(height)||width<600||height<600||width>3200||height>2400||width%20||height%20)throw Error("Unsupported map dimensions");const k=width+"x"+height;if(!engines.has(k))engines.set(k,engine(width,height));return engines.get(k)}
export const E={...engineFor(),forMap:engineFor,forState:s=>engineFor(s?.bounds?.width??1400,s?.bounds?.height??900)};
for(const name of ["step","resolve","resolveHeadless","planRound","command","deployAI","staff","ai","control","prepare"])E[name]=(s,...args)=>E.forState(s)[name](s,...args);
