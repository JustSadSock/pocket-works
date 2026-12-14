// Telemetry only. Never blocks a battle or starts whole-map baking.
export const STARTUP_TARGET_MS=20000;
export class TerrainPreparation{
 constructor(startedAt){this.startedAt=startedAt;this.basePaintMs=null;this.firstDrawMs=null;this.firstHDRequestMs=null;this.firstHD90Ms=null;this.firstCoverage90Ms=null;this.requested=0;this.ready=0;this.covered=0}
 basePaint(ms){if(this.basePaintMs===null&&Number.isFinite(ms)&&ms>=0)this.basePaintMs=ms}
 observe(m,now){
  if(!m||!Number.isFinite(now))return;
  const elapsed=Math.max(0,now-this.startedAt);
  if(this.firstDrawMs===null)this.firstDrawMs=elapsed;
  if(!(m.total>0)||!(m.level>1))return;
  if(this.firstHDRequestMs===null)this.firstHDRequestMs=elapsed;
  this.requested=m.total;this.ready=m.ready;this.covered=m.covered;
  if(this.firstCoverage90Ms===null&&m.covered/m.total>=.9)this.firstCoverage90Ms=elapsed;
  if(this.firstHD90Ms===null&&m.ready/m.total>=.9)this.firstHD90Ms=elapsed;
 }
 snapshot(now){
  const elapsed=Math.max(0,now-this.startedAt);
  return {targetMs:STARTUP_TARGET_MS,basePaintMs:this.basePaintMs,firstTerrainDrawMs:this.firstDrawMs,firstHDRequestMs:this.firstHDRequestMs,firstHD90Ms:this.firstHD90Ms,firstCoverage90Ms:this.firstCoverage90Ms,requested:this.requested,ready:this.ready,covered:this.covered,
   startupTargetExceeded:(this.firstDrawMs??elapsed)>STARTUP_TARGET_MS,
   hdTargetExceeded:this.firstHDRequestMs!==null&&((this.firstHD90Ms??elapsed)-this.firstHDRequestMs)>STARTUP_TARGET_MS,
   scope:"CPU draw submission and resident core counts; not displayed-frame latency"};
 }
}
