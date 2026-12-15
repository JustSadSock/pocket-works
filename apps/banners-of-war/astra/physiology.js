// Astra VI.4: personal exertion, with native group fatigue as a summary.
// No shared fatigue penalty on top of the individual combat penalty.
import {clamp,DT} from './state.js';
export function createPhysiology(b){
 const fatigue=new Float32Array(b.count);
 for(let i=0;i<b.count;i++)fatigue[i]=clamp(b.group[i].u.fatigue??0,0,100);
 return {fatigue,work:new Uint8Array(b.count),attackStarts:0,contactTicks:0,restTicks:0,runTicks:0,peak:0};
}
// Fatigue points per second. A load of 1 is movement at normal speed;
// a committed attack adds a discrete cost, not one cost per animation tick.
export function fatigueStep(value,pace,contact,attack,braced,compression,panic){
 const motion=clamp(pace,0,2);
 const effort=.074*motion+.11*Math.max(0,motion-.75)**2+
  (contact?.32:0)+(braced&&contact?.12:0)+.16*clamp(compression,0,1)+(panic?.12*motion:0);
 const rest=!contact&&!attack&&motion<.15&&!panic?.22:0;
 return clamp(value+DT*(effort-rest)+(attack?.38:0),0,100);
}
// Severe exertion affects readiness only beyond moderate fatigue.
export function exhaustionLoad(fatigue){return clamp((fatigue-35)/55,0,1)}
export function fatigueVulnerability(fatigue){return 1+.22*exhaustionLoad(fatigue)}
export function personalFatigue(b,i){
 return b.physiology?.fatigue[i]??b.group[i].u.fatigue;
}
export function markExertion(b,i,flag){
 if(b.physiology)b.physiology.work[i]|=flag;
}
export function updatePhysiology(b){
 const p=b.physiology;
 for(let i=0;i<b.count;i++){
  const g=b.group[i],u=g.u;
  if(!b.hp[i]||u.escaped||u.pendingArrival)continue;
  // A rider's personal fatigue is not the horse's fatigue. Mounted
  // locomotion contributes less exertion than walking the same distance.
  const pace=Math.hypot(b.vx[i],b.vy[i])/Math.max(.1,g.t.speed)*(b.mount[i]?.35:1);
  const contact=!!(p.work[i]&1),attack=!!(p.work[i]&2),panic=b.panic[i]>0;
  const previous=p.fatigue[i];
  p.fatigue[i]=fatigueStep(previous,pace,contact,attack,!!b.braced[i],b.pressure?.load[i]??0,panic);
  if(b.rotation?.rest?.[i]>0&&p.fatigue[i]<previous){
   b.rotation.reserveRecoveredTicks++;
   b.rotation.reserveFatigueRecovered+=previous-p.fatigue[i];
  }
  if(contact)p.contactTicks++;
  if(attack)p.attackStarts++;
  if(!contact&&!attack&&pace<.15&&!panic)p.restTicks++;
  if(pace>1)p.runTicks++;
  p.peak=Math.max(p.peak,p.fatigue[i]);
 }
}
export function savePhysiology(b){
 if(!b.physiology)return null;
 const bytes=new Uint8Array(b.physiology.fatigue.buffer);let raw='';
 for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return {version:1,count:b.count,packed:btoa(raw)};
}
export function restorePhysiology(b,record){
 if(!record)return false;
 if(record.version!==1||record.count!==b.count)throw Error('Invalid physiology checkpoint');
 const raw=atob(record.packed),values=new Float32Array(b.count),bytes=new Uint8Array(values.buffer);
 if(raw.length!==bytes.length)throw Error('Invalid physiology size');
 for(let i=0;i<bytes.length;i++)bytes[i]=raw.charCodeAt(i);
 if(values.some(x=>!Number.isFinite(x)||x<0||x>100))throw Error('Invalid physiology fatigue');
 b.physiology.fatigue.set(values);return true;
}
export function physiologySummary(b){
 const p=b.physiology,groups=[];
 for(const g of b.groups){
  let sum=0,n=0,min=100,max=0,sq=0;
  for(let i=g.start;i<g.end;i++)if(b.hp[i]){
   const v=p.fatigue[i];sum+=v;sq+=v*v;n++;min=Math.min(min,v);max=Math.max(max,v);
  }
  const mean=sum/Math.max(1,n);
  groups.push({id:g.u.id,n,mean,min:n?min:0,max,sd:Math.sqrt(Math.max(0,sq/Math.max(1,n)-mean*mean))});
 }
 const {fatigue,work,...stats}=p;
 return {...stats,groups,scratchBytes:b.count*5};
}
