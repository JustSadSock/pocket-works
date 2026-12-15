// Cache one index per immutable native registry. Legacy grid coordinates and
// fresh canopy extents retain the exact original paint-selection semantics.
import {ObjectIndex} from './battlefield-components.mjs';
const cache=new WeakMap();
function build(registry){
 const entries=registry.trees.map((t,i)=>{
  const r=t.canopyRadius*2,x=t.paint[4],y=t.paint[5];
  return {id:t.id,components:{visual:{bounds:registry.fresh?[t.x-r,t.y-r,t.x+r,t.y+r]:[x,y,x,y]}},row:t.paint,index:i};
 });
 return new ObjectIndex(entries,{cell:32});
}
export function indexedTreePaintRows(registry,box){
 if(registry.source!=='native-atlas')throw Error('Native layout unavailable');
 let index=cache.get(registry);if(!index){index=build(registry);cache.set(registry,index)}
 const [ox,oy,bw,bh]=box,x0=Math.floor((ox-12)/5)*5,y0=Math.floor((oy-12)/5)*5;
 const q=registry.fresh?[ox,oy,ox+bw,oy+bh+10]:[x0,y0,ox+bw+10,oy+bh+10];
 return index.query(q).filter(e=>{
  const [x,y,r,,,]=e.row;
  if(registry.fresh)return x+r*2>ox&&x-r*2<ox+bw&&y+r*2>oy&&y-r*2<oy+bh+10;
  return e.row[4]>=x0&&e.row[4]<ox+bw+10&&e.row[5]>=y0&&e.row[5]<oy+bh+10;
 }).map(e=>e.row);
}
