// Research-only presets. Limits affect terrain, not battle simulation.
export const QUALITY=Object.freeze(Object.fromEntries([
 ["low",4,64,1],["medium",8,80,1.5],["high",32,112,2],["ultra",64,160,2],["maximum",128,224,Infinity]
].map(([id,limit,MiB,dpr])=>[id,Object.freeze({id,limit,budget:MiB*1048576,dpr})])));
export const AUTO_STEPS=["low","medium","high","ultra"];
export class TerrainQuality {
 constructor(id="auto"){this.select(id)}
 select(id){
  this.mode=id==="auto"||Object.hasOwn(QUALITY,id)?id:"auto";this.tier=2;this.resetSamples();return this.profile
 }
 get profile(){return QUALITY[this.mode==="auto"?AUTO_STEPS[this.tier]:this.mode]}
 resetSamples(){this.elapsed=0;this.frames=0;this.slow=0;this.bad=0;this.good=0}
 observe(dt,active=true){
  if(this.mode!=="auto"||!active||!Number.isFinite(dt)||dt<=0||dt>1000){this.resetSamples();return false}
  this.elapsed+=dt;this.frames++;this.slow+=dt>24?1:0;
  if(this.elapsed<2000)return false;
  const average=this.elapsed/this.frames,slow=this.slow/this.frames;
  this.elapsed=0;this.frames=0;this.slow=0;
  if(average>21||slow>.25){this.bad++;this.good=0}
  else if(average<18&&slow<.05){this.good++;this.bad=0}
  else {this.good=0;this.bad=0}
  let next=this.tier;
  if(this.bad>=2)next=Math.max(0,this.tier-1);
  if(this.good>=5)next=Math.min(AUTO_STEPS.length-1,this.tier+1);
  if(next===this.tier)return false;
  this.tier=next;this.resetSamples();return true
 }
}
