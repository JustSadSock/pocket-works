// A bounded bank of complete, full-resolution regional images. A stored
// raster is never displayed on the strength of its age, chart revision or
// a hash alone. Revalidate all recorded permissions AND visual inputs.
import {sameVisualSnapshot,retainedBakeAnchor} from './atlas-human-regional-bake.mjs';
const bytes=e=>e.canvas.width*e.canvas.height*4;
function detailCompatible(a,b){
 if([10,15,18,22,23,26,30,32,35,38,40,45,65].some(k=>(a>k)!==(b>k)))return false;
 // Unified woodland opacity varies continuously until scale 38.
 return !(a>18&&a<38)||a===b;
}
export class RasterStateBank{
 constructor(maxEntries=2,maxBytes=24*1024*1024){this.maxEntries=maxEntries;this.maxBytes=maxBytes;this.entries=[];this.hits=0;this.misses=0;this.checks=0;this.rejectScope=0;this.rejectCoverage=0;this.rejectVisual=0;this.evictions=0;this.peakBytes=0;this.auditCount=0;this.auditChanged=0;}
 clear(){this.entries=[];}
 remember(e){
  if(e.rasterRatio!==1||bytes(e)>this.maxBytes)return;
  this.entries=this.entries.filter(q=>q!==e);this.entries.push(e);
  while(this.entries.length>this.maxEntries||this.byteLength()>this.maxBytes){this.entries.shift();this.evictions++;}
  this.peakBytes=Math.max(this.peakBytes,this.byteLength());
 }
 byteLength(){return this.entries.reduce((n,e)=>n+bytes(e),0);}
 find({scope,terrain,geography,current,width,height,visible,scale,snapshotOf}){
  for(let i=this.entries.length-1;i>=0;i--){
   const e=this.entries[i];
   if(e.scope!==scope||e.terrain!==terrain||e.geography!==geography||e.rasterRatio!==1){this.rejectScope++;continue;}
   if(!detailCompatible(e.camScale,scale)||!retainedBakeAnchor(e,current,width,height,visible,scale)){this.rejectCoverage++;continue;}
   this.checks++;
   if(!sameVisualSnapshot(e.snapshot,snapshotOf(e))){this.rejectVisual++;continue;}
   this.hits++;this.remember(e);return e;
  }
  this.misses++;return null;
 }
 report(){return {entries:this.entries.length,bytes:this.byteLength(),peakBytes:this.peakBytes,hits:this.hits,misses:this.misses,checks:this.checks,rejectScope:this.rejectScope,rejectCoverage:this.rejectCoverage,rejectVisual:this.rejectVisual,evictions:this.evictions,auditCount:this.auditCount,auditChanged:this.auditChanged};}
}
