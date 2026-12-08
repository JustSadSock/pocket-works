import type {Page} from '@playwright/test';

export async function openSetupOptions(page:Page, section:'map'|'command'|'more'){
 const ids=section==='more'?['setup-more']:['setup-preparation',`setup-${section}-options`];
 for(const id of ids){
  const group=page.locator('#'+id);
  await group.waitFor({state:'visible'});
  if(await group.getAttribute('open')===null)await group.locator(':scope > summary').click();
 }
}
