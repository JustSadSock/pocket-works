import {E} from "../../engine.js";
import {applyApprovedAlder} from "../../approved-alder.js";
import {prepareFreshTerrain} from "../../fresh-terrain.js";
import {boardCheck,mapPresets,drawRandomMap} from "../../map-library.js";
import {TerrainPipeline} from "./terrain-pipeline.mjs";
import {paintAtlasLandscape} from "./painter-grain.mjs";
// Captures real CPU ImageData. No claims about vector compositing or browser FPS.
function mockCanvas(){const c={width:1,height:1,pixels:null};const noop=()=>{};const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:d=>c.pixels=d.data,createRadialGradient:()=>({addColorStop:noop})},{get:(t,k)=>t[k]??noop});c.getContext=()=>ctx;return c}
export function checkMapMatrix(){
 let assertions=0;const ok=(v,m)=>{if(!v)throw Error(m);assertions++},rows=[],instances=[];
 const pipe=new TerrainPipeline({quality:"high",makeTiles:opts=>{const m={opts,cache:{bytes:0},disposed:false,reset(s){this.state=s},dispose(){this.disposed=true},setQuality(){}};instances.push(m);return m}});
 const matrix=mapPresets.map(p=>({...p,width:1200,random:false}));
 for(const [front,width] of [["close",1000],["field",1200],["wide",1400]])for(const objective of ["battle","crossing"]){
  let rng=width+(objective==="crossing"?17:0);
  const p=drawRandomMap({front,objective,entropy:n=>Uint8Array.from({length:n},()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng>>>24})});
  ok(p&&p.QA.valid,"random generator "+front+" "+objective);matrix.push({...p,width,random:true,objective});
 }
 for(const p of matrix){
  const F=E.forMap(p.width,900),s=F.create(p.seed,["sword"],["sword"],"adaptive",p.kind);
  if(!applyApprovedAlder(s,{campaign:false}))prepareFreshTerrain(s,F,{landscape:p.kind,seed:p.seed},boardCheck);
  const original=JSON.stringify(s.terrain),expected=s.terrain.approvedAlder?"approved":"native",source=pipe.sync(s,{width:F.W,height:F.H,scope:p.seed});
  ok(source===expected,"source "+p.seed);ok(instances.at(-1).state.bounds.width===p.width,"bounds");ok(instances.at(-1).opts.variant==="grain","frozen V8B");
  if(instances.length>1)ok(instances.at(-2).disposed,"prior disposed");
  const x=Math.max(0,Math.min(F.W-16,Math.floor(s.terrain.hasRiver===false?F.W*.5:F.riverX(s.terrain,s.terrain.ford))-8)),y=Math.max(0,Math.min(F.H-8,Math.floor(s.terrain.hasRiver===false?F.H*.5:s.terrain.ford)));
  let materialChannels=0;
  if(source==="native")for(const ratio of [2,8,16,32]){
   const options={width:F.W,height:F.H,sample:F.sample,riverX:F.riverX,box:[x,y,16,8],ratio,grainMode:"grain",createCanvas:mockCanvas};
   const c=paintAtlasLandscape(s,options);ok(c.width===16*ratio&&c.height===8*ratio,"dimensions");ok(c.pixels.length===c.width*c.height*4,"pixels");
   ok(c.pixels.every((v,i)=>i%4!==3||v===255),"opaque material");materialChannels+=c.width*c.height*3;
  }
  ok(JSON.stringify(s.terrain)===original,"geometry mutation");
  const b=s.terrain.roadCrossing;if(b?.kind==="bridge"){const q=F.sample(s.terrain,b.x,b.y);ok(q.move===1.08&&!q.water,"bridge collision")}
  rows.push({seed:p.seed,kind:p.kind,width:p.width,random:p.random,objective:p.objective??null,source,hasRiver:s.terrain.hasRiver!==false,crossing:b?.kind??null,materialChannels});
 }
 pipe.dispose();ok(instances.every(x=>x.disposed),"all workers released");
 return {assertions,rows,totalMaps:rows.length,materialChannels:rows.reduce((a,b)=>a+b.materialChannels,0)};
}
console.log(JSON.stringify(checkMapMatrix(),null,2));
