import {AdaptiveTiles,ancestorTile,planTiles,resolveTiles} from "./adaptive-tiles.mjs";
export function checkParentBatch(){
 let checks=0;const ok=(v,m)=>{if(!v)throw Error(m);checks++};
 const rect={sx:608,sy:192,ex:640,ey:224},budget=48*1048576,p=planTiles(rect,1200,900,32,budget);
 const old=resolveTiles(p,1200,900,null,new Map(),budget),candidate=resolveTiles(p,1200,900,null,new Map(),budget,true);
 ok(old.queue[0].level===16,"old nearest parent");ok(candidate.queue[0].level===4,"experimental coarse priority");
 const run=(batch,angle)=>{const a=new AdaptiveTiles({budget,limit:32,batchParents:batch});a.state={};a.width=1200;a.height=900;a.level=32;
  const t=ancestorTile(p.visible[0],4,1200,900);a.cache.items.set(t.id,{tile:t,bitmap:{width:520,height:520},bytes:t.bytes,now:0});a.cache.bytes=t.bytes;
  let draws=0;const ctx={globalAlpha:1,save(){},restore(){},getTransform(){return {a:Math.cos(angle),b:Math.sin(angle),c:-Math.sin(angle),d:Math.cos(angle),e:.37,f:.56}},setTransform(){},beginPath(){},rect(){},clip(){},drawImage(){draws++}};
  const m=a.draw(ctx,rect,32,1000);return {m,draws}};
 const a=run(false,0),b=run(true,0);ok(a.draws===4&&b.draws===1,"four cores one ancestor");ok(a.m.covered===b.m.covered&&b.m.covered===4,"coverage");
 const c=run(false,.1),d=run(true,.1);ok(c.draws===d.draws,"arbitrary rotation fallback");
 return checks;
}
console.log("PASS "+checkParentBatch()+" parent batch checks");
