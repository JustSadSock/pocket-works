// Original tileable material research. Values in sRGB base color, linear ORM and tangent-space normals.
const TAU=2*Math.PI,clamp=x=>Math.max(0,Math.min(1,x)),mix=(a,b,t)=>a+(b-a)*t,smooth=t=>t*t*(3-2*t);
function hash(x,y,seed){let v=Math.imul(x+seed,374761393)+Math.imul(y+seed,668265263);v=Math.imul(v^(v>>>13),1274126177);return ((v^(v>>>16))>>>0)/4294967295}
function noise(u,v,n,seed){let x=u*n,y=v*n,ix=Math.floor(x),iy=Math.floor(y),fx=smooth(x-ix),fy=smooth(y-iy),wrap=k=>(k%n+n)%n;return mix(mix(hash(wrap(ix),wrap(iy),seed),hash(wrap(ix+1),wrap(iy),seed),fx),mix(hash(wrap(ix),wrap(iy+1),seed),hash(wrap(ix+1),wrap(iy+1),seed),fx),fy)}
export const MATERIALS={wool:{rgb:[.38,.20,.28],rough:.92,metal:0,strength:.32},linen:{rgb:[.75,.69,.56],rough:.88,metal:0,strength:.24},leather:{rgb:[.38,.23,.13],rough:.57,metal:0,strength:.38},metal:{rgb:[.62,.65,.67],rough:.31,metal:1,strength:.20},skin:{rgb:[.65,.44,.35],rough:.61,metal:0,strength:.12}};
function field(kind,u,v){let a=TAU*u,b=TAU*v,n=noise(u,v,13,37),f=noise(u,v,48,71),g=noise(u,v,6,17);
 if(kind==='wool'){let drift=(noise(u,v,5,101)-.5),t=Math.sin(18*a+9*b+1.8*drift),warp=Math.sin(38*a+1.3*drift),weft=Math.sin(38*b+1.1*drift);return [.52+.034*t+.026*warp*weft+.23*(n-.5)+.12*(f-.5)+.13*(g-.5),.76+.18*(n-.5)+.02*t];}
 if(kind==='linen'){let drift=noise(u,v,7,91)-.5,warp=Math.sin(34*a+1.7*drift),weft=Math.sin(34*b+1.3*drift),weave=warp*weft;return [.50+.045*weave+.018*(warp+weft)+.18*(n-.5)+.09*(g-.5),.78+.14*(g-.5)+.025*weave];}
 if(kind==='leather'){let grain=.65*f+.35*n;return [.50+.23*(grain-.5)+.10*(g-.5),.53+.22*(grain-.5)];}
 if(kind==='metal'){let brush=Math.sin(43*b+.45*Math.sin(5*a));return [.50+.045*brush+.04*(n-.5),.34+.095*brush+.12*(g-.5)];}
 return [.50+.08*(n-.5)+.06*(g-.5)+.035*(f-.5),.62+.12*(g-.5)+.04*(n-.5)];
}
export function maps(kind,size=256){if(!MATERIALS[kind]||!Number.isInteger(size)||size<32||size>512)throw Error('Invalid material study');const p=MATERIALS[kind],color=new Uint8Array(size*size*4),roughness=new Uint8Array(color.length),normal=new Uint8Array(color.length);const byte=x=>Math.round(255*clamp(x));
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){let u=x/size,v=y/size,[h,r]=field(kind,u,v),dx=(field(kind,u+1/size,v)[0]-field(kind,u-1/size,v)[0])*p.strength,dy=(field(kind,u,v+1/size)[0]-field(kind,u,v-1/size)[0])*p.strength,i=4*(y*size+x),l=Math.hypot(dx,dy,1);for(let k=0;k<3;k++)color[i+k]=byte(p.rgb[k]*(.82+.36*h));normal[i]=byte(.5-dx/(2*l));normal[i+1]=byte(.5+dy/(2*l));normal[i+2]=byte(.5+1/(2*l));roughness[i]=255;roughness[i+1]=byte(p.rough+.48*(r-(kind==='wool'?.76:kind==='linen'?.78:kind==='leather'?.53:kind==='metal'?.34:.62)));roughness[i+2]=byte(p.metal);color[i+3]=normal[i+3]=roughness[i+3]=255;}
 return {size,color,roughness,normal};
}
