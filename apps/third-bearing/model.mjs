export const size=6,points=Array.from({length:36},(_,i)=>i),letters='ABCDEF';
export const xy=i=>({x:i%size,y:Math.floor(i/size)});
export const coord=i=>letters[i%size]+(Math.floor(i/size)+1);
export const ink=['#a04429','#22675d','#494b8c','#866019'];
const phase=[{stations:[0,5,30,35],answer:20}];
function random(s){let x=(s>>>0)||1;return ()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296;};}
function range(A,B){const a=xy(A),b=xy(B);return Math.round(Math.hypot(a.x-b.x,a.y-b.y));}
export const distance=(p,j,spot=p.answer)=>range(p.stations[j],spot);
export const matching=(p,signals)=>points.filter(i=>!p.stations.includes(i)&&signals.every(j=>distance(p,j,i)===distance(p,j)));
export const best=p=>{for(let n=1;n<=4;n++)for(let m=1;m<16;m++){const ids=[0,1,2,3].filter(j=>m&(1<<j));if(ids.length===n&&matching(p,ids).length===1)return n;}return 5;};
const names=['Седловина','Известковый склон','Сухое русло','Высокий мыс','Северный цирк','Междуречье','Слепой гребень'];
export function puzzle(id){
 if(id===0)return {...phase[0],id,name:names[0]};
 const r=random((id*747796405+285027)&0xffffffff);
 for(let attempt=0;attempt<300;attempt++){
  const stations=[Math.floor(r()*3),3+Math.floor(r()*3),30+Math.floor(r()*3),33+Math.floor(r()*3)];
  stations[Math.floor(r()*4)]=[6,11,24,29][Math.floor(r()*4)];
  const answer=points.filter(i=>!stations.includes(i))[Math.floor(r()*32)];
  const p={id,stations,answer,name:names[id%names.length]};
  const par=best(p);
  if(par>=2&&par<=4&&(id%4!==3||par>=3))return p;
 }
 return {...phase[0],id,name:names[id%names.length]};
}
export const fresh=(id=0,total=0,clean=0)=>({id,total,clean,signals:[],pin:null,misses:[],solved:false});
const isInt=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
const different=(a,max)=>Array.isArray(a)&&a.every(x=>isInt(x,max))&&new Set(a).size===a.length;
export function load(s){
 if(!s||!isInt(s.id,999999)||!isInt(s.total,s.id)||!isInt(s.clean,s.total))return fresh();
 const out=fresh(s.id,s.total,s.clean),p=puzzle(s.id);
 if(different(s.signals,3))out.signals=s.signals;
 if(isInt(s.pin,35)&&!p.stations.includes(s.pin))out.pin=s.pin;
 if(different(s.misses,35)&&s.misses.every(x=>x!==p.answer&&!p.stations.includes(x)))out.misses=s.misses;
 out.solved=s.solved===true&&out.pin===p.answer&&out.signals.length>0;
 return out;
}
export function scan(s,j){return !isInt(j,3)||s.solved||s.signals.includes(j)?s:{...s,signals:[...s.signals,j]};}
export function pin(s,i){return s.solved||!isInt(i,35)||puzzle(s.id).stations.includes(i)||s.misses.includes(i)?s:{...s,pin:i};}
export function confirm(s){
 if(s.solved||s.pin===null||s.signals.length===0)return s;
 if(s.pin===puzzle(s.id).answer)return {...s,solved:true};
 return {...s,misses:[...s.misses,s.pin],pin:null};
}
export const clean=s=>s.solved&&s.misses.length===0&&s.signals.length<=best(puzzle(s.id));
export function advance(s){return s.solved?fresh((s.id+1)%1000000,(s.id+1)%1000000===0?0:s.total+1,(s.id+1)%1000000===0?0:s.clean+Number(clean(s))):s;}
