// Research: preserve the complete baked landscape; clip actor silhouettes
// against the same opaque canopy polygons used by the native painter.
// No terrain repaint, transparent full-screen layer, or physical collision.
import {getBattlefieldRegistry} from './battlefield-registry.mjs';
const CELL=16,MAX_RADIUS=8;
function makePath(t,width,height){
 const p=new Path2D();p.rect(-128,-128,width+256,height+256);
 const {x,y,canopyRadius:radius,grade:h,variant:kind}=t;
 for(let j=0;j<=16;j++){
  const a=j/16*Math.PI*2,lobe=.53*Math.cos((4+kind)*a+h*5)+.31*Math.cos((6+kind)*a-h*5)+.16*Math.sin((3+kind)*a+h*3);
  const r=radius*(.91+(.16+kind*.016)*lobe+.073*Math.cos(a-h*5)),xx=x+r*Math.cos(a),yy=y+r*.875*Math.sin(a);
  if(j)p.lineTo(xx,yy);else p.moveTo(xx,yy);
 }
 p.closePath();return p;
}
export class CrownOcclusion{
 constructor(){this.registry=null;this.bins=new Map();this.entries=[];this.builds=0;this.hits=0;this.pathsBuilt=0;this.queries=0;this.clipped=0;this.frameQueries=0;this.frameClipped=0;this.active=false}
 dispose(){this.registry=null;this.bins.clear();this.entries=[];this.active=false}
 begin(state,F){
  const r=getBattlefieldRegistry(state,F);this.frameQueries=this.frameClipped=0;
  if(r.source!=='native-atlas'){this.dispose();return false}
  this.active=true;
  if(this.registry===r){this.hits++;return true}
  this.registry=r;this.bins.clear();this.entries=[];this.builds++;
  for(const t of r.trees){
   const radius=t.canopyRadius*1.18,b=radius+MAX_RADIUS,e={t,radius,path:null};
   this.entries.push(e);
   for(let y=Math.floor((t.y-b)/CELL);y<=Math.floor((t.y+b)/CELL);y++)for(let x=Math.floor((t.x-b)/CELL);x<=Math.floor((t.x+b)/CELL);x++){
    const key=x+','+y;let bin=this.bins.get(key);if(!bin)this.bins.set(key,bin=[]);bin.push(e);
   }
  }
  return true;
 }
 masks(x,y,radius){
  if(!this.active)return null;
  this.queries++;this.frameQueries++;
  const bin=radius<=MAX_RADIUS?this.bins.get(Math.floor(x/CELL)+','+Math.floor(y/CELL)):this.entries;
  if(!bin)return null;
  let hits=null;
  for(const e of bin){
   const d=e.radius+radius;if(Math.abs(e.t.x-x)>d||Math.abs(e.t.y-y)>d)continue;
   if(!e.path){e.path=makePath(e.t,this.registry.bounds.width,this.registry.bounds.height);this.pathsBuilt++}
   (hits??=[]).push(e.path);
  }
  if(hits){this.clipped++;this.frameClipped++}
  return hits;
 }
 apply(ctx,paths){if(paths)for(const p of paths)ctx.clip(p,'evenodd')}
 get status(){return {builds:this.builds,hits:this.hits,trees:this.entries.length,pathsBuilt:this.pathsBuilt,queries:this.queries,clipped:this.clipped,frameQueries:this.frameQueries,frameClipped:this.frameClipped,bytes:0}}
}
