// From repo root, serve via python3 -m http.server 8117 --bind 127.0.0.1
// node apps/banners-of-war/qa/astra-browser.cjs [chromium|webkit] [standard pilot astra mixed observer]
// Optional: URL_BASE, CHROMIUM_PATH, OUT (scratch directory), SAMPLE_MS.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const [, , engine = 'chromium', ...selected] = process.argv;
const dir = process.env.OUT || path.join(require('node:os').tmpdir(), 'astra-qa');
const url = (process.env.URL_BASE || 'http://127.0.0.1:8117') + '/apps/banners-of-war/';
const sampleMs = Number(process.env.SAMPLE_MS || 3000);
const classicKey = 'pocket-works:banners-of-war:battle:1';
const viewport = {width:844,height:390};
const seed = 'Native same match 49';
fs.mkdirSync(dir, {recursive:true});

function instrument() {
  // Observe real worker traffic. No injected state, orders, simulation or camera.
  window.qaRounds = [];
  const signature=s=>{
    if(!s?.astra?.packed) return null;
    const text=s.astra.packed;
    let h=2166136261;
    for(let i=0;i<text.length;i++) h=Math.imul(h^text.charCodeAt(i),16777619);
    return [h>>>0,text.length,s.astra.random];
  };
  const post = Worker.prototype.postMessage;
  Worker.prototype.postMessage = function (packet, ...rest) {
    const {before, orders} = packet?.packet ?? packet ?? {};
    if (before?.units) {
      const r = {round:before.round, seed:before.seed, time:before.time, orders, incoming:signature(before),
        count:before.units.reduce((n,u)=>n+u.n,0),
        units:before.units.map(({id,x,y,type,n})=>({id,x,y,type,n}))};
      window.qaRounds.push(r);
      const t = performance.now();
      this.addEventListener('message', ({data})=>{
        const result = data.result ?? data.round;
        const trace = result?.astra ?? result?.trace;
        Object.assign(r,{wallMs:performance.now()-t, computeMs:data.computeMs,
          error:data.error ?? data.round?.code, actors:trace?.actors?.length,
          stats:result?.stats,traceBytes:(trace?.data?.byteLength??0)+(trace?.horses?.data?.byteLength??0), profile:data.profile,outgoing:signature(result?.state),
          end:result?.state?.time ?? result?.snapshots?.at(-1)?.t,
          last:result?.state?.units?.map(({id,x,y,type,n})=>({id,x,y,type,n}))});
      }, {once:true});
    }
    return post.call(this, packet, ...rest);
  };
}

async function sample(page) {
  const raw = await page.evaluate(async ms=>{
    const canvas = document.querySelector('#map'), scrub = document.querySelector('#scrub');
    const get = ()=>({frame:+scrub.value,scale:canvas.paintedCamera.k,
      phase:document.querySelector('#phase').textContent,
      actors:+(canvas.dataset.astraActors || canvas.dataset.footTrainingActors || 0),
      heapBytes:performance.memory?.usedJSHeapSize});
    const start = get(), times = [], drawMs = [], paintTimes = [];
    const observer = new PerformanceObserver(list=>{
      for(const q of list.getEntries()) if(q.name==='banners:render'){
        drawMs.push(q.duration); paintTimes.push(q.startTime);
      }
    });
    observer.observe({entryTypes:['measure']});
    await new Promise(resolve=>requestAnimationFrame(function next(t){
      times.push(t);
      if(t-times[0]<ms) requestAnimationFrame(next);
      else resolve();
    }));
    observer.disconnect();
    return {start,end:get(),times,drawMs,paintTimes};
  },sampleMs);
  const dist = list=>{
    const q = [...list].sort((a,b)=>a-b), p = k=>q[Math.ceil(q.length*k)-1];
    return {n:q.length,p50:p(.5),p95:p(.95),p99:p(.99),max:q.at(-1),over33:q.filter(t=>t>100/3).length};
  };
  function cadence(t) {
    assert(t.length>1, 'insufficient frames');
    return {fps:1000*(t.length-1)/(t.at(-1)-t[0]),intervalMs:dist(t.slice(1).map((v,i)=>v-t[i]))};
  }
  assert.equal(raw.start.phase,'Исполнение');
  assert.equal(raw.end.phase,'Исполнение');
  assert(raw.end.frame>raw.start.frame, 'paused playback');
  return {start:raw.start,end:raw.end,raf:cadence(raw.times),paint:cadence(raw.paintTimes),drawMs:dist(raw.drawMs),raw};
}

async function run(browser, mode) {
  const observer = mode==='observer', mixed = observer || mode==='mixed', astra = mixed || mode==='astra';
  const saveKey=astra?classicKey+':astra':classicKey;
  const page = await browser.newPage({viewport,deviceScaleFactor:1,serviceWorkers:'block'});
  const prefix = path.join(dir, engine+'-'+mode);
  const errors = [];
  page.on('pageerror', e=>errors.push(e.message));
  page.on('response', r=>{ if(r.status()>=400) errors.push(r.status()+' '+r.url()); });
  page.setDefaultTimeout(12000);
  const id = name=> page.locator('#'+name);
  const enter = name=> id(name).press('Enter');
  const dialog = async name=>{
    await page.locator('[data-prep-dialog="'+name+'"]').click();
    await id(name).waitFor({state:'visible'});
  };
  const close = async name=>{
    await id(name).getByRole('button',{name:'Закрыть',exact:true}).click();
    await id(name).waitFor({state:'hidden'});
    await page.waitForFunction(n=>document.activeElement?.dataset.prepDialog===n,name);
  };
  const phase = (expected,timeout=12000)=> page.waitForFunction(v=>document.querySelector('#phase').textContent===v, expected, {timeout});
  const saved = ()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),saveKey);
  const capture = label=>page.screenshot({path:prefix+'-'+label+'.png'});
  const measure = async()=>page.evaluate(()=>Object.fromEntries(performance.getEntriesByType('measure')
    .filter(e=>/^banners:(round|workerOverhead|simulation|planning|physics|snapshots)$/.test(e.name)).map(e=>[e.name,e.duration])));
  try {
    await page.addInitScript(instrument);
    await page.goto(url);
    await page.locator('#home-v6-native [data-page="Настроить битву"]').click();
    await enter('prep-landscape-toggle');
    await page.getByRole('button',{name:'Сухая равнина',exact:true}).press('Enter');
    await id('difficulty').selectOption('recruit');
    await dialog('setup-map-options');
    await id('seed').fill(seed);
    await id('front').selectOption('close');
    if(observer) await id('duration').selectOption('360');
    await close('setup-map-options');
    await dialog('setup-command-options');
    await id('style').selectOption(observer?'aggressive':'defensive');
    if(observer) await id('mode').selectOption('observer');
    await close('setup-command-options');
    for (const side of [0,1]) {
      await page.locator('[data-prep-side="'+side+'"]').press('Enter');
      await enter(mixed?'balanced':'compact');
      if(!mixed) {
        await dialog('prep-force-roster');
        await page.getByRole('button',{name:'Убрать Лёгкая конница',exact:true}).press('Enter');
        await page.getByRole('button',{name:side===0?/^Добавить Арбалет/i:/^Добавить Пикин/i}).press('Enter');
        await close('prep-force-roster');
      }
      await dialog('prep-force-settings');
      await id('army-size').selectOption(mixed?'1.25':'1');
      await close('prep-force-settings');
    }
    if(!mixed) await id('mounted-retinues').uncheck();
    const choice = astra?'astra-engine':mode==='pilot'?'foot-engine-experimental':'foot-engine-standard';
    await id(choice).click();
    assert.equal(await id(choice).getAttribute('aria-pressed'),'true');
    await capture('picker');
    await enter('start-prepared');
    const commit = async()=>{
      await enter('confirm');
      await enter('confirm');
      await phase('Исполнение',60000);
    };
    if(observer){
      const pages=[],counts=[];
      let contact=null;
      for(let i=1;i<=12;i++){
        await phase('ИИ · ожидание');
        const before=await saved();
        assert(before.observer);
        if(process.env.KEEP_SAVES)fs.writeFileSync(prefix+'-r'+i+'.save',JSON.stringify({...before,historyGraph:{active:[],records:[],branches:[]}}));
        assert.equal(before.state.round,i);
        await commit();
        const records=await page.evaluate(()=>window.qaRounds), r=records.at(-1);
        assert.equal(records.length,i);
        assert.equal(r.round,i);
        assert(r.outgoing);
        if(i>1)assert.deepEqual(r.incoming,records[i-2].outgoing);
        const count=r.last.reduce((sum,u)=>sum+u.n,0);
        counts.push(count);
        if(count<r.count&&!contact){
          await page.waitForTimeout(400);
          contact={round:i,playback:await sample(page)};
          await capture('contact');
        }
        await enter('skip');
        const v=await saved();
        assert.equal(v.state.time,r.end);
        pages.push(await page.evaluate(k=>localStorage.getItem(k).length,saveKey));
        if(v.state.result) break;
      }
      await phase('Сражение завершено');
      const v=await saved();
      assert(v.state.result);
      assert(contact,'the battle yielded no casualties');
      const result={engine,browser:browser.version(),mode,viewport,counts,saveChars:pages,contact,
        result:v.state.result,end:v.state.time,reason:v.state.resultReason,rounds:await page.evaluate(()=>window.qaRounds)};
      assert.deepEqual(errors,[]);
      await capture('result');
      fs.writeFileSync(prefix+'.json',JSON.stringify(result,null,2));
      console.log(JSON.stringify(result,(k,v)=>['rounds','raw'].includes(k)?undefined:v));
      return result;
    }
    await phase('Развёртывание');
    await enter('confirm');
    await phase('Планирование');
    const heapBefore = await page.evaluate(()=>performance.memory?.usedJSHeapSize);
    // Select on the actual map and issue a short native right-button march.
    const order = async (source, dest)=>{
      const project = async point=>page.evaluate(({x,y})=>{
        const c=document.querySelector('#map'), r=c.getBoundingClientRect(), p=c.paintedCamera;
        const pos = {x:r.left+p.o.x+x*p.k,y:r.top+p.o.y+y*p.k};
        if(document.elementFromPoint(pos.x,pos.y)!==c)throw Error('Map occluded '+JSON.stringify(pos));
        return pos;
      }, point);
      const from=await project(source);
      await page.mouse.click(from.x,from.y);
      const to = await project(dest);
      await page.mouse.click(to.x,to.y,{button:'right'});
      await page.waitForFunction(()=>document.querySelector('#plan-summary').textContent.startsWith('1 новых'));
    };
    await page.waitForFunction(()=>document.querySelector('#map').paintedCamera?.k>0);
    const who = mixed?(await saved()).state.units.find(u=>!u.side&&u.type==='sword'):{x:380,y:368,id:1};
    await order(who,{x:550,y:340});
    await capture('plan');
    await commit();
    const actorKey=astra?'astraActors':'footTrainingActors';
    if(mode!=='standard')await page.waitForFunction(key=>+document.querySelector('#map').dataset[key]>0, actorKey);
    const measures = await measure();
    await id('atlas-tools').click();
    await id('fit').click();
    if(await id('atlas-map-close').isVisible())await id('atlas-map-close').click();
    else if(await id('atlas-tools').getAttribute('aria-expanded')==='true')await id('atlas-tools').click();
    await page.waitForTimeout(450);
    const full = await sample(page);
    await capture('full');
    await id('atlas-tools').click();
    await id('focus').click();
    if(await id('atlas-map-close').isVisible())await id('atlas-map-close').click();
    else if(await id('atlas-tools').getAttribute('aria-expanded')==='true')await id('atlas-tools').click();
    await page.waitForFunction(()=>document.querySelector('#map').paintedCamera.k>4);
    await page.waitForTimeout(450);
    const closeup = await sample(page);
    await capture('zoom');
    await enter('skip');
    await phase('Планирование');
    const rounds = await page.evaluate(()=>window.qaRounds);
    assert.equal(rounds.length,1);
    assert.equal(rounds[0].seed,seed);
    assert.equal(rounds[0].orders[who.id]?.kind,'move');
    assert.equal(rounds[0].end,30);
    assert(!rounds[0].error);
    if(!mixed) assert.equal(rounds[0].count,800);
    if(mode!=='standard') assert.equal(rounds[0].actors,rounds[0].count);
    const after=await saved();
    if(mode!=='pilot') {
      assert.equal(after.state.time,30);
      assert.equal(after.state.round,2);
      assert.deepEqual(after.state.units.map(({id,x,y,type,n})=>({id,x,y,type,n})),rounds[0].last);
    }
    await id('pause').click();
    await phase('Просмотр повтора',60000);
    await id('scrub').press('End');
    await id('scrub').press('Home');
    assert.equal(await id('scrub').inputValue(),'0');
    await enter('skip');
    await phase('Планирование');
    assert.deepEqual(await saved(),after);
    const result = {engine,browser:browser.version(),mode,viewport,heapBefore,rounds,measures,full,closeup,replay:true};
    if(astra){
      await page.reload();
      await page.locator('#home-v6-native [data-page="Продолжить"]').click();
      await phase('Планирование');
      assert.deepEqual((await saved()).state,after.state);
      await id('pause').click();
      await phase('Просмотр повтора',60000);
      await enter('skip');
      await phase('Планирование');
      await commit();
      await enter('skip');
      await phase('Планирование');
      const next=await saved();
      assert.equal(next.state.time,60);
      assert.equal(next.state.round,3);
      result.resume = await page.evaluate(()=>window.qaRounds);
      assert.deepEqual(result.resume.at(-1).units,rounds[0].last);
      assert(rounds[0].outgoing);
      assert.deepEqual(result.resume[0].outgoing,rounds[0].outgoing,'replay checkpoint differs');
      assert.deepEqual(result.resume.at(-1).incoming,rounds[0].outgoing,'next round checkpoint differs');
    }
    assert.deepEqual(errors,[]);
    fs.writeFileSync(prefix+'.json',JSON.stringify(result,null,2));
    console.log(JSON.stringify(result,(k,v)=>['raw','units','last'].includes(k)?undefined:v));
    return result;
  }catch(e){
    await capture('error').catch(()=>{});
    console.error(mode,errors,await page.evaluate(()=>({phase:document.querySelector('#phase')?.textContent,
      msg:document.querySelector('#maphint')?.textContent,validation:document.querySelector('#setup-preparation-validation')?.textContent,
      rounds:window.qaRounds})).catch(()=>null));
    throw e;
  }finally{await page.close();}
}

(async()=>{
  const backend={chromium,webkit}[engine];
  const executablePath=process.env.CHROMIUM_PATH || (!fs.existsSync(chromium.executablePath())&&fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined);
  const browser = await backend.launch(engine==='chromium'?{executablePath,args:['--enable-precise-memory-info']}:{executablePath:webkit.executablePath()});
  try{
    let ref;
    for(const mode of (selected.length?selected:['standard','pilot','astra','mixed'])){
      const result=await run(browser,mode);
      if(!['mixed','observer'].includes(mode)){
        const {seed,units,orders}=result.rounds[0];
        ref??={seed,units,orders};
        assert.deepEqual({seed,units,orders},ref);
      }
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
