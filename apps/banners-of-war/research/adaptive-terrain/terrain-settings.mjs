// Research opt-in. Preferences are independent of saved battles.

export const TERRAIN_KEY="pocket-works:banners-of-war:terrain-quality:1";
export const MODES=Object.freeze(["auto","low","medium","high","ultra","maximum"]);
export const LABELS=Object.freeze({auto:"Авто",low:"Низкая",medium:"Средняя",high:"Высокая",ultra:"Ультра",maximum:"Максимальная"});
export function readTerrainMode(query,storage){
 if(MODES.includes(query))return query;
 try{const stored=storage?.getItem(TERRAIN_KEY);if(MODES.includes(stored))return stored}catch{}
 return "auto";
}
export function terrainDensity(scale,dpr,profile){return scale*Math.min(dpr,profile?.dpr??Infinity)}
export class TerrainSettings{
 constructor({mode="auto",storage,load,wake=()=>{},onChange=()=>{}}={}){
  this.mode=MODES.includes(mode)?mode:"auto";this.storage=storage;this.load=load;this.wake=wake;this.onChange=onChange;
  this.pipeline=null;this.pending=null;this.error=null;this.stored=true;this.generation=0;
 }
 notify(){this.onChange();this.wake()}
 async select(mode,{persist=true}={}){
  if(!MODES.includes(mode))return false;
  this.mode=mode;this.error=null;
  if(persist){try{if(!this.storage)throw Error("storage unavailable");this.storage.setItem(TERRAIN_KEY,mode);this.stored=true}catch{this.stored=false}}
  const token=++this.generation;
  if(this.pipeline){this.pipeline.setQuality(mode);this.notify();return true}
  const pending=Promise.resolve().then(()=>this.load());this.pending=pending;this.notify();
  try{
   const make=await pending;if(token!==this.generation)return false;
   this.pipeline=make(mode);this.pending=null;this.notify();return true;
  }catch(e){if(token!==this.generation)return false;this.pending=null;this.error=String(e);this.notify();return false}
 }
 get description(){
  const unsaved=this.stored?"":" · не сохранено";
  if(this.pending)return "Подключение адаптивного ландшафта…"+unsaved;
  const s=this.pipeline?.status;
  if(this.error||s?.error)return "Используются доступные текстуры · адаптивный слой недоступен"+unsaved;
  const tier=s?.profile??(this.mode==="auto"?"high":this.mode);
  const name=this.mode==="auto"?"Авто · "+LABELS[tier]:LABELS[tier];
  return name+(s?.baseTotal&&s.baseReady<s.baseTotal?" · подготовка карты "+Math.floor(100*s.baseReady/s.baseTotal)+"%":"")+unsaved;
 }
}
export function mountTerrainSettings(before,settings){
 const doc=before.ownerDocument,label=doc.createElement("label");label.className="atlas-ui-setting";
 const title=doc.createElement("span");title.textContent="Качество карты";
 const select=doc.createElement("select");select.id="terrain-quality-choice";select.setAttribute("aria-label","Качество карты");select.setAttribute("aria-describedby","terrain-quality-readout");
 for(const mode of MODES){const option=doc.createElement("option");option.value=mode;option.textContent=LABELS[mode];select.append(option)}
 const output=doc.createElement("output");output.id="terrain-quality-readout";output.setAttribute("aria-live","polite");
 label.append(title,select,output);before.before(label);
 const update=()=>{select.value=settings.mode;const next=settings.description;if(output.textContent!==next)output.textContent=next};
 select.onchange=()=>{void settings.select(select.value);update()};update();return update;
}
