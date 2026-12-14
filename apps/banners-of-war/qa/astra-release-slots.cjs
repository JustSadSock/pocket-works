const {chromium,webkit}=require(process.env.ASTRA_PLAYWRIGHT||'playwright');
const assert=require('node:assert/strict');
const key='pocket-works:banners-of-war:battle:1';
const mode=(process.argv[2]||'chromium');
const url=(process.env.URL_BASE||'http://127.0.0.1:8123')+'/apps/banners-of-war/';
const viewport={width:1440,height:900};
async function verify(browser,first) {
  const context=await browser.newContext({viewport,deviceScaleFactor:1});
  const page=await context.newPage();
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('favicon.ico'))errors.push(r.status()+' '+r.url());});
  let modeSlots=()=>page.evaluate(async k=>{
    const {createHistoryJournal}=await import('./astra/history-journal.js');
    return [localStorage.getItem(k),await createHistoryJournal(indexedDB).readActive()]
  },key);
  async function saved(idx,round){
    for(let i=0;i<80;i++){
      const raw=(await modeSlots())[idx],value=raw&&JSON.parse(raw);
      if(value&&value.state.round===round)return value;
      await page.waitForTimeout(100);
    }
    throw Error('Save did not commit: '+idx+'/'+round);
  }
  let path=tag=>page.locator('#home-v6-native [data-page="'+tag+'"]');
  let phase=v=>page.waitForFunction(a=>document.querySelector('#phase').textContent===a,v,{timeout:45000});
  async function newBattle(engine) {
    if(engine==='quick'){await path('Быстрая битва').click();}
    else{
      await path('Настроить битву').click();
      if(engine==='classic')await page.locator('#foot-engine-standard').click();
      else assert.equal(await page.locator('#astra-engine').getAttribute('aria-pressed'),'true');
      await page.locator('#start-prepared').press('Enter');
    }
    await phase('Развёртывание');
    const astra=engine!=='classic';
    const idx=astra?1:0;
    assert.equal(Boolean((await saved(idx,1)).state.astra),astra);
    await page.locator('#confirm').press('Enter');
    await phase('Планирование');
    await page.locator('#confirm').press('Enter');
    await page.locator('#confirm').press('Enter');
    await phase('Исполнение');
    await page.locator('#skip').press('Enter');
    await phase('Планирование');
    const resumed=await saved(idx,2);
    assert.equal(resumed.state.round,2);
    assert.equal(resumed.state.time,30);
    assert(resumed.historyGraph.records.length>0);
    return resumed.battleId;
  }
  try{
    await page.goto(url);
    const firstId=await newBattle(first==='classic'?'classic':'quick');
    const firstSlot=first==='classic'?0:1,firstBytes=(await modeSlots())[firstSlot];
    assert(firstBytes);
    await page.reload();
    const secondId=await newBattle(first==='classic'?'prepared':'classic');
    const before=await modeSlots();
    assert.equal(before[firstSlot],firstBytes,'first slot bytes changed');
    assert(before[0]&&before[1]);
    assert.notEqual(firstId,secondId);
    for(const [index,tag] of [[1,'Продолжить'],[0,'Классическое сохранение']]){
      await page.reload();
      await path(tag).click();
      await phase('Планирование');
      assert.equal((await modeSlots())[index],before[index]);
      const scale=()=>page.locator('#scale').textContent();
      await page.waitForFunction(expected=>Boolean(document.querySelector('#map').dataset.astraActors)===expected,index===1);
      assert.equal((await scale()).includes('Astra'),index===1);
      await page.locator('#pause').click();
      await phase('Просмотр повтора');
      await page.locator('#skip').press('Enter');
      await phase('Планирование');
      assert.deepEqual(await modeSlots(),before,'replay changed a save slot');
    }
    assert.deepEqual(errors,[]);
    console.log(mode,first,'first',firstId,secondId,'both rounds + exact bytes + replay PASS');
  }finally{await context.close();}
}
(async()=>{const b=await (mode==='chromium'?chromium:webkit).launch(mode==='chromium'?{executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']}:{});
  try{await verify(b,'classic');await verify(b,'astra');}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
