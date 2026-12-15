// Opt-in pilot: V8B art remains unchanged. Route terrain sources through one cache.
import {selectsApprovedTerrain} from "../../approved-terrain.js";
import {AdaptiveTiles} from "./adaptive-tiles.mjs";
import {TerrainQuality} from "./terrain-quality.mjs";
import {TerrainPreparation} from "./terrain-preparation.mjs";
import {paintAtlasLandscape as grainPaint} from "./painter-grain.mjs";
export const ALDER_MANIFEST=new URL("../../assets/alder-adaptive-v1/manifest.json",import.meta.url).href;
export function selectTerrainSource(s,width,height,mode){
 const t=s?.terrain;
 if(!t||!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0||mode==="height"||mode==="pass"||t.lab)return "stock";
 if(t.approvedAlder)return selectsApprovedTerrain(s,width,height,mode)?"approved":"stock";
 return t.height?.length?"native":"stock";
}
const PROCEDURAL=new Set(["plain","valley","ridge","marsh","dry-plain","dry-ridge","forest"]);
export function scopedTerrainSource(s,width,height,mode,scope){const selected=selectTerrainSource(s,width,height,mode);if(scope==="alder"&&selected!=="approved")return "stock";if(scope==="standard"&&selected==="native"&&s.terrain.historical&&s.historical?.id===s.terrain.kind&&["hastings","bannockburn","agincourt","lechfeld","bouvines","grunwald","gaugamela","cannae","leuctra","issus","zama","pydna"].includes(s.historical.id)&&["compact","historical","expanded"].includes(s.historical.scale))return "native";if(scope==="standard"&&selected==="native"&&(![1000,1200,1400].includes(width)||height!==900||!PROCEDURAL.has(s.terrain.kind)||s.custom?.campaign||s.custom?.config?.scenario||s.historical||s.lab))return "stock";return selected}
export class TerrainPipeline{
 constructor({wake=()=>{},quality="auto",manifestUrl=ALDER_MANIFEST,makeTiles=o=>new AdaptiveTiles(o),paint=grainPaint,clock=()=>performance.now(),deviceBlit=false,layered=false}={}){
  this.clock=clock;this.deviceBlit=deviceBlit;this.layered=layered;this.preparation=null;this.lastDraw=null;this.wake=wake;this.scopeMode=quality;this.quality=new TerrainQuality(quality==="alder"||quality==="standard"?"medium":quality);this.manifestUrl=manifestUrl;this.makeTiles=makeTiles;this.paint=paint;this.source="stock";this.revision=0;this.last=null;this.serial=null;this.tile=null;
 }
 sync(s,{width,height,mode="normal",scope=null,startedAt=null}={}){
  const source=scopedTerrainSource(s,width,height,mode,this.scopeMode),t=s?.terrain,seed=s?.seed;
  if(source==="stock"){this.dispose();return source}
  const l=this.last,stable=l&&l.scope===scope&&l.source===source&&l.width===width&&l.height===height&&l.seed===seed;
  if(stable&&l.terrain===t)return source;
  const serial=JSON.stringify(t);
  this.last={scope,source,width,height,seed,terrain:t,custom:s.custom,historical:s.historical,lab:s.lab};
  if(stable&&this.serial===serial)return source;
  this.tile?.dispose();this.serial=serial;this.source=source;this.revision++;
  const now=this.clock(),entry=(!l||l.scope!==scope)&&Number.isFinite(startedAt)&&startedAt<=now?startedAt:now;
  this.preparation=new TerrainPreparation(entry);this.lastDraw=null;
  const q=this.quality.profile;
  this.tile=this.makeTiles({wake:this.wake,budget:q.budget,limit:q.limit,variant:this.layered&&source==="native"?"grain-ground":"grain",deviceBlit:this.deviceBlit&&source==="native",manifestUrl:source==="approved"?this.manifestUrl:null});
  this.tile.reset({seed,terrain:t,bounds:{...s.bounds,width,height}});
  return source;
 }
 paintBase(s,profile){const t=this.clock(),base=this.paint(s,{width:profile.W,height:profile.H,sample:profile.sample,riverX:profile.riverX,grainMode:"grain",includeObjects:!this.layered});this.preparation?.basePaint(this.clock()-t);return base}
 draw(ctx,rect,density,now=performance.now()){
  const m=this.tile?.draw(ctx,rect,density,now)??null;if(m){this.lastDraw=m;this.preparation?.observe(m,this.clock());if(m.fading)this.wake()}return m
 }
 setQuality(mode){this.scopeMode=mode;if(this.last&&scopedTerrainSource(this.last,this.last.width,this.last.height,"normal",mode)==="stock")this.dispose();this.quality.select(mode==="alder"||mode==="standard"?"medium":mode);this.tile?.setQuality(this.quality.profile);this.wake();return this.quality.profile}
 observe(dt,active){if(!this.quality.observe(dt,active&&!!this.tile&&!this.tile.failed))return false;this.tile?.setQuality(this.quality.profile);this.wake();return true}
 get status(){return {source:this.source,revision:this.revision,quality:this.quality.mode,profile:this.quality.profile.id,error:this.tile?.failed??null,bytes:this.tile?.cache.bytes??0,deviceFrames:this.tile?.metrics?.deviceFrames??0,preparation:this.preparation?.snapshot(this.clock())??null,authored:this.lastDraw?.authored??null,targetLevel:this.lastDraw?.level??null}}
 dispose(){if(this.tile){this.tile.dispose();this.tile=null;this.revision++}this.source="stock";this.last=null;this.serial=null;this.preparation=null;this.lastDraw=null;this.quality.resetSamples()}
}
