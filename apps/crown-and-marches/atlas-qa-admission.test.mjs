import test from 'node:test';
import assert from 'node:assert/strict';
import {loadSuites,resolveTasks,ROOT} from '../../scripts/universal-qa/plan.mjs';
import {balanceJourneyMode,commonScale} from './balance-journey-shards.mjs';
const app='crown-and-marches';
test('manifest admits full PR plan and preserves independent Resident groups',()=>{
 const suites=loadSuites(ROOT,app);assert.equal(suites.length,19);
 const smoke=resolveTasks(ROOT,{apps:[app],profile:'smoke',pullRequest:true});
 const deep=resolveTasks(ROOT,{apps:[app],profile:'deep',pullRequest:true});
 const research=smoke.filter(t=>t.suite==='resident-stabilization');assert.deepEqual(research.map(t=>t.seed),[0,1,2,3,4,5,6,7,8,9,10,11]);assert.ok(research.every(t=>t.kind==='browser-node'));
 assert.deepEqual(smoke.filter(t=>t.suite==='wealth-sinews-experiments').map(t=>t.seed),[0,1,2,3]);
 assert.ok(smoke.some(t=>t.suite==='geography-review'));assert.equal(deep.length-smoke.length,5);
 const journeys=smoke.filter(t=>t.suite==='balance-journeys');assert.deepEqual(journeys.map(t=>t.seed),[0,1,2,3,4,5,6,7,8,9,10,11]);assert.ok(journeys.every(t=>t.kind==='browser-node'));assert.equal(smoke.length,48);
 assert.deepEqual(journeys.map(t=>balanceJourneyMode(String(t.seed))),['0','1','connected-chromium','connected-webkit','maritime-chromium','maritime-webkit','genesis-chromium','genesis-webkit','genesis-matched-chromium','genesis-matched-webkit','genesis-geography-chromium','genesis-developed-chromium']);
 const isolated=resolveTasks(ROOT,{apps:[app],suite:'balance-journeys'});assert.deepEqual(isolated.map(t=>t.seed),[0,1,2,3,4,5,6,7,8,9,10,11]);assert.throws(()=>balanceJourneyMode('12'));
 const targeted=resolveTasks(ROOT,{apps:[app],suite:'resident-stabilization'});assert.equal(targeted.length,12);
 for(const id of ['living-markets-portrait-chromium','living-markets-landscape-chromium']){
  const market=suites.find(s=>s.id===id);assert.ok(market);assert.equal(market.kind,'browser-node');assert.equal(market.tier,'smoke');assert.equal(market.entry,'balance-journeys.mjs');assert.deepEqual(market.args,['genesis-'+id]);assert.equal(balanceJourneyMode(market.args[0]),'genesis-'+id);
  const expected={key:app+'-'+id,app,suite:id,kind:'browser-node',seed:null,install:false};
  assert.deepEqual(smoke.filter(t=>t.suite===id),[expected]);assert.deepEqual(resolveTasks(ROOT,{apps:[app],suite:id}),[expected]);
 }
});

test('matched Genesis common scale preserves exact observed camera bounds',()=>{const grand={minScale:677/128,maxScale:677/128*72},atlas={minScale:681/128,maxScale:681/128*72};assert.equal(commonScale(4,grand,atlas),681/128);assert.equal(commonScale(180,grand,atlas),180);assert.equal(commonScale(1000,grand,atlas),grand.maxScale);assert.throws(()=>commonScale(4,{minScale:1,maxScale:2},{minScale:3,maxScale:4}));assert.throws(()=>commonScale(4));});
