// Experimental static movement broad phase. Immutable input; no gameplay policy.
// Supports circles and oriented rectangles supplied by a qualified geometry
// provider. A tree canopy is NOT a trunk and cannot be passed as one.
const finite=Number.isFinite;
function slab(x,y,dx,dy,hx,hy){
 let lo=0,hi=1;
 if(Math.abs(dx)<1e-12){if(Math.abs(x)>hx)return false}
 else{const a=(-hx-x)/dx,b=(hx-x)/dx;lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));if(lo>hi)return false}
 if(Math.abs(dy)<1e-12){if(Math.abs(y)>hy)return false}
 else{const a=(-hy-y)/dy,b=(hy-y)/dy;lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b))}
 return lo<=hi;
}
export class StaticObstacleIndex{
 constructor(rows,{cell=8,maxPadding=2}={}){
  if(!finite(cell)||cell<1||!finite(maxPadding)||maxPadding<0||maxPadding>8)throw Error('Invalid index settings');
  this.cell=cell;this.maxPadding=maxPadding;this.bins=new Map();this.count=0;
  const ids=new Set();
  for(const r of rows){
   if(typeof r.id!=='string'||ids.has(r.id)||![r.x,r.y].every(finite))throw Error('Invalid obstacle identity');ids.add(r.id);
   const o={x:r.x,y:r.y,circle:r.shape==='circle',hx:0,hy:0,c:1,s:0};
   if(o.circle){if(!finite(r.radius)||r.radius<=0)throw Error('Invalid circle');o.hx=o.hy=r.radius}
   else if(r.shape==='rect'){if(![r.length,r.width,r.angle].every(finite)||r.length<=0||r.width<=0)throw Error('Invalid rectangle');o.hx=r.length/2;o.hy=r.width/2;o.c=Math.cos(r.angle);o.s=Math.sin(r.angle)}
   else throw Error('Unsupported obstacle');
   const pad=maxPadding,rx=o.circle?o.hx+pad:Math.abs(o.c)*(o.hx+pad)+Math.abs(o.s)*(o.hy+pad),ry=o.circle?o.hy+pad:Math.abs(o.s)*(o.hx+pad)+Math.abs(o.c)*(o.hy+pad);
   if(rx>1000||ry>1000)throw Error('Unbounded obstacle extent');
   for(let y=Math.floor((o.y-ry)/cell);y<=Math.floor((o.y+ry)/cell);y++){
    let row=this.bins.get(y);if(!row)this.bins.set(y,row=new Map());
    for(let x=Math.floor((o.x-rx)/cell);x<=Math.floor((o.x+rx)/cell);x++){let bin=row.get(x);if(!bin)row.set(x,bin=[]);bin.push(o)}
   }
   this.count++;
  }
 }
 // Boolean hot path, no per-query arrays, sets, sorting, or hit allocation.
 // Rect padding expands the local axes; circle padding is an exact swept disk.
 blocked(ax,ay,bx,by,pad=0){
  if(!finite(ax)||!finite(ay)||!finite(bx)||!finite(by)||!finite(pad)||pad<0||pad>this.maxPadding)throw Error('Invalid movement segment');
  const C=this.cell,x0=Math.floor(Math.min(ax,bx)/C),x1=Math.floor(Math.max(ax,bx)/C),y0=Math.floor(Math.min(ay,by)/C),y1=Math.floor(Math.max(ay,by)/C);
  const dx=bx-ax,dy=by-ay,len2=dx*dx+dy*dy;
  for(let iy=y0;iy<=y1;iy++){
   const row=this.bins.get(iy);if(!row)continue;
   for(let ix=x0;ix<=x1;ix++){
    const bin=row.get(ix);if(!bin)continue;
    for(let j=0;j<bin.length;j++){
     const o=bin[j],x=ax-o.x,y=ay-o.y;
     if(o.circle){const t=len2?Math.max(0,Math.min(1,-(x*dx+y*dy)/len2)):0,r=o.hx+pad;if((x+t*dx)**2+(y+t*dy)**2<=r*r)return true}
     else if(slab(x*o.c+y*o.s,-x*o.s+y*o.c,dx*o.c+dy*o.s,-dx*o.s+dy*o.c,o.hx+pad,o.hy+pad))return true;
    }
   }
  }
  return false;
 }
}
