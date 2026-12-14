// Exact native height expression; retain the full sample for unsupported maps.
// This is painting only. Movement and physics continue to use E.sample.
export function heightSampler(t,height,sample,riverX){
 if(!t.height?.length||t.lab||t.historical||!Number.isFinite(t.channelBase)||!Number.isFinite(t.channelGrade)||!(t.cell>0)||!(t.cols>=2)||!(t.rows>=2))return (x,y)=>sample(t,x,y).h;
 const q=t.height,cols=t.cols,rows=t.rows,cell=t.cell,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 return (x,y)=>{
  const xx=clamp(x/cell,0,cols-1),yy=clamp(y/cell,0,rows-1),i=Math.min(cols-2,Math.floor(xx)),j=Math.min(rows-2,Math.floor(yy)),a=xx-i,b=yy-j,k=j*cols+i;
  const h=q[k]*(1-a)*(1-b)+q[k+1]*a*(1-b)+q[k+cols]*(1-a)*b+q[k+cols+1]*a*b;
  const d=t.hasRiver===false?Infinity:Math.abs(x-riverX(t,y)),channel=clamp(d/33,0,1);
  return (t.channelBase+t.channelGrade*(height-clamp(y,0,height)))*(1-channel)+h*channel;
 };
}
