import {fileURLToPath} from 'node:url'

// Retained only for the historical rules/atlas regression suite. These three
// files live in qa/ and do not ship. Never replace the product entry in a test.
export async function openHistory(page,query='',options={}){
 for(const [url,file] of [['historical.html','start.html'],['historical.js','duels.js'],['historical.css','duels.css']]){
  const path=fileURLToPath(new URL(file,import.meta.url))
  await page.route('**/apps/perekos/'+url+'*',route=>route.fulfill({path}))
 }
 return page.goto('/apps/perekos/historical.html'+query,options)
}
