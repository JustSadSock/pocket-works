// Bounded global root inventory: outside projected world extent is implicit paper.
// Planning uses public dimensions and a conservative public height interval.
import {planProjectedRoots,projectedRootSource} from './atlas-projected-root-plan.mjs';
import {tilePlan,nominalBytes,covers} from './atlas-projected-tiles.mjs';
export function planGlobalRootSources({world,viewport,minScale,tilt,datum=0,publicRange,core=128,gutter=2,budget=24*1024*1024,detail=4,maxSamples=180000,maxSources=64,maxTotalSamples=3000000}){
 if(![2,4].includes(detail)||!Number.isSafeInteger(maxSamples)||maxSamples<1000||!Number.isSafeInteger(maxSources)||maxSources<1||!Number.isSafeInteger(maxTotalSamples)||maxTotalSamples<maxSamples)throw Error('Invalid global source limits');
 const domain=planProjectedRoots({world,viewport,minScale,tilt,datum,publicRange,core,gutter,budget}).domain,cs=Math.sqrt(1-tilt*tilt);
 for(let scale=minScale,step=0;step<10;step++,scale*=2){
  const g=gutter/scale,extent=[world[0]-g,world[1]*cs-(publicRange.maxZ-datum)*tilt-g,world[2]+g,world[3]*cs-(publicRange.minZ-datum)*tilt+g];
  let roots;try{roots=tilePlan(extent,scale,core);}catch(e){if(e.message==='Tile inventory exceeds research limit')break;throw e;}
  const p={world:world.slice(),domain,baseScale:scale,extent,publicRange:{...publicRange},tilt,datum,core,gutter,roots};
  const sources=roots.map(tile=>{const bounds=projectedRootSource(p,tile),samples=bounds?((bounds[2]-bounds[0])*detail+1)*((bounds[3]-bounds[1])*detail+1):0;return {tile,bounds,samples};}).filter(s=>s.bounds);
  const bytes=nominalBytes(sources.length,core,gutter),totalSamples=sources.reduce((n,s)=>n+s.samples,0);
  if(bytes>budget/2||sources.length>maxSources||totalSamples>maxTotalSamples)break;
  if(sources.length&&sources.every(s=>s.samples<=maxSamples))return {...p,sources,rootBytes:bytes,budget,detail,maxSamples,totalSamples};
 }
 throw Error('Global source inventory cannot satisfy bounded preparation and root budget');
}
export function globalRootView(plan,rect){
 if(!covers(plan.domain,rect))throw Error('View outside public domain');
 const r=[Math.max(plan.extent[0],rect[0]),Math.max(plan.extent[1],rect[1]),Math.min(plan.extent[2],rect[2]),Math.min(plan.extent[3],rect[3])];
 if(r[0]>=r[2]||r[1]>=r[3])return [];
 const known=new Map(plan.roots.map(t=>[t.key,t])),sources=new Set(plan.sources.map(t=>t.tile.key));
 return tilePlan(r,plan.baseScale,plan.core).filter(t=>{if(!known.has(t.key))throw Error('Global root coverage missing');return sources.has(t.key);});
}
