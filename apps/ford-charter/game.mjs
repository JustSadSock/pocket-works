export const FIRST_SEED = 1217;
export const WEEKS = 8;
export const ORDERS = 2;
export const UPKEEP = 2;
export const REPAIR = 4;
export const SITES = [
  ['Мельница', 122, 116, 'mill'], ['Дубрава', 112, 254, 'wood'],
  ['Солеварня', 142, 388, 'saltworks'], ['Аббатство', 482, 95, 'abbey'],
  ['Ратуша', 502, 210, 'market'], ['Кузница', 466, 330, 'smith'],
  ['Пристань', 531, 423, 'port'],
].map(([name,x,y,icon])=>({name,x,y,icon}));
export const GOODS = [
  {name:'Зерно', icon:'grain'}, {name:'Дерево', icon:'timber'}, {name:'Соль',icon:'salt'},
];
export const CROSSINGS = [
  {name:'Камышовый брод',label:'Брод',x:306,y:126,icon:'ford',repair:'Настил',benefit:'Не тонет в паводок. Проезд всегда стоит 1.'},
  {name:'Верхний мост',label:'Мост',x:341,y:239,icon:'bridge',repair:'Опоры',benefit:'Отменяют надбавки. Проезд всегда стоит 2.'},
  {name:'Южный паром',label:'Паром',x:295,y:366,icon:'ferry',repair:'Канат',benefit:'Ходит при ветре. Переправа всегда стоит 1.'},
];
export const WEATHER = [
  {name:'Ясно',icon:'sun',costs:[1,3,2]},
  {name:'Дождь',icon:'rain',costs:[3,3,2]},
  {name:'Паводок',icon:'flood',costs:[null,4,3]},
  {name:'Ветер',icon:'wind',costs:[2,3,null]},
];
export const CHARTERS = [
  {name:'Купеческая хартия',description:'Торговый союз велит увеличить оборот.',jobs:14,towns:3,silver:40},
  {name:'Хартия общин',description:'Старосты просят не забывать ни один город.',jobs:13,towns:4,silver:37},
  {name:'Казначейская хартия',description:'Короне важнее всего прибыль.',jobs:12,towns:3,silver:49},
];
export const EDGES = [
  [0,1,1,'M122 116 Q77 173 112 254'],[1,2,1,'M112 254 Q168 316 142 388'],
  [3,4,1,'M482 95 Q468 150 502 210'],[4,5,1,'M502 210 Q518 270 466 330'],
  [5,6,1,'M466 330 Q495 367 531 423'],[3,5,3,'M482 95 Q600 167 578 232 Q563 288 466 330'],
  [0,3,-1,'M122 116 C214 116 251 131 306 126 S418 93 482 95'],
  [1,4,-2,'M112 254 C210 255 280 239 341 239 S441 206 502 210'],
  [2,5,-3,'M142 388 C210 380 236 366 295 366 S390 345 466 330'],
];
function rng(seed) {
  let x=seed;
  return n=>{
    x=(x+0x6D2B79F5)>>>0;
    let t=Math.imul(x^(x>>>15),1|x);
    t=(t+Math.imul(t^(t>>>7),61|t))^t;
    return ((t^(t>>>14))>>>0)%n;
  };
}
export function makeCampaign(seed) {
  const rand=rng(seed), charter=seed===FIRST_SEED?0:rand(CHARTERS.length);
  let omitted=[3,4,5,6], previous=-1;
  const calendar=Array.from({length:WEEKS},(_,i)=>{
    if(i%4===0){
      omitted=[3,4,5,6];
      for(let j=3;j>0;j--){const k=rand(j+1);[omitted[j],omitted[k]]=[omitted[k],omitted[j]];}
    }
    const stock=GOODS.map(()=>1+rand(2));
    let weather=rand(4);
    if(weather===2 && previous===2) weather=1;
    previous=weather;
    const kind=rand(3), second=(kind+1+rand(2))%3;
    const towns=[3,4,5,6].filter(t=>t!==omitted[i%4]);
    const paired=rand(3)>0;
    const types=[kind,second,paired?kind:3-kind-second];
    const shift=rand(3);
    const jobs=towns.map((town,j)=>{
      const good=types[(j+shift)%3];
      return {id:i*3+j,town,good,reward:4+rand(5)+(town===6?1:0),until:Math.min(i+1,WEEKS-1)};
    });
    return {stock,weather,jobs};
  });
  if(seed===FIRST_SEED){
    calendar[0]={stock:[2,1,1],weather:0,jobs:[
      {id:0,town:3,good:0,reward:6,until:1},{id:1,town:4,good:1,reward:7,until:1},
      {id:2,town:6,good:1,reward:7,until:1}
    ]};
    calendar[1].weather=2;
  }
  return {charter,calendar};
}
export function createGame(seed) {
  const campaign=makeCampaign(seed);
  return {seed,campaign,week:0,orders:ORDERS,silver:9,stock:[...campaign.calendar[0].stock],
    repaired:[],delivered:[],served:[],expired:0,history:[]};
}
export const done=s=>s.week===WEEKS;
export const crossingCost=(s,i)=>s.repaired.includes(i)?(i===1?2:1):WEATHER[s.campaign.calendar[Math.min(s.week,WEEKS-1)].weather].costs[i];
export function route(s,from,to) {
  const distances=SITES.map(()=>Infinity), paths=SITES.map(()=>[]), visited=new Set();
  distances[from]=0;
  while(visited.size<SITES.length){
    let current=-1;
    for(let i=0;i<SITES.length;i++){
      if(!visited.has(i) && (current===-1 || distances[i]<distances[current])) current=i;
    }
    if(!Number.isFinite(distances[current])) return null;
    if(current===to) return {cost:distances[to], edges:paths[to]};
    visited.add(current);
    EDGES.forEach(([a,b,cost],id)=>{
      const next=a===current?b:b===current?a:-1;
      if(next<0 || visited.has(next)) return;
      const step=cost>0?cost:crossingCost(s,-cost-1);
      if(step!==null && distances[current]+step<distances[next]){
        distances[next]=distances[current]+step;
        paths[next]=[...paths[current],{id,reverse:b===current}];
      }
    });
  }
  return null;
}
export const activeJobs=s=>done(s)?[]:s.campaign.calendar
  .slice(Math.max(0,s.week-1),s.week+1).flatMap(w=>w.jobs)
  .filter(j=>j.until>=s.week&&!s.delivered.includes(j.id))
  .sort((a,b)=>a.until-b.until||a.id-b.id);
export function delivery(s,j) {
  const path=route(s,j.good,j.town);
  const reason=!s.orders?'На этой неделе не осталось указов.':
    !s.stock[j.good]?'На этой неделе товар закончился.':
    !path?'Нет открытого пути.':
    s.silver<path.cost?'Не хватает серебра на дорогу.':'';
  return {path,reason,net:path?j.reward-path.cost:0};
}
export function repairReason(s,i) {
  return s.repaired.includes(i)?'Эта переправа уже улучшена.':
    !s.orders?'На этой неделе не осталось указов.':
    s.silver<REPAIR?'Не хватает серебра на работы.':'';
}
export function step(s,a) {
  if(!a||done(s)) return s;
  if(a.type==='deliver'){
    const j=activeJobs(s).find(j=>j.id===a.id);
    if(!j) return s;
    const plan=delivery(s,j);
    if(plan.reason) return s;
    const stock=[...s.stock];stock[j.good]--;
    return {...s,stock,orders:s.orders-1,silver:s.silver+plan.net,delivered:[...s.delivered,j.id],
      served:s.served.includes(j.town)?s.served:[...s.served,j.town],
      history:[...s.history,{type:'deliver',id:j.id}]};
  }
  if(a.type==='repair'){
    if(!Number.isInteger(a.id)||!CROSSINGS[a.id]||repairReason(s,a.id)) return s;
    return {...s,orders:s.orders-1,silver:s.silver-REPAIR,repaired:[...s.repaired,a.id],
      history:[...s.history,{type:'repair',id:a.id}]};
  }
  if(a.type==='week'){
    const week=s.week+1;
    return {...s,week,orders:week===WEEKS?0:ORDERS,silver:Math.max(0,s.silver-UPKEEP),
      stock:week===WEEKS?[0,0,0]:[...s.campaign.calendar[week].stock],
      expired:s.expired+activeJobs(s).filter(j=>j.until===s.week).length,history:[...s.history,{type:'week'}]};
  }
  return s;
}
export function outcome(s) {
  const charter=CHARTERS[s.campaign.charter];
  const goals=[s.delivered.length>=charter.jobs,s.served.length>=charter.towns,s.silver>=charter.silver];
  return {won:goals.every(Boolean),goals,score:s.delivered.length*4+s.served.length*4+s.silver};
}
export function restore(data) {
  if(data?.version!==1||!Number.isInteger(data.seed)||data.seed<0||data.seed>0xFFFFFFFF||
      !Array.isArray(data.history)||data.history.length>WEEKS*(ORDERS+1)) return null;
  let s=createGame(data.seed);
  for(const action of data.history){
    const next=step(s,action);
    if(s===next) return null;
    s=next;
  }
  return s;
}
