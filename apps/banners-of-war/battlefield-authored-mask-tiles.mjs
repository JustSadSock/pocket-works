// Integer world-grid alpha tiles. Geometry and LOD independent of camera.
// Pure module shared by the worker and qualification tests.
import {rasterAuthoredCrowns} from './battlefield-authored-crown-mask.mjs';
export const TILE=64,LEVELS=Object.freeze([1,2,4,8,16]),BUDGET=16*1048576;
export function maskTile(registry,level,i,j){
 if(!LEVELS.includes(level)||!Number.isInteger(i)||!Number.isInteger(j)||i<0||j<0)throw Error('Invalid tile key');
 const {width,height}=registry.bounds,x=i*TILE,y=j*TILE,w=Math.min(TILE,width-x),h=Math.min(TILE,height-y);
 if(w<=0||h<=0)throw Error('Tile outside field');
 return {key:level+':'+i+':'+j,level,i,j,x,y,w,h,bytes:w*h*level*level};
}
export function maskCoverage(registry,box,level){
 const {width,height}=registry.bounds;
 if(!LEVELS.includes(level)||![box.sx,box.sy,box.ex,box.ey].every(Number.isFinite)||box.sx>=box.ex||box.sy>=box.ey)throw Error('Invalid coverage');
 const sx=Math.max(0,box.sx),sy=Math.max(0,box.sy),ex=Math.min(width,box.ex),ey=Math.min(height,box.ey),out=[];
 if(ex<=sx||ey<=sy)return out;
 for(let j=Math.floor(sy/TILE);j<Math.ceil(ey/TILE);j++)for(let i=Math.floor(sx/TILE);i<Math.ceil(ex/TILE);i++)out.push(maskTile(registry,level,i,j));
 const cx=(sx+ex)/2,cy=(sy+ey)/2;
 return out.sort((a,b)=>Math.hypot(a.x+a.w/2-cx,a.y+a.h/2-cy)-Math.hypot(b.x+b.w/2-cx,b.y+b.h/2-cy)||a.j-b.j||a.i-b.i);
}
export function renderMaskTile(registry,tile){
 const t=maskTile(registry,tile.level,tile.i,tile.j),r=rasterAuthoredCrowns(registry,{x:t.x,y:t.y,w:t.w,h:t.h,scale:t.level});
 let visible=0;for(const a of r.data)if(a)visible++;
 return {...t,width:r.width,height:r.height,visible,data:visible?r.data:null};
}
