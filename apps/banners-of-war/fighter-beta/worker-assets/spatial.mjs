// Coarse boxes only; original narrow-phase predicates still decide every contact.
export class SpatialBuckets {
 constructor(cell=2){if(!Number.isFinite(cell)||cell<=0)throw new RangeError('bad cell size');this.cell=cell;this.rows=new Map();this.home=new Map();}
 locate(x,y){return [Math.floor(x/this.cell),Math.floor(y/this.cell)];}
 move(u){
  const [x,y]=this.locate(u.x,u.y), p=this.home.get(u.index);
  if(p&&p.x===x&&p.y===y)return;
  if(p){p.set.delete(u);const row=this.rows.get(p.y);if(!p.set.size){row.delete(p.x);if(!row.size)this.rows.delete(p.y);}}
  let row=this.rows.get(y);if(!row)this.rows.set(y,row=new Map());
  let set=row.get(x);if(!set)row.set(x,set=new Set());
  set.add(u);this.home.set(u.index,{x,y,set});
 }
 anyInBox(x,y,X,Y,predicate){
  const a=Math.floor(x/this.cell),b=Math.floor(y/this.cell),c=Math.floor(X/this.cell),d=Math.floor(Y/this.cell);
  for(let row=b;row<=d;row++){const cells=this.rows.get(row);if(!cells)continue;for(let col=a;col<=c;col++){const cell=cells.get(col);if(cell)for(const u of cell)if(predicate(u))return true;}}
  return false;
 }
 box(x,y,X,Y){
  const [a,b]=this.locate(x,y),[c,d]=this.locate(X,Y),out=[];
  for(let row=b;row<=d;row++){const cells=this.rows.get(row);if(!cells)continue;for(let col=a;col<=c;col++){const cell=cells.get(col);if(cell)for(const u of cell)out.push(u);}}
  // Stable iteration equals the baseline's original spawn order, regardless of actor motion.
  return out.sort((p,q)=>p.index-q.index);
 }
}
