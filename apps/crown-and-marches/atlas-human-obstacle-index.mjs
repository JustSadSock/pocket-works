// Per-draw broad phase only. Exact existing circle and segment predicates.
import {segmentDistance} from './atlas-human-layout.mjs';
export class HumanObstacleIndex{
 constructor(cell=1){if(!(cell>0&&Number.isFinite(cell)))throw Error('Invalid obstacle cell');this.cell=cell;this.bins=new Map();this.queries=0;this.tests=0;this.items=0;this.references=0;}
 add(kind,item,bounds){const size=this.cell;let bins=this.bins.get(kind);if(!bins){bins=new Map();this.bins.set(kind,bins);}for(let y=Math.floor(bounds[1]/size);y<=Math.floor(bounds[3]/size);y++)for(let x=Math.floor(bounds[0]/size);x<=Math.floor(bounds[2]/size);x++){const k=x+':'+y;let list=bins.get(k);if(!list){list=[];bins.set(k,list);}list.push(item);this.references++;}this.items++;}
 circle(kind,x,y,r){this.add(kind,{x,y,r},[x-r,y-r,x+r,y+r]);}
 segment(kind,a,b){this.add(kind,{a,b},[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[0],b[0]),Math.max(a[1],b[1])]);}
 near(kind,x,y,margin){this.queries++;const bins=this.bins.get(kind);if(!bins)return false;const size=this.cell;for(let Y=Math.floor((y-margin)/size);Y<=Math.floor((y+margin)/size);Y++)for(let X=Math.floor((x-margin)/size);X<=Math.floor((x+margin)/size);X++)for(const q of bins.get(X+':'+Y)??[]){this.tests++;if(q.a?segmentDistance([x,y],q.a,q.b)<margin:Math.hypot(x-q.x,y-q.y)<q.r+margin)return true;}return false;}
 // Conservative geometry signature for queries strictly within one cell.
 // A bounding box outside the expanded cell cannot affect any point query.
 fieldOccupancy(x,y){
  const result=[],size=this.cell;
  for(const [kind,margin] of [['building',.04],['street',.07]]){
   const bins=this.bins.get(kind),seen=new Set();if(!bins)continue;
   for(let Y=Math.floor((y-margin)/size);Y<=Math.floor((y+1+margin)/size);Y++)for(let X=Math.floor((x-margin)/size);X<=Math.floor((x+1+margin)/size);X++)for(const q of bins.get(X+':'+Y)??[]){
    if(seen.has(q))continue;seen.add(q);
    const box=q.a?[Math.min(q.a[0],q.b[0]),Math.min(q.a[1],q.b[1]),Math.max(q.a[0],q.b[0]),Math.max(q.a[1],q.b[1])]:[q.x-q.r,q.y-q.r,q.x+q.r,q.y+q.r];
    if(box[2]<x-margin||box[0]>x+1+margin||box[3]<y-margin||box[1]>y+1+margin)continue;
    result.push(JSON.stringify(q.a?[kind,q.a,q.b]:[kind,q.x,q.y,q.r]));
   }
  }
  return [...new Set(result)].sort();
 }
 report(){return {items:this.items,references:this.references,queries:this.queries,tests:this.tests};}
}
export function townObstacleIndex(towns){const index=new HumanObstacleIndex();for(const t of towns){for(const b of t.buildings)index.circle('building',b.x,b.y,b.r);for(const row of t.streets)index.segment('street',row[0],row[1]);for(const w of t.walls)for(let k=0;k<w.ring.length;k++)index.segment('wall',w.ring[k],w.ring[(k+1)%w.ring.length]);for(const q of t.courtyards??[])index.circle('court',q.x,q.y,q.r);}return index;}
