// Research opt-in. Preferences are independent of saved battles.
import {QUALITY} from "./terrain-quality.mjs";
export const TERRAIN_KEY="pocket-works:banners-of-war:terrain-quality:1";
export const MODES=Object.freeze(["standard","alder","original","auto","low","medium","high","ultra","maximum"]);
export const LABELS=Object.freeze({standard:"Обычные карты · HD",alder:"Ольховая долина · HD",original:"Исходная",auto:"Авто",low:"Низкая",medium:"Средняя",high:"Высокая",ultra:"Ультра",maximum:"Максимальная"});
export function readTerrainMode(query,storage){
 if(MODES.includes(query))return query;
 try{const stored=storage?.getItem(TERRAIN_KEY);if(MODES.includes(stored))return stored}catch{}
 return "standard";
}
export function terrainDensity(scale,dpr,profile){return scale*Math.min(dpr,profile?.dpr??Infinity)}
export class TerrainSettings{
 constructor({mode="original",storage,load,wake=()=>{},onChange=()=>{}}={}){
  this.mode=MODES.includes(mode)?mode:"original";this.storage=storage;this.load=load;this.wake=wake;this.onChange=onChange;
  this.pipeline=null;this.pending=null;this.error=null;this.stored=true;this.generation=0;
 }
 notify(){this.onChange();this.wake()}
 async select(mode,{persist=true}={}){
  if(!MODES.includes(mode))return false;
  this.mode=mode;this.error=null;
  if(persist){try{if(!this.storage)throw Error("storage unavailable");this.storage.setItem(TERRAIN_KEY,mode);this.stored=true}catch{this.stored=false}}
  const token=++this.generation;
  if(mode==="original"){this.pipeline?.dispose();this.pipeline=null;this.pending=null;this.notify();return true}
  if(this.pipeline){this.pipeline.setQuality(mode);this.notify();return true}
  const pending=Promise.resolve().then(()=>this.load());this.pending=pending;this.notify();
  try{
   const make=await pending;if(token!==this.generation)return false;
   this.pipeline=make(mode);this.pending=null;this.notify();return true;
  }catch(e){if(token!==this.generation)return false;this.pending=null;this.error=String(e);this.notify();return false}
 }
 get description(){
  const unsaved=this.stored?"":" · не сохранено";
  if(this.mode==="original")return "Исходная отрисовка"+unsaved;
  if(this.pending)return "Подключение адаптивного ландшафта…"+unsaved;
  const s=this.pipeline?.status;
  if(this.error||s?.error)return "Используются доступные текстуры · адаптивный слой недоступен"+unsaved;
  if(this.mode==="standard")return "Готовые, случайные и исторические карты: до 8× · кэш до 32 МиБ · специальные сценарии без изменений"+unsaved;
  if(this.mode==="alder")return "Ольховая долина: до 8× · кэш до 32 МиБ · другие карты без изменений"+unsaved;
  const id=s?.profile??(this.mode==="auto"?"high":this.mode),q=QUALITY[id];
  const prefix=this.mode==="auto"?"Авто: "+LABELS[id]+" · ":"";
  const current=s?.source==="stock"?"В поддерживаемом бою: ":"";
  const alder=s?.source==="approved"?" · Ольховая долина: 8× по всей карте при установленном пакете, выше выборочно":"";
  return current+prefix+"до "+q.limit+"× · кэш до "+Math.round(q.budget/1048576)+" МиБ"+alder+unsaved;
 }
}
export function mountTerrainSettings(before,settings){
 const doc=before.ownerDocument,label=doc.createElement("label");label.className="atlas-ui-setting";
 const title=doc.createElement("span");title.textContent="Детализация ландшафта";
 const select=doc.createElement("select");select.id="terrain-quality-choice";select.setAttribute("aria-label","Детализация ландшафта");select.setAttribute("aria-describedby","terrain-quality-readout");
 for(const mode of MODES){const option=doc.createElement("option");option.value=mode;option.textContent=LABELS[mode];select.append(option)}
 const output=doc.createElement("output");output.id="terrain-quality-readout";output.setAttribute("aria-live","polite");
 label.append(title,select,output);before.before(label);
 const update=()=>{select.value=settings.mode;const next=settings.description;if(output.textContent!==next)output.textContent=next};
 select.onchange=()=>{void settings.select(select.value);update()};update();return update;
}
