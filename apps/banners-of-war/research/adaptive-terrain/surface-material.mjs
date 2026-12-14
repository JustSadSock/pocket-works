// World-space, band-limited microtexture. Pure painting: no movement masks modified.
const clamp=x=>Math.max(0,Math.min(1,x));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
function hash(x,y,s){let h=Math.imul(x,374761393)^Math.imul(y,668265263)^s;h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;}
function noise(x,y,s){const i=Math.floor(x),j=Math.floor(y),u=smooth(0,1,x-i),v=smooth(0,1,y-j);return mix(mix(hash(i,j,s),hash(i+1,j,s),u),mix(hash(i,j+1,s),hash(i+1,j+1,s),u),v)}
export function supportsSurface(t){return !!t?.height&&!t.lab&&!t.historical}
export function materialSampler(seed,ratio,t,riverX){
 const river=t.hasRiver!==false&&typeof riverX==='function', edge=Math.max(.22,.75/ratio);
 const fine=smooth(1.4,4,ratio),micro=smooth(5,14,ratio),ripple=smooth(2,6,ratio);
 const p=[58,104,109],s=[119,149,131],sand=[128,113,82];
 let y=0,channel=Infinity,ford=0;
 return {
  row(v){y=v;channel=river?riverX(t,y):Infinity;ford=t.roadCrossing?t.roadCrossing.kind==='ford'?1-smooth(.5,t.roadCrossing.lateral,Math.abs(y-t.ford)):0:Number.isFinite(t.ford)?1-smooth((t.fordWidth??42)*.46,(t.fordWidth??42)+8,Math.abs(y-t.ford)):0;},
  grain(x){const u=.866*x+.5*y,v=-.5*x+.866*y;
   return (noise(u/2.7,v/1.8,seed+54)-.5)*13+fine*(noise(u/.72,v/.53,seed+55)-.5)*6+micro*(noise(u/.21,v/.16,seed+56)-.5)*2.8;},
  water(x,r,k){const d=Math.abs(x-channel),a=1-smooth(11-edge,11+edge,d);if(a<=0)return;
   const shore=smooth(3,10,d),current=noise(x/8,y/27,seed),offset=x-channel;
   const flow=(noise(offset/.85,y/4.1,seed+58)-.5)*6+ripple*(noise(offset/.28,y/1.5,seed+59)-.5)*3;
   const lit=(current-.5)*11+flow;
   for(let c=0;c<3;c++){const deep=mix(p[c],s[c],shore*.78),shallow=mix(s[c],sand[c],.18+.24*shore+.10*current);r[k+c]=mix(r[k+c],mix(deep,shallow,ford*.82)+lit,a)}
  }
 };
}
