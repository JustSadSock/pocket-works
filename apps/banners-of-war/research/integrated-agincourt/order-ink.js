// One screen-space ink hierarchy for the map and the 60° view.
export function createOrderInk({ctx,projected,dpr}){
 const routes=[];
 function add(points,selected,kind){
  if(points.length>1)routes.push({points,selected,kind});
 }
 function traceProjected(points){
  ctx.beginPath();
  points.forEach((point,i)=>{
   const {x,y}=projected(point);
   if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);
  });
 }
 function endpoint(points,selected,draft,ink){
  const end=projected(points.at(-1));
  ctx.setLineDash([]);
  ctx.beginPath();
  if(draft){
   const {x,y}=end;
   ctx.moveTo(x,y-5);ctx.lineTo(x+5,y);ctx.lineTo(x,y+5);ctx.lineTo(x-5,y);ctx.closePath();
   ctx.fillStyle='#393127';ctx.fill();
  }else{
   let dx=0,dy=0,length=0;
   for(let i=points.length-2;i>=0&&length<2;i--){
    const previous=projected(points[i]);
    dx=end.x-previous.x;dy=end.y-previous.y;length=Math.hypot(dx,dy);
   }
   if(length<2)return;
   const x=dx/length,y=dy/length,tip=Math.min(length,selected?9:6),wing=selected?4.5:3;
   ctx.moveTo(end.x-x*tip-y*wing,end.y-y*tip+x*wing);
   ctx.lineTo(end.x,end.y);
   ctx.lineTo(end.x-x*tip+y*wing,end.y-y*tip-x*wing);
  }
  ctx.strokeStyle='#292620';ctx.lineWidth=selected?4.5:3;ctx.stroke();
  ctx.strokeStyle=ink;ctx.lineWidth=selected?2:1.1;ctx.stroke();
 }
 function paint(draft,trace=traceProjected){
  if(!routes.length&&!draft?.length)return;
  ctx.save();
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.lineCap='round';ctx.lineJoin='round';
  // Preserve queue order within each level. Selected ink wins at crossings.
  routes.sort((a,b)=>Number(a.selected)-Number(b.selected));
  for(const {points,selected,kind} of routes){
   const ink=selected?'#ffe2a0':kind==='assigned'?'#e6d8af':'#bdc7b4';
   ctx.globalAlpha=selected?1:.8;
   trace(points);
   ctx.setLineDash(kind==='stage'?[2,4]:[]);
   ctx.strokeStyle='#292620';ctx.lineWidth=selected?5:3;ctx.stroke();
   ctx.strokeStyle=ink;ctx.lineWidth=selected?2.6:1.35;ctx.stroke();
   endpoint(points,selected,false,ink);
  }
  if(draft?.length){
   const ink='#fff1cf';
   ctx.globalAlpha=1;
   trace(draft);
   ctx.setLineDash([5,5]);
   ctx.strokeStyle='#292620';ctx.lineWidth=5;ctx.stroke();
   ctx.strokeStyle=ink;ctx.lineWidth=2.5;ctx.stroke();
   endpoint(draft,true,true,ink);
  }
  ctx.restore();
 }
 return {add,paint};
}
