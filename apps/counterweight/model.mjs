export const masses=[1,2,3,5];
export const moment=p=>p.reduce((n,x,i)=>n+x*masses[i],0);
export function puzzle(id){
 if(id===1)return {target:4,count:1};
 if(id===2)return {target:15,count:2};
 if(id===3)return {target:36,count:3};
 const count=2+id%3;
 let z=(id^0x2ac19f3b)>>>0;
 const pick=n=>{z=(Math.imul(z,1664525)+1013904223)>>>0;return (z>>>12)%n;};
 const indices=[0,1,2,3], pins=[1,2,3,4,5,6];
 let target=0;
 for(let i=0;i<count;i++)target+=masses[indices.splice(pick(indices.length),1)[0]]*pins.splice(pick(pins.length),1)[0];
 return {target,count};
}
export const fresh=(id=1,best=0)=>({id,best,pins:[0,0,0,0]});
export function load(s){
 if(!s||!Number.isSafeInteger(s.id)||s.id<1||s.id>1e9||!Number.isSafeInteger(s.best)||s.best<0||s.best>s.id||!Array.isArray(s.pins)||s.pins.length!==4||s.pins.some(p=>!Number.isInteger(p)||p<0||p>6)||new Set(s.pins.filter(Boolean)).size!==s.pins.filter(Boolean).length)return fresh();
 if(s.pins.filter(Boolean).length>puzzle(s.id).count)return fresh(s.id,Math.min(s.best,s.id-1));
 return {id:s.id,best:s.best,pins:[...s.pins]};
}
export function solved(s){const p=puzzle(s.id);return s.pins.filter(Boolean).length===p.count&&moment(s.pins)===p.target;}
export function put(s,i,p){
 if(solved(s)||!Number.isInteger(i)||i<0||i>3||!Number.isInteger(p)||p<0||p>6)return s;
 const pins=[...s.pins]; if(pins[i]===p)return s;
 const other=p?pins.indexOf(p):-1;
 if(other>=0)pins[other]=pins[i];
 pins[i]=p;
 if(pins.filter(Boolean).length>puzzle(s.id).count)return s;
 const next={...s,pins};
 if(solved(next))next.best=Math.max(s.id,s.best);
 return next;
}
export const next=s=>solved(s)?fresh(Math.min(s.id+1,1e9),s.best):s;
