// V13: early reservation for intersecting friendly infantry paths.
// No relocation, no editing of commands, no collision exemption.
// Actual living body extents define the stopping and release distances.
const cross=(ax,ay,bx,by)=>ax*by-ay*bx;
export function crossingGeometry(a,b){
 const dot=a.dx*b.dx+a.dy*b.dy,det=cross(a.dx,a.dy,b.dx,b.dy);
 if(Math.abs(dot)>=.65||Math.abs(det)<.1)return null;
 const x=b.x-a.x,y=b.y-a.y;
 const ta=cross(x,y,b.dx,b.dy)/det,tb=cross(x,y,a.dx,a.dy)/det;
 // Only near finite route segments. A unit whose goal ends in the
 // intersection cannot promise to clear it, so do not reserve it.
 if(ta>Math.min(40,a.length)||tb>Math.min(40,b.length))return null;
 if(ta<-a.rear-b.front-b.rear-2||tb<-b.rear)return null;
 return {ta,tb};
}
function extent(b,g,dx,dy){
 let front=0,rear=0;
 for(let i=g.start;i<g.end;i++)if(b.hp[i]){
  const p=(b.x[i]-g.u.x)*dx+(b.y[i]-g.u.y)*dy;
  if(p>front)front=p;if(-p>rear)rear=-p;
 }
 return {front:front+.47,rear:rear+.47};
}
export function updateTraffic(b){
 const flow=b.friendlyFlow;
 const streams=[];
 for(const g of b.groups){
  g.crossingCap=Infinity;
  const {u,t,intent}=g,p=u.order?.path?.[0];
  if(!p||!intent||t.horse||u.rout||u.escaped||u.pendingArrival||u.contact||intent.hold||intent.withdraw||intent.engage||
   !['move','run','advance'].includes(u.order.kind)||u.n<=0)continue;
  const x=p.x-u.x,y=p.y-u.y,length=Math.hypot(x,y);
  if(length<2.5)continue;
  const dx=x/length,dy=y/length,e=extent(b,g,dx,dy);
  streams.push({g,x:u.x,y:u.y,dx,dy,length,...e});
 }
 for(let i=0;i<streams.length;i++)for(let j=i+1;j<streams.length;j++){
  let a=streams[i],h=streams[j];
  if(a.g.u.side!==h.g.u.side)continue;
  if((a.x-h.x)**2+(a.y-h.y)**2>70**2)continue;
  if(a.g.u.id>h.g.u.id){const tmp=a;a=h;h=tmp}
  // a has right-of-way; h waits upstream of the crossing corridor.
  const hit=crossingGeometry(a,h);
  if(!hit)continue;
  const side=extent(b,a.g,h.dx,h.dy);
  // Project the actual yielding formation across the priority path:
  // release only when the last priority body clears its whole width.
  const clearance=extent(b,h.g,a.dx,a.dy);
  if(hit.ta<-a.rear-clearance.rear-1.2)continue;
  if(a.length-hit.ta<a.rear+clearance.front+1.2)continue;
  // Already committed crossing formations should clear, not reverse.
  if(hit.tb<0)continue;
  const room=hit.tb-side.rear-h.front-2.2;
  const cap=Math.max(0,room*.8);
  if(cap<h.g.crossingCap){h.g.crossingCap=cap;flow.reservations++}
  if(cap<.1)flow.waitingGroups++;
 }
}
