// Production defaults from accepted Genesis stages 23–34.
// Keep every failed experiment disabled; no reduced-density raster,
// physical sample cache, retained anchor or recurring raster state bank.
export const GENESIS_RELEASE_POLICY=Object.freeze({grand:true,hybrid:true,overlays:true,live:true,lazyTexture:true,semanticTownCache:true,regionalHumanBake:true,coalesceFields:true,localPermissions:true,localTownPermissions:true,obstacleIndex:true,parcelMode:'resolved',yardMode:'cached',woodlandMode:'cached',naturalMode:'river',fieldMode:'combined',regionalPad:192});
export function genesisReleaseEnabled(loc){return !(['localhost','127.0.0.1'].includes(loc?.hostname)&&new URLSearchParams(loc.search).get('atlas-review')==='1');}
// Limit retries across changing chart/style, never start during a gesture.
export class GenesisReleaseGate{
 constructor(){this.state=null;this.surface=null;this.pose=null;this.lastMotion=0;this.nextAttempt=0;this.busy=false;this.serial=0;this.attempts=0;this.failures=0;}
 observe({state,surface,pose,at,eligible,ready,active}){
  if(this.state!==state||this.surface!==surface){this.state=state;this.surface=surface;this.pose=null;this.lastMotion=at;this.nextAttempt=at;this.busy=false;this.serial++;}
  if(!eligible){this.pose=null;this.lastMotion=at;return false;}
  if(!this.pose||this.pose.x!==pose.x||this.pose.y!==pose.y||this.pose.zoom!==pose.zoom)this.lastMotion=at;
  this.pose={x:pose.x,y:pose.y,zoom:pose.zoom};
  return !active&&!this.busy&&ready&&at>=this.nextAttempt&&at-this.lastMotion>=350;
 }
 begin(at){this.busy=true;this.attempts++;this.nextAttempt=at+3000;return ++this.serial;}
 finish(serial,at,ok){if(serial!==this.serial)return false;this.busy=false;if(!ok){this.failures++;this.nextAttempt=Math.max(this.nextAttempt,at+3000);}return true;}
}
