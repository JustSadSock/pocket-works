export const HOURS = 8;
export const KEY = 'pocket-works:night-glasshouse';
export const BEDS = [
 {name:'Камелии',lo:13,hi:20},
 {name:'Орхидеи',lo:16,hi:24}
];
export const VALVES = [
 {id:'rest',name:'Пауза',heat:[0,0],cost:0,dry:0,title:'Не расходует уголь'},
 {id:'west',name:'Левое',heat:[5,0],cost:2,dry:0,title:'Тепло левому крылу'},
 {id:'both',name:'Оба',heat:[3,3],cost:3,dry:0,title:'Мягкий общий обогрев'},
 {id:'east',name:'Правое',heat:[0,5],cost:2,dry:0,title:'Тепло правому крылу'},
 {id:'vent',name:'Сушить',heat:[-2,-2],cost:0,dry:4,title:'Сушит, но охлаждает'}
];
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
export function weather(seed){
 if(seed===1) return [[7,0,0],[6,0,1],[4,1,0],[2,1,0],[4,0,1],[6,0,1],[3,0,0],[6,0,0]];
 let z=seed>>>0;
 const rnd=n=>{z=(Math.imul(z,1664525)+1013904223)>>>0;return Math.floor(z/4294967296*n)};
 const base=[7,6,5,4,3,4,5,7];
 return base.map(t=>[t+rnd(5)-1,Number(rnd(5)===0),Number(rnd(3)===0)]);
}
export const start=(seed=1)=>({seed:seed>>>0,step:0,temps:[17,21],coal:13,dew:1,stress:[0,0],history:[]});
export function sim(s,id){
 const v=VALVES.find(v=>v.id===id);
 if(!v||s.step>=HOURS||s.coal<v.cost)return null;
 const [out,wind,fog]=weather(s.seed)[s.step];
 const temps=s.temps.map((t,i)=>Math.max(out,t-1-Number(out<5)-Number(t-out>=16)-Number(i===1&&wind)+v.heat[i]));
 const dew=clamp(s.dew+1+fog-v.dry-(id==='both'?1:0),0,9);
 const damage=temps.map((t,i)=>Math.max(0,BEDS[i].lo-t)+Math.max(0,t-BEDS[i].hi)+
  (dew>=5?(i===0?1:2)*Math.ceil((dew-4)/2):0));
 return { ...s,step:s.step+1,temps,coal:s.coal-v.cost,dew,
  stress:s.stress.map((x,i)=>x+damage[i]),history:[...s.history,id] };
}
export const score=s=>Math.max(0,100-4*(s.stress[0]+s.stress[1])+Math.min(4,s.coal));
export function restore(raw){
 if(!raw||!Number.isInteger(raw.seed)||raw.seed<0||raw.seed>0xffffffff||!Array.isArray(raw.history)||raw.history.length>HOURS)return null;
 let s=start(raw.seed);
 for(const id of raw.history){s=sim(s,id);if(!s)return null}
 return s;
}
export const timeLabel=i=>String((22+i)%24).padStart(2,'0')+':00';
