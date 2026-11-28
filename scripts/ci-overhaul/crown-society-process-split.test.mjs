import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {qualify,SEEDS,SOURCE} from './crown-society-process-split.mjs';
test('six fresh scenarios, strict identities and complete measurement paths',()=>{
 const root=mkdtempSync(join(tmpdir(),'society-split-')),context={source:SOURCE,controller:'a'.repeat(40),run:1,attempt:1};
 const report=(seed,legacy=false)=>{const years=seed===SEEDS[0]?300:100,samples=Array.from({length:years+1},(_,i)=>i?{day:i*360,heap:1}:{day:0});return {config:{seed,...(legacy?{circulation:false,institutionalReforms:false}:{})},years,samples,first:samples[0],last:samples.at(-1),ms:1,peakHeap:1,retainedHeapDelta:0,tickP95:1,reviewP95:1};};
 const put=(dir,file,data)=>writeFileSync(join(dir,file),JSON.stringify(data));
 try{
  const dirs={};
  for(const seed of ['serial',...SEEDS]){
   const dir=dirs[seed]=join(root,seed);mkdirSync(dir);
   put(dir,'identity.json',{...context,seed});writeFileSync(join(dir,'time.txt'),'10 9 1');
   put(dir,'society-3.json',(seed==='serial'?SEEDS:[seed]).map(s=>report(s)));
   if(seed==='serial'||seed===SEEDS[0])put(dir,'society-300-4-legacy-audit.json',report(SEEDS[0],true));
  }
  const split=Object.fromEntries(SEEDS.map(s=>[s,dirs[s]]));
  const result=qualify(dirs.serial,split,context);assert.equal(result.measurementsPerExecution,1036);assert.equal(result.productionAuthorization,false);
  assert.throws(()=>qualify(dirs.serial,{},context),/Missing or extra/);
  const changed=report(SEEDS[1]);changed.samples[1].day++;put(dirs[SEEDS[1]],'society-3.json',[changed]);
  assert.throws(()=>qualify(dirs.serial,split,context),/gameplay differs/);
 }finally{rmSync(root,{recursive:true,force:true});}
});
