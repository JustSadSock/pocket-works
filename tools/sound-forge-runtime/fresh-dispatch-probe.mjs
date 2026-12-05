// Research only: close the issuer/Delivery boundary, not the underlying ledger.
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,openSync,closeSync,fsyncSync,renameSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {EventLedger,eventKey} from './ledger.mjs';
import {Delivery} from './delivery.mjs';
const pins={'ledger.mjs':'110a69d04d3f16e99d4df7115f620fefd116ca7b','delivery.mjs':'b0c7c7aa2425b159636fda0b5bd5dd741564d6fd','restore-boundary-probe.mjs':'297a9c0aa076acc85739ffa840a7d140c522c58c'};
for(const [name,pin] of Object.entries(pins)){const b=readFileSync(new URL(name,import.meta.url));assert.equal(createHash('sha1').update(`blob ${b.length}\0`).update(b).digest('hex'),pin);}
const sha=b=>createHash('sha256').update(b).digest('hex');
const dir=mkdtempSync(join(tmpdir(),'forge-fresh-dispatch-'));
const read=p=>readFileSync(p,'utf8'),json=p=>JSON.parse(read(p));
// Same file replacement model as the accepted restore probe.
function store(path,value,fault=null){
 if(fault==='before')throw Error('injected before commit');
 const temp=path+'.tmp',fd=openSync(temp,'w',0o600);
 try{writeFileSync(fd,value);fsyncSync(fd);}finally{closeSync(fd);}
 renameSync(temp,path);const dfd=openSync(dirname(path),'r');try{fsyncSync(dfd);}finally{closeSync(dfd);}
 if(fault==='after')throw Error('injected after commit');
}
// The sole caller-facing operation accepts a trusted fresh semantic intent,
// never a sequence, token, event key, event payload or replay command.
function createBoundary({reserve,delivery}){
 return Object.freeze({dispatch(intent,...extra){
  if(extra.length!==0||(intent!=='fresh-action'&&intent!=='fresh-cancel'))return 'rejected-intent';
  let event;
  try{event=reserve();}catch{return 'reservation-failed';}
  // The token is private, used at most once, and never returned even on failure.
  try{return intent==='fresh-cancel'?delivery.cancel(event):delivery.submit(event);}
  catch{return 'delivery-failed';}
 }});
}
class MockPlayer{constructor(clock){this.clock=clock;this.stats={voices:0,pending:0};}async play(id,o){this.stats.pending++;await Promise.resolve();this.stats.pending--;if(!o.canStart()||o.signal.aborted)return false;this.stats.voices++;o.onStart({time:this.clock(),duration:.01,url:id});return true;}destroy(){this.stats.voices=0;}}
function harness(label,snapshot){
 const authorityPath=join(dir,label+'-authority.json'),ledgerPath=join(dir,label+'-ledger.json'),savePath=join(dir,label+'-game-save.json');
 for(const [p,v] of [[authorityPath,snapshot.authority],[ledgerPath,snapshot.ledger],[savePath,snapshot.frozenSave]])store(p,JSON.stringify(v));
 const saved=read(savePath),{actor,generation}=snapshot.authority;
 let seen=snapshot.authority.high,now=0,issuerFault=null,ledgerFault=null,delivery,general,critical,boundary;
 const starts=[],journal=[],calls={reserve:0,submit:0,cancel:0};
 const token=sequence=>({actor,generation,sequence,family:'field-order',priority:50,ttl:1});
 function authority(){const a=json(authorityPath),l=json(ledgerPath).actors[actor];assert(a.version===1&&a.actor===actor&&a.generation===generation&&Number.isSafeInteger(a.high)&&a.high>=seen&&l?.generation===generation&&a.high>=l.high,'invalid authority');seen=a.high;return a;}
 function reserve(){calls.reserve++;const a=authority();assert(a.high<Number.MAX_SAFE_INTEGER,'sequence exhausted');a.high++;store(authorityPath,JSON.stringify(a),issuerFault);seen=a.high;return token(a.high);}
 function reopen(){if(delivery)delivery.close();const ledger=new EventLedger({read:()=>read(ledgerPath),write:v=>store(ledgerPath,v,ledgerFault)});authority();general=new MockPlayer(()=>now);critical=new MockPlayer(()=>now);delivery=new Delivery({ledger,general,critical,clock:()=>now});delivery.onStart=r=>starts.push({key:r.key,sequence:r.sequence,family:r.family});
  // Instrument actual calls at the trusted boundary; no fake ledger or delivery.
  const rawSubmit=delivery.submit.bind(delivery),rawCancel=delivery.cancel.bind(delivery);
  delivery.submit=e=>{calls.submit++;return rawSubmit(e);};delivery.cancel=e=>{calls.cancel++;return rawCancel(e);};
  boundary=createBoundary({reserve,delivery});assert.deepEqual(Object.keys(boundary),['dispatch']);
 }
 reopen();
 const state=()=>({authorityHigh:json(authorityPath).high,ledgerHigh:json(ledgerPath).actors[actor].high,ledgerBits:json(ledgerPath).actors[actor].bits,calls:{...calls},starts:starts.map(s=>s.sequence)});
 async function settle(){delivery.pump();await new Promise(r=>setImmediate(r));now+=1;general.stats.voices=critical.stats.voices=0;delivery.pruneActive();assert.equal(delivery.pending.size,0);assert.equal(delivery.queued,0);}
 function restore(){const a=read(authorityPath),l=read(ledgerPath);assert.equal(json(savePath).localActionCounter,1);reopen();assert.equal(read(authorityPath),a);assert.equal(read(ledgerPath),l);assert.equal(read(savePath),saved);}
 async function observe(step,operation,expected){const before=state(),result=operation();assert.equal(result,expected);assert.equal(typeof result,'string');await settle();const after=state();journal.push({step,result,before,after});return {before,after};}
 function zero({before,after}){assert.deepEqual(after,before);}
 return {token,restore,state,observe,zero,starts,journal,dispatch:(...args)=>boundary.dispatch(...args),direct:e=>delivery.submit(e),fault:(issuer,ledger)=>{issuerFault=issuer;ledgerFault=ledger;},finish:()=>{assert.equal(read(savePath),saved);delivery.close();}};
}
try{
 // Reproduce the accepted baseline in a separate process, then copy its final
 // durable snapshot into two isolated stores (distinct authority/ledger files).
 const original=join(dir,'original.json');const r=spawnSync(process.execPath,[fileURLToPath(new URL('restore-boundary-probe.mjs',import.meta.url)),original],{encoding:'utf8'});assert.equal(r.status,0,r.stderr);
 const baselineBytes=readFileSync(original);assert.equal(sha(baselineBytes),'4ba9dd36a161538b89ed035cfa309e7d738be34f757f530b30343bf5565c415c');
 const snapshot=JSON.parse(baselineBytes),old=harness('direct',snapshot),safe=harness('closed',snapshot);
 old.restore();safe.restore();
 for(const n of [5,7]){const x=await old.observe('direct-abandoned-'+n,()=>old.direct(old.token(n)),'queued');assert.equal(x.after.calls.reserve,x.before.calls.reserve);assert.equal(x.after.calls.submit,x.before.calls.submit+1);assert.equal(x.after.starts.at(-1),n);}
 assert.deepEqual(old.starts.map(s=>s.sequence),[5,7]);old.finish();
 // Inject old token values through every supported caller entry point; rejection
 // must occur before even calling reserve, submit or cancel.
 for(const n of [5,7,1,2,4,8]){
  const t=safe.token(n);
  for(const [name,args] of [['raw',[t]],['fresh-with-token',['fresh-action',t]],['cancel-with-token',['fresh-cancel',t]],['wrapped',[{kind:'fresh-action',token:t}]],['replay',['replay',t]],['numeric',[n]],['key',[eventKey(t)]]]){
   safe.zero(await safe.observe('reject-'+n+'-'+name,()=>safe.dispatch(...args),'rejected-intent'));
  }
 }
 // Historical input is not a fresh authorization, even without an ID.
 safe.zero(await safe.observe('reject-replay-intent',()=>safe.dispatch('replay'),'rejected-intent'));
 const fresh=async(step,id)=>{const {before,after}=await safe.observe(step,()=>safe.dispatch('fresh-action'),'queued');assert.equal(after.authorityHigh,id);assert.equal(after.calls.reserve,before.calls.reserve+1);assert.equal(after.calls.submit,before.calls.submit+1);assert.equal(after.starts.length,before.starts.length+1);assert.equal(after.starts.at(-1),id);};
 await fresh('new-authorized-after-restore',9);
 const cancelled=await safe.observe('cancel-new-action',()=>safe.dispatch('fresh-cancel'),'cancelled-before-delivery');assert.equal(cancelled.after.authorityHigh,10);assert.equal(cancelled.after.calls.cancel,cancelled.before.calls.cancel+1);assert.deepEqual(cancelled.before.starts,cancelled.after.starts);
 // Reservation and delivery failure are separate injected persistence faults.
 for(const [phase,issuer,ledger,high,expected] of [['issuer-before','before',null,10,'reservation-failed'],['issuer-after','after',null,11,'reservation-failed'],['ledger-before',null,'before',12,'delivery-failed'],['ledger-after',null,'after',13,'delivery-failed']]){
  safe.fault(issuer,ledger);const {before,after}=await safe.observe(phase,()=>safe.dispatch('fresh-action'),expected);safe.fault(null,null);
  assert.equal(after.authorityHigh,high);assert.equal(after.calls.reserve,before.calls.reserve+1);assert.equal(after.calls.submit,before.calls.submit+(ledger?1:0));assert.deepEqual(after.starts,before.starts);
 }
 safe.restore();
 for(const n of [5,7,9,10,11,12,13])safe.zero(await safe.observe('post-fault-restore-reject-'+n,()=>safe.dispatch('fresh-action',safe.token(n)),'rejected-intent'));
 await fresh('next-new-authorized',14);
 safe.zero(await safe.observe('repeat-14',()=>safe.dispatch(safe.token(14)),'rejected-intent'));
 assert.deepEqual(safe.starts.map(s=>s.sequence),[9,14]);assert.equal(new Set(safe.starts.map(s=>s.key)).size,2);assert.equal(safe.state().authorityHigh,14);safe.finish();
 const result={status:'PASS_FRESH_DISPATCH_BOUNDARY',pins,baselineSha256:sha(baselineBytes),baselineDirect:{journal:old.journal,starts:old.starts},candidate:{journal:safe.journal,starts:safe.starts,final:safe.state()},scope:'trusted explicit fresh intent only; not direct Delivery protection'};
 writeFileSync(process.argv[2]??'fresh-dispatch-journal.json',JSON.stringify(result,null,2)+'\n');console.log('PASS baseline direct starts 5,7; closed boundary starts 9,14; rejected attempts '+safe.journal.filter(x=>x.result==='rejected-intent').length+'; four injected persistence faults; cancellation and restore');
}finally{rmSync(dir,{recursive:true,force:true});}
