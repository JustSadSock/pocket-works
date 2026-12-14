import {AdaptiveTiles,coverageParents,planTiles,resolveTiles} from "./adaptive-tiles.mjs";
export function checkCoveragePolicy(){
 let n=0;const ok=(v,m)=>{if(!v)throw Error(m);n++};
 const rect={sx:608,sy:208,ex:640,ey:240},budget=48*1048576,p=planTiles(rect,1200,900,32,budget);
 const parents=coverageParents(p,1200,900,new Map());
 ok(parents.length>0,"fallback selected");
 ok(new Set(parents.map(t=>t.id)).size===parents.length,"unique");
 const covers=(v,t)=>t.x>=v.x&&t.x+t.w<=v.x+v.w&&t.y>=v.y&&t.y+t.h<=v.y+v.h;
 ok(p.visible.every(t=>parents.some(v=>covers(v,t))),"all uncovered targets have ancestor");
 ok(coverageParents(p,1200,900,new Map(parents.map(t=>[t.id,{}]))).length===0,"resident ancestor skips work");
 const q=resolveTiles(p,1200,900,null,new Map(),budget,false,true);
 ok(q.visible.size===p.visible.length,"all fine targets kept");
 ok([...q.wanted.values()].reduce((sum,t)=>sum+t.bytes,0)<=budget*.88,"working set budget");
 const limited=new Set([p.visible[0].id]),old=resolveTiles(p,1200,900,limited,new Map(),budget,false,false),next=resolveTiles(p,1200,900,limited,new Map(),budget,false,true);
 ok(JSON.stringify(old.queue)===JSON.stringify(next.queue),"partial approved manifest unchanged");
 const prior=globalThis.Worker,workers=[];class FakeWorker{constructor(){workers.push(this);this.jobs=[]}postMessage(m){this.jobs.push(m)}terminate(){this.dead=true}emit(m){this.onmessage({data:m})}}
 globalThis.Worker=FakeWorker;
 const a=new AdaptiveTiles({budget,limit:32,retainStale:true});
 const state={seed:"test",terrain:{},bounds:{width:1200,height:900}};
 let closed=0;
 try{
  a.reset(state);const w=workers[0];w.emit({type:"ready"});
  const t=p.visible[0],bitmap=()=>({width:520,height:520,close(){closed++}});
  a.active=t;a.queue=[];w.emit({type:"tile",id:t.id,bitmap:bitmap(),ms:10});
  ok(a.cache.items.has(t.id)&&a.metrics.retained===1&&closed===0,"stale tile retained without eviction");
  a.active=t;w.emit({type:"tile",id:t.id,bitmap:bitmap(),ms:10});ok(closed===1,"duplicate released once");
  const another=p.visible[1];a.setQuality({limit:4,budget:16*1048576});a.active=another;w.emit({type:"tile",id:another.id,bitmap:bitmap(),ms:10});ok(!a.cache.items.has(another.id)&&closed===2,"quality decrease rejects stale high level");
  a.reset(state);ok(w.dead&&a.cache.bytes===0,"map reset frees prior epoch");
  w.emit({type:"tile",id:t.id,bitmap:bitmap(),ms:10});ok(closed===4,"late old epoch closed");
 }finally{a.dispose();globalThis.Worker=prior}
 return n;
}
console.log("PASS "+checkCoveragePolicy()+" coverage checks");
