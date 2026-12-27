// Research qualification only: no cache, signing or production delivery.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync,lstatSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
export const SOURCES={prior:'d9f5e1a25a1d2dfeb9d7c9842bf3d9288668f766',current:'318a24dd7ec16af83b6d71dd3b5ec435145c2015'};
export const ROOTS={'audition.mjs':'ac5e606e17acc17268df3dcedde421dd4f31fb01','programmable.mjs':'e0c635ce6ea2e932bb5deb27502e32b132e0f7d8','recipes.mjs':'91796420a87cf96703e63642be6dbfe06816bf6f'};
export const IMAGE='node@sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb';
const sha=b=>createHash('sha256').update(b).digest('hex');
const blob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const read=p=>{const s=lstatSync(p);assert.ok(s.isFile()&&s.size<=64*1024*1024,'Unsafe evidence file');return readFileSync(p);};
const json=p=>JSON.parse(read(p));
const flags={productionAuthorization:false,allowResultReuse:false,allowImpactSkipping:false};
export function verifyWav(b){
 assert.ok(b.length>=44&&b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,16)==='WAVEfmt '&&b.toString('ascii',36,40)==='data','Invalid PCM header');
 assert.equal(b.readUInt32LE(4),b.length-8);assert.equal(b.readUInt32LE(16),16);assert.equal(b.readUInt16LE(20),1);assert.equal(b.readUInt16LE(22),2);assert.equal(b.readUInt32LE(24),48000);assert.equal(b.readUInt32LE(28),192000);assert.equal(b.readUInt16LE(32),4);assert.equal(b.readUInt16LE(34),16);assert.equal(b.readUInt32LE(40),b.length-44);assert.ok((b.length-44)%4===0&&b.length>44);
}
export function projectManifest(m){
 assert.equal(m.approval,'research-only');assert.equal(m.generatorVersion,1);assert.equal(m.seconds,42);
 assert.ok(Array.isArray(m.files));assert.equal(m.files.length,67);
 const names=new Set();
 for(const f of m.files){assert.match(f.file,/^(?:(?:variants|stems)\/[a-z0-9-]+|contact-audition)\.wav$/);assert.match(f.sha256,/^[a-f0-9]{64}$/);assert.ok(!names.has(f.file));names.add(f.file);}
 assert.equal([...names].filter(x=>x.startsWith('variants/')).length,33);assert.ok(names.has('contact-audition.wav'));
 const {wallMs,peakRssKiB,...semantic}=m;
 assert.ok(Number.isFinite(wallMs)&&wallMs>0&&Number.isFinite(peakRssKiB)&&peakRssKiB>0);
 return {semantic:structuredClone(semantic),wallMs,peakRssKiB};
}
function walk(root,p=''){
 const out=[];for(const n of readdirSync(join(root,p))){const name=p?p+'/'+n:n,s=lstatSync(join(root,name));if(s.isDirectory())out.push(...walk(root,name));else{assert.ok(s.isFile(),'Nonregular output');out.push(name);}}return out.sort();
}
export function inspect(root,side,context){
 assert.deepEqual(readdirSync(root).sort(),['identity.json','inputs','output','time.txt']);
 const identity=json(join(root,'identity.json'));
 assert.deepEqual(identity,{...context,side,source:SOURCES[side],image:IMAGE,runtime:identity.runtime});
 assert.match(identity.runtime,/^v22\.\d+\.\d+$/);
 assert.deepEqual(walk(join(root,'inputs')),Object.keys(ROOTS).sort());
 for(const [name,id] of Object.entries(ROOTS))assert.equal(blob(read(join(root,'inputs',name))),id,'Tracked render input changed');
 const out=join(root,'output'),p=projectManifest(json(join(out,'manifest.json')));
 assert.deepEqual(walk(out),['manifest.json',...p.semantic.files.map(x=>x.file)].sort());
 for(const f of p.semantic.files){const b=read(join(out,f.file));verifyWav(b);assert.equal(sha(b),f.sha256,'WAV digest mismatch');}
 const seconds=Number(read(join(root,'time.txt')).toString().trim());assert.ok(Number.isFinite(seconds)&&seconds>0);
 return {...p,seconds,runtime:identity.runtime};
}
export function qualify(prior,current,context){
 assert.match(context.controller,/^[a-f0-9]{40}$/);assert.ok(Number.isSafeInteger(context.run)&&context.run>0&&Number.isSafeInteger(context.attempt)&&context.attempt>0);
 const a=inspect(prior,'prior',context),b=inspect(current,'current',context);
 assert.equal(a.runtime,b.runtime);assert.deepEqual(a.semantic,b.semantic,'Render semantics changed');
 return {schema:1,...context,sources:SOURCES,roots:ROOTS,image:IMAGE,runtime:a.runtime,files:67,variants:33,exactPcmMatch:true,semanticMatch:true,
  semanticDigest:sha(JSON.stringify(a.semantic)),measurements:{prior:{seconds:a.seconds,renderMs:a.wallMs,peakRssKiB:a.peakRssKiB},current:{seconds:b.seconds,renderMs:b.wallMs,peakRssKiB:b.peakRssKiB}},scope:'procedural audition only; excludes browser, recorded samples, full synthesis workflow and artistic approval',...flags};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [root,out]=process.argv.slice(2),context={controller:process.env.GITHUB_SHA,run:Number(process.env.GITHUB_RUN_ID),attempt:Number(process.env.GITHUB_RUN_ATTEMPT)};
 assert.equal(process.env.MATRIX_RESULT,'success');const dirs=['prior','current'].map(s=>'sound-replay-'+context.attempt+'-'+s);
 assert.deepEqual(readdirSync(root).sort(),[...dirs].sort());const report=qualify(join(root,dirs[0]),join(root,dirs[1]),context);
 writeFileSync(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
}
