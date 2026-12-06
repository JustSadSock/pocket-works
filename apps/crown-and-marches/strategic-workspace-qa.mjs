// R1.7: targeted live Genesis workspace qualification; no production hooks added.
import assert from 'node:assert/strict';
import {chromium,webkit} from '@playwright/test';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {grandCampaign,serialize,restore} from './world.mjs';
import {loadLibrary} from './geographic-dem-library.mjs';
import {packExemplars} from './genesis-natural.mjs';
import {waitSurfaceFrame} from './genesis-frame-receipt.mjs';

const output=process.env.PW_QA_OUTPUT_DIR||'qa-artifacts/strategic-workspace';
mkdirSync(output,{recursive:true});
const report={passed:false,fixture:null,cases:[]};
const save=()=>writeFileSync(join(output,'strategic-workspace.json'),JSON.stringify(report,null,2));
const digest=s=>createHash('sha256').update(s).digest('hex');
const base='http://127.0.0.1:4189/apps/crown-and-marches/';
const url=base+'?atlas-review=1&grand-journey-review=1';
const server=spawn(process.execPath,['scripts/serve-site.mjs'],{env:{...process.env,PORT:'4189',POCKET_WORKS_SITE_ROOT:process.env.PW_QA_SITE_ROOT||process.cwd()},stdio:'inherit'});
const configurations=[['chromium',844,390],['chromium',390,844],['chromium',1440,900],['webkit',844,390],['webkit',390,844]];
const failures=[];
try{
 let ready=false;
 for(let i=0;i<100;i++){try{if((await fetch(base)).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,200));}
 assert.ok(ready,'original app server unavailable');
 const exemplars=packExemplars(await loadLibrary(join(tmpdir(),'crown-dem-library')));
 const cfg={seed:'atlas-mountain-173',mapShape:'continents',worldSize:'standard',states:6,origins:'moderate',playerFaction:0,experimentalGeography:{revision:'genesis-3.4.0',detail:4,approach:'field',exemplars}};
 const state=grandCampaign(cfg),capital=state.cities.find(c=>c.f===0&&c.capital),raw=serialize(state);
 assert.ok(capital&&state.mapVersion===3&&state.grand&&!state.sandbox);
 assert.equal(serialize(restore(raw)),raw,'native fixture roundtrip');
 const file=join(output,'native-genesis-save.json');
 writeFileSync(file,JSON.stringify({format:2,campaign:raw,battle:null,quality:'high'}));
 report.fixture={seed:cfg.seed,city:capital.id,cell:capital.i,name:capital.name,day:state.day,sha256:digest(raw)};save();
 for(const engine of ['chromium','webkit']){
  const type=engine==='chromium'?chromium:webkit;
  let browser;
  try{
   browser=await type.launch(engine==='chromium'?{args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
   for(const [,width,height] of configurations.filter(v=>v[0]===engine)){
    const label=engine+'-'+width+'x'+height,touch=width<1000;
    const evidence={label,width,height,touch,passed:false,checks:[],errors:[],consoleErrors:[],failedRequests:[],shots:[]};
    report.cases.push(evidence);save();
    let context,page,baseline=null;
    try{
     context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,hasTouch:touch,isMobile:touch,acceptDownloads:true,serviceWorkers:'block',reducedMotion:'no-preference'});
     page=await context.newPage();
     page.on('pageerror',e=>evidence.errors.push(String(e.stack||e)));
     page.on('console',m=>{if(m.type()==='error')evidence.consoleErrors.push(m.text());});
     page.on('requestfailed',r=>evidence.failedRequests.push({url:r.url(),error:r.failure()?.errorText}));
     page.on('dialog',d=>d.accept());
     const btn=(a,v)=>page.locator('[data-act="'+a+'"]'+(v==null?'':'[data-value="'+v+'"]')).first();
     const press=async(a,v)=>{const b=btn(a,v);if(touch)await b.tap({timeout:15000});else await b.click({timeout:15000});};
     const shot=async name=>{const path=label+'-'+name+'.png';await page.screenshot({path:join(output,path),timeout:15000});evidence.shots.push(path);save();};
     const snapshot=()=>page.evaluate(()=>window.__grandJourneyReview.snapshot());
     const view=()=>page.evaluate(()=>window.__grandJourneyReview.settlements());
     const frame=async()=> (await view()).presented?.frame??0;
     const settled=async(previous=-1)=>{
      await page.waitForFunction(n=>{
       const q=window.__grandJourneyReview?.settlements(),v=q?.presented?.viewport,c=document.querySelector('#atlas')?.getBoundingClientRect();
       return !!v&&!!c&&q.presented.frame>n&&q.presented.x===q.pose.x&&q.presented.y===q.pose.y&&q.presented.zoom===q.pose.zoom&&Math.abs(v.canvasWidth-c.width)<1&&Math.abs(v.canvasHeight-c.height)<1;
      },previous,{timeout:90000});
      const q=await view();
      const receipt=await waitSurfaceFrame(page,{pose:{x:q.pose.x,y:q.pose.y},expectedScale:q.scale,viewport:q.presented.viewport});
      return {view:q,receipt};
     };
     const geometry=()=>page.evaluate(()=>{
      const rect=id=>{const r=document.querySelector(id).getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom};};
      const a=rect('#atlas'),p=rect('#panel'),stage=rect('#strategic-map-stage'),hud=rect('#hud'),dock=rect('#dock');
      const intersection=(u,v)=>Math.max(0,Math.min(u.right,v.right)-Math.max(u.x,v.x))*Math.max(0,Math.min(u.bottom,v.bottom)-Math.max(u.y,v.y));
      return {a,p,stage,hud,dock,panelVisible:getComputedStyle(document.querySelector('#panel')).display!=='none',mapPanelOverlap:intersection(a,p),mapHudOverlap:intersection(a,hud),mapDockOverlap:intersection(a,dock),panelHudOverlap:intersection(p,hud),panelDockOverlap:intersection(p,dock),overflow:document.documentElement.scrollWidth>innerWidth,layout:getComputedStyle(document.querySelector('.app-shell')).display};
     });
     const checkpoint=async(name,selected,open,previous=-1)=>{
      const p=await settled(previous),s=await snapshot(),g=await geometry();
      const entry={name,selection:p.view.selection,pose:p.view.pose,scale:p.view.scale,frame:p.view.presented.frame,receipt:p.receipt.frame,geometry:g,sha256:digest(s.raw),stateEqual:s.raw===baseline,speed:s.speed};
      evidence.checks.push(entry);save();
      if(s.raw!==baseline){writeFileSync(join(output,label+'-before.json'),baseline);writeFileSync(join(output,label+'-after.json'),s.raw);}
      assert.equal(s.speed,0,name+' paused');assert.ok(s.raw===baseline,name+' complete serialized world unchanged');
      assert.deepEqual(p.view.selection,selected,name+' selected ID');
      assert.equal(g.layout,'grid',name+' actual workspace grid');assert.equal(g.panelVisible,open,name+' visibility');
      assert.ok(g.a.w>0&&g.a.h>0&&!g.overflow,name+' map and viewport');
      assert.ok(Math.abs(g.a.x-g.stage.x)<1&&Math.abs(g.a.y-g.stage.y)<1&&Math.abs(g.a.w-g.stage.w)<1&&Math.abs(g.a.h-g.stage.h)<1,name+' canvas fills actual map stage');
      assert.equal(g.mapPanelOverlap,0,name+' map/ledger overlap');
      assert.ok(g.mapHudOverlap<1&&g.mapDockOverlap<1&&g.panelHudOverlap<1&&g.panelDockOverlap<1,name+' HUD/dock overlap');
      if(open){assert.ok(g.p.w>0&&g.p.h>0,name+' nonempty ledger');assert.ok(height>width?g.p.y>=g.a.bottom-1:g.p.x>=g.a.right-1,name+' side/below');}
      return entry;
     };
     const citySelection={kind:'city',id:capital.id};
     const point=async()=>{
      const q=await page.evaluate(i=>{const p=window.__grandJourneyReview.point(i),r=document.querySelector('#atlas').getBoundingClientRect(),x=r.left+p.x,y=r.top+p.y;return {x,y,hit:document.elementFromPoint(x,y)?.id,inside:x>=r.left&&x<r.right&&y>=r.top&&y<r.bottom};},capital.i);
      assert.ok(q.inside&&q.hit==='atlas','capital hit target '+JSON.stringify(q));return q;
     };
     const pick=async()=>{const p=await point();if(touch)await page.touchscreen.tap(p.x,p.y);else await page.mouse.click(p.x,p.y);};
     const safePoint=()=>page.evaluate(()=>{
      const a=document.querySelector('#atlas'),r=a.getBoundingClientRect(),v=window.__grandJourneyReview.settlements().presented.viewport;
      for(const [dx,dy] of [[0,0],[-.15,0],[.15,0],[0,-.15],[0,.15]]){
       const x=r.x+v.centerX+dx*v.width,y=r.y+v.centerY+dy*v.height;
       if([[0,0],[24,12],[-24,0],[24,0]].every(([i,j])=>document.elementFromPoint(x+i,y+j)===a))return {x,y};
      }throw Error('no unobstructed input point');
     });
     await page.goto(url);
     const chooser=page.waitForEvent('filechooser');
     await press('grandimport');await (await chooser).setFiles(file);
     await page.waitForFunction(()=>['complete','failed','cancelled'].includes(document.querySelector('.app-shell').dataset.importStatus),null,{timeout:90000});
     const imported=await page.locator('.app-shell').evaluate(e=>({...e.dataset}));
     assert.equal(imported.importStatus,'complete',JSON.stringify(imported));assert.equal(imported.mapVersion,'3');
     assert.ok(await page.locator('#modal').evaluate(e=>e.hidden));
     await waitSurfaceFrame(page);
     baseline=(await snapshot()).raw;
     const actual=JSON.parse(baseline);assert.equal(actual.mapVersion,3);assert.equal(actual.playerFaction,0);assert.ok(actual.grand&&!actual.sandbox);assert.equal(actual.cities.find(c=>c.id===capital.id)?.i,capital.i);
     // Existing review helper sets only the initial camera/view; all subsequent actions use actual UI/pointer events.
     const n=await frame();
     const pose=await page.evaluate(cell=>window.__atlasReview.genesisComparison({cell,scale:35,interfaceStyle:'current',artStyle:'current'}),capital.i);
     await waitSurfaceFrame(page,pose);
     const closed=await checkpoint('map',null,false,n);await shot('map');
     let prev=await frame();await pick();const overview=await checkpoint('overview',citySelection,true,prev);
     assert.equal(await btn('citypage','overview').evaluate(e=>e.classList.contains('on')),true);
     await shot('overview');
     prev=await frame();await press('citypage','market');
     const market=await checkpoint('market',citySelection,true,prev);
     const marketPanel=page.locator('[data-living-market]');
     await marketPanel.waitFor({state:'visible'});
     assert.equal(await marketPanel.getAttribute('data-market-receiver'),String(capital.id));
     assert.equal(await btn('citypage','market').evaluate(e=>e.classList.contains('on')),true);
     await shot('market');
     prev=await frame();await press('citypage','overview');await checkpoint('return-overview',citySelection,true,prev);
     assert.equal(await btn('citypage','overview').evaluate(e=>e.classList.contains('on')),true);
     prev=await frame();const p=await safePoint();const beforePan=(await view()).pose;
     if(touch&&engine==='chromium'){
      const cdp=await context.newCDPSession(page);
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:p.x,y:p.y}]});
      for(let i=1;i<=6;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:p.x+i*4,y:p.y+i*2}]});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();evidence.panInput='CDP touch';
     }else{
      await page.mouse.move(p.x,p.y);await page.mouse.down();await page.mouse.move(p.x+24,p.y+12,{steps:6});await page.mouse.up();evidence.panInput='mouse';
     }
     const pan=await checkpoint('pan-open',citySelection,true,prev);assert.ok(pan.pose.x!==beforePan.x||pan.pose.y!==beforePan.y,'pan changes camera');
     prev=await frame();const z=await safePoint(),beforeZoom=(await view()).pose.zoom;
     await page.mouse.move(z.x,z.y);await page.mouse.wheel(0,180);evidence.zoomInput='wheel';
     const zoom=await checkpoint('zoom-open',citySelection,true,prev);assert.notEqual(zoom.pose.zoom,beforeZoom,'zoom changes camera');
     prev=await frame();await press('close');const reopened=await checkpoint('close',null,false,prev);
     assert.ok(reopened.geometry.a.w*reopened.geometry.a.h>market.geometry.a.w*market.geometry.a.h,'close restores map area');
     for(const k of ['x','y','w','h'])assert.ok(Math.abs(reopened.geometry.a[k]-closed.geometry.a[k])<1,'closed map bounds restored '+k);
     prev=await frame();await pick();await checkpoint('pick-again',citySelection,true,prev);await shot('reselected');
     assert.deepEqual(evidence.errors,[],'page errors');
     assert.deepEqual(evidence.consoleErrors,[],'console errors');
     assert.deepEqual(evidence.failedRequests.filter(r=>!/(ERR_ABORTED|cancelled|canceled)/i.test(r.error||'')),[],'unexpected failed requests');
     evidence.passed=true;
    }catch(e){evidence.failure=String(e.stack||e);failures.push(label+': '+evidence.failure);if(page)await page.screenshot({path:join(output,label+'-failure.png'),timeout:15000}).catch(()=>{});}
    finally{await context?.close();save();}
   }
  }catch(e){failures.push(engine+': '+String(e.stack||e));}
  finally{await browser?.close();}
 }
 assert.equal(report.cases.length,configurations.length,'all requested viewports/engines attempted');
 assert.deepEqual(failures,[]);
 assert.ok(report.cases.every(c=>c.passed));
 report.passed=true;
}finally{server.kill('SIGTERM');report.failures=failures;save();}
