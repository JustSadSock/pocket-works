import {TILE,GUTTER,pickLevel,tilesFor,planTiles,TileCache} from "./adaptive-tiles.mjs";
function check(){
 let n=0;const ok=(v,label)=>{if(!v)throw Error(label);n++};
 ok(pickLevel(1.16,1)===2,"upgrade");ok(pickLevel(1.05,2)===2,"hold");ok(pickLevel(.89,2)===1,"down");ok(pickLevel(99,1,32)===32,"max");
 let r={sx:0,sy:0,ex:128,ey:64};const ts=tilesFor(r,1200,900,8);
 ok(ts.length===2,"exclusive edge");ok(ts[1].x===64,"alignment");
 const edge=tilesFor({sx:1190,sy:890,ex:1200,ey:900},1200,900,8);
 ok(edge.length===2&&edge.every(t=>t.x+t.w===1200)&&edge.at(-1).y+edge.at(-1).h===900,"world edge");
 ok(tilesFor({...r,ex:0},1200,900,8).length===0,"empty");
 const p=planTiles({sx:50,sy:50,ex:170,ey:120},1200,900,8,32*1048576);
 ok(p.queue.length>p.visible.length,"prefetch");ok(p.visible.every((t,i)=>p.queue[i]===t),"visible first");
 const q=planTiles({sx:0,sy:0,ex:1200,ey:900},1200,900,16,16*1048576);
 ok(q.level<16&&q.visible.reduce((s,t)=>s+t.bytes,0)<=16*1048576*.65,"budget degrade");
 let closed=0;const img=()=>({width:10,height:10,close(){closed++}}),c=new TileCache(800);
 ok(c.insert({id:"a"},img(),new Set(),0),"insert a");ok(c.insert({id:"b"},img(),new Set(),0),"insert b");
 c.get("a");ok(c.insert({id:"c"},img(),new Set(),0)&&!c.items.has("b")&&closed===1,"LRU");
 ok(!c.insert({id:"d"},img(),new Set(["a","c"]),0)&&closed===2&&c.bytes===800,"pinned cap");
 c.clear();ok(closed===4&&c.bytes===0,"release");
 for(let level of [2,4,8,16,32])for(let i=0;i<40;i++){
  const x=(i*37.13)%1100,y=(i*29.5)%800,rect={sx:x,sy:y,ex:x+100,ey:y+100},a=tilesFor(rect,1200,900,level);
  let area=0;for(const t of a)area+=Math.max(0,Math.min(t.x+t.w,rect.ex)-Math.max(t.x,rect.sx))*Math.max(0,Math.min(t.y+t.h,rect.ey)-Math.max(t.y,rect.sy));
  ok(Math.abs(area-10000)<1e-6,"coverage "+level+" "+i);
 }
 return n;
}
console.log("PASS "+check()+" pure JS assertions");
