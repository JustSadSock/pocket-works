import assert from 'node:assert/strict';
import test from 'node:test';
import {detailStripPixelBudget,detailReusePlan,sparseBandPlan,paintRegion} from './relief-cache.js';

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


const previousDetail={axis:'tactical',ppm:1,canvas:{width:1440,height:900},rect:{u:0,v:0,r:1440,b:900}};
test('Chromium integer-aligned diagonal pan reuses the native overlap and exposes two bounded regions',()=>{
 const view={u:35,v:17,r:1475,b:917};
 const plan=detailReusePlan(previousDetail,view,1440,900,1,'tactical',294912);
 assert(plan);
 assert.equal(plan.dxPixels,35);assert.equal(plan.dyPixels,17);
 assert.equal(plan.missingPixels,55385);assert.equal(plan.reusedPixels,1240615);
 assert.deepEqual(plan.regions.map(({destX,destY,width,height})=>({destX,destY,width,height})),[
  {destX:0,destY:883,width:1440,height:17},
  {destX:1405,destY:0,width:35,height:883}
 ]);
});
test('Chromium overlap reuse supports reverse diagonal pans',()=>{
 const plan=detailReusePlan(previousDetail,{u:-35,v:-17,r:1405,b:883},1440,900,1,'tactical',294912);
 assert(plan);assert.equal(plan.missingPixels,55385);assert.equal(plan.reusedPixels,1240615);
});
test('fractional native-pixel shifts fall back instead of resampling old detail',()=>{
 assert.equal(detailReusePlan(previousDetail,{u:35.25,v:17,r:1475.25,b:917},1440,900,1,'tactical',294912),null);
});
test('different axis, density, or backing dimensions do not reuse detail',()=>{
 const view={u:35,v:17,r:1475,b:917};
 assert.equal(detailReusePlan(previousDetail,view,1440,900,1,'wide',294912),null);
 assert.equal(detailReusePlan(previousDetail,view,1440,900,1.01,'tactical',294912),null);
 assert.equal(detailReusePlan(previousDetail,view,720,900,1,'tactical',294912),null);
});
test('non-overlapping views and oversized exposed areas retain full-viewport preparation',()=>{
 assert.equal(detailReusePlan(previousDetail,{u:1500,v:0,r:2940,b:900},1440,900,1,'tactical',294912),null);
 assert.equal(detailReusePlan(previousDetail,{u:35,v:17,r:1475,b:917},1440,900,1,'tactical',50000),null);
});
test('unchanged viewport has no exposed region and does not manufacture a reuse plan',()=>{
 assert.equal(detailReusePlan(previousDetail,previousDetail.rect,1440,900,1,'tactical',294912),null);
});

test('sparse plan preserves every nonzero alpha including translucent pixels and gutters',()=>{
 const w=240,h=80,rgba=new Uint8Array(w*h*4);
 for(let y=20;y<60;y++)for(const [l,r] of [[12,45],[190,225]])for(let x=l;x<r;x++)rgba[(y*w+x)*4+3]=x%2?1:255;
 const plan=sparseBandPlan(rgba,w,h);assert.equal(plan.regions.length,2);assert.equal(plan.nonzero,2720);assert.equal(plan.transparent,w*h-2720);assert.equal(plan.partial,1360);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(rgba[(y*w+x)*4+3])assert(plan.regions.some(r=>x>=r.x&&x<r.x+r.w&&y>=r.y&&y<r.y+r.h));
 assert(plan.regions[1].x>=plan.regions[0].x+plan.regions[0].w);assert(plan.regionPixels<w*h*.65);
});
test('sparse plan handles transparent and fully occupied bands',()=>{
 const w=50,h=40,rgba=new Uint8Array(w*h*4);assert.deepEqual(sparseBandPlan(rgba,w,h).regions,[]);
 rgba.fill(255);assert.deepEqual(sparseBandPlan(rgba,w,h).regions,[{x:0,y:0,w,h}]);
});
test('cropped band keeps original affine transform and viewport clipping',()=>{
 const calls=[],ctx={drawImage(...args){calls.push(args)}},canvas={width:240,height:80},band={canvas,rect:{u:10,v:20,r:170,b:20+80/1.5}},view={u:30,v:25,r:150,b:65},region={u:50,v:30,r:90,b:50},m={};
 assert(paintRegion(ctx,band,view,.9,m,'vegetation',1,region));
 const a=calls[0];assert.equal(a[0],canvas);assert(Math.abs(a[1]-60)<1e-9);assert(Math.abs(a[2]-15)<1e-9);assert(Math.abs(a[3]-60)<1e-9);assert(Math.abs(a[4]-30)<1e-9);assert.deepEqual(a.slice(5),[18,4.5,36,18]);assert.equal(m.vegetationBlits,1);
});
