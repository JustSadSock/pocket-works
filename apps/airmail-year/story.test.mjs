import test from 'node:test';
import assert from 'node:assert/strict';
import {telegram, availableYears, ticket} from './story.js';

const entry = (date,from='A',props={}) => ({date:date+'T12:00:30',from,type:'message',text:'private text',...props});
const demo={type:'personal_chat',messages:[
  entry('2025-01-20'),
  entry('2026-02-14','B',{photo:'(not downloaded)'}),
  entry('2026-02-14','A',{media_type:'voice_message',duration_seconds:121}),
  entry('2026-02-15','B',{text:['ha',{type:'bold',text:'hahaha❤'}]}),
  entry('2026-06-30','A',{text:'🤣',forwarded_from:'C'}),
  entry('2026-12-31','A',{type:'service',action:'phone_call',duration_seconds:3660}),
  entry('2026-12-31','A',{type:'service',action:'pin_message'}),
]};
test('Local calendar dates, partial years, calls and photos',()=>{
  assert.deepEqual(availableYears(demo),['2026','2025']);
  const b=ticket(telegram(demo,'2026'));
  assert.equal(b.pages[1].title,'4');
  assert.equal(b.pages[1].value,'3 дн.');
  assert.deepEqual(b.chart,[0,3,0,0,0,1,0,0,0,0,0,0]);
  assert.equal(b.pages[2].facts.at(-2)[1],'1  /  1');
  assert.equal(b.pages.at(-1).facts.at(-1)[1],'1 ч 1 мин');
  assert.equal(b.pages.at(-1).facts[1][1],'1');
  assert.equal(b.pages.at(-1).facts[2][1],'1');
  assert.doesNotMatch(JSON.stringify(b),/private text|from_id|not downloaded/);
});
test('Reject empty, group, multi-party and corrupt tickets',()=>{
  for(const b of [null,{}, {type:'personal_chat',messages:[]},{...demo,type:'private_group'}]) assert.throws(()=>availableYears(b));
  assert.throws(()=>telegram({...demo,messages:[...demo.messages,entry('2026-12-20','C')]},'2026'));
  const bad=telegram(demo,'2026');
  bad.pages[1].photo='https://invalid.example/look';
  assert.throws(()=>ticket(bad));
  bad.pages[1].photo='data:image/svg+xml;base64,QQ==';
  assert.throws(()=>ticket(bad));
  assert.throws(()=>ticket({...bad,chart:[-1]}));
});
