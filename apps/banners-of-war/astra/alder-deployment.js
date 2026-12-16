// The approved map was authored before trunk collision. On the initial
// deployment only, relocate obstructed actors to the nearest legal local
// position, preserving the roster and every unobstructed actor. Preview
// and solver must use this exact same deterministic function.
import {createPhysicalQuery} from '../battlefield-physical.mjs';
const queries=new WeakMap(),cell=4;
export function repairAuthoredDeployment(b,F,snapshot){
 if(![2,3].includes(snapshot?.schema))return {moved:0,maxShift:0};
 let q=queries.get(snapshot);if(!q){q=createPhysicalQuery(snapshot);queries.set(snapshot,q)}
 const bins=new Map(),at=(x,y)=>Math.floor(x/cell)+','+Math.floor(y/cell);
 const active=i=>b.hp[i]&&!b.group[i].u.escaped&&!b.group[i].u.pendingArrival;
 const add=i=>{const key=at(b.x[i],b.y[i]);let bin=bins.get(key);if(!bin)bins.set(key,bin=new Set());bin.add(i);};
 for(let i=0;i<b.count;i++)if(active(i))add(i);
 let moved=0,maxShift=0;
 const blocked=(x,y,r)=>q.segment({x,y},{x,y},r).length>0;
 function available(i,x,y,r){
  if(x<r||y<r||x>F.W-r||y>F.H-r||blocked(x,y,r+.045))return false;
  const cx=Math.floor(x/cell),cy=Math.floor(y/cell);
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)for(const j of bins.get((cx+dx)+','+(cy+dy))??[]){
   if(j===i)continue;
   if(Math.hypot(x-b.x[j],y-b.y[j])<r+b.group[j].r+.025)return false;
  }
  return true;
 }
 for(let i=0;i<b.count;i++){
  if(!active(i))continue;
  const x=b.x[i],y=b.y[i],r=b.group[i].r;
  if(!blocked(x,y,r))continue;
  bins.get(at(x,y))?.delete(i);
  let result=null;
  // Rings at 25 cm, angle anchored to the actual formation direction.
  // Stable actor index and first valid point make preview/replay identical.
  for(let ring=1;ring<=48&&!result;ring++){
   const d=ring*.25,n=Math.max(12,Math.ceil(2*Math.PI*d/.25));
   for(let k=0;k<n;k++){
    const a=b.a[i]+k*2*Math.PI/n,px=Math.fround(x+d*Math.cos(a)),py=Math.fround(y+d*Math.sin(a));
    if(available(i,px,py,r)){result={x:px,y:py};break}
   }
  }
  if(!result)throw Error('Не удалось безопасно разместить бойца рядом с препятствием; измените развёртывание.');
  b.x[i]=result.x;b.y[i]=result.y;add(i);moved++;maxShift=Math.max(maxShift,Math.hypot(result.x-x,result.y-y));
 }
 return {moved,maxShift};
}
