import assert from 'node:assert/strict';
import {LayeredBattlePilot,ALDER_SIGNATURE} from './v54-battle-pilot.mjs';
const rect={sx:0,sy:0,ex:32,ey:32},scope='a',objects=[],events=[];
const tick=()=>new Promise(r=>setImmediate(r));
const manifest={revision:'test',seed:'alder-season-15',signature:ALDER_SIGNATURE,width:1200,height:900,core:512,gutter:4,tiles:{'2/0/0':{ground:{},foliage:{},buildings:null},'16/0/0':{ground:{},foliage:{},buildings:null}}};
const jobs=[];
const load=(t,r,p,s)=>new Promise(resolve=>jobs.push({t,r,p,s,resolve}));
const pilot=new LayeredBattlePilot({url:'https://example.invalid/manifest.json',fetcher:async()=>new Response(JSON.stringify(manifest)),load});
const ctx={save(){},restore(){},getTransform(){return {a:16,b:0,c:0,d:16,e:0,f:0}},setTransform(){},beginPath(){},rect(){},clip(){},drawImage(b){assert(!b.closed);events.push(b.plane)}};
function finishJob(){const j=jobs.shift();assert(j);const b={};for(const p of ['ground','foliage']){const v={plane:p,width:j.t.w*j.t.level+8,height:j.t.h*j.t.level+8,closed:false,close(){assert(!this.closed);this.closed=true}};objects.push(v);b[p]=v}j.resolve(b)}
function begin(r=rect){return pilot.begin(ctx,{scope,rect:r,density:16})}
assert.equal(begin(),null);await tick();assert.equal(pilot.state,'ready');assert.equal(begin(),null);await tick();assert.equal(jobs[0].t.level,2);
finishJob();await tick();const frame=begin();assert(frame);assert.equal(frame[0].entry.tile.level,2);events.push('actors');pilot.finish(ctx,frame);assert.deepEqual(events,['ground','actors','foliage']);
assert.equal(begin({sx:0,sy:0,ex:300,ey:32}),null,'partial coverage must stay on legacy path');
pilot.dispose();while(jobs.length){finishJob();await tick()}assert(objects.every(x=>x.closed));assert.equal(pilot.terrain.bytes,0);
const bad=new LayeredBattlePilot({url:'https://example.invalid/manifest.json',fetcher:async()=>new Response(JSON.stringify({...manifest,signature:'bad'})),load});assert.equal(bad.begin(ctx,{scope,rect,density:16}),null);await tick();assert.equal(bad.state,'fallback');assert.equal(bad.begin(ctx,{scope,rect,density:16}),null);bad.dispose();
console.log('V54 PASS complete-frame switch, ordering, partial fallback, disposal and provenance');
