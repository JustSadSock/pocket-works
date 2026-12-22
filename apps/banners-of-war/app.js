import {describeStop,autoBudget,watchQuietRound} from './quiet-round.js';
import {reviewCommand} from './command-review.js';
import {atlasSnapshot,ATLAS_PROFILE} from './battlefield-physical.mjs';
function markAtlas(s){
 if(s.astra===true&&!s.astraEngineProfile&&!s.terrain.approvedAlder)s.astraEngineProfile=ATLAS_PROFILE;
}
import {nextBattleCampaign} from './astra/campaign.js';
import {createBattleSaves} from './astra/battle-save.js';
import {createHistoryJournal} from './astra/history-journal.js';
import {standing as astraStanding} from './astra/state.js';
import {createPainter as createAstraPainter} from './astra/paint.js';
import {battleEpisodes,episodeFrame,showEpisodes} from "./turning-point.js";
import {prepareReview,organizeReview} from "./review-folio.js";
import {drawAlderRoad} from "./alder-road.js";
import {drawCroftHouses} from "./croft-paint.js";
import {croftBlocked} from "./croft-layout.js";
import {drawBridge} from "./bridge-art.js";
import {eligibleFreshTerrain} from "./fresh-terrain.js";
import {chosenInfantryConfig,toNativePlayback} from './fighter-beta/native-shell/pilot-ui.mjs';
import {paintAtlasLandscape} from "./landscape-atlas-painter.js";
import {createApprovedTerrain,paintApprovedAnnotations} from "./approved-terrain.js";
import {createAlderPhysicalProvider} from "./battlefield-alder-physical.mjs";
import {ALDER_ENGINE_PROFILE} from "./astra/alder-integration.js";
const authoredPhysicalProvider=createAlderPhysicalProvider();
import {TerrainSettings,readTerrainMode,mountTerrainSettings,terrainDensity} from "./research/adaptive-terrain/terrain-settings.mjs";
import {ALDER_SEED} from "./approved-alder.js";
import {mapPresets,drawRandomMap,kindsForObjective} from "./map-library.js";
import './atlas-primitives.js';
import {createRegimentSprites,DETAIL_ZOOM} from './regiment-sprites.js';
import {mountFieldBook} from './field-book.js';
import {mountNetwork} from './network-ui.js';
import {marchGroup,groupArrivalIssue,GROUP_ARRIVAL_NOTICE,marchNotice,regimentReview,objectiveText,campaignContinuity,campaignAvailabilityText,campaignOutcomeText,compileIntent,changeFirePermission,squareFrontage} from './command-advice.js';
import {compareTimelines,paintTimeline} from './branch-comparison.js';
import {mountLaboratory} from './laboratory-ui.js';
import {E} from './engine.js';
import {createRadialOrders,radialChoices,approachBends,approachOrder} from './radial-orders.js';
import {createRidgeAssault} from './ridge-assault.mjs';
import {PRESETS,QUALITIES,armyCost,armyPopulation,validArmy,createCustom,createFordAssault,FORD_ASSAULT_TITLE,campaignSummary,regiment,regimentCost,defaultForm,campaignOptions,campaignLength,campaignOutcome,ARMY_RECIPES} from './custom-battle.js';
import {organizations,groupUnits,centre,groupPlan,hqObserves,headquarters,knownGroup,knownPacket,commandNodes,editOrganization} from './historical-command.js';
import {historicalProfiles} from './historical-profiles.js';
import {chronicles,scenario,chronicleBrief,createHistorical,historicalScore,packTimeline,unpackTimeline,forkTimeline,timelineMetrics,studyFrame,studyInterpretations,battlePhases,packHistoryGraph,unpackHistoryGraph} from './chronicles.js';
import {createPerformanceLab} from "./performance-lab.mjs";
import {createWorkshopMode} from '../../shared/workshop-mode.js';
import {installMobileRuntime} from '../../shared/mobile-runtime.js';
(function main(E,installMobileRuntime){
 let terrainEntryAt=null;
 installMobileRuntime();
 createWorkshopMode({appName:"Banners of War",version:"0.8.3",cachePrefix: 'banners-of-war-',storageNamespace: "pocket-works:banners-of-war",async onReset(){await astraJournal.clear().catch(()=>{});location.reload()}});
 decorateWorkshop();
 function decorateWorkshop(){
  const root=document.querySelector(".workshop-mode");if(!root)return;
  root.classList.add("banners-workshop");
  const find=(s)=>root.querySelector(s);
  const dictionary=new Map(Object.entries({
   "WORKSHOP MODE":"Служебные данные игры","Close Workshop Mode":"Закрыть диагностику",
   "Captured errors":"Ошибки игры","No captured runtime errors.":"Ошибок выполнения не зарегистрировано.",
   "Collecting runtime data…":"Собираю данные…","Viewport":"Область экрана","DPR":"Плотность пикселей",
   "Mode":"Режим отображения","Network":"Сеть","Orientation":"Ориентация","Worker":"Служебный процесс",
   "App storage":"Данные игры","Owned caches":"Кэши игры","Errors":"Ошибки","Clear":"Очистить список",
   "Refresh":"Обновить","Copy report":"Копировать отчёт","Copied":"Скопировано","Copy failed":"Не удалось скопировать",
   "Export JSON":"Скачать JSON","Clear app cache":"Очистить кэш игры","Reset app data":"Сбросить данные игры",
   "Tap again to clear":"Нажмите ещё раз, чтобы очистить","Tap again to reset":"Нажмите ещё раз, чтобы сбросить",
   "Done":"Готово","Failed":"Не удалось","online":"Подключена","offline":"Нет подключения",
   "browser":"Браузер","standalone":"Установленное приложение","fullscreen":"Полный экран","minimal-ui":"Компактное окно",
   "none":"Не запущен","waiting":"Ожидает","activated":"Работает","landscape-primary":"Горизонтальная",
   "landscape-secondary":"Горизонтальная","portrait-primary":"Вертикальная","portrait-secondary":"Вертикальная",
   "Ctrl/⌘ + Shift + W · app-owned data only":"Ctrl/⌘ + Shift + W · только данные Banners of War"
  }));
  const close=find(".workshop-mode__close");close.setAttribute("aria-label","Закрыть диагностику");
  find(".workshop-mode__backdrop").setAttribute("aria-label","Закрыть диагностику");
  close.innerHTML=supportGlyph("i-atlas-close");
  find("#workshop-title").insertAdjacentHTML("beforebegin","<h2 class='banners-workshop-title' id='banners-workshop-label'>Диагностика</h2>");find(".workshop-mode__panel").setAttribute("aria-labelledby","banners-workshop-label");
  find("#workshop-title").classList.add("banners-workshop-app");
  const maintenance=document.createElement("details");maintenance.className="banners-workshop-maintenance";
  maintenance.innerHTML=`<summary><span>Кэш и локальные данные</span>${supportGlyph("i-chevron","support-caret")}</summary><p>Кэш можно скачать заново. Сброс данных удаляет настройки и локальные сохранения этой игры. Для каждого действия нужно второе нажатие.</p><div class="workshop-mode__actions"></div>`;
  const actions=find(".workshop-mode__actions");
  for(const id of ["[data-workshop-clear-cache]","[data-workshop-reset]"])maintenance.lastElementChild.append(find(id));
  actions.after(maintenance);
  const safeSelectors=".workshop-mode__header p,.workshop-mode__status,.workshop-mode__metric dt,.workshop-mode__metric dd,.workshop-mode__section-head h3,.banners-workshop button:not([data-workshop-close]),.banners-workshop footer,[data-workshop-errors] li";
  function translate(){
   for(const node of root.querySelectorAll(safeSelectors)){
    if(node.children.length)continue;
    const value=node.textContent,translation=dictionary.get(value);
    const updated=/^Updated (.+) · (\d+) storage key(s)?$/.exec(value);
    if(translation)node.firstChild.data=translation;
    else if(updated)node.firstChild.data=`Обновлено ${updated[1]} · записей в хранилище: ${updated[2]}`;
   }
  }
  translate();new MutationObserver(translate).observe(root,{childList:true,subtree:true});
 }
 const $=id=>document.getElementById(id),canvas=$("map"),ctx=canvas.getContext("2d"),key="pocket-works:banners-of-war:battle:1",budget=1500,defaultRoster=["spear","spear","sword","pike","archer","crossbow","knight","lightHorse"],types=E.types;
 const delayNames={yield:"Уступает дорогу",detour:"Обходит своих",group:"Синхронизация",reshape:"Перестроение",terrain:"Местность",crowding:"Дружественный затор",contact:"Боевой контакт",condition:"Ожидание условия",passage:"Ожидание прохода"},frontNames={rout:"Бегство",withdraw:"Отход",disordered:"Разрушение строя",yield:"Вытеснение",engaged:"Удержание фронта",push:"Давление вперёд",breakthrough:"Проход за линию",free:"Вне боя"};const fmt=n=>Math.round(n).toLocaleString("ru-RU"),clamp=E.clamp;
 if(location.pathname.includes("/research/integrated-agincourt/"))document.documentElement.dataset.commandStyle=new URLSearchParams(location.search).get("commandStyle")==="ledger"?"ledger":"field";
 const roles={militia:"Многочисленный резерв; слабая дисциплина",spear:"Прикрытие и оборона против конницы",sword:"Ближний бой и контратака",pike:"Подготовленный длинный фронт",archer:"Дистанционное давление; требует прикрытия",crossbow:"Редкие мощные залпы",knight:"Удар по незащищённому флангу",lightHorse:"Разведка, обход, преследование",horseArcher:"Подвижный обстрел",guard:"Свита полководца"};
 const commands={move:"Марш",run:"Бег",advance:"Наступать",attack:"Атака",charge:"Натиск",shoot:"Стрельба",hold:"Стоять",brace:"Оборона",retreat:"Отход",reserve:"Резервный маршрут",pursue:"Преследовать",rally:"Сбор",cease:"Не стрелять"};
 let roster=[...defaultRoster],state=null,orders={},selected=new Set(),multi=false,phase="setup",observer=false,mode=null,history=[],play=null,frame=0,playing=false,view={z:1,x:0,y:0},pointers=new Map(),gesture=null,draft=null,terrainCache=null,terrainSeed=null,dirty=true,last=0,acc=0,notifyTimer=0,confirmAt=0;
 let labUI=null,netUI=null;let branches=[],branchName="Исходная линия",branchId="root",branchParent=null,branchFork=null,branchNote="",studySession=null,battleId=null,audioPilotEligible=false,commandDraft=null,commandFocus=null,groupMarkers=[];
 const safeText=v=>String(v??"").replace(/[&<>"\']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","\'":"&#39;"}[c]));
 const research=location.pathname.includes("/research/integrated-agincourt/")?globalThis.__bowIntegratedPreview:null;
 const battleSaves=createBattleSaves(localStorage,key);
 const astraJournal=createHistoryJournal(globalThis.indexedDB);
 let astraSaved=null;
 const loadAstraSaved=astraJournal.readActive().then(saved=>{astraSaved=saved}).catch(()=>{});
 const archiveKey=key+":chronicle",readArchive=()=>{try{return JSON.parse(localStorage.getItem(archiveKey)||"[]")}catch{return []}};
 let lastCompositionPhase=null;let independentMarch=false;let intentMode=null,intentPanel=null,contextIntent=null,contextSelection="";
 const intentActive=()=>!!research?.intentCommand&&!!state?.custom&&!state.commandHierarchy&&!observer&&!studySession;
 const primaryIntents=['move','attack','hold','retreat'];
 const intentOptions=()=>({pace:$('intent-pace')?.value,navigation:!!$('intent-nav')?.checked,intensity:$('intent-intensity')?.value,pursuit:!!$('intent-pursuit')?.checked,posture:$('intent-posture')?.value});
 const priorOrder=u=>orders[u.id]||{...u.order,stages:E.copy(u.program||[])};
 const fireAllowed=o=>o.kind!=='cease'&&!(o.firePolicyVersion===1&&o.fireAllowed===false);
 const intentPrior=u=>{const prior=priorOrder(u);if(!stageRule)return prior;let allowed=fireAllowed(prior),stages=prior.stages||[],end=Number.isInteger(stageRule.editIndex)?stageRule.editIndex:stages.length;for(const st of stages.slice(0,end)){if(st.kind==="cease")allowed=false;else if(st.firePolicyVersion===1)allowed=st.fireAllowed!==false}return {...prior,kind:prior.kind==="cease"?"hold":prior.kind,firePolicyVersion:1,fireAllowed:allowed};};
 let colors=["#315f79","#a14331"],paletteAlt=false,stageRule=null,undoStack=[],redoStack=[],sheetOpen=true,atlasBounds=null;
 const field=()=>E.forState(state);const screen=()=>play?play.frames[Math.min(frame,play.frames.length-1)]:state;const canSee=(s,u)=>observer||(s.commandHierarchy?hqObserves(E,s,u):E.visible(s,0,u));const sighting=(s,id)=>{let u=s.units.find(v=>v.id===id);return u&&canSee(s,u)?u:s.commandHierarchy?null:s.known?.[0]?.[id]};const publicEvents=s=>s.events.filter(e=>observer||(s.commandHierarchy&&!s.result?e.hqSeen:!s.fog||e.side===0||e.seen?.[0]));const publicUnits=s=>s.units.filter(u=>observer||!s.fog||u.side===0&&(!s.commandHierarchy||s.result||canSee(s,u)));
 const own=()=>state?.units.filter(u=>u.side===0&&selected.has(u.id)&&E.alive(u)&&!u.rout&&canSee(state,u))||[];
 let enemyRoster=[...defaultRoster],armySide=0,armySizes=[1,1],armyQualities=["regular","regular"],armyOverrides=[[],[]];
 const allowedForms=E.allowedFieldForms;
 const army=i=>{
  const list=i?enemyRoster:roster;
  const overrides=armyOverrides[i].map((entry,j)=>entry?.form==="shield"&&!E.canUseShieldWall({type:list[j]})?{...entry,form:defaultForm(list[j])}:entry);
  return {roster:list,size:armySizes[i],quality:armyQualities[i],...(overrides.some(Boolean)?{overrides}:{})};
 };
 const money=()=>armyCost(army(armySide));
 const editRoster=()=>armySide?enemyRoster:roster;
 function replaceRoster(list){if(armySide)enemyRoster=[...list];else roster=[...list];armyOverrides[armySide]=[];setupRoster()}
 function hint(text,guide=false){
  const status=$("maphint");status.textContent=text;status.toggleAttribute("data-map-guide",guide);
  status.toggleAttribute("data-quiet-order",approvedA&&text==="Приказ записан. Пунктир показывает маршрут.");
  clearTimeout(notifyTimer);
  if(phase==="plan"||phase==="deploy"&&state?.custom&&!observer)notifyTimer=setTimeout(()=>{
   status.textContent=approvedA?"":"Выберите знамя или приказ. Пустая карта — камера.";
   status.setAttribute("data-map-guide","");
   status.removeAttribute("data-quiet-order");
  },5000)
 }
 function setupRoster(){let list=editRoster(),a=army(armySide),cost=money(),valid=[0,1].every(i=>validArmy(army(i)));for(const [id,recipe] of Object.entries(PRESETS)){const matches=a.roster.length===recipe.length&&a.roster.every((unit,i)=>unit===recipe[i])&&!a.overrides?.some(Boolean);$(id).setAttribute("aria-pressed",String(matches));}$("budget").textContent=cost+" / "+budget;$("budget-meter").value=Math.min(cost,budget);$("budget-meter").classList.toggle("over",cost>budget);$("budget-note").textContent=cost>budget?"Превышение на "+(cost-budget):"Свободно "+(budget-cost)+" очков";$("start").disabled=!valid;$("start-prepared").disabled=!valid;$("setup-preparation-validation").textContent=valid?"Обе армии готовы.":[0,1].flatMap(i=>{const a=army(i),n=a.roster.length,c=armyCost(a),why=[];if(n<4||n>12)why.push(n+" полков, нужно 4–12");if(c>budget)why.push("превышен бюджет на "+(c-budget)+" оч.");return why.length?[(i?"Противник":"Свои войска")+": "+why.join(", ")]:[]}).join(". ")||"Проверь состав обеих армий.";$("army-side").value=String(armySide);$("army-size").value=String(a.size);$("army-quality").value=a.quality;$("army-summary").textContent=[0,1].map(i=>(i?"Противник":"Свои")+": "+army(i).roster.length+" полков, "+(armyPopulation(army(i))-($('mounted-retinues').checked?0:types.guard.n))+" бойцов, "+armyCost(army(i))+" оч.").join(" · ");$("army-validation").toggleAttribute("data-setup-ready",valid);$("army-validation").textContent=valid?"Обе армии готовы. "+($('mounted-retinues').checked?"Свиты включены.":"Без свит."):"Каждой армии нужно 4–12 полков в пределах 1500 очков."; $("roster").replaceChildren();for(const [id,t] of Object.entries(types)){if(id==="guard")continue;let row=document.createElement("div");row.className="rosterrow";let d=document.createElement("div"),price=Math.round(t.cost*a.size*QUALITIES[a.quality].cost);d.innerHTML="<b>"+t.name+"</b><small>"+Math.round(t.n*a.size)+" бойцов · "+price+" очков</small><small class=\"troop-role\">"+roles[id]+"</small><small>Мораль "+t.morale+" · "+(t.range?"дальность "+t.range+" м":t.horse?"конный полк":"пехота")+"</small>";let minus=document.createElement("button"),plus=document.createElement("button"),n=document.createElement("output");minus.textContent="−";plus.textContent="+";n.textContent=list.filter(x=>x===id).length;minus.setAttribute("aria-label","Убрать "+t.name);plus.setAttribute("aria-label","Добавить "+t.name);minus.disabled=!list.includes(id);plus.disabled=list.length>=12||cost+price>budget;minus.onclick=()=>{let i=list.indexOf(id);list.splice(i,1);armyOverrides[armySide].splice(i,1);setupRoster()};plus.onclick=()=>{list.push(id);setupRoster()};row.append(d,minus,n,plus);$("roster").append(row)}let editor=$("regiment-list");editor.replaceChildren();list.forEach((type,i)=>{let r=regiment(a,i),row=document.createElement("div");row.className="regiment-editor";let title=document.createElement("b");title.textContent=(i+1)+". "+types[type].name+" · "+Math.round(types[type].n*r.size)+" чел. · "+regimentCost(r)+" оч.";row.append(title);let role=document.createElement("small");role.className="regiment-role";role.textContent=roles[type]+" · подготовка: "+(r.quality==="veteran"?"ветераны":r.quality==="levy"?"ополчение":"регулярные");row.append(role);for(let [field,label,choices] of [["size","Размер",[[.75,"75%"],[1,"100%"],[1.25,"125%"]]],["quality","Подготовка",[["levy","Ополчение"],["regular","Регулярные"],["veteran","Ветераны"]]],["form","Строй",allowedForms(type).map(f=>[f,E.forms[f].name])]]){let l=document.createElement("label"),sel=document.createElement("select");l.textContent=label;sel.id="regiment-"+i+"-"+field;for(let [value,name] of choices){let o=document.createElement("option");o.value=value;o.textContent=name;sel.append(o)}sel.value=String(r[field]);sel.onchange=()=>{armyOverrides[armySide][i]={...armyOverrides[armySide][i],[field]:field==="size"?+sel.value:sel.value};setupRoster()};l.append(sel);row.append(l)}let reset=document.createElement("button");reset.textContent="По умолчанию";reset.onclick=()=>{armyOverrides[armySide][i]=null;setupRoster()};row.append(reset);editor.append(row)})}
 function makeSave(current=null,archive=branches){
  const s=current?.state||state;
  return {format:5,state:s,orders:current?.orders||orders,historyGraph:packHistoryGraph(current?.history||history,archive),battleId,
   branchName:current?.name??branchName,branchId:current?.id??branchId,branchParent:current?current.parent??null:branchParent,
   branchFork:current?current.fork??null:branchFork,branchNote:current?.note??branchNote,
   phase:(current?.phase??phase)==="deploy"?"deploy":s.result?"result":"plan",observer:current?.observer??observer,paletteAlt,audioPilotVersion:audioPilotEligible?1:0};
 }
 function persistBattle(stored){
  const failed=()=>{hint("Не удалось сохранить бой. Последнее сохранение не изменено.");return false};
  try{
   const raw=JSON.stringify(stored);
   if(stored.state.astra)return astraJournal.writeActive(raw).then(()=>{
    astraSaved=raw;syncResumeButtons();return true;
   }).catch(failed);
   battleSaves.write(raw);syncResumeButtons();return true;
  }catch{return failed()}
 }
 function save(){if(!state||studySession||inFootTraining())return false;return persistBattle(makeSave())}
 function load(slot){try{let v=slot==="astra"&&astraSaved?JSON.parse(astraSaved):battleSaves.read(slot);if(!v?.state?.units?.length||!v.state.terrain)return null;if(v.format===5){Object.assign(v,unpackHistoryGraph(v.historyGraph,v.state.terrain))}else if(v.format===3||v.format===4){v.branches=(v.branches||[]).map(t=>unpackTimeline(t,v.state.terrain));v.history=(v.history||[]).map(r=>({...r,before:{...r.before,terrain:v.state.terrain}}))}else{v.history=[];v.migrated=true}return v}catch{return null}}
 const atlasOrders=$("atlas-orders"), atlasTools=$("atlas-tools"), atlasBattleMenu=$("atlas-battle-menu");
 const fieldAtlas=!!atlasOrders;
 let coverOnResize=false;
 const inlinePlayback=$("replay-time");
 let cachedReplay=null,replayReturn=null,savingRound=false;
 const approvedA=!!$("regimentToggle");
 // One saved battle HUD preference, available from either settings menu; CSS caps it by viewport.
 const atlasSizeKey="pocket-works:banners-of-war:ui-size:1", atlasSizes=["auto","100","125","150"];
 let atlasSize="auto", atlasSizeStored=true;
 const atlasFactor=()=>Number(getComputedStyle($("battle")).getPropertyValue("--atlas-ui-factor"))||1;
 // Some WebKit versions expose pre-zoom CSSOM rectangles even though input uses
 // visual viewport coordinates. Calibrate against the untransformed book launcher.
 const atlasRect=el=>{
  const r=el.getBoundingClientRect(), book=$("field-book-open"), factor=atlasFactor();
  if(factor===1||!book?.offsetWidth||!el.closest(".status,.dock,.regiment,#atlas-navigation,#atlas-maptools,#maphint,.scale"))return r;
  if(Math.abs(book.getBoundingClientRect().width-book.offsetWidth)>.75)return r;
  return new DOMRect(r.x*factor,r.y*factor,r.width*factor,r.height*factor);
 };
 const atlasSizeReadout=()=>{
  const output=$("atlas-ui-effective");if(!output)return;
  const actual=Math.round(atlasFactor()*100);
  output.textContent=`${$("battle").hidden?"В бою на этом экране":"Сейчас"}: ${actual}%${atlasSize!=="auto"&&Number(atlasSize)>actual?" · ограничено размером экрана":""}${atlasSizeStored?"":" · не сохранено"}`;
 };
 if(approvedA&&!research){
  try{const value=localStorage.getItem(atlasSizeKey);if(atlasSizes.includes(value))atlasSize=value}catch{atlasSizeStored=false}
  $("battle").dataset.uiSize=atlasSize;
  addEventListener("resize",atlasSizeReadout);
 }
 function atlasPage(page){if(!approvedA)return;$("desk").dataset.page=page;const tab=$("atlas-parameters");tab.setAttribute("aria-pressed",String(page==="tools"));tab.querySelector("span").textContent=page==="tools"?"‹ Приказы":"Параметры ›";}
 function defaultAtlasPage(){atlasPage($("planning").hidden?"tools":"commands")}
 let atlasCardClosed=false,atlasLastSelection="";
 const atlasHeader=document.querySelector("#shell > header"), atlasHeaderNodes=atlasHeader?[...atlasHeader.children].filter(n=>!n.classList.contains("brand")):[];
 if(approvedA){
  const back=atlasHeader.querySelector("a"), diagnostics=atlasHeader.querySelector("[data-workshop-trigger]");
  const headerLabels=[back.textContent,diagnostics.textContent];
  const backLabel=back.getAttribute("aria-label");
  const syncHeader=()=>{
   const active=!$("battle").hidden, settings=$("atlas-settings-links");
   if(active){settings.append($("menu"),diagnostics);$("atlas-exit-links").append(back)}
   else atlasHeader.append(...atlasHeaderNodes);
   const navLabel=(button,text,art)=>{
    if(!active){button.textContent=text;return;}
    button.innerHTML='<svg class="atlas-panel-glyph" aria-hidden="true" viewBox="0 0 24 24"><use href="#i-atlas-'+art+'"/></svg><span>'+text+'</span>';
   };
   navLabel($("menu"),active?"Настройки":"Меню","settings");
   back.textContent=active?"Выйти в Pocket Works":headerLabels[0];
   back.setAttribute("aria-label",active?"Выйти в Pocket Works":backLabel);
   navLabel(diagnostics,active?"Диагностика":headerLabels[1],"diagnostics");
  };
  new MutationObserver(syncHeader).observe($("battle"),{attributes:true,attributeFilter:["hidden"]});syncHeader();
  $("regimentToggle").onclick=()=>{if(!selected.size){if(!$("regiment-panel").hidden)regimentPanel();return}atlasCardClosed=!atlasCardClosed;update()};
  $("atlas-parameters").onclick=()=>atlasPage($("desk").dataset.page==="commands"?"tools":"commands");
  $("regClose").onclick=()=>{atlasCardClosed=true;selected.clear();multi=false;independentMarch=false;mode=null;intentMode=null;stageRule=null;update();$("atlas-orders").focus({preventScroll:true})};
  $("atlas-card-show").onclick=()=>{atlasOrders.setAttribute("aria-expanded","false");atlasCardClosed=false;update()};
  const management=$("atlas-management");
  management.onclick=event=>{
   atlasBattleMenu.setAttribute("aria-expanded","false");atlasOrders.setAttribute("aria-expanded","true");atlasPage("tools");
   if(event.detail===0){const target=[...$("desk").querySelectorAll("button:not(:disabled),select:not(:disabled)")].find(el=>el.getClientRects().length&&getComputedStyle(el).visibility!=="hidden");target?.focus()}
  };
  // Restore a visible focus target before a native modal or playback opens.
  const closePanels=event=>{
   if($("battle").hidden)return;
   const focused=document.activeElement;
   const restore=$("desk").contains(focused)||$("atlas-navigation").contains(event.currentTarget);
   atlasOrders.setAttribute("aria-expanded","false");
   atlasBattleMenu.setAttribute("aria-expanded","false");
   if(restore)atlasBattleMenu.focus({preventScroll:true});
  };
  for(const id of ["staff","branch","replay","command-board","menu","minds","log","confirm","continue-plan"])$(id).addEventListener("click",closePanels,{capture:true});
 }
 const medievalMarks=new Set(["archer","crossbow","guard","horseArcher","knight","lightHorse","militia","pike","spear","sword"]);

 // The miniature depicts the existing formation, never a planned order or a unit-type default.
 const b4Patterns={wedge:[[0,-4],[-1.7,-1.4],[1.7,-1.4],[-3.4,1.2],[0,1.2],[3.4,1.2],[-5.1,3.8],[-2.55,3.8],[0,3.8],[2.55,3.8],[5.1,3.8]],shield:[-5,-2.5,0,2.5,5].flatMap(x=>[[x,-1.7],[x,1.1]]),spears:[[-5,-.4],[-2.5,-.4],[0,-.4],[2.5,-.4],[5,-.4],[-4,2.4],[-1.3,2.4],[1.3,2.4],[4,2.4]],loose:[[-5,-2.8],[.8,-3.1],[5,-1.9],[-2.4,.55],[-4.5,3.3],[1.7,2.9],[4.6,3.7]],column:[-1.35,1.65].flatMap(x=>[-4.25,-1.5,1.25,4].map(y=>[x,y])),line:[[-5.4,0],[-2.7,0],[0,0],[2.7,0],[5.4,0],[-4.05,2.6],[-1.35,2.6],[1.35,2.6],[4.05,2.6]],block:[-3,0,3].flatMap(x=>[-3,0,3].map(y=>[x,y]))};
 function paintB4Formation(form,icon=$("regFormation")){
  const points=Object.hasOwn(b4Patterns,form)?b4Patterns[form]:null,key=points?form:"";
  icon.toggleAttribute("hidden",!points);if(icon.dataset.form===key)return;icon.dataset.form=key;icon.replaceChildren();
  if(!points)return;
  for(const [x,y] of points){
   if(form==="spears"&&y<0){const shaft=document.createElementNS("http://www.w3.org/2000/svg","path");shaft.setAttribute("d",`M${7+x} ${6+y-2.5}V${6+y}`);shaft.setAttribute("stroke","#c19c60");shaft.setAttribute("stroke-width",".65");icon.append(shaft)}
   const dot=document.createElementNS("http://www.w3.org/2000/svg","circle");dot.setAttribute("cx",7+x);dot.setAttribute("cy",6+y);dot.setAttribute("r",form==="wedge"?.76:(form==="shield"||form==="spears")?.9:1.03);dot.setAttribute("fill","#c19c60");icon.append(dot);
  }
 }
 const cardFormToggle=$("reg-form-toggle"),cardFormOptions=$("reg-form-options"),cardFormPlate=$("reg-form-plate");
 let cardFormUnit=null;
 function closeCardForm(restore=false){
  cardFormPlate.hidden=true;cardFormToggle.setAttribute("aria-expanded","false");
  if(restore&&!cardFormToggle.disabled)cardFormToggle.focus({preventScroll:true});
 }
 cardFormToggle.onclick=event=>{
  if(!cardFormPlate.hidden){closeCardForm();return}
  if(cardFormToggle.disabled)return;
  cardFormPlate.hidden=false;cardFormToggle.setAttribute("aria-expanded","true");cardFormOptions.scrollTop=0;
  const option=cardFormOptions.querySelector('[aria-pressed="true"]:not(:disabled)')||cardFormOptions.querySelector("button:not(:disabled)");
  if(option&&event.detail===0&&cardFormToggle.matches(":focus-visible"))option.focus();
 };
 cardFormOptions.onclick=event=>{
  const option=event.target.closest("button[data-form]"),source=$("formation");
  if(!option||option.disabled||cardFormToggle.disabled||source.disabled||!Array.from(source.options).some(o=>o.value===option.dataset.form&&!o.disabled))return;
  const next=option.dataset.form;
  closeCardForm(true);
  if(source.value!==next){source.value=next;source.dispatchEvent(new Event("change"))}
 };
 cardFormOptions.addEventListener("keydown",event=>{
  if(!["ArrowDown","ArrowUp","Home","End"].includes(event.key))return;
  const options=[...cardFormOptions.querySelectorAll("button:not(:disabled)")],i=options.indexOf(document.activeElement);
  if(!options.length)return;
  event.preventDefault();
  options[event.key==="Home"?0:event.key==="End"?options.length-1:(i+(event.key==="ArrowDown"?1:-1)+options.length)%options.length].focus();
 });
 document.addEventListener("pointerdown",event=>{
  if(!cardFormPlate.hidden&&!event.target.closest(".b4-form-anchor"))closeCardForm();
 },true);
 document.addEventListener("keydown",event=>{
  if(!cardFormPlate.hidden&&event.key==="Escape"){event.preventDefault();event.stopPropagation();closeCardForm(true)}
 },true);

 function updateApprovedA(s,u){
  if(!approvedA)return;
  const redo=$("redo"), bar=$("dock").querySelector(".bar"), continueButton=$("continue-plan");
  if(!continueButton.hidden&&!redo.disabled){if(continueButton.parentElement===bar)$("desk").querySelector(".actionline").prepend(continueButton)}else if(continueButton.parentElement!==bar)bar.insertBefore(continueButton,$("atlas-orders"));
  const selection=[...selected].sort().join(",");if(selection!==atlasLastSelection){atlasLastSelection=selection;atlasCardClosed=false}
  $("regimentToggle").toggleAttribute("data-unit",!!u);
  if(inlinePlayback)$("regimentToggle").setAttribute("aria-label",u?"Карточка полка":"Полки");
  const known=u&&!(s.fog&&!observer&&u.side===1), values=known?[fmt(u.n)+"/"+u.initial,fmt(u.morale),fmt(u.cohesion)]:["—","—","—"];
  values.forEach((v,i)=>{$("atlas-metric-"+i).textContent=v;$("atlas-stat-"+i).textContent=v});
  $("atlas-card-show").disabled=!u;
  $("regimentToggle").disabled=phase==="replay"||(!u&&$("regiment-panel").hidden);
  $("atlas-parameters").hidden=$("planning").hidden;
  if($("planning").hidden)atlasPage("tools");
  $("regiment").hidden=!u||atlasCardClosed;$("regimentToggle").setAttribute("aria-expanded",String(!!u&&!atlasCardClosed));
  const typeName=u?E.spec(u).name:"", displayName=u?(u.historicalName||typeName):"", single=!!u&&selected.size===1;
  $("regNameText").textContent=single?displayName:$("unitname").textContent;
  $("regNumber").textContent=single?" №"+(u.id%100+1):"";
  const distinctType=u&&(!single||displayName.trim()!==typeName.trim());
  $("regTypeName").textContent=distinctType?typeName:"";$("regTypeName").hidden=!distinctType;
  const plan=single&&u.side===0&&phase==="plan"?orders[u.id]:null;
  const pendingForm=plan?.form||u?.nextForm;
  const current=u?(E.forms[u.form]?.name||u.form):"";
  $("regFormationName").textContent=current+(known&&pendingForm&&pendingForm!==u.form?" → "+(E.forms[pendingForm]?.name||pendingForm):"");
  const status=$("reg-status"),notes=[];
  if(single&&known&&u.side===0&&!s.commandHierarchy){
   const order=plan||u.order;
   if(u.rout)notes.push("Бегство · приказы недоступны до восстановления");
   else if(order.kind==="move"&&(plan?.stages||u.program)?.[0]?.target!=null){
    const next=(plan?.stages||u.program)[0];
    notes.push("Манёвр → "+(commands[next.kind]||"к цели"));
   }
   if(E.spec(u).range){
    const supply=s.astra&&u.ammo>0?"≈"+u.ammo:u.ammo;
    const fire=!u.ammo?"боезапас исчерпан":u.rout||order.kind==="retreat"?"огонь приостановлен":
     fireAllowed(order)?"огонь разрешён":"огонь запрещён";
    notes.push("Боезапас "+supply+" · "+fire);
   }
   if(!plan&&!u.rout&&phase==="plan"){
    const prior=history.at(-1)?.before.units.find(v=>v.id===u.id);
    const distance=prior&&Math.round(E.dist(prior,u));
    const notice=marchNotice(u);
    if(notice)notes.push(notice+(prior?' · '+distance+' м за ход':''));
    else if(prior&&u.order.path?.length&&distance<8&&!u.contact)
     notes.push("За ход "+distance+" м · "+(delayNames[u.delay]||"проверьте путь"));
   }
  }
  status.hidden=!notes.length;status.textContent=notes.join(" · ");
  paintB4Formation(u?.form);
  const sourceForm=$("formation");
  const editableCard=single&&u.side===0&&own().length===1&&!observer&&!studySession&&!play&&!atlasCardClosed&&["plan","deploy"].includes(phase)&&!sourceForm.disabled;
  const formUnit=editableCard?u.id:null;
  if(formUnit!==cardFormUnit||!editableCard)closeCardForm();
  cardFormUnit=formUnit;cardFormToggle.disabled=!editableCard;
  cardFormToggle.setAttribute("aria-label",editableCard?"Сменить строй: "+$("regFormationName").textContent:"Строй: "+$("regFormationName").textContent);
  if(editableCard){
   const catalog=new Set(allowedForms(u));
   const options=[...sourceForm.options].filter(o=>catalog.has(o.value)),key=options.map(o=>o.value).join(",");
   if(cardFormOptions.dataset.key!==key){
    closeCardForm();
    cardFormOptions.replaceChildren(...options.map(o=>{
     const b=document.createElement("button"), svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
     b.type="button";b.dataset.form=o.value;svg.setAttribute("viewBox","0 0 14 12");svg.setAttribute("aria-hidden","true");
     paintB4Formation(o.value,svg);b.append(svg,o.textContent);return b;
    }));
    cardFormOptions.dataset.key=key;
   }
   for(const b of cardFormOptions.children)b.setAttribute("aria-pressed",String(b.dataset.form===sourceForm.value));
  }
  const queued=u&&orders[u.id];$("atlas-card-draft").textContent=queued?"Черновик · "+(commands[queued.kind]||queued.kind):u?"Текущий · "+(commands[u.order.kind]||u.order.kind):"";
  const objective=s.objective;$("atlas-objective").textContent=objective?.mission==="withdrawal"?Math.round((s.missionProgress?.safe||0)*100)+"% / 65% · "+Math.floor(s.missionProgress?.held||0)+" / 60 с":objective?.mission?Math.floor(s.missionProgress?.held||0)+" / 90 с":Math.floor(s.time||0)+" с";
  const round=$("round"), words=round.textContent.match(/^(Ход|Фаза) (.+)$/);if(words){const strong=document.createElement("strong");strong.textContent=words[2];round.replaceChildren(words[1]+" ",strong)}
  // Preserve visibility and fog semantics of the native counters; strip only redundant generic names.
  $("blue").textContent=$("blue").textContent.replace(/^Синие /,"");$("red").textContent=$("red").textContent.replace(/^Красные /,"");
  const relief=$("relief"), mark=relief.querySelector("img"), type=u&&medievalMarks.has(u.type)?u.type:"";
  if(relief.dataset.key!==type){relief.dataset.key=type;if(type)mark.src=new URL("./assets/medieval-roster/"+type+".svg",import.meta.url).href;else mark.removeAttribute("src")}
  mark.hidden=!type;
 }

 if(fieldAtlas){
  const disclosures=[
   {button:atlasOrders,panel:$("desk"),focus:()=>document.querySelector("#orders button:not(:disabled)"),controls:()=>[$("atlas-parameters"),$("regiment-panel"),$("multi")]},
   {button:atlasTools,panel:$("atlas-maptools"),focus:()=>$("plus"),controls:()=>[]},
   {button:atlasBattleMenu,panel:$("atlas-navigation"),focus:()=>$("atlas-management"),controls:()=>[$("log"),$("menu"),$("home")]}
  ];
  const compactAtlas=matchMedia("(max-width: 680px) and (hover: none), (max-width: 980px) and (pointer: coarse)");
  const atlasBattle=$("battle");
  function atlasOverlay(button){return button===atlasBattleMenu||button===atlasTools&&compactAtlas.matches}
  let inertByAtlas=new Set(), overlayFocus=null;
  function syncAtlasOverlay(){
   const active=!atlasBattle.hidden&&disclosures.find(({button})=>atlasOverlay(button)&&button.getAttribute("aria-expanded")==="true");
   const kind=active?.button===atlasTools?"map":active?"menu":"";
   if(kind)atlasBattle.dataset.atlasOverlay=kind;else delete atlasBattle.dataset.atlasOverlay;
   const dim=$("atlas-overlay-dismiss");
   const mapwrap=$("mapwrap");
   const parent=kind==="map"?mapwrap:atlasBattle;
   if(dim.parentElement!==parent)parent.append(dim);
   dim.hidden=!kind;
   const blocked=new Set(kind?[atlasBattle.querySelector(".statusbar"),$("dock"),$("regiment"),kind==="map"?$("map"):mapwrap].filter(Boolean):[]);
   for(const el of inertByAtlas)if(!blocked.has(el)){el.inert=false;inertByAtlas.delete(el)}
   for(const el of blocked)if(!el.inert){el.inert=true;inertByAtlas.add(el)}
   for(const {panel} of disclosures.slice(1)){
    if(active?.panel===panel){panel.setAttribute("role","dialog");panel.setAttribute("aria-modal","true")}
    else{panel.removeAttribute("aria-modal");if(panel===$("atlas-navigation"))panel.removeAttribute("role");else panel.setAttribute("role","group")}
   }
   if(kind&&overlayFocus!==kind){
    overlayFocus=kind;
    (kind==="map"?$("atlas-map-close"):$("atlas-menu-close")).focus({preventScroll:true});
   }else if(!kind)overlayFocus=null;
  }
  compactAtlas.addEventListener("change",()=>{syncAtlasOverlay();queueAtlasLayout()});
  const atlasObserver=new MutationObserver(syncAtlasOverlay);
  for(const v of [atlasBattleMenu,atlasTools])atlasObserver.observe(v,{attributes:true,attributeFilter:["aria-expanded"]});
  atlasObserver.observe(atlasBattle,{attributes:true,attributeFilter:["hidden"]});
  for(const [trigger,close] of [[atlasBattleMenu,$("atlas-menu-close")],[atlasTools,$("atlas-map-close")]]){
   close.onclick=()=>{trigger.setAttribute("aria-expanded","false");syncAtlasOverlay();trigger.focus({preventScroll:true})};
  }
  $("atlas-overlay-dismiss").addEventListener("click",()=>{
   const button=atlasBattle.dataset.atlasOverlay==="map"?atlasTools:atlasBattleMenu;
   button.setAttribute("aria-expanded","false");syncAtlasOverlay();button.focus({preventScroll:true});
  });
  atlasBattle.addEventListener("keydown",event=>{
   if(event.defaultPrevented||event.key!=="Tab"||!atlasBattle.dataset.atlasOverlay)return;
   const panel=atlasBattle.dataset.atlasOverlay==="map"?$("atlas-maptools"):$("atlas-navigation");
   const items=[...panel.querySelectorAll("button:not(:disabled),a[href],select:not(.fa-source):not(:disabled)")].filter(el=>el.getClientRects().length&&!el.closest("[hidden]"));
   if(!items.length)return;
   const index=items.indexOf(document.activeElement);
   if(index===-1||(event.shiftKey?index===0:index===items.length-1)){
    event.preventDefault();items[event.shiftKey?items.length-1:0].focus({preventScroll:true});
   }
  });
  function placeAtlasPopover(button,panel){
   if(atlasOverlay(button)||!panel.classList.contains("atlas-popover")||button.getAttribute("aria-expanded")!=="true")return;
   const frame=panel.offsetParent.getBoundingClientRect(), anchor=atlasRect(button);
   const status=atlasRect(button.closest(".statusbar"));
   // Rectangles are physical CSS pixels; the zoomed plate's offsets are local pixels.
   const factor=atlasFactor(), width=atlasRect(panel).width;
   const top=Math.max(anchor.bottom,status.bottom)-frame.top+6*factor;
   const left=Math.max(status.left,Math.min(anchor.right-width,status.right-width));
   panel.style.setProperty("--popover-top",top/factor+"px");
   let dockTop=atlasRect($("dock")).top-frame.top;
   if($("battle").hasAttribute("data-ui-size")){
    const scaleRect=atlasRect($("scale"));
    if(scaleRect.width&&left<scaleRect.right&&left+width>scaleRect.left)dockTop=Math.min(dockTop,scaleRect.top-frame.top);
   }
   panel.style.setProperty("--popover-limit",Math.max(0,dockTop-top-6*factor)/factor+"px");
   panel.style.setProperty("--popover-left",(left-frame.left)/factor+"px");
   panel.style.setProperty("--popover-anchor",(anchor.left+anchor.width/2-left)/factor+"px");
  }
  let atlasLayoutFrame=0;
  const layoutAtlas=()=>{
   atlasLayoutFrame=0;
   const battle=$("battle");if(battle.hidden)return;
   if(battle.hasAttribute("data-ui-size")){
    const factor=atlasFactor(), frame=battle.getBoundingClientRect(), status=atlasRect(battle.querySelector(".statusbar")), dock=atlasRect($("dock"));
    const set=(name,value)=>{const px=Math.ceil(value)+"px";if(battle.style.getPropertyValue(name)!==px)battle.style.setProperty(name,px)};
    set("--atlas-card-top",(status.bottom-frame.top)/factor+6);
    set("--atlas-drawer-limit",Math.max(0,(dock.top-status.bottom)/factor-18));
    set("--atlas-float-bottom",(frame.bottom-dock.top)/factor+6);
    set("--atlas-hint-bottom",(frame.bottom-atlasRect($("scale")).top)/factor+5);
    atlasSizeReadout();
   }
   for(const {button,panel} of disclosures)placeAtlasPopover(button,panel);
  };
  const queueAtlasLayout=()=>{if(!atlasLayoutFrame)atlasLayoutFrame=requestAnimationFrame(layoutAtlas)};
  addEventListener("resize",queueAtlasLayout);
  if(approvedA&&!research){
   const hudObserver=new ResizeObserver(queueAtlasLayout);
   for(const el of [$("battle"),$("battle").querySelector(".statusbar"),$("dock"),$("scale")])hudObserver.observe(el);
   // Settings change need not resize the viewport or touch the map projection.
   $("battle").addEventListener("atlas-ui-size-change",queueAtlasLayout);
  }
  for(const {button,panel,focus,controls} of disclosures){
   button.onclick=event=>{
    const open=button.getAttribute("aria-expanded")==="false";
    for(const other of disclosures)other.button.setAttribute("aria-expanded",String(open&&other.button===button));
    if(open&&button===atlasOrders)defaultAtlasPage();
    syncAtlasOverlay();
    if(open)placeAtlasPopover(button,panel);
    if(open&&!atlasOverlay(button)&&event.detail===0){
     const target=[focus(),...controls()].find(control=>control?.getClientRects().length&&!control.disabled);
     target?.focus();
    }
   };
   const dismiss=event=>{
    if(event.key!=="Escape"||button.getAttribute("aria-expanded")==="false")return;
    event.preventDefault();
    button.setAttribute("aria-expanded","false");
    syncAtlasOverlay();
    button.focus({preventScroll:true});
   };
   panel.addEventListener("keydown",dismiss);
   button.addEventListener("keydown",dismiss);
  }
  document.addEventListener("keydown",event=>{
   if(event.key!=="Escape"||event.defaultPrevented||$("battle").hidden||document.querySelector("dialog[open]"))return;
   const active=disclosures.find(({button})=>button.getAttribute("aria-expanded")==="true");
   if(!active)return;
   event.preventDefault();
   active.button.setAttribute("aria-expanded","false");
   syncAtlasOverlay();
   active.button.focus({preventScroll:true});
  });
  $("orders").addEventListener("click",event=>{
   if(!event.target.closest("button[data-kind]"))return;if(!mode&&!approvedA)return;if(approvedA&&(!own().length||phase!=="plan"))return;
   atlasOrders.setAttribute("aria-expanded","false");
   if(event.detail===0)atlasOrders.focus();
  });
 }
 let briefing=null,standbyAstra=null;
 function releaseStandby(){
  standbyAstra?.terminate();standbyAstra=null;
 }
 function parkAstra(worker){
  releaseStandby();standbyAstra=worker;worker.onmessage=null;
  worker.onerror=e=>{e.preventDefault();if(standbyAstra===worker)releaseStandby()};
 }
 function prepareAstra(s){
  if(![ATLAS_PROFILE,ALDER_ENGINE_PROFILE].includes(s.astraEngineProfile))return;
  try{
   parkAstra(new Worker('./astra/worker.js',{type:'module'}));
   const {seed,bounds,terrain,astraEngineProfile}=s;
   standbyAstra.postMessage({prepareField:{seed,bounds,terrain,astraEngineProfile}});
  }catch{releaseStandby()}
 }
 function endBriefing(reason){
  if(!briefing)return;
  const b=briefing;briefing=null;clearTimeout(b.timer);
  const progress=b.cache?.progress();b.cache?.endPreparation();
  $("battle").inert=false;$("atlas-preflight").hidden=true;
  canvas.dataset.preparation=JSON.stringify({...progress,reason,ms:Math.round(performance.now()-b.start)});
  dirty=true;
 }
 function beginBriefing(){
  endBriefing("changed");releaseStandby();delete canvas.dataset.preparation;
  if(!state?.astra||state.astra?.packed||studySession||research?.composition||!["deploy","plan"].includes(phase))return;
  prepareAstra(state);
  briefing={start:performance.now(),timer:setTimeout(()=>endBriefing("deadline"),20000)};
  $("atlas-preflight-stage").textContent="Ландшафт и препятствия";
  $("atlas-preflight-count").textContent="";
  $("atlas-preflight-meter").removeAttribute("value");
  $("battle").inert=true;$("atlas-preflight").hidden=false;
 }
 $("atlas-preflight-skip").onclick=()=>endBriefing("skipped");
 function prepareBeforePlay(){
  if(!briefing)return false;
  if($("battle").hidden||!state||play||!["deploy","plan"].includes(phase)){endBriefing("changed");return false}
  // enter() schedules resize after showing the battlefield. Only that
  // callback knows the final cover scale and the backing-store DPR.
  if(document.hidden||coverOnResize)return true;
  try{
   if(!terrainPipeline){
    if(terrainSettings.pending)return true;
    endBriefing("fallback");return false;
   }
   const b=briefing;
   if(!b.cache){
    const F=field();
    const source=terrainPipeline.sync(state,{width:F.W,height:F.H,scope:battleId,mode:layer.value,startedAt:b.start});
    const pilot=terrainPipeline.pilot;
    if(pilot?.state==="loading")return true;
    const cache=terrainPipeline.native??pilot?.terrain;
    const centres=[0,1].map(side=>{
     const us=state.units.filter(u=>u.side===side&&!u.escaped&&u.n>0);
     return {x:us.reduce((a,u)=>a+u.x,0)/us.length,y:us.reduce((a,u)=>a+u.y,0)/us.length};
    });
    const w=canvas.clientWidth,h=canvas.clientHeight,k=scale();
    const camera=w&&h&&k&&!tacticalActive()?{
     ...world({x:w/2,y:h/2}),width:(portrait()?h:w)/k,height:(portrait()?w:h)/k,
     density:terrainDensity(k,canvas.width/w,terrainPipeline.quality.profile)
    }:null;
    if(source==="stock"||!cache?.prepareField(centres,camera)){endBriefing("fallback");return false}
    b.cache=cache;
   }
   const p=b.cache.progress();
   if(!p||p.done){endBriefing(p&&!p.failed&&p.ready===p.total?"ready":"fallback");return false}
   if(b.ready!==p.ready){
    b.ready=p.ready;
    $("atlas-preflight-stage").textContent=p.base<p.baseTotal?"Обзор всей карты":"Детали местности и зоны развёртывания";
    $("atlas-preflight-meter").value=100*p.ready/p.total;
    $("atlas-preflight-count").textContent=p.ready+" из "+p.total+" участков";
   }
   return true;
  }catch(e){console.warn("Terrain preparation",e);endBriefing("fallback");return false}
 }
 function enter(startedAt=null){ terrainEntryAt=Number.isFinite(startedAt)?startedAt:performance.now();if(fieldAtlas){coverOnResize=true;atlasOrders.setAttribute("aria-expanded","false");atlasTools.setAttribute("aria-expanded","false");atlasBattleMenu.setAttribute("aria-expanded","false")}lastCompositionPhase=null;independentMarch=false;if(netUI?.isOpen())netUI.close(false);if(labUI)labUI.hide();commandDraft=null;commandFocus=null;groupMarkers=[];$("setup").hidden=true;$("battle").hidden=false;beginBriefing();selected.clear();mode=null;stageRule=null;undoStack=[];redoStack=[];play=null;playing=false;view={z:1,x:0,y:0};terrainSeed=null;dirty=true;update();requestAnimationFrame(resize)}
 function launchCustom(next,watch=false,startedAt=null){markAtlas(next);audioPilotEligible=!!(!watch&&next.custom&&!next.custom.campaign&&!next.commandHierarchy&&!netUI?.isOpen());if(research?.intentCommand&&!watch&&next.custom&&next.time===0)next.custom.intentRules=2;state=next;observer=watch;history=[];branches=[];battleId=globalThis.crypto?.randomUUID?.()||"battle-"+Date.now();branchName="Исходная линия";branchId="root";branchParent=null;branchFork=null;branchNote="";orders={};undoStack=[];redoStack=[];phase=observer?"plan":"deploy";enter(startedAt);save();hint(observer?"Оба командира управляются ИИ.":(state.custom?.campaign?"Кампания · бой "+state.custom.campaign.stage+" из "+campaignLength(state)+". ":"")+"Развёртывание: выберите полк и позицию в синей зоне.")}

 const inFootTraining=()=>state?.localFootTraining===true;
 let footCheckpoint=null,footReport=null,footBank=null;
 const footReplays=new Map();
 const footStandard=$('foot-engine-standard'),footExperimental=$('foot-engine-experimental');
 let footMode="astra";
 footExperimental.hidden=!new URLSearchParams(location.search).has("merlinPilot");
 const paintAstra=createAstraPainter(()=>{dirty=true});
 let stillTerrain=null,still=null,stillKey=null,alderSetupPending=false;
 const preparedAlder=new WeakMap(),pendingAlder=new WeakMap(),failedAlder=new WeakSet();
 function ensureAlderPhysical(s){
  const cached=preparedAlder.get(s.terrain);if(cached)return Promise.resolve(cached);
  let pending=pendingAlder.get(s.terrain);
  if(!pending){pending=authoredPhysicalProvider(s,E.forState(s)).then(snapshot=>{
   if(!snapshot)throw Error("Approved Alder physical snapshot unavailable");
   preparedAlder.set(s.terrain,snapshot);failedAlder.delete(s.terrain);dirty=true;return snapshot;
  }).catch(error=>{failedAlder.add(s.terrain);throw error}).finally(()=>pendingAlder.delete(s.terrain));
  pendingAlder.set(s.terrain,pending)}
  return pending;
 }
 function formationTrace(s){
  if(play?.trace)return play.trace;
  const id=s.astra===true?s.units.map(u=>[u.id,u.x,u.y,u.a,u.cols,u.form,u.n].join()).join('|')+s.seed:s.astra;
  let physical=s.astraEngineProfile===ATLAS_PROFILE&&!s.astra?.packed?atlasSnapshot(s,E.forState(s)):null;
  if(s.astraEngineProfile===ALDER_ENGINE_PROFILE&&!s.astra?.packed){
   physical=preparedAlder.get(s.terrain);
   if(!physical){
    if(!pendingAlder.has(s.terrain)&&!failedAlder.has(s.terrain))ensureAlderPhysical(s).catch(error=>hint(error.message));
    return {start:s.time,hz:10,actors:[],data:new Uint16Array(0),shots:[]};
   }
  }
  if(id!==stillKey||stillTerrain!==s.terrain){
   stillTerrain=s.terrain;
   try{still=astraStanding(s,E.forState(s),physical)}
   catch(error){hint(error.message);still={start:s.time,hz:10,actors:[],data:new Uint16Array(0),shots:[]}}
   stillKey=id
  }
  return still;
 }
 $('astra-engine').onclick=()=>pickFootEngine('astra');
 function pickFootEngine(experimental){
  footMode=experimental;
  $('astra-engine').setAttribute('aria-pressed',String(experimental==='astra'));
  footStandard.setAttribute('aria-pressed',String(!experimental));footExperimental.setAttribute('aria-pressed',String(experimental===true));
  $('foot-engine-info').textContent=experimental==='astra'
   ?'Astra · основной движок. Отдельный боец, включая пехоту, стрелков, конницу и свиты. Поддерживаются кампания, обычный бой и наблюдение.'
   :experimental
   ?'Те же настройки вашей битвы. Сейчас доступны сухая равнина и холмистая суша, открытый бой без кампании, регулярная пехота и пешие стрелки, до 950 бойцов. Конница, свиты и карты с водой недоступны. Обычный расчёт не подставляется. Сессия не сохраняется.'
   :'Устаревший движок с расчётом по полкам. Тот же состав, карта и условия боя.';
 }
 $('mounted-retinues').onchange=()=>setupRoster();
 footStandard.onclick=()=>pickFootEngine(false);
 footExperimental.onclick=()=>pickFootEngine(true);
 pickFootEngine('astra');
 $('setup-preparation').addEventListener('toggle',e=>{if(!e.target.open)pickFootEngine('astra');});
 const mapPreset=$("map-preset"),mapNote=$("map-library-note");
 mapPreset.add(new Option("Своё поле",""));
 for(const p of mapPresets)mapPreset.add(new Option(p.name,p.key));
 function chooseMap(m){$("seed").value=m.seed;$("landscape").value=m.kind;$("front").value=m.front??"field";for(const id of ["landscape","front"])$(id).dispatchEvent(new Event("change",{bubbles:true}));syncSetupMap();}
 mapPreset.addEventListener("change",()=>{const p=mapPresets.find(m=>m.key===mapPreset.value);if(p)chooseMap(p);});
 $("map-random").onclick=()=>{const m=drawRandomMap({objective:$("objective").value,front:$("front").value});if(!m){mapNote.textContent="Не нашлось подходящего поля. Попробуй ещё раз.";return;}chooseMap(m);mapNote.textContent="Новое поле готово. Для повторения сохрани название поля и настройки.";};
 $("objective").addEventListener("change",syncSetupMap);
 function syncSetupMap(){const seed=$("seed").value.trim()||"Greyford",kind=$("landscape").value,front=$("front").value,campaign=$("campaign").checked;const p=!campaign&&front==="field"?mapPresets.find(m=>m.seed===seed&&m.kind===kind):null;const compatible=kindsForObjective($("objective").value);for(const option of mapPreset.options){const item=mapPresets.find(m=>m.key===option.value);option.disabled=!!item&&(!compatible.includes(item.kind)||(campaign&&item.seed===ALDER_SEED));}mapPreset.value=p?.key??"";$("select-alder").setAttribute("aria-pressed",String(p?.key==="alder"));$("setup-map-name").textContent="Поле: "+(p?.name??($("landscape").selectedOptions[0].textContent+(seed.startsWith("atlas1-")?" · случайное":" · "+seed)));mapPreset.dispatchEvent(new Event("input"));}
 $("start-prepared").onclick=()=>begin(footMode);
 for(const id of ["seed","landscape","front","campaign"])for(const event of ["input","change"])$(id).addEventListener(event,syncSetupMap);
 syncSetupMap();
 $("select-alder").onclick=()=>{$("seed").value=ALDER_SEED;$("landscape").value="valley";$("front").value="field";for(const id of ["landscape","front"])$(id).dispatchEvent(new Event("change",{bubbles:true}));syncSetupMap();};
 async function begin(choice="astra"){let astra=choice==="astra";const experimental=choice===true;if($("start").disabled||alderSetupPending)return;const startedAt=performance.now();try{
  const watch=$("mode").value==="observer",config={seed:$("seed").value.trim()||"Greyford",armies:[army(0),army(1)],style:$("style").value,landscape:$("landscape").value,front:$("front").value,campaignLength:+$("campaign-length").value,rules:location.pathname.includes("/research/integrated-agincourt/")&&new URLSearchParams(location.search).get("tactics")==="field-command"?"field-command":"coordinated",campaignRules:!watch&&$("campaign").checked&&+$("campaign-length").value===5?"mission-v2":undefined,difficulty:$("difficulty").value,fog:$("visibility").value==="fog",objective:$("objective").value,seconds:+$("duration").value,observer:watch,campaign:!watch&&$("campaign").checked};
  if(!$('mounted-retinues').checked)config.retinue=false;
  if(!experimental&&config.retinue===false&&(config.campaign||config.landscape==='alder-reach'))throw Error('Для кампании и авторской переправы оставьте включёнными конные свиты.');
  if(experimental){
   const fit=chosenInfantryConfig(config,E,{allowCrossbow:true});
   if(!fit.eligible)throw Error(fit.error);
  }
  const next=createCustom(config);
  if(astra){
   next.astra=true;
   if(!config.campaign&&config.rules==='coordinated'){next.aiTactics='field-v1';if(!watch)next.marchAssist=1}
   // New Astra battles on the approved Alder map use physical terrain.
   // The identifier is persisted with the battle/history, not read anew
   // from the URL on replay. Old unmarked saves stay on the old solver.
   if(next.terrain.approvedAlder===1 && next.seed==="alder-season-15"){
    alderSetupPending=true;
    $("setup-preparation-validation").textContent="Подготовка физических объектов Ольховой долины…";
    try{await ensureAlderPhysical(next);next.astraEngineProfile=ALDER_ENGINE_PROFILE}
    finally{alderSetupPending=false}
   }
  }
  // This is a deliberate setup choice, applied once before either engine
  // launches. Keep the ordinary builder and every chosen regiment unchanged.
  if(config.retinue===false){
   next.units=next.units.filter(u=>u.type!=='guard');
   // The stock builder has just initialized round one. Rebuild only derived
   // fog state so no former guard can survive as an ID in sightings.
   if(next.fog){delete next.known;E.forState(next).refreshVisibility(next);}
  }
  if(experimental){
   next.bounds??={width:E.forState(next).W,height:E.forState(next).H};
   Object.assign(next,{localFootTraining:true,localFirstTurnPilot:true,localChosenInfantry:true,localCrossbowPilot:true});
   footCheckpoint=footReport=null;footReplays.clear();
   footBank=import('./fighter-beta/native-shell/pilot-art.mjs').then(async renderer=>({renderer,banks:await renderer.loadPilotArt(true)})).catch(error=>({error}));
  }
  launchCustom(next,watch,startedAt);
  if(astra)hint(watch?"Astra · наблюдение. Запустите раунд.":"Astra · расставьте полки и подтвердите развёртывание.");
  if(experimental){
   audioPilotEligible=false;
   $('atlas-exit-note').textContent='Экспериментальный бой не сохраняется.';
   hint('Экспериментальный движок · выбранная карта и армии.');
  }
 }catch(e){$("army-validation").removeAttribute("data-setup-ready");$("army-validation").textContent=e.message;$("setup-preparation-validation").textContent=e.message}}

 // Historical chapter: one continuous Atlas sheet, native battle options.
 const chronicleGround=new Map();
 function chroniclePicker(initialId){
 const glyph=id=>`<svg class="history-glyph" viewBox="0 0 24 24" aria-hidden="true"><use href="#${id}"/></svg>`;
 dialog(`<div class="chronicle atlas-chronicle history-folio">
 <header class="chronicle-heading"><h2 id="chronicle-title">Исторические сражения</h2></header>
 <div class="chronicle-pages">
  <label class="chronicle-choice">Выбрать сражение<select id="chronicle-id">${chronicles.map(d=>`<option value="${d.id}">${d.year?Math.abs(d.year)+" до н. э.":d.date.slice(0,4)} · ${safeText(d.title)}</option>`).join("")}</select></label>
  <section class="chronicle-reading" aria-label="О сражении"><div id="chronicle-detail"></div><details class="chronicle-geo"><summary>Сражения на карте</summary><div id="chronicle-geography"></div></details></section>
  <section class="chronicle-setup" aria-label="Подготовка"><h3>Подготовка к бою</h3><label>За кого играть<select id="chronicle-side"></select></label><label>Размер сценария<select id="chronicle-scale"><option value="compact">Компактный сектор</option><option value="historical">Исторический сектор ×2</option><option value="expanded">Расширенный сектор ×3</option></select></label><label>Режим боя<select id="chronicle-mode"><option value="historical">Историческое развёртывание</option><option value="free">Свободное развёртывание</option><option value="alternative">Альтернативные условия</option><option value="observer">Наблюдатель</option></select></label><label class="chronicle-check"><input id="chronicle-command" type="checkbox"> Групповое командование</label><div id="chronicle-alternate" hidden><label>Усталость своей армии <input id="chronicle-fatigue" type="range" min="0" max="70" value="0"></label><label>Влажность грунта <input id="chronicle-ground" type="range" min="60" max="130" value="100"></label><label class="chronicle-check"><input id="chronicle-reserve" type="checkbox"> Дополнительный полк резерва</label></div><section class="chronicle-objectives" id="chronicle-brief" aria-live="polite"></section></section>
 </div>
 <footer class="chronicle-actions"><div><button type="button" id="chronicle-study">${glyph("i-stages")}Фазы сражения</button><button type="button" id="chronicle-library">${glyph("i-hold")}Личная хроника</button></div><button type="button" id="chronicle-launch" class="primary">На поле боя ${glyph("i-confirm")}</button></footer>
 </div>`);
 $("dialog").setAttribute("aria-labelledby","chronicle-title");
 if(chronicles.some(d=>d.id===initialId))$("chronicle-id").value=initialId;
 const renderBrief=()=>{let b=chronicleBrief($("chronicle-id").value,+$("chronicle-side").value),el=$("chronicle-brief");el.hidden=!b;el.innerHTML=b?'<h3>Задача стороны</h3><p><strong>'+safeText(b.focus)+'</strong><br>'+safeText(b.goal)+'.</p><details><summary>Как определяется исход</summary><p>'+b.seconds+' боевых секунд; контроль целей '+Math.round(b.zoneWeight*100)+'%, боеспособность '+Math.round(b.powerWeight*100)+'%. Возможен досрочный исход.</p><p>Цели: '+b.zones.map(safeText).join("; ")+'.</p><p><b>Варианты замысла:</b></p><ol>'+b.approaches.map(t=>"<li>"+safeText(t)+"</li>").join("")+'</ol><p>Это варианты действий, не обязательная последовательность.</p></details>':""};
 const render=()=>{let selectedSide=$("chronicle-side").value||"0",d=scenario($("chronicle-id").value),s=createHistorical(E,d.id,{side:+selectedSide,scale:$("chronicle-scale").value}),symbols="",zones="";
 const {width,height}=s.bounds,F=E.forMap(width,height),tileKey=[d.id,selectedSide,s.historical.scale].join(":");
 let ground=chronicleGround.get(tileKey);
 if(!ground){ground=paintAtlasLandscape(s,{width,height,sample:F.sample,riverX:F.riverX,ratio:Math.min(1,720/width)}).toDataURL("image/webp",.87);if(chronicleGround.size>=8)chronicleGround.delete(chronicleGround.keys().next().value);chronicleGround.set(tileKey,ground);}
 for(let q of s.objective.zones)zones+='<circle cx="'+q.x+'" cy="'+q.y+'" r="'+q.r+'" fill="none" stroke="#f2e1a5" stroke-width="6" stroke-dasharray="18 9"/>';
 for(let u of s.units)symbols+='<rect x="'+(u.x-10)+'" y="'+(u.y-16)+'" width="20" height="32" rx="2" fill="'+colors[u.side]+'" stroke="#efe4c2" stroke-width="3"/>';
 $("chronicle-detail").innerHTML='<h3 class="history-chapter">'+safeText(d.title)+'</h3><p class="history-meta">'+safeText(d.dateLabel||d.date)+' · '+safeText(d.region)+'</p><p>'+safeText(d.context)+'</p><figure class="history-figure"><svg class="chronicle-map" viewBox="0 0 '+width+' '+height+'" role="img" aria-label="Начальные позиции реконструкции"><image href="'+ground+'" width="'+width+'" height="'+height+'"/>'+zones+symbols+'</svg><figcaption>Начальные позиции · '+width+' × '+height+' м</figcaption></figure><details><summary>Стороны и масштаб</summary><p>'+d.sides.map((v,i)=>'<b class="chronicle-side-name" style="--chronicle-side:'+colors[i===+selectedSide?0:1]+'">'+v.name+'</b> · '+v.commander+'<br>'+v.numbers+' · '+v.goal).join('<br><br>')+'</p><p><b>Масштаб:</b> сектор '+s.historical.scale+', '+E.total(s,0)+' / '+E.total(s,1)+' физических воинов. Карта: '+s.bounds.width+' × '+s.bounds.height+' м. Физические полки: '+s.historical.regiments.join(" / ")+'. Полная численность исторических армий не воспроизводится.<br><b>Реконструкция:</b> '+d.certainty+'<br>'+d.weather+'</p></details><details><summary>Историческая последовательность</summary><ol>'+d.phases.map(t=>'<li>'+t+'</li>').join("")+'</ol></details><details><summary>Источники и ограничения</summary><p>Карта схематическая, не геодезическая. Историческое снаряжение использует расширяемые физические профили; значения реконструированы. Профили командиров — игровые интерпретации.</p>'+d.sources.map(([n,url])=>'<p><a href="'+url+'" target="_blank" rel="noopener noreferrer">'+n+'</a></p>').join("")+'</details>';
 $("chronicle-side").innerHTML=d.sides.map((v,i)=>'<option value="'+i+'">'+v.name+' — '+v.commander+'</option>').join("");$("chronicle-side").value=selectedSide;renderBrief()};
 const positions={leuctra:[23.1,38.25],issus:[36.2,36.9],zama:[9.5,35.9],pydna:[22.6,40.4],gaugamela:[43.4,36.5],cannae:[16.1,41.3],lechfeld:[10.9,48.3],hastings:[.5,50.9],bouvines:[3.2,50.6],bannockburn:[-3.9,56.1],grunwald:[20.1,53.5],agincourt:[2.1,50.5]};
 const project=(lon,lat)=>[(lon+12)*12,(62-lat)*12];const coastline=[[-10,36],[-9,43],[-5,48],[1,49],[5,53],[8,54],[9,57],[13,57],[12,61],[20,61],[23,57],[26,55],[32,54],[32,38],[24,38],[20,41],[15,40],[12,44],[8,43],[4,43],[0,40],[-6,36]];const islands=[[[-7,50],[-5,55],[-4,58],[0,57],[2,53],[0,50]],[[-10,52],[-10,55],[-6,55],[-6,51]]];const poly=p=>p.map(v=>project(...v).join(',')).join(' ');
 $("chronicle-geography").innerHTML='<svg class="chronicle-map" viewBox="0 0 700 320" role="img" aria-label="Приблизительная схема расположения сражений в Европе"><rect width="700" height="320" fill="#afc5c0"/>'+[coastline,...islands].map(p=>'<polygon points="'+poly(p)+'" fill="#d9d9b8" stroke="#7d947c" stroke-width="1.5"/>').join('')+chronicles.map((d,i)=>{let [x,y]=project(...positions[d.id]),offset=d.id==="bouvines"?-13:d.id==="agincourt"?15:d.id==="hastings"?-12:0;return '<circle cx="'+x+'" cy="'+y+'" r="4" fill="#9b4734"/><line x1="'+x+'" y1="'+y+'" x2="'+(x+8)+'" y2="'+(y+offset)+'" stroke="#514a36"/><text x="'+(x+10)+'" y="'+(y+offset+4)+'" font-size="11" fill="#263b36">'+(i+1)+'</text>'}).join('')+'</svg><p>Схематическая география, без границ эпохи.</p><div class="geo-chapters">'+chronicles.map((d,i)=>'<button type="button" data-chronicle-geo="'+d.id+'">'+(i+1)+'. '+(d.year?Math.abs(d.year)+" до н. э.":d.date.slice(0,4))+' · '+d.title+'</button>').join('')+'</div>';
 for(const button of $("chronicle-geography").querySelectorAll("[data-chronicle-geo]"))button.onclick=()=>{$("chronicle-id").value=button.dataset.chronicleGeo;render()};
 $("chronicle-id").onchange=render;$("chronicle-scale").onchange=render;$("chronicle-side").onchange=render;render();$("chronicle-mode").onchange=()=>{$("chronicle-alternate").hidden=$("chronicle-mode").value!=="alternative";$("chronicle-side").disabled=$("chronicle-mode").value==="observer"};
 $("chronicle-study").onclick=()=>openStudy($("chronicle-id").value);$("chronicle-library").onclick=library;
 $("chronicle-launch").onclick=()=>{audioPilotEligible=false;let m=$("chronicle-mode").value;observer=m==="observer";state=createHistorical(E,$("chronicle-id").value,{side:observer?0:+$("chronicle-side").value,mode:m,historicalCommand:!observer&&$("chronicle-command").checked,mutualCommand:!observer&&$("chronicle-command").checked,commandNetworkVersion:3,scale:$("chronicle-scale").value,alternative:m==="alternative",reserve:$("chronicle-reserve").checked,fatigue:+$("chronicle-fatigue").value,ground:+$("chronicle-ground").value/100,difficulty:$("difficulty").value,fog:$("visibility").value==="fog"});state.astra=true;markAtlas(state);history=[];branches=[];battleId=globalThis.crypto?.randomUUID?.()||"battle-"+Date.now();branchName="Исходная линия";branchId="root";branchParent=null;branchFork=null;branchNote="";orders={};undoStack=[];redoStack=[];phase=m==="free"||m==="alternative"?"deploy":"plan";$("dialog").close();enter();save();hint(state.historical.names.join(" против ")+" · цели отмечены на карте.")};
 }
 $("chronicles").onclick=()=>chroniclePicker();
 function openStudy(id){if(studySession||play||phase==="compute")return;studySession={state,orders,phase,observer,history,branches,fromSetup:!$("setup").hidden};state=studyFrame(E,id,0);orders={};history=[];branches=[];observer=true;phase="study";$("dialog").close();enter();$("study-controls").hidden=false;$("study-interpretation").replaceChildren(...studyInterpretations(id).map(v=>{let o=document.createElement("option");o.value=v.id;o.textContent=v.label;return o}));$("study-choices").hidden=studyInterpretations(id).length===1;$("study-slider").max=state.study.total-1;$("study-slider").value=0;updateStudy()}
 function updateStudy(){if(!studySession)return;state=studyFrame(E,state.historical.id,+$("study-slider").value,$("study-interpretation").value);$("study-title").textContent=scenario(state.historical.id).title;$("study-step").textContent="Фаза "+(state.study.phase+1)+" / "+state.study.total;$("study-caption").textContent=state.study.text;$("study-prev").disabled=state.study.phase===0;$("study-next").disabled=state.study.phase===state.study.total-1;selected.clear();update()}
 $("study-slider").oninput=updateStudy;$("study-interpretation").onchange=updateStudy;$("study-prev").onclick=()=>{$("study-slider").value=Math.max(0,+$("study-slider").value-1);updateStudy()};$("study-next").onclick=()=>{$("study-slider").value=Math.min(+$("study-slider").max,+$("study-slider").value+1);updateStudy()};
 function closeStudy(){if(!studySession)return;let t=studySession,id=state.historical.id;studySession=null;({state,orders,phase,observer,history,branches}=t);$("study-controls").hidden=true;$("menu").disabled=false;$("log").disabled=false;selected.clear();if(t.fromSetup){$("battle").hidden=true;$("setup").hidden=false;phase="setup";chroniclePicker(id)}else{enter();if(state.result){archiveBattle();report()}}}
 $("study-exit").onclick=closeStudy;
 async function archiveBattle(){
  if(!state?.historical||!state.result||studySession)return;
  const id=(battleId||state.historical.id+":"+state.seed)+":"+branchId;
  const stored=makeSave(),s=stored.state,entry={id,date:new Date().toISOString(),title:scenario(s.historical.id).title,side:s.historical.names[0],opponent:s.historical.names[1],result:s.result,seconds:s.time,loss:timelineMetrics(E,{name:stored.branchName,state:s}).loss,goals:s.objectiveResult?.zones||[]};
  try{
   const saved=JSON.stringify(stored);
   if(s.astra){await astraJournal.writeArchive(id,saved);entry.journal=true}
   else entry.save=saved;
   localStorage.setItem(archiveKey,JSON.stringify([entry,...readArchive().filter(x=>x.id!==id)]));
  }catch{hint("Личная хроника заполнена. Экспортируйте или удалите старые записи.")}
 }
 function historyDialog(title,kicker,content,actions){
  dialog(`<article class="chronicle atlas-chronicle history-folio history-sheet"><header class="chronicle-heading"><span class="history-kicker">${safeText(kicker)}</span><h2 id="history-sheet-title">${safeText(title)}</h2></header><div class="history-sheet-body">${content}</div><footer class="chronicle-actions history-sheet-actions">${actions}</footer></article>`);
  $("dialog").setAttribute("aria-labelledby","history-sheet-title");
 }
 function library(){
  const list=readArchive(),searchable=list.length>8;
  const search=searchable?'<label class="history-archive-search">Найти запись<input id="archive-search" type="search" placeholder="Сражение, сторона или дата" aria-describedby="archive-count" autocomplete="off"></label><p id="archive-count" role="status"></p>':'';
  const content=list.length?search+'<label>Запись <select id="archive-pick"></select></label><p id="archive-detail"></p>':'<div class="history-empty"><h3>Записей пока нет</h3><p>Завершите историческое сражение, чтобы здесь появились его итог, повторы и сохранённые линии.</p></div>';
  const actions='<div><button type="button" id="archive-back">К сражениям</button>'+(list.length?'<button type="button" id="archive-export">Экспорт JSON</button><button type="button" id="archive-delete">Удалить запись</button>':'')+'</div>'+(list.length?'<button class="primary" type="button" id="archive-open">Открыть сохранение</button>':'');
  historyDialog("Личная хроника","Исторические сражения",content,actions);
  $("archive-back").onclick=()=>chroniclePicker();if(!list.length)return;
  const pick=$("archive-pick"),searchInput=$("archive-search");
  const outcomes={win:"победа",loss:"поражение",draw:"ничья"};
  const normalize=value=>String(value??"").toLocaleLowerCase("ru").replaceAll("ё","е");
  const selected=()=>pick.value===""?null:list[+pick.value];
  const show=()=>{const v=selected();$("archive-detail").textContent=v?v.side+" против "+v.opponent+" · "+outcomes[v.result]+" · "+Math.round(v.seconds)+" с · потери своих "+Math.round(v.loss[0]):"Попробуйте другое название, сторону или дату.";for(const id of ["archive-open","archive-export","archive-delete"])$(id).disabled=!v;};
  const filter=()=>{const words=normalize(searchInput?.value).trim().split(/\s+/u).filter(Boolean),previous=pick.value;
   const matches=list.flatMap((v,i)=>{
    const date=v.date.slice(0,10),terms=normalize([v.title,v.side,v.opponent,date,outcomes[v.result]].join(" "));
    return words.every(word=>terms.includes(word))?[new Option(v.title+" · "+v.side+" · "+date,i)]:[];
   });
   pick.replaceChildren(...matches);if(matches.some(option=>option.value===previous))pick.value=previous;pick.disabled=!matches.length;
   if(searchInput)$("archive-count").textContent="Записей: "+matches.length+" из "+list.length;
   show();
  };
  pick.onchange=show;if(searchInput)searchInput.oninput=filter;filter();
  const archivedRaw=v=>v.journal?astraJournal.readArchive(v.id):Promise.resolve(v.save);
  $("archive-open").onclick=async()=>{const v=selected();if(!v||!window.confirm("Открыть запись вместо текущего активного сохранения?"))return;try{
   const raw=await archivedRaw(v),stored=JSON.parse(raw);
   if(!stored?.state?.units?.length||!await persistBattle(stored))return;
   $("dialog").close();resumeBattle(stored.state.astra?"astra":"classic");
  }catch{hint("Не удалось открыть запись.")}};
  $("archive-export").onclick=async()=>{const v=selected();if(!v)return;try{
   const raw=await archivedRaw(v);if(!raw)throw Error("Missing battle");
   const url=URL.createObjectURL(new Blob([raw],{type:"application/json"})),el=document.createElement("a");el.href=url;el.download="banners-chronicle.json";el.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch{hint("Не удалось экспортировать запись.")}};
  $("archive-delete").onclick=async()=>{const v=selected();if(v&&window.confirm("Удалить выбранную запись?")){try{
   localStorage.setItem(archiveKey,JSON.stringify(readArchive().filter(entry=>entry.id!==v.id)));
   if(v.journal)await astraJournal.deleteArchive(v.id);
   library();
  }catch{hint("Не удалось удалить запись.")}}};
 }
 $("ford-assault").onclick=()=>{
  const next=createFordAssault(),config=next.custom.config;
  historyDialog(FORD_ASSAULT_TITLE,"Брифинг",
   '<p>Синие атакуют, красные удерживают восточный берег.</p><h3>Условие победы</h3><p>'+safeText(objectiveText(next.objective))+'</p>'+
   '<details><summary>Подробности сценария</summary><p>Если срок истечёт и переправа останется за красными, вы проиграете. После разгрома красных можно завершить удержание до конца срока.</p><p>Синие '+armyPopulation(config.armies[0])+' · красные '+armyPopulation(config.armies[1])+' · ИИ «Полководец».</p></details>',
   '<button class="primary" type="button" id="ford-assault-deploy">Развернуть войска <span aria-hidden="true">›</span></button>');
  $("ford-assault-deploy").onclick=()=>{$("dialog").close();next.astra=true;launchCustom(next)};
 };
 $("ridge-assault").onclick=()=>{
  historyDialog("Штурм хребта","Брифинг",'<p>Синие начинают на западной стороне поля. Задача — овладеть восточным хребтом. Ограниченный обзор включён.</p>'+
   '<h3>Условие победы</h3><p>Удерживайте цель 90 секунд после появления противника. Нужен боеспособный полк в центре зоны, не генеральская свита.</p>'+
   '<details><summary>Состав армии и лимит времени</summary><p>588 бойцов: копейщики, два полка мечников, лучники, арбалетчики, лёгкая конница и генеральская свита. 900 игровых секунд (30 раундов); для удержания нужна сплочённость полка не ниже 40%. Победа по боеспособности сохраняется. Если время истечёт, контроль цели противником означает поражение, иначе — ничья.</p></details>'+
   '<details><summary>Местность и обзор</summary><p>Сухое холмистое поле. Центральная дорога открыта наблюдению с высот; южный отрог и лес замедляют движение и ограничивают обзор.</p></details>',
   '<button class="primary" type="button" id="ridge-assault-deploy">Развернуть войска <span aria-hidden="true">›</span></button>');
  $("ridge-assault-deploy").onclick=()=>{$("dialog").close();const next=createRidgeAssault();next.astra=true;launchCustom(next)};
 };
 $("start").onclick=()=>begin(footMode);
 function syncResumeButtons(){const astra=!!(astraSaved||battleSaves.raw("astra")),classic=!!battleSaves.raw("classic"),primary=$("resume");primary.hidden=!astra&&!classic;primary.dataset.engine=astra?"astra":classic?"classic":"";$("resume-label").textContent=astra?"Продолжить · Astra":"Продолжить";$("resume-classic").hidden=!astra||!classic;}
 async function resumeBattle(slot){if(slot==="astra")await loadAstraSaved;let v=load(slot);if(!v)return;audioPilotEligible=v.audioPilotVersion===1;({state,orders,phase,observer,history,paletteAlt}=v);history=history||[];branches=v.branches||[];battleId=v.battleId||globalThis.crypto?.randomUUID?.()||"battle-"+Date.now();branchName=v.branchName||"Исходная линия";branchId=v.branchId||"root";branchParent=v.branchParent??null;branchFork=v.branchFork??null;branchNote=v.branchNote||"";colors=paletteAlt?["#214f86","#b37817"]:["#315f79","#a14331"];enter();if(v.migrated)hint("Состояние старой битвы сохранено; повторы прежнего движка сброшены.");else if(eligibleFreshTerrain(state.terrain,state.custom?.config))hint("В этом сохранении сохранена прежняя карта. Обновлённая местность появится в новой битве.")}
 $("resume").onclick=()=>resumeBattle($("resume").dataset.engine);$("resume-classic").onclick=()=>resumeBattle("classic");syncResumeButtons();
 labUI=mountLaboratory({launch:(next,watch,initialOrders={},records=[])=>{audioPilotEligible=false;if(play||phase==="compute")return false;if(!records.length)markAtlas(next);state=next;observer=watch;history=records;branches=[];battleId=globalThis.crypto?.randomUUID?.()||"lab-"+Date.now();branchName="Исходная линия";branchId="root";branchParent=null;branchFork=null;branchNote="";orders=initialOrders;phase=state.result?"result":"plan";enter();save();hint("Battle Laboratory · "+state.lab.title);return true},back:()=>{$("battle").hidden=true;$("setup").hidden=false;phase="setup"}});$("laboratory").onclick=()=>{if(play||phase==="compute")return;$("setup").hidden=true;labUI.open()};netUI=mountNetwork({back:()=>{$("battle").hidden=true;$("setup").hidden=false;phase="setup"},getProject:()=>labUI.getProject(),localFork:(next,initialOrders)=>{audioPilotEligible=false;state=next;observer=false;history=[];branches=[];battleId=globalThis.crypto?.randomUUID?.()||"network-fork-"+Date.now();branchName="Локальная альтернатива";branchId="root";branchParent=null;branchFork=null;branchNote="Из завершённого сетевого матча";orders=Object.fromEntries(Object.entries(initialOrders||{}).filter(([k])=>k==="__historical"||/^([0-9]|[1-9][0-9])$/.test(k)));phase="plan";enter();save();hint("Локальная ветвь · официальный матч не изменён")}});$("network").onclick=()=>{if(play||phase==="compute")return;$("setup").hidden=true;netUI.open()};let inviteCode=new URLSearchParams(location.search).get("battle");if(!$("network").disabled&&inviteCode&&/^[0-9a-f]{16}$/i.test(inviteCode)){$("setup").hidden=true;netUI.open(inviteCode)}for(let id of ["balanced","infantry","mounted","levy","compact"])$(id).onclick=()=>replaceRoster(PRESETS[id]);let doctrine=$("army-doctrine");for(let [id,recipe] of Object.entries(ARMY_RECIPES)){let option=document.createElement("option");option.value=id;option.textContent=recipe.label+" · "+armyCost(recipe)+" оч. · "+armyPopulation(recipe)+" бойцов";doctrine.append(option)}const doctrineInfo=()=>{$("doctrine-info").textContent=ARMY_RECIPES[doctrine.value].role};doctrine.onchange=doctrineInfo;doctrineInfo();$("apply-doctrine").onclick=()=>{let recipe=ARMY_RECIPES[doctrine.value];armySizes[armySide]=recipe.size;armyQualities[armySide]=recipe.quality;if(armySide)enemyRoster=[...recipe.roster];else roster=[...recipe.roster];armyOverrides[armySide]=E.copy(recipe.overrides);setupRoster()};$("army-side").onchange=()=>{armySide=+$("army-side").value;setupRoster()};$("army-size").onchange=()=>{armySizes[armySide]=+$("army-size").value;setupRoster()};$("army-quality").onchange=()=>{armyQualities[armySide]=$("army-quality").value;setupRoster()};$("objective").onchange=()=>{$("duration").value=$("objective").value==="battle"?"1800":"360"};$("mode").onchange=()=>{$("campaign").disabled=$("mode").value==="observer"};setupRoster();
 function groupId(independent=false){return marchGroup(own().map(u=>u.id),independent,stageRule?.when)}
 function checkGroupArrival(rule=stageRule){if(!state?.custom||state.commandHierarchy||rule?.when!=="groupReady")return "";let us=own();return groupArrivalIssue(us.map(u=>orders[u.id]||{...u.order,stages:u.program||[]}),marchGroup(us.map(u=>u.id)),rule.editIndex)}
 function checkpoint(){undoStack.push(E.copy(orders));if(undoStack.length>40)undoStack.shift();redoStack=[]}function restorePlan(from,to){if(phase!=="plan"||!from.length)return;to.push(E.copy(orders));orders=from.pop();stageRule=null;mode=null;save();update()}function writeOrder(u,o,independent=false){if(o.path?.length)anticipateTerrain(o.path.at(-1));const prior=orders[u.id]||{...u.order,stages:E.copy(u.program||[])};o.group=groupId(independent);if(stageRule?.when==="groupReady"&&o.group){prior.group=o.group;independentMarch=false}if(stageRule){const stage={...o,...stageRule};delete stage.stages;let steps=[...(prior.stages||[])];if(Number.isInteger(stageRule.editIndex)){delete stage.editIndex;if(stageRule.editIndex<steps.length)steps[stageRule.editIndex]=stage;else steps.push(stage)}else steps.push(stage);orders[u.id]={...prior,stages:steps.slice(0,12)}}else orders[u.id]={...o,stages:[]}}
 function readinessText(s,side){return fmt(100*E.power(s,side)/Math.max(1,E.total(s,side)))+"%"}
 function captureNotice(s){
  if(!["crossing","assault"].includes(s.objective?.mission))return "";
  const reasons={core:"нужен боевой полк внутри сплошного круга",cohesion:"строй полка внутри круга ниже 40%",
   bank:"нужен полк на суше восточного берега",control:"нет контроля над внешним кругом",opposition:"противник ещё не подошёл"};
  const m=s.missionProgress,reset=m?.reset;
  if(reset&&reset.time>(history.at(-1)?.before.time??0)){
   return "Удержание прервано на "+reset.seconds.toLocaleString("ru-RU")+" с · "+reasons[reset.reason]+".";
  }
  return m?.blocked?"Удержание · "+reasons[m.blocked]+".":"";
 }
 function battleExplanation(s){
  if(!s.objective?.scoring){
   const notice=captureNotice(s);
   return notice?"<p>"+safeText(notice)+"</p>":"";
  }
  const rule="<p>"+safeText(objectiveText(s.objective))+"</p>";
  if(s.fog&&!observer&&!s.result)return rule;
  const field=E.forState(s),now=field.battleScore(s),prev=history.at(-1)?.before;
  const prior=prev&&field.battleScore(prev);
  const number=n=>(100*n).toLocaleString("ru-RU",{maximumFractionDigits:2});
  const line=(key,label)=>{
   const [blue,red]=now[key],gap=blue-red;
   const delta=prior?gap-(prior[key][0]-prior[key][1]):0;
   return "<p><b>"+label+"</b> · синие "+number(blue)+"% · красные "+number(red)+"%<br>Разница "+number(gap)+" п. п."+
    (prior?" · за ход "+(delta>0?"+":"")+number(delta):"")+"</p>";
  };
  const verdict=s.resultReason==="combat-readiness"?"Боеспособность упала ниже 15%.":
   s.result==="draw"?(s.objective.scoring==="readiness"&&Math.abs(now.readiness[0]-now.readiness[1])>=.08?
    "Для победы также нужен перевес по составу в 3 п. п.":"Преимущество меньше 8 п. п."):"";
  return (verdict?"<p><strong>"+verdict+"</strong></p>":"")+line("strength","В строю")+line("readiness","Боеспособность")+rule;
 }
 function update(){if(!state)return;if(gesture?.kind==="context"&&!contextValid(gesture))clearRadial(gesture);const stable=research?.composition&&state.custom&&lastCompositionPhase!==null&&lastCompositionPhase!==phase&&paintedInput?{k:paintedInput.k,o:{...paintedInput.o},portrait:paintedInput.portrait,tactical:paintedInput.tactical}:null;lastCompositionPhase=phase;atlasBounds=null;let s=screen();if(phase==="deploy"&&s.fog)E.refreshVisibility(s);$("command-board").hidden=!state.commandHierarchy||!!studySession||observer;$("command-board").disabled=phase!=="plan"&&phase!=="deploy";$("round").textContent=studySession?"Фаза "+(s.study.phase+1):"Ход "+(play?s.round:state.round);if(research)research.update({state,phase,observer,study:!!studySession,audioPilotEligible,battleId,branchId,network:!!netUI?.isOpen()});$("mission-progress").hidden=!s.objective?.mission;$("mission-progress").textContent=s.objective?.mission==="withdrawal"?"Отход: "+Math.round((s.missionProgress?.safe||0)*100)+"% / 65% · "+Math.floor(s.missionProgress?.held||0)+"/60 с":s.objective?.mission?"Удержание: "+Math.floor(s.missionProgress?.held||0)+"/90 с · "+(s.missionProgress?.opposed?"противник подошёл":"ожидается противник"):"";$("phase").textContent=inFootTraining()&&state.result&&!play?"Сражение завершено":{deploy:"Развёртывание",plan:observer?"ИИ · ожидание":"Планирование",play:"Исполнение",compute:"Расчёт раунда",result:"Сражение завершено",replay:"Просмотр повтора",study:"Историческая схема"}[phase];$("blue").textContent=(s.historical?.names[0]||"Синие")+(s.commandHierarchy&&!s.result?" · по донесениям "+fmt(s.commandHierarchy.groups.reduce((n,g)=>n+(g.lastReport?.power||0),0)):" Боесп. "+readinessText(s,0)); $("red").textContent=s.fog&&!observer?(s.historical?.names[1]||"Красные")+" · в обзоре "+s.units.filter(u=>u.side===1&&E.alive(u)&&canSee(s,u)).length:(s.historical?.names[1]||"Красные")+" Боесп. "+readinessText(s,1);let u=s.units.find(x=>selected.has(x.id)&&canSee(s,x));$("unitname").textContent=commandFocus&&state.commandHierarchy&&!u?(commandNodes(state).find(g=>g.id===commandFocus)?.name||"Армия"):u?(selected.size>1?selected.size+" полка":(u.historicalName||E.spec(u).name)+" №"+(u.id%100+1)):"Выберите знамя";$("unitstats").textContent=u?`${fmt(u.n)}/${u.initial} · мораль ${fmt(u.morale)} · строй ${fmt(u.cohesion)} · уст. ${fmt(u.fatigue)}${u.strain!==undefined?" · напряж. "+fmt(u.strain):""}${u.recovery==="rest"?" · ОТДЫХ":u.recovery==="lull"?" · ПЕРЕДЫШКА":""}${E.spec(u).range?" · стрелы "+u.ammo:""}${u.rout?" · БЕГСТВО":""}${u.contact?" · КОНТАКТ":""}${u.delay?" · "+(delayNames[u.delay]||u.delay):""}${u.order.group?" · ГРУППА":""}${u.frontState?" · "+(frontNames[u.frontState]||u.frontState):""}` :state.commandHierarchy&&commandFocus?"Групповой замысел · "+((orders.__historical||[]).filter(q=>q.group===commandFocus).length?"подготовлен":"выберите задачу"):"Синие — ваши войска. Красные — противник.";
 if(u&&s.fog&&!observer&&u.side===1)$("unitstats").textContent="Наблюдаемый полк · точное состояние неизвестно";if(u&&!own().length&&!studySession){let reason=observer?"Режим наблюдателя":u.side!==0?"Противник: приказы недоступны":u.rout?"Полк в бегстве: приказы недоступны до восстановления":!E.alive(u)?"Полк выбыл":"Полк недоступен для командования";$("unitstats").textContent+=" · "+reason}let editable=(phase==="plan"||phase==="deploy")&&!observer&&own().length>0&&!(inFootTraining()&&state.result);$("planning").hidden=!editable||!sheetOpen;$("desk").dataset.expanded=String(editable&&sheetOpen);$("sheet").hidden=!editable;$("sheet").textContent=sheetOpen?"Свернуть":"Приказы";$("sheet").setAttribute("aria-expanded",String(sheetOpen));$("undo").disabled=phase!=="plan"||!undoStack.length;$("redo").disabled=phase!=="plan"||!redoStack.length;$("program").disabled=!editable||phase!=="plan";$("staff").disabled=!editable||phase!=="plan";$("minds").hidden=!(observer||state.result);$("program").textContent=stageRule?"Запись этапа…":"Этапы приказа"+(u?" · "+(orders[u.id]?.stages?.length??u.program?.length??0):"");$("formation").disabled=!editable;$("width").disabled=!editable;$("rotate").disabled=!editable;$("multi").disabled=observer||!(phase==="plan"||phase==="deploy");$("multi").setAttribute("aria-pressed",String(multi));$("clear").disabled=!selected.size&&!mode;updateCommandExperience(s,u);
 const formationMembers=own().map(allowedForms);for(const opt of $("formation").options)opt.disabled=formationMembers.some(forms=>!forms.includes(opt.value));
 if(u&&editable){$("formation").value=stageRule?.form||orders[u.id]?.form||u.form;$("width").value=stageRule?.cols||orders[u.id]?.cols||u.cols}
 syncPlaybackControls();$("replay").hidden=!history.length||!!play||phase==="deploy"||phase==="compute";$("branch").hidden=inFootTraining()||(!history.length&&!branches.length)||!!play||observer||phase==="deploy"||phase==="compute";$("continue-plan").hidden=!canContinue();syncQuietControl();$("plan-summary").hidden=!(state.custom&&phase==="plan"&&!observer);$("plan-summary").textContent=Object.keys(orders).length?Object.keys(orders).length+" новых приказов":state.units.filter(u=>u.side===0&&!u.rout&&E.alive(u)&&u.order.kind!=="hold").length+" полков сохраняют текущие приказы; остальные удерживают позицию";$("confirm").hidden=!!studySession||!!play&&!inlinePlayback;$("confirm").disabled=phase==="compute"||!!play||savingRound;$("log").disabled=phase==="compute"||!!replayReturn||!!studySession;$("menu").disabled=!!replayReturn||!!studySession;$("minds").hidden=!!studySession||!(observer||state.result);($("atlas-confirm-label")||$("confirm")).textContent=inFootTraining()&&state.result&&!play?"Итог сражения":phase==="compute"?"Расчёт…":phase==="deploy"?"К бою":phase==="result"?"Итог сражения →":confirmAt>Date.now()?"Да, исполнить →":observer?"Раунд →":approvedA?"Готово":"Подтвердить →";if(approvedA){$("confirm").setAttribute("aria-label",$("atlas-confirm-label").textContent==="Готово"?"Подтвердить план":$("atlas-confirm-label").textContent);updateApprovedA(s,u)};for(const b of $("orders").querySelectorAll("button[data-kind]"))b.classList.toggle("active",b.dataset.kind===mode);if(intentPanel)updateIntentPanel();research?.hudUpdate?.({state:s,unit:u,selected:[...selected],own:own(),phase,mode,observer,playback:play?{playing,startTime:play.frames[0].time,endTime:play.frames.at(-1).time,atEnd:frame===play.frames.length-1,result:!!play.state.result}:null});if(stable&&!research?.fullViewport)retainProjection(stable);dirty=true}
 for(const [kind,name] of Object.entries(commands)){let b=document.createElement("button");b.textContent=name;if(approvedA){const icon=document.createElementNS("http://www.w3.org/2000/svg","svg"),use=document.createElementNS("http://www.w3.org/2000/svg","use");icon.setAttribute("class","glyph");icon.setAttribute("aria-hidden","true");use.setAttribute("href","#i-"+kind);icon.append(use);b.prepend(icon)}b.dataset.kind=kind;b.onclick=()=>{intentMode=intentActive()&&primaryIntents.includes(kind)?kind:null;if(intentMode)contextIntent=intentMode;if(!own().length||phase==="deploy"){hint("Приказы доступны после развёртывания.");return}if(["hold","brace","rally","cease"].includes(kind)){let issue=checkGroupArrival();if(issue){audioCue('refusal','group:'+issue);hint(issue);return}checkpoint();for(const u of own()){let o={kind,path:[],a:u.a};if(intentMode==="hold")o=compileIntent({verb:"hold",prior:intentPrior(u),unit:u,spec:E.spec(u),options:intentOptions(),angle:E.angle});else if(intentActive()&&E.spec(u).range&&priorOrder(u).firePolicyVersion===1)o=changeFirePermission(o,fireAllowed(priorOrder(u)));writeOrder(u,o)}intentMode=null;stageRule=null;mode=null;hint(approvedA?"":name+": приказ записан");save()}else{mode=kind;hint(["attack","shoot","pursue"].includes(kind)?"Коснитесь вражеского полка или проведите маршрут.":"Нарисуйте маршрут пальцем. Нажмите ещё раз для отмены.");}update()};if(approvedA&&!research?.intentCommand){const grid=[...$("orders").querySelectorAll("[data-kinds]")].find(n=>n.dataset.kinds.split(" ").includes(kind));(grid||$("orders")).append(b)}else $("orders").append(b)}
 if(approvedA&&!research?.intentCommand)for(const grid of $("orders").querySelectorAll("[data-kinds]")){for(const kind of grid.dataset.kinds.split(" ")){const button=grid.querySelector(`[data-kind="${kind}"]`);if(button)grid.append(button)}}
 if(research?.intentCommand)mountIntentPanel();
 for(const [id,f] of Object.entries(E.forms)){let o=document.createElement("option");o.value=id;o.textContent=f.name;$("formation").append(o)}

 // All selections and route edits use the original selected Set, own(), checkpoint(), route() and staff().
 function roundCombat(before,next,loss){
  if(!next)return null;
  const delta=(start,end)=>Number.isFinite(start)&&Number.isFinite(end)&&end>=start?end-start:null;
  const spent=delta(next.ammo,before.ammo);
  const arrows=delta(before.causes?.missiles??0,next.causes?.missiles??0);
  const melee=delta(before.causes?.melee??0,next.causes?.melee??0);
  // Cause counters measure applied damage before headcount is clamped.
  const attributed=next.n>0&&arrows!==null&&melee!==null&&arrows+melee<=loss+1e-6;
  const fired=E.spec(before).range&&Number.isInteger(spent)&&spent>0?spent:0;
  if(!fired&&!(loss>0&&(arrows>0||melee>0)))return null;
  return {fired,arrows,melee,attributed};
 }
 function lastRoundBrief(s,includeResult=false){
  if(!s.custom||studySession||observer||s.commandHierarchy||!history.length||!(phase==="plan"||includeResult&&phase==="result"))return null;
  const prev=history.at(-1).before;
  const rows=prev.units.filter(v=>v.side===0).map(v=>{
   const next=s.units.find(q=>q.id===v.id&&q.side===0);
   const loss=Math.max(0,v.n-(next?.n||0));
   const order=history.at(-1).orders[v.id]||v.order;
   return {action:commands[order?.kind]||"На позиции",distance:next?Math.round(E.dist(v,next)):0,id:v.id,name:E.spec(v).name+" №"+(v.id%100+1),loss,rout:!!next?.rout&&!v.rout,remaining:next?.n||0,
    morale:next?Math.round(next.morale-v.morale):0,cohesion:next?Math.round(next.cohesion-v.cohesion):0,
    reason:next?(regimentReview(E,s,next,prev,orders[next.id],q=>canSee(s,q)).reasons.join(" · ")|| (next.delay?delayNames[next.delay]||next.delay:"")):"Выбыл",
    combat:roundCombat(v,next,loss)};
  });
  return {round:prev.round,loss:rows.reduce((n,v)=>n+v.loss,0),routs:s.units.filter(v=>v.side===0&&v.rout&&!prev.units.find(q=>q.id===v.id)?.rout).length,rows,events:publicEvents(s).filter(e=>e.time>prev.time&&e.time<=s.time)};
 }
 function roundHighlight(rows){
  const impact=v=>v.loss+Math.max(0,-v.morale,-v.cohesion)+(v.rout?100:0);
  const top=rows.reduce((best,row)=>!best||impact(row)>impact(best)?row:best,null);
  if(!top||(top.loss<.5&&impact(top)<5))return "";
  const c=top.combat,notes=[];
  if(top.rout)notes.push("бегство");
  if(top.loss>=.5)notes.push("потери "+fmt(top.loss)+(c?.arrows>0&&c?.melee>0?" под обстрелом и в рукопашной":c?.arrows>0?" под обстрелом":c?.melee>0?" в рукопашной":""));
  if(top.cohesion<0)notes.push("строй "+top.cohesion);
  if(top.morale<0)notes.push("мораль "+top.morale);
  return "<p><strong>"+safeText(top.name)+" · "+safeText(top.action)+"</strong> · смещение "+top.distance+" м · "+notes.join(", ")+"</p>";
 }
 function roundCombatHtml(rows){
  const amount=value=>value<.1?"<0,1":"≈"+value.toLocaleString("ru-RU",{maximumFractionDigits:1});
  const entries=rows.flatMap(({name,loss,combat})=>{
   if(!combat)return [];
   const {fired,arrows,melee,attributed}=combat;
   const details=[];
   if(fired)details.push("Стрельба · израсходовано стрел: "+fmt(fired));
   if(loss>0&&(arrows>0||melee>0)){
    const sources=[];
    if(arrows>0)sources.push("от стрел"+(attributed?" "+amount(arrows):""));
    if(melee>0)sources.push("в рукопашной"+(attributed?" "+amount(melee):""));
    details.push("Потери "+sources.join(" · ")+(attributed?"":" · точная разбивка недоступна"));
   }
   return details.map(detail=>"<li><b>"+safeText(name)+"</b> — "+safeText(detail)+"</li>");
  });
  return entries.length?'<h3>Стрельба и боевые потери</h3><ul id="round-combat">'+entries.join("")+"</ul>":"";
 }
 function updateCommandExperience(s,u){
  let active=!!s.custom&&!studySession&&!observer&&!s.commandHierarchy,editable=active&&(phase==="plan"||phase==="deploy");
  $("regiment-panel").hidden=!editable;$("command-context").hidden=!active||!u||u.side!==0;
  const brief=lastRoundBrief(s);
  $("round-brief").hidden=!brief;
  $("log-label").textContent=brief?"Итог раунда "+brief.round:"Журнал";
  $("log").classList.toggle("has-round-brief",!!brief);
  $("log").setAttribute("aria-label",brief?"Итог раунда "+brief.round+". Потери "+fmt(brief.loss)+", новых бегств "+brief.routs+". Открыть донесение и журнал":"Журнал сражения");
  $("round-brief").textContent=brief?"Потери "+fmt(brief.loss)+" · бегства "+brief.routs:"";
  if(active&&u&&u.side===0){let group=s.units.filter(v=>v.side===0&&selected.has(v.id)),avg=k=>Math.round(group.reduce((n,v)=>n+v[k],0)/Math.max(1,group.length)),queued=group.filter(v=>orders[v.id]),current=group.length===1?(commands[u.order.kind]||u.order.kind):"Разные приказы",next=group.length===1&&orders[u.id]?(commands[orders[u.id].kind]||orders[u.id].kind):queued.length?queued.length+" полков":"Без изменений";
   $("command-current").textContent=current;$("command-next").textContent=next;$("command-next").classList.toggle("pending",queued.length>0);
   $("command-morale").value=avg("morale");$("command-cohesion").value=avg("cohesion");$("command-fatigue").value=avg("fatigue");if(research?.composition)for(const [id,key] of [["command-morale","morale"],["command-cohesion","cohesion"],["command-fatigue","fatigue"]]){const m=$(id);m.parentElement.dataset.value=avg(key)+"%";m.setAttribute("aria-valuetext",avg(key)+"%")}
   $("command-reason").textContent=group.length===1?(u.rout?"Полк в бегстве":u.delay?delayNames[u.delay]||u.delay:u.contact?"В боевом контакте":roles[u.type]||""):"Группа · "+group.length+" полков. "+(independentMarch?"Следующий новый маршрут: раздельный темп.":"Следующий новый маршрут: согласованный темп.");
  }
  }
 function regimentPanel(initialFilter=null){
  if(!state?.custom||observer||!["plan","deploy"].includes(phase))return;
  const list=state.units.filter(u=>u.side===0&&E.alive(u)&&canSee(state,u)),draftSelection=new Set([...selected].filter(id=>list.some(u=>u.id===id&&!u.rout))),groupName=u=>E.spec(u).horse?"mounted":E.spec(u).range?"ranged":"foot",review=new Map(list.map(u=>[u.id,regimentReview(E,state,u,phase==="plan"?history.at(-1)?.before:null,orders[u.id],v=>canSee(state,v))]));
  const matches=(u,k)=>{let v=review.get(u.id);return v.active&&(k==="all"||k==="attention"&&v.attention||k==="waiting"&&v.waiting||k===groupName(u))};if(initialFilter==="attention"){draftSelection.clear();for(const u of list)if(matches(u,initialFilter))draftSelection.add(u.id)}
  folioDialog('Армия', '<h2>Полки армии</h2><p>Выберите один или несколько полков без поиска знамён на плотной карте. Сформированная группа использует штатные маршруты и построения.</p><div class="role-shortcuts"><button data-role-pick="foot">Пехота</button><button data-role-pick="ranged">Стрелки</button><button data-role-pick="mounted">Конница</button><button data-role-pick="all">Все</button><button data-role-pick="none">Сбросить</button>'+(phase==="plan"?'<button data-role-pick="waiting">Стоят · '+list.filter(u=>matches(u,"waiting")).length+'</button><button data-role-pick="attention">Внимание · '+list.filter(u=>matches(u,"attention")).length+'</button>':"")+'</div>'+(phase==="plan"?'<label class="march-choice"><input id="independent-march" type="checkbox" '+(independentMarch?"checked":"")+'><span><b>Раздельный марш</b><small>Для маршрутов нескольких полков: сохраняют назначенные дорожки, но не ждут медленных. Согласованный марш безопаснее для общего фронта. Общее прибытие переводит исходный маршрут в согласованный; независимый подход с последующим общим сбором не поддерживается.</small></span></label>':"")+'<div id="command-roster">'+list.map(u=>'<label class="command-regiment"><input type="checkbox" data-unit="'+u.id+'" '+(draftSelection.has(u.id)?'checked ':'')+(u.rout?'disabled':'')+'><span><b>'+safeText(E.spec(u).name)+' №'+(u.id%100+1)+'</b><small>'+fmt(u.n)+'/'+u.initial+' · строй '+fmt(u.cohesion)+' · мораль '+fmt(u.morale)+' · '+(u.rout?'бегство':safeText(commands[(orders[u.id]||u.order).kind]||u.order.kind))+(orders[u.id]?' · новый приказ':'')+'</small>'+(review.get(u.id).reasons.length?'<small class="command-attention">'+safeText(review.get(u.id).reasons.join(" · "))+'</small>':review.get(u.id).waiting?'<small>Удерживает позицию, без маршрута</small>':"")+'</span></label>').join('')+'</div><p id="command-roster-count" role="status"></p><button id="command-roster-apply" class="primary">Выбрать полки</button>');
  const checks=[...$("command-roster").querySelectorAll("input")],show=()=>{$("command-roster-count").textContent="Выбрано "+draftSelection.size+" полков";$("command-roster-apply").disabled=!draftSelection.size;for(let x of checks)x.checked=draftSelection.has(+x.dataset.unit);if($("independent-march"))$("independent-march").disabled=draftSelection.size<2;for(const b of $("dialogbody").querySelectorAll('[data-role-pick="waiting"],[data-role-pick="attention"]'))b.disabled=!list.some(u=>matches(u,b.dataset.rolePick))};
  for(let x of checks)x.onchange=()=>{if(x.checked)draftSelection.add(+x.dataset.unit);else draftSelection.delete(+x.dataset.unit);show()};
  for(let b of $("dialogbody").querySelectorAll("[data-role-pick]"))b.onclick=()=>{draftSelection.clear();for(let u of list)if(matches(u,b.dataset.rolePick))draftSelection.add(u.id);show()};
  $("command-roster-apply").onclick=()=>{const prior=research?.audioCue?[...selected].sort().join(','):null;selected=new Set(draftSelection);multi=selected.size>1;independentMarch=multi&&!!$("independent-march")?.checked;sheetOpen=true;mode=null;stageRule=null;draft=null;$("dialog").close();update();hint("Выбрано "+selected.size+" полков. Отдайте приказ или задайте отдельную группу.",true);if(prior!==null&&prior!==[...selected].sort().join(','))audioCue('field-select','roster')};show();
 }
 $("regiment-panel").onclick=()=>regimentPanel();

 // The existing Field/Ledger desk, with four primary verbs and a native
 // disclosure for every legacy action. Parameters affect the next order only.
 function mountIntentPanel(){
  const ordersEl=$("orders"),advanced=document.createElement("details");advanced.id="intent-advanced";
  advanced.innerHTML='<summary>Параметры и этапы</summary><div id="intent-options"><label>Темп марша <select id="intent-pace"><option value="move">Шаг</option><option value="run">Бег</option></select></label><label class="intent-check"><input id="intent-nav" type="checkbox"> Обход препятствий</label><label>Темп атаки <select id="intent-intensity"><option value="attack">Обычный</option><option value="advance">Сдержанный</option><option value="charge">Натиск</option></select></label><label class="intent-check"><input id="intent-pursuit" type="checkbox"> Преследовать бегущую цель</label><label>Удержание <select id="intent-posture"><option value="hold">Обычное</option><option value="brace">Подготовленная оборона</option></select></label><button id="intent-fire" type="button" aria-pressed="false">Стрельба разрешена</button><small>Для стрелков атака означает огонь с дистанции. Натиск и преследование применяются к ближнему бою.</small></div><details id="intent-legacy-tools"><summary>Расширенные приказы</summary><div id="intent-legacy" class="orders"></div></details>';
  ordersEl.after(advanced);
  for(const b of [...ordersEl.children]){if(!primaryIntents.includes(b.dataset.kind))$("intent-legacy").append(b);else if(b.dataset.kind==="hold")b.textContent="Удержание"}
  const form=document.querySelector("#desk .formline"),view=document.createElement("details");view.id="intent-formation";
  view.innerHTML='<summary>Построение</summary><canvas id="intent-formation-view" width="240" height="108" aria-label="Физические сектора выбранного полка"></canvas><output id="intent-formation-size"></output><button id="intent-square" type="button">Квадратный блок</button>';
  form.before(view);view.append(form);
  const advancedTools=document.createElement("div");advancedTools.className="intent-tools";advanced.append(advancedTools);
  for(const id of ["program","staff"])advancedTools.append($(id));
  // Undo/redo and confirmation stay outside the disclosure.
  if(!approvedA){const action=document.querySelector("#desk .actionline");for(const id of ["undo","redo"])action.insertBefore($(id),$("confirm"));}
  $("intent-fire").onclick=()=>{if(!intentActive()||phase!=="plan")return;const units=own().filter(u=>E.spec(u).range>0);if(!units.length)return;
   const allowed=stageRule?.firePolicyVersion===1?!stageRule.fireAllowed:!units.some(u=>fireAllowed(intentPrior(u)));if(stageRule){stageRule={...stageRule,firePolicyVersion:1,fireAllowed:allowed};hint("Разрешение огня для записываемого этапа")}else{checkpoint();for(const u of units)orders[u.id]=changeFirePermission(priorOrder(u),allowed);save();hint(allowed?"Стрельба разрешена":"Стрельба запрещена")}
   update()
  };
  $("intent-square").onclick=()=>{const u=own()[0];if(own().length!==1||!u||!allowedForms(u.type).includes("block"))return;const q=squareFrontage(field(),u);$("formation").value="block";$("width").value=q.cols;formationChange()};
  intentPanel={advanced,view};
 }
 function updateIntentPanel(){
  const active=intentActive(),us=own(),editable=active&&phase==="plan",u=us[0],selection=phase+":"+us.map(v=>v.id).sort().join(",");if(selection!==contextSelection){contextSelection=selection;contextIntent=null;intentPanel.advanced.open=false;$("intent-legacy-tools").open=false;$("intent-pace").value="move";$("intent-nav").checked=false;$("intent-intensity").value="attack";$("intent-pursuit").checked=!!state?.astra&&us.length>0&&us.every(v=>E.spec(v).horse&&!E.spec(v).range);$("intent-posture").value="hold";}
  $("orders").hidden=active&&phase==="deploy";intentPanel.advanced.hidden=active&&phase==="deploy";$("intent-options").hidden=!editable;
  if(!active){intentPanel.advanced.open=true;$("intent-legacy-tools").open=true;}else{const melee=us.some(v=>!E.spec(v).range),ranged=us.some(v=>E.spec(v).range);for(const [id,show] of [["intent-pace",contextIntent==="move"],["intent-nav",contextIntent==="move"],["intent-intensity",contextIntent==="attack"&&melee],["intent-pursuit",contextIntent==="attack"&&melee],["intent-posture",contextIntent==="hold"]])$(id).closest("label").hidden=!show;$("intent-options").querySelector("small").hidden=!(contextIntent==="attack"&&ranged);$("intent-options").hidden=!editable||(!contextIntent&&!ranged); }
  const fire=us.filter(v=>E.spec(v).range>0),allowed=fire.filter(v=>stageRule?.firePolicyVersion===1?stageRule.fireAllowed:fireAllowed(intentPrior(v))).length;
  $("intent-fire").hidden=!fire.length;$("intent-fire").textContent=allowed===0?"Стрельба запрещена":allowed===fire.length?"Стрельба разрешена":"Стрельба: смешанный режим";$("intent-fire").setAttribute("aria-pressed",String(allowed===0&&fire.length>0));
  for(const b of $("intent-legacy").children)b.classList.toggle("active",b.dataset.kind===mode);
  $("intent-square").hidden=!active||us.length!==1||!allowedForms(u?.type||"guard").includes("block");
  const output=$("intent-formation-size"),cv=$("intent-formation-view"),g=cv.getContext("2d");g.clearRect(0,0,cv.width,cv.height);
  if(!u||us.length!==1){output.textContent=us.length>1?"Выберите один полк для просмотра геометрии.":"Выберите полк.";return}
  const o=priorOrder(u),copy={...u,form:stageRule?.form||o.form||u.form,cols:stageRule?.cols||o.cols||u.cols,a:stageRule?.a??o.a??u.a},F=field(),dim=F.dims(copy),bodies=F.bodies(copy),scale=Math.min(2.4,85/Math.max(dim.w,dim.d)),x=cv.width/2,y=cv.height/2;
  g.save();g.translate(x,y);g.scale(scale,scale);
  for(const b of bodies){g.save();g.translate(b.x-u.x,b.y-u.y);g.rotate(b.a);g.fillStyle="#c3cbd0";g.strokeStyle="#354550";g.lineWidth=1/scale;g.fillRect(-b.geometry.d/2,-b.geometry.w/2,b.geometry.d,b.geometry.w);g.strokeRect(-b.geometry.d/2,-b.geometry.w/2,b.geometry.d,b.geometry.w);g.restore()}
  g.rotate(copy.a);g.strokeStyle="#843e3a";g.lineWidth=2/scale;g.beginPath();g.moveTo(dim.d/2,-dim.w/2);g.lineTo(dim.d/2,dim.w/2);g.stroke();g.restore();
  output.textContent=fmt(u.n)+" бойцов · фронт "+dim.w.toFixed(1)+" м · глубина "+dim.d.toFixed(1)+" м";
  if(!$("intent-square").hidden){const sq=squareFrontage(F,u);$("intent-square").textContent=sq.exact?"Квадратный блок":"Блок с близкими сторонами"}
 }
 function formationChange(){const choice=$("formation").value;if(!choice||own().some(u=>!allowedForms(u).includes(choice)))return;if(phase==="plan"&&!stageRule)checkpoint();for(const u of own()){let form=$("formation").value,cols=+$("width").value;if(phase==="deploy"){u.form=form;u.cols=cols}else if(stageRule){stageRule={...stageRule,form,cols};hint("Строй будет изменён на следующем этапе. Выберите приказ.")}else orders[u.id]={...u.order,stages:E.copy(u.program||[]),...orders[u.id],form,cols};}save();update()}
 $("formation").onchange=()=>{const f=E.forms[$("formation").value];if(f){$("width").value=f.cols;formationChange()}};$("width").onchange=formationChange;
 $("rotate").onclick=()=>{if(phase==="plan"&&!stageRule)checkpoint();for(const u of own()){if(phase==="deploy")u.a+=Math.PI/4;else if(stageRule)stageRule={...stageRule,a:(stageRule.a??u.a)+Math.PI/4};else orders[u.id]={...u.order,stages:E.copy(u.program||[]),...orders[u.id],a:(orders[u.id]?.a??u.a)+Math.PI/4}}save();update()};$("multi").onclick=()=>{independentMarch=false;multi=!multi;mode=null;update()};$("clear").onclick=()=>{independentMarch=false;mode=null;stageRule=null;selected.clear();update()};
 $("program").onclick=()=>{if(!own().length||phase!=="plan")return;let u=own()[0],o=orders[u.id]||{...u.order,stages:u.program||[]};
 let names={complete:"Маршрут завершён",time:"Прошло секунд",contact:"Контакт с врагом",clear:"Вышел из боя",morale:"Мораль ниже порога",enemyNear:"Враг ближе указанной дистанции",groupReady:"Группа достигла позиций (согласованный марш)",fatigue:"Усталость выше порога",allyWeak:"Соседний полк теряет строй",targetBroken:"Текущая цель сломлена",passage:"Проход свободен",gap:"В линии открылась брешь",isolated:"Связь с армией потеряна",formed:"Строй восстановлен"};
 let list=(o.stages||[]).map((s,i)=>"<li>"+(commands[s.kind]||s.kind)+" · "+names[s.when]+(["time","morale","enemyNear","fatigue","allyWeak","isolated","formed"].includes(s.when)?" "+s.seconds:"")+(s.form?" · "+E.forms[s.form]?.name:"")+" <button data-edit-stage="+i+">Изменить</button><button data-remove-stage="+i+">Удалить</button></li>").join("");
 let options=Object.entries(names).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join("");
 folioDialog('Этапы', `<h2>Этапы приказа</h2><div class="atlas-command-context"><span>${safeText(u.historicalName||u.name||E.types[u.type]?.name||"Выбранный полк")}</span><strong>Сейчас: ${safeText(commands[o.kind]||o.kind)}</strong></div>
 ${list?'<ol class="atlas-stage-list">'+list+'</ol>':'<p class="atlas-command-empty">После текущего приказа новых этапов пока нет.</p>'}
 <section class="atlas-command-segment"><h3>Следующий этап</h3><label>Когда выполнить<select id="condition">${options}</select></label><p id="group-arrival-notice" hidden role="status"></p><label id="threshold-row" hidden><span id="threshold-caption">Порог</span><input id="threshold" type="number" min="1" max="300" value="30"></label></section>
 <div class="atlas-command-actions"><button id="cancelStage" type="button">Отмена</button><button id="clearStages" type="button" ${list?"":"hidden"}>Удалить все этапы</button><button id="addStage" class="atlas-command-go" type="button">Выбрать приказ</button></div>
 <p class="atlas-command-note">После выбора условия редактор закроется: укажите следующий приказ и, если нужно, маршрут на карте.</p>`);

 let editing=null;const arrivalNotice=()=>{const k=$("condition").value,names={time:"Секунд",morale:"Мораль ниже, %",enemyNear:"Расстояние, м",fatigue:"Усталость выше, %",allyWeak:"Порог строя соседнего полка, %",isolated:"Изоляция, %",formed:"Строй восстановлен до, %"};$("group-arrival-notice").hidden=k!=="groupReady";$("group-arrival-notice").textContent=GROUP_ARRIVAL_NOTICE;$("threshold-row").hidden=!(k in names);$("threshold-caption").textContent=names[k]||"Порог"};$("condition").onchange=arrivalNotice;arrivalNotice();for(const b of $("dialogbody").querySelectorAll("[data-edit-stage]"))b.onclick=()=>{editing=+b.dataset.editStage;let s=o.stages[editing];$("condition").value=s.when||"complete";$("threshold").value=s.seconds||30;arrivalNotice();$("addStage").textContent="Перезаписать этап "+(editing+2)};for(const b of $("dialogbody").querySelectorAll("[data-remove-stage]"))b.onclick=()=>{checkpoint();let idx=+b.dataset.removeStage;for(const v of own()){let prior=orders[v.id]||{...v.order,stages:E.copy(v.program||[])};let stages=[...(prior.stages||[])];stages.splice(idx,1);orders[v.id]={...prior,stages}}save();update();$("program").click()};$("addStage").onclick=event=>{if($("condition").value==="groupReady"&&own().length<2){audioCue('refusal','group:selection');hint("Для общего рубежа выберите несколько полков.");$("dialog").close();return}let rule={when:$("condition").value,seconds:+$("threshold").value,...(editing!==null?{editIndex:editing}: {})},issue=checkGroupArrival(rule);if(issue){audioCue('refusal','group:'+issue);$("group-arrival-notice").hidden=false;$("group-arrival-notice").textContent=issue;return}stageRule=rule;$("dialog").close();hint(rule.when==="groupReady"?"Общее прибытие: исходный маршрут станет согласованным. Выберите следующий приказ.":"Выберите приказ, маршрут и при необходимости новый строй — они добавятся к плану.");update();if(approvedA&&atlasOrders.getAttribute("aria-expanded")==="true"){atlasPage("commands");if(event.detail===0)$("orders").querySelector("button:not(:disabled)")?.focus()}};
 $("clearStages").onclick=()=>{checkpoint();for(const v of own())orders[v.id]={...(orders[v.id]||v.order),stages:[]};stageRule=null;save();$("dialog").close();update()};$("cancelStage").onclick=()=>{stageRule=null;$("dialog").close();update()}};
 $("sheet").onclick=()=>{sheetOpen=!sheetOpen;update()};$("undo").onclick=()=>restorePlan(undoStack,redoStack);$("redo").onclick=()=>restorePlan(redoStack,undoStack);let roundWorker=null,jobId=0;
 const quietControl=document.createElement("button");
 quietControl.id="continue-quiet";quietControl.type="button";quietControl.hidden=true;
 if(approvedA)$("undo").after(quietControl);else $("continue-plan").after(quietControl);
 let quietRounds=0,quietTimer=0;
 let autoStart=0;
 function stopQuiet(){
  quietRounds=0;clearTimeout(quietTimer);quietTimer=0;
 }
 const canContinue=()=>!inFootTraining()&&phase==="plan"&&state?.custom&&!observer&&!play&&!Object.keys(orders).length&&!mode&&!draft;
 const quietScope=()=>!!((state?.objective?.scoring||["assault","crossing"].includes(state?.objective?.mission))&&autoBudget(state)&&!studySession&&!state.custom?.campaign&&!state.commandHierarchy&&!state.enemyHierarchy&&!state.lab&&!netUI?.isOpen()&&!stageRule);
 window.render_game_to_text=()=>JSON.stringify({phase,round:state?.round,time:state?.time,auto:quietRounds,result:state?.result,objective:state?.objective,blue:$("blue").textContent,red:$("red").textContent});
 function syncQuietControl(){
  quietControl.hidden=!quietRounds&&!(canContinue()&&quietScope()&&!undoStack.length&&!redoStack.length&&!savingRound);
  quietControl.textContent=quietRounds?"Стоп":"Авто";
  quietControl.title=quietRounds?"Остановиться после текущего раунда":"Авто · продолжать до события без новых приказов";
  quietControl.setAttribute("aria-label",quietControl.title);
 }
 quietControl.onclick=()=>{
  if(quietRounds){stopQuiet();hint("Авто отключено. Текущий раунд завершится.");update();return}
  if(canContinue()&&quietScope()&&!savingRound&&!undoStack.length&&!redoStack.length){
   const check=watchQuietRound(state,E.forState(state));
   check.observe(state);
   if(check.event()){hint(describeStop(check.event())+" · для одного хода нажмите +30 с");return}
   autoStart=state.round;quietRounds=autoBudget(state);commitRound();
  }
 };
 $("battle").addEventListener("click",event=>{
  if(quietRounds&&event.target.closest("#atlas-battle-menu,#atlas-tools,#menu,#log,#sheet")){
   stopQuiet();syncQuietControl();
  }
 },true);
 document.addEventListener("visibilitychange",()=>{if(document.hidden&&quietRounds){stopQuiet();syncQuietControl()}});
 function quietAtEnd(){
  if(!quietRounds||phase!=="play")return;
  quietTimer=setTimeout(()=>{
   quietTimer=0;
   if(!quietRounds||phase!=="play"||playing||!play||frame!==play.frames.length-1)return;
   if(document.hidden||$("dialog").open||$("field-book")?.open){stopQuiet();update();return}
   finish(true);
  },300);
 }
 function startPlayback(record,replay=false,options={}){
 if(phase==="compute"||play)return;
 const quiet=!replay&&quietRounds>0;
 const previous=phase;
 if(replay&&(inlinePlayback||options.episode)){
  replayReturn={phase,episode:options.episode,view:{...view},seek:options.seek??0,max:+$("scrub").max,focusScrub:document.activeElement===$("scrub")};
  atlasOrders.setAttribute("aria-expanded","false");
  if(inFootTraining()&&footReplays.has(record)){openPlayback(footReplays.get(record),true,options);return;}
  if(cachedReplay?.record===record){
   openPlayback(cachedReplay.result,true,options);
   return;
  }
 }
 let id=++jobId,started=performance.now(),finished=false;
 phase="compute";playing=false;
 hint(replay?"Открывается запись раунда…":quiet?"Авто · ход "+state.round+" · до события":"Приказы зафиксированы. Рассчитывается бой…");
 update();
 const clean=()=>{if(roundWorker){roundWorker.terminate();roundWorker=null}};
 const ready=(result,computeMs,profile)=>{if(finished||id!==jobId)return;finished=true;
 if(record.before.astra&&roundWorker&&!$("battle").hidden){parkAstra(roundWorker);roundWorker=null}
 clean();performance.measure("banners:round",{start:started,end:performance.now()});if(Number.isFinite(computeMs))performance.measure("banners:simulation",{start:Math.max(0,performance.now()-computeMs),end:performance.now()});if(profile)for(let [name,ms] of Object.entries(profile))if(Number.isFinite(ms))performance.measure("banners:"+name,{start:0,duration:ms});if(Number.isFinite(computeMs))performance.measure("banners:workerOverhead",{start:0,duration:Math.max(0,performance.now()-started-computeMs)});if(inlinePlayback)cachedReplay={record,result};openPlayback(result,replay,options)};
 const fail=(reason)=>{if(finished||id!==jobId)return;finished=true;clean();stopQuiet();if(!replay&&history.at(-1)===record)history.pop();phase=previous;replayReturn=null;if(!replay)audioCue('refusal','worker:'+jobId);hint(record.before.astra?"Astra · ошибка расчёта. Приказы сохранены. "+(reason||"Worker"):inFootTraining()?"Экспериментальный движок: расчёт не выполнен ("+(reason||"сбой Worker")+"). Обычный движок не запускался.":"Не удалось рассчитать раунд. Приказы сохранены, попробуйте снова.");update()};
 const fallback=()=>{clean();setTimeout(()=>{if(finished||id!==jobId)return;try{let t=performance.now(),profile={clock:()=>performance.now()},result=E.resolve(record.before,record.orders,record.observer,profile,quiet);delete profile.clock;ready(result,performance.now()-t,profile)}catch{fail()}},0)};

 if(record.before.astra){
  try{
   roundWorker=standbyAstra??new Worker('./astra/worker.js',{type:'module'});standbyAstra=null;
   roundWorker.onmessage=({data})=>{
    if(data.id!==id)return;
    if(data.error){fail(data.error);return}
    ready(data.result,data.computeMs,data.profile);
   };
   roundWorker.onerror=e=>{e.preventDefault();fail(e.message)};
   const worker=roundWorker,packet={id,before:record.before,orders:record.orders,observer:record.observer,quiet};
   // The saved profile, not the current URL, determines a replay.
   if(record.before.astraEngineProfile===ALDER_ENGINE_PROFILE){
    ensureAlderPhysical(record.before).then(snapshot=>{
     if(finished||id!==jobId||roundWorker!==worker)return;
     if(!snapshot)throw Error("Approved Alder physical snapshot unavailable");
     worker.postMessage({...packet,physicalSnapshot:snapshot});
    }).catch(error=>{if(!finished&&id===jobId)fail(error.message)});
   }else worker.postMessage(packet);
  }catch(error){fail(error.message)}
  return;
 }
 if(inFootTraining()){
  if(replay||record.before.result||!(record.before.round===1||footCheckpoint)){fail('раунд недоступен');return;}
  try {
   roundWorker=new Worker('./fighter-beta/pilot-round-worker.mjs',{type:'module'});
   const expire=setTimeout(()=>fail('истекло время расчёта'),40000);
   roundWorker.onmessage=async({data:d})=>{
    if(d?.id!==id)return;
    if(!d.round?.authority){clearTimeout(expire);fail(d.round?.code||d.error);return;}
    try {
     const result=toNativePlayback(record.before,d.round);const b=await footBank;
     if(finished||id!==jobId)return;
     if(b.error)throw b.error;
     result.pilot.approvedArt=b.renderer.pilotArtProjection(result.pilot.trace,b.banks);
     footReplays.set(record,result);ready(result,d.computeMs);
    }catch(e){fail(e.message);}finally{clearTimeout(expire);}
   };
   roundWorker.onerror=e=>{e.preventDefault();clearTimeout(expire);fail(e.message);};
   roundWorker.postMessage({id,packet:{before:record.before,orders:record.orders,observer:record.observer,quiet:false},optIn:true,enableContinuation:true,continuation:footCheckpoint,approvedArt:true});
  }catch(e){fail(e.message);}
  return;
 }
 try{roundWorker=new Worker("./battle-worker.js",{type:"module"});roundWorker.onmessage=e=>{if(e.data?.id!==id)return;if(e.data.error)fallback();else ready(e.data.result,e.data.computeMs,e.data.profile)};roundWorker.onerror=e=>{e.preventDefault();fallback()};roundWorker.postMessage({id,before:record.before,orders:record.orders,observer:record.observer,quiet})}catch{fallback()}}

 function openPlayback(result,replay,{seek=0,autoplay=true,episode=null}={}){
  if(episode)seek=episodeFrame(result.frames,episode);
  play=result;frame=clamp(seek,0,result.frames.length-1);
  playing=autoplay;acc=0;phase=replay?"replay":"play";
  if(quietRounds&&!replay&&result.quietRound!=="quiet"){
   const event=result.quietEvent??{reason:"unknown",seconds:0};
   result.autoNotice=describeStop(event);
   // Frames can end early. Choose by simulation time, not array index.
   const from=result.frames[0].time+event.seconds-4;
   frame=Math.max(0,result.frames.findLastIndex(f=>f.time<=from));
   stopQuiet();
   hint(result.autoNotice);
  }else if(quietRounds&&!replay)hint("Авто · ход "+state.round+" · без событий");
  else if(approvedA||research?.hudUpdate)hint("");
  update();
  if(episode){
   const u=result.frames[frame].units.find(v=>v.side===0&&v.id===episode.u.id);
   if(u)focusRegiment(u,3.2);
   hint("Ход "+episode.round+" · полк №"+(episode.u.id%100+1)+" · после повтора откроется отчёт");
  }
  if(quietRounds&&!replay&&result.quietRound==="quiet"){
   quietTimer=setTimeout(()=>{
    if(quietRounds&&play===result&&playing&&!document.hidden&&!$("dialog").open&&!$("field-book")?.open)finish(true);
   },400);
  }
  if(replayReturn?.focusScrub&&document.activeElement===document.body)$("scrub").focus({preventScroll:true});
 }

 function audioCue(id,key){
  if(!audioPilotEligible||!state?.custom||state.custom.campaign||state.commandHierarchy||observer||studySession||netUI?.isOpen())return;
  if(id==="field-select"&&!["deploy","plan"].includes(phase))return;
  if(id==="field-order"&&phase!=="compute")return;
  if(id==="operation-result"&&phase!=="result")return;
  if(id==="refusal"&&!["deploy","plan"].includes(phase))return;
  try{research?.audioCue?.(id,key)}catch{}
 }
 function showFootReport(){
  const report=footReport;
  if(!report)return;
  folioDialog('Сражение', '<section id="foot-training-report"><h2>'+ (state.result?'Сражение завершено':'Раунд завершён') +'</h2><p>В строю: '+report.total.join(' / ')+' · Стрел: '+report.arrowsFired+' · Болтов: '+(report.boltsFired??0)+'</p><button id="foot-training-replay" type="button">Повтор раунда</button><button id="foot-training-exit" type="button">В главное меню</button></section>');
  $('foot-training-replay').onclick=()=>{$('dialog').close();startPlayback(history.at(-1),true);};
  $('foot-training-exit').onclick=()=>{$('dialog').close();leaveBattle(false);};
 }
 function commitRound(){if(savingRound)return;if(inFootTraining()&&state.result){showFootReport();return;}independentMarch=false;confirmAt=0;let rec={before:E.snapshot(state),orders:E.copy(orders),observer};history.push(rec);startPlayback(rec);if(phase==='compute')audioCue('field-order',battleId+':'+branchId+':'+state.round+':'+jobId);mode=null;stageRule=null;selected.clear()}
 $("continue-plan").onclick=()=>{if(canContinue())commitRound()};
 $("confirm").onclick=()=>{if(inFootTraining()&&state.result){showFootReport();return;}if(phase==="result"){report();return}if(phase==="deploy"){const ownUnits=state.units.filter(u=>u.side===0);if(ownUnits.some((u,i)=>ownUnits.slice(i+1).some(v=>E.overlap(u,v)))){audioCue('refusal','deploy:overlap');hint("Полки пересекаются. Разведите их перед началом.");return}phase="plan";hint(state.objective?.scoring?(state.objective.scoring==="strength"?
   "Разгром · к концу боя нужен перевес в 8 п. п. по доле бойцов в строю.":
   "Победа · перевес в 8 п. п. по боеспособности и 3 п. п. по доле бойцов в строю."):approvedA?"":"Полки → выберите войска. Приказ + маршрут → черновик. Подтвердите раунд: обе армии действуют 30 секунд.");save();update();return}if(phase!=="plan")return;if(confirmAt<Date.now()){confirmAt=Date.now()+3000;hint("Подтвердите ещё раз: приказы будут зафиксированы.");update();setTimeout(()=>{if(confirmAt<Date.now())update()},3100);return}commitRound()};
 async function finish(automatic=false){
  if(!play)return;
  if(phase==="replay"&&replayReturn){
   const episode=replayReturn.episode;
   phase=replayReturn.phase;view=replayReturn.view;replayReturn=null;
   play=null;playing=false;frame=0;acc=0;
   stopQuiet();update();
   if(episode){report(episode.index);return;}
   $("scrub").focus({preventScroll:true});
   return;
  }
  if(inFootTraining()&&phase==='play'&&play.pilot){
   footReport=play.pilot.report;footCheckpoint=play.pilot.continuation;
   state={...play.state,round:play.state.result?play.state.round:play.state.round+1};orders={};undoStack=[];redoStack=[];
   play=null;playing=false;frame=0;acc=0;phase=state.result?'result':'plan';stopQuiet();update();
   if(state.result)showFootReport();return;
  }
  const first=automatic&&quietRounds>0&&phase==="play",assessment=play.quietRound,autoNotice=phase==="play"&&play.autoNotice;
  let resultCue=null,stored=false;
  if(phase==="play"){
   state=play.state;orders={};undoStack=[];redoStack=[];phase=state.result?"result":"plan";
   if(state.result)hint("Сражение завершено. Откройте отчёт.");
   else hint(captureNotice(state)||"Раунд завершён. Итог раунда → причины и полки. Приказы сохраняются; изменяйте только то, что требует решения.");
   const capturedBattle=battleId,pendingSave=save();
   if(pendingSave instanceof Promise){savingRound=true;play=null;playing=false;frame=0;update()}
   stored=await pendingSave;savingRound=false;
   if(battleId!==capturedBattle)return;
   if(state.result&&stored)resultCue=battleId+':'+branchId+':'+state.round;
  }else phase=state.result?"result":"plan";
  play=null;playing=false;frame=0;
  if(first&&quietRounds>1&&assessment==="quiet"&&stored&&canContinue()&&quietScope()&&!document.hidden&&!$("dialog").open&&!$("field-book")?.open){
   quietRounds--;commitRound();return;
  }

  stopQuiet();
  if(autoNotice&&stored&&phase==="plan"){
   const reset=state.missionProgress?.reset;
   const detail=reset&&reset.time>(history.at(-1)?.before.time??0)?captureNotice(state):autoNotice;
   hint(detail+" · ходов "+(state.round-autoStart));
  }
  update();if(resultCue)audioCue('operation-result',resultCue);if(state.result){archiveBattle();report()}}
 function latestReplay(){
  return !studySession&&(phase==="plan"||phase==="result")?history.at(-1):null;
 }
 function syncPlaybackControls(){
  const panel=$("playback"),pause=$("pause"),scrub=$("scrub");
  const label=playing?"Пауза":approvedA?"Пуск":"Играть";
  const playMax=play?play.frames.length-1:0;
  if(!inlinePlayback){
   panel.hidden=!play;pause.textContent=label;scrub.max=playMax;scrub.value=frame;
   if(play)scrub.setAttribute("aria-valuetext",fmt(play.frames[frame].time-play.frames[0].time)+" с");
   return;
  }
  const record=latestReplay(),past=phase==="replay",available=!!play||!!record;
  const end=record?(cachedReplay?.record===record?cachedReplay.result.frames.length-1:Math.ceil(state.time-record.before.time)):0;
  panel.dataset.view=past?"past":play?"run":"live";
  const elapsed=play?play.frames[frame].time-play.frames[0].time:record?state.time-record.before.time:0;
  const seconds=fmt(elapsed)+" с";
  inlinePlayback.textContent=available?seconds:"—";
  pause.querySelector(".replay-name").textContent=label;
  pause.setAttribute("aria-label",label);pause.title=label;pause.toggleAttribute("data-playing",playing);
  for(const control of [pause,scrub,$("speed")])control.disabled=!available;
  scrub.max=play?playMax:replayReturn?.max??end;scrub.value=play?frame:available?end:0;
  scrub.setAttribute("aria-valuetext",available?seconds:"Нет записи");
  const skip=$("skip"),skipLabel="К концу";
  skip.disabled=!play;skip.setAttribute("aria-label",skipLabel);skip.title=skipLabel;
  $("atlas-orders").disabled=past||phase==="compute";
  $("atlas-management").disabled=past||phase==="compute";
 }
 $("pause").onclick=()=>{
  stopQuiet();
  if(!play){const record=latestReplay();if(inlinePlayback&&record)startPlayback(record,true);return}
  if(!playing&&frame===play.frames.length-1){frame=0;acc=0}
  playing=!playing;update();
 };
 $("scrub").oninput=()=>{
  const seek=+$("scrub").value;stopQuiet();
  if(!play){const record=latestReplay();if(inlinePlayback&&record)startPlayback(record,true,{seek,autoplay:false});return}
  playing=false;frame=seek;acc=0;update();
 };
 $("skip").onclick=()=>{
  if(play){stopQuiet();finish()}
 };
 $("replay").onclick=()=>{if(history.length)startPlayback(history.at(-1),true)};$("branch").onclick=()=>{
 const active=()=>({name:branchName,id:branchId,parent:branchParent,fork:branchFork,note:branchNote,state,orders,history,observer,phase:state.result?"result":"plan"}),current=active(),all=[current,...branches];
 if(!history.length&&!branches.length)return;
 const lineage=all.map(t=>"<li>"+safeText(t.name)+(t.parent?" ← "+safeText(all.find(p=>p.id===t.parent)?.name||"Удалённая линия")+" · ход "+t.fork:" · корень")+(t.note?"<br><small>"+safeText(t.note)+"</small>":"")+"</li>").join("");const metric=all.map((t,i)=>{let m=timelineMetrics(E,t);return "<tr><td>"+(i===0?"● ":"")+safeText(m.name)+"</td><td>"+m.round+"</td><td>"+Math.round(m.time)+"</td><td>"+(state.commandHierarchy&&!t.state.result?"—":fmt(m.power[0]*100)+"%")+"</td><td>"+(state.fog&&!observer?"—":fmt(m.power[1]*100)+"%")+"</td><td>"+(state.commandHierarchy&&!t.state.result?"—":fmt(m.loss[0]))+"</td><td>"+({win:"Победа",loss:"Поражение",draw:"Ничья"}[m.result]||"В процессе")+"</td></tr>"}).join("");
 folioDialog('Линии боя', "<h2>Альтернативные линии</h2><p>Сравнение сохранённых состояний. Исходная линия остаётся доступна.</p><ul>"+lineage+"</ul><button id='branch-active-export'>Экспорт активной линии</button><table><thead><tr><th>Линия</th><th>Ход</th><th>Сек.</th><th>Свои</th><th>Враг</th><th>Потери</th><th>Исход</th></tr></thead><tbody>"+metric+"</tbody></table>"+(history.length?"<label>Название <input id='branch-label' maxlength='60' placeholder='Новый замысел'></label><label>Описание <input id='branch-note' maxlength='160' placeholder='Что изменено?'></label><label>Начало раунда <select id='branch-round'>"+history.map((r,i)=>"<option value='"+i+"' "+(i===history.length-1?"selected":"")+">"+r.before.round+"</option>").join("")+"</select></label><button id='yesBranch'>Создать ветвь</button>":"")+(branches.length?"<label>Сохранённая линия <select id='branch-saved'>"+branches.map((t,i)=>"<option value='"+i+"'>"+safeText(t.name)+"</option>").join("")+"</select></label><button id='branch-compare'>Сопоставить карты</button><button id='branch-switch'>Переключиться</button><button id='branch-export'>Экспорт линии</button><button id='branch-delete'>Удалить линию</button>":""));
 let branchSaving=false;
 async function apply(next,archive){
  if(branchSaving)return;
  branchSaving=true;const capturedBattle=battleId;
  try{
   if(!await persistBattle(makeSave(next,archive))){hint("Недостаточно места для сохранения обеих линий. Ветка не изменена.");return}
   if(battleId!==capturedBattle)return;
   state=next.state;orders=next.orders;history=next.history;observer=next.observer;phase=next.phase;
   branchName=next.name;branchId=next.id||"root";branchParent=next.parent??null;branchFork=next.fork??null;branchNote=next.note||"";branches=archive;
   undoStack=[];redoStack=[];selected.clear();mode=null;stageRule=null;confirmAt=0;$("dialog").close();hint("Активная линия: "+branchName);update();if(state.result)archiveBattle();
  }finally{branchSaving=false}
 }
 $("branch-active-export").onclick=()=>downloadLine(current);if($("yesBranch"))$("yesBranch").onclick=()=>{let i=+$("branch-round").value,next=forkTimeline(E,current,i,$("branch-label").value.trim()||"Ветка "+(branches.length+2));Object.assign(next,{id:globalThis.crypto?.randomUUID?.()||"branch-"+Date.now(),parent:branchId,fork:history[i].before.round,note:$("branch-note").value.trim()});apply(next,[...branches,current])};
 if($("branch-delete"))$("branch-delete").onclick=async()=>{let i=+$("branch-saved").value;if(branchSaving||!window.confirm("Удалить выбранную сохранённую линию?"))return;
  branchSaving=true;const remaining=branches.filter((_,j)=>j!==i);
  try{if(await persistBattle(makeSave(null,remaining)))branches=remaining;$("branch").click()}finally{branchSaving=false}
 };
 if($("branch-export"))$("branch-export").onclick=()=>{let t=branches[+$("branch-saved").value];if(t)downloadLine(t)}
 if($("branch-compare"))$("branch-compare").onclick=()=>{let target=branches[+$("branch-saved").value];if(!target)return;if(!observer&&((current.state.fog||target.state.fog||current.state.commandHierarchy||target.state.commandHierarchy)&&!(current.state.result&&target.state.result))){hint("Скрытые данные доступны только после завершения обеих линий.");return}let comparison=compareTimelines(current,target);if(!comparison.rows.length){hint("Нет общих сохранённых моментов.");return}folioDialog("Развилка","<h2>Синхронные карты</h2><p>Первое различие приказов: "+(comparison.firstOrder??"—")+" с · первое различие состояния: "+(comparison.firstState??"—")+" с.</p><p>Показаны сохранённые границы раундов. Между ними интерполяции нет.</p><div class='branch-compare-grid'><section><h3>"+safeText(current.name)+"</h3><canvas id='branch-map-a' width='560' height='360'></canvas><p id='branch-metric-a'></p></section><section><h3>"+safeText(target.name)+"</h3><canvas id='branch-map-b' width='560' height='360'></canvas><p id='branch-metric-b'></p></section></div><label>Общий момент <input id='branch-time' type='range' min='0' max='"+(comparison.rows.length-1)+"' value='"+(comparison.rows.length-1)+"'></label><p id='branch-difference'></p><button id='branch-back'>К дереву линий</button>");let redraw=()=>{let r=comparison.rows[+$("branch-time").value];for(let [key,s] of [["a",r.a],["b",r.b]]){paintTimeline(E,$("branch-map-"+key),s,colors);let m=timelineMetrics(E,{state:s});$("branch-metric-"+key).textContent="Боеспособность "+fmt(m.power[0]*100)+" / "+fmt(m.power[1]*100)+"% · потери "+fmt(m.loss[0])+" / "+fmt(m.loss[1])}$("branch-difference").textContent=r.time+" с · изменённых полков "+r.changed+" · макс. расхождение позиции "+fmt(r.displacement)+" м · различий приказов "+r.orders.length};$("branch-time").oninput=redraw;$("branch-back").onclick=()=>$("branch").click();redraw()};
 if($("branch-switch"))$("branch-switch").onclick=()=>{let i=+$("branch-saved").value;apply(branches[i],[...branches.filter((_,j)=>j!==i),current])};
 };
 function downloadLine(t){if(t.state.commandHierarchy&&!t.state.result){hint("Полный повтор доступен после окончания сражения.");return}let payload={schema:1,kind:"banners-timeline",terrain:t.state.terrain,timeline:packTimeline(t)};let url=URL.createObjectURL(new Blob([JSON.stringify(payload)],{type:"application/json"})),el=document.createElement("a");el.href=url;el.download="banners-timeline.json";el.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 function folioDialog(kind,html){dialog(html,kind)}
 function dialog(html,folio=""){
  const sheet=$("dialog"),body=$("dialogbody"),close=$("close");
  prepareReview(sheet,folio);
  const support=folio==="Помощь"||folio==="Настройки"&&html.includes("support-sheet");
  const commandFolio=folio==="Этапы"||folio==="Штаб";
  if(support)sheet.dataset.support=folio;else delete sheet.dataset.support;
  if(support||commandFolio){close.innerHTML=supportGlyph("i-atlas-close");close.setAttribute("aria-label","Закрыть: "+folio);}
  if(folio)sheet.dataset.folio=folio;else delete sheet.dataset.folio;
  body.innerHTML=html;
  if(body.firstElementChild?.classList.contains("history-folio")){
   close.innerHTML='<svg class="history-dialog-close" viewBox="0 0 24 24" aria-hidden="true"><use href="#history-close-mark"/></svg>';
   close.setAttribute("aria-label","Закрыть");
  }
  if(folio){
   const heading=body.querySelector("h2");
   if(heading){heading.id||="folio-dialog-title";sheet.setAttribute("aria-labelledby",heading.id)}
   else sheet.removeAttribute("aria-labelledby");
   const rail=document.createElement("span");rail.className="folio-index folio-dialog-index";
   const pip=document.createElement("i");pip.setAttribute("aria-hidden","true");rail.append(pip,folio);body.prepend(rail);
  }else sheet.removeAttribute("aria-labelledby");
  if(sheet.dataset.review&&sheet.dataset.review!=="report")organizeReview(body,sheet.dataset.review);
  if(sheet.dataset.review){const h=body.querySelector("h2");if(h)h.tabIndex=-1;}
  if(!sheet.open)sheet.showModal();
  if(sheet.dataset.review){body.querySelector("h2")?.focus({preventScroll:true});body.scrollTop=0;}
 }
 $("close").onclick=()=>$("dialog").close();
 function minds(){let s=screen(),available=observer||!!state.result;if(!available)return;let rows=history.map(r=>r.before.aiIntent);rows.push(s.aiIntent);let byRound=new Map();for(let intents of rows){if(!intents)continue;let n=Object.values(intents).find(q=>q?.alternatives)?.round;if(n)byRound.set(n,{round:n,intents})}let entries=[...byRound.values()].sort((a,b)=>a.round-b.round);folioDialog('Разведка', `<h2>Штабная хроника</h2><p>Как командование оценивало варианты перед раундом.</p><select id="mindRound">${entries.map((r,i)=>`<option value="${i}">Ход ${r.round}</option>`).join("")}</select><div id="mindDetail"></div>`);let show=()=>{let q=entries[+$("mindRound").value];$("mindDetail").innerHTML=q?Object.entries(q.intents).filter(([side,v])=>v?.alternatives).map(([side,v])=>reviewCommand(side,v)).join(""):"Нет решений нового планировщика."};$("mindRound").onchange=show;if(entries.length)$("mindRound").value=entries.length-1;show()}
 $("minds").onclick=minds;
 $("command-board").onclick=()=>{let h=state.commandHierarchy;if(!h)return;let groups=commandNodes(state),labels={sent:"В пути",received:"Получен",executing:"Исполняется",complete:"Завершён",failed:"Сорван",superseded:"Заменён"};folioDialog('Командование', '<h2>'+safeText(organizations[h.org].name)+'</h2><p>'+safeText(organizations[h.org].level)+' · Выберите уровень вмешательства. Удалённые полки получают распоряжения через командиров.</p><label>Уровень / соединение <select id="command-group">'+groups.map(g=>'<option value="'+g.id+'">'+safeText("— ".repeat(g.level||0)+g.name)+' · '+g.ids.length+'</option>').join("")+'</select></label><div id="command-tree" class="command-tree"></div><div id="command-detail"></div><button id="command-select">Выбрать наблюдаемые полки на карте</button><label>Задача <select id="command-task"><option value="advance">Наступать</option><option value="hold">Занять рубеж</option><option value="reserve">Сохранить резерв</option><option value="withdraw">Организовать отход</option></select></label><label>Самостоятельность <select id="command-autonomy"><option value="bounded">Ограниченная инициатива</option><option value="strict">Строго по намерению</option></select></label><label>Построение <select id="command-form"><option value="">Сохранить</option><option value="line">Линия</option><option value="spears">Копья</option><option value="shield">Щиты</option><option value="loose">Рассыпной</option><option value="block">Колонна</option></select></label><div class="command-timing"><label>Начать не ранее, с <input id="command-wait" type="number" min="0" max="180" value="0"></label><label>Актуальность, с <input id="command-expiry" type="number" min="30" max="900" value="300"></label></div><button id="command-target" class="primary">Указать район на карте →</button><button id="command-cancel">Отменить черновик</button><button id="command-recall">Отправить отмену</button><button id="command-organize">Организация войска</button>');
 if(commandFocus&&groups.some(g=>g.id===commandFocus))$("command-group").value=commandFocus;else if(h.schema===2&&groups.some(g=>g.level===1))$("command-group").value=groups.find(g=>g.level===1).id;
 const group=()=>groups.find(g=>g.id===$("command-group").value);
 const show=()=>{let g=group();commandFocus=g.id;let q=knownPacket(state,g),r=knownGroup(state,g),draft=(orders.__historical||[]).find(v=>v.group===g.id);$("command-detail").textContent=(draft?"Замысел подготовлен, не отправлен. ":"")+(q?"Последний приказ: "+(labels[q.status]||q.status)+(q.status==="sent"?" · оценка доставки "+Math.max(0,Math.ceil((q.due??state.time)-state.time))+" с (не подтверждение)":"")+". ":"Нет отправленного приказа. ")+(r?"Донесение с "+Math.round(r.time)+" с · возраст "+Math.round(state.time-r.time)+" с: "+r.units+" полков, мораль "+Math.round(r.morale)+"%"+(r.leader!==null&&r.leader!==undefined?" · командир полка №"+(r.leader%100+1):"")+". ":"Донесение ещё не получено.")+" Инициатива "+Math.round(g.traits.initiative*100)+"%, дисциплина "+Math.round(g.traits.discipline*100)+"%.";
 let parent=groups.find(n=>n.id===g.parent),kids=groups.filter(n=>n.parent===g.id);$("command-tree").replaceChildren();for(let n of [parent,g,...kids].filter(Boolean)){let btn=document.createElement("button");btn.textContent=(n===parent?"↑ ":n===g?"▸ ":"  ")+n.name+" · "+n.ids.length;btn.disabled=n===g;btn.onclick=()=>{$("command-group").value=n.id;show()};$("command-tree").append(btn)}if(draft){$("command-task").value=draft.task==="cancel"?"hold":draft.task;$("command-autonomy").value=draft.autonomy;$("command-form").value=draft.form||"";$("command-wait").value=draft.wait||0;$("command-expiry").value=draft.validFor||300}};
 $("command-group").onchange=show;show();$("command-select").onclick=()=>{selected=new Set(group().ids);sheetOpen=true;$("dialog").close();update()};$("command-target").disabled=phase!=="plan";$("command-target").onclick=()=>{commandDraft={group:group().id,task:$("command-task").value,autonomy:$("command-autonomy").value,form:$("command-form").value,wait:+$("command-wait").value,validFor:+$("command-expiry").value};mode="historical-command";commandFocus=group().id;selected.clear();sheetOpen=false;$("dialog").close();update();hint("Укажите центр района исполнения на карте.")};$("command-cancel").onclick=()=>{checkpoint();orders.__historical=(orders.__historical||[]).filter(q=>q.group!==group().id);save();show();update()};$("command-recall").disabled=phase!=="plan"||h.schema!==2;$("command-recall").onclick=()=>{let g=group(),p=knownGroup(state,g)||{x:field().W/2,y:field().H/2};checkpoint();orders.__historical=[...(orders.__historical||[]).filter(q=>q.group!==g.id),{group:g.id,task:"cancel",anchor:{x:p.x,y:p.y},autonomy:"strict"}];save();show();update()};$("command-organize").disabled=state.time!==0||h.schema!==2;
 $("command-organize").onclick=()=>{let g=h.groups.find(v=>v.id===group().id)||h.groups.find(v=>v.ids.some(id=>group().ids.includes(id)))||h.groups[0];folioDialog('Командование', '<h2>Организация войска</h2><p>До начала боя · '+safeText(g.name)+'</p><label>Полк <select id="org-unit">'+g.ids.map(id=>'<option value="'+id+'">'+id+' · '+safeText(state.units.find(u=>u.id===id)?.historicalName||"Полк")+'</option>').join("")+'</select></label><button id="org-leader">Назначить командиром</button><label>Перевести в <select id="org-dest">'+h.groups.filter(v=>v.id!==g.id).map(v=>'<option value="'+v.id+'">'+safeText(v.name)+'</option>').join("")+'</select></label><button id="org-transfer">Перевести полк</button><label>Название нового соединения <input id="org-name" maxlength="45"></label><button id="org-create">Создать из выбранных полков</button><p id="org-status" role="status"></p><button id="org-back">К дереву</button>');const apply=change=>{if(editOrganization(E,state,{group:g.id,...change})){orders={};save();update();$("command-board").click()}else $("org-status").textContent="Невозможно: проверьте состав и выбранные полки."};$("org-leader").onclick=()=>apply({kind:"leader",id:+$("org-unit").value});$("org-transfer").onclick=()=>apply({kind:"transfer",id:+$("org-unit").value,to:$("org-dest").value});$("org-create").onclick=()=>apply({kind:"create",name:$("org-name").value,ids:[...selected].filter(id=>state.units.some(u=>u.id===id&&u.side===0)).concat(+$("org-unit").value)});$("org-back").onclick=()=>$("command-board").click()}
 };
 $("staff").onclick=()=>{let units=own();if(!units.length||phase!=="plan")return;folioDialog('Штаб', `<h2>Поручение штабу</h2><div class="atlas-command-context"><span>Выбрано полков</span><strong>${units.length}</strong></div><section class="atlas-command-segment"><h3>Задача</h3><label class="atlas-command-field"><span>Что поручить</span><select id="staffTask"><option value="hold">Удерживать участок</option><option value="follow">Следовать за линией</option><option value="reserve">Сохранить резерв</option><option value="cover">Прикрыть отход</option><option value="support">Поддержать участок</option></select></label></section><div class="atlas-command-actions"><button id="staffCancel" type="button">Отмена</button><button class="atlas-command-go" id="staffApply" type="button">Указать участок на карте</button></div><p class="atlas-command-note">Поручение появится только после выбора участка на карте.</p>`);$("staffCancel").onclick=()=>$("dialog").close();$("staffApply").onclick=()=>{mode="staff:"+$("staffTask").value;$("dialog").close();hint("Укажите позицию для штаба.");update()}};
 function firstCommand(){
  const inBattle=!$("battle").hidden;
  const chapters=[
   ["i-form","Расставьте полки","Выберите знамя или откройте «Полки». Укажите место в своей зоне правой кнопкой мыши или касанием. Широкий фронт занимает больше места; колонна легче проходит узкие участки."],
   ["i-move","Отдайте первый приказ","Выберите приказ и укажите путь или видимую цель. Пунктир показывает только подготовленный приказ. Подтвердите его дважды: обе стороны выполнят приказы одновременно в течение 30 игровых секунд."],
   ["i-group","Проведите несколько полков","Согласованный марш ждёт медленные отряды. Раздельный марш даёт коннице вырваться вперёд, но растягивает фронт. «Этапы приказа» задают новое действие по условию, например после прибытия. Не путайте отход с бегством."],
   ["i-stages","Откройте итог раунда","Сверьте потери, мораль, строй, усталость и причины задержек. «Внимание» покажет уязвимые и остановившиеся полки. Действующие приказы продолжаются, пока вы их не измените."]
  ];
  folioDialog("Помощь",`<div class="support-sheet"><h2>Первое командование</h2><p>Вы командуете синими. Начните с компактных армий и открытого поля.</p><div class="support-steps">${chapters.map(([icon,title,body],i)=>`<details${i===0?" open":""}><summary>${supportGlyph(icon)}<span>${title}</span>${supportGlyph("i-chevron","support-caret")}</summary><p>${body}</p></details>`).join("")}</div>${state?.custom&&!studySession&&inBattle?`<section><h3>Текущая задача</h3><p>${safeText(objectiveText(state.objective,state.custom.config?.campaignRules))}</p></section>`:""}<details><summary>${supportGlyph("i-staff")}<span>Подготовка и кампания</span>${supportGlyph("i-chevron","support-caret")}</summary><p>При подготовке можно выбирать состав, качество, размер и строй полков. В кампании полки, потери, резерв и опыт переходят в следующий бой. Сохранение армии и захват цели — разные задачи.</p></details><div class="support-actions"><button id="support-help-next" type="button">${inBattle?"Вернуться к бою":"Открыть подготовку боя"} ${supportGlyph("i-confirm")}</button></div></div>`);
  $("support-help-next").onclick=()=>{ $("dialog").close();if(!inBattle){const setup=$("setup-preparation");setup.open=true;const heading=setup.querySelector(".prep-header h1");if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}} };
 }
 function supportGlyph(id,cls="support-glyph"){return `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><use href="#${id}"/></svg>`;}

 $("first-command").onclick=firstCommand;
 function continuityHtml(s){const a=campaignContinuity(s);if(!a)return "";let c=s.custom.campaign,p=a.prev,decisions={recruit:"Набор",reinforce:"Пополнение",rest:"Сохранение резерва"},results={win:"победа",loss:"поражение",draw:"ничья"};return '<details id="army-continuity" class="battle-detail"><summary>Армия кампании · '+a.rows.filter(v=>v.n>0).length+' полков · утрачено исходных '+a.lost.length+'</summary><p>Резерв перед начислением текущей награды: '+fmt(a.reserve)+' · укомплектованность исходных полков '+fmt(a.originalFill*100)+'%. Пополнения входят в этот показатель; это не число выживших первоначальных бойцов.</p><p>'+ (p?'После операции '+p.stage+' ('+(results[p.result]||"завершена")+'): '+(decisions[p.decision]||"переход")+' · потрачено '+fmt(p.spent||0)+' · награда '+fmt(p.reward||0)+' · резерв '+fmt(c.resource):'Первый состав армии. Идентичность полков сохраняется между операциями.')+'</p><div class="round-table"><table><thead><tr><th>Полк</th><th>В начале / сейчас</th><th>Пополнение</th><th>Опыт</th></tr></thead><tbody>'+a.rows.map(v=>'<tr data-campaign-regiment="'+safeText(v.id)+'"><td>'+safeText(types[v.type].name)+' · '+safeText(v.id)+(v.recruited?' · новый':'')+'</td><td>'+fmt(v.initial)+' / '+fmt(v.n)+' из '+fmt(v.capacity)+'</td><td>'+(v.recruited?'Набор '+fmt(v.initial):v.added?'+'+fmt(v.added):'—')+'</td><td>'+v.experience+'/3</td></tr>').join('')+'</tbody></table></div><p>Утрачены исходные: '+(a.lost.length?a.lost.map(v=>safeText(types[v.type].name)+' '+safeText(v.id)).join(', '):'нет')+'. Свита не включена в таблицу, но может получить часть пополнений.</p></details>'}
 function report(selectedRound=null){const s=state;if(studySession)return;if(inFootTraining()){showFootReport();return;}if(s.commandHierarchy&&!s.result){folioDialog("Донесение", "<h2>Донесения штаба</h2><p>Точные потери и состояние удалённых групп будут доступны после боя. До этого используются полученные донесения.</p>"+s.commandHierarchy.groups.map(g=>{let r=g.lastReport;return "<p><b>"+safeText(g.name)+"</b> · "+(r?"с "+r.time+" с: "+r.units+" полков, мораль "+Math.round(r.morale)+"%":"нет сведений")+"</p>"}).join(""));return;}let label=s.result==="win"?"Победа синей армии":s.result==="loss"?"Победа красной армии":s.result==="draw"?"Ничья":"Состояние армий";let listed=publicUnits(s),causes=listed.map(u=>{let c=u.causes||{};return "<tr><td>"+(u.side?"Красн.":"Син.")+" · "+E.spec(u).name+"</td><td>"+fmt(c.melee||0)+"</td><td>"+fmt(c.missiles||0)+"</td><td>"+fmt(c.flank||0)+"</td><td>"+fmt(c.shock||0)+"</td><td>"+fmt(c.countershock||0)+"</td><td>"+fmt(c.pressure||0)+"</td></tr>"}).join("");let rows=listed.map(u=>`<tr><td>${u.side?"Красн.":"Син."} · ${E.spec(u).name}</td><td>${u.initial}</td><td>${fmt(u.n)}</td><td>${fmt(u.initial-u.n)}</td><td>${u.escaped?"Покинул":u.rout?"Бегство":fmt(u.morale)+"%"}</td></tr>`).join("");let historical=s.historical?scenario(s.historical.id):null;let comparison=historical?'<h3>Chronicles of War · '+historical.title+'</h3><p>Исторический победитель: '+historical.sides[historical.historicalWinner].name+'. Игровой исход: '+(s.result==="win"?s.historical.names[0]:s.result==="loss"?s.historical.names[1]:s.result==="draw"?"Ничья":"Не завершён")+'. '+(s.resultReason==='time-limit'?'Оценка по окончании лимита времени. ':s.resultReason==='combat-readiness'?'Исход по утрате боеспособности. ':'')+'Представительный сектор; результат не является выводом об исходе реальной битвы.</p>'+(!s.fog||observer?'<p>Контроль целей: '+historicalScore(E,s).zones.map(q=>q.name+' — '+(q.control===0?"спорно":s.historical.names[q.control===1?0:1])).join("; ")+'</p>':""):"";folioDialog("Сражение", `<h2>${label}</h2>${comparison}${s.result?"":battleExplanation(s)}<div class="folio-report-totals"><div><small>Синие · боеспособность</small><b>${readinessText(s,0)}</b></div><div><small>Красные · боеспособность</small><b>${s.fog&&!observer&&!s.result?"—":readinessText(s,1)}</b></div><div><small>Время боя</small><b>${Math.round(s.time)} с</b></div></div><div class="round-table"><table><thead><tr><th>Полк</th><th>Было</th><th>Ост.</th><th>Потери</th><th>Мораль</th></tr></thead><tbody>${rows}</tbody></table></div><p>Восстановились после бегства: ${fmt(listed.reduce((n,u)=>n+u.recovered,0))} (суммарно по эпизодам).</p><h3>Диагностика полков</h3><select id="diagunit">${listed.map(u=>`<option value="${u.id}">${u.side?"Красн.":"Син."} · ${E.spec(u).name} №${u.id%100+1}</option>`).join("")}</select><div id="diagdetail"></div><h3>Причины потерь и расстройства</h3><p>Фланг — часть рукопашных потерь; натиск и давление — индексы, не число погибших.</p><div class="round-table"><table><thead><tr><th>Полк</th><th>Ближний</th><th>Стрелы</th><th>Фланг</th><th>Натиск</th><th>Контрнатиск</th><th>Давление</th></tr></thead><tbody>${causes}</tbody></table></div><h3>Повтор раунда</h3><select id="roundpick">${history.map((r,i)=>`<option value="${i}">Раунд ${r.before.round}</option>`).join("")}</select><button id="watchRound" ${history.length?"":"disabled"}>Смотреть</button><button id="export">Экспорт приказов</button>`);if(s.custom&&s.result){let body=$("dialogbody"),heading=body.querySelector("h2"),details=document.createElement("details");details.className="battle-detail";let summary=document.createElement("summary");summary.textContent="Подробности полков, причины потерь и повторы";details.append(summary);for(let child of [...body.children])if(child!==heading&&!child.classList.contains("folio-dialog-index"))details.append(child);body.append(details);let brief=document.createElement("section"),ours=s.units.filter(u=>u.side===0),loss=ours.reduce((n,u)=>n+u.initial-u.n,0),readiness=Math.round(100*E.power(s,0)/Math.max(1,E.total(s,0)));brief.className="result-brief";brief.innerHTML="<div><small>Потери</small><b>"+fmt(loss)+"</b></div><div><small>Боеспособность</small><b>"+readiness+"%</b></div><div><small>Полки в строю</small><b>"+ours.filter(u=>E.alive(u)&&!u.rout).length+"/"+ours.length+"</b></div>";heading.after(brief);let node=document.createElement("section"),c=s.custom.campaign,opts=c?campaignOptions(s):null;node.innerHTML="<h3>"+(c?"Кампания · "+c.stage+" / "+opts.length:s.custom.config.scenario==="ford-assault"?FORD_ASSAULT_TITLE:"Собственное сражение")+"</h3><p>"+safeText(s.seed)+" · "+(s.resultReason==="operation-secured"?"Рубеж взят и удержан":s.resultReason==="operation-withdrawal"?"Армия сохранена на тыловом рубеже":s.resultReason==="time-limit"?"По истечении срока":"Утрата боеспособности")+"</p>"+battleExplanation(s)+(s.custom.config.scenario==="ford-assault"?"<p>Удержание переправы: "+Math.floor(s.missionProgress?.held||0)+" / 90 с · "+(s.resultReason==="operation-secured"?"задача выполнена":"задача не выполнена")+"</p>":"")+(s.objectiveResult?.zones?.length?"<p>"+s.objectiveResult.zones.map(q=>safeText(q.name)+" — "+(q.control===1?"свои":q.control===-1?"противник":"спорно")).join("; ")+"</p>":"")+(c?"<p>Потери: "+campaignSummary(s).loss+" · резерв пополнения "+opts.resource+(opts.earned?" (награда за победу +"+opts.earned+")":"")+" · предыдущие бои: "+c.records.map(q=>q.stage+" — "+q.result+" ("+q.loss+" потерь)").join("; ")+"</p>":"")+(c&&c.stage<opts.length&&opts.canContinue?"<label>Следующая операция <select id=\"campaign-route\">"+Object.entries(opts.routes).map(([id,r])=>"<option value=\""+id+"\">"+r.name+" · награда за победу "+r.reward+"</option>").join("")+"</select></label><div class=\"operation-card\"><p id=\"campaign-risk\"></p><p id=\"campaign-forecast\"></p></div><label>Приоритет пополнения <select id=\"campaign-priority\"><option value=\"\">Наиболее ослабленные</option>"+opts.priority.map(q=>"<option value=\""+safeText(q.id)+"\">"+safeText(types[q.type].name)+" · "+safeText(q.id)+" · опыт "+q.experience+" · недостаёт "+q.missing+"</option>").join("")+"</select></label><p>Пополнение: до "+opts.reinforce+" бойцов. Новый полк: 80 бойцов за 80 резерва. Можно сохранить резерв.</p><button id=\"campaign-reinforce\">Пополнить полки</button><button id=\"campaign-recruit\" "+(opts.recruit?"":"disabled")+">Набрать ополчение</button><button id=\"campaign-rest\">Сохранить резерв</button>":c?"<p>Кампания завершена · "+campaignOutcome(s).status+" · "+campaignOutcome(s).points+"/"+campaignOutcome(s).max+" операционных очков. Укомплектованность исходных полков "+Math.round(campaignOutcome(s).strength*100)+"%, потеряно полков "+campaignOutcome(s).lostRegiments+", суммарные потери "+campaignOutcome(s).losses+" бойцов.</p>":"")+"<p id=\"campaign-feedback\" role=\"status\"></p><button id=\"custom-return\">Новое сражение</button>";brief.after(node);if(c){const continuity=document.createElement("section");continuity.innerHTML=continuityHtml(s);node.before(continuity);if(c.stage<opts.length&&opts.canContinue){let rationale=document.createElement("p");rationale.id="campaign-availability";rationale.textContent=campaignAvailabilityText(s,opts);$("campaign-route").closest("label").before(rationale)}else{let outcome=campaignOutcome(s),p=document.createElement("p");p.id="campaign-outcome-explanation";p.textContent=campaignOutcomeText(s,opts,outcome);node.append(p)}}$("custom-return").onclick=()=>{$("dialog").close();$("battle").hidden=true;$("setup").hidden=false;phase="setup"};if(c&&c.stage<opts.length&&opts.canContinue){let show=()=>{let r=opts.routes[$("campaign-route").value];$("campaign-risk").textContent=(r.objective==="withdrawal"?objectiveText({mission:"withdrawal"},s.custom.config.campaignRules):r.risk)+(s.custom.config.campaignRules==="mission-v2"&&r.objective==="withdrawal"?" Отход не даёт операционных очков.":"")+(c.route==="withdraw"&&opts.length===5?". После отхода необходимо выбрать новую операцию.":"");$("campaign-forecast").textContent="Текущая боеспособность "+fmt(100*E.power(s,0)/Math.max(1,E.total(s,0)))+"% · Местность: "+E.landscapes[r.landscape].name+" · награда +"+r.reward+" · резерв после пополнения "+(opts.resource-opts.reinforce)+" / после набора "+(opts.recruit?opts.resource-80:"недоступно")+" / без пополнения "+opts.resource};$("campaign-route").onchange=show;show();for(let decision of ["reinforce","recruit","rest"]){$("campaign-"+decision).onclick=()=>{try{let next=nextBattleCampaign(s,decision,$("campaign-route").value,$("campaign-priority").value||null);$("dialog").close();launchCustom(next,false)}catch(e){$("campaign-feedback").textContent=e.message}}}}}if(historical){let phases=battlePhases(E,{name:branchName,state:s,history}),node=document.createElement("section");node.innerHTML='<h3>Фазы игровой симуляции</h3><p>Фазы определены по реальным контактам, резервам и состоянию; они не отождествляются с часами исторического боя.</p><div class="phase-table"><table><thead><tr><th>Ход</th><th>Фаза</th><th>Силы, %</th><th>Мораль</th><th>Замысел</th></tr></thead><tbody>'+phases.map(v=>'<tr><td>'+v.round+'</td><td>'+v.stage+'</td><td>'+fmt(v.power[0]*100)+' / '+(s.fog&&!observer?"—":fmt(v.power[1]*100))+'</td><td>'+fmt(v.morale[0])+' / '+(s.fog&&!observer?"—":fmt(v.morale[1]))+'</td><td>'+safeText(v.postures[0]||"игрок")+' / '+(s.fog&&!observer?"—":safeText(v.postures[1]||"—"))+'</td></tr>').join("")+'</tbody></table></div><button id="compare-study">Историческая карта фаз</button>'; $("dialogbody").append(node);$("compare-study").onclick=()=>openStudy(historical.id)}const diagnostic=()=>{let u=s.units.find(v=>v.id===+$("diagunit").value),c=u.causes||{},keys={melee:"Рукопашные потери",missiles:"Стрелковые потери",flank:"Фланговые потери",panic:"Паника соседей",withdrawal:"Напряжение при отходе",crowding:"Заторы",reformation:"Перестроение",exhaustion:"Истощение",blockedCharge:"Время заблокированного натиска",yield:"Вытеснение, м",pressure:"Давление",shock:"Полученный натиск",countershock:"Отдача от копий",routeWait:"Ожидание резерва, с",isolation:"Изоляция",blockedWithdrawal:"Перекрытый отход",pressureSeconds:"Локальное давление, с"};let p=u.rout||u.escaped?0:u.n*(.35+.65*u.morale/100)*(.45+.55*u.cohesion/100);$("diagdetail").innerHTML="<p>Физические потери: "+fmt(u.initial-u.n)+" · Потеря боеспособности: "+fmt(u.initial-p)+" · Мораль "+fmt(u.morale)+" · Строй "+fmt(u.cohesion)+" · Усталость "+fmt(u.fatigue)+"</p><p>Секторы: "+E.sectors(u).map(q=>fmt(q.cohesion)+"%").join(" / ")+" · ширина ослабленного фронта "+fmt(u.breachWidth||0)+" м · прогиб "+(u.breachDepth||0).toFixed(1)+" м</p><p>"+(Object.entries(keys).filter(([k])=>c[k]>0).map(([k,v])=>v+": "+c[k].toFixed(1)).join(" · ")||"Нет зарегистрированных факторов")+"</p><p>"+(publicEvents(s).filter(e=>e.id===u.id).slice(-8).map(e=>e.time+" с: "+e.text).join(" · ")||"Нет событий")+"</p>"};$("diagunit").onchange=diagnostic;diagnostic();$("watchRound").onclick=()=>{let r=history[+$("roundpick").value];if(r){$("dialog").close();startPlayback(r,true)}};$("export").onclick=()=>{let blob=new Blob([JSON.stringify(s.fog&&!observer?{version:3,orders:history.map(r=>r.orders),observations:s.known?.[0],events:publicEvents(s)}:{version:3,history:history.map(r=>({...r,before:{...r.before,terrain:null}})),state})],{type:"application/json"}),a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="banners-battle.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};organizeReview($("dialogbody"),"report",!!s.result);
  if(s.custom&&s.result&&!observer&&!play)showEpisodes($("dialogbody").querySelector(".result-brief"),battleEpisodes(history,s),selectedRound,{
   name:u=>E.spec(u).name+" №"+(u.id%100+1),commands,combat:roundCombat,
   watch:episode=>{$("dialog").close();startPlayback(history[episode.index],true,{episode})}
  });
 }
 $("log").onclick=()=>{let s=screen(),b=lastRoundBrief(s,true),brief=b?'<section id="round-detail" class="round-detail"><h2 id="round-heading" tabindex="-1" autofocus>Донесение · раунд '+b.round+'</h2>'+roundHighlight(b.rows)+'<div class="result-brief"><div><small>Физические потери своих</small><b id="round-loss">'+fmt(b.loss)+'</b></div><div><small>Новых бегств</small><b id="round-routs">'+b.routs+'</b></div></div>'+battleExplanation(s)+roundCombatHtml(b.rows)+'<h3>Полки</h3><div class="round-table"><table><thead><tr><th>Полк</th><th>Потери</th><th>Осталось</th><th>Состояние</th></tr></thead><tbody>'+b.rows.map(v=>'<tr data-round-unit="'+v.id+'"><td>'+safeText(v.name)+'<br><small>'+safeText(v.action)+' · '+v.distance+' м</small></td><td>'+fmt(v.loss)+'</td><td>'+fmt(v.remaining)+'</td><td>'+(v.rout?'Новое бегство':safeText(v.reason||"—"))+'<br><small>Мораль '+(v.morale>0?"+":"")+v.morale+' · строй '+(v.cohesion>0?"+":"")+v.cohesion+'</small></td></tr>').join('')+'</tbody></table></div><h3>События раунда</h3><ul id="round-events">'+(b.events.length?b.events.map(e=>'<li>'+Math.round(e.time)+' с · '+(e.side?'Красные':'Синие')+' · '+safeText(e.text)+'</li>').join(''):(b.rows.some(v=>v.combat)?'<li>Нет дополнительных событий в журнале.</li>':'<li>Нет новых доступных боевых событий.</li>'))+'</ul>'+(phase==="plan"?'<button id="review-attention">Полки, требующие внимания →</button>':"")+'</section>':'';
  const events=publicEvents(s).slice(-50).reverse();
  const logEvents=events.length?'<ol class="folio-event-list">'+events.map(e=>'<li><span>'+e.round+'.'+e.time%30+'</span><small class="'+(e.side?'red':'blue')+'">'+(e.side?'Красные':'Синие')+'</small><span>'+safeText(e.text)+'</span></li>').join('')+'</ol>':'<p>Пока нет записей в журнале.</p>';
  const archive=b?'<details><summary>Журнал сражения</summary>'+logEvents+'</details>':'<h2>Журнал сражения</h2>'+logEvents;
  folioDialog('Хроника',brief+archive+'<div class="folio-report-actions"><button id="stats">Отчёт и повторы</button></div>');$("dialogbody").scrollTop=0;$("stats").onclick=report;if($("review-attention"))$("review-attention").onclick=()=>{$("dialog").close();regimentPanel("attention")}};
 async function leaveBattle(toLab){
  const inBattle=!$("battle").hidden;
  const note=$("atlas-exit-note");
  if(inBattle&&inFootTraining()&&toLab){note.textContent="Выйдите из экспериментального боя, чтобы открыть редактор.";return;}
  if(inBattle&&(play||phase==="compute"||savingRound)){
   note.textContent="Завершите или пропустите воспроизведение.";
   if(toLab)hint(note.textContent);
   return;
  }
  if(inBattle&&studySession){atlasBattleMenu.setAttribute("aria-expanded","false");closeStudy();return}
  if(inBattle&&!inFootTraining()&&!await save()){
   note.textContent="Бой не сохранён. Освободите место и повторите.";
   if(toLab)hint(note.textContent);
   return;
  }
  note.textContent="Бой сохранится";
  audioPilotEligible=false;
  research?.audioStop?.();
  $("dialog").close();
  atlasBattleMenu.setAttribute("aria-expanded","false");
  $("battle").hidden=true;
  $("setup").hidden=toLab;
  phase="setup";
  if(toLab)labUI.open();
  else {
   $("setup-preparation").open=false;
   syncResumeButtons();
   ($("resume").hidden?$("start"):$("resume")).focus();
  }
 }
 $("home").onclick=()=>leaveBattle(false);
 $("return-lab").onclick=()=>leaveBattle(true);
 $("menu").onclick=()=>{
  if(netUI?.isOpen()){netUI.close();return}
  if(labUI?.isOpen()){labUI.close();$("setup").hidden=false;return}
  const inBattle=!$("battle").hidden;
  const task=state?.custom&&!studySession&&inBattle?`<details><summary>${supportGlyph("i-hold")}<span>Текущая задача боя</span>${supportGlyph("i-chevron","support-caret")}</summary><p>${safeText(objectiveText(state.objective,state.custom.config?.campaignRules))}</p>${continuityHtml(state)}</details>`:"";
  const audio=research?.audioHtml?.()||"";
  folioDialog("Настройки",`<div class="support-sheet"><h2>${inBattle?"Настройки боя":"Настройки игры"}</h2><section class="support-settings"><h3>Экран</h3><button id="palette" type="button" class="support-setting" aria-pressed="${paletteAlt}">${supportGlyph("i-crest")}<span>Цвета армий</span><strong id="support-palette-value">${paletteAlt?"Синий и охра":"Синий и красный"}</strong></button></section>${audio?`<section><h3>Звук</h3>${audio}</section>`:""}${task}<section><h3>Помощь</h3><button id="first-command-menu" type="button" class="support-setting">${supportGlyph("i-all")}<span>Первое командование</span>${supportGlyph("i-confirm")}</button></section>${inBattle?"":`<section><h3>Инструменты</h3><button id="setup-lab" type="button" class="support-setting">${supportGlyph("i-form")}<span>Редактор боёв</span></button></section>`}</div>`);
  if(approvedA&&!research){
   const label=document.createElement("label");label.className="atlas-ui-setting";
   label.innerHTML='<span>Масштаб интерфейса</span><select id="atlas-ui-size" aria-label="Масштаб интерфейса" aria-describedby="atlas-ui-effective"><option value="auto">Авто</option><option value="100">100%</option><option value="125">125%</option><option value="150">150%</option></select><output id="atlas-ui-effective" aria-live="polite"></output>';
   $("palette").before(label);
   const choice=$("atlas-ui-size");choice.value=atlasSize;atlasSizeReadout();
   choice.onchange=()=>{
    if(!atlasSizes.includes(choice.value))return;
    atlasSize=choice.value;$("battle").dataset.uiSize=atlasSize;
    try{localStorage.setItem(atlasSizeKey,atlasSize);atlasSizeStored=true}catch{atlasSizeStored=false}
    atlasSizeReadout();$("battle").dispatchEvent(new Event("atlas-ui-size-change"));
   };
  }
  mountTerrainSettings($("palette"),terrainSettings);
  performanceLab.mount($("palette"));
  research?.audioBind?.();
  $("first-command-menu").onclick=firstCommand;
  $("palette").onclick=()=>{paletteAlt=!paletteAlt;colors=paletteAlt?["#214f86","#b37817"]:["#315f79","#a14331"];if(inBattle)save();$("support-palette-value").textContent=paletteAlt?"Синий и охра":"Синий и красный";$("palette").setAttribute("aria-pressed",String(paletteAlt));dirty=true};
  if(!inBattle){$("setup-lab").onclick=()=>leaveBattle(true)}
 };
 const layer=$("layer");layer.onchange=()=>{dirty=true};
 const performanceLab=createPerformanceLab({context:()=>({phase,round:state?.round??null,map:state?.terrain?.kind??null,seed:state?.seed??null,engine:state?.astra?"astra":inFootTraining()?"experimental":"classic",bounds:state?{width:field().W,height:field().H}:null,zoom:canvas.paintedCamera?.k??null,renderDpr,canvas:{width:canvas.width,height:canvas.height},actors:Number(canvas.dataset.astraActors??canvas.dataset.footTrainingActors??0),quality:terrainSettings.mode,terrain:terrainPipeline?.status??null})});
 // Opt-in diagnostics for the existing integrated browser journey.
 let cameraTrace=null;
 function cameraChange(source,before,after,extra={}){
  if(cameraTrace)cameraTrace.changes.push({source,at:performance.now(),before,after,...extra})
 }
 const pointerTraceIds=new WeakMap();
 let pointerSequence=0;
 canvas.cameraInputTrace=active=>{
  const trace=cameraTrace;
  if(active==="count")return trace?.handled.length??0;
  if(active==="last")return trace?.handled.slice(-8)??[];
  cameraTrace=active?{captured:[],handled:[],changes:[],processedMoves:0,dx:0,dy:0,painted:[]}:null;
  return trace
 };
 function gestureSnapshot(){
  return gesture?{kind:gesture.kind,start:gesture.start,last:gesture.last,moved:gesture.moved}:null
 }
 function cameraPointer(type,handler,end=false){
  canvas.addEventListener(type,e=>{
   if(cameraTrace){const id=++pointerSequence;pointerTraceIds.set(e,id);cameraTrace.captured.push({id,type,pointerId:e.pointerId})}
  },true);
  canvas.addEventListener(type,e=>{
   const trace=cameraTrace,rect=canvas.getBoundingClientRect(),p={x:e.clientX-rect.left,y:e.clientY-rect.top};
   if(!trace){handler(e,p);return}
   const before={...view},previous=gestureSnapshot(),processed=handler(e,p)!==false;
   if(processed&&type==="pointermove")trace.processedMoves++;
   if(processed&&(type==="pointermove"||end)&&previous?.kind==="pan"&&type!=="pointercancel"&&type!=="lostpointercapture"){
    trace.dx+=view.x-before.x;trace.dy+=view.y-before.y
   }
   trace.handled.push({ordinal:trace.handled.length+1,id:pointerTraceIds.get(e),type,pointerId:e.pointerId,pointerType:e.pointerType,trusted:e.isTrusted,
    at:performance.now(),client:{x:e.clientX,y:e.clientY},local:p,canvas:rect.toJSON(),processed,
    gestureBefore:previous,gestureAfter:gestureSnapshot(),before,after:{...view},
    processedMoves:trace.processedMoves,dx:trace.dx,dy:trace.dy});
  })
 }
 let paintedInput=null,paintSerial=0,lastPortrait=null,renderDpr=2,layoutStamp="",nextFrameMap=null,nextFrameIndex=-1,nextFramePlay=null,intervalAverage=16.7,slowFrames=0;function portrait(){return window.innerHeight>window.innerWidth}function deploymentView(r,e){
  const base=Math.min(r.width/e.w,r.height/e.h),cover=Math.max(r.width/e.w,r.height/e.h);
  const fallback={z:cover/base,x:0,y:0};
  if(!state?.custom||phase!=="deploy"||research||observer||inFootTraining())return fallback;
  const own=state.units.filter(u=>u.side===0&&E.alive(u));
  if(!own.length)return fallback;
  // Only the player's frontage affects the initial view, even in fog.
  const bounds=own.map(u=>{
   const {w,d}=E.dims(u),radius=Math.hypot(w,d)/2;
   return [u.y-radius,u.y+radius];
  });
  const lo=Math.min(...bounds.map(b=>b[0])),hi=Math.max(...bounds.map(b=>b[1]));
  const vertical=!portrait(),span=vertical?r.height:r.width;
  const top=vertical?Math.max(0,$("battle").querySelector(".statusbar").getBoundingClientRect().bottom-r.top)+18:14;
  const bottom=vertical?Math.max(0,r.bottom-$("dock").getBoundingClientRect().top)+10:14;
  const k=Math.max(base*.8,Math.min(cover,(span-top-bottom)/Math.max(1,hi-lo)));
  if(!Number.isFinite(k))return fallback;
  const offset=(top-bottom)/2+(field().H-lo-hi)*k*(vertical?1:-1)/2;
  return {z:k/base,x:vertical?0:offset,y:vertical?offset:0};
 }
 function resize(){if($("battle").hidden)return;const before=cameraTrace?{...view}:null;atlasBounds=null;let r=canvas.getBoundingClientRect(),dpr=Math.min(renderDpr,devicePixelRatio||1);if(lastPortrait!==portrait()){view={z:1,x:0,y:0};lastPortrait=portrait();coverOnResize=fieldAtlas;pointers.clear();gesture=null;draft=null;paintedInput=null}if(coverOnResize&&r.width&&r.height){view=deploymentView(r,fieldExtent());coverOnResize=false}let w=Math.max(1,Math.round(r.width*dpr)),h=Math.max(1,Math.round(r.height*dpr));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}dirty=true;if(before)cameraChange("resize",before,{...view},{canvas:r.toJSON(),dpr});if(r.width&&r.height&&!briefing)draw()}new ResizeObserver(resize).observe($("mapwrap"));const refreshAtlas=new ResizeObserver(()=>{atlasBounds=null;dirty=true});for(const el of [$("desk"),$("battle").querySelector(".statusbar"),$("mapwrap").querySelector(".maptools")])refreshAtlas.observe(el);
 function atlasArea(){if(atlasBounds)return atlasBounds;const r=canvas.getBoundingClientRect();if(fieldAtlas||research?.fullViewport&&state?.custom)return atlasBounds={x:0,y:0,w:Math.max(1,r.width),h:Math.max(1,r.height)};const status=$("battle").querySelector(".statusbar").getBoundingClientRect(),desk=$("desk").getBoundingClientRect(),phone=matchMedia("(pointer: coarse)").matches||innerHeight<=520||innerWidth<=650,wide=!portrait()&&((phone&&innerHeight<=520)||(innerWidth>=720&&(phone||research?.composition&&state?.custom||$("desk").dataset.expanded==="true")));let top=Math.max(0,status.bottom-r.top)+8;
 if(phone){$("mapwrap").style.setProperty("--toolbar-top",top+"px");const tools=$("mapwrap").querySelector(".maptools").getBoundingClientRect();top=Math.max(top,tools.bottom-r.top+8)}
 const right=wide?Math.max(0,r.right-desk.left)+8:0,bottom=wide?8:Math.max(0,r.bottom-desk.top)+8;return atlasBounds={x:8,y:top,w:Math.max(40,r.width-right-16),h:Math.max(40,r.height-top-bottom)}}const tacticalActive=()=>!!research?.tactical(screen(),layer.value,paletteAlt);function fieldExtent(){return tacticalActive()?research.extent(screen()):{w:portrait()?field().H:field().W,h:portrait()?field().W:field().H,top:0}}function scale(){let b=atlasArea(),e=fieldExtent();return Math.min(b.w/e.w,b.h/e.h)*view.z}
 function retainProjection(old){
 if(!old||old.portrait!==portrait()||old.tactical!==tacticalActive()||!(old.k>0))return;
 atlasBounds=null;const b=atlasArea(),e=fieldExtent(),base=Math.min(b.w/e.w,b.h/e.h);
 if(!(base>0))return;const before=view;view={z:old.k/base,x:old.o.x-b.x-(b.w-e.w*old.k)/2,y:old.o.y-b.y-(b.h-e.h*old.k)/2+e.top*old.k};cameraChange("retain-projection",before,{...view});dirty=true;
 }
 document.addEventListener('bow-composition-change',()=>{if(state&&paintedInput)retainProjection(paintedInput)});
 function origin(){let k=scale(),b=atlasArea(),e=fieldExtent();return {x:b.x+(b.w-e.w*k)/2+view.x,y:b.y+(b.h-e.h*k)/2+view.y-e.top*k}}
 function world(p){let o=origin(),k=scale(),x=(p.x-o.x)/k,y=(p.y-o.y)/k;if(tacticalActive())return research.unproject(screen(),p,o,k);return portrait()?{x:y,y:field().H-x}:{x,y}}function projected(w){let o=origin(),k=scale();if(tacticalActive())return research.project(screen(),w,o,k);return portrait()?{x:o.x+(field().H-w.y)*k,y:o.y+w.x*k}:{x:o.x+w.x*k,y:o.y+w.y*k}}
 function local(e){let r=canvas.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}}
 Object.defineProperty(canvas,"paintedCamera",{get:()=>{if(!paintedInput)return null;const {o,k,portrait,tactical,H,W,serial,area}=paintedInput;return Object.freeze({o:Object.freeze({...o}),k,portrait,tactical,H,W,serial,area:Object.freeze({...area})})},configurable:false});
 function inputWorld(p,transform=paintedInput){if(!transform)return world(p);const {o,k,portrait:rotated,tactical,s,H}=transform;if(tactical)return research.unproject(s,p,o,k);let x=(p.x-o.x)/k,y=(p.y-o.y)/k;return rotated?{x:y,y:H-x}:{x,y}}
 function zoom(z,p={x:canvas.clientWidth/2,y:canvas.clientHeight/2}){
  const before=cameraTrace?{...view}:null,o=origin(),old=view.z;
  view.z=clamp(z,.8,state.astra?Math.max(40,52*old/scale()):40);
  // The projected plane scales uniformly, including the tactical height
  // offset. Preserve the anchor directly in that plane.
  const ratio=view.z/old,q=origin();
  view.x+=p.x+(o.x-p.x)*ratio-q.x;view.y+=p.y+(o.y-p.y)*ratio-q.y;
  if(before)cameraChange("zoom",before,{...view},{anchor:p});dirty=true
 }
 $("plus").onclick=()=>zoom(view.z*1.3);$("minus").onclick=()=>zoom(view.z/1.3);$("fit").onclick=()=>{const before=view;view={z:1,x:0,y:0};cameraChange("fit",before,{...view});dirty=true};$("focus").onclick=()=>{let u=screen().units.find(v=>selected.has(v.id)&&canSee(screen(),v))||screen().units.find(v=>v.side===0&&E.alive(v));if(u)focusRegiment(u,research?.focusScale??6.4)};
 function focusRegiment(u,target){const before=view;view={z:1,x:0,y:0};let b=atlasArea(),base=scale(),z=clamp(target/base,2.5,40);view.z=z;let p=projected(u);view.x+=b.x+b.w/2-p.x;view.y+=b.y+b.h/2-p.y;cameraChange("focus",before,{...view});dirty=true};canvas.addEventListener("wheel",e=>{e.preventDefault();zoom(view.z*Math.exp(-e.deltaY*.001),local(e))},{passive:false});
 function find(w){let s=screen(),k=scale();if(play&&(playing||play.trace)&&frame<play.frames.length-1){let next=play.frames[frame+1],fraction=clamp(acc/1000,0,1),byId=new Map(next.units.map(u=>[u.id,u]));s={...s,time:s.time+(next.time-s.time)*fraction,units:s.units.map(u=>{let v=byId.get(u.id);if(!v)return u;let da=Math.atan2(Math.sin(v.a-u.a),Math.cos(v.a-u.a));return {...u,x:u.x+(v.x-u.x)*fraction,y:u.y+(v.y-u.y)*fraction,a:u.a+da*fraction}})}}return s.units.filter(u=>E.alive(u)&&canSee(s,u)).map(u=>[u,E.dist(w,u)]).filter(([u,d])=>d<Math.max(22/k,Math.max(E.dims(u).w,E.dims(u).d)*.6)).sort((a,b)=>a[1]-b[1])[0]?.[0]}
 function select(u,additive=false){const prior=research?.audioCue?[...selected].sort().join(','):null;independentMarch=false;sheetOpen=true;
  if(!additive||u.side!==0){selected.clear();selected.add(u.id)}
  else{const allies=new Set(state.units.filter(v=>v.side===0).map(v=>v.id));for(const id of selected)if(!allies.has(id))selected.delete(id);if(selected.has(u.id))selected.delete(u.id);else selected.add(u.id)}
  multi=selected.size>1;mode=null;update();if(prior!==null&&u.side===0&&own().length&&prior!==[...selected].sort().join(','))audioCue('field-select','map')}

 function route(points,target){if(mode==="historical-command"&&commandDraft&&points.length){checkpoint();let request={...commandDraft,anchor:points.at(-1)};orders.__historical=[...(orders.__historical||[]).filter(q=>q.group!==request.group),request];commandDraft=null;mode=null;draft=null;save();update();hint("Замысел записан. Подтвердите раунд для отправки.");return}let units=own();if(!units.length)return;let anchor=units[0],kind=mode;if(!kind)return;let issue=checkGroupArrival();if(issue){audioCue('refusal','group:'+issue);hint(issue);return}const independent=!!state.custom&&!state.commandHierarchy&&independentMarch&&units.length>1&&points.length>0&&!target&&(["move","run","advance","retreat","reserve"].includes(kind)||intentActive()&&intentMode==="attack"&&kind==="attack")&&stageRule?.when!=="groupReady";checkpoint();if(kind.startsWith("staff:")){Object.assign(orders,E.staff(state,units.map(u=>u.id),kind.slice(6),points.at(-1)||target||anchor));mode=null;stageRule=null;draft=null;save();update();hint("Штаб подготовил маршруты. Проверьте и подтвердите.");return}let origins=units.map(u=>{if(!stageRule)return u;let prior=orders[u.id]||{...u.order,stages:u.program||[]},stages=prior.stages||[],last=Number.isInteger(stageRule.editIndex)?(stageRule.editIndex===0?prior:stages[stageRule.editIndex-1]):(stages.at(-1)||prior),end=last.path?.at(-1);return end?{...u,x:end.x,y:end.y}:u}),paths=field().groupPaths(origins,points);for(const u of units){let path=paths[u.id]||[];let o={...u.order,...orders[u.id],kind,path,target:target?.id,nav:kind==="reserve"};if(kind==="reserve")o.kind="move";if(target&&["attack","shoot","charge","pursue"].includes(kind)){o.path=[];o.a=E.angle(u,target)}if(path.length>1)o.a=E.angle(path.at(-2),path.at(-1));if(intentActive()&&intentMode===kind&&primaryIntents.includes(kind))o=compileIntent({verb:kind,prior:intentPrior(u),unit:origins.find(v=>v.id===u.id)||u,spec:E.spec(u),path,target,options:intentOptions(),angle:E.angle});else if(intentActive())delete o.intentVersion;if(target&&path.length&&!stageRule&&o.target!=null){
   const approach=approachOrder(u,path,o,E.angle);
   writeOrder(u,approach,independent);
   orders[u.id].stages=approach.stages;
  }else writeOrder(u,o,independent)
 }intentMode=null;stageRule=null;mode=null;draft=null;save();hint(target&&points.length?"Сначала манёвр по пунктиру, затем приказ по цели.":independent?"Маршрут записан. Полки идут своим темпом; строй группы может растянуться.":"Приказ записан. Пунктир показывает маршрут.");update()}
 function placeDeployment(w,strict=false){
  const units=own();if(replayReturn||studySession||phase!=="deploy"||observer||!units.length||find(w))return;
  const F=field(),anchor=units[0],maxX=state.historical?Math.min(F.W*.48,Math.max(F.W*.40,...state.units.filter(v=>v.side===0).map(v=>v.x))):F.W*.40;
  const positions=units.map(u=>({u,x:w.x+u.x-anchor.x,y:w.y+u.y-anchor.y}));
  if(strict&&positions.some(({x,y})=>x<40||x>maxX||y<25||y>F.H-25)){hint("Укажите свободное место в своей зоне развёртывания.");return}
  if(state.terrain.crofts&&positions.some(({x,y})=>{
   const p={x:clamp(x,40,maxX),y:clamp(y,25,F.H-25)};return croftBlocked(state.terrain,p,p);
  })){hint("Здесь здание · выберите свободное место.");return}
  for(const {u,x,y} of positions){u.x=clamp(x,40,maxX);u.y=clamp(y,25,F.H-25)}
  save();update();return true;
 }
 function tap(w,additive=false,allowDeployPlacement=true){if(replayReturn)return;if(state.commandHierarchy&&!studySession&&!observer&&phase==="plan"&&!mode){let p=projected(w),marker=groupMarkers.find(v=>p.x>=v.x&&p.x<=v.x+v.w&&p.y>=v.y&&p.y<=v.y+v.h);if(marker){commandFocus=marker.id;$("command-board").click();return}}let hit=find(w);if(studySession){if(hit)select(hit);return}if(allowDeployPlacement&&!hit&&placeDeployment(w))return;if(phase==="plan"&&mode==="historical-command"&&commandDraft){route([w]);return}if(phase==="plan"&&mode&&own().length){if(hit?.side===1&&["attack","shoot","charge","pursue"].includes(mode))route([],hit);else route([w]);return}if(hit)select(hit,additive);else if(!additive){selected.clear();multi=false;independentMarch=false;update()}}
 // 3A3: a drag from an already selected regiment, in neutral planning mode.
 // The stock route() is the sole writer/checkpoint/save path; no new engine orders.
 const radial=createRadialOrders();
 const radialEligible=()=>phase==='plan'&&state?.custom?.version===2&&!state.custom.campaign&&!state.custom.config?.campaign&&!state.custom.config?.observer&&!state.historical&&!state.lab&&!state.study&&!state.commandHierarchy&&!state.enemyHierarchy&&!observer&&!studySession&&!research&&!labUI?.isOpen()&&!netUI?.isOpen()&&!mode&&own().length===1;
 function clearRadial(g){if(g?.kind==='context'){clearTimeout(g.hold);g.cancelled=true;radial.hide();draft=null;dirty=true}}
 function contextValid(g){return !g.cancelled&&state===g.battle&&state.round===g.round&&radialEligible()&&own()[0]?.id===g.unitId}
 function contextAt(g,p,client){
  const w=inputWorld(p,g.transform),F=field(),u=own()[0];if(!u||w.x<0||w.x>F.W||w.y<0||w.y>F.H)return null;
  const hit=find(w),target=hit?.side===1?hit:null;
  if(hit?.side===0&&hit.id!==u.id)return null;
  return {at:client,w,targetId:target?.id,choices:radialChoices(!!target,!!E.spec(u).range,u.ammo>0)};
 }
 function contextCommit(g,choice){
  if(!contextValid(g)||!g.context||!Number.isInteger(choice))return;
  const data=g.context,u=own()[0],target=data.targetId===undefined?null:state.units.find(v=>v.id===data.targetId&&v.side===1&&E.alive(v)&&canSee(state,v));
  if(data.targetId!==undefined&&!target)return;
  const next=radialChoices(!!target,!!E.spec(u).range,u.ammo>0)[choice];
  if(!next?.enabled||!next.kind||next.kind!==data.choices[choice]?.kind)return;
  mode=next.kind;intentMode=null;
  if(target&&['attack','charge','shoot'].includes(mode)){
   const bends=g.desktopRight&&g.moved?approachBends(u,g.routePoints,target):[];
   route(bends,target);
  }
  else if(g.desktopRight&&g.moved&&g.routePoints.length>1){
   const points=g.routePoints.slice();if(E.dist(points.at(-1),data.w)>.01)points.push(data.w);
   route(points.filter((_,i)=>i%3===0||i===points.length-1));
  }else route([data.w]);
  // route() can refuse a stage/group condition; don't leave a surprise armed mode.
  mode=null;dirty=true;
 }
 function contextMove(g,e,p){
  if(!contextValid(g)){clearRadial(g);return}
  const client={x:e.clientX,y:e.clientY};
  if(g.open){radial.highlight(client);return}
  g.last=p;g.lastClient=client;
  if(E.dist(p,g.start)>6)g.moved=true;
  if(!g.moved||g.context&&E.dist(client,g.context.at)<4)return;
  if(g.desktopRight&&(!g.lastRoutePoint||E.dist(p,g.lastRoutePoint)>=5)){
   g.lastRoutePoint=p;g.routePoints.push(inputWorld(p,g.transform));if(g.routePoints.length>96)g.routePoints.splice(1,1);
  }
  armContextHold(g,p,client);
 }
 function armContextHold(g,p,client){
  clearTimeout(g.hold);g.context=contextAt(g,p,client);
  draft=g.context?(g.desktopRight?[...g.routePoints,g.context.w]:[inputWorld(g.start,g.transform),g.context.w]):null;dirty=true;
  if(!g.context)return;
  g.hold=setTimeout(()=>{
   if(gesture!==g||!contextValid(g)||!g.context)return;
   // Freeze the last actual pointer coordinate, not the movement threshold anchor.
   g.context=contextAt(g,g.last,g.lastClient);
   if(!g.context){clearRadial(g);return}
   draft=g.desktopRight?[...g.routePoints,g.context.w]:[inputWorld(g.start,g.transform),g.context.w];dirty=true;
   g.open=radial.show(g.context.at,g.context.choices);if(!g.open)clearRadial(g);
  },390);
 }
 addEventListener('keydown',e=>{if(e.key==='Escape'&&gesture?.kind==='context')clearRadial(gesture)});
 addEventListener('blur',()=>clearRadial(gesture));addEventListener('resize',()=>clearRadial(gesture));
 document.addEventListener('visibilitychange',()=>{if(document.hidden)clearRadial(gesture)});
 function pointerDown(e,p){
  if(e.pointerType==="mouse"&&e.button!==0&&e.button!==2)return false;
  if(pointers.has(e.pointerId))return false;
  const desktopRight=e.pointerType==="mouse"&&e.button===2;
  const deploymentRight=desktopRight&&phase==="deploy"&&!observer&&!studySession&&!replayReturn;
  if(desktopRight&&!deploymentRight&&!radialEligible())return false;
  pointers.set(e.pointerId,p);canvas.setPointerCapture(e.pointerId);
  if(pointers.size===2){
   clearRadial(gesture);
   const [a,b]=pointers.values();
   gesture={kind:"pinch",d:E.dist(a,b),mid:{x:(a.x+b.x)/2,y:(a.y+b.y)/2}};
   draft=null;return
  }
  if(pointers.size>2)return false;
  const client={x:e.clientX,y:e.clientY};
  if(deploymentRight){gesture={kind:"deploy-place",start:p,last:p,transform:paintedInput,moved:false,battle:state};return}
  if(radialEligible()&&(desktopRight||e.pointerType!=="mouse"&&e.button===0&&find(inputWorld(p,paintedInput))?.id===own()[0].id)){gesture={kind:"context",desktopRight,routePoints:[inputWorld(p,paintedInput)],lastRoutePoint:p,start:p,last:p,transform:paintedInput,moved:false,open:false,cancelled:false,battle:state,round:state.round,unitId:own()[0].id};if(desktopRight){gesture.lastClient=client;armContextHold(gesture,p,client)};return}
  gesture={kind:phase==="plan"&&mode&&own().length?"route":"pan",start:p,last:p,panStart:client,panLast:client,moved:false,transform:paintedInput};
  if(gesture.kind==="route")draft=[inputWorld(p,gesture.transform)];
  dirty=true
 }
 function panTo(g,e){
  const client={x:e.clientX,y:e.clientY};
  if(!g.moved&&E.dist(client,g.panStart)<=6)return;
  // Apply the distance from pointerdown on activation, including the
  // pre-threshold movement. Client deltas survive canvas layout changes.
  view.x+=client.x-g.panLast.x;view.y+=client.y-g.panLast.y;
  g.panLast=client;g.moved=true
 }
 function anticipateTerrain(point,p){
  const cache=terrainPipeline?.native??terrainPipeline?.pilot?.terrain;
  if(!cache||tacticalActive()||!point)return;
  const w=canvas.width,h=canvas.height;
  const u=p?p.x/canvas.clientWidth:.5,v=p?p.y/canvas.clientHeight:.5;
  cache.anticipate(point,portrait()?h:w,portrait()?w:h,portrait()?v:u,portrait()?1-u:v);
  dirty=true;
 }
 let hoverTimer;
 const cancelHover=()=>clearTimeout(hoverTimer);
 canvas.addEventListener("pointerleave",cancelHover);
 canvas.addEventListener("pointerdown",cancelHover);
 function pointerMove(e,p){
  if(e.pointerType==="mouse"&&!e.buttons&&!gesture&&(phase==="plan"||phase==="deploy")){
   cancelHover();
   hoverTimer=setTimeout(()=>{if(!$("battle").hidden&&!briefing&&!gesture)anticipateTerrain(world(p),p)},180);
  }
  if(!pointers.has(e.pointerId)||!gesture)return false;
  pointers.set(e.pointerId,p);const g=gesture;
  if(g.kind==="context"){contextMove(g,e,p);return}
  if(g.kind==="deploy-place"){if(E.dist(p,g.start)>6)g.moved=true;return}
  if(g.kind==="pinch"){
   if(pointers.size<2)return false;
   const [a,b]=pointers.values(),d=E.dist(a,b),mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
   if(g.d>0)zoom(view.z*d/g.d,mid);
   const before=cameraTrace?{...view}:null;
   view.x+=mid.x-g.mid.x;view.y+=mid.y-g.mid.y;
   if(before)cameraChange("pinch-pan",before,{...view});
   g.d=d;g.mid=mid;dirty=true;return
  }
  if(g.kind==="pan")panTo(g,e);
  else{
   if(E.dist(p,g.start)>6)g.moved=true;
   if(draft&&E.dist(p,g.last)>3){draft.push(inputWorld(p,g.transform));if(draft.length>100)draft.splice(1,1)}
  }
  g.last=p;dirty=true
 }
 function pointerEnd(e,p,cancel=false){
  if(!pointers.delete(e.pointerId)||!gesture)return false;
  const g=gesture;
  if(g.kind==="pinch"){
   if(!pointers.size)gesture=null;
   return
  }
  gesture=null;
  if(g.kind==="deploy-place"){
   if(!cancel&&g.battle===state&&e.button===2&&!g.moved&&E.dist(p,g.start)<=6)placeDeployment(inputWorld(p,g.transform),true);
   return
  }
  if(g.kind==='context'){
   clearTimeout(g.hold);
   const wasOpen=g.open,valid=!cancel&&contextValid(g);
   const choice=wasOpen?radial.pick({x:e.clientX,y:e.clientY}):1;
   radial.hide();draft=null;dirty=true;
   if(!valid)return;
   if(!wasOpen){if(!g.desktopRight&&!g.moved&&E.dist(p,g.start)<=6){tap(inputWorld(p,g.transform));return}g.context=contextAt(g,p,{x:e.clientX,y:e.clientY})}
   if(choice!==null)contextCommit(g,choice);return;
  }
  if(cancel){draft=null;dirty=true;return}
  if(g.kind==="pan")panTo(g,e);
  if(g.kind==="route"&&g.moved){
   const pts=draft||[],end=inputWorld(p,g.transform);
   const hit=!stageRule&&["attack","charge","shoot","pursue"].includes(mode)?find(end):null;
   if(hit?.side===1&&own().length)route(approachBends(own()[0],pts,hit),hit);
   else {pts.push(end);route(pts.filter((_,i)=>i%3===0||i===pts.length-1))}
  }else if(!g.moved)tap(inputWorld(p,g.transform),e.pointerType==="mouse"&&e.shiftKey,e.pointerType!=="mouse");
  draft=null;dirty=true
 }
 canvas.addEventListener("contextmenu",e=>e.preventDefault());
 cameraPointer("pointerdown",pointerDown);
 cameraPointer("pointermove",pointerMove);
 cameraPointer("pointerup",pointerEnd,true);
 cameraPointer("pointercancel",(e,p)=>pointerEnd(e,p,true));
 cameraPointer("lostpointercapture",(e,p)=>pointerEnd(e,p,true));

 const renderApprovedTerrain=createApprovedTerrain(()=>{dirty=true});
 let terrainPipeline=null,terrainStorage=null;
 try{terrainStorage=localStorage}catch{}
 const terrainPilot=readTerrainMode(new URLSearchParams(location.search).get("terrainLOD"),terrainStorage);
 const refreshTerrainSettings=()=>{const el=$("terrain-quality-readout");if(el&&el.textContent!==terrainSettings.description)el.textContent=terrainSettings.description;const select=$("terrain-quality-choice");if(select&&select.value!==terrainSettings.mode)select.value=terrainSettings.mode};
 const terrainSettings=new TerrainSettings({mode:terrainPilot,storage:terrainStorage,wake:()=>{dirty=true},onChange:()=>{
  const next=terrainSettings.pipeline;if(next!==terrainPipeline){terrainPipeline=next;terrainSeed=null}
  refreshTerrainSettings();
 },load:async()=>{const {TerrainPipeline}=await import("./research/adaptive-terrain/terrain-pipeline.mjs");return quality=>new TerrainPipeline({quality,busy:()=>phase==="compute"||document.hidden,prewarm:()=>!document.hidden&&(phase==="deploy"||phase==="plan"),wake:()=>{dirty=true}})}});
 void terrainSettings.select(terrainPilot,{persist:false});

 function terrain(s,adaptiveNative=false){let mode=layer.value==="height"||layer.value==="pass"?layer.value:"normal",id=s.seed+"|"+(s.terrain.kind||"legacy")+"|"+field().W+"x"+field().H+"|"+mode+(adaptiveNative?"|v8b:"+terrainPipeline.revision:"");if(terrainSeed===id&&terrainCache)return terrainCache;terrainSeed=id;let t=s.terrain,styled=adaptiveNative||mode==="normal"&&!!(t.height||t.historical)&&!t.lab,profile=field();let c=styled?(adaptiveNative?terrainPipeline.paintBase(s,profile):paintAtlasLandscape(s,{width:profile.W,height:profile.H,sample:profile.sample,riverX:profile.riverX})):document.createElement("canvas");if(!styled){c.width=profile.W;c.height=profile.H;}let g=c.getContext("2d"),step=5; if(styled)c.dataset.paintStyle="alder-atlas";if(!styled){
 for(let y=0;y<field().H;y+=step)for(let x=0;x<field().W;x+=step){let q=E.sample(t,x,y),h=q.h,dx=E.sample(t,x+8,y).h-h,dy=E.sample(t,x,y+8).h-h,shade=clamp((dx+dy)*-3,-24,24),grain=Math.sin(x*.21+y*.12)*1.8+Math.sin(y*.31-x*.11)*1.1;
 let col=t.lab&&q.water?[109,147,162]:t.lab&&q.road?[207,195,151]:t.lab&&q.village?[170,142,107]:t.lab&&q.stakes?[130,110,81]:q.marsh?[132,151,120]:q.wood?[128,145,103]:[181+Math.min(h*.31,22),186+Math.min(h*.17,14),139+Math.min(h*.26,24)];if(mode==="height"){let v=Math.floor(h/8)*8;col=[131+v*.9,150+v*.62,111+v*.48]}if(mode==="pass"){col=q.water?[83,117,130]:q.marsh?[133,151,128]:q.wood?[120,137,91]:q.road?[225,213,173]:[194,197,153];shade*=.35}g.fillStyle="rgb("+col.map(v=>Math.round(clamp(v+shade+grain,0,255))).join(",")+")";g.fillRect(x,y,step,step);
 if(mode!=="pass"&&(Math.floor(h/5)!==Math.floor((h+dx)/5)||Math.floor(h/5)!==Math.floor((h+dy)/5))){g.fillStyle=Math.floor(h/5)%4===0?"#61694c70":"#78836438";g.fillRect(x,y,step,1)}}
 for(let f of t.fields||[]){g.save();g.translate(f.x,f.y);g.rotate(.08);g.fillStyle="#b7ac70a0";g.fillRect(-f.w/2,-f.h/2,f.w,f.h);g.strokeStyle="#837b5280";g.lineWidth=.7;g.strokeRect(-f.w/2,-f.h/2,f.w,f.h);for(let x=-f.w/2+4;x<f.w/2;x+=5){g.beginPath();g.moveTo(x,-f.h/2);g.lineTo(x,f.h/2);g.stroke()}g.restore()}
 if(!t.lab&&t.hasRiver!==false&&(!t.historical||t.hasRiver)){g.beginPath();for(let y=0;y<=field().H;y+=3){let x=E.riverX(t,y);if(!y)g.moveTo(x,y);else g.lineTo(x,y)}g.lineWidth=28;g.strokeStyle="#718b7d";g.stroke();g.lineWidth=22;g.strokeStyle="#789ca5";g.stroke();g.lineWidth=13;g.strokeStyle="#8eafb5";g.stroke();let fy=t.ford,fx=E.riverX(t,fy);
 if(t.road?.length){g.beginPath();for(let [i,p] of t.road.entries())i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y);g.lineJoin="round";g.lineWidth=9;g.strokeStyle="#827c5d80";g.stroke();g.lineWidth=6;g.strokeStyle="#d0bd91";g.stroke()}else{g.beginPath();g.moveTo(0,fy+45);g.quadraticCurveTo(fx/2,fy-30,fx,fy);g.quadraticCurveTo(fx+250,fy+20,field().W,fy-65);g.lineWidth=4;g.strokeStyle="#b3a478";g.stroke()}
 g.fillStyle="#d5c6a4";g.fillRect(fx-13,fy-13,26,26);g.strokeStyle="#797c66";for(let y=fy-10;y<=fy+10;y+=4){g.beginPath();g.moveTo(fx-11,y);g.lineTo(fx+11,y);g.stroke()}}
 const tree=(x,y,i)=>{let rad=3+i%4;g.fillStyle="#344b343b";g.beginPath();g.ellipse(x+3,y+4,rad+2,rad,0,0,Math.PI*2);g.fill();g.fillStyle=i%3===0?"#4f6946":"#637b50";g.beginPath();g.arc(x,y,rad,0,Math.PI*2);g.fill();g.fillStyle="#a2ae7445";g.beginPath();g.arc(x-1,y-2,rad*.55,0,Math.PI*2);g.fill()};
 if(t.height){for(let y=10;y<field().H;y+=14)for(let x=10;x<field().W;x+=14){let i=(x*73+y*47)%97,xx=x+Math.sin(i*3)*5,yy=y+Math.cos(i*5)*5,q=E.sample(t,xx,yy);if(q.wood&&i/97<q.canopy*.9&&!q.road)tree(xx,yy,i);else if(q.marsh&&i%4===0){g.strokeStyle="#71896575";g.beginPath();g.moveTo(xx-3,yy);g.lineTo(xx+3,yy);g.stroke()}}}else for(const w of t.woods)for(let i=0;i<95;i++){let a=i*2.39996,r=w.r*Math.sqrt((i+.5)/95);tree(w.x+Math.cos(a)*r,w.y+Math.sin(a)*r,i)}
 for(const v of t.settlements||[]){g.fillStyle="#b29c7f";g.fillRect(v.x-16,v.y-14,32,28);for(let i=0;i<5;i++){let x=v.x+(i%3)*10-12,y=v.y+Math.floor(i/3)*12-9;g.fillStyle="#635f4c60";g.fillRect(x+3,y+3,9,7);g.fillStyle="#b5aa8a";g.fillRect(x,y,9,7);g.fillStyle="#95684e";g.fillRect(x-1,y-1,11,4);g.strokeStyle="#6a604e";g.beginPath();g.moveTo(x-1,y+1);g.lineTo(x+10,y+1);g.stroke()}}
 }if(!adaptiveNative)terrainAnnotations(g,s);terrainCache=c;return c}
 function terrainAnnotations(g,s){let t=s.terrain;g.fillStyle="#3f5e58";g.font="italic 12px Georgia";if(!t.lab&&t.hasRiver!==false&&(!t.historical||t.hasRiver)){let fy=t.ford,fx=E.riverX(t,fy);if(t.roadCrossing?.kind!=="bridge")g.fillText("Брод",fx+18,fy+4)}for(let q of t.stakes||[]){g.fillStyle="#68523d";g.fillRect(q.x-q.w/2,q.y-q.h/2,q.w,q.h)}for(let q of s.objective?.zones||[]){g.save();g.setLineDash([9,7]);g.strokeStyle="#e6d29c";g.lineWidth=4;g.beginPath();g.arc(q.x,q.y,q.r,0,Math.PI*2);g.stroke();g.setLineDash([]);g.fillStyle="#4b4933";g.fillText(q.name,q.x-q.r*.55,q.y-q.r+15);g.restore()}g.strokeStyle="#58694e22";g.lineWidth=.7;for(let x=0;x<field().W;x+=100){g.beginPath();g.moveTo(x,0);g.lineTo(x,field().H);g.stroke()}for(let y=0;y<field().H;y+=100){g.beginPath();g.moveTo(0,y);g.lineTo(field().W,y);g.stroke()}}

 const regimentSprites=createRegimentSprites({wake:()=>{dirty=true}});
 function warrior(u,t,x,y,idx,sec,k,cohesion,stamp){let kit=historicalProfiles[u.profile];let walk=u.v>.15?Math.sin(sec*(u.order.kind==="run"?12:8)+idx*1.7)*.25:0,combat=u.contact?Math.sin(sec*9+idx)*.2:0;x+=walk+combat;if(u.rout||cohesion<55){let d=(100-cohesion)*.032;x+=Math.sin(idx*3.1+sec*.5)*d;y+=Math.cos(idx*7.3+sec*.4)*d}
 if(stamp?.(ctx,x-walk-combat,y,idx))return;
 ctx.fillStyle="#28352c55";ctx.fillRect(x-(t.horse?1.5:.6),y+.35,t.horse?3.1:1.2,t.horse?1.5:.8);ctx.fillStyle=colors[u.side];
 if(t.mount==="elephant"){ctx.fillStyle="#7f8170";ctx.beginPath();ctx.ellipse(x,y,2.25,1.15,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#666957";ctx.lineWidth=.34;ctx.beginPath();ctx.moveTo(x+1.8,y);ctx.quadraticCurveTo(x+3.2,y-.35,x+3.1,y+.7);ctx.stroke();ctx.fillStyle=colors[u.side];ctx.fillRect(x-.9,y-.8,1.35,1.6);return}if(t.mount==="chariot"){ctx.fillStyle="#91734b";ctx.fillRect(x-1.7,y-1.05,1.7,2.1);ctx.fillStyle="#584d3c";ctx.fillRect(x-1.3,y-1.4,.8,.4);ctx.fillRect(x-1.3,y+1,.8,.4);for(let dy of [-.65,.65]){ctx.beginPath();ctx.ellipse(x+1,y+dy,1.35,.45,0,0,Math.PI*2);ctx.fill()}ctx.fillStyle=colors[u.side];ctx.fillRect(x-1.1,y-.5,.8,1);return}if(t.horse){ctx.fillStyle=kit?.caparison?colors[u.side]:u.type==="knight"?"#50483d":"#8c7456";ctx.beginPath();ctx.ellipse(x,y,1.65,.68,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=colors[u.side];ctx.fillRect(x-.55,y-.65,1.15,1.3);if(k>2){ctx.fillStyle="#d5c7a7";ctx.beginPath();ctx.arc(x+.35,y,.34,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#4b4439";ctx.lineWidth=.18;ctx.beginPath();ctx.moveTo(x+.4,y-.5);ctx.lineTo(x+(u.type==="knight"?2.3:1.2),y-.5);ctx.stroke()}return}
 ctx.fillRect(x-.48,y-.43,.96,.86);if(k<2)return;
 ctx.fillStyle=kit?.protection==="plate"?"#c0c5c7":kit?.protection==="mail"?"#777d78":u.type==="sword"||u.type==="pike"?"#92958b":u.type==="militia"?"#9b8b68":"#c8b89a";ctx.beginPath();ctx.arc(x+.28,y,.32,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#554c39";ctx.lineWidth=.18;ctx.beginPath();if(kit?.weapon==="javelin"){ctx.moveTo(x-.8,y-.2);ctx.lineTo(x+1.3,y-.2)}else if(kit?.weapon==="sling"){ctx.arc(x+.3,y,.65,0,Math.PI*1.5)}else if(u.type==="archer"){ctx.arc(x+.45,y,.58,-Math.PI/2,Math.PI/2);ctx.moveTo(x+.45,y-.58);ctx.lineTo(x+.45,y+.58)}else if(u.type==="crossbow"){ctx.moveTo(x+.2,y);ctx.lineTo(x+1.15,y);ctx.moveTo(x+.95,y-.55);ctx.lineTo(x+.95,y+.55)}else{ctx.moveTo(x+.3,y-.25);ctx.lineTo(x+.6+t.reach*(kit?.weapon==="sarissa"?.9:.5),y-.25)}ctx.stroke();if(kit?.shield==="scutum"||kit?.shield==="oval"||kit?.shield==="wicker"){ctx.fillStyle=colors[u.side];ctx.beginPath();ctx.ellipse(x+.48,y-.35,.27,.64,0,0,Math.PI*2);ctx.fill()}else if(kit?.shield==="round"||kit?.shield==="smallRound"){ctx.fillStyle=colors[u.side];ctx.beginPath();ctx.arc(x+.48,y-.38,kit?.shield==="smallRound"?.28:.44,0,Math.PI*2);ctx.fill()}else if(kit?.shield==="kite"||kit?.shield==="heater"){ctx.fillStyle=colors[u.side];ctx.beginPath();ctx.moveTo(x+.35,y-.8);ctx.lineTo(x+.9,y-.35);ctx.lineTo(x+.35,y+.1);ctx.closePath();ctx.fill()}else if(!kit&&(u.form==="shield"||u.type==="sword")){ctx.fillStyle=u.side?"#ad7456":"#728a99";ctx.fillRect(x+.48,y-.65,.22,.66)}}
 function wedgeOutline(g){ctx.beginPath();ctx.moveTo(g.d*.5,0);ctx.lineTo(-g.d*.5,g.w*.5);ctx.lineTo(-g.d*.5,-g.w*.5);ctx.closePath()}
 function wedgeRanks(n){const count=Math.max(1,Math.round(Math.sqrt(n)));return Array.from({length:count},(_,i)=>Math.round(n*((i+1)/count)**2)-Math.round(n*(i/count)**2))}
 function renderWedge(u,t,k,sec,stamp){const g=E.dims(u);ctx.save();ctx.translate(u.x,u.y);ctx.rotate(u.a);
  if(u.rout)ctx.globalAlpha=.66;
  if(k<.58){wedgeOutline(g);ctx.fillStyle=colors[u.side]+"bd";ctx.fill();ctx.strokeStyle="#e5ddbd9e";ctx.lineWidth=.65/k;ctx.stroke()}
  else{let n=Math.round(u.n),i=0;const rows=wedgeRanks(n),back=rows.at(-1),stride=k<1.35?Math.max(2,renderQuality):renderQuality;
   for(let row=0;row<rows.length;row++){const cols=rows[row],x=rows.length===1?0:g.d*(.43-.86*row/(rows.length-1));
    for(let c=0;c<cols;c++,i++)if(i%stride===0)warrior(u,t,x,(c-(cols-1)/2)*g.w*.9/back,i,sec,k,u.cohesion,stamp)}}
  ctx.restore()
 }
 let renderQuality=1,renderAverage=0,profileCounter=0;function profileSample(name,start){if(performance.getEntriesByName("banners:"+name).length>=120)performance.clearMeasures("banners:"+name);performance.measure("banners:"+name,{start,end:performance.now()})}function renderRegiment(u,t,k,sec){const stamp=regimentSprites.regiment(u,t,k,!!research||!!studySession);if(u.form==="wedge"&&!t.mount&&u.bridgeMotion?.phase!=="cross"){renderWedge(u,t,k,sec,stamp);return;}let shapes=E.bodies(u),ss=E.sectors(u),remaining=Math.round(u.n);for(let j=0;j<shapes.length;j++){let b=shapes[j],q=ss[j],n=j===shapes.length-1?remaining:Math.min(remaining,Math.round(b.n));remaining-=n;if(n<=0)continue;ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.a);if(u.rout)ctx.globalAlpha=.66;if(k<.58){ctx.fillStyle=colors[u.side]+"bd";ctx.fillRect(-b.geometry.d/2,-b.geometry.w/2,b.geometry.d,b.geometry.w);ctx.strokeStyle="#e5ddbd9e";ctx.lineWidth=.65/k;ctx.beginPath();ctx.moveTo(b.geometry.d/2,-b.geometry.w/2);ctx.lineTo(b.geometry.d/2,b.geometry.w/2);ctx.stroke()}else{if(t.mount)n=Math.max(1,Math.round(n/t.crew));let cols=Math.max(1,Math.min(n,Math.round(b.geometry.cols))),rows=Math.ceil(n/cols),stride=k<1.35?Math.max(2,renderQuality):renderQuality;for(let i=0;i<n;i+=stride){let x=b.geometry.d/2-(Math.floor(i/cols)+.5)*b.geometry.d/rows,y=(i%cols+.5-cols/2)*b.geometry.w/cols;warrior(u,t,x,y,j*1000+i,sec,k,q.cohesion,stamp)}}ctx.restore()}}
 function drawDiagnostics(s,u,k){let mode=layer.value,link=u.link||{},shapes=E.bodies(u),ss=E.sectors(u);if(["pressure","contacts","cohesion"].includes(mode)){for(let i=0;i<shapes.length;i++){let b=shapes[i],q=ss[i],alpha=mode==="contacts"?q.contact>0?.65:0:mode==="pressure"?clamp(q.pressure*.7,0,.8):.48;if(!alpha)continue;ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.a);ctx.fillStyle=mode==="cohesion"?"hsla("+q.cohesion*1.1+",65%,40%,.42)":"rgba(163,59,39,"+alpha+")";ctx.fillRect(-b.geometry.d/2,-b.geometry.w/2,b.geometry.d,b.geometry.w);ctx.strokeStyle="#f3e9ce";ctx.lineWidth=1/k;ctx.strokeRect(-b.geometry.d/2,-b.geometry.w/2,b.geometry.d,b.geometry.w);ctx.restore()}}
 if(mode==="isolation"||mode==="crowding"){let q=mode==="isolation"?link.isolation||0:Math.max(link.congestion||0,u.delay==="crowding"?.75:0);if(q>.02){ctx.fillStyle="rgba(149,63,37,"+clamp(q*.65,.1,.65)+")";ctx.beginPath();ctx.arc(u.x,u.y,Math.max(16,E.dims(u).w*.65),0,Math.PI*2);ctx.fill()}}
 if(mode==="passages"&&u.side===0){let a=u.order.path?.[0];if(a){let q=E.dist(u,a),f=Math.min(1,42/Math.max(1,q)),x=u.x+(a.x-u.x)*f,y=u.y+(a.y-u.y)*f;ctx.strokeStyle=u.navStatus==="blocked"||u.navStatus==="wait"?"#a74831":"#416b55";ctx.lineWidth=2/k;ctx.beginPath();ctx.moveTo(u.x,u.y);ctx.lineTo(x,y);ctx.stroke()}let back=E.dims(u).d/2+14;ctx.strokeStyle=link.blocked>.4?"#a74831":"#416b55";ctx.lineWidth=1.5/k;ctx.beginPath();ctx.moveTo(u.x,u.y);ctx.lineTo(u.x-Math.cos(u.a)*back,u.y-Math.sin(u.a)*back);ctx.stroke()}}
 let fogOverlay=null,fogStamp="";
 function coverage(s){let stamp=s.seed+"|"+s.time+"|"+s.units.filter(u=>u.side===0&&E.alive(u)).map(u=>Math.round(u.x/20)+":"+Math.round(u.y/20)).join(",");if(fogOverlay&&stamp===fogStamp)return fogOverlay;fogStamp=stamp;fogOverlay=document.createElement("canvas");fogOverlay.width=field().W;fogOverlay.height=field().H;let g=fogOverlay.getContext("2d"),friends=s.commandHierarchy?[headquarters(E,s)].filter(Boolean):s.units.filter(u=>u.side===0&&E.alive(u)&&!u.rout);g.fillStyle="#293d4670";for(let y=0;y<field().H;y+=35)for(let x=0;x<field().W;x+=35){let p={x:x+17.5,y:y+17.5,type:"spear"};if(!friends.some(u=>E.lineOfSight(s.terrain,u,p,E.spec(u).horse?460:350)))g.fillRect(x,y,35,35)}return fogOverlay}
 function footprint(u,x,y,a,ghost=false){let d=E.dims(u);ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.strokeStyle=ghost?colors[u.side]:"#ede6bf";ctx.lineWidth=(ghost?1.5:2)/scale();ctx.setLineDash(ghost?[4/scale(),4/scale()]:[]);if(u.form==="wedge"&&!E.spec(u).mount){wedgeOutline(d);ctx.stroke()}else{ctx.strokeRect(-d.d/2,-d.w/2,d.d,d.w);ctx.beginPath();ctx.moveTo(d.d/2,-d.w/2);ctx.lineTo(d.d/2,d.w/2);ctx.stroke()}ctx.setLineDash([]);ctx.restore()}
 function drawGroupFlags(s,b,dpr){ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.font="bold 10px system-ui";ctx.textBaseline="middle";let groups=s.commandHierarchy.groups.map(g=>{let known=knownGroup(s,g),seen=s.units.filter(u=>g.ids.includes(u.id)&&E.alive(u)&&canSee(s,u)),all=seen.length===g.ids.length,p=all?centre(seen):known;return p?{g,p:projected(p),stale:!all,time:known?.time??0}:null}).filter(Boolean).sort((a,b)=>a.p.y-b.p.y||a.p.x-b.p.x||a.g.id.localeCompare(b.g.id));
 for(let {g,p,stale,time} of groups){if(p.x<b.x-25||p.x>b.x+b.w+25||p.y<b.y-25||p.y>b.y+b.h+25)continue;let label=g.name.length>15?g.name.slice(0,14)+"…":g.name,txt=label+" "+g.ids.length+(stale?" ~":""),w=Math.min(125,Math.ceil(ctx.measureText(txt).width)+16),h=23,x=clamp(p.x-w/2,b.x+2,b.x+b.w-w-2),y=clamp(p.y-15,b.y+4,b.y+b.h-h-4);
 let candidates=[{x,y}];for(let i=1;i<=8;i++){let dy=(i%2?1:-1)*Math.ceil(i/2)*26;candidates.push({x,y:clamp(y+dy,b.y+4,b.y+b.h-h-4)},{x:clamp(x-w-5,b.x+2,b.x+b.w-w-2),y:clamp(y+dy,b.y+4,b.y+b.h-h-4)},{x:clamp(x+w+5,b.x+2,b.x+b.w-w-2),y:clamp(y+dy,b.y+4,b.y+b.h-h-4)})}let q=candidates.find(q=>!groupMarkers.some(v=>q.x<v.x+v.w+3&&q.x+w+3>v.x&&q.y<v.y+v.h+3&&q.y+h+3>v.y))||candidates[0];x=q.x;y=q.y;ctx.strokeStyle=stale?"#6f795f":"#435e64";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(x+w/2,y+h/2);ctx.stroke();ctx.fillStyle=commandFocus===g.id?"#38584e":stale?"#64776c":"#315f79";ctx.fillRect(x,y,w,h);ctx.strokeStyle="#e4d8b5";if(stale)ctx.setLineDash([3,2]);ctx.strokeRect(x+.5,y+.5,w-1,h-1);ctx.setLineDash([]);ctx.fillStyle="#f4e7c8";ctx.fillText(txt,x+6,y+h/2,w-10);groupMarkers.push({id:g.id,x,y,w,h})}ctx.restore()}
 function draw(){const serial=paintSerial,started=performance.now();try{return drawFrame()}finally{if(paintSerial!==serial)research?.frameComplete?.(performance.now()-started)}}
 function drawMapMargin(o,k){
  const w=canvas.clientWidth,h=canvas.clientHeight,e=fieldExtent();
  const right=o.x+e.w*k,bottom=o.y+e.h*k;
  ctx.fillStyle="#24271f";ctx.fillRect(0,0,w,h);
  if(o.x<=0&&o.y<=0&&right>=w&&bottom>=h)return;
  ctx.save();
  // Map ticks mark 20 m. Extend every fifth mark for 100 m.
  const ruler=(x,y,length,angle,sign)=>{
   ctx.save();ctx.translate(x,y);ctx.rotate(angle);
   ctx.fillStyle="#b69c69";ctx.fillRect(0,sign*2,length,sign);
   ctx.fillStyle="#887451";
   const step=20*k;
   for(let i=0;i*step<=length;i++)ctx.fillRect(Math.round(i*step),4*sign,1,sign*(i%5?4:10));
   ctx.restore();
  };
  if(o.x>0)ruler(o.x,o.y,e.h*k,Math.PI/2,1);
  if(right<w)ruler(right,o.y,e.h*k,Math.PI/2,-1);
  if(o.y>0)ruler(o.x,o.y,e.w*k,0,-1);
  if(bottom<h)ruler(o.x,bottom,e.w*k,0,1);
  ctx.restore();
 }
 function drawFrame(){if(!state||$("battle").hidden){terrainPipeline?.dispose();return;}let s=screen(),k=scale();if(!k)return;if(play&&(playing||play.trace)&&frame<play.frames.length-1){let next=play.frames[frame+1],t=clamp(acc/1000,0,1);if(nextFramePlay!==play||nextFrameIndex!==frame){nextFramePlay=play;nextFrameIndex=frame;nextFrameMap=new Map(next.units.map(u=>[u.id,u]))}let by=nextFrameMap;s={...s,time:s.time+(next.time-s.time)*t,units:s.units.map(u=>{let v=by.get(u.id);if(!v||!canSee(next,v))return u;let da=Math.atan2(Math.sin(v.a-u.a),Math.cos(v.a-u.a));return {...u,x:u.x+(v.x-u.x)*t,y:u.y+(v.y-u.y)*t,a:u.a+da*t}})}}groupMarkers=[];let strategic=!!s.commandHierarchy&&!studySession&&!observer&&k<.48,b=atlasArea(),stamp=[b.x,b.y,b.w,b.h,canvas.clientWidth,canvas.clientHeight].join(":");if(stamp!==layoutStamp){layoutStamp=stamp;$("mapwrap").style.setProperty("--field-top",b.y+"px");$("mapwrap").style.setProperty("--field-bottom",Math.max(8,canvas.clientHeight-b.y-b.h)+"px");$("mapwrap").style.setProperty("--field-right",Math.max(8,canvas.clientWidth-b.x-b.w)+"px")}let dpr=canvas.width/canvas.clientWidth,o=origin(),tactical=tacticalActive();paintedInput={o:{...o},k,portrait:portrait(),tactical,s,H:field().H,W:field().W,serial:++paintSerial,area:{...b}};if(cameraTrace){
 const sample={o,k,dpr,tactical,portrait:paintedInput.portrait,w:canvas.clientWidth,h:canvas.clientHeight};
 const previous=cameraTrace.painted.at(-1);
 if(!previous||previous.o.x!==o.x||previous.o.y!==o.y||previous.k!==k||previous.dpr!==dpr||previous.tactical!==tactical||previous.portrait!==sample.portrait||previous.w!==sample.w||previous.h!==sample.h)
  cameraTrace.painted.push({at:performance.now(),serial:paintSerial,...sample});
 }const orderInk=!play&&phase==="plan"&&!studySession?research?.orderInk?.({ctx,projected,dpr,s,selected,
  draftMarch:!stageRule&&(mode==="move"||mode==="run")&&!intentOptions().navigation}):null;
 regimentSprites.begin(s,!!play,k>=DETAIL_ZOOM&&!research&&!studySession,play?.frames[frame+1]?.shots);
 let painted=null;if(research){let visible=s.units.filter(u=>E.alive(u)&&canSee(s,u));ctx.save();try{painted=research.present({s,visible,canvas,camera:{k,o,dpr,portrait:portrait(),tactical},phase,layer:layer.value,selected:[...selected],commandable:own().map(u=>u.id),orders,projected,unproject:world,playing,frame,lastFrame:play?play.frames.length-1:null,paletteAlt,study:!!studySession});}finally{ctx.restore()}if(tactical){terrainPipeline?.dispose();if(!painted){dirty=true;return}research.overlay({ctx,s,visible,painted,projected,selected,orders,draft,colors,k,dpr,phase,playing,observer,sighting,canSee,orderInk});$("scale").textContent=Math.round(80/k)+" м · 60°";return}}ctx.setTransform(dpr,0,0,dpr,0,0);if(!painted){if(state.custom&&!research)drawMapMargin(o,k);else{ctx.fillStyle="#8d9872";ctx.fillRect(0,0,canvas.clientWidth,canvas.clientHeight)}}ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="medium";ctx.translate(o.x,o.y);ctx.scale(k,k);if(portrait()){ctx.translate(field().H,0);ctx.rotate(Math.PI/2)}let layeredFrame=null;let geoStart=performance.now(),corner1=world({x:0,y:0}),corner2=world({x:canvas.clientWidth,y:canvas.clientHeight}),sx=clamp(Math.floor(Math.min(corner1.x,corner2.x)),0,field().W),sy=clamp(Math.floor(Math.min(corner1.y,corner2.y)),0,field().H),ex=clamp(Math.ceil(Math.max(corner1.x,corner2.x)),0,field().W),ey=clamp(Math.ceil(Math.max(corner1.y,corner2.y)),0,field().H),rect={sx,sy,ex,ey},source=terrainPipeline?(painted||studySession?(terrainPipeline.dispose(),"stock"):terrainPipeline.sync(s,{width:field().W,height:field().H,mode:layer.value,scope:battleId,startedAt:terrainEntryAt})):"stock",nativePilot=source==="native",approvedTerrain=(!painted&&ex>sx&&ey>sy)?renderApprovedTerrain(ctx,s,{width:field().W,height:field().H,mode:layer.value,scale:k,clip:rect,beforeRaster:source==="approved"?()=>{layeredFrame=terrainPipeline.begin(ctx,rect,terrainDensity(k,dpr,terrainPipeline.quality.profile));return !!layeredFrame}:null}):null,mapImage=painted||approvedTerrain?null:terrain(s,nativePilot);if(approvedTerrain)canvas.dataset.approvedTerrain=approvedTerrain;else delete canvas.dataset.approvedTerrain;if(mapImage?.dataset.paintStyle)canvas.dataset.mapStyle=mapImage.dataset.paintStyle;else delete canvas.dataset.mapStyle;if(mapImage&&ex>sx&&ey>sy){
  if(nativePilot)layeredFrame=terrainPipeline.begin(ctx,rect,terrainDensity(k,dpr,terrainPipeline.quality.profile));
  if(!layeredFrame)ctx.drawImage(mapImage,sx,sy,ex-sx,ey-sy,sx,sy,ex-sx,ey-sy);
  if(nativePilot){ctx.save();terrainAnnotations(ctx,s);ctx.restore()}
 }
 const terrainStatus=terrainPipeline?.status;
 if(terrainStatus)canvas.dataset.terrainPilot=JSON.stringify(terrainStatus);else delete canvas.dataset.terrainPilot;refreshTerrainSettings();if(!painted&&mapImage&&layer.value!=="height"&&layer.value!=="pass"){drawAlderRoad(ctx,s,k,E.riverX,nativePilot&&source==="native");drawBridge(ctx,s.terrain.roadCrossing,k,{sx,sy,ex,ey});if(!layeredFrame)drawCroftHouses(ctx,s.terrain.crofts,k,{sx,sy,ex,ey})}if(painted){for(const q of s.terrain.stakes||[]){ctx.fillStyle="#68523d";ctx.fillRect(q.x-q.w/2,q.y-q.h/2,q.w,q.h)}for(const q of s.objective?.zones||[]){ctx.save();ctx.setLineDash([9/k,7/k]);ctx.strokeStyle="#e6d29c";ctx.lineWidth=1.6/k;ctx.beginPath();ctx.arc(q.x,q.y,q.r,0,Math.PI*2);ctx.stroke();ctx.restore()}}if(["crossing","assault"].includes(s.objective?.mission)){
  const z=s.objective.zones[0];
  ctx.save();ctx.setLineDash([]);ctx.beginPath();ctx.arc(z.x,z.y,z.r*.5,0,Math.PI*2);
  ctx.strokeStyle="#33280d99";ctx.lineWidth=3.6/k;ctx.stroke();
  ctx.strokeStyle="#fff1b9";ctx.lineWidth=1.6/k;ctx.stroke();ctx.restore();
 }
 profileSample("geography",geoStart);if(!studySession&&phase==="plan"&&state.commandHierarchy){for(let packet of orders.__historical||[]){let g=commandNodes(state).find(v=>v.id===packet.group),units=g?g.ids:[];if(!units.length)continue;let p=knownGroup(state,g);if(!p)continue;ctx.strokeStyle="#eed4a0";ctx.lineWidth=3/k;ctx.setLineDash([8/k,5/k]);ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(packet.anchor.x,packet.anchor.y);ctx.stroke();ctx.beginPath();ctx.arc(packet.anchor.x,packet.anchor.y,35,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);ctx.save();ctx.translate(packet.anchor.x,packet.anchor.y);if(portrait())ctx.rotate(-Math.PI/2);ctx.scale(1/k,1/k);ctx.font="bold 10px system-ui";ctx.fillStyle="#544a35";ctx.fillText(g.name.slice(0,22),6,-8);ctx.restore();}}if(studySession){for(let u of s.units){let p=u.studyFrom;if(!p||E.dist(p,u)<5)continue;ctx.strokeStyle=colors[u.side]+"bb";ctx.lineWidth=2/k;ctx.setLineDash([6/k,4/k]);ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(u.x,u.y);ctx.stroke();ctx.setLineDash([])}}if(layer.value==="visibility")ctx.drawImage(coverage(screen()),0,0);if(s.fog&&!observer&&!s.commandHierarchy){for(let q of Object.values(s.known?.[0]||{})){if(s.vision?.[0]?.includes(q.id))continue;ctx.save();ctx.globalAlpha=.65;ctx.strokeStyle="#786b5d";ctx.setLineDash([4/k,3/k]);ctx.lineWidth=1.5/k;ctx.beginPath();ctx.arc(q.x,q.y,13/k,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);ctx.translate(q.x,q.y);if(portrait())ctx.rotate(-Math.PI/2);ctx.fillStyle="#574a40";ctx.font=(12/k)+"px system-ui";ctx.fillText("?",-3/k,4/k);ctx.restore()}}if(phase==="deploy"){ctx.fillStyle="#315f791b";ctx.fillRect(0,0,field().W*.4,field().H);ctx.strokeStyle="#315f79";ctx.lineWidth=1/k;ctx.setLineDash([5/k,4/k]);ctx.strokeRect(0,0,field().W*.4,field().H);ctx.setLineDash([])}
 if(state.astra){
  const ids=new Set(s.units.filter(u=>canSee(s,u)).map(u=>u.id));
  const trace=formationTrace(s),paintBox={sx,sy,ex,ey};
  canvas.dataset.astraActors=String(paintAstra(ctx,trace,s.time,paintBox,ids));
 }else delete canvas.dataset.astraActors;
 if(layeredFrame||nativePilot)terrainPipeline.finish(ctx,layeredFrame,rect);
 if(layeredFrame&&source==="approved")paintApprovedAnnotations(ctx,s,k);
 if(terrainStatus&&source!=="stock")canvas.dataset.layeredTerrain=JSON.stringify({...terrainStatus,active:!!layeredFrame});else delete canvas.dataset.layeredTerrain;
 if(inFootTraining()&&play?.pilot)canvas.dataset.footTrainingActors=String(play.pilot.approvedArt.painter(ctx,s.time,{sx,sy,ex,ey}));
 else delete canvas.dataset.footTrainingActors;
 if(s.commandHierarchy&&!observer&&!s.result&&!strategic){for(let g of s.commandHierarchy.groups){let r=knownGroup(s,g);if(!r||s.units.some(u=>g.ids.includes(u.id)&&canSee(s,u)))continue;ctx.save();ctx.translate(r.x,r.y);if(portrait())ctx.rotate(-Math.PI/2);ctx.scale(1/k,1/k);ctx.strokeStyle="#e5d9b6";ctx.fillStyle="#344a4be0";ctx.setLineDash([3,3]);ctx.fillRect(-18,-10,36,20);ctx.strokeRect(-18,-10,36,20);ctx.setLineDash([]);ctx.fillStyle="#f0e5c8";ctx.textAlign="center";ctx.font="9px system-ui";ctx.fillText(g.name.slice(0,16),0,-15);ctx.fillText("~ "+Math.round(r.time)+"с",0,3);ctx.restore()}}
 for(const u of s.units){if(!E.alive(u)||!canSee(s,u))continue;let v=projected(u),pad=Math.max(60,E.dims(u).w*k);if(v.x< -pad||v.x>canvas.clientWidth+pad||v.y< -pad||v.y>canvas.clientHeight+pad)continue;let t=E.spec(u),g=E.dims(u),selectedUnit=selected.has(u.id);if(selectedUnit||layer.value==="range"&&t.range){if(t.range){ctx.fillStyle=colors[u.side]+"16";ctx.strokeStyle=colors[u.side]+"70";ctx.lineWidth=1/k;ctx.beginPath();ctx.arc(u.x,u.y,t.range,0,7);ctx.fill();ctx.stroke()}}if((!s.fog||observer||u.side===0)&&(layer.value==="morale"||layer.value==="cohesion"||layer.value==="fatigue")){let value=u[layer.value],v=layer.value==="fatigue"?100-value:value;ctx.fillStyle=`hsla(${v*1.1},60%,45%,.35)`;ctx.beginPath();ctx.arc(u.x,u.y,Math.max(14,g.w*.6),0,7);ctx.fill()}
 if(!play&&phase==="plan"&&u.side===0&&(!strategic||selectedUnit)){
  const assigned=orders[u.id],order=assigned||u.order,pending=assigned?.stages||u.program||[];
  let points=order?.path||[];
  let start=points.at(-1)||u;
  if(pending.length){
   ctx.strokeStyle=colors[u.side]+"a0";ctx.lineWidth=1.2/k;ctx.setLineDash([2/k,5/k]);
   for(let i=0;i<pending.length;i++){
    const next=pending[i];
    let targets=next.path||[];
    if(!targets.length&&next.target!==undefined){const t=sighting(s,next.target);if(t)targets=[t]}
    if(!targets.length)continue;
    if(orderInk)orderInk.add([start,...targets],selectedUnit,"stage");
    else{ctx.beginPath();ctx.moveTo(start.x,start.y);for(const v of targets)ctx.lineTo(v.x,v.y);ctx.stroke()}
    start=targets.at(-1);
    ctx.fillStyle=colors[u.side];ctx.font=(12/k)+"px system-ui";ctx.fillText(String(i+2),start.x+3/k,start.y-3/k);
    footprint({...u,form:next.form||u.form,cols:next.cols||u.cols},start.x,start.y,next.a??E.angle(targets.length>1?targets.at(-2):u,start),true)
   }
   ctx.setLineDash([])
  }
  if(order?.target!==undefined&&(["attack","charge","pursue","shoot"].includes(order.kind)||research?.fullViewport&&order.intentVersion===2&&order.kind==="advance")){
   const target=sighting(s,order.target);if(target)points=[...points,target]
  }
  if(points.length){
   if(orderInk)orderInk.add([u,...points],selectedUnit,assigned?"assigned":"current",order);
   else{
    ctx.beginPath();ctx.moveTo(u.x,u.y);for(const v of points)ctx.lineTo(v.x,v.y);
    if(research?.composition&&s.custom){ctx.strokeStyle="#26342bc9";ctx.lineWidth=4/k;ctx.stroke()}
    ctx.strokeStyle=assigned?(research?.composition&&s.custom?"#ffe5a0":"#efe1ad"):research?.composition&&s.custom?"#d6e7e7":colors[u.side];
    ctx.lineWidth=(assigned?2.4:1.4)/k;
    ctx.setLineDash(assigned?(research?.composition&&s.custom?[6/k,4/k]:[5/k,3/k]):[]);ctx.stroke();ctx.setLineDash([])
   }
   const v=points.at(-1);
   footprint({...u,form:order.form||u.form,cols:order.cols||u.cols},v.x,v.y,order.a??E.angle(points.length>1?points.at(-2):u,v),true)
  }
 }

 let soldierStart=performance.now();if(!state.astra&&!(inFootTraining()&&play?.pilot)&&!painted?.has(u.id))renderRegiment(u,t,k,s.time);if(u.id%5===0)profileSample("soldiers",soldierStart);if(!s.fog||observer||u.side===0)drawDiagnostics(s,u,k);if(selectedUnit&&!strategic&&!research?.fullViewport)footprint(u,u.x,u.y,u.a);if(strategic||research?.composition&&s.custom||state.astra&&play&&k>=14)continue;ctx.save();ctx.translate(u.x,u.y);if(portrait())ctx.rotate(-Math.PI/2);ctx.scale(1/k,1/k);let off=-Math.max(8,g.w*k*.5+3);ctx.strokeStyle="#29382e";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,off+6);ctx.lineTo(0,off-9);ctx.stroke();ctx.fillStyle=colors[u.side];ctx.beginPath();ctx.moveTo(0,off-9);ctx.lineTo(13,off-9);ctx.lineTo(10,off-5);ctx.lineTo(13,off);ctx.lineTo(0,off);ctx.fill();ctx.fillStyle="#f1e6c8";ctx.font="bold 8px system-ui";ctx.fillText(u.type==="guard"?"G":u.id%100+1,2,off-2);if(selectedUnit||k>1){ctx.fillStyle="#273b30";ctx.font="10px system-ui";ctx.textAlign="center";ctx.fillText(fmt(u.n),0,Math.max(12,g.w*k*.5+10))}ctx.restore()}
 if(strategic)drawGroupFlags(s,b,dpr);for(const q of s.shots){if(s.commandHierarchy&&!observer){let u=s.units.find(v=>v.id===q.id);if(!u||!canSee(s,u)||!hqObserves(E,s,{x:q.tx,y:q.ty,side:1,type:"spear"}))continue}else if(s.fog&&!observer&&!s.vision?.[0]?.includes(q.id))continue;let t=clamp((s.time-q.time)/1.7,0,1);ctx.strokeStyle="#544b36aa";ctx.lineWidth=.8/k;for(let i=0;i<7;i++){let x=q.x+(q.tx-q.x)*t+i*.6,y=q.y+(q.ty-q.y)*t-Math.sin(t*Math.PI)*14+i*2;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-(q.tx-q.x)*.06,y-(q.ty-q.y)*.06);ctx.stroke()}}
 if(orderInk)orderInk.paint(draft);
 else if(draft?.length){ctx.strokeStyle="#efe8be";ctx.lineWidth=2/k;ctx.beginPath();ctx.moveTo(draft[0].x,draft[0].y);for(const p of draft)ctx.lineTo(p.x,p.y);ctx.stroke()}
  if(research?.composition&&s.custom&&!studySession)research.commandMarks({ctx,s,visible:s.units.filter(u=>E.alive(u)&&canSee(s,u)),projected,selected,k,dpr,colors,orders,phase,sighting,orderInk});
  $("scale").textContent=Math.round(80/k)+" м · "+(state.astra?"Astra · 1:1":painted?"Миниатюры / схемы":k<.58?"Обзор":"1 знак ≈ "+(k<1.35?Math.max(2,renderQuality):renderQuality)+" б.");$("scale").style.width="auto";
 }
 const fieldBook=mountFieldBook({phaseButton:approvedA&&!research?atlasBattleMenu:null,types,forms:E.forms,roles,allowedForms,layerSelect:layer,beforeOpen(){
  // Release any unfinished pointer gesture before the native modal takes focus.
  // Committed drafts, selection, camera and radial order logic remain untouched.
  if(gesture||pointers.size){clearRadial(gesture);gesture=null;draft=null;const active=[...pointers.keys()];pointers.clear();for(const id of active)if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);dirty=true}
 }});
 function loop(ts){if(standbyAstra&&$("battle").hidden)releaseStandby();if(briefing&&prepareBeforePlay()){last=ts;requestAnimationFrame(loop);return}let labPainted=false;if(terrainPipeline){const active=!$("battle").hidden&&!!state&&!studySession;if(!active){terrainPipeline.dispose();}else if(terrainPipeline.observe(last?ts-last:16.7,!document.hidden&&(dirty||!!(play&&playing)))){dirty=true}}if(play&&playing&&!document.hidden&&!fieldBook?.open){let dt=last?Math.min(100,ts-last):16.7;intervalAverage=intervalAverage*.92+dt*.08;if(intervalAverage>29)slowFrames++;else slowFrames=Math.max(0,slowFrames-2);if(slowFrames>45&&renderDpr>1.25){renderDpr=Math.max(1.25,renderDpr-.25);slowFrames=0;resize()}acc+=Math.min(100,ts-last)*(+$("speed").value);if(acc>=1000){let n=Math.floor(acc/1000);acc-=n*1000;frame=Math.min(play.frames.length-1,frame+n);update();if(frame===play.frames.length-1){if(phase==="replay"&&replayReturn)finish();else if(phase==="play"&&state.custom&&!observer&&!quietRounds&&!inFootTraining()&&!$("dialog").open&&!document.hidden){
   finish();
  }else{playing=false;update();hint(phase==="play"?"Раунд завершён. Нажмите «К концу» для продолжения.":"Повтор завершён.");quietAtEnd()}}}}last=ts;if(play&&playing&&!fieldBook?.open)dirty=true;if(research?.needsPaint(ts,dirty))dirty=true;if(dirty&&!document.hidden){dirty=false;let started=performance.now();draw();labPainted=true;let end=performance.now();renderAverage=renderAverage*.92+(end-started)*.08;if(renderAverage>11)renderQuality=Math.min(4,renderQuality+1);else if(renderAverage<5)renderQuality=Math.max(1,renderQuality-1);if(performance.getEntriesByName("banners:render").length>=240)performance.clearMeasures("banners:render");performance.measure("banners:render",{start:started,end})}if(performanceLab.active)performanceLab.frame(ts,!$("battle").hidden&&!!state&&!document.hidden,labPainted);requestAnimationFrame(loop)}requestAnimationFrame(loop);
loadAstraSaved.then(syncResumeButtons);
})(E,installMobileRuntime);
