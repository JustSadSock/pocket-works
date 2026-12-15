import {test,expect} from '@playwright/test';
test('Real module worker, bounded cache and atomic alpha tile coverage',async({page})=>{
 test.setTimeout(180000);await page.goto('/apps/banners-of-war/');
 const receipt=await page.evaluate(async()=>{
  const root='/apps/banners-of-war/',{E}=await import(root+'engine.js'),{ALDER_SEED,applyApprovedAlder}=await import(root+'approved-alder.js'),{createAuthoredAlderProvider}=await import(root+'battlefield-authored-alder.mjs'),{AuthoredMaskCache}=await import(root+'battlefield-authored-mask-cache.mjs');
  const F=E.forMap(1200,900),s=F.create(ALDER_SEED,['sword'],['sword'],'adaptive','valley');applyApprovedAlder(s,{campaign:false});
  const r=await createAuthoredAlderProvider()(s,F);if(!r)throw Error('Missing exact authored registry');
  const c=new AuthoredMaskCache(r,{budget:2*1048576});
  const check=async()=>{const end=performance.now()+45000;while(!c.snapshot()){if(c.status.error)throw Error(c.status.error);if(performance.now()>end)throw Error('mask timeout '+JSON.stringify(c.status));await new Promise(r=>setTimeout(r,10))}return c.snapshot()};
  try{
   const box={sx:960,sy:320,ex:1088,ey:448},start=performance.now();c.request(box,8);const cold=await check(),coldMs=performance.now()-start,before=c.status;
   let checks=0;for(let i=0;i<100;i++){if(!c.request({sx:960+i%3,sy:320,ex:1088,ey:448},8))throw Error('stationary tile coverage missed');checks++}
   const stable=c.status;
   c.request({sx:192,sy:256,ex:320,ey:384},16);
   c.request({sx:512,sy:128,ex:640,ey:256},8);const moved=await check();
   if(moved.tiles.some(t=>t.x<512||t.x>=640||t.y<128||t.y>=256))throw Error('stale coverage');
   const afterMove=c.status;
   c.request({sx:0,sy:0,ex:1200,ey:900},16);const overview=await check(),afterOverview=c.status;
   if(overview.level!==1)throw Error('unexpected overview budget policy');
   return {coldMs,checks,initial:before,stable,afterMove,afterOverview,coldTiles:cold.tiles.length,overviewLevel:overview.level};
  }finally{c.dispose()}
 });
 console.log('V48_WORKER '+JSON.stringify(receipt));
 expect(receipt.initial.resident).toBe(4);expect(receipt.stable.builds).toBe(receipt.initial.builds);expect(receipt.stable.hits).toBe(100);
 expect(receipt.afterMove.resident).toBe(4);expect(receipt.afterOverview.bytes).toBeLessThanOrEqual(2*1048576);expect(receipt.afterOverview.evictions).toBeGreaterThan(0);expect(receipt.overviewLevel).toBe(1);
});
