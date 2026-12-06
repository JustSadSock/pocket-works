import assert from 'node:assert/strict';
// Keep the existing deep renderer diagnostic, but run only its Chromium project.
// Then execute the desktop-only whole-viewport compositor qualification.
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
const credentialNames=['GH_TOKEN','GITHUB_TOKEN','ACTIONS_RUNTIME_TOKEN'];
const leakedCredentials=credentialNames.filter(name=>Boolean(process.env[name]));
assert.deepEqual(leakedCredentials,[],'GitHub credentials must not enter the QA runner or inherited Chromium process');
console.log('Credential isolation: PASS — GH_TOKEN/GITHUB_TOKEN/ACTIONS_RUNTIME_TOKEN absent from runner and inherited Chromium environment.');
const task=JSON.parse(process.env.PW_QA_TASK||'{}');
assert.equal(task.app,'banners-of-war','Unexpected app selected for compositor QA');
assert.equal(task.suite,'renderer-diagnostic','Unexpected suite selected for compositor QA');
assert.equal(task.kind,'browser-node','Compositor qualification must run as browser-node');
console.log('QA scope verified: Banners of War / renderer-diagnostic / Chromium-only browser-node.');
const root=process.cwd(),cli=resolve(root,'node_modules/@playwright/test/cli.js');
const result=spawnSync(process.execPath,[cli,'test','--config='+resolve(root,'scripts/universal-qa/playwright.config.mjs'),'--project=mobile-chromium','apps/banners-of-war/qa/renderer-diagnostic.spec.ts'],{cwd:root,env:process.env,stdio:'inherit'});
if(result.error)throw result.error;
if(result.status!==0)throw Error('Existing mobile-Chromium renderer diagnostic failed: '+String(result.status??result.signal));
await import('./strategic-compositor-browser.mjs');
