// Research-only native overlay: bounded local raster, rebuilt on coverage or LOD change.
import {paintAtlasObjects} from './research/adaptive-terrain/painter-grain.mjs';
export class ObjectOverlay{
 constructor(){this.key=null;this.terrain=null;this.cache=null;this.builds=0;this.hits=0}
 dispose(){if(this.cache){this.cache.canvas.width=this.cache.canvas.height=1}this.cache=null;this.terrain=null;this.key=null}
 draw(ctx,state,profile,rect,density){
  const {sx,sy,ex,ey}=rect;if(ex<=sx||ey<=sy)return;
  const level=Math.min(4,Math.max(1,Math.ceil(density/2)));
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
