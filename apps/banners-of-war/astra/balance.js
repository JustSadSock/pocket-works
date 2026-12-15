// V7: directional pressure and temporary balance recovery. No added
// physical impulses; the existing collision solver remains authoritative.
import {DT,clamp} from './state.js';
export function createBalance(n,enabled){
 return {enabled,x:new Float32Array(n),y:new Float32Array(n),
  debt:new Float32Array(n),remaining:new Float32Array(n),
  episodes:0,active:0,peak:0,exposure:0,recovered:0};
}
export function balanceDose(x,y,load,braced){
 const net=Math.hypot(x,y),unilateral=Math.min(1,net/Math.max(.001,load));
 return Math.max(0,net-.075)*unilateral*(braced?.55:1);
}
export function updateBalance(b){
 const z=b.balance,p=b.pressure;
 for(let i=0;i<b.count;i++){
  if(!b.hp[i]||b.group[i].u.escaped||b.group[i].t.horse){
   z.debt[i]=z.remaining[i]=0;continue;
  }
  const dose=balanceDose(z.x[i],z.y[i],p.next[i],!!b.braced[i]);
  z.exposure+=dose;
  const debt=z.debt[i]=clamp(z.debt[i]*.72+dose*2.5,0,1.5);
  z.peak=Math.max(z.peak,debt);
  if(!z.enabled)continue;
  if(z.remaining[i]>0){
   z.remaining[i]=Math.max(0,z.remaining[i]-DT);
   if(z.remaining[i]<=0)z.recovered++;
  }
  if(z.remaining[i]<=0&&debt>.62&&!b.group[i].u.rout&&b.panic[i]<=0&&!b.braced[i]){
   z.remaining[i]=.55;z.debt[i]=.24;z.episodes++;
  }
 }
}
