// VII.3.3: infer narrow streets from facing parallel authoritative
// rectangle edges. Separate only opposing friendly marching streams.
// All movement goes through the existing body/contour solver.
const dot=(x,y,ax,ay)=>x*ax+y*ay;
export function detectStreets(objects){
 const streets=[];
 for(let i=0;i<objects.length;i++)for(let j=i+1;j<objects.length;j++){
  const a=objects[i],b=objects[j];
  if(Math.hypot(a.x-b.x,a.y-b.y)>90)continue;
  for(let k=0;k<2;k++){
   let ux=Math.cos(a.angle+k*Math.PI/2),uy=Math.sin(a.angle+k*Math.PI/2);
   if(ux<-.0001||Math.abs(ux)<.0001&&uy<0){ux=-ux;uy=-uy}
   const vx=-uy,vy=ux;
   const align=Math.abs(Math.cos(b.angle-a.angle)),perp=Math.abs(Math.sin(b.angle-a.angle));
   if(Math.max(align,perp)<.995)continue;
   const box=o=>{
    const c=Math.cos(o.angle),s=Math.sin(o.angle);
    const x=dot(o.x,o.y,ux,uy),y=dot(o.x,o.y,vx,vy);
    const r=(Math.abs(dot(c,s,ux,uy))*o.length+Math.abs(dot(-s,c,ux,uy))*o.width)/2;
    const t=(Math.abs(dot(c,s,vx,vy))*o.length+Math.abs(dot(-s,c,vx,vy))*o.width)/2;
    return {lo:x-r,hi:x+r,left:y-t,right:y+t};
   };
   const p=box(a),q=box(b),lo=Math.max(p.lo,q.lo),hi=Math.min(p.hi,q.hi);
   const left=Math.min(p.right,q.right),right=Math.max(p.left,q.left),width=right-left;
   if(width<3.2||width>12||hi-lo<9)continue;
   const mid=(left+right)/2;
   const prev=streets.find(z=>dot(z.ux,z.uy,ux,uy)>.999&&Math.abs(z.mid-mid)<.75&&Math.abs(z.width-width)<1&&lo<=z.hi+3&&hi>=z.lo-3);
   if(prev){prev.lo=Math.min(prev.lo,lo);prev.hi=Math.max(prev.hi,hi);prev.width=Math.min(prev.width,width)}
   else streets.push({ux,uy,vx,vy,lo,hi,mid,width});
  }
 }
 return streets;
}
export function updateStreetTraffic(grid){
 const {b,physics,streets}=grid;
 if(!streets?.length)return;
 const streams=[];
 for(const g of b.groups){
  const {u}=g,goal=u.order?.path?.[0];
  const old=g.street;g.street=null;
  if(!goal||u.order.nav||u.rout||u.contact||u.reshape||u.pendingArrival||!u.n||!['move','run','advance'].includes(u.order.kind))continue;
  for(const c of streets){
   const x=dot(u.x,u.y,c.ux,c.uy),y=dot(u.x,u.y,c.vx,c.vy),to=dot(goal.x,goal.y,c.ux,c.uy),ty=dot(goal.x,goal.y,c.vx,c.vy);
   if(Math.abs(y-c.mid)>c.width/2+10||Math.abs(ty-c.mid)>c.width/2+8)continue;
   const sign=to>c.hi+1?1:to<c.lo-1?-1:0;
   if(!sign)continue;
   const exit=sign>0?c.hi:c.lo,entry=sign>0?c.lo:c.hi;
   if((x-entry)*sign< -90||(x-exit)*sign>45)continue;
   let tail=Infinity,front=-Infinity,backSlot=0;
   for(let i=g.start;i<g.end;i++)if(b.hp[i]){
    const p=dot(b.x[i],b.y[i],c.ux,c.uy)*sign;
    tail=Math.min(tail,p);front=Math.max(front,p);backSlot=Math.min(backSlot,b.forward[i]);
   }
   const traversing=tail<exit*sign+5&&front>=entry*sign-90;
   const originalEligible=sign===(to>x?1:-1)&&(x-exit)*sign<=15;
   const previous=old?.c===c&&old.sign===sign&&old.goal===goal?old:null;
   if(!traversing&&!previous&&Math.abs(to-exit)>30)continue;
   streams.push({g,c,sign,old:previous,goal,traversing,tail,front,backSlot,originalEligible});
   break;
  }
 }
 for(const a of streams){
  const peers=streams.filter(z=>z.c===a.c&&z.g.u.side===a.g.u.side);
  if(!a.old&&!peers.some(z=>z!==a&&z.sign!==a.sign&&z.traversing))continue;
  const dense=a.old?.dense||peers.length>=3&&peers.some(z=>z.traversing);
  if(!dense&&(!a.originalEligible||!a.old&&!peers.some(z=>z!==a&&z.originalEligible&&z.sign!==a.sign)))continue;
  const c=a.c,exit=a.sign>0?c.hi:c.lo,to=dot(a.goal.x,a.goal.y,c.ux,c.uy);
  // A leading regiment must not reform across the outlet while its own
  // tail or a following regiment still needs that lane. Use a temporary
  // assembly area on its own side of the street, never change the order.
  const follower=peers.some(z=>z!==a&&z.sign===a.sign&&z.traversing&&dot(z.goal.x,z.goal.y,c.ux,c.uy)*a.sign>to*a.sign+6);
  const staging=!!dense&&(a.traversing||follower);
  const shift=Math.max(0,exit*a.sign+9-(to*a.sign+a.backSlot));
  a.g.street={c,sign:a.sign,goal:a.goal,dense:!!dense,staging,shift,hasFollower:follower};
  physics.stats.streetCommands=(physics.stats.streetCommands??0)+1;
 }
}
export function streetTarget(grid,i,goal){
 const {b}=grid,g=b.group[i],lane=g.street;
 if(!lane)return null;
 const {c,sign}=lane,r=grid.radius[i];
 const x=dot(b.x[i],b.y[i],c.ux,c.uy),y=dot(b.x[i],b.y[i],c.vx,c.vy);
 const entry=sign>0?c.lo:c.hi,exit=sign>0?c.hi:c.lo;
 const to=dot(goal.x,goal.y,c.ux,c.uy);
 if(lane.dense&&lane.staging&&(x-exit)*sign>4.5){
  const tx=to+sign*lane.shift;
  // Keep the leading formation clear of the outlet until the following
  // column passes. Trailing infantry march straight through. Mounted
  // files retain lateral clearance for their wider turns at the exit.
  const offset=lane.hasFollower?c.width/2+6:(r>1?c.width/2+4:0);
  const ty=dot(goal.x,goal.y,c.vx,c.vy)-sign*offset;
  grid.physics.stats.streetStagingTicks=(grid.physics.stats.streetStagingTicks??0)+1;
  return {x:tx*c.ux+ty*c.vx,y:tx*c.uy+ty*c.vy};
 }
 if((x-exit)*sign>4.5||!lane.dense&&(to-exit)*sign<-.5)return null;
 const center=c.mid-sign*c.width*.25;
 const half=Math.max(0,c.width*.25-r-(lane.dense&&r>1?.08:.12));
 let lateral=center+Math.max(-half,Math.min(half,b.lateral[i]*sign*.48));
 if(lane.dense){
  // Compress the number of files, not the distance between bodies.
  // Each original file maps monotonically to a physically sized lane.
  const cols=Math.max(1,g.u.cols),file=(i-g.start)%cols;
  // Straight mounted traffic can use the native 1.68m shoulder
  // clearance rather than the longitudinal horse length. Swept wall
  // checks still use the full physical radius and turning pairs retain
  // the ordinary anisotropic contact projection.
  const spacing=r>1?1.72:1.14;
  const lanes=Math.min(cols,1+Math.floor(2*half/spacing));
  const index=Math.min(lanes-1,Math.floor(file*lanes/cols));
  lateral=center+(index-(lanes-1)*.5)*spacing*sign;
  // Use a rolling forward target, not a common stopping point at the
  // entrance. Only resume the original slot after clearing the throat.
  const remaining=(exit-x)*sign;
  const advance=remaining>0?Math.min(14,remaining+8):Math.max(5,8+remaining);
  const tx=x+sign*advance;
  grid.physics.stats.streetRollingTicks=(grid.physics.stats.streetRollingTicks??0)+1;
  return {x:tx*c.ux+lateral*c.vx,y:tx*c.uy+lateral*c.vy};
 }
 // Align before entering the mouth, then keep a stable directional
 // lane through the whole passage. Do not drive toward a far slot
 // across the opposing stream.
 const approach=entry-sign*5;
 const targetX=(x-approach)*sign<-.5?approach:
    (x-entry)*sign<0&&Math.abs(y-lateral)>1?entry-sign*.3:exit+sign*5;
 const target={x:targetX*c.ux+lateral*c.vx,y:targetX*c.uy+lateral*c.vy};
 grid.physics.stats.streetActorTicks=(grid.physics.stats.streetActorTicks??0)+1;
 return target;
}
export function brakeStreet(grid,i,vx,vy){
 const {b}=grid,g=b.group[i],lane=g.street;
 if(!lane)return {x:vx,y:vy};
 const {c,sign}=lane,r=grid.radius[i],x=b.x[i],y=b.y[i];
 const a=dot(x,y,c.ux,c.uy);
 if(a<c.lo-(lane.dense?48:12)||a>c.hi+(lane.dense?48:8))return {x:vx,y:vy};
 const speed=dot(vx,vy,c.ux,c.uy)*sign;
 if(speed<=0)return {x:vx,y:vy};
 let cap=speed;
 const cell=grid.cell(x,y);
 for(const o of grid.offsets)for(let j=grid.head[cell+o]??-1;j>=0;j=grid.next[j]){
  if(i===j||j>=b.count||!b.hp[j]||b.group[j].u.side!==g.u.side)continue;
  const dx=b.x[j]-x,dy=b.y[j]-y,along=dot(dx,dy,c.ux,c.uy)*sign,side=Math.abs(dot(dx,dy,c.vx,c.vy));
  const gap=r+grid.radius[j];
  if(along<=0||along>(lane.dense?5.5:4.5)||side>gap*(lane.dense?.97:.78))continue;
  const room=along-Math.sqrt(Math.max(0,gap*gap-side*side))-(lane.dense?.18:.16);
  const ahead=Math.max(0,dot(b.vx[j],b.vy[j],c.ux,c.uy)*sign);
  cap=Math.min(cap,Math.max(0,ahead+room*(lane.dense?1.8:1.9)));
 }
 if(cap>=speed)return {x:vx,y:vy};
 grid.physics.stats.streetBrakes=(grid.physics.stats.streetBrakes??0)+1;
 return {x:vx-(speed-cap)*sign*c.ux,y:vy-(speed-cap)*sign*c.uy};
}
