import {TerrainSettings,readTerrainMode,terrainDensity,mountTerrainSettings,TERRAIN_KEY} from "./terrain-settings.mjs";
import {QUALITY} from "./terrain-quality.mjs";
export async function checkSettings(){
 let n=0;const ok=(x,m)=>{if(!x)throw Error(m);n++};
 let stored=null;const storage={getItem:k=>k===TERRAIN_KEY?stored:null,setItem(k,v){if(k!==TERRAIN_KEY)throw Error(k);stored=v}};
 ok(readTerrainMode(null,storage)==="auto","default supported HD");
 stored="high";ok(readTerrainMode("auto",storage)==="auto","query precedence");
 ok(readTerrainMode("bad",storage)==="high","stored choice");ok(readTerrainMode(null,{getItem(){throw Error("private")}})==="auto","storage guard");
 ok(terrainDensity(9,3,QUALITY.low)===9&&terrainDensity(9,3,QUALITY.high)===18&&terrainDensity(9,3,QUALITY.maximum)===27,"terrain-only density");
 let created=0,disposed=0,changes=0,changed=[],resolvers=[];
 const settings=new TerrainSettings({storage,onChange:()=>changes++,load:()=>new Promise(resolve=>resolvers.push(resolve))});
 const make=quality=>{created++;return {status:{source:"native",profile:quality},setQuality(mode){changed.push(mode);this.status.profile=mode},dispose(){disposed++}}};
 const first=settings.select("high");await Promise.resolve();ok(settings.pending&&stored==="high","async and saved");
 const second=settings.select("low");await Promise.resolve();resolvers[0](make);ok(await first===false&&created===0,"old import cannot overwrite");
 resolvers[1](make);ok(await second&&settings.pipeline.status.profile==="low"&&created===1,"latest selection");
 const instance=settings.pipeline;await settings.select("ultra");ok(settings.pipeline===instance&&changed[0]==="ultra","no new worker for quality");
 ok(settings.description==="Ультра","single profile label");
 settings.pipeline.status.source="approved";ok(settings.description==="Ультра","same settings for all sources");
 settings.pipeline.status.error="404";ok(settings.description.includes("недоступен"),"worker fallback status");
 for(const old of ["standard","original","alder"]){
  ok(readTerrainMode(null,{getItem:()=>old})==="auto","migrate removed preset");
  ok(await settings.select(old)===false&&settings.pipeline===instance&&disposed===0,"cannot switch renderer");
 }
 const broken=new TerrainSettings({storage:{setItem(){throw Error("quota")}},load:()=>Promise.reject(Error("module missing"))});
 ok(await broken.select("auto")===false&&!broken.pipeline&&!broken.pending&&broken.description.includes("не сохранено"),"import and storage fallback");
 ok(changes===4,"only current operations notify");
 const doc={createElement(tag){return {tag,children:[],textContent:"",setAttribute(k,v){this[k]=v},append(...x){this.children.push(...x)}}}};
 const parent={ownerDocument:doc,before(el){this.el=el}};const update=mountTerrainSettings(parent,settings);
 const [title,select,output]=parent.el.children;ok(title.textContent==="Качество карты"&&select.children.length===6&&select["aria-describedby"]===output.id,"actual select and labels");
 select.value="medium";select.onchange();await Promise.resolve();for(let i=0;i<8;i++)await Promise.resolve();update();ok(settings.mode==="medium"&&select.value==="medium"&&settings.pipeline?.status.profile==="medium","change handler");
 return n;
}
console.log("PASS "+await checkSettings()+" settings checks");
