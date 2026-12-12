// Alder's accepted fresh-forest model, ported in deterministic world metres.
// Original reset.py field()/generated(), shape.py safe_mask(), revised.py noise().
// The single stored canopy grid is authoritative for cover, speed and paint.
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(x,a));
const smooth=(a,b,x)=>{const q=clamp((x-a)/(b-a));return q*q*(3-2*q);};
const mix=(a,b,t)=>a+(b-a)*t;
export function crc32(s){
 let c=-1;for(const byte of new TextEncoder().encode(s)){c^=byte;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}
 return (c^-1)>>>0;
}
export function noise(x,y,m,s){
 x/=m;y/=m;const i=Math.floor(x),j=Math.floor(y),u=smooth(0,1,x-i),v=smooth(0,1,y-j);
 const h=(a,b)=>{let k=(Math.imul(a+95,374761393)+Math.imul(b+181,668265263)+Math.imul(s,104729))>>>0;k=Math.imul(k^(k>>>13),1274126177)>>>0;return ((k^(k>>>16))&65535)/65535;};
 return mix(mix(h(i,j),h(i+1,j),u),mix(h(i,j+1),h(i+1,j+1),u),v);
}
// CPython Random(int) first 53-bit draw. This preserves the ported source's
// exact seed, rotation and occupancy choice without platform-specific input.
function firstRandom(seed){
 const m=new Uint32Array(624);m[0]=19650218;
 for(let i=1;i<624;i++)m[i]=(Math.imul(1812433253,m[i-1]^(m[i-1]>>>30))+i)>>>0;
 let i=1;
 for(let n=0;n<624;n++){
  m[i]=((m[i]^Math.imul(m[i-1]^(m[i-1]>>>30),1664525))+seed)>>>0;
  if(++i>=624){m[0]=m[623];i=1;}
 }
 for(let n=0;n<623;n++){
  m[i]=((m[i]^Math.imul(m[i-1]^(m[i-1]>>>30),1566083941))-i)>>>0;
  if(++i>=624){m[0]=m[623];i=1;}
 }
 m[0]=0x80000000;
 const next=n=>{let y=(m[n]&0x80000000)|(m[n+1]&0x7fffffff),z=(m[n+397]^(y>>>1)^((y&1)?0x9908b0df:0))>>>0;z^=z>>>11;z^=(z<<7)&0x9d2c5680;z^=(z<<15)&0xefc60000;z^=z>>>18;return z>>>0;};
 return ((next(0)>>>5)*67108864+(next(1)>>>6))/9007199254740992;
}
const scatter=(ix,iy,s)=>{let h=Math.imul(ix,374761393)^Math.imul(iy,668265263)^s;h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;};
function roadDistance(road,x,y){
 let d=Infinity;for(let i=1;i<road.length;i++){
  const a=road[i-1],b=road[i],dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy;
  const u=len?clamp(((x-a.x)*dx+(y-a.y)*dy)/len):0;
  d=Math.min(d,(x-a.x-dx*u)**2+(y-a.y-dy*u)**2);
 }
 return Math.sqrt(d);
}
function clearance(t,profile,x,y){
 const water=t.hasRiver===false?1:smooth(18,28,Math.abs(x-profile.riverX(t,y)));
 if(!water)return 0;
 let safe=water*smooth(9,20,roadDistance(t.road??[],x,y));
 for(const q of t.settlements??[])safe*=smooth(9,20,Math.hypot(x-q.x,y-q.y));
 for(const q of t.fields??[]){
  // These are native crop strips, not the 14 Alder-specific house positions.
  const dx=x-q.x,dy=y-q.y,u=dx*Math.cos(.11)+dy*Math.sin(.11),v=-dx*Math.sin(.11)+dy*Math.cos(.11);
  safe*=smooth(4,18,Math.hypot(Math.max(0,Math.abs(u)-q.w/2),Math.max(0,Math.abs(v)-q.h/2)));
 }
 return safe;
}
function quantile(a,q){
 const sorted=a.slice().sort((a,b)=>a-b),v=(sorted.length-1)*clamp(q),i=Math.floor(v);
 return mix(sorted[i],sorted[Math.min(i+1,sorted.length-1)],v-i);
}
function make(t,profile,seedText,variant){
 const seed=crc32(seedText+'|new-forest-v1|'+variant),theta=mix(-.94,.94,firstRandom(seed)),a=Math.cos(theta),b=Math.sin(theta);
 const z0=Math.min(...t.height),span=Math.max(1,Math.max(...t.height)-z0), score=[],safe=[];
 for(let j=0,k=0;j<t.rows;j++)for(let i=0;i<t.cols;i++,k++){
  const x=i*t.cell,y=j*t.cell;
  const wx=(noise(x+171,y-223,167,seed+323)-.5)*195+(noise(x,y,76,seed+715)-.5)*59;
  const wy=(noise(x-88,y+415,143,seed+889)-.5)*185+(noise(x,y,62,seed+221)-.5)*66;
  const u=(x+wx)*a+(y+wy)*b,v=-(x+wx)*b+(y+wy)*a;
  const p=noise(u*.68,v*1.19,193,seed+209),m=noise(u*1.23-v*.18,v*.89+u*.17,91,seed+315),leaf=noise(u+47,v-184,42,seed+603),fine=noise(x*.95+y*.17,y,23,seed+931);
  const rich=1-Math.min(1,Math.abs(t.moisture[k]-.49)/.47),hh=(t.height[k]-z0)/span;
  score.push(.60*p+.28*m+.125*leaf+.055*fine+.085*rich+.035*smooth(.29,.76,hh));safe.push(clearance(t,profile,x,y));
 }
 const occupancy=.26+mix(-.035,.055,firstRandom(seed+381));
 const valid=score.filter((_,i)=>safe[i]>.72);if(!valid.length)return null;
 const threshold=quantile(valid,1-occupancy);
 return score.map((q,i)=>Math.round(clamp(.62+(q-threshold)*2.97)*safe[i]*1e9)/1e9);
}
export function applyAlderForest(state,profile,config){
 const t=state.terrain;
 if(!config.alderForestV1||config.campaign||t.approvedAlder||t.historical||t.lab||!t.height||t.alderForestV1)return false;
 // Preserve the release's symmetric-deployment fairness contract. Use
 // independent deterministic flavors, never mirror a riverbank or choose by outcome.
 for(let variant=0;variant<12;variant++){
  const canopy=make(t,profile,state.seed,variant);if(!canopy)break;
  const trial={...t,canopy,alderForestV1:{variant}};
  const opens=[0,0],count=[0,0];for(let side=0;side<2;side++)for(let y=220;y<=680;y+=20)for(let x=Math.ceil(profile.W*(side?.66:.16)/20)*20;x<=profile.W*(side?.84:.34);x+=20){
   const q=profile.sample(trial,x,y);opens[side]+=+(!q.wood&&!q.water);count[side]++;
  }
  if(opens.every((n,i)=>n/count[i]>=.26)&&Math.abs(opens[0]/count[0]-opens[1]/count[1])<=.23){state.terrain=trial;return true;}
 }
 return false;
}
const cache=new WeakMap();
export function alderForestCrowns(state,profile){
 const t=state.terrain;if(!t.alderForestV1)return null;
 if(cache.has(t))return cache.get(t);
 const seed=crc32(state.seed+'|new-forest-v1|'+t.alderForestV1.variant),out=[],bins=new Map(),stride=4.8,size=6;
 for(let j=0;j<profile.H/stride;j++)for(let i=0;i<profile.W/stride;i++){
  const x=i*stride+mix(.22,4.57,scatter(i,j,seed^17273)),y=j*stride+mix(.22,4.57,scatter(j,i,seed^82541));
  if(x>=profile.W||y>=profile.H)continue;
  const q=profile.sample(t,x,y);if(!q.wood||q.water||q.village||q.road||q.stakes)continue;
  const low=noise(x*.91+y*.11,y,21,seed+191),broad=noise(x,y,61,seed+522),shade=smooth(.25,.88,q.canopy+(low-.5)*.09);
  if(scatter(i,j,seed^9672)>=shade**1.41*(.42+.22*broad+.12*low))continue;
  const r=mix(1.25,3.5,scatter(i,j,seed^7137))*(.64+.6*smooth(.3,.90,q.canopy));
  if(clearance(t,profile,x,y)<.20)continue;
  const ix=Math.floor(x/size),iy=Math.floor(y/size),id=(x,y)=>x+','+y;
  let blocked=false;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)for(const [u,v,z] of bins.get(id(ix+dx,iy+dy))??[])if((x-u)**2+(y-v)**2<Math.max(1.6,(r+z)*.65)**2)blocked=true;
  if(blocked)continue;
  const salt=(scatter(i,j,seed^5271857)*0x4000000)|0,grade=scatter(i,j,seed^67913),s=noise(x+41,y-30,75,seed+313),kind=s<.39?2:s>.62?1:0;
  const tree=[x,y,r,grade,salt,kind];out.push(tree);
  const bin=id(ix,iy);if(!bins.has(bin))bins.set(bin,[]);bins.get(bin).push(tree);
 }
 out.sort((a,b)=>a[1]-b[1]);cache.set(t,out);return out;
}
