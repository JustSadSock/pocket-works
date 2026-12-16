// Versioned components: visual extent and physical contour are independent.
const freeze=o=>Object.freeze(o),finite=Number.isFinite;
const rectBounds=(x,y,l,w,a)=>{const dx=(Math.abs(Math.cos(a))*l+Math.abs(Math.sin(a))*w)/2,dy=(Math.abs(Math.sin(a))*l+Math.abs(Math.cos(a))*w)/2;return [x-dx,y-dy,x+dx,y+dy]};
export function object(id,kind,x,y,components={}){
 if(typeof id!=='string'||!id||typeof kind!=='string'||!kind||![x,y].every(finite))throw Error('Invalid object identity');
 const c=structuredClone(components),v=c.visual,p=c.physical;
 if(v&&(!Array.isArray(v.bounds)||v.bounds.length!==4||!v.bounds.every(finite)||v.bounds[0]>v.bounds[2]||v.bounds[1]>v.bounds[3]))throw Error('Invalid visual bounds');
 if(p){
  if(p.shape==='circle'){if(!finite(p.radius)||p.radius<=0)throw Error('Invalid physical circle')}
  else if(p.shape==='rect'){if(![p.length,p.width,p.angle].every(finite)||p.length<=0||p.width<=0)throw Error('Invalid physical rect')}
  else throw Error('Unknown physical shape');
 }
 const deep=o=>{if(o&&typeof o==='object'){Object.values(o).forEach(deep);freeze(o)}return o};
 return deep({id,kind,x,y,components:c});
}
export function adaptNativeRegistry(r){
 if(r.source!=='native-atlas')return freeze({schema:2,source:r.source,reason:r.reason,objects:freeze([])});
 const objects=[];
 for(const t of r.trees){const R=t.canopyRadius*2;objects.push(object(t.id,'tree',t.x,t.y,{visual:{asset:t.art,variant:t.variant,bounds:[t.x-R,t.y-R,t.x+R,t.y+R],layers:['shadow','canopy'],paint:t.paint},provenance:{source:'native-atlas',verified:'paint-parity'}}))}
 // Crofts have a genuine game-defined oriented footprint. Generic painted
 // houses do not yet have authoritative collision geometry.
 for(const h of r.houses){const b=rectBounds(h.x,h.y,h.length,h.width,h.angle),components={visual:{asset:h.art,variant:h.variant,bounds:[b[0]-3,b[1]-3,b[2]+3,b[3]+3],layers:['shadow','walls','roof'],role:h.role??null},provenance:{source:'native-atlas',verified:h.art==='croft-v1'?'native-footprint':'visual-only'}};
  if(h.art==='croft-v1')components.physical={shape:'rect',length:h.length,width:h.width,angle:h.angle,authority:'existing-croft'};
  objects.push(object(h.id,'house',h.x,h.y,components));
 }
 for(const q of r.stakes){const b=rectBounds(q.x,q.y,q.length,q.width,q.angle);objects.push(object(q.id,'stake',q.x,q.y,{visual:{asset:'atlas-stake',bounds:b,layers:['ground-prop']},provenance:{source:'native-atlas'}}))}
 return freeze({schema:2,source:r.source,seed:r.seed,bounds:r.bounds,objects:freeze(objects)});
}
const overlap=(a,b)=>a[0]<=b[2]&&a[2]>=b[0]&&a[1]<=b[3]&&a[3]>=b[1];
function bounds(o,channel){
 const p=o.components.physical;
 if(channel==='visual')return o.components.visual?.bounds??null;
 if(!p)return null;
 return p.shape==='circle'?[o.x-p.radius,o.y-p.radius,o.x+p.radius,o.y+p.radius]:rectBounds(o.x,o.y,p.length,p.width,p.angle);
}
export class ObjectIndex{
 constructor(objects,{cell=32}={}){
  if(!finite(cell)||cell<=0)throw Error('Invalid cell size');
  this.cell=cell;this.objects=objects.slice();this.byId=new Map();this.indices={visual:new Map(),physical:new Map()};
  for(const [i,o] of this.objects.entries()){
   if(this.byId.has(o.id))throw Error('Duplicate object '+o.id);this.byId.set(o.id,o);
   for(const channel of ['visual','physical']){const b=bounds(o,channel);if(!b)continue;this.cells(b,(key)=>{const bin=this.indices[channel].get(key)??[];bin.push(i);this.indices[channel].set(key,bin)})}
  }
 }
 cells(b,fn){const c=this.cell;for(let y=Math.floor(b[1]/c);y<=Math.floor(b[3]/c);y++)for(let x=Math.floor(b[0]/c);x<=Math.floor(b[2]/c);x++)fn(x+','+y)}
 // Compile the existing physical bins once for repeated movement queries.
 // Keep visual queries and their ordering independent of the fast path.
 physicalRows(){
  const rows=new Map(),boxes=this.objects.map(o=>bounds(o,'physical'));
  for(const [key,indices] of this.indices.physical){
   const [x,y]=key.split(',').map(Number);
   let row=rows.get(y);if(!row){row=new Map();rows.set(y,row)}
   row.set(x,indices);
  }
  return {rows,boxes,cell:this.cell};
 }
 get(id){return this.byId.get(id)??null}
 query(b,channel='visual'){
  if(!Object.hasOwn(this.indices,channel)||!Array.isArray(b)||b.length!==4||!b.every(finite)||b[0]>b[2]||b[1]>b[3])throw Error('Invalid query');
  const candidates=new Set();this.cells(b,key=>{for(const i of this.indices[channel].get(key)??[])candidates.add(i)});
  // Preserve input/paint order independent of spatial bin traversal.
  return Array.from(candidates).sort((a,b)=>a-b).map(i=>this.objects[i]).filter(o=>overlap(bounds(o,channel),b));
 }
}
