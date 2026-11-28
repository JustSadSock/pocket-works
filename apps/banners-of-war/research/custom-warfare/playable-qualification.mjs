import {chromium,webkit} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {saved,receipt,waitReceipt,withPreview} from './browser-helpers.mjs';
const out=resolve(process.env.BOW_INTEGRATED_OUTPUT),assets=process.env.BOW_ART_OUTPUT;
const engine=process.env.BOW_BROWSER||'chromium',layout=process.env.BOW_LAYOUT||'desktop',view=process.env.BOW_VIEW||'schematic',task=process.env.BOW_TASK||'practical';
const mobile=layout!=='desktop',viewport=layout==='portrait'?{width:390,height:844}:layout==='landscape'?{width:844,height:390}:{width:1440,height:900};
const results=[],distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),eligible=u=>u.side===0&&u.n>=1&&!u.rout&&!u.escaped;
await mkdir(out,{recursive:true});
await withPreview(assets,engine==='webkit'?webkit:chromium,async({browser,url})=>{
 try{
 for(const scenario of task==='practical'?['flank','reserve','screen']: [task]){
  const context=await browser.newContext({viewport,deviceScaleFactor:1,hasTouch:mobile,isMobile:mobile}),p=await context.newPage(),errors=[],actions=[],touch=[];
  p.on('pageerror',e=>errors.push(e.message));
  const interaction=[],measurements=[],plannedActions=[];let cdp=null;if(mobile&&engine==='chromium')cdp=await context.newCDPSession(p);
  const nativeTap=async selector=>{const el=p.locator(selector);await el.scrollIntoViewIfNeeded();assert(await el.isVisible()&&await el.isEnabled(),selector+' unavailable');if(mobile)await el.tap();else await el.click();actions.push(selector);await settleLayout()};
  const settleLayout=()=>p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));
  const settle=async()=>{await p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));await p.waitForTimeout(180);return view==='candidate'?waitReceipt(p,true):receipt(p)};
  const urlFor=(style='field',compact=false)=>url+'?view='+view+'&commandStyle='+style+(compact?'&commandLayout=compact':'')+(task==='cycle'?'&review=1':'');
  const ready=async()=>p.waitForFunction(()=>window.integratedQA?.ready===true);
  const phase=async value=>p.waitForFunction(value=>window.integratedQA.receipt()?.phase===value,value,{timeout:120000});
  const shot=async name=>p.screenshot({path:out+'/'+scenario+'-'+name+'.png'});
  async function pair(name){if(scenario!=='cycle')return;const snapshot=await saved(p);const before=await receipt(p);for(const style of ['field','ledger']){await p.locator('#review-style').selectOption(style);await settleLayout();await shot(style+'-'+name);assert.deepEqual(await saved(p),snapshot);if(before?.phase==='play'){const after=await receipt(p);assert.equal(after.frame,before.frame);assert.equal(after.signature,before.signature)}}await p.locator('#review-style').selectOption('field');await settleLayout()}
  async function roster(ids){
   await nativeTap('#regiment-panel');await nativeTap('[data-role-pick="none"]');
   for(const id of ids)await nativeTap('#command-roster [data-unit="'+id+'"]');
   await nativeTap('#command-roster-apply');await p.waitForFunction(ids=>{let s=window.integratedQA.receipt()?.selected;return s?.length===ids.length&&ids.every(id=>s.includes(id))},ids);
  }
  async function mapPoint(q){
   const r=await receipt(p),s=(await saved(p)).state,{k,o,portrait,tactical}=r.camera;
   const pos=tactical?await p.evaluate(async({q,o,k,s})=>(await import('/apps/banners-of-war/research/integrated-agincourt/tactical-camera.js')).project(s,q,o,k),{q,o,k,s}):portrait?{x:o.x+(s.bounds.height-q.y)*k,y:o.y+q.x*k}:{x:o.x+q.x*k,y:o.y+q.y*k};
   const box=await p.locator('#map').boundingBox(),absolute={x:box.x+pos.x,y:box.y+pos.y};
   const hit=await p.evaluate(({x,y})=>{const e=document.elementFromPoint(x,y);return {id:e?.id,tag:e?.tagName,cls:e?.className}},absolute);
   interaction.push({kind:'map-projection',q,absolute,hit,camera:r.camera,box});
   assert.equal(hit.id,'map','Map point occluded '+JSON.stringify({absolute,hit}));return absolute;
  }
  async function mapTap(q){await settle();const a=await mapPoint(q);if(mobile)await p.touchscreen.tap(a.x,a.y);else await p.mouse.click(a.x,a.y);actions.push('map tap');await settleLayout()}
  async function drag(points){
   if(cdp){
    const point=a=>({x:a.x,y:a.y,id:0});await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point(points[0])]});
    for(const a of points.slice(1))await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[point(a)]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});touch.push('native Chromium CDP touch drag');
   }else{
    await p.mouse.move(points[0].x,points[0].y);await p.mouse.down();
    for(const a of points.slice(1))await p.mouse.move(a.x,a.y,{steps:12});
    await p.mouse.up();if(mobile)touch.push('WebKit mouse drag control; native touch drag not exposed by Playwright');
   }
   actions.push('map drag');
  }
  async function send(ids,kind,points){
   await roster(ids);await nativeTap('#fit');await settle();await nativeTap('#orders [data-kind="'+kind+'"]');await settle();
   if(points.length===1)await mapTap(points[0]);else await drag(await Promise.all(points.map(mapPoint)));
   const orders=(await saved(p)).orders,stored=ids.map(id=>orders[id]);assert(stored.every(o=>o?.kind===(kind==='reserve'?'move':kind)&&o.path?.length),'Native route not stored');
   const end=stored[0].path.at(-1),error=distance(end,points.at(-1));interaction.push({kind:'route',ids,requested:points,stored,error,camera:(await receipt(p)).camera});assert(error<5,'Native route anchor differs from destination: '+error+'m');
   return stored;
  }
  async function fullRound(){
   const before=(await saved(p)).state;
   if(await p.locator('#continue-plan').isVisible())await nativeTap('#continue-plan');else{await nativeTap('#confirm');await nativeTap('#confirm')}
   await p.locator('#playback').waitFor({state:'visible',timeout:120000});await p.locator('#speed').selectOption('8');
   await p.waitForFunction(()=>{let r=window.integratedQA.receipt();return r?.lastFrame>0&&r.frame===r.lastFrame&&!r.playing},{},{timeout:120000});
   const finalFrame=await settle();assert.equal(finalFrame.frame,finalFrame.lastFrame);if(view==='candidate')assert(finalFrame.art);if(scenario==='cycle'&&before.round===1)await pair('execution-complete');
   await nativeTap('#skip');await p.locator('#playback').waitFor({state:'hidden'});const after=(await saved(p)).state;
   assert.equal(after.round,before.round+1);assert(after.time>before.time);return {before,after,finalFrame:{signature:finalFrame.signature,time:finalFrame.time,round:finalFrame.round,art:finalFrame.art}};
  }
  async function metrics(label){
   const sizes=await p.evaluate(()=>{
    const rect=id=>document.getElementById(id).getBoundingClientRect().toJSON(),map=rect('map'),desk=rect('desk'),status=document.querySelector('.statusbar').getBoundingClientRect(),wide=innerWidth>=720&&innerWidth>innerHeight&&document.querySelector('#desk').dataset.expanded==='true';
    const top=Math.max(0,status.bottom-map.top)+8,right=wide?Math.max(0,map.right-desk.left)+8:0,bottom=wide?8:Math.max(0,map.bottom-desk.top)+8;
    const useful={width:Math.max(40,map.width-right-16),height:Math.max(40,map.height-top-bottom)};
    const controls=['regiment-panel','multi','clear','sheet','confirm','undo','redo','plus','fit','program'].map(id=>{const el=document.getElementById(id),b=el.getBoundingClientRect();return {id,disabled:el.disabled,visible:!!el.getClientRects().length&&b.width>0&&b.height>0,width:b.width,height:b.height,centerHit:!!document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)?.closest('#'+id)}});
    const step=8,occluders={};let hits=0,samples=0;for(let y=Math.max(0,map.top)+step/2;y<Math.min(innerHeight,map.bottom);y+=step)for(let x=Math.max(0,map.left)+step/2;x<Math.min(innerWidth,map.right);x+=step){samples++;const el=document.elementFromPoint(x,y);if(el?.id==='map'){hits++}else{const name=el?.id||el?.className||el?.tagName||'outside';occluders[name]=(occluders[name]||0)+1}}
    return {viewport:[innerWidth,innerHeight],map,desk,useful,area:useful.width*useful.height,hitArea:hits*step*step,hitFraction:hits/Math.max(1,samples),sampleStep:step,occluders,controls,horizontalOverflow:document.documentElement.scrollWidth>innerWidth};
   });assert(!sizes.horizontalOverflow);return {label,...sizes,actions:actions.length};
  }
  async function reopen(style,compact=false){
   const snapshot=await saved(p);await p.goto(urlFor(style,compact));await ready();await nativeTap('#resume');await phase(snapshot.state.result?'result':snapshot.phase);assert.deepEqual((await saved(p)).state,snapshot.state);assert.deepEqual((await saved(p)).orders,snapshot.orders);await settle();
  }
  try{
   await p.goto(urlFor());await ready();await p.locator('#seed').fill('Playable qualification '+scenario);await p.locator('#front').selectOption('field');await p.locator('#landscape').selectOption('dry-plain');await p.locator('#objective').selectOption('time');await p.locator('#duration').selectOption('360');
   if(scenario==='cycle'){await nativeTap('#campaign');await p.locator('#campaign-length').selectOption('5')}
   for(const side of [0,1]){await p.locator('#army-side').selectOption(String(side));await nativeTap(scenario==='flank'&&side===0?'#balanced':'#compact')}
   await p.locator('#army-side').selectOption('0');await shot('muster');await pair('muster');await nativeTap('#start');await phase('deploy');await settle();await shot('deploy');await pair('deploy');
   if(scenario==='reserve'||scenario==='screen'){
    const initial=(await saved(p)).state,own=initial.units.filter(eligible),foot=own.filter(u=>['spear','sword','pike','militia'].includes(u.type)),arch=own.filter(u=>['archer','crossbow'].includes(u.type));
    const unit=scenario==='reserve'?foot[1]:arch[0],anchor=foot[0],target=scenario==='reserve'?{x:anchor.x-90,y:unit.y}:{x:anchor.x-85,y:(foot[0].y+foot[1].y)/2};
    await roster([unit.id]);await nativeTap('#fit');await settle();await mapTap(target);const placed=(await saved(p)).state.units.find(u=>u.id===unit.id);assert(distance(placed,target)<5,'Native reserve/screen deployment failed');await nativeTap('#clear');await shot('authored-deploy');
   }
   await nativeTap('#confirm');await phase('plan');await settle();await pair('planning');
   const start=(await saved(p)).state,own=start.units.filter(eligible),foot=own.filter(u=>['spear','sword','pike','militia'].includes(u.type)),cav=own.filter(u=>['knight','lightHorse'].includes(u.type)),arch=own.filter(u=>['archer','crossbow'].includes(u.type));
   let primary=[],destination=null;
   if(scenario==='flank'){
    assert(cav.length>=2);primary=cav.map(u=>u.id);const a=cav[0],dy=a.y<450?-1:1;destination={x:a.x+180,y:Math.max(110,Math.min(790,a.y+dy*110))};
    const points=[{x:a.x+20,y:a.y},{x:a.x+75,y:destination.y},destination];
    const paths=await send(primary,'move',points);assert(paths.every(o=>o.path.length>=2));await nativeTap('#program');await p.locator('#condition').selectOption('complete');await nativeTap('#addStage');await nativeTap('#orders [data-kind="brace"]');
    const orders=(await saved(p)).orders;assert(primary.every(id=>orders[id].stages?.at(-1)?.kind==='brace'&&orders[id].stages.at(-1).when==='complete'));plannedActions.push({name:'cavalry bypass and conditional defence',ids:primary,points,orders});
   }else if(scenario==='reserve'){
    const front=foot[0],reserve=foot[1];assert(front&&reserve);primary=[reserve.id];destination={x:front.x+100,y:Math.max(100,Math.min(800,front.y+(front.y<450?140:-140)))};
    const points=[{x:reserve.x+15,y:reserve.y},{x:reserve.x+65,y:destination.y},destination];assert(reserve.x<front.x-50,'Reserve must start behind the line');const paths=await send(primary,'reserve',points);
    assert(paths[0].nav===true&&paths[0].path.length>=2);assert(distance(destination,front)>90);plannedActions.push({name:'separate reserve approach',ids:primary,points,paths,occupied:{x:front.x,y:front.y}});
   }else if(scenario==='screen'){
    assert(foot.length>=2&&arch.length);primary=foot.map(u=>u.id);const a=foot[0];destination={x:a.x+70,y:a.y};await send(primary,'move',[destination]);await p.locator('#formation').selectOption('line');let orders=(await saved(p)).orders;assert(primary.every(id=>orders[id]?.form==='line'));
    await roster(arch.map(u=>u.id));await nativeTap('#orders [data-kind="brace"]');orders=(await saved(p)).orders;assert(arch.every(u=>orders[u.id]?.kind==='brace'));assert(primary.every(id=>orders[id]?.path?.length));plannedActions.push({name:'infantry screen and independent missile order',ids:primary,archers:arch.map(u=>u.id),orders});
   }else{
    await p.evaluate(()=>{window.__bowNativePointers=[];for(const type of ['pointerdown','pointerup','pointercancel','click'])document.addEventListener(type,e=>{const rect=document.getElementById('map').getBoundingClientRect();window.__bowNativePointers.push({event:type,type:e.pointerType,trusted:e.isTrusted,target:e.target.id||e.target.tagName,client:[e.clientX,e.clientY],rect:[rect.left,rect.top,rect.width,rect.height],camera:window.integratedQA.receipt()?.camera})},true)});
    const first=foot[0];await nativeTap('#fit');await settle();await mapTap(first);await p.waitForFunction(id=>window.integratedQA.receipt()?.selected?.includes(id),first.id);await nativeTap('#clear');
    await nativeTap('#plus');const zoom=(await settle()).camera;
    const corridor=await p.evaluate(()=>{const b=document.getElementById('map').getBoundingClientRect(),hits=[];for(let y=b.top+20;y<b.bottom-40;y+=12)for(let x=b.left+20;x<b.right-48;x+=12){const pts=[{x,y},{x:x+14,y:y+10},{x:x+28,y:y+20}];if(pts.every(a=>document.elementFromPoint(a.x,a.y)?.id==='map'))hits.push(pts)}return hits});
    assert(corridor.length>=12,'Insufficient genuine unobstructed pan corridors: '+corridor.length);interaction.push({kind:'pan-corridors',count:corridor.length});await drag(corridor[Math.floor(corridor.length/2)]);const pan=(await settle()).camera;assert.notDeepEqual(pan.o,zoom.o,'Camera did not pan');await nativeTap('#fit');await settle();
    primary=foot.map(u=>u.id);destination={x:first.x+80,y:first.y+20};await send(primary,'move',[destination]);
    const planned=(await saved(p)).orders;await nativeTap('#undo');assert.deepEqual((await saved(p)).orders,{});await nativeTap('#redo');assert.deepEqual((await saved(p)).orders,planned);
    const nativePointers=await p.evaluate(()=>window.__bowNativePointers);if(mobile)assert(nativePointers.some(e=>e.target==='map'&&e.type==='touch'&&e.trusted),'No trusted touch pointer reached the map');touch.push(...nativePointers);
    measurements.push(await metrics('existing-expanded'));await shot('existing-orders');
    await reopen('field',true);await roster(primary);measurements.push(await metrics('compact-expanded'));await shot('compact-orders');
    await nativeTap('#sheet');assert(await p.locator('#undo').isVisible()&&await p.locator('#redo').isVisible(),'Undo/redo lost after collapse');measurements.push(await metrics('compact-collapsed'));await shot('compact-collapsed');await nativeTap('#sheet');
    if(mobile){
      const snapshot=await saved(p);const alternate={width:viewport.height,height:viewport.width};await p.setViewportSize(alternate);await settle();assert.deepEqual((await saved(p)).orders,snapshot.orders);assert.deepEqual((await saved(p)).state,snapshot.state);measurements.push(await metrics('rotated'));
      await p.setViewportSize(viewport);await settle();assert.deepEqual((await saved(p)).orders,snapshot.orders);assert.deepEqual((await saved(p)).state,snapshot.state);
      const anchor=(await saved(p)).state.units.find(u=>u.id===primary[0]),waypoints=[{x:anchor.x+20,y:anchor.y},{x:anchor.x+60,y:anchor.y+20},{x:anchor.x+80,y:anchor.y+20}];
      const priorOrders=snapshot.orders,paths=await send(primary,'move',waypoints);assert(paths.every(o=>o.path.length>=2),'Missing actual waypoint route');const waypointOrders=(await saved(p)).orders;await nativeTap('#sheet');await nativeTap('#undo');assert.deepEqual((await saved(p)).orders,priorOrders);await nativeTap('#redo');assert.deepEqual((await saved(p)).orders,waypointOrders);measurements.push(await metrics('compact-collapsed-active-undo'));await nativeTap('#sheet');await nativeTap('#program');await p.locator('#condition').selectOption('complete');await nativeTap('#addStage');await nativeTap('#orders [data-kind="brace"]');
      const awaitableOrders=(await saved(p)).orders;assert(primary.every(id=>(awaitableOrders[id]?.stages||[]).some(s=>s.kind==='brace'&&s.when==='complete')),'Missing conditional follow-up');
    }
    if(view==='candidate'){await nativeTap('#integrated-camera');await settle();assert((await receipt(p)).camera.tactical);await shot('candidate-tactical');await nativeTap('#integrated-camera');await settle()}
    plannedActions.push({name:'native selection, route, undo/redo and camera',ids:primary,orders:(await saved(p)).orders,touch});
   }
   await shot('planned');await pair('group-command');const planned=(await saved(p)).orders;assert(primary.every(id=>planned[id]?.path?.length));const round=await fullRound();
   const moved=primary.map(id=>{const a=round.before.units.find(u=>u.id===id),b=round.after.units.find(u=>u.id===id),end=planned[id].path.at(-1);return {id,from:[a.x,a.y],to:[b.x,b.y],destination:end,progress:distance(a,end)-distance(b,end),order:b.order.kind,delay:b.delay,alive:eligible(b)}});
   assert(moved.some(u=>u.progress>2),'No ordered regiment advanced toward its planned destination');if(mobile)assert(primary.every(id=>{const u=round.after.units.find(u=>u.id===id);return u.program?.some(s=>s.kind==='brace')||u.order.kind==='brace'}),'Mobile conditional follow-up lost during execution');
   if(scenario==='screen'){const infantry=round.after.units.filter(u=>primary.includes(u.id)),missiles=round.after.units.filter(u=>arch.some(a=>a.id===u.id));assert(infantry.every(u=>missiles.every(v=>u.x>v.x+20)),'Infantry not ahead of missile line');plannedActions.push({screen:infantry.map(u=>({id:u.id,x:u.x,y:u.y,form:u.form})),missiles:missiles.map(u=>({id:u.id,x:u.x,y:u.y,order:u.order.kind}))})}
   if(scenario==='flank')assert(primary.every(id=>{const u=round.after.units.find(u=>u.id===id);return u.program?.some(s=>s.kind==='brace')||u.order.kind==='brace'}),'Conditional follow-up lost during execution');
   if(!round.after.result){
    await settle();const expectedLoss=round.before.units.filter(v=>v.side===0).reduce((n,v)=>n+Math.max(0,v.n-(round.after.units.find(u=>u.id===v.id)?.n||0)),0),expectedRouts=round.after.units.filter(v=>v.side===0&&v.rout&&!round.before.units.find(u=>u.id===v.id)?.rout).length;
    const brief=await p.evaluate(()=>{const el=document.getElementById('round-brief'),log=document.getElementById('log'),desk=document.getElementById('desk');const desc=e=>{const c=getComputedStyle(e),b=e.getBoundingClientRect();return {hidden:e.hidden,rect:b.toJSON(),display:c.display,visibility:c.visibility,overflow:c.overflow,flexShrink:c.flexShrink,minHeight:c.minHeight,maxHeight:c.maxHeight,fontSize:c.fontSize,scrollHeight:e.scrollHeight,clientHeight:e.clientHeight}};
     const b=el.getBoundingClientRect(),r=log.getBoundingClientRect(),hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);return {text:el.textContent,phase:window.integratedQA.receipt()?.phase,brief:desc(el),parent:desc(log),desk:desc(desk),inside:b.top>=r.top&&b.bottom<=r.bottom+1&&b.left>=r.left&&b.right<=r.right+1,hit:!!hit?.closest('#log'),viewport:b.top>=0&&b.bottom<=innerHeight&&b.left>=0&&b.right<=innerWidth}});interaction.push({kind:'round-brief',...brief,expectedLoss,expectedRouts});
    assert(await p.locator('#round-brief').isVisible());assert.equal(brief.phase,'plan');assert(!brief.brief.hidden&&brief.inside&&brief.hit&&brief.viewport,'Round brief clipped or occluded');assert(parseFloat(brief.brief.fontSize)>=12);assert(brief.brief.clientHeight>=brief.brief.scrollHeight-1);assert(brief.parent.rect.height>=44);
    const expectedText='Потери '+Math.round(expectedLoss).toLocaleString('ru-RU')+' · бегства '+expectedRouts;assert.equal(brief.text,expectedText);await shot('brief');
    await nativeTap('#log');assert(await p.locator('#round-detail').isVisible());assert.equal(await p.locator('#round-loss').innerText(),Math.round(expectedLoss).toLocaleString('ru-RU'));assert.equal(await p.locator('#round-routs').innerText(),String(expectedRouts));assert.equal(await p.locator('[data-round-unit]').count(),round.before.units.filter(v=>v.side===0).length);assert(await p.locator('#round-events').isVisible());await shot('brief-detail');await nativeTap('#close');await nativeTap('#regiment-panel');await nativeTap('[data-role-pick="all"]');const selected=await p.locator('#command-roster input:checked').evaluateAll(xs=>xs.map(x=>+x.dataset.unit));const disallowed=round.after.units.filter(u=>u.side===0&&!eligible(u));assert(disallowed.every(u=>!selected.includes(u.id)));for(const u of disallowed){const checkbox=p.locator('#command-roster [data-unit="'+u.id+'"]');if(u.n>=1&&!u.escaped&&u.rout)assert(await checkbox.isDisabled());else assert.equal(await checkbox.count(),0)}await nativeTap('#close');plannedActions.push({excluded:disallowed.map(u=>({id:u.id,rout:u.rout,n:u.n,escaped:u.escaped})),eligibleSelection:selected})}
   await reopen('field',true);assert.deepEqual((await saved(p)).state,round.after);
   if(scenario==='cycle'){
    for(let i=0;i<12&&!(await saved(p)).state.result;i++)await fullRound();
    assert((await saved(p)).state.result,'First operation did not conclude');const final=(await saved(p)).state;
    for(const style of ['field','ledger']){await reopen(style);if(!await p.locator('#dialog').isVisible())await nativeTap('#confirm');await shot(style+'-result');assert(await p.locator('#campaign-route').isVisible());const options=await p.locator('#campaign-route option').evaluateAll(xs=>xs.map(x=>x.value));assert(options.length);await p.locator('#campaign-route').selectOption(options[0]);await shot(style+'-decision');assert.deepEqual((await saved(p)).state,final)}
    await nativeTap('#campaign-rest');await phase('deploy');assert.equal((await saved(p)).state.custom.campaign.stage,2);await reopen('ledger');
   }
   assert.equal(errors.length,0);results.push({scenario,engine,layout,view,plannedActions,moved,measurements,actions,touch,round:round.finalFrame,interaction,errors});
  }catch(e){await shot('failure').catch(()=>{});results.push({scenario,engine,layout,view,actions,touch,measurements,plannedActions,interaction,pointers:await p.evaluate(()=>window.__bowNativePointers||[]).catch(()=>[]),errors,error:e.stack,receipt:await receipt(p).catch(()=>null)});throw e}finally{await context.close()}
 }
 }finally{await writeFile(out+'/qualification.json',JSON.stringify(results,null,2))}
});
