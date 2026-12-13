export const mod=n=>(n+80)%8;
export const rings=[[0,2,1,4,3,7,5,6],[2,0,3,1,6,5,7,4],[1,3,2,5,4,6,0,7]];
export function trace(source, rot){
 const seq=[source];
 for(let i=0;i<3;i++) seq.push(mod(rings[i][mod(seq[i]-rot[i])]+rot[i]));
 return seq;
}
export function distanceTable(src,target){
 const q=[],d=new Int8Array(512).fill(-1);
 const encode=r=>64*r[0]+8*r[1]+r[2],decode=i=>[i>>6,(i>>3)&7,i&7];
 for(let k=0;k<512;k++) if(src.every((s,j)=>trace(s,decode(k))[3]===target[j])){d[k]=0;q.push(k);}
 for(let i=0;i<q.length;i++){
  const id=q[i],r=decode(id);
  for(let c=0;c<3;c++)for(const step of [-1,1]){
   const n=r.slice();n[c]=mod(n[c]+step);const k=encode(n);if(d[k]===-1){d[k]=d[id]+1;q.push(k);}
  }
 }
 return r=>d[encode(r)];
}
function make(seed,requested){
 let n=seed>>>0 || 23;
 const roll=()=>{n^=n<<13;n^=n>>>17;n^=n<<5;return (n>>>0)&7;};
 const src=[roll()];if(requested>1)src.push(mod(src[0]+2+(roll()%4)));
 const end=[roll(),roll(),roll()],target=src.map(s=>trace(s,end)[3]);
 const lookup=distanceTable(src,target),starts=[];
 for(let i=0;i<512;i++){const r=[i>>6,(i>>3)&7,i&7];if(lookup(r)===requested)starts.push(r);}
 if(starts.length===0) return make((seed+17)>>>0,requested-1);
 let start=starts[(n>>>0)%starts.length];
 if(requested===1){const preferred=[end[0],end[1],mod(end[2]-1)];if(lookup(preferred)===1)start=preferred;}
 return {src,target,start,par:requested,lookup};
}
const built=[make(44,1),make(83,3),make(382,4),make(1019,5),make(1935,6)];
export const makeCase=i=>i<5?built[i]:make(191+Math.imul(i-4,982451653),4+i%3);
export function hint(c,r){
 const d=c.lookup(r);
 for(let a=0;a<3;a++)for(const s of [1,-1]){
  const next=r.slice();next[a]=mod(next[a]+s);if(c.lookup(next)===d-1&&d>0)return {a,s};
 }
 return null;
}
