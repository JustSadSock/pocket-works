// Pure local research policies. Parent pruning never removes an uncovered quadrant.
export function pruneCoveredParents(layers){
 const ready=layers.map(layer=>new Set(layer.map(t=>t.key)));
 return layers.map((layer,level)=>level+1===layers.length?layer.slice():layer.filter(t=>{
  const children=ready[level+1],x=2*t.x,y=2*t.y;
  return ![x+':'+y,(x+1)+':'+y,x+':'+(y+1),(x+1)+':'+(y+1)].every(k=>children.has(k));
 }));
}
// Delay new submissions during camera movement, but always poll an outstanding fence.
// A completed parent remains visible; idle redraws are requested only if a job is waiting.
export class RefinementPacer{
 constructor(policy='immediate',quietMs=100){
  if(!['immediate','idle'].includes(policy)||!Number.isFinite(quietMs)||quietMs<0)throw Error('Invalid refinement policy');
  this.policy=policy;this.quietMs=quietMs;this.pose=null;this.lastChange=null;
 }
 observe(view,at){
  if(![view.x,view.y,view.s,at].every(Number.isFinite)||view.s<=0)throw Error('Invalid refinement pose');
  const changed=!this.pose||view.x!==this.pose.x||view.y!==this.pose.y||view.s!==this.pose.s;
  if(changed||this.lastChange===null||at<this.lastChange)this.lastChange=at;
  this.pose={x:view.x,y:view.y,s:view.s};
  return {changed,quietMs:Math.max(0,at-this.lastChange),allow:this.policy==='immediate'||at-this.lastChange>=this.quietMs};
 }
}
