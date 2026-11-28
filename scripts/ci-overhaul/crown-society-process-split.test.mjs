import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {qualify,SEEDS,PROCESSES,LEGACY_SEED,SOURCE} from './crown-society-process-split.mjs';
import {isolateBlock,prepare} from './crown-society-process-split-prepare.mjs';
test('six fresh scenarios, strict identities and complete measurement paths',()=>{
 const root=mkdtempSync(join(tmpdir(),'society-split-')),context={source:SOURCE,controller:'a'.repeat(40),run:1,attempt:1};
 const report=(seed,legacy=false)=>{const years=seed===SEEDS[0]?300:100,samples=Array.from({length:years+1},(_,i)=>i?{day:i*360,heap:1}:{day:0});return {config:{seed,...(legacy?{circulation:false,institutionalReforms:false}:{})},years,samples,first:samples[0],last:samples.at(-1),ms:1,peakHeap:1,retainedHeapDelta:0,tickP95:1,reviewP95:1};};
 const put=(dir,file,data)=>writeFileSync(join(dir,file),JSON.stringify(data));
 try{
  const dirs={};
  for(const seed of ['serial',...PROCESSES]){
   const dir=dirs[seed]=join(root,seed);mkdirSync(dir);
   put(dir,'identity.json',{...context,seed});writeFileSync(join(dir,'time.txt'),'10 9 1');
   if(seed!==LEGACY_SEED)put(dir,'society-3.json',(seed==='serial'?SEEDS:[seed]).map(s=>report(s)));
   if(seed==='serial'||seed===LEGACY_SEED)put(dir,'society-300-4-legacy-audit.json',report(SEEDS[0],true));
  }
  const split=Object.fromEntries(PROCESSES.map(s=>[s,dirs[s]]));
  const result=qualify(dirs.serial,split,context);assert.equal(result.measurementsPerExecution,1036);assert.equal(result.productionAuthorization,false);
  assert.throws(()=>qualify(dirs.serial,{},context),/Missing or extra/);
  const noLegacy={...split};delete noLegacy[LEGACY_SEED];assert.throws(()=>qualify(dirs.serial,noLegacy,context),/Missing or extra/);
  const legacy=report(SEEDS[0],true);legacy.samples[1].day++;put(dirs[LEGACY_SEED],'society-300-4-legacy-audit.json',legacy);assert.throws(()=>qualify(dirs.serial,split,context),/Legacy Society gameplay differs/);put(dirs[LEGACY_SEED],'society-300-4-legacy-audit.json',report(SEEDS[0],true));
  const changed=report(SEEDS[1]);changed.samples[1].day++;put(dirs[SEEDS[1]],'society-3.json',[changed]);
  assert.throws(()=>qualify(dirs.serial,split,context),/gameplay differs/);
 }finally{rmSync(root,{recursive:true,force:true});}
});

test('isolation edits only original baseline block, rejects drift',()=>{
 const block="if(r.seed==='society-300-4'){const baseline=run({...config,circulation:false,institutionalReforms:false},r.years);writeFileSync(join(out,'society-300-4-legacy-audit.json'),JSON.stringify(baseline,null,2));}";
 const source='prefix;'+block+'const report=run(config,r.years);';
 assert.equal(isolateBlock(source,'modern'),'prefix;const report=run(config,r.years);');
 assert.equal(isolateBlock(source,'legacy'),'prefix;'+block.slice(0,-1)+'continue;}const report=run(config,r.years);');
 assert.throws(()=>isolateBlock(source+block,'modern'),/Unexpected/);
 assert.throws(()=>isolateBlock('drift','legacy'),/Unexpected/);
 const root=mkdtempSync(join(tmpdir(),'society-source-'));try{const file=join(root,'source.mjs');writeFileSync(file,source);assert.throws(()=>prepare(file,'legacy'),/Unexpected source blob/);}finally{rmSync(root,{recursive:true,force:true});}
});
