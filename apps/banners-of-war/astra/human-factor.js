// Astra VI.1: personal fear with synchronous local contagion.
// Nerve and panic remain in the native checkpoint. Exposure is a
// bounded additional accumulator, not a second morale system.
import {clamp,DT} from './state.js';
import {exhaustionLoad,personalFatigue} from './physiology.js';
export function createHuman(b,bounded=false,defensive=false){
 return {bounded,defensive,fallback:defensive?new Float32Array(b.count):null,defensiveSamples:0,defensiveTicks:0,defensiveEffort:0,previous:new Uint8Array(b.count),exposure:new Float32Array(b.count),danger:bounded?new Float32Array(b.count):null,previousDanger:bounded?new Float32Array(b.count):null,recovered:0,retreatBrakes:0,peakDanger:0,
  starts:0,renewals:0,contagionStarts:0,threatStarts:0,calmStarts:0,peakExposure:0};
}
export function beginHumanTick(b){
 const h=b.human;
 if(h.bounded)h.previousDanger.set(h.danger);
 if(h.fallback)h.fallback.fill(0);
 for(const g of b.groups)g.humanPanic=0;
 for(let i=0;i<b.count;i++){
  const active=b.hp[i]>0&&!b.group[i].u.escaped&&b.panic[i]>0;
  h.previous[i]=active?1:0;
  if(active)b.group[i].humanPanic++;
  if(!b.hp[i]){h.exposure[i]=0;if(h.bounded){h.danger[i]=0;h.previousDanger[i]=0}}
 }
}
// Stable individual susceptibility; no draw from combat RNG, no
// dependence on the order in which neighbour queries are evaluated.
export function susceptibility(i,discipline=1){
 const q=((Math.imul(i+1,0x9e3779b1)>>>0)/4294967296);
 return {threshold:clamp(12+q*11-(discipline-1)*5,8,27),delay:.28+q*.56};
}
// A conscious defensive step is not panic or a regiment-wide order.
// It requires a local threat and visible failing support, plus low
// personal confidence. Healthy soldiers retain their native orders.
export function defensiveWithdrawal(morale,nerve,threshold,share,foes,credibility){
 if(!foes||morale>=24||share<=.12||nerve>=threshold+18)return 0;
 const vulnerability=clamp((24-morale)/12,0,1);
 const failingSupport=clamp((share-.12)/.30,0,1);
 const hesitation=clamp((threshold+18-nerve)/12,0,1);
 return clamp(vulnerability*failingSupport*hesitation*credibility,0,1);
}
export function updateHumanNerve(b,i,pressure,fear,foes,friends,source=0){
 const h=b.human,g=b.group[i],u=g.u;
 let {threshold,delay}=susceptibility(i,g.t.discipline);
 if(h.bounded){
  // Direct contact replenishes threat memory. Social relay is lossy,
  // bounded by the previous tick's credibility of a panicking witness.
  // In a closed network with no direct stimulus the maximum decays.
  const direct=foes>0?clamp(.55+pressure*.12,0,1):0;
  const remembered=Math.max(direct,h.previousDanger[i]*.955,source*.84);
  h.danger[i]=remembered;h.peakDanger=Math.max(h.peakDanger,remembered);
  const share=clamp(fear/Math.max(1,friends),0,1);
  const social=share*remembered;
  const threat=clamp(pressure*.17+(foes>0?.12:0)+social*.9,0,1);
  // Exhaustion is a susceptibility modifier, never a stimulus.
  // Preserve the original threat gate and lossy social propagation.
  const strain=b.exhaustion&&threat>.18?exhaustionLoad(personalFatigue(b,i)):0;
  if(strain>0){
   threshold+=6*strain;delay*=1-.22*strain;
   b.exhaustion.threatSamples++;b.exhaustion.peakStrain=Math.max(b.exhaustion.peakStrain,strain);
  }
  h.exposure[i]=clamp(h.exposure[i]+DT*(threat-(threat<.12?.6:.05)),0,3);
  h.peakExposure=Math.max(h.peakExposure,h.exposure[i]);
  const recovery=(u.morale-b.nerve[i])*(threat<.12?.22:.10);
  b.nerve[i]=clamp(b.nerve[i]+DT*(strain>0?recovery-(pressure*1.8+social*15+(foes>0?.8:0))*(1+.28*strain):recovery-pressure*1.8-social*15-(foes>0?.8:0)),0,100);
  if(h.previous[i]){
   if(threat>.18&&b.nerve[i]<threshold+8){b.panic[i]=Math.max(b.panic[i],.45);h.renewals++}
   if(b.panic[i]<=DT)h.recovered++;
  }else if(threat>.18&&h.exposure[i]>=delay&&b.nerve[i]<threshold){
   b.panic[i]=2.6;h.starts++;
   if(social>.12)h.contagionStarts++;
   else if(foes>0)h.threatStarts++;
   else h.calmStarts++;
  }
  if(h.defensive&&!g.t.horse&&!u.rout&&!h.previous[i]&&b.panic[i]<=0){
   const value=defensiveWithdrawal(u.morale,b.nerve[i],threshold,share,foes,remembered);
   h.fallback[i]=value;
   if(value>.1)h.defensiveSamples++;
  }
  return;
 }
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
 if(!a.some(x=>x>0)&&!b.human.danger?.some(x=>x>1e-5))return null;
 const values=b.human.bounded?new Float32Array(b.count*2):a;
 if(b.human.bounded){values.set(a);values.set(b.human.danger,b.count)}
 const bytes=new Uint8Array(values.buffer);let raw='';
 for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return {version:b.human.bounded?2:1,count:b.count,packed:btoa(raw)};
}
export function restoreHuman(b,row){
 if(!row)return false;
 if(![1,2].includes(row.version)||row.count!==b.count)throw Error('Invalid personal fear checkpoint');
 const raw=atob(row.packed),values=new Float32Array(b.count*row.version),bytes=new Uint8Array(values.buffer);
 if(raw.length!==bytes.length)throw Error('Invalid personal fear size');
 for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
 const a=values.subarray(0,b.count),d=values.subarray(b.count);
 if(a.some(x=>!Number.isFinite(x)||x<0||x>3)||d.some(x=>!Number.isFinite(x)||x<0||x>1))throw Error('Invalid personal fear exposure');
 b.human.exposure.set(a);
 if(b.human.bounded&&row.version===2)b.human.danger.set(d);
 return true;
}
