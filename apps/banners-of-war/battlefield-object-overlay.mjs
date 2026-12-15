// Research-only native overlay: bounded local raster, rebuilt on coverage or LOD change.
import {paintAtlasObjects} from './research/adaptive-terrain/painter-grain.mjs';
export class ObjectOverlay{
 constructor(maxLevel=4){this.maxLevel=maxLevel;this.key=null;this.terrain=null;this.cache=null;this.builds=0;this.hits=0}
 dispose(){if(this.cache){this.cache.canvas.width=this.cache.canvas.height=1}this.cache=null;this.terrain=null;this.key=null}
 draw(ctx,state,profile,rect,density){
  const {sx,sy,ex,ey}=rect;if(ex<=sx||ey<=sy)return;
  const level=Math.min(this.maxLevel,Math.max(1,Math.ceil(density/2)));
  const key=state.seed+'|'+profile.W+'x'+profile.H+'|'+level;
  // Cover the visible area plus a world-space halo; constrain the backing
  // raster to <=2048 per side and <=16 MiB.
  const old=this.cache;
  if(this.terrain!==state.terrain||this.key!==key||!old||sx<old.x||sy<old.y||ex>old.x+old.w||ey>old.y+old.h){
   this.dispose();
   const x=Math.max(0,Math.floor(sx-32)),y=Math.max(0,Math.floor(sy-32)),w=Math.min(profile.W-x,Math.ceil(ex-x+32)),h=Math.min(profile.H-y,Math.ceil(ey-y+32));
   const ratio=Math.min(level,2048/Math.max(w,h)),canvas=document.createElement('canvas');
   canvas.width=Math.ceil(w*ratio);canvas.height=Math.ceil(h*ratio);
   paintAtlasObjects(state,{width:profile.W,height:profile.H,sample:profile.sample,riverX:profile.riverX,box:[x,y,w,h],ratio,canvas,drawShadows:false});
   this.cache={x,y,w,h,ratio,canvas};this.terrain=state.terrain;this.key=key;this.builds++;
  }else this.hits++;
  const c=this.cache;ctx.drawImage(c.canvas,c.x,c.y,c.w,c.h);
 }
 get status(){const c=this.cache;return {builds:this.builds,hits:this.hits,bytes:c?c.canvas.width*c.canvas.height*4:0,ratio:c?.ratio??null}}
}
// Bounded sparse object tiles. Integer world anchoring; reuse across camera moves.
// Only the transparent upper layer changes; the same HD ground and shadows remain.
import {getBattlefieldRegistry} from './battlefield-registry.mjs';
import {indexedTreePaintRows} from './battlefield-paint-index.mjs';
const TILE=96,GUTTER=2,BUDGET=16*1048576;
export class SparseObjectOverlay{
 constructor(){this.terrain=null;this.key=null;this.tiles=new Map();this.bytes=0;this.builds=0;this.hits=0;this.empty=0;this.evicted=0;this.blits=0;this.level=1}
 dispose(){for(const t of this.tiles.values())if(t.canvas)t.canvas.width=t.canvas.height=1;this.tiles.clear();this.bytes=0;this.terrain=null;this.key=null}
 tile(state,F,r,level,i,j){
  const key=level+':'+i+':'+j,old=this.tiles.get(key);
  if(old){this.tiles.delete(key);this.tiles.set(key,old);this.hits++;return old}
  const x=i*TILE,y=j*TILE,w=Math.min(TILE,F.W-x),h=Math.min(TILE,F.H-y),pad=GUTTER/level,box=[x-pad,y-pad,w+2*pad,h+2*pad];
  // Conservative: use the painter's exact tree enumeration and check house extents.
  const hasTrees=indexedTreePaintRows(r,box).length>0,hasHouses=!state.terrain.crofts&&r.houses.some(o=>o.x+12>=x-pad&&o.x-12<=x+w+pad&&o.y+12>=y-pad&&o.y-12<=y+h+pad);
  let t={x,y,w,h,canvas:null,bytes:0};
  if(hasTrees||hasHouses){
   const canvas=document.createElement('canvas');canvas.width=w*level+2*GUTTER;canvas.height=h*level+2*GUTTER;
   paintAtlasObjects(state,{width:F.W,height:F.H,sample:F.sample,riverX:F.riverX,box,ratio:level,canvas,drawShadows:false});
   t.canvas=canvas;t.bytes=canvas.width*canvas.height*4;this.builds++;
   while(this.bytes+t.bytes>BUDGET&&this.tiles.size){const [k,v]=this.tiles.entries().next().value;this.tiles.delete(k);if(v.canvas){this.bytes-=v.bytes;v.canvas.width=v.canvas.height=1;this.evicted++}}
  }else this.empty++;
  this.tiles.set(key,t);this.bytes+=t.bytes;
  // Bound metadata even when the map is mostly empty.
  while(this.tiles.size>1024){const [k,v]=this.tiles.entries().next().value;this.tiles.delete(k);if(v.canvas){this.bytes-=v.bytes;v.canvas.width=v.canvas.height=1;this.evicted++}}
  return t;
 }
 draw(ctx,state,F,rect,density){
  const {sx,sy,ex,ey}=rect;if(ex<=sx||ey<=sy)return;
  const level=Math.min(4,Math.max(1,Math.ceil(density/2))),key=state.seed+'|'+F.W+'x'+F.H;
  if(this.terrain!==state.terrain||this.key!==key){this.dispose();this.terrain=state.terrain;this.key=key}
  this.level=level;this.blits=0;
  const r=getBattlefieldRegistry(state,F);if(r.source!=='native-atlas')return;
  for(let j=Math.floor(sy/TILE);j<Math.ceil(ey/TILE);j++)for(let i=Math.floor(sx/TILE);i<Math.ceil(ex/TILE);i++){
   const t=this.tile(state,F,r,level,i,j);if(!t.canvas)continue;
   const x=Math.max(sx,t.x),y=Math.max(sy,t.y),ex1=Math.min(ex,t.x+t.w),ey1=Math.min(ey,t.y+t.h),w=ex1-x,h=ey1-y;
   if(w<=0||h<=0)continue;
   ctx.drawImage(t.canvas,GUTTER+(x-t.x)*level,GUTTER+(y-t.y)*level,w*level,h*level,x,y,w,h);this.blits++;
  }
 }
 get status(){return {builds:this.builds,hits:this.hits,bytes:this.bytes,ratio:this.level,tiles:this.tiles.size,empty:this.empty,evicted:this.evicted,blits:this.blits}}
}
