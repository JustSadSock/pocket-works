import {TerrainPreparation} from "./terrain-preparation.mjs";
import {TerrainPipeline} from "./terrain-pipeline.mjs";
export function checkPreparation(){
 let n=0;const ok=(x,m)=>{if(!x)throw Error(m);n++};
 const probe=new TerrainPreparation(100);
 ok(probe.snapshot(100).firstTerrainDrawMs===null,"no draw before rendering");
 probe.basePaint(130);probe.basePaint(500);
 probe.observe({level:1,total:0,ready:0,covered:0},310);
 ok(probe.snapshot(320).basePaintMs===130&&probe.snapshot(320).firstTerrainDrawMs===210,"first base submission");
 ok(probe.snapshot(320).firstHDRequestMs===null,"overview does not request HD");
 probe.observe({level:16,total:10,ready:0,covered:9},600);
 ok(probe.snapshot(700).firstCoverage90Ms===500&&probe.snapshot(700).firstHD90Ms===null,"parent is not target");
 ok(probe.snapshot(20700).hdTargetExceeded&&!probe.snapshot(20700).startupTargetExceeded,"separate targets");
 probe.observe({level:16,total:10,ready:9,covered:10},20800);
 ok(probe.snapshot(30000).firstHD90Ms===20700&&probe.snapshot(30000).hdTargetExceeded,"late completion recorded");
 ok(new TerrainPreparation(0).snapshot(20001).startupTargetExceeded,"deadline observation");
 let now=100,draws=0,resets=0,disposes=0;const fake=()=>({cache:{bytes:0},reset(){resets++},dispose(){disposes++},setQuality(){},draw(){draws++;return {level:8,total:4,ready:3,covered:4}}});
 const p=new TerrainPipeline({clock:()=>now,makeTiles:fake,paint:()=>{now+=300;return {}},manifestUrl:"https://example.invalid/manifest.json"});
 const state={seed:"native",terrain:{kind:"valley",height:[1]},bounds:{width:1200,height:900}},opts={width:1200,height:900,scope:"battle",startedAt:20};
 ok(p.sync(state,opts)==="native"&&resets===1&&draws===0,"sync does not wait or bake map");
 p.paintBase(state,{W:1200,H:900});p.draw({}, {},8,now);
 ok(p.status.preparation.basePaintMs===300&&p.status.preparation.firstTerrainDrawMs===380,"entry includes setup");
 now=700;p.sync(JSON.parse(JSON.stringify(state)),opts);ok(resets===1&&p.status.preparation.firstTerrainDrawMs===380,"same replay does not reset");
 now=1000;p.sync(state,{...opts,scope:"new",startedAt:900});ok(resets===2&&disposes===1&&p.status.preparation.firstTerrainDrawMs===null,"new battle new probe");
 p.dispose();ok(p.status.preparation===null,"dispose clears probe");
 return n;
}
console.log("PASS "+checkPreparation()+" preparation checks");
