// Astra VI.1: personal fear with synchronous local contagion.
// Nerve and panic remain in the native checkpoint. Exposure is a
// bounded additional accumulator, not a second morale system.
import {clamp,DT} from './state.js';
export function createHuman(b){
 return {previous:new Uint8Array(b.count),exposure:new Float32Array(b.count),
  starts:0,renewals:0,contagionStarts:0,threatStarts:0,calmStarts:0,peakExposure:0};
}
export function beginHumanTick(b){
 const h=b.human;
 for(const g of b.groups)g.humanPanic=0;
 for(let i=0;i<b.count;i++){
  const active=b.hp[i]>0&&!b.group[i].u.escaped&&b.panic[i]>0;
  h.previous[i]=active?1:0;
  if(active)b.group[i].humanPanic++;
  if(!b.hp[i])h.exposure[i]=0;
 }
}
// Stable individual susceptibility; no draw from combat RNG, no
// dependence on the order in which neighbour queries are evaluated.
export function susceptibility(i,discipline=1){
 const q=((Math.imul(i+1,0x9e3779b1)>>>0)/4294967296);
 return {threshold:clamp(12+q*11-(discipline-1)*5,8,27),delay:.28+q*.56};
}
export function updateHumanNerve(b,i,pressure,fear,foes,friends){
 const h=b.human,g=b.group[i],u=g.u;
 const {threshold,delay}=susceptibility(i,g.t.discipline);
 const share=clamp(fear/Math.max(1,friends),0,1);
 const threat=clamp(pressure*.17+(foes>0?.12:0)+share*.9,0,1);
 h.exposure[i]=clamp(h.exposure[i]+DT*(threat-(threat<.12?.6:.05)),0,3);
 h.peakExposure=Math.max(h.peakExposure,h.exposure[i]);
 const recovery=(u.morale-b.nerve[i])*(threat<.12?.22:.10);
 b.nerve[i]=clamp(b.nerve[i]+DT*(recovery-pressure*1.8-share*15-(foes>0?.8:0)),0,100);
 if(h.previous[i]){
  // Panic persists under perceived danger, but can subside when safe.
  if(threat>.18&&b.nerve[i]<threshold+8){b.panic[i]=Math.max(b.panic[i],.45);h.renewals++}
 }else if(threat>.18&&h.exposure[i]>=delay&&b.nerve[i]<threshold){
  b.panic[i]=2.6;h.starts++;
  if(share>.12)h.contagionStarts++;
  else if(foes>0)h.threatStarts++;
  else h.calmStarts++;
 }
}
export function isFleeing(b,i){
 return b.panic[i]>0||(!b.human&&b.group[i].u.rout);
}
export function saveHuman(b){
 if(!b.human)return null;
 const a=b.human.exposure;
 if(!a.some(x=>x>0))return null;
 const bytes=new Uint8Array(a.buffer);let raw='';
 for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return {version:1,count:b.count,packed:btoa(raw)};
}
export function restoreHuman(b,row){
 if(!row)return false;
 if(row.version!==1||row.count!==b.count)throw Error('Invalid personal fear checkpoint');
 const raw=atob(row.packed),a=b.human.exposure,bytes=new Uint8Array(a.buffer);
 if(raw.length!==bytes.length)throw Error('Invalid personal fear size');
 for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
 if(a.some(x=>!Number.isFinite(x)||x<0||x>3))throw Error('Invalid personal fear exposure');
 return true;
}
