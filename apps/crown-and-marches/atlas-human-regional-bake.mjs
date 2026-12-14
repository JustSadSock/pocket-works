// Regional transparent raster experiment; camera is not an invalidation event.
// Mutation signals are coalesced at simulation/command boundaries.
import {urbanPlanKey} from './atlas-urban-layout.mjs';
import {populationBand} from './atlas-human-content.mjs';
const epochs=new WeakMap();
export function signalHumanVisualMutation(s){if(s)epochs.set(s,(epochs.get(s)??0)+1);}
export function humanVisualEpoch(s){return epochs.get(s)??0;}
export function regionalVisualSnapshot(s,opts,cells,width){
 const mask=new Uint8Array(s.map.land.length);
 for(let i=0;i<mask.length;i++)if(opts.known(i)){mask[i]=1;if(opts.fresh(i)){mask[i]|=2;if(opts.infrastructureFresh(i))mask[i]|=4;}}
 const set=new Set(cells),data=[],towns=[],neighborhood=new Set(cells);
 for(const i of cells){const x=i%width;if(x>0)neighborhood.add(i-1);if(x<width-1)neighborhood.add(i+1);if(i>=width)neighborhood.add(i-width);if(i+width<mask.length)neighborhood.add(i+width);}
 for(const city of opts.cities){if(!set.has(city.i)||(mask[city.i]&3)!==3)continue;const x=city.i%width,y=Math.floor(city.i/width),approaches=[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>{const X=x+dx,Y=y+dy,j=Y*width+X;if(X<0||X>=width||Y<0||j>=mask.length)return false;neighborhood.add(j);return (mask[j]&3)===3&&!!s.road[j];});towns.push(urbanPlanKey({...city,pop:populationBand(city.pop)*25+12},{candidate:'organic',refinedLandscape:true,approaches}));}
 for(const i of [...neighborhood].sort((a,b)=>a-b)){if((mask[i]&3)!==3)continue;const district=s.district?.[i]||0,road=s.road?.[i]||0,bridge=s.bridge?.[i]||0,dev=s.development?.[i]||0;data.push(i,road,bridge,district,district===2&&dev>.15?Math.floor(dev*20)+1:0,district===2?s.map.resource[i]:0);}
 return {mask,key:JSON.stringify([s.playerFaction??0,!!opts.fog,s.discovery?.chartRevision?.[s.playerFaction??0]??0,data,towns])};
}
export function sameVisualSnapshot(a,b){return !!a&&a.key===b.key&&a.mask.length===b.mask.length&&b.mask.every((v,i)=>v===a.mask[i]);}
export function rasterPlacement(source,current,width,height){
 const k=current.a/source.a;if(!(k>=.70&&k<=1.6)||source.d/source.a!==current.d/current.a)return null;
 const x=current.e+current.a*(current.origin[0]-source.origin[0])-k*(source.e+source.pad),y=current.f+current.d*(current.origin[1]-source.origin[1])-k*(source.f+source.pad);
 const w=source.width*k,h=source.height*k;
 if(x>1e-6||y>1e-6||x+w<width-1e-6||y+h<height-1e-6)return null;
 return {x,y,w,h,scale:k};
}
export function paddedVisible(visible,width,height,bounds,margin){const cells=new Set();for(const i of visible){const x=i%width,y=Math.floor(i/width);for(let Y=Math.max(0,Math.floor(bounds[1]),y-margin);Y<Math.min(height,Math.ceil(bounds[3]),y+margin+1);Y++)for(let X=Math.max(0,Math.floor(bounds[0]),x-margin);X<Math.min(width,Math.ceil(bounds[2]),x+margin+1);X++)cells.add(Y*width+X);}return [...cells].sort((a,b)=>a-b);}
