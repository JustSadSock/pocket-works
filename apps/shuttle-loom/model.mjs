export const N=5,ALL=(1<<25)-1;
export const masks=Object.freeze(Array.from({length:12},(_,k)=>Array.from({length:25},(_,i)=>{
 const r=i/5|0,c=i%5;return k<5?r===k:k<10?c===k-5:k===10?r===c:r+c===4;
}).reduce((m,v,i)=>m|(Number(v)<<i),0)));
export function distance(value){let m=value>>>0,n=0;while(m){m&=m-1;n++;}return n;}
const optimal=new Map();
for(let bits=0;bits<(1<<masks.length);bits++){
 let b=0;for(let i=0;i<masks.length;i++)if(bits&(1<<i))b^=masks[i];
 const n=distance(bits),old=optimal.get(b);if(!old||n<old.n)optimal.set(b,{n,bits});
}
export function hint(grid,target){const r=optimal.get(grid^target);if(!r||!r.n)return null;return {left:r.n,index:Math.log2(r.bits&-r.bits)};}
const tutorial=[masks[1]^masks[7],masks[2]^masks[8]^masks[10],masks[0]^masks[3]^masks[8]^masks[11]];
const banks=Array.from({length:8},()=>[]);
for(const [v,p] of optimal)if(p.n>=3&&p.n<=7&&distance(v)>=6&&distance(v)<=20)banks[p.n].push(v);
export function puzzle(number){
 if(!Number.isSafeInteger(number)||number<0||number>999999)throw new RangeError('Invalid pattern id');
 if(number<tutorial.length)return tutorial[number];
 const tier=3+Math.min(4,Math.floor((number-3)/3));
 let x=Math.imul(number+284791,2654435761);x^=x>>>16;x=Math.imul(x,2246822519);x^=x>>>13;
 const bank=banks[tier].length?banks[tier]:banks[5];return bank[(x>>>0)%bank.length];
}
export function fresh(id=0){puzzle(id);return {id,grid:0,history:[],assisted:false,earned:0};}
export function recover(o){
 if(!o||!Number.isSafeInteger(o.id)||o.id<0||o.id>999999||!Array.isArray(o.history)||o.history.length>512||o.history.some(i=>!Number.isInteger(i)||i<0||i>=12))return fresh();
 const grid=o.history.reduce((g,i)=>g^masks[i],0);
 return {...fresh(o.id),grid,history:o.history,assisted:o.assisted===true,earned:Number.isSafeInteger(o.earned)&&o.earned>=0&&o.earned<=1000000?o.earned:0};
}
export const solved=s=>s.grid===puzzle(s.id);
export function step(s,i){
 if(!Number.isInteger(i)||i<0||i>=12||solved(s)||s.history.length>=512)return s;
 const grid=s.grid^masks[i],history=[...s.history,i];
 return {...s,grid,history};
}
export function undo(s){if(!s.history.length)return s;const i=s.history.at(-1);return {...s,grid:s.grid^masks[i],history:s.history.slice(0,-1)};}
export function next(s){return solved(s)?{...fresh((s.id+1)%1000000),earned:Math.min(1000000,s.earned+1)}:s;}
