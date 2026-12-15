// Planning only: public world bounds, never undiscovered geographic extrema.
import {tilePlan,tileFootprint,covers} from './atlas-projected-tiles.mjs';
const rect=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[0]<r[2]&&r[1]<r[3];
export function planProjectedRoots({world,tilt,datum=0,publicRange,minScale,viewport,core=256,gutter=2,budget,rootFraction=.5,levels=4}){
 if(!rect(world)||!(tilt>=0&&tilt<1)||!Number.isFinite(datum)||!Number.isFinite(publicRange?.minZ)||!Number.isFinite(publicRange?.maxZ)||publicRange.minZ>publicRange.maxZ||!(minScale>0&&Number.isFinite(minScale))||!Number.isFinite(viewport?.width)||!Number.isFinite(viewport?.height)||viewport.width<=0||viewport.height<=0||![128,256,512].includes(core)||!Number.isInteger(gutter)||gutter<1||!Number.isInteger(levels)||levels<1||levels>16||!(rootFraction>0&&rootFraction<=1)||!Number.isFinite(budget)||budget<=0)throw Error('Invalid public root plan');
 const cs=Math.sqrt(1-tilt*tilt),[x0,y0,x1,y1]=world,px=viewport.width/minScale,py=viewport.height/minScale,domain=[x0-px,Math.min(y0*cs-py,y0*cs-(publicRange.maxZ-datum)*tilt),x1+px,Math.max(y1*cs+py,y1*cs-(publicRange.minZ-datum)*tilt)];
 const side=core+2*gutter,slotBytes=side*side*4,depthBytes=levels*side*side*2,maxRoots=Math.floor((budget*rootFraction-depthBytes)/slotBytes);
 if(maxRoots<4)throw Error('Root budget too small');
 let scale=minScale,roots=null;for(let i=0;i<32;i++,scale/=2){try{const tiles=tilePlan(domain,scale,core);if(tiles.length<=maxRoots){roots=tiles;break;}}catch(e){if(e.message!=='Tile inventory exceeds research limit')throw e;}}
 if(!roots)throw Error('Root coverage cannot fit budget');
 return {domain,world:world.slice(),publicRange:{...publicRange},tilt,datum,core,gutter,baseScale:scale,roots,rootBytes:roots.length*slotBytes+depthBytes,budget,rootBudget:budget*rootFraction};
}
export function projectedRootSource(plan,tile,halo=2){
 if(!Number.isInteger(halo)||halo<0||!plan.roots.some(t=>t.key===tile.key&&t.rect.every((x,i)=>x===tile.rect[i])))throw Error('Invalid root tile');
 const f=tileFootprint(tile,plan.baseScale,plan.gutter,plan.tilt,plan.datum,plan.publicRange,plan.world),w=plan.world;
 if(f[0]>=f[2]||f[1]>=f[3])return null;
 const b=[Math.max(w[0],Math.floor(f[0])-halo),Math.max(w[1],Math.floor(f[1])-halo),Math.min(w[2],Math.ceil(f[2])+halo),Math.min(w[3],Math.ceil(f[3])+halo)];
 if(!covers(b,f))throw Error('Root footprint not covered');return b;
}
let sequence=0;
function identity(s,style){
 if(s?.mapVersion!==3||!s.map?.geography||!style||typeof style.art!=='string'||!style.art)throw Error('Genesis source scope required');
 const f=s.playerFaction??0,full=!!(s.autonomous||s.discovery?.fullMap),chart=s.discovery?.charts?.[f]??null,revision=s.discovery?.chartRevision?.[f]??null;
 if(!Number.isSafeInteger(f)||f<0||!full&&(!chart||!Number.isSafeInteger(revision)||revision<0))throw Error('Restricted source has no trustworthy chart revision');
 const values=[f,full,!!s.autonomous,!!s.discovery?.fullMap,revision,style.art,style.tilt,style.datum,style.surfaceScale,style.identity,style.landscape,style.terrainMicro];
 return {state:s,geography:s.map.geography,chart,key:JSON.stringify(values),full};
}
// Every async build is tied to the live campaign object, geography and chart.
// The existing masked preparation path is called without enabling full-map access.
export class ProjectedSourceScope{
 constructor(current,prepare){if(typeof current!=='function'||typeof prepare!=='function')throw Error('Invalid source scope');this.current=current;this.prepare=prepare;const {state,style}=current();this.identity=identity(state,style);this.id='source-'+(++sequence);this.pending=false;this.closed=false;}
 check(){if(this.closed)throw new DOMException('Closed source scope','AbortError');const {state,style}=this.current();let i;try{i=identity(state,style);}catch{throw new DOMException('Invalid source scope','AbortError');}const a=this.identity;if(i.state!==a.state||i.geography!==a.geography||i.chart!==a.chart||i.key!==a.key)throw new DOMException('Superseded geography or knowledge','AbortError');}
 async build(view,bounds,{vertical,detail=4,contourDetail=4}={}){
  this.check();if(this.pending)throw Error('One source preparation at a time');if(!rect(bounds)||![2,4,8].includes(detail)||![2,4,8,16].includes(contourDetail)||typeof vertical!=='function')throw Error('Invalid source request');if(!this.identity.full&&detail<4)throw Error('Restricted source requires charted preparation density');
  this.pending=true;try{const {state,style}=this.current(),result=await this.prepare(state,view,{bounds:bounds.slice(),detail,contourDetail,vertical,polish:true,surfaceScale:style.surfaceScale,identity:style.identity,landscape:style.landscape,materialCache:null,check:()=>this.check()});this.check();if(!result||!rect(result.bounds)||!covers(result.bounds,bounds))throw Error('Prepared source lacks coverage');return {scope:this.id,terrain:result};}finally{this.pending=false;}
 }
 accepts(result){try{this.check();return result?.scope===this.id;}catch{return false;}}
 close(){this.closed=true;}
}
