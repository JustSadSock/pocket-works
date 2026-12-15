// GPU streaming core; independent of the application and probe driver.
import {depthSafe} from './atlas-resident-math.mjs';
import {ProjectedTileBank,projectedRect,tileFootprint,covers} from './atlas-projected-tiles.mjs';
import {pruneCoveredParents} from './atlas-projected-pacing.mjs';
import {ProjectedHierarchy} from './atlas-projected-hierarchy.mjs';
const mib=1024*1024;
export class StreamingProjectedSurface{
 constructor(renderer,{domain,baseScale,core=128,levels=3,budget=24*mib,identity,world,range,tilt,datum=0,fixedLod=null,productionTile=false}){
  this.renderer=renderer;this.gl=renderer.gl;this.h=new ProjectedHierarchy({domain,baseScale,core,levels,budget,identity});this.world=world;this.range=range;this.tilt=tilt;this.datum=datum;this.banks=[];this.fence=null;this.rejected=new Set();this.builds=0;this.polls=0;this.failures=[];this.pendingAt=null;
  try{for(let i=0;i<levels;i++)this.banks.push(new ProjectedTileBank(renderer,{core,scale:this.h.scale(i),tilt,datum,budget,world,range,depthSafe,fixedLod,productionTile}));}catch(e){this.dispose();throw e;}
 }
 canBuild(t,view){
  const bank=this.banks[t.level],cs=Math.sqrt(1-this.tilt*this.tilt),pose={...view,x:(t.rect[0]+t.rect[2])/2,y:(t.rect[1]+t.rect[3])/(2*cs),s:bank.scale,datum:this.datum},f=tileFootprint(t,bank.scale,bank.gutter,this.tilt,this.datum,this.range,this.world);
  return covers(this.renderer.terrain.bounds,f)&&depthSafe(this.renderer.terrain.bounds,this.range,pose,this.tilt);
 }
 prime(view){
  if(!this.h.root.every(t=>this.canBuild(t,view)))throw Error('Primed root tiles exceed available Genesis region; select another scene or smaller core');
  this.banks[0].prepare([this.h.root],view);
  this.gl.finish(); // cold prime only; excluded from all motion measurements
  if(this.gl.isContextLost()||this.gl.getError()!==this.gl.NO_ERROR)throw Error('Root preparation failed');
  for(const t of this.h.root)this.h.prime(t);
 }
 poll(identity){
  this.h.assertIdentity(identity);if(!this.fence)return false;
  const g=this.gl,status=g.clientWaitSync(this.fence,0,0);this.polls++;
  if(status===g.TIMEOUT_EXPIRED)return false;
  const tile=this.h.pending;g.deleteSync(this.fence);this.fence=null;
  if(status!==g.ALREADY_SIGNALED&&status!==g.CONDITION_SATISFIED){this.banks[tile.level].evict(tile);this.h.abort(tile);throw Error('Tile completion wait failed');}
  this.h.complete(tile,identity);this.builds++;this.pendingAt=null;return true;
 }
 draw(view,viewport,identity,{prune=false}={}){
  const p=this.h.plan(projectedRect(view,this.tilt,viewport),view.s,identity),layers=prune?pruneCoveredParents(p.layers):p.layers;
  let draws=0,clear=true;for(let i=0;i<layers.length;i++)if(layers[i].length){draws+=this.banks[i].draw(view,viewport,layers[i],{clear});clear=false;}
  if(clear)throw Error('No projected coverage');
  return {plan:p,draws,skippedParents:p.layers.reduce((n,l)=>n+l.length,0)-draws,refined:p.refined,total:p.total,target:p.target};
 }
 schedule(plan,view,identity){
  this.h.assertIdentity(identity);if(this.fence||this.h.pending||this.gl.isContextLost())return null;
  const missing=[];for(const t of plan.missing){if(this.rejected.has(t.id))continue;if(!this.canBuild(t,view)){this.rejected.add(t.id);continue;}missing.push(t);}
  const job=this.h.reserve({...plan,missing});if(!job)return null;
  const {tile,evict}=job,g=this.gl,at=performance.now();
  try{
   if(evict&&!this.banks[evict.level].evict(evict))throw Error('Tile inventory diverged');
   this.banks[tile.level].prepare([[tile]],view);this.fence=g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE,0);
   if(!this.fence)throw Error('Unable to create tile completion fence');
   g.flush();this.pendingAt=performance.now();return {id:tile.id,evicted:evict?.id??null,submitMs:performance.now()-at};
  }catch(e){if(this.fence){g.deleteSync(this.fence);this.fence=null;}this.banks[tile.level].evict(tile);this.h.abort(tile);this.rejected.add(tile.id);this.failures.push({id:tile.id,error:String(e)});return null;}
 }
 report(){return {...this.h.report(),builds:this.builds,polls:this.polls,rejected:this.rejected.size,failures:this.failures.slice(),actualTextures:this.banks.reduce((n,b)=>n+b.tiles.size,0)};}
 dispose(){if(this.fence)this.gl.deleteSync(this.fence);this.fence=null;for(const b of this.banks)b.dispose();this.banks=[];}
}
