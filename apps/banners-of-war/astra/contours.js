// Circle waypoints are outside the true expanded disk. The circumscribed
// octagon's chords clear that disk; every actual edge still gets queried.
export const contourBound=o=>o.shape==='circle'?o.radius:Math.hypot(o.length,o.width)/2;
export function contourExtent(o,ux,uy,pad){
 return o.shape==='circle'?o.radius+pad:Math.abs(ux*o.c+uy*o.s)*(o.length/2+pad)+Math.abs(-ux*o.s+uy*o.c)*(o.width/2+pad);
}
export function contourWaypoints(o,pad){
 const points=[];
 if(o.shape==='circle'){
  const r=(o.radius+pad)/Math.cos(Math.PI/8);
  for(let k=0;k<8;k++){const a=k*Math.PI/4;points.push({x:o.x+r*Math.cos(a),y:o.y+r*Math.sin(a)})}
 }else for(const u of [-1,1])for(const v of [-1,1]){
  const x=u*(o.length/2+pad),y=v*(o.width/2+pad);
  points.push({x:o.x+x*o.c-y*o.s,y:o.y+x*o.s+y*o.c});
 }
 return points;
}
// Only authored maps need a local candidate index: native scenes retain
// the old candidate ordering. Include all objects that intersect a bin.
export function contourNeighbourhood(contours){
 const bins=new Map(),cell=24;
 const visit=(x0,y0,x1,y1,fn)=>{for(let y=Math.floor(y0/cell);y<=Math.floor(y1/cell);y++)for(let x=Math.floor(x0/cell);x<=Math.floor(x1/cell);x++)fn(x+','+y)};
 for(const o of contours){
  const r=contourBound(o);
  visit(o.x-r,o.y-r,o.x+r,o.y+r,key=>{let list=bins.get(key);if(!list)bins.set(key,list=[]);list.push(o)});
 }
 // Nearby actors revisit the exact same cell rectangles for many
 // ticks. Cache only the ordered broad phase, never distances or hits.
 const regions=new Map();
 return (a,b,r)=>{
  const x0=Math.floor((Math.min(a.x,b.x)-r)/cell),x1=Math.floor((Math.max(a.x,b.x)+r)/cell);
  const y0=Math.floor((Math.min(a.y,b.y)-r)/cell),y1=Math.floor((Math.max(a.y,b.y)+r)/cell);
  const key=x0+','+y0+','+x1+','+y1;
  let list=regions.get(key);
  if(!list){
   const found=new Set();
   for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    const bin=bins.get(x+','+y);
    if(bin)for(const o of bin)found.add(o);
   }
   list=[...found];
   if(regions.size>=256)regions.delete(regions.keys().next().value);
   regions.set(key,list);
  }
  // The router may append its first hit, which lies outside the box
  // for some long sweeps. Do not leak that addition to another actor.
  return list.slice();
 };
}
