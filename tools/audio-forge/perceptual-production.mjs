// Agent-authored production recipe suite, no object-specific engine code.
import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import path from 'node:path';
import assert from 'node:assert/strict';
import {renderRecipe} from './programmable.mjs';
import {acousticCatalog,acousticExtensions} from './acoustic-authoring.mjs';
import {createCatalog} from './sample-library.mjs';
const root=path.resolve(process.argv[2]),input=JSON.parse(readFileSync(path.join(root,'inputs.json')));
const catalog=acousticCatalog(input.models,root),sampleCatalog=createCatalog(input.samples,root),samples=Object.create(null);
for(const e of input.samples){
  const {file}=sampleCatalog.resolve(e.id);
  const pcm=execFileSync('sox',['-R',file,'-t','raw','-e','floating-point','-b','32','-L','-c','1','-r','48000','-','trim','0','20'],{maxBuffer:4*1024*1024});
  samples[e.id]=Float32Array.from({length:pcm.length/4},(_,i)=>pcm.readFloatLE(i*4));
}
const out=path.join(root,'production');mkdirSync(out);
const jobs=[],reports={},receipt=[],t0=performance.now();
const db=x=>20*Math.log10(Math.max(1e-12,Math.sqrt(x.reduce((a,b)=>a+(b/32767)**2,0)/Math.max(1,x.length))));
const rms=x=>Math.sqrt(x.reduce((a,b)=>a+(b/32767)**2,0)/Math.max(1,x.length));
const sha=x=>createHash('sha256').update(x).digest('hex');
function wav(file,pcm){
  assert(pcm.every(v=>Number.isInteger(v)&&v>=-32767&&v<=32767));
  const b=Buffer.alloc(44+2*pcm.length);b.write('RIFF',0);b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(2,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(192000,28);b.writeUInt16LE(4,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(pcm.length*2,40);
  for(let i=0;i<pcm.length;i++)b.writeInt16LE(pcm[i],44+2*i);
  writeFileSync(file,b);return sha(b);
}
function run(name,recipe,ablate){
  const dir=path.join(out,name);mkdirSync(dir);
  const start=performance.now(),receipts=[];
  const a=renderRecipe(recipe,{samples,extensions:acousticExtensions(catalog,receipts)});
  const renderMs=performance.now()-start;
  const b=renderRecipe(recipe,{samples,extensions:acousticExtensions(catalog)});
  assert.deepEqual(a.pcm,b.pcm);
  const sum=new Int32Array(a.pcm.length);
  for(const v of Object.values(a.stems))for(let i=0;i<sum.length;i++)sum[i]+=v[i];
  assert.deepEqual(sum,a.pcm);
  const ts=performance.now(),files={'master.wav':wav(path.join(dir,'master.wav'),a.pcm)};
  for(const [id,v] of Object.entries(a.stems))files[id+'.wav']=wav(path.join(dir,id+'.wav'),v);
  let without=null;
  if(ablate){without=Int32Array.from(a.pcm,(v,i)=>v-a.stems[ablate][i]);files['without.wav']=wav(path.join(dir,'without.wav'),without);
    const level=Math.min(rms(a.pcm),rms(without));
    for(const [k,v] of [['full',a.pcm],['without',without]]){
      const g=level/Math.max(rms(v),1e-12);
      files[k+'-matched.wav']=wav(path.join(dir,k+'-matched.wav'),Int32Array.from(v,x=>Math.round(x*g)));
    }
  }
  // Context preview: one common 0.4 source gain, illustrative, no game's runtime modified.
  files['context.wav']=wav(path.join(dir,'context.wav'),Int32Array.from(a.pcm,v=>Math.round(v*.4)));
  const windows=[];
  for(let i=0;i<a.pcm.length;i+=4800){
    const slice=x=>x.subarray(i,i+4800);
    windows.push({t:i/96000,fullDbfs:db(slice(a.pcm)),stems:Object.fromEntries(Object.entries(a.stems).map(([id,v])=>[id,db(slice(v))])),...(without?{withoutDbfs:db(slice(without))}:{})});
  }
  jobs.push({type:'recipe',name,output:'production/'+name+'/cli.wav',recipe});
  reports[name]={intent:recipe.intent,renderMs,exportMs:performance.now()-ts,metrics:a.metrics,files,windows,receipts,ablation:ablate??null,masterRmsDbfs:db(a.pcm)};
  return a.pcm;
}
const md=input.metalFrames/48000,mg=input.metalGain,metalDuration=Math.max(.08,md);
const envelope=(d)=>[[0,0],[Math.min(.001,d/3),1],[d,0]];
const metalBase={version:1,intent:'Heavy metal contact analogue: retain irregular attack with independently controllable resonant tail',duration:metalDuration,seed:914};
const metalRecord=run('metal-recorded',{...metalBase,layers:[{id:'recording',type:'sample',source:'metal-recorded',duration:md,gain:mg,envelope:[[0,1],[md,1]]}]});
const metalRes=run('metal-resynthesis',{...metalBase,layers:[{id:'body',type:'acoustic',model:'metal',duration:md,gain:mg,acousticSeed:914,envelope:[[0,1],[md,1]]}]});
const attack=Math.min(.035,md*.3);
const hybrid=run('metal-hybrid',{...metalBase,layers:[
 {id:'recorded-attack',type:'sample',source:'metal-recorded',duration:attack,gain:mg,envelope:[[0,1],[attack*.55,1],[attack,0]]},
 {id:'resonant-tail',type:'acoustic',model:'metal',duration:md,gain:mg,acousticSeed:914,envelope:[[0,0],[attack*.45,0],[attack,1],[md,1]],controls:{noiseMix:.85}}
]},'resonant-tail');
// Preserve recorded reference and existing procedural control outside the recipe as explicit controls.
for(const [name,n] of Object.entries(input.breathFrames)){
  const duration=n/48000;
  run('breath-'+name,{version:1,intent:'Individual breathing gesture, direction unknown; stochastic short-band model with authored flow',duration,seed:77,layers:[
    {id:'gesture',type:'sample',source:'breath-'+name,duration,gain:input.breathGain,envelope:[[0,1],[duration,1]]}]});
}
// A fictional spring-loaded map cabinet: two friction phases overlap spring resonance,
// differentiated by timing, size and texture, not by a random seed alone.
const fm=JSON.parse(readFileSync(catalog.resolve('friction'))),fd=fm.model.frames/48000;
const mech=(name,stretch,size,soft)=>{
  const d=fd*stretch,release=d*.62,total=d+.42;
  return {version:1,intent:'Map cabinet spring detent: tensioned scrape, slipping release and catch; '+name,duration:total,seed:914,layers:[
    {id:'texture',type:'acoustic',model:'friction',duration:d,gain:2.4,acousticSeed:914,controls:{duration:stretch,size,noiseMix:soft?.65:1.1,excitation:[[0,.3],[.48,1],[.76,.8],[1,.1]]},envelope:[[0,0],[d*.12,1],[d*.8,1],[d,0]]},
    {id:'spring',type:'oscillator',at:release,duration:.22,gain:soft?.018:.032,frequency:185,endFrequency:110,harmonics:[1,.25],envelope:[[0,0],[.025,1],[.22,0]]},
    {id:'catch',type:'impulse',at:d+.025,duration:.32,width:.0015,gain:soft?.045:.075,modes:[[310,.035,.55],[760,.025,.32]],envelope:envelope(.32)}
  ]};
};
const normal=run('cabinet-normal',mech('normal',1.25,1,false),'texture');
const soft=run('cabinet-soft',mech('slow soft release',1.7,1.18,true),'texture');
const sharp=run('cabinet-sharp',mech('quick sharp release',.8,.85,false),'texture');
assert(normal.length!==soft.length&&normal.length!==sharp.length);
const manifest={version:2,acousticModels:input.models,samples:input.samples,jobs};
const mf=path.join(root,'manifest.json');writeFileSync(mf,JSON.stringify(manifest,null,2)+'\n');
const cliStart=performance.now();execFileSync('node',['tools/audio-forge/run_manifest.mjs','--manifest',mf,'--base',root],{stdio:'inherit',timeout:120000});
for(const j of jobs){
  const dir=path.join(out,j.name);
  const cli=readFileSync(path.join(dir,'cli.wav')),master=readFileSync(path.join(dir,'master.wav'));
  // Existing exact-export contract only applies to recipes with acoustic layer.
  if(j.recipe.layers.some(l=>l.type==='acoustic'))assert.deepEqual(cli,master);
  else {
    // Legacy sample-only WAV pipeline may differ by one PCM16 count.
    assert.equal(cli.readUInt32LE(40),master.readUInt32LE(40));
    let max=0;for(let i=44;i<master.length;i+=2)max=Math.max(max,Math.abs(master.readInt16LE(i)-cli.readInt16LE(i)));assert(max<=1);
    reports[j.name].legacyCliMaxPcmError=max;
  }
  reports[j.name].files['cli.wav']=sha(cli);
}
writeFileSync(path.join(root,'production-report.json'),JSON.stringify({approval:'research-only',jobs:reports,cliMs:performance.now()-cliStart,wallMs:performance.now()-t0,nodeMaxRssKiB:process.resourceUsage().maxRSS,contextGain:.4,limits:'Illustrative source gain, not calibrated SPL or perceptual acceptance. Recorded attack and resynthesized tail are different components of one Foley analogue; no sword claim.'},null,2)+'\n');
