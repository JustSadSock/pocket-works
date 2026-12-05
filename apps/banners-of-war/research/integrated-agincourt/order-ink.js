import {terrainSections} from './route-terrain.js';

// One screen-space ink hierarchy for the map and the 60° view.
export function createOrderInk({ctx,projected,dpr,s,selected,draftMarch,annotationSpace}){
 const routes=[];
 let captionBox=null,pendingCaption=null,draftEndpointBox=null;
 const unit=selected.size===1?s.units.find(u=>selected.has(u.id)&&u.side===0&&!u.rout&&u.n>=1):null;
 function add(points,selected,kind,order){
  if(points.length>1)routes.push({points,selected,kind,order});
 }
 function warn(points,trace){
  const sections=terrainSections(s,unit,points);
  let strongest=null;
  for(const section of sections){
   trace(section.points);
   ctx.setLineDash([]);
   ctx.strokeStyle='#5a2e23';ctx.lineWidth=9;ctx.stroke();
   ctx.strokeStyle='#db8b61';ctx.lineWidth=7;ctx.stroke();
   if(!strongest||section.pace<strongest.pace)strongest=section;
  }
  return strongest;
 }
 function caption(section,occupied=[]){
  const {x,y}=projected(section.anchor);
  const width=ctx.canvas.width/dpr,height=ctx.canvas.height/dpr;
  if(x<0||y<0||x>width||y>height)return;
  ctx.font='600 12px system-ui, sans-serif';
  ctx.textAlign='left';ctx.textBaseline='middle';
  const w=ctx.measureText(section.label).width+14;
  let left=Math.max(6,Math.min(width-w-6,x+12)),cy=y>height-64?y-22:y+22;
  if(annotationSpace){
   const {compact,left:laneLeft,right,obstacles}=annotationSpace;
   if(compact&&right-laneLeft>=w)left=Math.max(laneLeft,Math.min(right-w,left));
   const boxes=obstacles.concat(occupied);
   if(!compact&&draftEndpointBox)boxes.push(draftEndpointBox);
   const intersects=(b,v,gap)=>left<b.x+b.w+gap&&left+w+gap>b.x&&v-10-gap<b.y+b.h&&v+11+gap>b.y;
   if(compact||boxes.some(b=>intersects(b,cy,0))){
    const blockers=boxes.filter(b=>left<b.x+b.w+3&&left+w+3>b.x);
    const edges=blockers.flatMap(b=>[b.y-14,b.y+b.h+13]).sort((a,b)=>Math.abs(a-cy)-Math.abs(b-cy));
    const positions=compact?[cy,y-22,...edges]:edges;
    const clear=positions.find(v=>v>=16&&v<=height-16&&!blockers.some(b=>intersects(b,v,3)));
    // Keep the terrain information when the current column offers no clear slot.
    if(clear!==undefined)cy=clear;
   }
  }
  captionBox={x:left,y:cy-10,w,h:21};
  ctx.fillStyle='#302722';ctx.fillRect(captionBox.x,captionBox.y,w,21);
  ctx.fillStyle='#ffc5a2';ctx.fillText(section.label,left+7,cy);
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
   draftEndpointBox={x:x-8,y:y-8,w:16,h:16};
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
  let warning=null;
  for(const {points,selected,kind,order} of routes){
   const ink=selected?'#ffe2a0':kind==='assigned'?'#e6d8af':'#bdc7b4';
   ctx.globalAlpha=selected?1:.8;
   if(unit&&selected&&order&&!order.nav&&order.target===undefined&&(order.kind==='move'||order.kind==='run'))warning=warn(points,trace);
   trace(points);
   ctx.setLineDash(kind==='stage'?[2,4]:[]);
   ctx.strokeStyle='#292620';ctx.lineWidth=selected?5:3;ctx.stroke();
   ctx.strokeStyle=ink;ctx.lineWidth=selected?2.6:1.35;ctx.stroke();
   endpoint(points,selected,false,ink);
  }
  if(draft?.length){
   const ink='#fff1cf';
   ctx.globalAlpha=1;
   const points=unit&&draftMarch?[unit,...draft]:draft;
   if(unit&&draftMarch)warning=warn(points,trace);
   trace(points);
   ctx.setLineDash([5,5]);
   ctx.strokeStyle='#292620';ctx.lineWidth=5;ctx.stroke();
   ctx.strokeStyle=ink;ctx.lineWidth=2.5;ctx.stroke();
   endpoint(draft,true,true,ink);
  }
  if(annotationSpace)pendingCaption=warning;
  else if(warning)caption(warning);
  ctx.restore();
 }
 return {add,paint,annotationSpace,paintCaption(occupied){
  if(pendingCaption)caption(pendingCaption,occupied);
  return captionBox;
 }};
}
