import {prepareFreshTerrain} from "./fresh-terrain.js";
import {boardCheck} from "./map-library.js";
import {applyApprovedAlder} from "./approved-alder.js";
import {E} from './engine.js';
export const BUDGET=1500;
export const PRESETS=Object.freeze({
 balanced:['spear','spear','sword','pike','archer','crossbow','knight','lightHorse'],
 infantry:['spear','spear','pike','pike','sword','sword','crossbow','militia','archer'],
 mounted:['knight','knight','lightHorse','horseArcher','horseArcher','spear','archer'],
 levy:['militia','militia','militia','militia','militia','spear','spear','archer','archer','crossbow'],
 compact:['spear','sword','archer','lightHorse']
});
// Comparable-cost starting recipes; the ordinary regiment model remains authoritative.
const recipe=(roster,overrides=[],label='',role='')=>({roster,size:1,quality:'regular',overrides,label,role});
export const ARMY_RECIPES=Object.freeze({
 hybrid:recipe(['sword','sword','spear','spear','militia','militia','militia','archer','archer','crossbow','lightHorse'],[{quality:'veteran'},{quality:'veteran'},null,null,{quality:'levy'},{quality:'levy'},{quality:'levy'}],'Профессиональное ядро','Ветераны держат ключевые участки; ополчение расширяет фронт.'),
 mass:recipe(['militia','militia','militia','spear','spear','spear','pike','pike','archer','archer','lightHorse'],[{size:1.25},{size:1.25},{size:1.25}],'Массовая пехота','Широкий фронт и резерв; не сводите полки в одну точку.'),
 mobile:recipe(['knight','knight','lightHorse','lightHorse','horseArcher','horseArcher','spear','archer'],[],'Мобильная армия','Манёвр и слабые фланги; избегайте подготовленных копий.'),
 ranged:recipe(['archer','archer','archer','archer','crossbow','crossbow','crossbow','spear','spear','spear','lightHorse'],[],'Стрелковая армия','Займите полосы обстрела, оставьте пехоту прикрытием.'),
 mixed:recipe([...PRESETS.balanced,'sword'],[],'Смешанная армия','Гибкий состав с пехотой, стрелками и конницей.')
});
export const QUALITIES={regular:{cost:1,skill:1,discipline:1,morale:0},levy:{cost:.8,skill:.85,discipline:.85,morale:-8},veteran:{cost:1.3,skill:1.15,discipline:1.12,morale:6}};
export const defaultForm=t=>E.types[t].horse?'wedge':E.types[t].range?'loose':t==='pike'?'spears':'line';
export function allowedForms(type){let t=E.types[type];return t.horse?['wedge','line','column','loose']:t.range?['loose','line','column','block']:['line','column','block','shield',...(type==='spear'||type==='pike'?['spears']:[]),'loose']}
export function regiment(a,i){let type=a.roster[i],o=a.overrides?.[i]||{};return {type,size:o.size??a.size,quality:o.quality??a.quality,form:o.form??defaultForm(type)}}
export function regimentCost(r){return Math.round(E.types[r.type].cost*r.size*QUALITIES[r.quality].cost)}
export function armyCost(a){return a.roster.reduce((n,_,i)=>n+regimentCost(regiment(a,i)),0)}
export function validArmy(a){return !!a&&Array.isArray(a.roster)&&a.roster.length>=4&&a.roster.length<=12&&a.roster.every((t,i)=>Object.hasOwn(E.types,t)&&t!=='guard'&&[.75,1,1.25].includes(regiment(a,i).size)&&Object.hasOwn(QUALITIES,regiment(a,i).quality)&&allowedForms(t).includes(regiment(a,i).form))&&armyCost(a)<=BUDGET}
export function armyPopulation(a){return a.roster.reduce((n,t,i)=>n+Math.round(E.types[t].n*regiment(a,i).size),E.types.guard.n)}
function equip(u,r,F){let q=QUALITIES[r.quality],base=E.types[u.type];u.n=u.initial=Math.round(base.n*r.size);u.morale=F.clamp(base.morale+q.morale,1,100);u.form=r.form;u.cols=E.forms[r.form].cols;u.regimentQuality=r.quality;u.regimentSize=r.size;if(r.quality!=='regular')u.customSpec={skill:base.skill*q.skill,discipline:base.discipline*q.discipline}}
export const FIELD_WIDTHS=Object.freeze({close:1000,field:1200,wide:1400});
export function campaignLength(s){return s.custom?.campaign?.length??3}
export const CAMPAIGN_POOL=160;
export const CAMPAIGN_ROUTES={secure:{name:'Защищённый рубеж',landscape:'dry-ridge',objective:'defend',reward:15,risk:'Умеренный противник; оборонительная задача'},bold:{name:'Дальний рейд',landscape:'forest',objective:'territory',reward:40,risk:'Контроль территории в лесу; противник получает дополнительный полк, если позволяет бюджет'},crossing:{name:'Переправа',landscape:'valley',objective:'crossing',reward:25,risk:'Занять настоящий брод и удержать его 90 секунд после появления противника'},assault:{name:'Наступление на рубеж',landscape:'dry-plain',objective:'assault',reward:35,risk:'Взять передовой рубеж и удержать его 90 секунд после появления противника'},withdraw:{name:'Отход к своим позициям',landscape:'dry-ridge',objective:'withdrawal',reward:0,risk:'Сохранить 65% начального состава за тыловой линией; удержать 60 секунд. Не приносит награды'}};
export function campaignOptions(s){let c=s.custom?.campaign,earned=s.result==='win'?(CAMPAIGN_ROUTES[c?.route]?.reward||0):0,resource=(c?.resource??CAMPAIGN_POOL)+earned,men=s.units.filter(u=>u.side===0&&Math.floor(u.n)>=1),missing=men.reduce((n,u)=>n+Math.max(0,(u.campaignCapacity??u.initial)-Math.floor(u.n)),0);let length=campaignLength(s),ids=length===3?['secure','bold']:s.result==='loss'?['withdraw','secure','crossing']:s.result==='draw'?['secure','crossing','withdraw','bold']:['assault','crossing','bold','secure','withdraw'];if(length===5&&c?.route==='withdraw')ids=ids.filter(id=>id!=='withdraw');return {resource,earned,missing,reinforce:Math.min(80,resource,missing),recruit:resource>=80&&men.filter(u=>u.type!=='guard').length<12,canContinue:men.some(u=>u.type!=='guard')&&E.power(s,0)>=15,routes:Object.fromEntries(ids.map(id=>[id,CAMPAIGN_ROUTES[id]])),length,priority:men.filter(u=>u.type!=='guard'&&u.n<(u.campaignCapacity??u.initial)).map(u=>({id:u.campaignId,type:u.type,missing:(u.campaignCapacity??u.initial)-Math.floor(u.n),experience:u.campaignExperience??0}))}}

export function campaignOutcome(s){let c=s.custom?.campaign;if(!c||!s.result)return null;let opts=campaignOptions(s),results=[...c.records.map(r=>({result:r.result,operation:r.operation})),{result:s.result,operation:c.route}],points=results.reduce((n,r)=>n+(s.custom.config.campaignRules==="mission-v2"&&r.operation==="withdraw"?0:r.result==='win'?(r.operation==='withdraw'?1:2):r.result==='draw'?1:0),0),complete=c.stage>=opts.length,withdrawals=results.filter(r=>r.operation==='withdraw').length,original=(c.records[0]?.men||campaignSummary(s).men).filter(u=>u.type!=='guard'),current=s.units.filter(u=>u.side===0),originalCapacity=original.reduce((n,u)=>n+u.initial,0),strength=original.reduce((n,u)=>n+Math.min(u.initial,Math.max(0,Math.floor(current.find(v=>v.campaignId===u.id)?.n||0))),0)/Math.max(1,originalCapacity),lostRegiments=original.filter(u=>!current.some(v=>v.campaignId===u.id&&v.n>=1)).length,losses=c.records.reduce((n,r)=>n+r.loss,0)+campaignSummary(s).loss;return {complete,points,max:opts.length*2,withdrawals,resource:opts.resource,strength,lostRegiments,losses,status:!opts.canContinue?'Армия потеряна':!complete?'Кампания продолжается':points>=opts.length+2&&(s.custom.config.campaignRules!=='mission-v2'||strength>=.6)?'Операционная победа':points>=opts.length?'Армия сохранена, задачи частично выполнены':'Операционные цели не выполнены; армия сохранена'}}
export function customObjective(kind,F,seconds,t){
 const zone=(x,y,r,name)=>({x,y,r,name,weight:1});
 if(kind==='defend')return {kind:'zones',seconds,weights:{zone:.7,power:.3},zones:[zone(F.W*.32,F.H*.5,145,'Обороняемый рубеж')]};
 if(kind==='breakthrough')return {kind:'zones',seconds,weights:{zone:.7,power:.3},zones:[zone(F.W*.72,F.H*.5,145,'Рубеж прорыва')]};
 if(kind==='crossing')return {kind:'zones',seconds,mission:'crossing',weights:{zone:.8,power:.2},zones:[zone(F.riverX(t,t.ford),t.ford,110,'Переправа')]};
 if(kind==='assault')return {kind:'zones',seconds,mission:'assault',weights:{zone:.8,power:.2},zones:[zone(F.W*.65,F.H*.5,125,'Рубеж наступления')]};
 if(kind==='withdrawal')return {kind:'zones',seconds,mission:'withdrawal',weights:{zone:.7,power:.3},zones:[zone(F.W*.2,F.H*.5,140,'Тыловой рубеж')]};
 if(kind==='territory')return {kind:'territory',seconds};
 return {kind:'power',seconds,scoring:kind==='time'?'readiness':'strength'};
}
// Alder Reach / Ольховый брод — a single authored geography, not a
// generator preset. All distances are metres. Standard lab masks remain the
// authoritative physics; the ordered road polyline is presentation metadata.
// No random geography, no changes to the legacy terrain sampler.
export function alderReach(){
 const W=1200,H=900,cell=20,cols=W/cell+1,rows=H/cell+1;
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
 const smooth=(a,b,v)=>{let t=clamp((v-a)/(b-a));return t*t*(3-2*t)};
 // Survey stations define the meandering river and its changing width.
 const river=[[0,510,27],[95,477,29],[205,514,24],[315,580,23],[420,609,25],[460,598,26],[550,548,26],[660,556,29],[775,631,32],[900,683,31]];
 function cubic(a,b,c,d,t){return .5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t)}
 function riverAt(y,k){let i=0;while(i<river.length-2&&y>river[i+1][0])i++;let a=river[Math.max(0,i-1)],b=river[i],c=river[i+1],d=river[Math.min(river.length-1,i+2)];return cubic(a[k],b[k],c[k],d[k],clamp((y-b[0])/(c[0]-b[0])))}
 // The two approach lanes deliberately meet at the shallow gravel bar.
 const roadStations=[[0,545],[120,525],[240,476],[365,442],[470,446],[540,458],[598,460],[665,458],[760,430],[875,390],[1035,390],[1200,352]];
 const road=[];
 for(let i=0;i<roadStations.length-1;i++){let a=roadStations[Math.max(0,i-1)],b=roadStations[i],c=roadStations[i+1],d=roadStations[Math.min(roadStations.length-1,i+2)],n=Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/6);
  for(let j=0;j<n;j++){const t=j/n;road.push({x:cubic(a[0],b[0],c[0],d[0],t),y:cubic(a[1],b[1],c[1],d[1],t)})}
 }road.push({x:1200,y:352});
 const distance=(x,y,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],t=clamp(((x-a[0])*dx+(y-a[1])*dy)/Math.max(.0001,dx*dx+dy*dy));return Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy)};
 function roadDist(x,y){let d=Infinity;for(let i=1;i<road.length;i++){const a=road[i-1],b=road[i];d=Math.min(d,distance(x,y,[a.x,a.y],[b.x,b.y]))}return d}
 // Deliberate woodland silhouettes: alder carr on the upper east bank,
 // oak shoulder below the western ridge, irregular copse beyond the lane.
 // Each polygon is a surveyed boundary, softened by signed distance.
 const woodland=[
 [[700,0],[827,0],[848,50],[915,44],[958,110],[923,155],[958,215],[890,263],[833,245],[793,287],[741,258],[725,211],[674,180],[692,119],[655,76]],
 [[0,680],[70,650],[123,678],[186,627],[242,648],[265,709],[331,730],[305,786],[344,840],[291,900],[0,900]],
 [[899,665],[956,620],[1011,644],[1055,603],[1118,634],[1200,607],[1200,900],[971,900],[945,841],[873,810],[898,752],[864,705]],
 [[75,60],[146,36],[211,70],[243,124],[217,176],[155,166],[112,210],[62,174],[78,117]]
 ];
 function signed(x,y,poly){let inside=false,d=Infinity;for(let i=0,j=poly.length-1;i<poly.length;j=i++){let a=poly[j],b=poly[i];d=Math.min(d,distance(x,y,a,b));if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside}return inside?d:-d}
 // Separate long shoulders and spurs converge into the floodplain.
 function hill(x,y,cx,cy,rx,ry,angle,h){let dx=x-cx,dy=y-cy,u=(dx*Math.cos(angle)+dy*Math.sin(angle))/rx,v=(-dx*Math.sin(angle)+dy*Math.cos(angle))/ry;return h*Math.exp(-(u*u+v*v))}
 const t={lab:true,geography:'alder-reach-v1',kind:'alder-reach',cell,cols,rows,hasRiver:true,river:598,phase:0,ford:460,fordWidth:62,channelBase:4,channelGrade:.006,channel:Array.from({length:rows},(_,j)=>riverAt(j*cell,1)),rain:0,hills:[],woods:[],fields:[],road,settlements:[],stakes:[]};
 for(const k of ['height','moisture','canopy','roadMask','waterMask','crossingMask','villageMask','obstacleMask'])t[k]=[];
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
  const x=i*cell,y=j*cell,center=riverAt(y,1),width=riverAt(y,2),d=Math.abs(x-center),bank=d-width,rd=roadDist(x,y);
  const flood=smooth(0,120,bank),ridge=hill(x,y,260,245,250,106,-.48,42)+hill(x,y,106,477,155,180,.10,15)+hill(x,y,933,410,285,130,.48,32)+hill(x,y,1045,770,220,170,-.5,25);
  const bar=(1-smooth(31,65,Math.abs(y-460)))*(1-smooth(width*.72,width+10,d)),height=4+.006*(H-y)+flood*(6+ridge)-1.5*(1-smooth(-10,1,bank))+bar*1.1;
  const moisture=clamp(.24+.49*(1-smooth(-3,106,bank))+.10*(1-flood)-ridge*.0027);
  const wd=Math.max(...woodland.map(p=>signed(x,y,p))),canopy=smooth(-19,27,wd)*smooth(13,38,bank)*smooth(8,23,rd);
  // Water and crossing overlap: passable shallow water still has waterMask.
  const waterMask=1-smooth(-10,10,bank),crossingMask=bar,roadMask=1-smooth(8,23,rd);
  for(const [k,v] of Object.entries({height,moisture,canopy,roadMask,waterMask,crossingMask,villageMask:0,obstacleMask:0}))t[k].push(Math.round(v*1000)/1000);
 }
 return t
}

export function createCustom(config){
 const authored=config.landscape==='alder-reach';
 const fordAssault=authored&&config.objective==='crossing'&&!config.observer&&config.scenario==='ford-assault';
 if(authored&&(config.front!=='field'||config.campaign||!['battle','time','territory','crossing'].includes(config.objective)))throw Error('Ольховый брод: поле 1200×900 м, отдельное сражение без кампании.');
 if(!config.armies?.every(validArmy)||config.armies.length!==2)throw Error('Состав армии вне лимитов');
 if((!authored&&!Object.hasOwn(E.landscapes,config.landscape))||!['battle','time','territory','defend','breakthrough','crossing','assault','withdrawal'].includes(config.objective))throw Error('Неизвестные условия боя');
 if(config.objective==='crossing'&&!authored&&!['plain','valley','ridge','marsh'].includes(config.landscape))throw Error('Для переправы необходима река');let seconds=fordAssault?480:[360,900,1800].includes(config.seconds)?config.seconds:360;
 let width=FIELD_WIDTHS[config.front]??1400;let s=E.forMap(width,900).create(config.seed.trim().slice(0,80)||'Greyford',config.armies[0].roster,config.armies[1].roster,config.style,authored?'plain':config.landscape),F=E.forState(s);
 if(authored)s.terrain=alderReach();
 else if(!applyApprovedAlder(s,config))prepareFreshTerrain(s,F,config,boardCheck);
 for(let u of s.units){if(u.type==='guard')continue;equip(u,regiment(config.armies[u.side],u.id%100),F)}
 s.custom={version:2,rules:config.rules??'coordinated',config:JSON.parse(JSON.stringify({...config,seconds})),...(config.campaign?{campaign:{id:config.seed+'|campaign',stage:1,length:config.campaignLength===5?5:3,records:[],nextId:1000,resource:CAMPAIGN_POOL,route:null,baseEnemy:JSON.parse(JSON.stringify(config.armies[1]))}}:{})};
 s.aiVersion=4;s.difficulty=config.difficulty;s.fog=!!config.fog;s.objective=customObjective(config.objective,F,seconds,s.terrain);
 if(config.campaign)for(let u of s.units.filter(u=>u.side===0)){u.campaignId='R'+u.id;u.campaignCapacity=u.initial;u.campaignExperience=0}
 F.deployAI(s,1);if(config.observer)F.deployAI(s,0);
 if(fordAssault){
  const deployment=[
   [[470,405],[464,480],[397,488],[438,329],[422,562],[362,403]],
   [[706,521],[694,438],[767,389],[770,493],[813,325],[834,535]]
  ];
  s.objective.requireFarBank=true;
  s.objective.finishCapture=true;
  for(const u of s.units){
   const [x,y]=deployment[u.side][u.id%100];
   Object.assign(u,{x,y,a:u.side?Math.PI:0});
  }
 }
 F.refreshVisibility(s);return s;
}
export const FORD_ASSAULT_TITLE='Штурм переправы';
export function createFordAssault(){
 return createCustom({
  scenario:'ford-assault',seed:'The Ford Assault',landscape:'alder-reach',front:'field',
  style:'adaptive',difficulty:'commander',objective:'crossing',fog:false,campaign:false,observer:false,
  armies:[
   recipe(['spear','sword','sword','archer','crossbow']),
   recipe(['spear','pike','sword','archer','lightHorse'])
  ]
 });
}
export function campaignSummary(s){
 if(!s.custom?.campaign||!s.result)throw Error('Нет завершённого кампанийного боя');
 const men=s.units.filter(u=>u.side===0).map(u=>({id:u.campaignId,type:u.type,n:Math.max(0,Math.floor(u.n)),capacity:u.campaignCapacity??u.initial,initial:u.initial,experience:u.campaignExperience??0}));
 return {stage:s.custom.campaign.stage,operation:s.custom.campaign.route??null,seed:s.seed,result:s.result,loss:men.reduce((n,u)=>n+u.initial-u.n,0),men};
}
export function nextCampaign(s,decision,route='secure',priority=null){
 let c=s.custom?.campaign;if(!c||!s.result||c.stage>=campaignLength(s)||!['reinforce','recruit','rest'].includes(decision)||!Object.hasOwn(CAMPAIGN_ROUTES,route))throw Error('Переход недоступен');
 let options=campaignOptions(s);if(!Object.hasOwn(options.routes,route))throw Error('Операция недоступна после этого исхода');if(!options.canContinue)throw Error('Армия больше не боеспособна; кампания завершена');let record=campaignSummary(s),men=record.men.filter(u=>u.n>0||u.type==='guard').map(u=>({...u})),nextId=c.nextId,resource=options.resource,spent=0,reward=options.earned;
 // One fixed between-battle allocation: 80 replacements or a new 80-man militia.
 if(decision==='reinforce'){let left=Math.min(80,resource);for(let u of men.filter(u=>u.n>0||s.custom.config.campaignRules!=='mission-v2').sort((a,b)=>Number(b.id===priority)-Number(a.id===priority)||(a.n/a.capacity)-(b.n/b.capacity)||a.id.localeCompare(b.id))){let n=Math.min(left,Math.max(0,u.capacity-u.n));u.n+=n;left-=n;spent+=n}}
 else if(decision==='recruit'){if(resource<80)throw Error('Недостаточно резерва пополнения');if(men.filter(u=>u.type!=='guard').length>=12)throw Error('Нет места для нового полка');men.push({id:'R'+nextId++,type:'militia',n:80,capacity:80,initial:80,experience:0});spent=80}
 const oldConfig=s.custom.config,config=JSON.parse(JSON.stringify(oldConfig));config.seed=oldConfig.seed.split(' / ')[0]+' / '+(c.stage+1);config.landscape=CAMPAIGN_ROUTES[route].landscape;config.objective=CAMPAIGN_ROUTES[route].objective;config.seconds=360;config.observer=false;config.armies[1]=JSON.parse(JSON.stringify(c.baseEnemy||s.custom.config.armies[1]));if(route==='bold'){let a=config.armies[1];if(a.roster.length<12){let candidate={...a,roster:[...a.roster,'militia']};if(validArmy(candidate))config.armies[1]=candidate}}else{config.armies[1]=JSON.parse(JSON.stringify(s.custom.campaign.baseEnemy||s.custom.config.armies[1]))}
 const troops=men.filter(u=>u.type!=='guard'&&u.n>0);if(!troops.length)throw Error('Армия утратила все полки; кампания завершена');
 // Use normal engine setup, even if a decimated campaign has fewer than four regiments.
 let t=E.forMap(FIELD_WIDTHS[config.front]??1400,900).create(config.seed,troops.map(u=>u.type),config.armies[1].roster,config.style,config.landscape),F=E.forState(t);
 let blue=t.units.filter(u=>u.side===0),guard=men.find(u=>u.type==='guard');for(let i=0;i<blue.length;i++){let u=blue[i],v=u.type==='guard'?guard:troops[i];u.n=u.initial=v?.n||0;u.campaignId=v?.id||'R-guard';u.campaignCapacity=v?.capacity||E.types.guard.n;let previous=s.units.find(q=>q.campaignId===u.campaignId);u.campaignExperience=Math.min(3,(previous?.campaignExperience||0)+(previous&&previous.n>=1&&!previous.rout&&(config.campaignRules==="mission-v2"?((previous.causes?.melee||0)+(previous.causes?.missiles||0)>=1||(previous.causes?.activeCombat||0)>=5):((previous.causes?.melee||0)>0||(previous.causes?.missiles||0)>0||(E.types[previous.type].ammo||0)>previous.ammo||previous.contact>0))?1:0));if(previous){u.regimentQuality=previous.regimentQuality;u.regimentSize=previous.regimentSize;u.form=previous.form;u.cols=E.forms[u.form].cols;u.morale=F.clamp(E.types[u.type].morale+(QUALITIES[u.regimentQuality]?.morale||0),1,100);if(previous.customSpec)u.customSpec={...previous.customSpec}}if(u.campaignExperience){let base=E.types[u.type],q=QUALITIES[u.regimentQuality]||QUALITIES.regular;u.customSpec={...u.customSpec,skill:base.skill*q.skill*(1+u.campaignExperience*.025),discipline:base.discipline*q.discipline*(1+u.campaignExperience*.02)}}}
 for(let u of t.units.filter(u=>u.side===1&&u.type!=='guard'))equip(u,regiment(config.armies[1],u.id%100),F);
 t.custom={version:2,rules:s.custom.rules??'coordinated',config,campaign:{id:c.id,stage:c.stage+1,length:campaignLength(s),records:[...c.records,{...record,decision,route,priority,spent,reward,resourceAfter:resource-spent}],nextId,resource:resource-spent,route,baseEnemy:c.baseEnemy||s.custom.config.armies[1]}};t.aiVersion=4;t.difficulty=config.difficulty;t.fog=config.fog;t.objective=customObjective(config.objective,F,360,t.terrain);F.deployAI(t,1);F.refreshVisibility(t);return t;
}
