// Only replaces the old metre-cell noise. No palette, water, geometry or object changes.
const clamp=x=>Math.max(0,Math.min(1,x));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
function hash(x,y,seed){let h=Math.imul(x,374761393)^Math.imul(y,668265263)^seed;h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296}
function noise(x,y,seed){const i=Math.floor(x),j=Math.floor(y),u=smooth(0,1,x-i),v=smooth(0,1,y-j);return mix(mix(hash(i,j,seed),hash(i+1,j,seed),u),mix(hash(i,j+1,seed),hash(i+1,j+1,seed),u),v)}
export function createGrainCorrection({terrain:t,riverX,roadPoints=t.road??[],box,ratio,seed,mode='land'}){
 const [ox,oy,bw,bh]=box,river=t.hasRiver!==false&&typeof riverX==='function';
 const core=t.alderRoadV1?5.5:10,outer=core+2.5;
 const segments=[];if(mode!=='grain')for(let i=1;i<roadPoints.length;i++){const a=roadPoints[i-1],b=roadPoints[i],minX=Math.min(a.x,b.x)-outer,maxX=Math.max(a.x,b.x)+outer,minY=Math.min(a.y,b.y)-outer,maxY=Math.max(a.y,b.y)+outer;if(maxX<ox||minX>ox+bw||maxY<oy||minY>oy+bh)continue;segments.push({a,dx:b.x-a.x,dy:b.y-a.y,len:(b.x-a.x)**2+(b.y-a.y)**2||1,minX,maxX,minY,maxY})}
 const fine=smooth(2,5,ratio),micro=smooth(7,16,ratio);
 let y=0,channel=Infinity,row=[];
 return {row(v){y=v;channel=river?riverX(t,y):Infinity;row=segments.filter(s=>y>=s.minY&&y<=s.maxY)},
  weight(x){if(mode==='grain')return 1;let a=mode==='land'?smooth(20,26,Math.abs(x-channel)):1;if(!a)return 0;for(const s of row){if(x<s.minX||x>s.maxX)continue;const u=clamp(((x-s.a.x)*s.dx+(y-s.a.y)*s.dy)/s.len),d=Math.hypot(x-s.a.x-u*s.dx,y-s.a.y-u*s.dy);a=Math.min(a,smooth(core,outer,d));if(!a)break}return a},
  grain(x,old){const a=this.weight(x);if(!a)return old;const u=.819152*x+.573576*y,v=-.573576*x+.819152*y;
   const land=(noise(u/1.52,v/.91,seed+54)-.5)*17+fine*(noise(u/.44,v/.31,seed+55)-.5)*9+micro*(noise(u/.15,v/.11,seed+56)-.5)*4.5;
   let n=land;if(mode==='grain'&&river){const d=Math.abs(x-channel),m=smooth(9,18,d);if(m<1){const water=(noise((x-channel)/.9,y/3.5,seed+58)-.5)*15+fine*(noise((x-channel)/.31,y/1.2,seed+59)-.5)*7+micro*(noise((x-channel)/.12,y/.45,seed+60)-.5)*3;n=mix(water,land,m)}}
   return mix(old,n,a)
  }
 };
}
