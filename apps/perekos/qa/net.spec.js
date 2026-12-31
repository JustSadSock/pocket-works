import {openHistory} from './history/fixture.js';
import {test,expect} from '@playwright/test';
test.use({serviceWorkers:'block'});
async function mockPocketNet(page,{guest=false,rules=9}={}){
 await page.route('**/pocket-id/me',route=>route.fulfill({status:503,body:'offline'}));
 await page.route('**/pocketnet/session',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({token:'fake-pocketnet-token'})}));
 await page.addInitScript(({guest,rules})=>{
  const roomId='aabbbccc-0000-4000-8000-000000000000';
  const players=[{id:'host',name:'Первый маг',avatar:'clay',verified:false},{id:'guest',name:'Второй маг',avatar:'wave',verified:false}];
  const mock={roomId,players,packetCount:0,commands:[],match:null,phase:'lobby',revision:1,code:'AABBBCCC',guest,picked:false,ready:false,makeMatch:null,startRound:null};
  const my=guest?1:0;
  const view=()=>({phase:mock.phase,revision:++mock.revision,host:'host',me:my,seats:['host','guest'],rulesVersion:rules,gameMode:mock.mode,tideDeadline:Date.now()+20000,nextSeq:1,match:mock.match,players,mages:['kindle','wire'],picked:mock.picked,ready:mock.ready,offers:['on_hurt','heal','double'],connected:true,opponentConnected:true});
  function event(socket,m){socket.onmessage?.({data:JSON.stringify({wireVersion:1,...m})})}
  function refresh(socket){event(socket,{type:'game_event',roomId,event:{type:'state',payload:view()}})}
  function join(socket){event(socket,{type:'room_joined',roomId,gameId:'perekos',version:'v'+rules,state:view(),players})}
  class FakeWebSocket{
   static OPEN=1;static CLOSED=3;
   constructor(){this.readyState=0;mock.socket=this;setTimeout(()=>{if(this.readyState!==3){this.readyState=1;this.onopen?.()}},8)}
   async send(data){
    const msg=JSON.parse(data);mock.commands.push(msg);
    if(msg.type==='auth'){event(this,{type:'authenticated',player:{id:guest?'guest':'host',name:'Маг'}});return}
    if(msg.type==='create_room'||msg.type==='join_room'){join(this);return}
    if(msg.type!=='game_message')return;
    const p=msg.payload||{};
    if(p.type==='mage'){mock.commands.push({kind:'mage_selected',mageId:p.mageId});return}
    if(p.type==='start'||p.type==='rematch'){
     mock.match=mock.makeMatch(123);
     mock.mode=p.gameMode;mock.phase=rules===23?mock.match.phase:'fight';mock.packetCount=0;mock.picked=false;mock.ready=false;
     refresh(this);
    }else if(p.type==='input'&&mock.phase==='fight'){
     mock.packetCount++;
     if(mock.packetCount>5){mock.phase='draft';mock.match.phase='draft';mock.match.score[0]=1;mock.match.lastWinner=0;refresh(this)}
     else if(mock.packetCount%2===0)refresh(this);
    }else if(p.type==='pick'&&mock.phase==='draft'){
     if(!mock.picked){mock.match.actors[my].runes.push(p.rune);mock.picked=true;refresh(this)}
    }else if(p.type==='ready'&&mock.phase==='draft'){
     mock.ready=true;mock.match.actors[my].runes=[...p.runes];
     mock.startRound(mock.match);mock.phase='fight';mock.packetCount=0;refresh(this);
    }else if(p.type==='sync')refresh(this);
   }
   close(){this.readyState=3;this.onclose?.({})}
  }
  window.WebSocket=FakeWebSocket;window.__netMock=mock;
 },{guest,rules});
}
test('Historical engine / PocketNet menu: create, room invitation, active fight, private rune and ready transition',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await mockPocketNet(page);
 await openHistory(page,'',{waitUntil:'domcontentloaded'});
 await page.evaluate(async()=>{const core=await import('/apps/perekos/core.mjs');window.__netMock.makeMatch=core.makeMatch;window.__netMock.startRound=core.startRound});
 await page.locator('#online-open').click();
 await expect(page.locator('#online-lobby')).toBeVisible();
 await page.locator('#net-create').click();
 await expect(page.locator('#net-room-info')).toBeVisible();
 await expect(page.locator('#net-copy-code')).toHaveText('AABBBCCC');
 await expect(page.locator('#net-players .net-player')).toHaveCount(2);
 await expect(page.locator('#net-start')).toBeVisible();
 await page.locator('#net-start').click();
 await expect(page.locator('#hud')).toBeVisible({timeout:9000});
 await expect.poll(()=>page.evaluate(()=>window.__netMock.commands.filter(m=>m.payload?.type==='input').length),{timeout:6000}).toBeGreaterThan(5);
 await expect(page.locator('#draft')).toBeVisible({timeout:6000});
 await expect(page.locator('.rune-choice')).toHaveCount(3);
 await page.locator('.rune-choice').first().click();
 await expect(page.locator('#build')).toBeVisible();
 await expect(page.locator('.bench-slot')).toHaveCount(3);
 await page.locator('#bench-fight').click();
 await expect(page.locator('#hud')).toBeVisible();
 expect(await page.evaluate(()=>window.__netMock.commands.some(m=>m.payload?.type==='ready'))).toBe(true);
 expect(errors).toEqual([]);
});
test('Historical engine / friend accepts invite and joins on the second stable server seat',async({page})=>{
 await mockPocketNet(page,{guest:true});
 await openHistory(page,'?room=AABBBCCC',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#online-lobby')).toBeVisible();
 await page.locator('#net-join').click();
 await expect(page.locator('#net-room-info')).toBeVisible();
 await expect(page.locator('#net-start')).toBeHidden();
 await expect(page.locator('#net-copy-code')).toHaveText('AABBBCCC');
 expect(await page.evaluate(()=>window.__netMock.commands.some(m=>m.type==='join_room'))).toBe(true);
 await page.locator('#net-back').click();
 await expect(page.locator('#menu')).toBeVisible();
});

test('Historical engine / PocketNet v13 links rune editor, physical combat and post-round server draft',async({page})=>{
 const pageErrors=[];page.on('pageerror',e=>pageErrors.push(e.message));
 await page.route('**/pocket-id/me',r=>r.fulfill({status:503,body:'offline'}));
 await page.route('**/pocketnet/session',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({token:'v10-mock'})}));
 await page.addInitScript(()=>{
  const roomId='aabbbccc-0000-4000-8000-000000000000';
  const players=[{id:'host',name:'Маг камня'},{id:'guest',name:'Маг огня'}];
  const mock={mode:'rupture',schools:['fire','fire'],phase:'lobby',revision:0,commands:[],match:null,book:null,ready:false,socket:null,magicStage:0,magicChoices:[],magicPicked:false};
  const push=(type,data)=>mock.socket?.onmessage?.({data:JSON.stringify({wireVersion:1,type,...data})});
  const view=()=>({phase:mock.phase,revision:++mock.revision,host:'host',me:0,seats:['host','guest'],
    rulesVersion:13,gameMode:mock.mode,schools:mock.schools,mages:['kindle','wire'],
    archetypes:['striker','shaper'],match:mock.match,loadout:mock.book,picked:false,
    ready:mock.ready,magicStage:mock.magicStage,magicChoices:mock.magicChoices,magicPicked:mock.magicPicked,nextSeq:0,players,connected:true,opponentConnected:true});
  const refresh=()=>push('game_event',{roomId,event:{type:'state',payload:view()}});
  mock.refresh=refresh;
  class WebSocketMock{
   constructor(){this.readyState=0;mock.socket=this;setTimeout(()=>{this.readyState=1;this.onopen?.()},8)}
   send(data){
    const msg=JSON.parse(data);mock.commands.push(msg);
    if(msg.type==='auth'){push('authenticated',{player:{id:'host',name:'Маг'}});return}
    if(msg.type==='create_room'){
     push('room_joined',{roomId,gameId:'perekos',version:'v10',state:view(),players});return;
    }
    if(msg.type!=='game_message')return;
    const p=msg.payload||{};
    if(p.type==='mode'){mock.mode=p.gameMode;refresh()}
    else if(p.type==='magic-school'){mock.schools[0]=p.school;refresh()}
    else if(p.type==='start'&&mock.mode==='magic-v2'){
     mock.book=window.__netMagic.createMagicLoadout(mock.schools[0],{starter:'attack'});
     for(const id of ['u_on_cast','u_guard','st_shards','st_wall','u_size']){
      const add=window.__netMagic.grantEarnedMagicRune(mock.book,id);
      if(add.ok)mock.book=add.state;
     }
     mock.match=window.__netMagic.makeMagicV2Practice(mock.schools[0]);
     mock.match.gameMode='duel';mock.match.magicLoadouts[0]=mock.book;
     mock.match.magicLoadouts[1]=window.__netMagic.createMagicLoadout('fire',{starter:'attack'});
     mock.match.magicSchool=mock.schools[0];
     mock.phase='magic-build';refresh();
    }
    else if(p.type==='magic-edit'&&mock.phase==='magic-build'){
     const reply=window.__netMagic.applyMagicEdit(mock.book,p.command);
     if(reply.ok){mock.book=reply.state;mock.match.magicLoadouts[0]=mock.book;refresh()}
    }
    else if(p.type==='magic-pick'&&mock.phase==='magic-offer'){
     const choice=mock.magicChoices[p.index];
     if(p.stage!==mock.magicStage||!choice)return;
     mock.magicPicked=true;refresh();
     for(const id of choice.runes){
      const added=window.__netMagic.grantEarnedMagicRune(mock.book,id);
      if(added.ok)mock.book=added.state;
     }
     mock.match.magicLoadouts[0]=mock.book;
     mock.magicChoices=[];mock.phase='magic-build';mock.magicPicked=false;refresh();
    }
    else if(p.type==='magic-ready'&&mock.phase==='magic-build'){
     mock.ready=true;refresh();
     mock.phase='fight';mock.match.phase='fight';mock.ready=false;refresh();
    }
    else if(p.type==='sync')refresh();
   }
   close(){this.readyState=3;this.onclose?.({})}
  }
  WebSocketMock.OPEN=1;
  window.WebSocket=WebSocketMock;window.__netV10=mock;
 });
 await openHistory(page,'',{waitUntil:'domcontentloaded'});
 await page.evaluate(async()=>{
  const [rules,core]=await Promise.all([import('/apps/perekos/magic-v2-rules.mjs'),import('/apps/perekos/core.mjs')]);
  window.__netMagic={createMagicLoadout:rules.createMagicLoadout,
   grantEarnedMagicRune:rules.grantEarnedMagicRune,applyMagicEdit:rules.applyMagicEdit,
   makeMagicV2Practice:core.makeMagicV2Practice};
 });
 await page.locator('#online-open').click();await page.locator('#net-create').click();
 await expect(page.locator('#net-mode-magic-v2')).toBeEnabled();
 await page.locator('#net-mode-magic-v2').click();
 await expect(page.locator('#net-school-area')).toBeVisible();
 await page.locator('#net-school-options .v2-stone').click();
 await page.locator('#net-start').click();
 await expect(page.locator('#magic-v2')).toBeVisible();
 await expect(page.locator('.v2-kicker')).toContainText('Камень');
 // A server heartbeat must not detach the actual button under an iOS finger.
 const stableOnHeartbeat=await page.evaluate(()=>{
  const tab=document.querySelectorAll('.v2-tab')[1];
  window.__netV10.socket.send(JSON.stringify({type:'game_message',payload:{type:'sync'}}));
  return tab===document.querySelectorAll('.v2-tab')[1];
 });
 expect(stableOnHeartbeat).toBe(true);
 await page.locator('.v2-tab').nth(1).click();
 const avail=page.locator('.v2-reserve-item').filter({hasText:'При выстреле'});
 await avail.locator('.v2-equip').first().click();
 await page.locator('.v2-reserve-item').filter({hasText:'Защититься'}).locator('.v2-equip').first().click();
 await expect(page.locator('.v2-editor .v2-installed')).toHaveCount(2);
 page.once('dialog',d=>d.accept());await page.locator('.v2-seal').click();
 await expect(page.locator('.v2-sealed')).toHaveCount(1);
 expect(await page.evaluate(()=>window.__netV10.commands.some(x=>x.payload?.type==='magic-edit'&&x.payload?.command?.type==='seal'))).toBe(true);
 await page.locator('.v2-play').click();
 await expect(page.locator('#hud')).toBeVisible({timeout:8000});
 await expect.poll(()=>page.evaluate(()=>window.__netV10.commands.filter(x=>x.payload?.type==='input').length),{timeout:5000}).toBeGreaterThan(0);
 await page.evaluate(()=>{
  const mock=window.__netV10;
  mock.phase='magic-offer';mock.magicStage=1;mock.magicPicked=false;
  mock.magicChoices=[
   {index:0,kind:'bundle',rarity:'common',runes:['u_guard','u_size']},
   {index:1,kind:'single',rarity:'uncommon',runes:['st_wall']},
   {index:2,kind:'single',rarity:'rare',runes:['u_heal']}
  ];
  mock.refresh();
 });
 await expect(page.locator('.v2-pack')).toHaveCount(3);
 await expect(page.locator('.v2-pack-rune')).toHaveCount(4);
 await page.locator('.v2-pack-choose').nth(1).click();
 await expect(page.locator('.v2-editor')).toBeVisible();
 expect(await page.evaluate(()=>window.__netV10.commands.some(x=>
  x.payload?.type==='magic-pick'&&x.payload?.index===1&&x.payload?.stage===1))).toBe(true);
 expect(pageErrors).toEqual([]);
});

test('Current invite opens directly in the lobby, handles old rooms and returns to solo',async({page})=>{
 await mockPocketNet(page,{guest:true})
 await page.goto('/apps/perekos/?room=AABBBCCC')
 await expect(page.locator('#net-code')).toHaveValue('AABBBCCC')
 await page.click('#net-join')
 await expect(page.locator('#net-feedback')).toContainText('старой версии')
 await page.click('#net-back')
 await page.click('#open-tide')
 await expect(page.locator('#draft')).toBeVisible()
})
test('Current PocketNet host starts Confluence without a mode picker',async({page})=>{
 await mockPocketNet(page,{rules:23})
 await page.goto('/apps/perekos/')
 await page.click('#online-open')
 await page.fill('#net-code','ABCD')
 await page.click('#net-join')
 await expect(page.locator('#net-feedback')).toContainText('8 символов')
 await page.evaluate(async()=>{
  const {flow}=await import('/apps/perekos/confluence.mjs')
  const mock=window.__netMock
  mock.makeMatch=()=>flow.fresh(55)
 })
 await page.click('#net-create')
 await expect(page.locator('#net-copy-code')).toHaveText('AABBBCCC')
 await page.click('#net-start')
 await expect(page.locator('#draft')).toBeVisible()
 expect(await page.evaluate(()=>window.__netMock.mode)).toBe('confluence')
})
