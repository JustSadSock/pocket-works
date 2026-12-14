const {chromium,webkit}=require(process.env.ASTRA_PLAYWRIGHT||'playwright');
const assert=require('node:assert/strict');
const mode=process.argv[2]||'chromium';
const base=(process.env.URL_BASE||'http://127.0.0.1:8124')+'/apps/banners-of-war/';
const classic='pocket-works:banners-of-war:battle:1';
async function qualifyJournal(page,url=base) {
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const read=()=>page.evaluate(async()=>{
    const {createHistoryJournal}=await import('./astra/history-journal.js');
    return createHistoryJournal(indexedDB).readActive();
  });
  const inHome=name=>page.locator('#home-v6-native').getByRole('button',{name,exact:true});
  const saved=async pred=>{
    for(let i=0;i<80;i++){
      const raw=await read();if(raw&&pred(JSON.parse(raw)))return raw;
      await page.waitForTimeout(100);
    }
    const latest=JSON.parse(await read()||'null');
    throw Error('Expected journal save did not commit: '+JSON.stringify({errors,hint:await page.locator('#maphint').textContent(),branch:latest?.branchName,round:latest?.state?.round}));
  };
  const branchMenu=async()=>{
    const menu=page.locator('#atlas-battle-menu');
    if(await menu.getAttribute('aria-expanded')!=='true')await menu.click();
    await page.locator('#atlas-management').click();
    await page.locator('#branch').click();
  };
  const round=n=>page.waitForFunction(n=>document.querySelector('#round').textContent==='Ход '+n&&!document.querySelector('#battle').hidden,n);
  await page.goto(url);
  await inHome('Исторические сражения').click();await page.locator('#chronicle-id').selectOption('hastings');
  await page.locator('#chronicle-launch').click();
  await saved(b=>b.state.historical.id==='hastings'&&b.state.astra===true);
  const initial=await page.evaluate(async k=>{
   const {E}=await import('./engine.js');
   const {resolveAstra}=await import('./astra/resolve.js');
   const {packHistoryGraph}=await import('./chronicles.js');
   const {createHistoryJournal}=await import('./astra/history-journal.js');
   const history=[],journal=createHistoryJournal(indexedDB),save=JSON.parse(await journal.readActive()),start=save.state;
   // Actual solver snapshots with a bounded roster. All units hold so the test
   // can exercise 14 rounds without a game result ending the history early.
   for(const u of start.units){u.n=u.initial=u.population=12}
   const hold=Object.fromEntries(start.units.map(u=>[u.id,{kind:'hold',path:[]}]));
   let state=E.snapshot(start);state.objective.seconds=900;
   for(let i=0;i<14;i++){
    history.push({before:E.snapshot(state),orders:hold,observer:false});
    state=resolveAstra(state,hold,false,{},false,true).state;
    if(state.result)throw Error('Fixture finished prematurely');
   }
   save.state=state;save.historyGraph=packHistoryGraph(history,[]);save.phase='plan';
   const standard={...save,state:E.snapshot(start),historyGraph:packHistoryGraph([],[])};
   delete standard.state.astra;
   localStorage.setItem(k,JSON.stringify(standard));
   const raw=JSON.stringify(save);await journal.writeActive(raw);
   return {raw,old:localStorage.getItem(k)};
  },classic);
  await page.reload();await inHome('Продолжить · Astra').click();
  await round(15);
  await branchMenu();assert.equal(await page.locator('#branch-round option').count(),14);
  await page.locator('#branch-round + .fa-control .fa-trigger').click();
  await page.locator('.fa-leaf:popover-open').getByRole('option',{name:'14',exact:true}).click();
  await page.locator('#branch-label').click();
  await page.locator('#branch-label').fill('Flank checkpoint');
  const focus=await page.evaluate(()=>[document.activeElement.id,document.querySelector('#branch-label').matches(':focus'),document.querySelector('#branch-label').value]);
  if(focus[2]!=='Flank checkpoint'){
   console.log('Branch text native focus diagnostic:',focus);
   // Exercise journal names independently of platform text entry in the
   // headless browser. The app still reads the real labeled form control.
   await page.locator('#branch-label').evaluate(el=>{el.value='Flank checkpoint';el.dispatchEvent(new Event('input',{bubbles:true}));});
  }
  assert.equal(await page.locator('#branch-round').inputValue(),'13');
  assert.equal(await page.locator('#branch-label').inputValue(),'Flank checkpoint');
  await page.locator('#yesBranch').press('Enter');
  const fork=JSON.parse(await saved(b=>b.branchName==='Flank checkpoint'));
  assert.equal(fork.historyGraph.active.length,13);
  assert.equal(fork.historyGraph.branches[0].refs.length,14);
  await page.reload();await inHome('Продолжить · Astra').click();
  await round(14);
  await branchMenu();assert.equal(await page.locator('#branch-round option').count(),13);
  // Simulate storage refusing the next write; the old branch graph must survive byte-for-byte.
  const before=await read();
  await page.evaluate(()=>{
    const put=IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put=function(value,key){
      if(this.name==='battle'&&key==='active')throw new DOMException('Test-only quota failure','QuotaExceededError');
      return put.call(this,value,key);
    };
  });
  await page.locator('#branch-switch').press('Enter');
  await page.waitForFunction(()=>document.querySelector('#maphint').textContent.includes('Ветка не изменена'));
  assert.equal(await read(),before);
  await page.reload();await inHome('Продолжить · Astra').click();
  await round(14);
  await branchMenu();await page.locator('#branch-switch').press('Enter');
  const restored=JSON.parse(await saved(v=>v.branchId==='root'));
  assert.deepEqual(restored.state,JSON.parse(initial.raw).state);
  assert.equal(restored.historyGraph.active.length,14);
  // Finish one real extra round and reopen the archived result. A large
  // archive must not be truncated or overwrite the separate legacy slot.
  restored.state.objective.seconds=restored.state.time+30;
  const archiveReady=JSON.stringify(restored);
  await page.evaluate(async raw=>{
   const {createHistoryJournal}=await import('./astra/history-journal.js');
   await createHistoryJournal(indexedDB).writeActive(raw);
  },archiveReady);
  await page.reload();await inHome('Продолжить · Astra').click();await round(15);
  await page.locator('#confirm').press('Enter');await page.locator('#confirm').press('Enter');
  await page.locator('#skip:not([disabled])').waitFor({state:'visible'});
  await page.locator('#skip').press('Enter');
  await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k+':chronicle')||'[]').some(a=>a.journal),classic,{timeout:15000}).catch(async error=>{
   const persisted=JSON.parse(await read()||'null');
   console.error('Archive failure diagnostic',JSON.stringify({errors,phase:await page.locator('#phase').textContent(),hint:await page.locator('#maphint').textContent(),result:persisted?.state?.result,t:persisted?.state?.time,limit:persisted?.state?.objective?.seconds}));
   throw error;
  });
  await page.locator('#close').press('Enter');
  const menu=page.locator('#atlas-battle-menu');
  if(await menu.getAttribute('aria-expanded')!=='true')await menu.click();
  await page.locator('#home').press('Enter');
  await inHome('Исторические сражения').click();await page.locator('#chronicle-library').click();
  page.once('dialog',d=>d.accept());
  await page.locator('#archive-open').press('Enter');
  await page.waitForFunction(()=>!document.querySelector('#battle').hidden&&document.querySelector('#phase').textContent==='Сражение завершено');
  const outcome=JSON.parse(await saved(v=>!!v.state.result));
  assert.equal(outcome.historyGraph.active.length,15);
  assert.equal(outcome.historyGraph.branches.length,1);
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),classic),initial.old);
  assert.deepEqual(errors,[]);
  console.log(page.context().browser()?.browserType().name()??mode,'new Hastings selects Astra; 14 rounds; named fork reload; quota denial preserves both lines; classic bytes unchanged');
}
module.exports={qualifyJournal};

if(require.main===module)(async()=>{
 const browser=await (mode==='chromium'?chromium:webkit).launch(mode==='chromium'?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}:{});
 try{await qualifyJournal(await browser.newPage({viewport:{width:1440,height:900}}))}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
