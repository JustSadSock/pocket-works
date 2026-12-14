// Regional transparent raster experiment; camera is not an invalidation event.
// Mutation signals are coalesced at simulation/command boundaries.
import {urbanPlanKey} from './atlas-urban-layout.mjs';
import {populationBand} from './atlas-human-content.mjs';
const epochs=new WeakMap();
export function signalHumanVisualMutation(s){if(s)epochs.set(s,(epochs.get(s)??0)+1);}
export function humanVisualEpoch(s){return epochs.get(s)??0;}
// Record permission queries, including dependencies of reused semantic town plans.
export function createPermissionTracker(opts){
 const cells=new Set();let capture=null;
 const record=(i,flags=0)=>{cells.add(i);if(capture)capture.set(i,(capture.get(i)??0)|flags);};
 const wrap=(fn,flag)=>i=>{record(i,flag);return fn(i);};
 return {cells,known:wrap(opts.known,1),fresh:wrap(opts.fresh,2),infrastructureFresh:wrap(opts.infrastructureFresh,4),
  capture(build){const previous=capture,local=new Map();capture=local;try{const plan=build();return {plan,dependencies:[...local.keys()],readFlags:Uint8Array.from(local.values())};}finally{capture=previous;if(previous)for(const [i,flags] of local)previous.set(i,(previous.get(i)??0)|flags);}},
  replay(dependencies,readFlags=null){for(let k=0;k<dependencies.length;k++)record(dependencies[k],readFlags?.[k]??7);}
 };
}
export function regionalVisualSnapshot(s,opts,cells,width,dependencies=null){
 const count=s.map.land.length;
 const permission=i=>opts.known(i)?(opts.fresh(i)?3|(opts.infrastructureFresh(i)?4:0):1):0;
 const mask=dependencies===null?new Uint8Array(count):null;
 if(mask)for(let i=0;i<count;i++)if(opts.known(i)){mask[i]=1;if(opts.fresh(i)){mask[i]|=2;if(opts.infrastructureFresh(i))mask[i]|=4;}}
 const at=i=>mask?mask[i]:permission(i);
 const set=new Set(cells),data=[],fieldBands=[],towns=[],neighborhood=new Set(cells);
 for(const i of cells){const x=i%width;if(x>0)neighborhood.add(i-1);if(x<width-1)neighborhood.add(i+1);if(i>=width)neighborhood.add(i-width);if(i+width<count)neighborhood.add(i+width);}
 for(const city of opts.cities){if(!set.has(city.i)||(at(city.i)&3)!==3)continue;const x=city.i%width,y=Math.floor(city.i/width),approaches=[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>{const X=x+dx,Y=y+dy,j=Y*width+X;if(X<0||X>=width||Y<0||j>=count)return false;neighborhood.add(j);return (at(j)&3)===3&&!!s.road[j];});towns.push(urbanPlanKey({...city,pop:populationBand(city.pop)*25+12},{candidate:'organic',refinedLandscape:true,approaches}));}
 for(const i of [...neighborhood].sort((a,b)=>a-b)){if((at(i)&3)!==3)continue;const district=s.district?.[i]||0,road=s.road?.[i]||0,bridge=s.bridge?.[i]||0,dev=s.development?.[i]||0;const active=district===2&&dev>.15;data.push(i,road,bridge,district,+active,district===2?s.map.resource[i]:0);if(active)fieldBands.push([i,Math.floor(dev*20)+1]);}
 const scopeCells=dependencies===null?null:[...new Set([...neighborhood,...dependencies])].filter(i=>Number.isInteger(i)&&i>=0&&i<count).sort((a,b)=>a-b);
 const scopeMask=mask??Uint8Array.from(scopeCells,permission);
 // Keep chart revision in the global control; local permissions are compared directly.
 const structuralKey=JSON.stringify([s.playerFaction??0,!!opts.fog,dependencies===null?s.discovery?.chartRevision?.[s.playerFaction??0]??0:null,data,towns]);return {mask:scopeMask,scopeCells,structuralKey,fieldBands,key:JSON.stringify([structuralKey,fieldBands])};
}
function samePermissionScope(a,b){return !!a&&a.mask.length===b.mask.length&&(a.scopeCells===null?b.scopeCells===null:!!b.scopeCells&&a.scopeCells.length===b.scopeCells.length&&a.scopeCells.every((v,i)=>v===b.scopeCells[i]))&&b.mask.every((v,i)=>v===a.mask[i]);}
export function classifyVisualSnapshot(a,b,width,tileSize=4){if(!samePermissionScope(a,b))return {kind:'scope',cells:[],tiles:[]};if(a.structuralKey!==b.structuralKey)return {kind:'structural',cells:[],tiles:[]};if(a.key===b.key)return {kind:'unchanged',cells:[],tiles:[]};const previous=new Map(a.fieldBands),cells=[];for(const [i,v] of b.fieldBands){if(previous.get(i)!==v)cells.push(i);previous.delete(i);}for(const i of previous.keys())cells.push(i);cells.sort((x,y)=>x-y);const tiles=[...new Set(cells.map(i=>Math.floor((i%width)/tileSize)+':'+Math.floor(Math.floor(i/width)/tileSize)))].sort();return {kind:'fields',cells,tiles};}
export function sameVisualSnapshot(a,b){return !!a&&a.key===b.key&&samePermissionScope(a,b);}
export const FIELD_BAKE_MAX_AGE_MS=750;
// Only already authorized field styling may wait; all structural and scope
// changes fail closed. The caller must still validate terrain/coverage.
export function fieldBakeDecision(delta,{at,pendingSince=null,preview,coalesce}){if(delta.kind==='unchanged')return {rebuild:false,pendingSince:null,age:0};if(delta.kind!=='fields'||!coalesce||!preview)return {rebuild:true,pendingSince:null,age:0};const since=pendingSince??at,age=Math.max(0,at-since);return {rebuild:age>=FIELD_BAKE_MAX_AGE_MS,pendingSince:since,age};}
export function rasterPlacement(source,current,width,height){
 const k=current.a/source.a;if(!(k>=.70&&k<=1.6)||source.d/source.a!==current.d/current.a)return null;
 const x=current.e+current.a*(current.origin[0]-source.origin[0])-k*(source.e+source.pad),y=current.f+current.d*(current.origin[1]-source.origin[1])-k*(source.f+source.pad);
 const w=source.width*k,h=source.height*k;
 if(x>1e-6||y>1e-6||x+w<width-1e-6||y+h<height-1e-6)return null;
 return {x,y,w,h,scale:k};
}
export function paddedVisible(visible,width,height,bounds,margin){const cells=new Set();for(const i of visible){const x=i%width,y=Math.floor(i/width);for(let Y=Math.max(0,Math.floor(bounds[1]),y-margin);Y<Math.min(height,Math.ceil(bounds[3]),y+margin+1);Y++)for(let X=Math.max(0,Math.floor(bounds[0]),x-margin);X<Math.min(width,Math.ceil(bounds[2]),x+margin+1);X++)cells.add(Y*width+X);}return [...cells].sort((a,b)=>a-b);}

// Reuse an old raster's coordinate system, never its pixels, on an actual
// mutation. Scope/terrain validation is the caller's responsibility.
// No change in the detail bucket used by drawHumanGeography is allowed.
export function regionalDetailBucket(scale){
 return [10,18,22,30,32,40,45,65].map(n=>+(scale>n)).join('');
}
export function retainedBakeAnchor(previous,current,canvasWidth,canvasHeight,visible,scale){
 if(!previous||typeof previous.project!=='function'||regionalDetailBucket(previous.camScale)!==regionalDetailBucket(scale))return null;
 if(!rasterPlacement(previous,current,canvasWidth,canvasHeight)||!visible.every(i=>previous.cells.has(i)))return null;
 return previous;
}
export function regionalRasterDimensions(width,height,ratio){
 if(![1,.85,.75].includes(ratio))throw Error('Unsupported raster ratio');
 const W=Math.max(1,Math.ceil(width*ratio)),H=Math.max(1,Math.ceil(height*ratio));
 return {width:W,height:H,xRatio:W/width,yRatio:H/height,bytes:W*H*4};
}
