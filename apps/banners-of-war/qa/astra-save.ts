import type {Page} from '@playwright/test';

// Read only last committed journals through the same native persistence API.
export async function readAstra(page:Page) {
 return await page.evaluate(async()=>{
  const {createHistoryJournal}=await import('/apps/banners-of-war/astra/history-journal.js');
  const raw=await createHistoryJournal(indexedDB).readActive();
  return raw?JSON.parse(raw):null;
 });
}
export async function writeAstra(page:Page,value:any) {
 return await page.evaluate(async v=>{
  const {createHistoryJournal}=await import('/apps/banners-of-war/astra/history-journal.js');
  await createHistoryJournal(indexedDB).writeActive(JSON.stringify(v));
 },value);
}
