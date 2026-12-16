// V67: regular-lattice geometry fields. Authored road samples, not segments.
const MAX=1048576,PAD=12;
function splineAxis(x,n){
 const q=Math.max(0,Math.min(n-1,x+PAD)),i=Math.floor(q),t=q-i,z=1-t;
 const w0=z*z*z/6,w1=(t*t*(3*t-6)+4)/6,w2=(z*z*(3*z-6)+4)/6;
 return {i:[Math.max(0,i-1),i,Math.min(n-1,i+1),Math.min(n-1,i+2)],w:[w0,w1,w2,1-w0-w1-w2]};
}
function linearAxis(x,n){const q=Math.max(0,Math.min(n-1,x)),i=Math.floor(q);return {i,j:Math.min(n-1,i+1),t:q-i};}
// Lower envelope of equal-curvature squared-distance parabolas for each row.
function roadRow(points,xs,y,out,offset){
 const hull=[],starts=[];
 for(let i=0;i<points.length;){let p=points[i++],dy=y-p[1],d=dy*dy;while(i<points.length&&points[i][0]===p[0]){const q=points[i++],z=y-q[1],v=z*z;if(v<d){p=q;d=v;}}let cross=-Infinity;
  while(hull.length){const prev=hull[hull.length-1];cross=(p[0]+prev.x)/2+(d-prev.d)/(2*(p[0]-prev.x));if(cross>starts[starts.length-1])break;hull.pop();starts.pop();}
  starts.push(hull.length?cross:-Infinity);hull.push({x:p[0],d});
 }
 let j=0;for(let i=0;i<xs.length;i++){const x=xs[i];while(j+1<hull.length&&starts[j+1]<=x)j++;let best=Infinity;for(let k=Math.max(0,j-1);k<=Math.min(hull.length-1,j+1);k++){const a=hull[k],dx=x-a.x;best=Math.min(best,dx*dx+a.d);}out[offset+i]=Math.sqrt(best);}
}
const bounded=v=>Number.isFinite(v)&&Math.abs(v)<=1e6;
const vector=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(bounded);
export function prepareGeometry(s){
 const {rows,cols,cell,channel,canopy,coefficients,road}=s;
 if(![rows,cols].every(v=>Number.isInteger(v)&&v>=2&&v<=512)||!bounded(cell)||cell<.001||!vector(channel,rows)||!vector(canopy,rows*cols)||!Array.isArray(road)||!road.length||road.length>32768||!road.every(p=>vector(p,2)))throw Error('Invalid geometry scene');
 const stride=cols+2*PAD,n=(rows+2*PAD)*stride;
 for(const p of ['height','moisture','canopy'])if(!vector(coefficients?.[p],n))throw Error('Invalid spline coefficients '+p);
 const points=road.map(p=>p.slice()).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 function render(grid){
  const {x0,y0,ww,hh,w,h,roi}=grid;
  if(![x0,y0,ww,hh].every(bounded)||ww<=0||hh<=0||![w,h].every(v=>Number.isInteger(v)&&v>0&&v<=32768)||!Array.isArray(roi)||roi.length!==4||!roi.every(Number.isInteger))throw Error('Invalid geometry grid');
  const [l,t,r,b]=roi,nx=r-l,ny=b-t,nxny=nx*ny;if(l<0||t<0||r>w||b>h||nx<=0||ny<=0||nx>2048||ny>2048||nxny>MAX||ny*points.length>4000000)throw Error('Geometry window exceeds bounds');
  const xs=Array.from({length:nx},(_,i)=>x0+(i+l+.5)*ww/w),ys=Array.from({length:ny},(_,j)=>y0+(j+t+.5)*hh/h);
  const xa=xs.map(x=>splineAxis(x/cell,stride)),ya=ys.map(y=>splineAxis(y/cell,rows+2*PAD)),xl=xs.map(x=>linearAxis(x/cell,cols)),yl=ys.map(y=>linearAxis(y/cell,rows));
  const names=['height','moisture','canopy','canopyLinear','river','roadDistance'];const fields=Object.fromEntries(names.map(p=>[p,new Float64Array(nxny)]));
  const horizontal={};for(const p of ['height','moisture','canopy']){const a=coefficients[p],v=new Float64Array((rows+2*PAD)*nx);for(let j=0;j<rows+2*PAD;j++)for(let i=0;i<nx;i++){const X=xa[i];let sum=0;for(let xx=0;xx<4;xx++)sum+=a[j*stride+X.i[xx]]*X.w[xx];v[j*nx+i]=sum;}horizontal[p]=v;}
  for(let j=0;j<ny;j++){roadRow(points,xs,ys[j],fields.roadDistance,j*nx);const Y=ya[j],L=yl[j],cy=channel[L.i]+(ys[j]-L.i*cell)*(channel[L.j]-channel[L.i])/cell,river=L.i===L.j?channel[L.i]:ys[j]<=0?channel[0]:cy;
   for(let i=0;i<nx;i++){const M=xl[i],idx=j*nx+i;
    for(const p of ['height','moisture','canopy']){const a=horizontal[p];let value=0;for(let yy=0;yy<4;yy++)value+=a[Y.i[yy]*nx+i]*Y.w[yy];fields[p][idx]=p==='canopy'?Math.max(0,Math.min(1,value)):value;}
    fields.canopyLinear[idx]=(canopy[L.i*cols+M.i]*(1-M.t)+canopy[L.i*cols+M.j]*M.t)*(1-L.t)+(canopy[L.j*cols+M.i]*(1-M.t)+canopy[L.j*cols+M.j]*M.t)*L.t;
    fields.river[idx]=river;
   }
  }
  return {width:nx,height:ny,fields};
 }
 return {render};
}
