import {waitForField} from './open-setup-options';
import {test,expect} from '@playwright/test';

// The fixed seven-second action timeout of the declarative visual runner
// expires during Astra computation. Capture the same route at real playback.
for(const [device,width,height] of [['mobile',390,844],['desktop',1366,768]] as const){
 test('Quick battle visual journey '+device,async({browser},info)=>{
  test.setTimeout(150000);
  const mobile=device==='mobile';
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
  try{
   const page=await context.newPage(),errors:string[]=[];
   page.on('pageerror',e=>errors.push(e.message));
   const capture=async(name:string)=>info.attach(device+'-'+name,{body:await page.screenshot({fullPage:true}),contentType:'image/png'});
   const response=await page.goto(new URL('/apps/banners-of-war/',info.project.use.baseURL!).href,{waitUntil:'domcontentloaded'});
   expect(response?.ok()).toBe(true);
   const quick=page.locator('#home-v6-native button[data-page="Быстрая битва"]');
   await expect(quick).toBeVisible({timeout:16000});
   await page.evaluate(()=>document.fonts.ready.then(()=>true));
   const layout=await page.evaluate(()=>({width:Math.max(document.body.scrollWidth,document.documentElement.scrollWidth),viewport:innerWidth,body:document.body.getBoundingClientRect().width}));
   expect(layout.body).toBeGreaterThan(0);
   expect(layout.width).toBeLessThanOrEqual(layout.viewport+8);
   await capture('entry');
   await quick.click();await waitForField(page);
   await expect(page.locator('#map')).toBeVisible();
   await capture('deployment');
   for(let i=0;i<3;i++)await page.locator('#confirm').click();
   await expect(page.locator('#playback')).toBeVisible();
   await expect(page.locator('#skip')).toBeEnabled({timeout:60000});
   await capture('playback');
   await page.locator('#skip').click();
   await expect(page.locator('#round')).toContainText('2');
   await capture('after');
   expect(errors).toEqual([]);
  }finally{await context.close()}
 });
}
