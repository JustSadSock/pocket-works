// Keep the existing deep renderer diagnostic, but run only its Chromium project.
// Then execute the desktop-only whole-viewport compositor qualification.
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
const root=process.cwd(),cli=resolve(root,'node_modules/@playwright/test/cli.js');
const result=spawnSync(process.execPath,[cli,'test','--config='+resolve(root,'scripts/universal-qa/playwright.config.mjs'),'--project=mobile-chromium','apps/banners-of-war/qa/renderer-diagnostic.spec.ts'],{cwd:root,env:process.env,stdio:'inherit'});
if(result.error)throw result.error;
if(result.status!==0)throw Error('Existing mobile-Chromium renderer diagnostic failed: '+String(result.status??result.signal));
await import('./strategic-compositor-browser.mjs');
