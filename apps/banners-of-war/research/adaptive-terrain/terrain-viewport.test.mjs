import {TerrainViewport,VIEWPORT_BUDGET} from "./terrain-viewport.mjs";
export function checkViewport(){
 let n=0,created=0,paints=0,blits=0,stable=true,invalidating=false;const ok=(x,m)=>{if(!x)throw Error(m);n++};
 let matrix={a:2,b:0,c:0,d:2,e:8,f:9};
 const makeCtx=()=>({globalAlpha:1,globalCompositeOperation:"source-over",imageSmoothingEnabled:true,imageSmoothingQuality:"medium",getTransform:()=>matrix,save(){},restore(){},setTransform(){},clearRect(){},drawImage(){blits++}});
 const ctx=makeCtx(),V=new TerrainViewport({createCanvas:()=>{created++;return {width:1,height:1,getContext:()=>makeCtx()}}});
 const base={},opts={width:100,height:80,base,key:[1,2,3]},draw=(o=opts)=>V.draw(ctx,o,()=>{paints++;if(invalidating)V.invalidate();return stable});
 draw();ok(paints===1&&created===0,"cold direct");
 draw();ok(paints===2&&created===1&&V.status.valid&&V.status.builds===1,"repeated stable builds");
 draw();ok(paints===2&&V.status.hits===1&&blits===2,"hit no paint");
 matrix={...matrix,e:10};draw();ok(paints===3&&!V.status.valid&&V.status.builds===1,"pan direct");
 stable=false;draw();draw();ok(paints===5&&!V.status.valid,"fade no caching");
 stable=true;draw();draw();draw();ok(paints===7&&V.status.hits===2,"settled rebuild");
 V.invalidate();draw();ok(paints===8&&!V.status.valid,"worker wake invalidates");
 draw();draw();ok(V.status.hits===3,"reuse after invalidation");
 draw({...opts,key:[1,3,3]});ok(!V.status.valid,"profile or revision change");
 draw({...opts,base:{}});ok(!V.status.valid,"new raster identity");
 draw({...opts,width:4000,height:3000});ok(V.status.bytes===0&&V.status.bypasses===1,"budget bypass releases");
 invalidating=true;draw();draw();ok(!V.status.valid,"synchronous wake during paint");
 invalidating=false;draw();draw();ok(V.status.valid&&V.status.bytes===32000,"budget accounting");
 V.dispose();ok(V.status.bytes===0&&!V.status.valid,"dispose");
 ok(VIEWPORT_BUDGET===8388608,"explicit independent bound");return n
}
console.log("PASS "+checkViewport()+" viewport checks");
