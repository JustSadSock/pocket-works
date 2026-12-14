import {TerrainPipeline,selectTerrainSource} from "./terrain-pipeline.mjs";
export function checkPipeline(){
 let n=0;const ok=(x,m)=>{if(!x)throw Error(m);n++},made=[],wake={n:0};
 const makeTiles=opts=>{const t={opts,cache:{bytes:0},disposed:0,reset(s){this.state=s},dispose(){this.disposed++},setQuality(q){this.q=q},draw(){return {fading:true}}};made.push(t);return t};
 const P=new TerrainPipeline({quality:"high",manifestUrl:"https://example.invalid/assets/manifest.json",makeTiles,wake:()=>wake.n++,paint:(s,o)=>o});
 const native={seed:"random",terrain:{kind:"valley",height:[1,2]},bounds:{width:1200,height:900}},opts={width:1200,height:900,scope:"battle1"};
 const alder={seed:"alder-season-15",terrain:{kind:"valley",approvedAlder:1,height:[1]},bounds:{width:1200,height:900}};
 ok(P.sync(native,opts)==="native","native");ok(made.length===1&&made[0].opts.variant==="grain"&&made[0].opts.manifestUrl===null,"native source");ok(made[0].state.bounds.width===1200,"bounds");
 P.sync(native,opts);P.sync(JSON.parse(JSON.stringify(native)),opts);ok(made.length===1,"identical replay clone");
 P.setQuality("low");ok(made[0].q.limit===4&&made.length===1,"quality keeps worker");
 P.draw({}, {}, 2,0);ok(wake.n>1,"fade wakes");
 P.sync({...native,terrain:{...native.terrain,height:[1,3]}},opts);ok(made.length===2&&made[0].disposed===1,"same-seed change invalidates");
 ok(P.sync(alder,opts)==="approved","approved");ok(made[2].opts.manifestUrl.includes("manifest.json")&&made[1].disposed===1,"approved separate worker");
 ok(P.sync(alder,{...opts,mode:"height"})==="stock"&&made[2].disposed===1,"analysis mode");
 P.sync(native,opts);P.sync(native,{...opts,scope:"battle2"});ok(made.length===5&&made[3].disposed===1,"new battle same seed");
 for(const t of [{lab:true},{historical:true},{approvedAlder:1}])ok(selectTerrainSource({...native,terrain:{...native.terrain,...t}},1200,900,"normal")==="stock","guard");
 ok(P.paintBase(native,{W:1200,H:900}).grainMode==="grain","base art V8B");
 P.dispose();ok(made[4].disposed===1&&P.status.source==="stock","dispose");
 return n;
}
console.log("PASS "+checkPipeline()+" pipeline checks");
