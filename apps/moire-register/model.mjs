export const plates=['Синий','Киноварь'];
export const designs=['Прилив','Ветер','Кратер','Сад','Линия берега','Солнце'];
const setups=[[[2,0,0]], [[-2,1,0],[0,-2,0]], [[1,-2,1],[-2,1,0]], [[-2,-1,-1],[1,2,1]], [[3,-2,2],[-2,-3,-1]], [[-3,3,-2],[3,-2,2]]];
export function sequence(n){return setups[n].map(v=>[...v])}
export const clamp=(x)=>Math.max(-3,Math.min(3,x));
export const aligned=(values)=>values.every(v=>v.every(x=>x===0));
export const distance=(values)=>values.reduce((s,v)=>s+v.reduce((q,x)=>q+Math.abs(x),0),0);
export function loadState(raw){
 try{
 const {n,values,moves,proof,finished}=JSON.parse(raw);
 if(!Number.isInteger(n)||n<0||n>=setups.length||!Array.isArray(values)||values.length!==setups[n].length||!values.every(v=>Array.isArray(v)&&v.length===3&&v.every(x=>Number.isInteger(x)&&Math.abs(x)<=3))||!Number.isSafeInteger(moves)||moves<distance(setups[n])-distance(values))return null;
 return {n,values,moves,proof:proof===true&&aligned(values),finished:finished===true&&n===setups.length-1&&proof===true&&aligned(values)};
 }catch{return null}
}
export function fresh(n=0){return {n,values:sequence(n),moves:0,proof:false,finished:false}}
