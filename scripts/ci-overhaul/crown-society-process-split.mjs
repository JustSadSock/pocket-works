// Shadow qualification: process isolation only; never authorizes reuse.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {projectCrown} from './full-simulation-repeatability.mjs';
export const SOURCE='2eea1630020077a5014c3e94947f7edc4426b50c';
export const SEEDS=['society-300-4','society-100-16','society-100-15','society-100-14','society-100-13'];
export const LEGACY_SEED='society-300-4-legacy';
export const PROCESSES=[...SEEDS,LEGACY_SEED];
const REPORT='society-3.json',LEGACY='society-300-4-legacy-audit.json';
const read=(root,file)=>JSON.parse(readFileSync(join(root,file),'utf8'));
function timing(root){
 const t=readFileSync(join(root,'time.txt'),'utf8').trim().split(/\s+/).map(Number);
 assert.equal(t.length,3);assert.ok(t.every(x=>Number.isFinite(x)&&x>=0)&&t[0]>0,'Invalid process timing');
 return {elapsed:t[0],cpu:t[1]+t[2]};
}
function evidence(root,seed,context){
 const expected=['identity.json','time.txt',...(seed===LEGACY_SEED?[LEGACY]:seed==='serial'?[REPORT,LEGACY]:[REPORT])].sort();
 assert.deepEqual(readdirSync(root).sort(),expected,'Unexpected evidence files');
 assert.deepEqual(read(root,'identity.json'),{...context,seed},'Wrong source/run/attempt');
 const rows=seed===LEGACY_SEED?[]:read(root,REPORT);
 assert.ok(Array.isArray(rows));
 assert.deepEqual(rows.map(r=>r.config.seed),seed==='serial'?SEEDS:seed===LEGACY_SEED?[]:[seed],'Wrong seed coverage');
 return {rows,legacy:expected.includes(LEGACY)?read(root,LEGACY):null,timing:timing(root)};
}
export function qualify(serial,split,context){
 assert.equal(context.source,SOURCE);assert.match(context.controller,/^[a-f0-9]{40}$/);
 assert.ok(Number.isSafeInteger(context.run)&&context.run>0&&Number.isSafeInteger(context.attempt)&&context.attempt>0);
 assert.deepEqual(Object.keys(split).sort(),[...PROCESSES].sort(),'Missing or extra process');
 const original=evidence(serial,'serial',context),parts=PROCESSES.map(s=>evidence(split[s],s,context));
 const combined=parts.flatMap(p=>p.rows),legacy=parts.at(-1).legacy;
 const a=projectCrown(REPORT,original.rows),b=projectCrown(REPORT,combined);
 const c=projectCrown(LEGACY,original.legacy),d=projectCrown(LEGACY,legacy);
 assert.deepEqual(a.semantic,b.semantic,'Modern Society gameplay differs');
 assert.deepEqual(c.semantic,d.semantic,'Legacy Society gameplay differs');
 assert.deepEqual(a.metrics.map(m=>m.path),b.metrics.map(m=>m.path),'Modern measurement coverage differs');
 assert.deepEqual(c.metrics.map(m=>m.path),d.metrics.map(m=>m.path),'Legacy measurement coverage differs');
 const measurements=a.metrics.length+c.metrics.length;
 assert.equal(measurements,1036,'Original Society measurement count changed');
 const elapsed=parts.map(p=>p.timing.elapsed),cpu=parts.reduce((n,p)=>n+p.timing.cpu,0),critical=Math.max(...elapsed);
 return {schema:1,...context,scenarios:6,measurementsPerExecution:measurements,semanticMatch:true,
  serial:original.timing,split:{criticalProcessSeconds:critical,totalProcessSeconds:elapsed.reduce((n,v)=>n+v,0),totalCpuSeconds:cpu,bySeed:Object.fromEntries(PROCESSES.map((s,i)=>[s,parts[i].timing]))},
  criticalProcessSpeedup:original.timing.elapsed/critical,cpuRatio:original.timing.cpu>0?cpu/original.timing.cpu:null,
  timingScope:'process-only, excludes queue and setup; fresh measurements from separate hosted runners',
  productionAuthorization:false,allowResultReuse:false,allowImpactSkipping:false};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [root,out]=process.argv.slice(2);
 const context={source:SOURCE,controller:process.env.GITHUB_SHA,run:Number(process.env.GITHUB_RUN_ID),attempt:Number(process.env.GITHUB_RUN_ATTEMPT)};
 assert.equal(process.env.MATRIX_RESULT,'success');
 assert.deepEqual(readdirSync(root).sort(),['serial',...PROCESSES].map(s=>'society-'+context.attempt+'-'+s).sort());
 const dir=s=>join(root,'society-'+context.attempt+'-'+s);
 const report=qualify(dir('serial'),Object.fromEntries(PROCESSES.map(s=>[s,dir(s)])),context);
 writeFileSync(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
}
