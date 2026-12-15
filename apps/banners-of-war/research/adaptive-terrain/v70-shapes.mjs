// Integer scan conversion compatible with Pillow 12.3.0 filled primitives.
// Adapted from Pillow src/libImaging/Draw.c (MIT-CMU). See v70-PILLOW-LICENSE.txt.
const F=Math.fround,round=x=>Math.sign(x)*Math.floor(Math.abs(x)+.5),down=x=>Math.sign(x)*Math.ceil(Math.abs(x)-.5);
export function ellipseSpans(pts,span){
 const [[x0,y0],[x1,y1]]=pts,a=x1-x0,b=y1-y0;
 if(a<0||b<0||a+b===0)return;
 if(a>4096||b>4096)throw Error('Ellipse exceeds safe integer bounds');
 const a2=a*a,b2=b*b,ab=a2*b2,delta=(x,y)=>Math.abs(a2*y*y+b2*x*x-ab);
 let x=a,y=b%2,prev=-1;
 for(;;){
  if(y!==prev){const l=x0+(a-x)/2,r=x0+(a+x)/2;span(l,y0+(b-y)/2,r);if(y!==0)span(l,y0+(b+y)/2,r);prev=y;}
  if(x===a%2&&y===b)break;
  let nx=x,ny=y+2,d=delta(nx,ny);
  if(x>1){let v=delta(x-2,y+2);if(d>v){nx=x-2;ny=y+2;d=v}v=delta(x-2,y);if(d>v){nx=x-2;ny=y;}}
  x=nx;y=ny;
 }
}
export function polygonSpans(pts,fullH,alpha,span){
 if(pts.length<2)return;
 const edges=[];
 function add(p,q){const [x0,y0]=p,[x1,y1]=q;edges.push({x0,y0,xmin:Math.min(x0,x1),xmax:Math.max(x0,x1),ymin:Math.min(y0,y1),ymax:Math.max(y0,y1),dx:y1===y0?0:F((x1-x0)/(y1-y0))});}
 for(let i=0;i<pts.length-1;i++){const [x,y]=pts[i],[u,v]=pts[i+1];if(i&&y===v&&y===pts[i-1][1]){if(u>x&&x>pts[i-1][0]){edges.at(-1).xmax=u;continue}if(u<x&&x<pts[i-1][0]){edges.at(-1).xmin=u;continue}}add(pts[i],pts[i+1]);}
 if(pts.at(-1)[0]!==pts[0][0]||pts.at(-1)[1]!==pts[0][1])add(pts.at(-1),pts[0]);
 const horiz=edges.filter(e=>e.ymin===e.ymax),slopes=edges.filter(e=>e.ymin!==e.ymax);
 let lo=Math.max(0,Math.min(fullH-1,...edges.map(e=>e.ymin))),hi=Math.min(fullH,Math.max(0,...edges.map(e=>e.ymax)));
 if(!alpha)for(const e of horiz)span(e.xmin,e.ymin,e.xmax);
 const at=(e,y)=>F(F((y-e.y0)*e.dx)+e.x0);
 for(let y=lo;y<=hi;y++){
  const xs=[];
  for(let i=0;i<slopes.length;i++){const e=slopes[i];if(y<e.ymin||y>e.ymax)continue;xs.push(at(e,y));if(y===e.ymax&&y<hi){xs.push(xs.at(-1));continue}if((y===e.ymin||y===e.ymax)&&e.dx!==0){for(let j=0;j<i;j++){const o=slopes[j];if((y!==o.ymin&&y!==o.ymax)||o.dx===0||round(xs.at(-1))!==round(at(o,y)))continue;const z=y+(y===e.ymax?-1:1);if(z<o.ymin||z>o.ymax)continue;const a=at(e,z),b=at(o,z),x=xs.at(-1);if(x>F(a+1)&&x>F(b+1))xs[xs.length-1]=round(Math.max(a,b))+1;else if(x<F(a-1)&&x<F(b-1))xs[xs.length-1]=round(Math.min(a,b))-1;break}}}
  xs.sort((a,b)=>a-b);
  if(alpha){let pos=xs.length?0:-1;const horizontal=()=>{for(const e of horiz){if(e.ymin!==y||(pos!==-1&&pos<e.xmin))continue;let a=e.xmin;if(pos>a){a=pos;if(e.xmax<a)continue}span(a,y,e.xmax);pos=e.xmax+1;}};for(let i=1;i<xs.length;i+=2){const end=down(xs[i]);if(end<pos)continue;horizontal();if(end<pos)continue;const start=Math.max(pos,round(xs[i-1]));if(end<start)continue;span(start,y,end);pos=end+1}horizontal();}
  else for(let i=1;i<xs.length;i+=2)span(round(xs[i-1]),y,down(xs[i]));
 }
}
