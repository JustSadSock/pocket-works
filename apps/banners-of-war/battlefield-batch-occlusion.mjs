// Batch native canopy occlusion. Preserve the original terrain pixels; draw
// Astra once to a bounded device-space buffer and erase canopy union once.
import {getBattlefieldRegistry} from './battlefield-registry.mjs';
const LIMIT=16*1048576;
function appendCrown(path,t){
 const {x,y,canopyRadius:radius,grade:h,variant:kind}=t;
 for(let j=0;j<=16;j++){
  const a=j/16*Math.PI*2,lobe=.53*Math.cos((4+kind)*a+h*5)+.31*Math.cos((6+kind)*a-h*5)+.16*Math.sin((3+kind)*a+h*3);
  const r=radius*(.91+(.16+kind*.016)*lobe+.073*Math.cos(a-h*5)),xx=x+r*Math.cos(a),yy=y+r*.875*Math.sin(a);
  if(j)path.lineTo(xx,yy);else path.moveTo(xx,yy);
 }
 path.closePath();
}
export class BatchCrownOcclusion{
 constructor(){this.registry=null;this.coverage=null;this.path=null;this.canvas=null;this.builds=0;this.hits=0;this.queries=0;this.masked=0;this.bypasses=0;this.crowns=0}
 dispose(){if(this.canvas)this.canvas.width=this.canvas.height=1;this.canvas=null;this.registry=null;this.coverage=null;this.path=null;this.crowns=0}
 prepare(state,F,box){
  const r=getBattlefieldRegistry(state,F);
  if(r.source!=='native-atlas'){this.dispose();return false}
  const c=this.coverage,{sx,sy,ex,ey}=box;
  if(this.registry===r&&c&&sx>=c.sx&&sy>=c.sy&&ex<=c.ex&&ey<=c.ey){this.hits++;return true}
  this.registry=r;this.coverage={sx:sx-24,sy:sy-24,ex:ex+24,ey:ey+24};
  const b=this.coverage;this.path=new Path2D();this.crowns=0;this.builds++;
  for(const t of r.trees){const R=t.canopyRadius*1.18;if(t.x+R<b.sx||t.x-R>b.ex||t.y+R<b.sy||t.y-R>b.ey)continue;appendCrown(this.path,t);this.crowns++}
  return true;
 }
 paint(ctx,state,F,box,draw){
  this.queries++;
  if(!this.prepare(state,F,box)||!this.crowns){this.bypasses++;return draw(ctx)}
  const w=ctx.canvas.width,h=ctx.canvas.height;
  if(w*h*4>LIMIT||!w||!h){this.bypasses++;return draw(ctx)}
  const canvas=this.canvas??=(document.createElement('canvas'));
  if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
  const g=canvas.getContext('2d'),m=ctx.getTransform();
  g.resetTransform();g.globalCompositeOperation='source-over';g.globalAlpha=1;g.clearRect(0,0,w,h);
  g.setTransform(m);g.imageSmoothingEnabled=ctx.imageSmoothingEnabled;g.imageSmoothingQuality=ctx.imageSmoothingQuality;
  const count=draw(g);
  // Identically wound opaque polygons form a union with the nonzero rule.
  // Destination-out removes actors, not the original terrain or UI.
  g.globalCompositeOperation='destination-out';g.globalAlpha=1;g.fillStyle='#000';g.fill(this.path,'nonzero');g.globalCompositeOperation='source-over';
  ctx.save();ctx.resetTransform();ctx.drawImage(canvas,0,0);ctx.restore();this.masked++;
  return count;
 }
 get status(){return {builds:this.builds,hits:this.hits,trees:this.registry?.trees.length??0,queries:this.queries,masked:this.masked,bypasses:this.bypasses,crowns:this.crowns,bytes:this.canvas?this.canvas.width*this.canvas.height*4:0}}
}
