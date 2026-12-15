// Compact, scoped mesh-only projection for non-interactive coarse frames.
// Every retained vertex belongs to the very root source used to rasterize the tile.
import {meshHeight} from './atlas-projection.mjs';
export class RootMeshProjection{
 constructor(plan,limit=4*1024*1024){this.plan=plan;this.limit=limit;this.bytes=0;this.meshes=new Map();this.cache=new Map();this.misses=0;this.fallbacks=0;}
 add(tile,terrain){
  const l=terrain.lods[0];if(!l||this.meshes.has(tile.key)||l.vertices.length!==l.rows*l.cols*3||l.rows<2||l.cols<2)throw Error('Invalid root mesh');
  if(this.bytes+l.vertices.byteLength>this.limit)throw Error('Root projection memory limit');
  this.meshes.set(tile.key,{tile,terrain:{bounds:terrain.bounds.slice(),lods:[{cols:l.cols,rows:l.rows,vertices:l.vertices.slice()}]}});this.bytes+=l.vertices.byteLength;
 }
 height(x,y){
  const key=x+':'+y;if(this.cache.has(key))return this.cache.get(key);
  const p=this.plan,cs=Math.sqrt(1-p.tilt*p.tilt),span=p.core/p.baseScale,z0=p.publicRange.minZ,z1=p.publicRange.maxZ;
  let best=null;
  // At tile seams, choose the source whose projected point lies in its own raster.
  const col=Math.floor(x/span),lo=Math.floor((y*cs-(z1-p.datum)*p.tilt)/span),hi=Math.floor((y*cs-(z0-p.datum)*p.tilt)/span);
  for(let row=lo;row<=hi;row++){
   const item=this.meshes.get(col+':'+row);if(!item)continue;
   const b=item.terrain.bounds;if(x<b[0]||x>b[2]||y<b[1]||y>b[3])continue;
   const z=meshHeight(item.terrain,0,x,y),py=y*cs-(z-p.datum)*p.tilt,r=item.tile.rect,gap=Math.max(0,r[1]-py,py-r[3]);
   if(!best||gap<best.gap)best={z,gap};
  }
  this.misses++;if(!best||best.gap>1e-6)this.fallbacks++;
  const z=best?.z??0;if(this.cache.size>=32768)this.cache.clear();this.cache.set(key,z);return z;
 }
 report(){return {bytes:this.bytes,meshes:this.meshes.size,queries:this.misses,seamFallbacks:this.fallbacks,cacheEntries:this.cache.size};}
 clear(){this.meshes.clear();this.cache.clear();this.bytes=0;}
}
