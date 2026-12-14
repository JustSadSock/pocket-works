import assert from 'node:assert/strict';
import test from 'node:test';
import {createBattleSaves} from './battle-save.js';
const key='arena', classic=JSON.stringify({battleId:'classic',state:{units:[{}],terrain:{}}}), astra=JSON.stringify({battleId:'astra',state:{astra:true,units:[{}],terrain:{}}}), next=JSON.stringify({battleId:'next',state:{astra:{packed:'a'},units:[{}],terrain:{}}});
function fixture(seed={}, fail){
  const map=new Map(Object.entries(seed));
  const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>{if(fail===k)throw new Error('quota');map.set(k,v);}};
  return {map,saves:createBattleSaves(storage,key)};
}
test('both orderings isolate active slots by exact bytes',()=>{
  for(const order of [[classic,astra],[astra,classic]]){
    const {map,saves}=fixture();
    for(const blob of order)saves.write(blob);
    assert.equal(map.get(key),classic);
    assert.equal(map.get(key+':astra'),astra);
    assert.equal(saves.read('classic').battleId,'classic');
    assert.equal(saves.read('astra').battleId,'astra');
  }
});
test('preserve mixed legacy research bytes before classic overwrite',()=>{
  const {map,saves}=fixture({[key]:astra});
  assert.equal(saves.raw('classic'),null);
  assert.equal(saves.raw('astra'),astra);
  saves.write(classic);
  assert.equal(map.get(key+':astra'),astra);
  assert.equal(map.get(key),classic);
});
test('preserve both distinct research saves before unlocking classic',()=>{
  const {map,saves}=fixture({[key]:astra,[key+':astra']:next});
  saves.write(classic);
  assert.equal(map.get(key+':astra:recovered'),astra);
  assert.equal(map.get(key+':astra'),next);
  assert.equal(map.get(key),classic);
});
test('quota failure never overwrites legacy bytes',()=>{
  const {map,saves}=fixture({[key]:astra},key+':astra');
  assert.throws(()=>saves.write(classic),/quota/);
  assert.equal(map.get(key),astra);
});
test('explicit resume refuses cross-engine fallbacks and malformed archives',()=>{
  const {map,saves}=fixture({[key]:classic,[key+':astra']:classic});
  assert.equal(saves.read('astra'),null);
  assert.throws(()=>saves.write('{"state":null}'),TypeError);
  assert.equal(map.get(key),classic);
});
