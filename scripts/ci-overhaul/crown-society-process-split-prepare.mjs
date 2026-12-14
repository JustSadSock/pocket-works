// Experiment-only, deterministic patch of the exact pinned source blob.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
export const BLOB='2e1923dcd84b40a0fde6fdcd5c9088075bef046f';
const BLOCK="if(r.seed==='society-300-4'){const baseline=run({...config,circulation:false,institutionalReforms:false},r.years);writeFileSync(join(out,'society-300-4-legacy-audit.json'),JSON.stringify(baseline,null,2));}";
export function isolateBlock(source,mode){
 assert.ok(['modern','legacy'].includes(mode),'Invalid isolation mode');
 assert.equal(source.split(BLOCK).length,2,'Unexpected original legacy block');
 return source.replace(BLOCK,mode==='modern'?'':BLOCK.slice(0,-1)+'continue;}');
}
export function prepare(file,mode){
 const bytes=readFileSync(file);
 const blob=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
 assert.equal(blob,BLOB,'Unexpected source blob');
 const source=bytes.toString('utf8');
 assert.ok(Buffer.from(source).equals(bytes),'Non-UTF8 source');
 writeFileSync(file,isolateBlock(source,mode));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [file,mode]=process.argv.slice(2);prepare(file,mode);
}
