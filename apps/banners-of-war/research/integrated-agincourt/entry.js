import {initArt,paintArt,pendingArt,advanceReliefDetail,reliefDetailStep,releaseRelief,reliefResources,reliefSurfaceBytes,loseReliefForReview,setMotionDiagnosticForReview} from '../battlefield-identity/battle-art.js';
import {E} from '../../engine.js';
import {renderHeight} from '../battlefield-identity/terrain-tiles.js';
import {extent,project,unproject,overlay} from './tactical-camera.js';
import {commandMarks} from './composition-marks.js';
import {mountCommandHUD,updateCommandHUD,standardMarks} from './command-hud.js';
// Loaded only by the loopback research server. No production registration.
const supported=new Set(['spear','sword','archer','knight','lightHorse','guard']);
const button=document.createElement('button');button.id='integrated-view';button.type='button';button.hidden=true;button.textContent='Диорама: загрузка';
document.querySelector('.maptools').append(button);
const cameraButton=document.createElement('button');cameraButton.id='integrated-camera';cameraButton.type='button';cameraButton.hidden=true;cameraButton.textContent='60°';cameraButton.setAttribute('aria-label','Тактическая камера 60 градусов');button.after(cameraButton);
const status=document.createElement('output');status.id='integrated-status';status.setAttribute('aria-live','polite');status.style.cssText='display:block;max-width:180px;font-size:11px;color:#efe7d4;background:#273b30;padding:3px 5px';button.after(status);status.hidden=true;
const params=new URLSearchParams(location.search);
 const hud=params.get('interfaceArt')==='command-hud';
 let authoredSurface=hud&&params.get('surface')==='authored';
 let relief=hud&&params.get('surface')==='relief',reliefReference=false,reliefError=null,reliefPipeline='cache';
 const living=!hud&&params.get('fieldArt')==='living-tactical-atlas';
 if(living)document.documentElement.dataset.livingTacticalAtlas='true';
 let composition=!hud&&(living||params.get('fieldArt')==='ashford-atlas');
 function applyComposition(){document.documentElement.dataset.battleComposition=composition?'atlas':'original';wake=true}
 document.documentElement.dataset.battleComposition=composition?'atlas':'original';
 if(hud){document.documentElement.dataset.commandHud='true';if(relief)document.documentElement.dataset.alderPresentation='true';const css=document.createElement('link');css.rel='stylesheet';css.href='./research/integrated-agincourt/command-hud.css';document.head.append(css);await new Promise((ok,fail)=>{css.onload=ok;css.onerror=()=>fail(Error('Command HUD stylesheet unavailable'))});}
 if(!hud&&(composition||params.get('compositionReview')==='1')){
 const compositionCSS=document.createElement('link');compositionCSS.rel='stylesheet';compositionCSS.href='./research/integrated-agincourt/composition.css';document.head.append(compositionCSS);
 await new Promise((ok,fail)=>{compositionCSS.onload=ok;compositionCSS.onerror=()=>fail(Error('Composition stylesheet unavailable'))});
 }
 let ready=false,active=new URLSearchParams(location.search).get('view')!=='schematic',failed=null,last=null,lastPaint=0,enabled=false,wake=true,terrainRef=null,terrainHash='';
let comparisonFrame=null;
 const retry=document.createElement('button');retry.type='button';retry.id='relief-retry';retry.textContent='Повторить Relief';retry.hidden=true;status.after(retry);
 function suspendRelief(reason){releaseRelief();relief=false;reliefReference=false;reliefError=String(reason);retry.hidden=false;wake=true;status.textContent='Relief недоступен · Control: '+reliefError}
 retry.onclick=()=>{releaseRelief();relief=true;reliefError=null;retry.hidden=true;wake=true};
 window.addEventListener('pagehide',releaseRelief);window.addEventListener('pageshow',()=>{wake=true});
let tacticalRequested=false,markerRound=-1,markers={},paintSequence=0;
const canvas=document.querySelector('#map');
const compositorRequested=hud&&relief&&params.get('compositor')==='separation';
const compositorLayer=compositorRequested?{enabled:true,canvas:document.createElement('canvas'),overscanX:60,overscanY:30,staticBuilds:0,staticBuildAttempts:0,transformUpdates:0,ready:false}:null;
if(compositorLayer){
 const mapwrap=document.getElementById('mapwrap'),layer=compositorLayer.canvas;
 layer.id='bow-compositor-static';layer.setAttribute('aria-hidden','true');
 layer.style.cssText='position:absolute;z-index:0;pointer-events:none;visibility:hidden;transform:translate3d(0,0,0);transform-origin:0 0;will-change:transform;display:block';
 mapwrap.insertBefore(layer,canvas);canvas.style.position='absolute';canvas.style.inset='0';canvas.style.zIndex='1';
}
function toggleLabel(){button.textContent=active?'Диорама':'Схема';button.setAttribute('aria-pressed',String(active));cameraButton.hidden=!enabled||!active||!ready;cameraButton.setAttribute('aria-pressed',String(tacticalRequested));cameraButton.textContent=tacticalRequested?'Обзор':'60°'}
initArt(canvas).then(()=>{ready=true;wake=true;toggleLabel()}).catch(e=>{failed=String(e);active=false;wake=true;toggleLabel();status.textContent='Ресурсы недоступны: '+failed});
button.onclick=()=>{if(!ready||failed)return;active=!active;if(!active)tacticalRequested=false;wake=true;toggleLabel();document.querySelector('#fit').click()};
cameraButton.onclick=()=>{if(!ready||!active||failed)return;tacticalRequested=!tacticalRequested;wake=true;toggleLabel();document.querySelector('#fit').click()};
function hash(s){let v=2166136261;for(let i=0;i<s.length;i++){v=Math.imul(v^s.charCodeAt(i),16777619)}return (v>>>0).toString(16)}
function fingerprint(s){return hash(JSON.stringify([s.time,s.round,s.result,s.units.map(u=>[u.id,u.side,u.type,u.x,u.y,u.a,u.n,u.v,u.contact,u.morale,u.cohesion,u.fatigue,u.rout,u.form,u.cols,u.order,u.sectors])]))}
let audio=null;
globalThis.__bowIntegratedPreview={
 update({state,study,observer,phase,audioPilotEligible,battleId,branchId,network}){enabled=(state?.historical?.id==='agincourt'||!!state?.custom)&&!study;audio?.updateContext({eligible:!!audioPilotEligible&&!!state?.custom&&!state.custom.campaign&&!state.commandHierarchy&&!observer&&!study&&!network&&phase!=='setup',battleId,branchId,phase});button.hidden=!enabled;status.hidden=!enabled;cameraButton.hidden=!enabled||!active||!ready},
 tactical(s,layer,paletteAlt){return !!(enabled&&active&&ready&&!failed&&tacticalRequested&&(s?.historical?.id==='agincourt'||!!s?.custom)&&!s.commandHierarchy&&layer==='normal'&&!paletteAlt)},
 get focusScale(){return relief&&!reliefReference&&terrainRef?.geography==='alder-reach-v1'?14:6.4},
 reliefLost(){suspendRelief('WebGL context lost')},
 get composition(){return composition||hud}, get fullViewport(){return hud&&document.documentElement.dataset.hudBattle==='true'}, intentCommand:living||hud, hudUpdate:hud?updateCommandHUD:null, extent,project,unproject,
 overlay(args){overlay({...args,composition:(composition||hud)&&!!args.s.custom,standard:hud});if(hud&&args.s.custom)standardMarks(args);else if(composition&&args.s.custom)commandMarks(args)},
 commandMarks:hud?standardMarks:commandMarks,
 needsPaint(ts,dirty){
  if(wake){wake=false;return true}
  if(!enabled||!active||!ready||failed)return false;
  if(!dirty&&relief&&reliefPipeline==='cache'){
   try{if(advanceReliefDetail(ts))return true}
   catch(e){suspendRelief(e);return true}
  }
  return ts-lastPaint>180&&(last?.reason==='preparing terrain'||pendingArt()>0||((hud||composition||params.get('compositionReview')==='1')&&last?.stats?.terrain?.miss>0))
 },
 present({s,visible,canvas,camera,phase,layer,selected,commandable,orders,projected,unproject,playing,frame,lastFrame,paletteAlt,study}){
  lastPaint=performance.now();if(params.get('compositionReview')==='1')comparisonFrame=playing?null:s;const F=E.forState(s),before=fingerprint(s),{k,o,dpr,portrait,tactical}=camera,w=canvas.clientWidth,h=canvas.clientHeight;
  if(terrainRef!==s.terrain){terrainRef=s.terrain;terrainHash=hash(JSON.stringify(s.terrain))}
  const expected=visible.filter(u=>supported.has(u.type)&&!u.pendingArrival);
  const fallback=visible.filter(u=>!supported.has(u.type)||u.pendingArrival);
  const units=visible.map(u=>({id:u.id,side:u.side,type:u.type,n:u.n,x:u.x,y:u.y,a:u.a,projected:projected(u),form:u.form,rout:!!u.rout,escaped:!!u.escaped,contact:u.contact,order:u.order?.kind,ammo:u.ammo}));
  const center=tactical?unproject({x:w/2,y:h/2}):null;
  const cam={axis:tactical?'tactical':portrait?'tall':'wide',mode:'C',k,u:(w/2-o.x)/k-((portrait||tactical)?F.H:0),v:(h/2-o.y)/k,x:center?.x??(portrait?(h/2-o.y)/k:(w/2-o.x)/k),y:center?.y??(portrait?F.H-(w/2-o.x)/k:(h/2-o.y)/k)};
  if(phase==='play'&&s.round!==markerRound){markerRound=s.round;markers={}}if(phase==='play'&&playing){if(s.shots?.some(q=>visible.some(u=>u.id===q.id)))markers.ranged??=frame;if(visible.some(u=>u.contact>0&&u.type==='sword'))markers.infantry??=frame;if(visible.some(u=>u.rout))markers.retreat??=frame}last={paintSequence:++paintSequence,phase,playing,frame,lastFrame,markers:{...markers},combat:{ranged:!!s.shots?.some(q=>visible.some(u=>u.id===q.id)),melee:visible.some(u=>u.contact>0&&u.type==='sword')},time:s.time,round:s.round,result:s.result,signature:before,terrainHash,camera:{k,o,dpr,portrait,tactical},art:false,units,selected:[...selected],commandable:[...commandable],roundTripMax:Math.max(0,...units.map(u=>{let q=unproject(u.projected);return Math.hypot(q.x-u.x,q.y-u.y)})),orders:JSON.parse(JSON.stringify(orders)),fallback:fallback.map(u=>u.id),stats:null,reason:null};
  if(!enabled||!active||!ready||failed||layer!=='normal'||paletteAlt||study){last.reason=failed||(!ready?'loading':layer!=='normal'?'diagnostic layer':paletteAlt?'alternative palette':'schematic');status.textContent=failed?'Схема · ошибка ресурсов':active&&!ready?'Загрузка миниатюр':'Схематический атлас';return null}
  try{
   // Visibility comes from the native UI. Unsupported troops use native renderRegiment.
   // No independently advancing state, no substitution of crossbows with longbows.
   const ids=new Set(visible.map(u=>u.id)),drawState={...s,presentationPipeline:reliefPipeline,presentationSurface:relief&&s.terrain.geography==='alder-reach-v1'?(reliefReference?'alder-relief-reference':'alder-relief'):null,presentationTerrainKey:(s.historical?.id||'custom')+'|'+terrainHash,presentationComposition:hud&&s.custom?(authoredSurface&&s.seed==='Ashford muster'&&s.terrain.kind==='plain'?'authored-surface':'command-hud'):composition&&s.custom?(living?'living-tactical-atlas':'ashford-atlas'):null,units:expected,shots:(s.shots||[]).filter(q=>ids.has(q.id))};
   const stats=paintArt(drawState,{w,h,d:dpr},cam,compositorLayer);
   if(stats.terrain.uncovered>0){last.reason='preparing terrain';status.textContent='Подготовка поверхности';if(tactical)return new Set(expected.map(u=>u.id));return null}
   if(before!==fingerprint(s))throw Error('Renderer mutated authoritative state');
   const represented=new Map((stats.regiments||[]).map(r=>[r.id,r.represented]));
   for(const u of expected)if(represented.get(u.id)!==Math.round(u.n))throw Error('Representation mismatch '+u.id);
   last.art=true;last.composition=hud&&s.custom?'command-hud':composition&&s.custom?(living?'living-tactical-atlas':'ashford-atlas'):'original';last.stats={...stats};last.covered=expected.map(u=>u.id);last.immutable=true;
   status.textContent=reliefError?'Relief недоступен · Control: '+reliefError:(tactical?'60° · ':'Диорама · ')+(fallback.length?fallback.length+' полка в схеме (нет ресурса)':'все видимые полки');
   return new Set(last.covered);
  }catch(e){if(relief){suspendRelief(e);last.reason=reliefError;return tactical?new Set(expected.map(u=>u.id)):null}failed=String(e);active=false;tacticalRequested=false;wake=true;last.reason=failed;status.textContent='Схема · '+failed;toggleLabel();return null}
 },
 frameComplete(ms){if(last?.art)last.fullFrameCpuMs=ms},
 receipt(){return last?JSON.parse(JSON.stringify(last)):null}
};
// Read-only evidence, no synthetic orders or state injection.
globalThis.integratedQA={receipt:()=>globalThis.__bowIntegratedPreview.receipt(),compositorSample:()=>last?.stats?.compositor?JSON.parse(JSON.stringify(last.stats.compositor)):null};
if(params.get('compositionReview')==='1'){
 // Exact paused frame; separate from derived pixel coordinates.
 globalThis.integratedQA.compositionFrame=()=>comparisonFrame?JSON.parse(JSON.stringify(comparisonFrame)):null;
 // Review-only switch changes presentation, never authority, selection or camera.
 if(hud&&params.get('surface')==='relief'){
 globalThis.integratedQA.setReliefReference=value=>{if(typeof value!=='boolean')throw Error('Invalid review selection');relief=true;reliefReference=value;wake=true};
 globalThis.integratedQA.setReliefPipeline=value=>{if(!['direct','cache'].includes(value))throw Error('Invalid pipeline');reliefPipeline=value;wake=true};
 globalThis.integratedQA.setMotionLayers=value=>{
  if(!value||typeof value.vegetation!=='boolean'||typeof value.miniatures!=='boolean')throw Error('Invalid motion layer mask');
  setMotionDiagnosticForReview({enabled:true,skipVegetation:!value.vegetation,skipMiniatures:!value.miniatures});wake=true
 };
 globalThis.integratedQA.cameraInputTrace=active=>canvas.cameraInputTrace(active);
 globalThis.integratedQA.reliefDetailStep=reliefDetailStep;
 globalThis.integratedQA.reliefResources=reliefResources;
 globalThis.integratedQA.reliefSurfaceBytes=reliefSurfaceBytes;
 globalThis.integratedQA.loseRelief=loseReliefForReview;
 }
 if(hud&&params.get('surface')==='authored')globalThis.integratedQA.setSurface=value=>{if(!['control','authored-surface'].includes(value))throw Error('Unknown review surface');authoredSurface=value==='authored-surface';wake=true};
 // Small read-only sample avoids serializing the full receipt on every RAF.
 globalThis.integratedQA.compositionSample=()=>last?{sequence:last.paintSequence,art:last.art,playing:last.playing,frame:last.frame,time:last.time,style:last.stats?.fieldStyle,trees:last.stats?.environment?.trees,drawMs:last.stats?.drawMs,groundMs:last.stats?.groundMs,gpuSubmitMs:last.stats?.terrain?.gpuSubmitMs,fullFrameCpuMs:last.fullFrameCpuMs,glCallMs:last.stats?.terrain?.glCallMs,glResizeMs:last.stats?.terrain?.glResizeMs,glValidationMs:last.stats?.terrain?.glValidationMs,transferMs:last.stats?.terrain?.transferMs,detailStage:last.stats?.terrain?.detailStage,detailStepMs:last.stats?.terrain?.detailStepMs,transfers:last.stats?.terrain?.transfers,gpuRedrawn:last.stats?.terrain?.gpuRedrawn,terrainComposeMs:last.stats?.terrain?.terrainComposeMs,vegetationBuildMs:last.stats?.terrain?.vegetationBuildMs,vegetationDrawMs:last.stats?.terrain?.vegetationDrawMs,vegetationBlits:last.stats?.terrain?.vegetationBlits,vegetationDrawImageCalls:last.stats?.terrain?.vegetationBlits,vegetationBlitSourcePixels:last.stats?.terrain?.vegetationBlitSourcePixels,vegetationBlitDestinationPixels:last.stats?.terrain?.vegetationBlitDestinationPixels,vegetationSurfaceCount:last.stats?.terrain?.vegetationSurfaceCount,vegetationSurfacePixels:last.stats?.terrain?.vegetationSurfacePixels,vegetationSurfaceBytes:last.stats?.terrain?.vegetationSurfaceBytes,vegetationSurfaceMaxWidth:last.stats?.terrain?.vegetationSurfaceMaxWidth,vegetationSurfaceMaxHeight:last.stats?.terrain?.vegetationSurfaceMaxHeight,vegetationVisibleCount:last.stats?.terrain?.vegetationVisibleCount,terrainDrawImageCalls:last.stats?.terrain?.terrainBlits,terrainBlitSourcePixels:last.stats?.terrain?.terrainBlitSourcePixels,terrainBlitDestinationPixels:last.stats?.terrain?.terrainBlitDestinationPixels,terrainSurfaceCount:last.stats?.terrain?.terrainSurfaceCount,terrainSurfacePixels:last.stats?.terrain?.terrainSurfacePixels,terrainSurfaceBytes:last.stats?.terrain?.terrainSurfaceBytes,terrainSurfaceMaxWidth:last.stats?.terrain?.terrainSurfaceMaxWidth,terrainSurfaceMaxHeight:last.stats?.terrain?.terrainSurfaceMaxHeight,drawImageCalls:last.stats?.drawImageCalls,miniatureDrawImageCalls:last.stats?.miniatureDrawImageCalls,miniatureCount:last.stats?.miniatureCount,miniatureSourcePixels:last.stats?.miniatureSourcePixels,miniatureDestinationPixels:last.stats?.miniatureDestinationPixels,miniatureSurfaceCount:last.stats?.miniatureSurfaceCount,miniatureSurfaceBytes:last.stats?.miniatureSurfaceBytes,miniatureSurfaceMaxWidth:last.stats?.miniatureSurfaceMaxWidth,miniatureSurfaceMaxHeight:last.stats?.miniatureSurfaceMaxHeight,drawCalls:last.stats?.drawCalls,detailReady:last.stats?.terrain?.detailReady,quality:last.stats?.terrain?.quality,baseDensity:last.stats?.terrain?.baseDensity,detailDensity:last.stats?.terrain?.detailDensity,cacheBytes:last.stats?.terrain?.cacheBytes,vegetationCacheBytes:last.stats?.terrain?.vegetationCacheBytes,backend:last.stats?.terrain?.backend,camera:last.camera,gpuTimer:last.stats?.terrain?.gpuTimer,reused:last.stats?.terrain?.reused,contacts:last.stats?.localContacts,physicalContact:last.units.some(u=>u.contact>0),miss:last.stats?.terrain?.miss,dpr:last.camera.dpr,compositor:last.stats?.compositor??null}:null;
}
if(new URLSearchParams(location.search).get('commandLayout')==='compact'){
 document.documentElement.dataset.commandLayout='compact';
 const css=document.createElement('link');css.rel='stylesheet';css.href='./research/integrated-agincourt/compact.css';document.head.append(css);
 await new Promise((ok,fail)=>{css.onload=ok;css.onerror=()=>fail(Error('Compact stylesheet unavailable'))});
 // Same native controls and handlers; undo remains reachable without expanding the scrollable sheet.
 const action=document.querySelector('#desk .actionline');
 for(const id of ['undo','redo'])action.insertBefore(document.getElementById(id),document.getElementById('confirm'));
}
if(new URLSearchParams(location.search).get('audioTrial')==='1'){
 const {createAudioTrial}=await import('./audio-trial.js');audio=createAudioTrial();
 Object.assign(globalThis.__bowIntegratedPreview,{audioCue:(id,key)=>audio.cue(id,key),audioHtml:()=>audio.html(),audioBind:()=>audio.bind(),audioStop:()=>audio.stop()});
 globalThis.integratedQA.audioReceipt=()=>audio.stats();window.addEventListener('pagehide',()=>{void audio.stop()});
}
await import('../../app.js');
if(hud){mountCommandHUD();const landscape=document.getElementById('landscape');const option=document.createElement('option');option.value='alder-reach';option.textContent='Ольховый брод · Alder Reach';landscape.append(option);if(params.get('battlefield')==='alder-reach'){landscape.value=option.value;document.getElementById('front').value='field';document.getElementById('seed').value='Alder Reach';document.getElementById('campaign').checked=false;}}
globalThis.integratedQA.ready=true;
if(!hud&&new URLSearchParams(location.search).get('review')==='1'){
 const label=document.createElement('label');label.textContent='Вид: ';const select=document.createElement('select');select.id='review-style';select.setAttribute('aria-label','Визуальный стиль');
 for(const v of ['field','ledger']){const o=document.createElement('option');o.value=v;o.textContent=v==='field'?'Field':'Ledger';select.append(o)}
 if(!living&&params.get('compositionReview')==='1'){const profile=document.createElement('button');profile.id='review-composition';profile.type='button';profile.textContent='Композиция: '+(composition?'Атлас':'Crafted');profile.setAttribute('aria-pressed',String(composition));profile.onclick=()=>{composition=!composition;applyComposition();profile.textContent='Композиция: '+(composition?'Атлас':'Crafted');profile.setAttribute('aria-pressed',String(composition));document.dispatchEvent(new Event('bow-composition-change'))};document.querySelector('header').append(profile)}
 select.value=document.documentElement.dataset.commandStyle||'field';select.onchange=()=>{document.documentElement.dataset.commandStyle=select.value};label.append(select);document.querySelector('header').append(label);
}

// Review-only visual finish of existing Field/Ledger, default source preserved.
if(new URLSearchParams(location.search).get('interfaceArt')==='finished'){
 document.documentElement.dataset.interfaceArt='finished';const css=document.createElement('link');css.rel='stylesheet';css.href='./research/diorama-3d/interface.css';document.head.append(css);
}
