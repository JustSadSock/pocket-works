// Local hybrid presentation policy. No priming during a camera gesture.
// A quiet handoff requires an original exact frame, not a synthetic receipt.
export class HybridCameraGate{
 constructor(quietMs=180){
  if(!Number.isFinite(quietMs)||quietMs<0)throw Error('Invalid hybrid quiet interval');
  this.quietMs=quietMs;this.pose=null;this.lastMotion=-Infinity;this.at=-Infinity;this.moving=false;
 }
 observe(pose,at,held=false){
  if(![pose.x,pose.y,pose.zoom,at].every(Number.isFinite)||pose.zoom<=0||at<this.at)throw Error('Invalid hybrid camera sample');
  const changed=!!this.pose&&(pose.x!==this.pose.x||pose.y!==this.pose.y||pose.zoom!==this.pose.zoom);
  if(changed||held)this.lastMotion=at;
  this.pose={x:pose.x,y:pose.y,zoom:pose.zoom};this.at=at;
  const was=this.moving;this.moving=at-this.lastMotion<this.quietMs;
  return {changed,moving:this.moving,settled:was&&!this.moving,quietMs:at-this.lastMotion};
 }
}
