// Research-only marker adapter and journal. No sound playback or engine changes.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {EventLedger,eventKey} from './ledger.mjs';
import {Delivery} from './delivery.mjs';
const root=new URL('.',import.meta.url);
const read=n=>readFileSync(new URL(n,root));
const pins={'ledger.mjs':'110a69d04d3f16e99d4df7115f620fefd116ca7b','delivery.mjs':'b0c7c7aa2425b159636fda0b5bd5dd741564d6fd'};
for(const [name,pin] of Object.entries(pins)){const b=read(name);assert.equal(createHash('sha1').update(`blob ${b.length}\0`).update(b).digest('hex'),pin);}
const c=JSON.parse(read('door-marker-scenario.json'));const U=c.unitsPerSecond, ms=x=>x*U/1000, duration=ms(c.durationMs);
assert.equal(U,3000);assert(c.markers.every((m,i)=>m.atMs>0&&m.atMs<c.durationMs&&(!i||m.atMs>c.markers[i-1].atMs)));
const markers=c.markers.map((m,i)=>({...m,index:i,time:ms(m.atMs)}));
const familyMap=new Map(markers.map(m=>[m.family,m]));
const flush=()=>new Promise(resolve=>setImmediate(resolve));
// No local processed-ID registry: durable identity is the existing EventLedger.
// The authoritative action ordinal is allocated by the caller, never by frame count.
function request(generation,action,m){return {actor:c.actor,generation,sequence:(action-1)*markers.length+m.index+1,family:m.family,priority:50,ttl:1};}
function animationAt(profile,wall){let a=0;for(let i=0;i<profile.length;i++){const [start,rate]=profile[i];const end=profile[i+1]?.[0]??wall;a+=Math.max(0,Math.min(wall,end)-start)*rate;}return Math.min(duration,a);}
// Independent inverse of the piecewise animation clock; not a frame detector.
function crossingWall(profile,marker){let remaining=marker;for(let i=0;i<profile.length;i++){const [s,r]=profile[i],e=profile[i+1]?.[0]??Infinity;if(!r)continue;const cap=(e-s)*r;if(remaining<=cap)return s+remaining/r;remaining-=cap;}throw Error('unreachable marker');}
class JournalPlayer{
 constructor(now){this.now=now;this.stats={voices:0,pending:0};this.starts=[];this.ends=[];this.destroyCalls=0;this.voices=[];}
 async play(id,o){assert(familyMap.has(id));this.stats.pending++;await Promise.resolve();this.stats.pending--;if(o.signal.aborted||!o.canStart())return false;const time=this.now()/U,duration=familyMap.get(id).durationSeconds;const voice={id,time,duration,end:time+duration};this.voices.push(voice);this.starts.push(voice);this.stats.voices=this.voices.length;o.onStart({time,duration,url:id});return true;}
 tick(){const t=this.now()/U;this.voices=this.voices.filter(v=>{if(v.end<=t){this.ends.push(v);return false;}return true;});this.stats.voices=this.voices.length;}
 destroy(){this.destroyCalls++;this.voices=[];this.stats.voices=0;}
}
function harness(){let now=0,data=null;const ledger=new EventLedger({read:()=>data,write:v=>data=v});const generation=ledger.spawn(c.actor);const general=new JournalPlayer(()=>now),critical=new JournalPlayer(()=>now);const d=new Delivery({ledger,general,critical,clock:()=>now/U,ordinarySlots:3,criticalSlots:1,maxQueue:24});const starts=[];d.onStart=r=>starts.push({key:r.key,sequence:r.sequence,family:r.family,atUnits:Math.round(r.start*U),endUnits:Math.round(r.end*U)});return {d,ledger,generation,general,critical,starts,set(t){assert(t>=now);now=t;general.tick();critical.tick();},get now(){return now;},snapshot:()=>data};}
// Simulate the animation updating on caller-supplied timestamps; intersect the
// forward interval (previous,current] with authored markers in stable order.
async function run(h,{cadence,profile,action,offset=0,interrupt=null}){
 const periods=c.cadences[cadence],p=c.profiles[profile].map(([t,r])=>[ms(t),r]);const rows=[],controls=[];let prev=0,prevWall=0,i=0,wall=0;const endWall=crossingWall(p,duration);const stop=interrupt===null?null:ms(interrupt);const limit=endWall+Math.max(...periods);let cancelled=false;
 for(;wall<=limit;){
   const next=wall+periods[i++%periods.length];const at=stop!==null&&!cancelled&&stop<=next?stop:next;
   h.set(offset+at);const a=animationAt(p,at);
   if(!cancelled){for(const m of markers){if(prev<m.time&&m.time<=a){const e=request(h.generation,action,m),result=h.d.submit(e);const expected=crossingWall(p,m.time);assert(expected>prevWall&&expected<=at);rows.push({action,marker:m.id,family:m.family,key:eventKey(e),sequence:e.sequence,markerUnits:m.time,detectedAnimationUnits:a,wallUnits:at,expectedWallUnits:expected,animationLagUnits:a-m.time,wallLagUnits:at-expected,result});}}}
   h.d.pump();await flush();
   if(stop!==null&&!cancelled&&at===stop){const before=h.starts.length;for(const m of markers){const e=request(h.generation,action,m),key=eventKey(e);const active=h.d.active.get(key);const end=active?.end;const voices=h.d.voices;const status=h.d.cancel(e);const repeat=h.d.cancel(e);controls.push({marker:m.id,key,status,repeat,activeEndBefore:end===undefined?null:Math.round(end*U),activeEndAfter:h.d.active.has(key)?Math.round(h.d.active.get(key).end*U):null,voicesBefore:voices,voicesAfter:h.d.voices});if(active){assert.equal(status,'natural-tail');assert.equal(repeat,status);assert.equal(h.d.active.get(key).end,end);assert.equal(h.d.voices,voices);assert(!active.controller.signal.aborted);}else if(m.time>a){assert.equal(status,'cancelled-before-delivery');assert.equal(repeat,'duplicate');}}assert.equal(h.starts.length,before);cancelled=true;}
   prev=a;prevWall=at;wall=at;if(a===duration)break;
 }
 return {cadence,profile,action,offsetUnits:offset,interruptMs:interrupt,rows,controls,frameCount:i};
}
function checkRun(r,h){assert.deepEqual(r.rows.map(x=>x.marker),markers.map(m=>m.id));assert.deepEqual(r.rows.map(x=>x.result),['queued','queued','queued']);assert.equal(h.starts.length,3);assert.deepEqual(h.starts.map(x=>x.key),r.rows.map(x=>x.key));assert.deepEqual(h.starts.map(x=>x.atUnits),r.rows.map(x=>x.wallUnits));const gap=Math.max(...c.cadences[r.cadence]);for(const x of r.rows){assert(x.wallLagUnits>=0&&x.wallLagUnits<gap);assert(x.animationLagUnits>=0&&x.animationLagUnits<gap*2);}assert.equal(new Set(h.starts.map(x=>x.key)).size,3);}
const rows=[];
for(const cadence of Object.keys(c.cadences)){for(const profile of Object.keys(c.profiles)){const h=harness(),r=await run(h,{cadence,profile,action:1});checkRun(r,h);rows.push({...r,starts:h.starts});}}
// Stable identities and no detections during the frozen interval, independent of cadence.
for(const r of rows){assert.deepEqual(r.rows.map(x=>[x.key,x.family,x.markerUnits]),rows[0].rows.map(x=>[x.key,x.family,x.markerUnits]));if(['pause','combined'].includes(r.profile)){const p=c.profiles[r.profile].map(([t,v])=>[ms(t),v]);assert.equal(animationAt(p,ms(677)),animationAt(p,ms(1193)));assert(r.rows.every(x=>x.wallUnits<ms(677)||x.wallUnits>ms(1193)));}}
// Independent exact expected wall times (ms), including pause and speed boundaries.
const expected={normal:[370,1130,2670],speed:[370,973.5,1743.5],pause:[370,1646,3186],combined:[370,1531.5,2301.5]};
for(const r of rows){assert.deepEqual(r.rows.map(x=>x.expectedWallUnits/U*1000),expected[r.profile]);}
// Replay complete action, then fresh authoritative action ordinal. Same durable ledger.
const replay=harness();const first=await run(replay,{cadence:'60fps',profile:'normal',action:1});checkRun(first,replay);const again=await run(replay,{cadence:'irregular',profile:'combined',action:1,offset:ms(c.replayOffsetMs)});assert(again.rows.every(x=>x.result==='duplicate'));assert.equal(replay.starts.length,3);const fresh=await run(replay,{cadence:'30fps',profile:'speed',action:2,offset:ms(c.newActionOffsetMs)});assert(fresh.rows.every(x=>x.result==='queued'));assert.equal(replay.starts.length,6);assert.equal(new Set(replay.starts.map(x=>x.key)).size,6);
// Interrupt after opening, before closing, then deliberately replay same action.
const interrupted=harness();const cut=await run(interrupted,{cadence:'irregular',profile:'normal',action:1,interrupt:c.interruptMs});assert.deepEqual(cut.rows.map(x=>x.marker),['handle','open']);assert.deepEqual(cut.controls.map(x=>x.status),['natural-tail','natural-tail','cancelled-before-delivery']);assert.equal(interrupted.starts.length,2);assert.equal(interrupted.d.count.activeCancellation,2);assert.equal(interrupted.general.destroyCalls,0);assert.equal(interrupted.general.stats.voices,1); // opening still active at animation end
const originalEnd=interrupted.starts[1].endUnits;interrupted.set(originalEnd-1);assert.equal(interrupted.d.activeReceipts,1);assert.equal(interrupted.general.stats.voices,1);interrupted.set(originalEnd);assert.equal(interrupted.d.activeReceipts,0);assert.equal(interrupted.general.stats.voices,0);assert(interrupted.general.ends.some(v=>v.id==='gesture-opening'&&Math.round(v.end*U)===originalEnd));
const cancelledReplay=await run(interrupted,{cadence:'30fps',profile:'normal',action:1,offset:ms(c.replayOffsetMs)});assert(cancelledReplay.rows.every(x=>x.result==='duplicate'));assert.equal(interrupted.starts.length,2);const next=await run(interrupted,{cadence:'60fps',profile:'normal',action:2,offset:ms(c.newActionOffsetMs)});assert.equal(interrupted.starts.length,5);assert(next.rows.every(x=>x.result==='queued'));assert.equal(new Set(interrupted.starts.map(x=>x.key)).size,5);
const summary=Object.fromEntries(Object.keys(c.cadences).map(cadence=>[cadence,Object.fromEntries(Object.keys(c.profiles).map(profile=>{const r=rows.find(x=>x.cadence===cadence&&x.profile===profile);return [profile,{maxAnimationLagMs:Math.max(...r.rows.map(x=>x.animationLagUnits))/U*1000,maxWallLagMs:Math.max(...r.rows.map(x=>x.wallLagUnits))/U*1000,events:r.rows.length}];}))]));
const journal={status:'PASS_LOGICAL_MARKER_BINDING',unitsPerSecond:U,pins,scenario:c,runs:rows,replay:{first,again,fresh,starts:replay.starts,ledger:JSON.parse(replay.snapshot())},interruption:{cut,cancelledReplay,next,starts:interrupted.starts,naturalEndUnits:originalEnd,ledger:JSON.parse(interrupted.snapshot())},summary};
writeFileSync(process.argv[2]??'events.json',JSON.stringify(journal,null,2)+'\n');console.log(JSON.stringify(summary,null,2));console.log('PASS 12 cadence/profile combinations, replay, fresh action, interruption, natural tail, cancelled replay');
