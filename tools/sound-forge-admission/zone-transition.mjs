// Consumer automation only. Existing dynamic emitters remain responsible for sound.
// Piecewise-linear gain ramps avoid overlapping setValueCurveAtTime events on reversal.
export function createZoneTransition(context,gains,{fade=.4,hysteresis=.25}={}){
 if(gains.length!==2||!(fade>0)||!(hysteresis>0))throw Error('zone config');
 let zone=0,start=context.currentTime,curves=[[1,1],[0,0]];
 const sample=(i,t)=>{const f=Math.max(0,Math.min(1,(t-start)/fade))*(curves[i].length-1),k=Math.floor(f);return curves[i][k]+(curves[i][Math.min(k+1,curves[i].length-1)]-curves[i][k])*(f-k)};
 const values=()=>[sample(0,context.currentTime),sample(1,context.currentTime)];
 return {values,boundary(distance){
  if(!Number.isFinite(distance))throw Error('zone distance');
  const next=distance>=hysteresis?1:distance<=-hysteresis?0:zone;
  // Compare both envelopes at one explicitly chosen audio-clock boundary.
  // Leave 25ms to enqueue both channels before the render thread reaches it.
  const t=context.currentTime+.025,before=[sample(0,t),sample(1,t)];
  if(next===zone)return {changed:false,before,after:before,at:t};
  const from=before[1]**2/(before[0]**2+before[1]**2);zone=next;start=t;
  curves=gains.map((g,i)=>Array.from({length:65},(_,k)=>{if(k===0)return before[i];const x=from+(next-from)*k/64;return Math.sqrt(i?x:1-x)}));
  for(let i=0;i<2;i++){const p=gains[i].gain;if(typeof p.cancelAndHoldAtTime==='function'){p.cancelAndHoldAtTime(t);p.setValueAtTime(curves[i][0],t)}else{p.cancelScheduledValues(t);p.linearRampToValueAtTime(curves[i][0],t)}for(let k=1;k<=64;k++)p.linearRampToValueAtTime(curves[i][k],t+fade*k/64)}
  return {changed:true,before,after:[sample(0,t),sample(1,t)],at:t};
 },get zone(){return zone}};
}
