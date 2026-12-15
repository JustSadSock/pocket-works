// Opt-in local performance recording. No network, storage or independent RAF.
const LIMIT=1800, BIN=2, BINS=1001;
const PHASES=new Set(['render','geography','soldiers','round','simulation','workerOverhead','perception','analysis','alternatives','orderGeneration','planning','physics','snapshots']);
const rounded=n=>Math.round(n*100)/100;
export class FrameStats {
 constructor(){this.hist=new Uint32Array(BINS);this.count=0;this.ms=0;this.max=0;this.draws=0;this.slow=0;this.stalls=0}
 add(dt,painted){if(!Number.isFinite(dt)||dt<=0)return;this.count++;this.ms+=dt;this.max=Math.max(this.max,dt);this.draws+=painted?1:0;this.slow+=dt>33.34?1:0;this.stalls+=dt>100?1:0;this.hist[Math.min(BINS-1,Math.floor(dt/BIN))]++}
 quantile(q){if(!this.count)return null;let n=0,rank=Math.ceil(q*this.count);for(let i=0;i<BINS;i++){n+=this.hist[i];if(n>=rank)return i===BINS-1?2000:(i+1)*BIN}return null}
 summary(){return {frames:this.count,visibleMs:rounded(this.ms),rafHz:this.ms?rounded(this.count*1000/this.ms):null,drawHz:this.ms?rounded(this.draws*1000/this.ms):null,p95Ms:this.quantile(.95),p99Ms:this.quantile(.99),maxMs:rounded(this.max),slowFrames:this.slow,stalls:this.stalls,draws:this.draws}}
}
function addMeasure(target,name,ms){const m=target[name]??=( {count:0,sumMs:0,maxMs:0});m.count++;m.sumMs+=ms;m.maxMs=Math.max(m.maxMs,ms)}
const measureSummary=target=>Object.fromEntries(Object.entries(target).map(([k,v])=>[k,{count:v.count,totalMs:rounded(v.sumMs),meanMs:rounded(v.sumMs/v.count),maxMs:rounded(v.maxMs)}]));
export class LabRecorder{
 constructor({capacity=LIMIT,context=()=>({}),clock=()=>performance.now()}={}){this.capacity=Math.max(1,Math.min(LIMIT,capacity|0));this.context=context;this.clock=clock;this.active=false;this.hasReport=false}
 start(device={}){this.device={...device};this.startedAt=new Date().toISOString();this.started=this.clock();this.ended=null;this.active=true;this.hasReport=true;this.last=null;this.total=new FrameStats();this.window=new FrameStats();this.measures={};this.windowMeasures={};this.actions={pointer:0,wheel:0,keyboard:0};this.errors=[];this.samples=[];this.cursor=0;this.dropped=0;this.lastSample=null}
 pause(){this.last=null}
 measure(name,ms){if(!this.active||!PHASES.has(name)||!Number.isFinite(ms)||ms<0)return;addMeasure(this.measures,name,ms);addMeasure(this.windowMeasures,name,ms)}
 action(kind){if(this.active&&Object.hasOwn(this.actions,kind))this.actions[kind]++}
 error(kind,message){if(!this.active)return;const safe=String(message??'').replace(/https?:\/\/[^\s]+/g,'[url]').slice(0,180);if(this.errors.length===64)this.errors.shift();this.errors.push({atMs:rounded(this.clock()-this.started),kind,message:safe})}
 sample(){let context={};try{context=this.context()??{}}catch{}return {atMs:rounded(this.clock()-this.started),...this.window.summary(),context,measures:measureSummary(this.windowMeasures)}}
 flush(){if(!this.window.count)return null;const s=this.sample();if(this.samples.length<this.capacity)this.samples.push(s);else{this.samples[this.cursor]=s;this.cursor=(this.cursor+1)%this.capacity;this.dropped++}this.lastSample=s;this.window=new FrameStats();this.windowMeasures={};return s}
 frame(ts,visible,painted){if(!this.active)return null;if(!visible){this.pause();return null}const prev=this.last;this.last=ts;if(prev===null)return null;const dt=ts-prev;this.total.add(dt,painted);this.window.add(dt,painted);return this.window.ms>=1000?this.flush():null}
 stop(){if(!this.active)return;this.flush();this.active=false;this.ended=this.clock();this.pause()}
 report(model=''){if(!this.hasReport)return null;const samples=this.samples.length===this.capacity?[...this.samples.slice(this.cursor),...this.samples.slice(0,this.cursor)]:this.samples.slice();if(this.window.count)samples.push(this.sample());return {schema:1,startedAt:this.startedAt,elapsedMs:rounded((this.ended??this.clock())-this.started),recording:this.active,device:{...this.device,model:String(model).slice(0,100)},scope:'Foreground battle RAF cadence and draw submissions, not GPU presented frames. Percentiles are 2 ms bins, >=2000 ms saturated. Measures are CPU/worker timings, not GPU timings.',summary:this.total.summary(),measures:measureSummary(this.measures),actions:{...this.actions},errors:this.errors.slice(),droppedSamples:this.dropped,samples}}
}
function deviceInfo(doc,win){const n=win.navigator;return {appVersion:doc.querySelector('[data-app-version]')?.dataset.appVersion??null,userAgent:n.userAgent,platform:n.userAgentData?.platform??n.platform??null,logicalCores:n.hardwareConcurrency??null,memoryGiB:n.deviceMemory??null,screen:{width:win.screen.width,height:win.screen.height},viewport:{width:win.innerWidth,height:win.innerHeight},dpr:win.devicePixelRatio,touchPoints:n.maxTouchPoints??0,standalone:win.matchMedia?.('(display-mode: standalone)').matches??false}}
export function createPerformanceLab({context,document:doc=document,window:win=window}={}){
 const recorder=new LabRecorder({context}),overlay=doc.createElement('div');overlay.id='performance-lab-hud';overlay.hidden=true;
 overlay.style.cssText='position:fixed;right:max(8px,env(safe-area-inset-right));top:max(8px,env(safe-area-inset-top));z-index:1000;pointer-events:none;background:#23372fdd;color:#f2e8c8;padding:4px 7px;border:1px solid #9f976b;font:600 11px ui-monospace,monospace;font-variant-numeric:tabular-nums';
 doc.body.append(overlay);let controls=null,observer=null,show=false,model='',visible=false,notice='';
 const actions=e=>{if(!visible||!e.target?.closest?.('#battle'))return;recorder.action(e.type==='pointerdown'?'pointer':e.type==='wheel'?'wheel':'keyboard')};
 const onError=e=>recorder.error('error',e.message||'Resource error');
 const onRejection=e=>recorder.error('rejection',e.reason?.message??'Unhandled rejection');
 const onVisibility=()=>{recorder.pause();visible=false;overlay.hidden=true};
 function collect(entries){for(const e of entries)if(e.name.startsWith('banners:'))recorder.measure(e.name.slice(8),e.duration)}
 function attach(){try{observer=new win.PerformanceObserver(list=>collect(list.getEntries()));observer.observe({entryTypes:['measure']})}catch{observer=null}
  for(const t of ['pointerdown','wheel','keydown'])doc.addEventListener(t,actions,{passive:true,capture:true});win.addEventListener('error',onError);win.addEventListener('unhandledrejection',onRejection);doc.addEventListener('visibilitychange',onVisibility)}
 function detach(){if(observer){collect(observer.takeRecords());observer.disconnect();observer=null;}for(const t of ['pointerdown','wheel','keydown'])doc.removeEventListener(t,actions,true);win.removeEventListener('error',onError);win.removeEventListener('unhandledrejection',onRejection);doc.removeEventListener('visibilitychange',onVisibility)}
 function update(){const s=recorder.lastSample,fmt=s?.rafHz==null?'—':s.rafHz.toFixed(1),draw=s?.drawHz==null?'—':s.drawHz.toFixed(1);overlay.hidden=!recorder.active||!show||!visible;overlay.textContent='RAF '+fmt+' · DRAW '+draw+(s?' · p95 '+s.p95Ms+' ms':'');
  if(!controls?.isConnected)return;const q=id=>controls.querySelector('#performance-lab-'+id);
  q('start').disabled=recorder.active;q('stop').disabled=!recorder.active;q('export').disabled=!recorder.hasReport;q('overlay').checked=show;
  q('status').textContent=notice||(recorder.active?(visible?'Запись · RAF '+fmt+' · отрисовка '+draw:'Запись включена · ожидание поля боя'):recorder.hasReport?'Запись завершена · отчёт готов':'Выключено · данные не собираются');
 }
 function start(){if(recorder.active)return;if(recorder.hasReport&&!win.confirm('Начать новую запись? Предыдущий отчёт будет заменён.'))return;notice='';recorder.start(deviceInfo(doc,win));attach();update()}
 function stop(){if(!recorder.active)return;detach();recorder.stop();notice='';update()}
 function exportJson(){const report=recorder.report(model);if(!report)return;try{const blob=new Blob([JSON.stringify(report,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=doc.createElement('a');a.href=url;a.download='banners-performance-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';doc.body.append(a);a.click();a.remove();win.setTimeout(()=>URL.revokeObjectURL(url),30000);notice='Отчёт подготовлен. Отправьте его вручную при необходимости.';update()}catch{notice='Не удалось экспортировать отчёт.';update()}}
 function mount(before){controls=doc.createElement('section');controls.className='atlas-ui-setting';controls.innerHTML='<strong>Performance Lab</strong><small>Локальная диагностика кадров и расчётов. Отчёт включает браузер, настройки и seed поля; отправляется только вручную. Запись хранится до перезагрузки страницы.</small><label>Модель устройства (необязательно)<input id="performance-lab-model" type="text" maxlength="100" placeholder="Например, iPhone 16 Pro Max"></label><label><input id="performance-lab-overlay" type="checkbox"> Показывать компактный счётчик</label><div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" id="performance-lab-start">Начать запись</button><button type="button" id="performance-lab-stop">Остановить</button><button type="button" id="performance-lab-export">Экспорт JSON</button></div><output id="performance-lab-status" aria-live="polite"></output>';
  // The checkbox ID is distinct from the overlay surface.
  before.before(controls);const q=id=>controls.querySelector('#performance-lab-'+id);
  q('model').value=model;q('model').oninput=e=>{model=e.target.value};q('overlay').onchange=e=>{show=e.target.checked;update()};q('start').onclick=start;q('stop').onclick=stop;q('export').onclick=exportJson;update()
 }
 return {get active(){return recorder.active},mount,frame(ts,active,painted){const changed=visible!==active;visible=active;const result=recorder.frame(ts,active,painted);if(result||changed){notice='';update()}}}
}
