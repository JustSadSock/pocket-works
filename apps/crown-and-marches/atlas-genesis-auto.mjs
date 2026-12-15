// Opt-in adaptive quality: only foreground, settled terrain camera movement.
// Manual settings remain untouched. No hardware or user-agent guessing.
export const AUTO_TIERS=Object.freeze([
 Object.freeze({image:'economy',land:'economy'}),
 Object.freeze({image:'balanced',land:'economy'}),
 Object.freeze({image:'balanced',land:'balanced'}),
 Object.freeze({image:'high',land:'balanced'}),
 Object.freeze({image:'original',land:'full'})
]);
export function readAutoQuality(storage,key){try{return storage.getItem(key)==='1';}catch{return false;}}
export function saveAutoQuality(storage,key,enabled){try{storage.setItem(key,enabled?'1':'0');}catch{}return !!enabled;}
const WINDOW=48,IDLE_MS=300,COOLDOWN_MS=5000;
export class GenesisAutoQuality {
 constructor(){this.reset();}
 reset(){this.tier=AUTO_TIERS.length-1;this.pending=null;this.samples=[];this.slow=0;this.fast=0;this.previous=null;this.lastMotion=null;this.lastChange=-Infinity;this.lastWindow=null;this.changes=0;}
 quality(){return AUTO_TIERS[this.tier];}
 observe({at,eligible,moving,session}){
  if(!Number.isFinite(at)||!eligible){this.previous=null;this.samples=[];this.slow=0;this.fast=0;this.pending=null;this.lastMotion=null;return false;}
  if(this.previous&&at<=this.previous.at){this.previous=null;this.samples=[];this.slow=0;this.fast=0;this.pending=null;this.lastMotion=null;return false;}
  if(this.previous&&this.previous.session!==session){this.previous=null;this.samples=[];this.slow=0;this.fast=0;this.pending=null;this.lastMotion=null;}
  if(moving){this.lastMotion=at;if(this.previous?.moving){this.samples.push(at-this.previous.at);if(this.samples.length===WINDOW)this.evaluate(at);}}
  else if(this.lastMotion!==null&&at-this.lastMotion>=IDLE_MS){
   this.samples=[];this.slow=0;this.fast=0;
   if(this.pending!==null&&at-this.lastChange>=COOLDOWN_MS){this.tier=this.pending;this.pending=null;this.lastChange=at;this.changes++;this.previous={at,moving,session};return true;}
  }
  this.previous={at,moving,session};return false;
 }
 evaluate(at){const a=this.samples.slice().sort((a,b)=>a-b);this.samples=[];const p95=a[Math.ceil(a.length*.95)-1],mean=a.reduce((s,x)=>s+x,0)/a.length,stalls=a.filter(x=>x>50).length;this.lastWindow={p95,mean,stalls};
  if(p95>36||mean>34||stalls>=3){this.slow++;this.fast=0;}else if(p95<20&&mean<18&&stalls===0){this.fast++;this.slow=0;if(this.pending!==null&&this.pending<this.tier)this.pending=null;}else{this.slow=0;this.fast=0;}
  if(this.pending!==null||at-this.lastChange<COOLDOWN_MS)return;
  if(this.slow>=2&&this.tier>0)this.pending=this.tier-1;
  else if(this.fast>=4&&this.tier<AUTO_TIERS.length-1)this.pending=this.tier+1;
 }
 report(){return {tier:this.tier,quality:{...this.quality()},pending:this.pending,lastWindow:this.lastWindow,changes:this.changes};}
}
