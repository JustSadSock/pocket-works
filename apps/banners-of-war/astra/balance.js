// V7: directional pressure and temporary balance recovery. No added
// physical impulses; the existing collision solver remains authoritative.
import {DT,clamp} from './state.js';
export function createBalance(n,enabled,impactAware=false){
 return {enabled,impactAware,impulse:impactAware?new Float32Array(n):null,impactEpisodes:0,impactContacts:0,visibleTicks:0,heldStarts:0,x:new Float32Array(n),y:new Float32Array(n),
  debt:new Float32Array(n),remaining:new Float32Array(n),latched:new Uint8Array(n),
  episodes:0,active:0,peak:0,exposure:0,recovered:0,rearmed:0,qualifiedExposure:0,quietExposure:0};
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
  const g=b.group[i];
  if(!b.hp[i]||g.u.escaped||g.t.horse){
   z.debt[i]=z.remaining[i]=z.latched[i]=0;continue;
  }
  const dose=balanceDose(z.x[i],z.y[i],p.next[i],!!b.braced[i]);
  z.exposure+=dose;
  // Only the qualified combat path may initiate this response. Friendly
  // compression in an ordinary march remains a measured physical load,
  // not an automatic stumble. Rear files can react via regiment contact.
  const impulse=z.impulse?.[i]??0;
  // Direct collision impulse is a distinct source of instability. The
  // contact solver has already applied this momentum; do not apply it again.
  const struck=impulse>=2.5;
  const engaged=(b.target?.[i]??-1)>=0||g.u.contact>0||struck;
  if(impulse>0)z.impactContacts++;
  if(engaged)z.qualifiedExposure+=dose;else z.quietExposure+=dose;
  const debt=z.debt[i]=clamp(z.debt[i]*.90+(engaged?dose*2.5:0)+(struck?Math.min(1.2,impulse*.24)*(b.braced[i]?.55:1):0),0,1.5);
  z.peak=Math.max(z.peak,debt);
  if(!z.enabled)continue;
  if(z.remaining[i]>0){
   z.remaining[i]=Math.max(0,z.remaining[i]-DT);
   if(z.remaining[i]<=0)z.recovered++;
  }
  // A sustained force is a single episode, not repeated failures
  // every time the recovery timer expires. Rearm only after actual
  // unloading. Keep the original .62 entry threshold.
  if(z.latched[i]&&z.remaining[i]<=0&&debt<=.18){
   z.latched[i]=0;z.rearmed++;
  }
  if(engaged&&!z.latched[i]&&z.remaining[i]<=0&&debt>.62&&!g.u.rout&&b.panic[i]<=0&&!b.braced[i]){
   z.remaining[i]=clamp(.35+debt*.32,.55,.85);
   z.latched[i]=1;z.episodes++;if(struck)z.impactEpisodes++;
  }
 }
}

// Experimental sidecar only. Preserve the established v3 actor buffer
// and avoid changing old/default checkpoints. Three float32 channels
// and a one-byte episode latch; v1 records remain readable.
export function saveBalance(b){
 if(!b.balance?.enabled)return null;
 const {count:n,balance:z,pressure:p}=b,bytes=new Uint8Array(n*13);
 const values=new Float32Array(bytes.buffer,0,n*3);
 values.set(p.load,0);values.set(z.debt,n);values.set(z.remaining,n*2);
 bytes.set(z.latched,n*12);
 if(!bytes.some(v=>v!==0))return null;
 let raw='';
 for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return {version:2,count:n,packed:btoa(raw)};
}
export function restoreBalance(b,record){
 if(!record||!b.balance?.enabled)return false;
 if(![1,2].includes(record.version)||record.count!==b.count||typeof record.packed!=='string')throw Error('Incompatible experimental balance checkpoint');
 const n=b.count,raw=atob(record.packed),length=n*(record.version===2?13:12);
 if(raw.length!==length)throw Error('Invalid balance checkpoint length');
 const bytes=new Uint8Array(length);
 for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
 const values=new Float32Array(bytes.buffer,0,n*3);
 for(let i=0;i<n;i++){
  const a=values[i],d=values[i+n],r=values[i+2*n];
  if(!Number.isFinite(a)||a<0||a>1||!Number.isFinite(d)||d<0||d>1.5||!Number.isFinite(r)||r<0||r>.851)throw Error('Invalid balance checkpoint value');
 }
 if(record.version===2&&bytes.subarray(n*12).some(v=>v>1))throw Error('Invalid balance episode latch');
 b.pressure.load.set(values.subarray(0,n));
 b.balance.debt.set(values.subarray(n,2*n));b.balance.remaining.set(values.subarray(2*n,3*n));
 if(record.version===2)b.balance.latched.set(bytes.subarray(n*12));
 else for(let i=0;i<n;i++)b.balance.latched[i]=values[i+2*n]>0?1:0;
 return true;
}
