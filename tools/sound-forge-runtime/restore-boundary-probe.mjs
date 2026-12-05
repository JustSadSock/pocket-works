// Single-writer research fixture: durable reservation outside rewindable saves.
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,openSync,closeSync,fsyncSync,renameSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {EventLedger,eventKey} from './ledger.mjs';
import {Delivery} from './delivery.mjs';
const pins={'ledger.mjs':'110a69d04d3f16e99d4df7115f620fefd116ca7b','delivery.mjs':'b0c7c7aa2425b159636fda0b5bd5dd741564d6fd'};
for(const [name,pin] of Object.entries(pins)){const b=readFileSync(new URL(name,import.meta.url));assert.equal(createHash('sha1').update(`blob ${b.length}\0`).update(b).digest('hex'),pin);}
const dir=mkdtempSync(join(tmpdir(),'forge-restore-'));
const authorityPath=join(dir,'authority.json'),ledgerPath=join(dir,'ledger.json'),savePath=join(dir,'game-save.json');
const read=p=>readFileSync(p,'utf8'),json=p=>JSON.parse(read(p));
// Atomic replacement on one local filesystem; injected errors model failure before
// commit and ambiguous acknowledgement after commit. This is not a crash test.
function store(path,value,fault=null){
 if(fault==='before')throw Error('injected before commit');
 const temp=path+'.tmp',fd=openSync(temp,'w',0o600);
 try{writeFileSync(fd,value);fsyncSync(fd);}finally{closeSync(fd);}
 renameSync(temp,path);const dfd=openSync(dirname(path),'r');try{fsyncSync(dfd);}finally{closeSync(dfd);}
 if(fault==='after')throw Error('injected after commit');
}
const actor='restore-probe';let ledgerFault=null;
const makeLedger=()=>new EventLedger({read:()=>read(ledgerPath),write:v=>store(ledgerPath,v,ledgerFault)});
// Explicit first provisioning only. Restore/reopen never calls this again.
store(ledgerPath,JSON.stringify({version:1,nextGeneration:1,actors:{}}));
let ledger=makeLedger();const generation=ledger.spawn(actor);
store(authorityPath,JSON.stringify({version:1,actor,generation,high:0}));
let seen=0;const journal=[],starts=[];let submitCalls=0,now=0;
function authority(){const a=json(authorityPath),l=json(ledgerPath).actors[actor];
 assert(a.version===1&&a.actor===actor&&a.generation===generation&&Number.isSafeInteger(a.high)&&a.high>=seen&&l?.generation===generation&&a.high>=l.high,'invalid authority');seen=a.high;return a;}
function reserve(fault=null){const a=authority();assert(a.high<Number.MAX_SAFE_INTEGER,'sequence exhausted');a.high++;
 store(authorityPath,JSON.stringify(a),fault);seen=a.high;return {actor,generation,sequence:a.high,family:'field-order',priority:50,ttl:1};}
class MockPlayer{constructor(){this.stats={voices:0,pending:0};}async play(id,o){this.stats.pending++;await Promise.resolve();this.stats.pending--;if(!o.canStart()||o.signal.aborted)return false;this.stats.voices++;o.onStart({time:now,duration:.01,url:id});return true;}destroy(){this.stats.voices=0;}}
let delivery,general,critical;
function reopen(){ledger=makeLedger();authority();general=new MockPlayer();critical=new MockPlayer();delivery=new Delivery({ledger,general,critical,clock:()=>now});delivery.onStart=r=>starts.push({key:r.key,sequence:r.sequence,family:r.family});}
reopen();
function record(step,e,result){journal.push({step,sequence:e?.sequence??null,result,authorityHigh:json(authorityPath).high,ledgerHigh:json(ledgerPath).actors[actor].high,submitCalls,starts:starts.map(s=>s.sequence)});}
async function submit(step,e,expected){submitCalls++;const r=delivery.submit(e);assert.equal(r,expected);delivery.pump();await new Promise(resolve=>setImmediate(resolve));now+=1;general.stats.voices=critical.stats.voices=0;delivery.pruneActive();assert.equal(delivery.pending.size,0);record(step,e,r);}
async function fresh(step){const e=reserve();await submit(step,e,'queued');return e;}
try{
 const a1=await fresh('action-1');store(savePath,JSON.stringify({checkpoint:1,localActionCounter:1,action:a1}));const frozenSave=read(savePath);record('save-after-1',a1,'saved');
 const a2=await fresh('action-2');assert.equal(a2.sequence,2);
 const beforeRestore=read(authorityPath),beforeLedger=read(ledgerPath);delivery.close();
 const restored=JSON.parse(read(savePath));assert.equal(restored.localActionCounter,1);reopen();assert.equal(read(authorityPath),beforeRestore);assert.equal(read(ledgerPath),beforeLedger);record('restore-checkpoint-1',restored.action,'restored');
 // Historical callbacks retain their old tokens, never call reserve().
 await submit('replay-1',restored.action,'duplicate');await submit('replay-2',a2,'duplicate');assert.equal(starts.length,2);
 const a3=await fresh('explicit-new-action-after-restore');assert.equal(a3.sequence,3);await submit('replay-3',a3,'duplicate');
 const a4=reserve();assert.equal(a4.sequence,4);const cancelled=delivery.cancel(a4);assert.equal(cancelled,'cancelled-before-delivery');record('cancel-4',a4,cancelled);await submit('replay-cancelled-4',a4,'duplicate');
 for(const fault of ['before','after']){const calls=submitCalls,n=starts.length,high=authority().high;assert.throws(()=>reserve(fault),/injected/);assert.equal(submitCalls,calls);assert.equal(starts.length,n);assert.equal(authority().high,high+(fault==='after'?1:0));record('issuer-write-'+fault,null,'not-dispatched');}
 const a6=await fresh('new-after-ambiguous-commit');assert.equal(a6.sequence,6);
 // Second persistence boundary: allocation succeeds but Delivery's ledger write fails.
 const a7=reserve();assert.equal(a7.sequence,7);ledgerFault='before';const n=starts.length;submitCalls++;assert.throws(()=>delivery.submit(a7),/injected/);ledgerFault=null;delivery.pump();await new Promise(resolve=>setImmediate(resolve));assert.equal(delivery.queued,0);assert.equal(starts.length,n);record('ledger-write-failure',a7,'not-admitted');
 const a8=await fresh('new-after-ledger-failure');assert.equal(a8.sequence,8);await submit('replay-8',a8,'duplicate');
 assert.deepEqual(starts.map(s=>s.sequence),[1,2,3,6,8]);assert.equal(new Set(starts.map(s=>s.key)).size,starts.length);assert.equal(read(savePath),frozenSave);assert.equal(authority().high,8);
 const result={status:'PASS_RESTORE_BOUNDARY',pins,model:'single-writer local files; one sequence per explicit action; no audio',journal,starts,authority:json(authorityPath),ledger:json(ledgerPath),frozenSave:JSON.parse(frozenSave)};
 writeFileSync(process.argv[2]??'identity-journal.json',JSON.stringify(result,null,2)+'\n');console.log('PASS: restore, replay, fresh action, cancellation, issuer failure before/after commit, ledger failure');console.log('Mock starts: '+starts.map(s=>s.sequence).join(','));
}finally{rmSync(dir,{recursive:true,force:true});}
