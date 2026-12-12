import {assets} from './croft-assets.js';
const cache=new Map;
export function drawCroftHouses(ctx,crofts,k,{sx,sy,ex,ey}){
 for(const h of crofts?.homes??[]){
  if(h.x<sx-9||h.y<sy-9||h.x>ex+9||h.y>ey+9)continue;
  const detail=k>=2?1:0,key=h.role+'|'+h.variant+'|'+detail;
  if(!cache.has(key))cache.set(key,assets[h.role][h.variant].art[detail].map(([w,p,col])=>{
   const path=new Path2D;path.moveTo(...p[0]);for(const xy of p.slice(1))path.lineTo(...xy);if(!w)path.closePath();
   return [w,path,'rgb('+col.join(',')+')'];
  }));
  ctx.save();ctx.translate(h.x,h.y);ctx.rotate(h.a);
  for(const [w,p,c] of cache.get(key)){
   if(w){ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke(p);}else{ctx.fillStyle=c;ctx.fill(p);}
  }
  ctx.restore();
 }
}
