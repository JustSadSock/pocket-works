import {pickLevel,tilesFor} from './adaptive-tiles.mjs';
export function highDetailRequest(pack,rect,density,{limit=32,max=12}={}){
 if(!pack||pack.seed!=='alder-season-15'||typeof pack.revision!=='string'||![16,32,64,128].includes(limit)||!Number.isInteger(max)||max<1||max>16||![rect.sx,rect.sy,rect.ex,rect.ey,density].every(Number.isFinite)||density<=0)throw Error('Invalid detail request');
 const {width,height}=pack,level=pickLevel(density,8,limit),r={sx:Math.max(0,rect.sx),sy:Math.max(0,rect.sy),ex:Math.min(width,rect.ex),ey:Math.min(height,rect.ey)};
 const request={seed:pack.seed,signature:pack.signature,baseRevision:pack.revision,level,keys:[],remaining:0};
 if(level<16||r.ex<=r.sx||r.ey<=r.sy)return request;
 const span=512/level,nx=Math.ceil(r.ex/span)-Math.floor(r.sx/span),ny=Math.ceil(r.ey/span)-Math.floor(r.sy/span);
 if(nx*ny>256)throw Error('Detail viewport too large');
 const x=(r.sx+r.ex)/2,y=(r.sy+r.ey)/2;
 const missing=tilesFor(r,width,height,level).filter(t=>!pack.tiles[t.id]);
 missing.sort((a,b)=>Math.hypot(a.x+a.w/2-x,a.y+a.h/2-y)-Math.hypot(b.x+b.w/2-x,b.y+b.h/2-y)||a.j-b.j||a.i-b.i);
 request.keys=missing.slice(0,max).map(t=>t.id);request.remaining=missing.length-request.keys.length;return request;
}
