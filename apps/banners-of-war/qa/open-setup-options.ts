import {expect,type Page} from '@playwright/test';

async function closePrepPrompt(page:Page){
 const dialog=page.locator('dialog.prep-window[open]');
 if(await dialog.count())await dialog.getByRole('button',{name:'Закрыть',exact:true}).click();
}
export async function openSetupOptions(page:Page, section:'map'|'command'|'more'){
 const prep=page.locator('#setup-preparation');
 const open=await prep.getAttribute('open')!==null;
 const panel=page.locator('#setup-'+section+'-options');
 if(section==='more'){
  await closePrepPrompt(page);
  if(open)await prep.locator('.setup-return').click();
  const more=page.locator('#setup-more');
  if(await more.getAttribute('open')===null)await more.locator(':scope > summary').click();
  return;
 }
 if(await panel.isVisible())return;
 await closePrepPrompt(page);
 if(!open)await page.locator('#home-v6-native').getByRole('button',{name:'Настроить битву',exact:true}).click();
 await prep.locator('[data-prep-dialog="setup-'+section+'-options"]').click();
 await expect(panel).toBeVisible();
}

export async function choosePrepOption(page:Page,id:string,value:string){
 const source=page.locator('#'+id);
 if(id==='landscape'){
  await closePrepPrompt(page);
  const toggle=page.locator('#prep-landscape-toggle');
  if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();
  await page.locator('#prep-landscape [data-terrain="'+value+'"]').click();
 }else{
  if(['objective','difficulty','map-preset'].includes(id))await closePrepPrompt(page);
  const face=page.locator('#'+id+' + .fa-control > .fa-trigger');
  if(await face.isVisible()){
   const label=await source.locator('option').evaluateAll((opts,v)=>opts.find(opt=>(opt as HTMLOptionElement).value===v)?.textContent?.trim(),value);
   if(!label)throw Error('Missing setup option: '+id+'='+value);
   await face.click();
   const list=page.locator('#'+await face.getAttribute('aria-controls'));
   await list.getByRole('option',{name:label,exact:true}).click();
  }else await source.selectOption(value);
 }
 await expect(source).toHaveValue(value);
}

// Deployment controls are inert until map preparation finishes. Keep the
// short action timeouts for the controls themselves.
export async function waitForField(page:Page,early=false){
 // The launch itself is asynchronous. The overlay starts hidden on the menu.
 const battle=page.locator('#battle');
 await expect(battle).toBeVisible({timeout:25000});
 // Multi-launch tests exercise the normal early entry action as well.
 if(early&&await page.locator('#atlas-preflight-skip').isVisible()){
  try{await page.locator('#atlas-preflight-skip').click({timeout:2000})}
  catch(error){if(await page.locator('#atlas-preflight').isVisible())throw error}
 }
 await expect(battle).toHaveJSProperty('inert',false,{timeout:25000});
 await expect(page.locator('#atlas-preflight')).toBeHidden();
}
export async function startPreparedBattle(page:Page,{wait=true}={}){
 await closePrepPrompt(page);
 await page.locator('#start-prepared').click();
 if(wait)await waitForField(page);
}

export async function startPreparedClassicBattle(page:Page){
 await closePrepPrompt(page);
 await page.locator("#foot-engine-standard").click();
 await page.locator("#start-prepared").click();
}
