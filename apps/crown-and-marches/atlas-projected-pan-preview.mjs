// Local review only: fixed-scale pan, one already-authorized regional source.
// This never publishes exact raster receipts or uses a full-map cache for fog.
import {ProjectedTileBank,projectedRect,tilePlan,covers} from './atlas-projected-tiles.mjs';
import {StreamingProjectedSurface} from './atlas-projected-streaming-surface.mjs';
import {RefinementPacer} from './atlas-projected-pacing.mjs';
import {depthSafe} from './atlas-resident-math.mjs';
import {rasterView,viewportFramebufferRect} from './world-rendering-baked.mjs';
const scope=(state,r)=>({state,geography:state.map.geography,chart:state.discovery?.charts?.[state.playerFaction??0],knowledge:r.knowledge,revision:r.revision,intent:r.intent,full:!!(state.autonomous||state.discovery?.fullMap)});
export function samePanScope(a,b){return a.state===b.state&&a.geography===b.geography&&a.chart===b.chart&&a.knowledge===b.knowledge&&a.revision===b.revision&&a.intent===b.intent&&a.full===b.full;}
function raster(view,tilt,width,height){const v=rasterView({...view,s:view.s*view.viewport.pixelRatio},tilt);return {view:{...v,fullRaster:false},viewport:viewportFramebufferRect(width,height,v.viewport)};}
const style=(r,zoom)=>JSON.stringify([r.tilt,zoom?null:r.view.s,r.view.viewport,r.view.fullRaster??false,r.view.landscape??0,r.view.terrainMicro??1,r.view.datum??0,r.width,r.height]);
export class ProjectedPanPreview{
 constructor({state,active,request,world,range,core=256,margin=32,budget=24*1024*1024,zoom=false,policy='immediate',prune=false,allowMotion=false,allowGrand=false,productionTile=false}){
  if(![128,256].includes(core)||!Number.isInteger(margin)||margin<8||margin>64||(state.sandboxKind!=='atlas'&&!(allowGrand&&state.grand&&!state.sandbox&&state.mapVersion===3))||(!allowMotion&&request.motion)||!active?.renderer||active.revision!==request.revision||active.knowledge!==request.knowledge||!covers(active.bounds,request.visible))throw Error('Invalid preview source');
  if(productionTile&&(!zoom||state.mapVersion!==3||!(state.sandboxKind==='atlas'&&state.sandbox===true||allowGrand&&state.grand&&!state.sandbox)))throw Error('Invalid production tile admission');
  if(!scope(state,request).full&&!active.terrain.stats.chartedFine)throw Error('Restricted preview requires charted terrain');
  const pacer=new RefinementPacer(policy);if(typeof prune!=='boolean'||(!zoom&&(policy!=='immediate'||prune)))throw Error('Invalid preview experiment');
  const renderer=active.renderer,expectedLod=renderer.lastDraw?.lod;if(!Number.isInteger(expectedLod))throw Error('Missing exact source LOD');
  const {view,viewport}=raster(request.view,request.tilt,request.width,request.height),r=projectedRect(view,request.tilt,viewport),pad=margin/view.s,domain=[r[0]-pad,r[1]-pad,r[2]+pad,r[3]+pad];
  Object.assign(this,{scope:scope(state,request),active,style:style(request,zoom),domain,lod:expectedLod,range,core,margin,frames:0,bank:null,stream:null,zoom:!!zoom,pacer,prune,allowMotion:!!allowMotion,baseScale:view.s,streamId:'local-preview:'+request.intent+':'+request.revision});
  const start=performance.now();
  try{
   if(this.zoom){this.stream=new StreamingProjectedSurface(renderer,{domain,baseScale:view.s,core,levels:2,budget,identity:this.streamId,world,range,tilt:request.tilt,datum:view.datum??0,fixedLod:expectedLod,productionTile});this.stream.prime(view);this.resources=this.stream.report();}
   else{this.bank=new ProjectedTileBank(renderer,{core,scale:view.s,tilt:request.tilt,datum:view.datum??0,budget,world,range,depthSafe});this.resources=this.bank.prepare([tilePlan(domain,view.s,core)],view);renderer.gl.finish();}if(renderer.gl.isContextLost()||renderer.gl.getError()!==renderer.gl.NO_ERROR||renderer.lastDraw.lod!==expectedLod)throw Error('Preview priming or fixed LOD check failed');
   this.primeMs=performance.now()-start;
  }catch(e){this.dispose();throw e;}
 }
 admit(state,active,r){
  if((!this.bank&&!this.stream)||this.active!==active||!samePanScope(this.scope,scope(state,r))||this.style!==style(r,this.zoom)||(!this.allowMotion&&r.motion)||active.renderer.gl.isContextLost()||!covers(active.bounds,r.visible))return null;
  const {view,viewport}=raster(r.view,r.tilt,r.width,r.height),rect=projectedRect(view,r.tilt,viewport);
  if(this.zoom&&(view.s<this.baseScale*(1-1e-8)||view.s>this.baseScale*1.85))return null;
  if(!covers(this.domain,rect)||!depthSafe(active.bounds,this.range,view,r.tilt))return null;
  return {view,viewport,tiles:this.zoom?null:tilePlan(rect,view.s,this.core)};
 }
 draw(state,active,r){const p=this.admit(state,active,r);if(!p)return null;const at=performance.now();let draws,refinement=null,needsRefinement=false;if(this.stream){this.stream.poll(this.streamId);const gate=this.pacer.observe(p.view,at),f=this.stream.draw(p.view,p.viewport,this.streamId,{prune:this.prune});draws=f.draws;const job=gate.allow?this.stream.schedule(f.plan,p.view,this.streamId):null;const report=this.stream.report();if(report.failures.length)throw Error('Refinement failed');refinement={target:f.target,refined:f.refined,total:f.total,job,report,gate,skippedParents:f.skippedParents};needsRefinement=!!job||!!report.pending||(!gate.allow&&f.plan.missing.some(t=>!this.stream.rejected.has(t.id)));}else draws=this.bank.draw(p.view,p.viewport,p.tiles);this.frames++;return {draws,ms:performance.now()-at,lod:this.lod,sequence:this.frames,requestId:r.id,knowledge:r.knowledge,full:this.scope.full,viewport:p.viewport,preview:true,zoom:this.zoom,refinement,needsRefinement};}
 report(){return {core:this.core,margin:this.margin,lod:this.lod,frames:this.frames,domain:this.domain.slice(),primeMs:this.primeMs,resources:this.resources,full:this.scope.full,zoom:this.zoom,policy:this.pacer.policy,prune:this.prune};}
 dispose(){this.bank?.dispose();this.stream?.dispose();this.bank=null;this.stream=null;}
}
