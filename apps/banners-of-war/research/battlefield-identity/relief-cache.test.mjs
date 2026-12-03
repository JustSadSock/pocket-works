import assert from 'node:assert/strict';
import test from 'node:test';
import {detailStripPixelBudget} from './relief-cache.js';

const desktopChromium='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const androidChromium='Mozilla/5.0 (Linux; Android 14; Pixel 8 Pro) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const edgeAndroid='Mozilla/5.0 (Linux; Android 14; Pixel 8 Pro) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 EdgA/131.0.2903.112';
const edgeIOS='Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1 EdgiOS/131.2903.82';
const chromeIOS='Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.69 Mobile/15E148 Safari/604.1';
const safariIOS='Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const unknown='Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0';

const fallbackCases=[
 ['Desktop Chromium',desktopChromium,294912],
 ['Chromium Android',androidChromium,294912],
 ['Edge Android',edgeAndroid,294912],
 ['Edge iOS',edgeIOS,98304],
 ['Chrome iOS',chromeIOS,98304],
 ['Safari iOS',safariIOS,98304],
 ['Unknown browser',unknown,98304]
];

for(const [name,userAgent,budget] of fallbackCases){
 test('fallback: '+name,()=>{
  assert.equal(detailStripPixelBudget({userAgent}),budget);
 });
}

test('missing navigator uses the conservative budget',()=>{
 assert.equal(detailStripPixelBudget(null),98304);
});

test('reliable Chromium User-Agent Client Hints select the Chromium budget',()=>{
 const brands=[
  {brand:'Not A Brand',version:'99'},
  {brand:'Chromium',version:'131'},
  {brand:'Google Chrome',version:'131'}
 ];
 assert.equal(detailStripPixelBudget({userAgent:unknown,userAgentData:{brands}}),294912);
});

test('Edge Android User-Agent Client Hints select the Chromium budget',()=>{
 const brands=[
  {brand:'Not A Brand',version:'99'},
  {brand:'Chromium',version:'131'},
  {brand:'Microsoft Edge',version:'131'}
 ];
 assert.equal(detailStripPixelBudget({userAgent:edgeAndroid,userAgentData:{brands}}),294912);
});

test('GREASE-only brands fall back to the engine tokens',()=>{
 assert.equal(detailStripPixelBudget({userAgent:desktopChromium,userAgentData:{brands:[{brand:'Not A Brand',version:'99'}]}}),294912);
});

test('an unknown real Client Hint brand does not promote a Chrome-looking UA',()=>{
 assert.equal(detailStripPixelBudget({userAgent:desktopChromium,userAgentData:{brands:[{brand:'Unknown Browser',version:'1'}]}}),98304);
});

test('iOS WebKit engine tokens take precedence over Chromium-like brand hints',()=>{
 const brands=[{brand:'Chromium',version:'131'},{brand:'Google Chrome',version:'131'}];
 assert.equal(detailStripPixelBudget({userAgent:edgeIOS,userAgentData:{brands}}),98304);
 assert.equal(detailStripPixelBudget({userAgent:chromeIOS,userAgentData:{brands}}),98304);
});
