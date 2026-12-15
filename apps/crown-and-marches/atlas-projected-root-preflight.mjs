// Local read-only source preflight. No new terrain is presented or installed.
import {planProjectedRoots,projectedRootSource,ProjectedSourceScope} from './atlas-projected-root-plan.mjs';
import {prepareGeographicCandidate} from './world-rendering-baked.mjs';
import {vertical} from './world-rendering-gl.mjs';
const mib=1024*1024;
export async function runProjectedRootPreflight({current,view,world,viewport,minScale,publicRange,core=256,budget=24*mib,maxSamples=400000,maxBuilds=2}){
 if(!['localhost','127.0.0.1'].includes(location.hostname)||new URLSearchParams(location.search).get('atlas-review')!=='1')throw Error('Local Atlas review only');
 if(!Number.isInteger(maxSamples)||maxSamples<1000||maxSamples>500000||!Number.isInteger(maxBuilds)||maxBuilds<0||maxBuilds>4||!(budget>0&&budget<=48*mib))throw Error('Invalid bounded preflight options');
 const initial=current(),style=initial.style,scope=new ProjectedSourceScope(current,prepareGeographicCandidate);
 const plan=planProjectedRoots({world,viewport,minScale,publicRange,core,budget,tilt:style.tilt,datum:style.datum});
 const full=scope.identity.full,detail=full?2:4,contourDetail=4,unique=new Map(),inventory=[];
 try{
  for(const t of plan.roots){
   const bounds=projectedRootSource(plan,t),samples=bounds?((bounds[2]-bounds[0])*detail+1)*((bounds[3]-bounds[1])*detail+1):0,key=bounds?.join(':')??null;
   inventory.push({tile:t.key,bounds,samples,kind:!bounds?'paper':samples>maxSamples?'over-cap':'source'});
   if(bounds&&samples<=maxSamples&&!unique.has(key))unique.set(key,{bounds,samples});
  }
  const built=[];
  for(const source of [...unique.values()].sort((a,b)=>a.samples-b.samples).slice(0,maxBuilds)){
   scope.check();const started=performance.now(),result=await scope.build(view,source.bounds,{vertical,detail,contourDetail});scope.check();
   if(!scope.accepts(result))throw Error('Source identity lost');
   const stats=result.terrain.stats;
   if(!full&&!stats.chartedFine)throw Error('Restricted source did not use charted preparation');
   built.push({bounds:result.terrain.bounds,samples:source.samples,ms:performance.now()-started,bytes:stats.bytes,peakSourceBytes:stats.peakSourceBytes,chartedFine:!!stats.chartedFine,refined:stats.refined??null,coarseFallbackSamples:stats.coarseFallbackSamples??null});
  }
  return {scope:'read-only source preparation, no visual or frame qualification',full,domain:plan.domain,baseScale:plan.baseScale,rootBytes:plan.rootBytes,rootBudget:plan.rootBudget,rootCount:plan.roots.length,detail,contourDetail,maxSamples,inventory,built,unbuiltUnique:unique.size-built.length};
 }finally{scope.close();}
}
