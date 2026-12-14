export const stages=[[[0,1],[2,3]],[[1,2]],[[0,1],[2,3]],[[1,2]],[[0,1],[2,3]]];
export const gates=stages.flat();
export const input=[0,1,2,3];
export const code=a=>a.join('');
export function trace(mask,start=input){
 let lanes=[...start], k=0; const frames=[lanes];
 for(const s of stages){lanes=[...lanes];for(const [a,b] of s){if(mask&(1<<k))[lanes[a],lanes[b]]=[lanes[b],lanes[a]];k++;}frames.push(lanes);}
 return frames;
}
export const count=n=>n.toString(2).replace(/0/g,'').length;
const best=new Map();
for(let m=0;m<256;m++){const dest=code(trace(m).at(-1));if(!best.has(dest)||count(m)<count(best.get(dest)))best.set(dest,m);}
const targets=[...best.entries()].sort((a,b)=>count(a[1])-count(b[1])||a[0].localeCompare(b[0])).filter(([x])=>x!=='0123');
const authored=['1023','0213','1032','2103','3021','3210'];
export function job(n){
 const dest=authored[n]||targets[(n*11+7)%targets.length][0];
 return {dest:[...dest].map(Number),minimum:count(best.get(dest))};
}
export const verdict=(n,mask)=>{const j=job(n), out=trace(mask).at(-1);return{out,ok:code(j.dest)===code(out),minimum:j.minimum,crossings:count(mask)}};
