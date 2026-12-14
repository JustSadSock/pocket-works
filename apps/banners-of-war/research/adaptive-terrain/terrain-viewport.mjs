// Opt-in screen-space cache of native base+HD raster only.
// Dynamic annotations, roads, buildings and troops stay on the live canvas.
export const VIEWPORT_BUDGET=8*1048576;
export class TerrainViewport {
 constructor({createCanvas=()=>document.createElement("canvas"),budget=VIEWPORT_BUDGET}={}){
  this.createCanvas=createCanvas;this.budget=budget;this.surface=null;this.key=null;this.base=null;this.stable=false;this.valid=false;this.generation=0;
  this.metrics={direct:0,builds:0,hits:0,invalidations:0,bypasses:0};
 }
 invalidate(){this.generation++;this.key=null;this.base=null;this.stable=false;this.valid=false;this.metrics.invalidations++}
 dispose(){this.invalidate();if(this.surface){this.surface.width=1;this.surface.height=1;this.surface=null}}
 get status(){return {...this.metrics,bytes:this.surface?this.surface.width*this.surface.height*4:0,valid:this.valid}}
 draw(ctx,{width,height,base,key},paint){
  const m=ctx.getTransform();
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<=0||height<=0||width*height*4>this.budget||ctx.globalAlpha!==1||ctx.globalCompositeOperation!=="source-over"){
   if(this.surface||this.key!==null)this.dispose();this.metrics.bypasses++;return paint(ctx)
  }
  const fullKey=JSON.stringify([key,width,height,m.a,m.b,m.c,m.d,m.e,m.f,ctx.imageSmoothingEnabled,ctx.imageSmoothingQuality]);
  if(fullKey!==this.key||base!==this.base){this.key=fullKey;this.base=base;this.stable=false;this.valid=false}
  const blit=()=>{ctx.save();try{ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(this.surface,0,0)}finally{ctx.restore()}};
  if(this.valid){this.metrics.hits++;blit();return true}
  const generation=this.generation;
  if(!this.stable){
   this.metrics.direct++;const stable=paint(ctx);
   if(generation===this.generation)this.stable=stable===true;
   return stable
  }
  // Never allocate or rebuild an extra viewport on every pan frame. Build
  // only on a repeated camera with a previously settled tile blend.
  try{
   this.surface??=this.createCanvas();
   if(this.surface.width!==width||this.surface.height!==height){this.surface.width=width;this.surface.height=height}
  }catch{this.dispose();this.metrics.bypasses++;return paint(ctx)}
  const g=this.surface.getContext("2d");
  if(!g){this.dispose();this.metrics.bypasses++;return paint(ctx)}
  g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation="source-over";g.clearRect(0,0,width,height);
  g.imageSmoothingEnabled=ctx.imageSmoothingEnabled;g.imageSmoothingQuality=ctx.imageSmoothingQuality;
  g.setTransform(m.a,m.b,m.c,m.d,m.e,m.f);
  this.metrics.builds++;
  const stable=paint(g);
  if(generation===this.generation){this.stable=stable===true;this.valid=this.stable}
  blit();return stable
 }
}
