// Exact V16 noise on an output window of the original sampling lattice.
const MAX_SAMPLES=1048576, MAX_FIELDS=32, MAX_VALUES=4194304;
function hash(i,j,c){let k=(Math.imul(i+95,374761393)+Math.imul(j+181,668265263)+c)>>>0;k=Math.imul(k^(k>>>13),1274126177)>>>0;return ((k^(k>>>16))&65535)/65535}
function axis(origin,span,n,first,last,scale,m){const idx=new Int32Array(last-first),u=new Float64Array(last-first);for(let a=first;a<last;a++){const z=((origin+(a+.5)*span/n)*scale)/m,i=Math.floor(z),v=z-i;if(i< -2147483648||i>2147483646)throw Error('Noise coordinate exceeds int32 lattice');idx[a-first]=i;u[a-first]=v*v*(3-2*v)}return {idx,u}}
export function noiseBatch({grid,fields}){
 const {x0,y0,ww,hh,w,h,roi}=grid;
 if(![x0,y0,ww,hh].every(Number.isFinite)||ww<=0||hh<=0||![w,h].every(v=>Number.isInteger(v)&&v>0&&v<=32768)||!Array.isArray(roi)||roi.length!==4||!roi.every(Number.isInteger))throw Error('Invalid noise grid');
 const [l,t,r,b]=roi,nx=r-l,ny=b-t,n=nx*ny;
 if(l<0||t<0||r>w||b>h||nx<=0||ny<=0||n>MAX_SAMPLES||!Array.isArray(fields)||!fields.length||fields.length>MAX_FIELDS||n*fields.length>MAX_VALUES)throw Error('Noise batch exceeds bounds');
 const names=new Set(),out=[];
 for(const f of fields){const {name,m,seed,sx=1,sy=1}=f;if(typeof name!=='string'||!name||names.has(name)||![m,sx,sy].every(Number.isFinite)||m<=0||!Number.isSafeInteger(seed))throw Error('Invalid noise field');names.add(name);
  const x=axis(x0,ww,w,l,r,sx,m),y=axis(y0,hh,h,t,b,sy,m),c=Math.imul(seed,104729)>>>0,values=new Float64Array(n);
  for(let j=0;j<ny;j++){const iy=y.idx[j],v=y.u[j];for(let i=0;i<nx;i++){const ix=x.idx[i],u=x.u[i];values[j*nx+i]=(hash(ix,iy,c)*(1-u)+hash(ix+1,iy,c)*u)*(1-v)+(hash(ix,iy+1,c)*(1-u)+hash(ix+1,iy+1,c)*u)*v}}
  out.push({name,values});
 }
 return {width:nx,height:ny,fields:out};
}
