// A creative brief deliberately exposes the acoustic layer before the supporting catch.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import path from 'node:path';
import assert from 'node:assert/strict';
import {renderRecipe} from './programmable.mjs';
import {acousticCatalog,acousticExtensions} from './acoustic-authoring.mjs';
const root=path.resolve(process.argv[2]),source=JSON.parse(readFileSync(path.join(root,'manifest.json')));
const model=JSON.parse(readFileSync(path.join(root,source.acousticModels[0].path)));
const duration=model.model.frames/48000*1.25;
assert(duration>=.02&&duration<5);
const recipe={version:1,intent:'Tensioning a small mechanism: textured draw under load, release and dry catch; friction is foreground before the catch',duration:duration+.42,seed:914,layers:[
  {id:'draw',type:'acoustic',model:'friction',at:0,duration,gain:1,controls:{duration:1.25,noiseEnvelope:[[0,.8],[.4,1],[1,.4]],tonalEnvelope:[[0,.5],[.5,1],[1,.65]]},envelope:[[0,0],[Math.min(.005,duration/3),1],[duration*.8,1],[duration,0]],pan:-.1},
  {id:'catch',type:'impulse',at:duration+.015,duration:.35,width:.0012,gain:.14,modes:[[490,.055,.6],[1008,.025,.4]]},
  {id:'settle',type:'noise',at:duration+.035,duration:.2,gain:.04,band:[450,5200],envelope:[[0,0],[.013,1],[.2,0]]}
]};
const out=path.join(root,'transfer');mkdirSync(out,{recursive:true});
const manifest={version:2,acousticModels:source.acousticModels,jobs:[{type:'recipe',name:'foreground-draw',output:'transfer/manifest-master.wav',recipe}]};
const manifestFile=path.join(root,'transfer-manifest.json');writeFileSync(manifestFile,JSON.stringify(manifest,null,2)+'\n');
const receipts=[],catalog=acousticCatalog(source.acousticModels,root),start=performance.now();
const result=renderRecipe(recipe,{extensions:acousticExtensions(catalog,receipts)});
const mixMs=performance.now()-start;
const without=Int32Array.from(result.pcm,(v,i)=>v-result.stems.draw[i]);
const sum=new Int32Array(result.pcm.length);
for(const stem of Object.values(result.stems))for(let i=0;i<sum.length;i++)sum[i]+=stem[i];
assert.deepEqual(sum,result.pcm);
function wav(name,pcm){
  const b=Buffer.alloc(44+2*pcm.length);b.write('RIFF',0);b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(2,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(192000,28);b.writeUInt16LE(4,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(2*pcm.length,40);
  for(let i=0;i<pcm.length;i++)b.writeInt16LE(pcm[i],44+2*i);
  writeFileSync(path.join(out,name),b);return createHash('sha256').update(b).digest('hex');
}
const t=performance.now(),files={'full.wav':wav('full.wav',result.pcm),'without.wav':wav('without.wav',without)};
for(const [id,stem] of Object.entries(result.stems))files[id+'.wav']=wav(id+'.wav',stem);
const rms=x=>Math.sqrt(x.reduce((a,b)=>a+(b/32767)**2,0)/Math.max(x.length,1));
const db=x=>20*Math.log10(Math.max(rms(x),1e-12));
const target=Math.min(rms(result.pcm),rms(without));
for(const [name,s] of [['full',result.pcm],['without',without]]){
  const gain=target/Math.max(rms(s),1e-12);
  files[name+'-matched.wav']=wav(name+'-matched.wav',Int32Array.from(s,v=>Math.round(v*gain)));
}
const exportMs=performance.now()-t,cliStart=performance.now();
execFileSync('node',['tools/audio-forge/run_manifest.mjs','--manifest',manifestFile,'--base',root],{stdio:'inherit',timeout:60000});
const cliMs=performance.now()-cliStart;
assert.deepEqual(readFileSync(path.join(out,'manifest-master.wav')),readFileSync(path.join(out,'full.wav')));
files['manifest-master.wav']=files['full.wav'];
const windows=[];
for(let i=0;i<sum.length;i+=4800){
  const range=x=>x.subarray(i,i+4800);
  windows.push({startSeconds:i/96000,fullDbfs:db(range(sum)),withoutDbfs:db(range(without)),acousticDbfs:db(range(result.stems.draw))});
}
const foregroundEnd=Math.floor(duration*96000);
assert(rms(result.stems.draw.subarray(0,foregroundEnd))>0);
assert(without.subarray(0,foregroundEnd).every(v=>v===0),'support masks foreground');
writeFileSync(path.join(out,'report.json'),JSON.stringify({intent:recipe.intent,files,windows,exactMaster:true,foregroundAcousticOnly:true,foregroundSeconds:duration,metrics:result.metrics,mixMs,exportMs,cliMs,nodeMaxRssKiB:process.resourceUsage().maxRSS,receipts,limitations:'Acoustic foreground contributes a unique texture by construction; audible quality and naturalness not yet judged.'},null,2)+'\n');
