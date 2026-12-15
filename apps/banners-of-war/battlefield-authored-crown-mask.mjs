// Port of the alpha channel in the recovered original Python canopy.tree.
// Authored visual occlusion only, NOT a trunk or collision footprint.
// Pixel-centred coordinates, original crop bounds, order, and quantization.
const smooth=(a,b,x)=>{const q=Math.max(0,Math.min(1,(x-a)/(b-a)));return q*q*(3-2*q)};
const hash=(i,j,seed)=>{let t=(Math.imul(i,374761393)+Math.imul(j,668265263)+Math.imul(seed,147073))>>>0;t=Math.imul(t^(t>>>13),1274126177)>>>0;return ((t^(t>>>16))&65535)/65535};
function value(u,v,period,seed){
 const p=u*period,q=v*period,i=Math.floor(p),j=Math.floor(q),x=smooth(0,1,p-i),y=smooth(0,1,q-j);
 return ((1-x)*hash(i,j,seed)+x*hash(i+1,j,seed))*(1-y)+((1-x)*hash(i,j+1,seed)+x*hash(i+1,j+1,seed))*y;
}
function treeAlpha(x,y,R,salt,style,rot,n,aa){
 const n2=value(x,y,8.5,salt+59),n3=value(x,y,19,salt+173),m=Math.atan2(y,x),dist=Math.hypot(x,y);
 const lobe=.51*Math.cos(n*m+rot)+.29*Math.cos((n+2)*m-rot*1.17)+.20*Math.sin((n-1)*m+rot*.7);
 const lean=.039*Math.cos(m-rot)+.052*Math.sin(2*m+rot);
 const margin=style==='A'?.15:style==='B'?.21:.12;
 const edge=Math.min(1,.90+1.66*lean+margin*lobe+.175*(n2-.48)+.085*(n3-.5));
 let a=1-smooth(-aa,aa,dist-edge);
 if(style==='B'){
  const n1=value(x,y,3.7,salt+41),airy=.27+.73*smooth(.30,.84,dist),span=Math.max(.45,1-2.7/R);
  const perforate=smooth(.59,.76,.59*n2+.41*n1)*smooth(.42,.62,n3)*airy*span;
  a*=1-perforate*.83;
 }
 return Math.floor(255*a);
}
export function rasterAuthoredCrowns(registry,{x,y,w,h,scale}){
 if(registry.source!=='approved-alder-authored'||![x,y,w,h,scale].every(Number.isFinite)||w<=0||h<=0||scale<=0||scale>32)throw Error('Invalid mask request');
 const W=Math.round(w*scale),H=Math.round(h*scale);
 if(W*H>4194304)throw Error('Mask budget exceeded');
 const data=new Uint8Array(W*H),trees=registry.objects.filter(o=>o.kind==='tree'&&o.x>=x-8&&o.x<=x+w+8&&o.y>=y-8&&o.y<=y+h+8).sort((a,b)=>a.y-b.y);
 for(const o of trees){
  const {radius,salt,variant:style}=o.components.visual,R=radius*scale,cx=(o.x-x)*scale,cy=(o.y-y)*scale;
  const left=Math.max(0,Math.floor(cx-R-2)),right=Math.min(W,Math.ceil(cx+R+2)),top=Math.max(0,Math.floor(cy-R-2)),bottom=Math.min(H,Math.ceil(cy+R+2));
  const rot=((salt*38431)%65521)/65521*2*Math.PI,n=4+salt%4,aa=Math.max(.015,.7/R);
  for(let py=top;py<bottom;py++)for(let px=left;px<right;px++){
   const a=treeAlpha((px+.5-cx)/R,(py+.5-cy)/(R*.875),R,salt,style,rot,n,aa);
   if(a){const i=py*W+px;data[i]=Math.floor((a*255+data[i]*(255-a)+127)/255)}
  }
 }
 return {width:W,height:H,data,trees:trees.length};
}
