import {ancestorTile,resolveTiles,TileCache,planTiles} from "./adaptive-tiles.mjs";
export function checkHierarchy(){
 let n=0;const assert=(v,msg)=>{if(!v)throw Error(msg);n++},budget=16*1048576;
 const p=planTiles({sx:608,sy:192,ex:640,ey:224},1200,900,16,budget),top=p.visible[0];
 assert(top.level===16,"target");
 const parent=ancestorTile(top,8,1200,900),coarse=ancestorTile(top,4,1200,900);
 assert(parent.id==="8/9/3"&&coarse.id==="4/4/1","ancestor identity");
 let q=resolveTiles(p,1200,900,new Set([coarse.id]),new Map(),budget);
 assert(q.queue.length===1&&q.queue[0].id===coarse.id,"partial manifest fallback");
 q=resolveTiles(p,1200,900,new Set([top.id,parent.id]),new Map(),budget);
 assert(q.queue[0].id===parent.id&&q.queue[1].id===top.id,"parent first");
 q=resolveTiles(p,1200,900,new Set([top.id,parent.id]),new Map([[top.id,{}]]),budget);
 assert(q.queue[0].id===top.id,"resident target skips parent");
 q=resolveTiles(p,1200,900,new Set(),new Map(),budget);
 assert(q.queue.length===0,"empty manifest");
 const closed=[],cache=new TileCache(3*1048576),bitmap=id=>({width:512,height:512,close:()=>closed.push(id)});
 for(const id of ["a","b","c"])assert(cache.insert({id},bitmap(id),new Set(),0),"insert");
 cache.resize(2*1048576,new Set(["a"]));
 assert(cache.bytes===2*1048576&&cache.items.has("a")&&!cache.items.has("b"),"resize respects preferred");
 cache.resize(0,new Set(["a","c"]));assert(cache.bytes===0&&closed.length===3,"strict budget");
 return n;
}
console.log("PASS "+checkHierarchy()+" hierarchy checks");
