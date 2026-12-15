// V7: directional pressure and temporary balance recovery. No added
// physical impulses; the existing collision solver remains authoritative.
import {DT,clamp} from './state.js';
export function createBalance(n,enabled){
 return {enabled,x:new Float32Array(n),y:new Float32Array(n),
  debt:new Float32Array(n),remaining:new Float32Array(n),
  episodes:0,active:0,peak:0,exposure:0,recovered:0};
}
export function balanceDose(x,y,load,braced){
 // The vector sum has already cancelled opposing loads. Applying
 // another net/total ratio suppressed coherent small contact forces
 // twice. Bound by total compression to reject inconsistent inputs.
 const net=Math.min(Math.max(0,load),Math.hypot(x,y));
 return Math.max(0,net-.025)*(braced?.55:1);
}
export function updateBalance(b){
 const z=b.balance,p=b.pressure;
 for(let i=0;i<b.count;i++){
  if(!b.hp[i]||b.group[i].u.escaped||b.group[i].t.horse){
   z.debt[i]=z.remaining[i]=0;continue;
  }
  const dose=balanceDose(z.x[i],z.y[i],p.next[i],!!b.braced[i]);
  z.exposure+=dose;
  const debt=z.debt[i]=clamp(z.debt[i]*.90+dose*2.5,0,1.5);
  z.peak=Math.max(z.peak,debt);
  if(!z.enabled)continue;
  if(z.remaining[i]>0){
   z.remaining[i]=Math.max(0,z.remaining[i]-DT);
   if(z.remaining[i]<=0)z.recovered++;
  }
  if(z.remaining[i]<=0&&debt>.62&&!b.group[i].u.rout&&b.panic[i]<=0&&!b.braced[i]){
   z.remaining[i]=clamp(.35+debt*.32,.55,.85);z.debt[i]=.24;z.episodes++;
  }
 }
}

// Experimental sidecar only. Preserve the established v3 actor buffer
// and avoid changing old/default checkpoints. Three float32 channels,
// native actor index, fixed length; do not serialize per-tick scratch.
export function saveBalance(b){
 if(!b.balance?.enabled)return null;
 const {count:n,balance:z,pressure:p}=b,values=new Float32Array(n*3);
 values.set(p.load,0);values.set(z.debt,n);values.set(z.remaining,n*2);
 if(!values.some(v=>v!==0))return null;
 const bytes=new Uint8Array(values.buffer);let raw='';
 for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return {version:1,count:n,packed:btoa(raw)};
}
export function restoreBalance(b,record){
 if(!record||!b.balance?.enabled)return false;
 if(record.version!==1||record.count!==b.count||typeof record.packed!=='string')throw Error('Incompatible experimental balance checkpoint');
 const n=b.count,raw=atob(record.packed);
 if(raw.length!==n*12)throw Error('Invalid balance checkpoint length');
 const bytes=new Uint8Array(n*12);
 for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
 const values=new Float32Array(bytes.buffer);
 for(let i=0;i<n;i++){
  const a=values[i],d=values[i+n],r=values[i+2*n];
  if(!Number.isFinite(a)||a<0||a>1||!Number.isFinite(d)||d<0||d>1.5||!Number.isFinite(r)||r<0||r>.851)throw Error('Invalid balance checkpoint value');
 }
 b.pressure.load.set(values.subarray(0,n));
 b.balance.debt.set(values.subarray(n,2*n));b.balance.remaining.set(values.subarray(2*n,3*n));
 return true;
}
