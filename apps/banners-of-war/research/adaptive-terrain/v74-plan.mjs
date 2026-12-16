import {TILE,tilesFor} from './adaptive-tiles.mjs';
// Conservative working set: pinned base, actual existing/candidate planes,
// and 20% slack for a replacement bundle and old visible fallback.
export function planLayered(rect,width,height,desired,budget,baseBytes,record){
 for(let level=desired;level>=2;level/=2){
  const available=budget-(level>2?baseBytes:0),span=TILE/level;
  const cols=Math.max(0,Math.ceil(Math.min(rect.ex,width)/span)-Math.floor(Math.max(0,rect.sx)/span)),rows=Math.max(0,Math.ceil(Math.min(rect.ey,height)/span)-Math.floor(Math.max(0,rect.sy)/span));
  if(level>2&&cols*rows>Math.max(16,Math.ceil(available/(TILE*TILE*4))*4))continue;
  const visible=tilesFor(rect,width,height,level);let reserve=0;
  for(const t of visible){const r=record(t);reserve+=t.bytes*(r?1+Number(!!r.foliage)+Number(!!r.buildings):3);}
  if(level>2&&reserve>available*.8)continue;
  const cx=(rect.sx+rect.ex)/2,cy=(rect.sy+rect.ey)/2;
  visible.sort((a,b)=>Math.hypot(a.x+a.w/2-cx,a.y+a.h/2-cy)-Math.hypot(b.x+b.w/2-cx,b.y+b.h/2-cy)||a.j-b.j||a.i-b.i);
  return {level,visible,reserve};
 }
 return {level:2,visible:[],reserve:0};
}
