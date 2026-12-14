import {AdaptiveTiles,ancestorTile} from "./adaptive-tiles.mjs";
export function checkTileRecovery(){
 let n=0;const ok=(v,m)=>{if(!v)throw Error(m);n++};
 const previous=globalThis.Worker,workers=[];class FakeWorker{constructor(){workers.push(this);this.jobs=[];this.dead=false}postMessage(m){this.jobs.push(m)}terminate(){this.dead=true}emit(m){this.onmessage({data:m})}}
 globalThis.Worker=FakeWorker;
 const rect={sx:608,sy:192,ex:640,ey:224},ctx={globalAlpha:1,save(){},restore(){},getTransform(){return {a:1,b:0,c:0,d:1,e:0,f:0}},setTransform(){},beginPath(){},rect(){},clip(){},drawImage(){}};
 const state={seed:"alder-season-15",terrain:{},bounds:{width:1200,height:900}};
 let wake=0,closed=0;const a=new AdaptiveTiles({manifestUrl:"./manifest.json",budget:16*1048576,limit:16,wake:()=>wake++});
 const bitmap=()=>({width:520,height:520,close(){closed++}});
 try{
  a.reset(state);const w=workers[0],fine="16/19/6",mid="8/9/3",low="4/4/1";
  w.emit({type:"ready",available:[fine,mid,low]});
  a.draw(ctx,rect,16,0);ok(a.active?.id===mid,"parent first");
  w.emit({type:"tile",id:mid,bitmap:bitmap(),ms:1});ok(a.active?.id===fine,"fine next");
  w.emit({type:"tile-error",id:fine,message:"digest mismatch"});
  ok(!a.failed&&!w.dead&&a.metrics.tileErrors===1&&!a.available.has(fine),"local failure");
  const draw=a.draw(ctx,rect,16,performance.now()+200);
  ok(draw.covered===1&&draw.ready===0,"parent still covers");
  ok(!a.active||a.active.id!==fine,"no retry bad tile");
  a.setQuality({limit:4,budget:16*1048576});a.draw(ctx,rect,4,performance.now()+250);ok(a.active?.id===low,"other LOD still works");
  w.emit({type:"tile",id:low,bitmap:bitmap(),ms:2});
  ok(a.cache.items.has(low)&&a.cache.items.has(mid),"healthy cache retained");
  a.reset(state);ok(w.dead&&a.cache.bytes===0,"switch releases old cache");
  w.emit({type:"tile",id:fine,bitmap:bitmap(),ms:1});ok(closed===3,"late bitmap closed");
  const newer=workers[1];newer.emit({type:"error",message:"invalid manifest"});ok(a.failed==="invalid manifest"&&newer.dead,"init failure stays fatal");
  ok(wake>0,"repaint");
  return n;
 }finally{a.dispose();globalThis.Worker=previous}
}
console.log("PASS "+checkTileRecovery()+" tile recovery checks");
