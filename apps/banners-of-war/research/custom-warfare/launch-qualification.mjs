import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {SOUND_PIN} from './audio-cache.mjs';
import {mkdir,mkdtemp,readFile,writeFile,rename,rm} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {tmpdir} from 'node:os';
import {createServer} from 'node:net';
const script=resolve('apps/banners-of-war/research/custom-warfare/playtest.mjs'),out=resolve(process.env.BOW_INTEGRATED_OUTPUT||'quality-artifacts/launch-audit'),dir=await mkdtemp(join(tmpdir(),'bow-launch-')),cache=join(dir,'cache'),results=[];
await mkdir(out,{recursive:true});
async function freePort(){const s=createServer();await new Promise(ok=>s.listen(0,'127.0.0.1',ok));const p=s.address().port;await new Promise(ok=>s.close(ok));return p}
async function run(label,args,expected=true,candidate=false,audio=false,offline=false){
 const port=await freePort(),started=Date.now(),env={...process.env};if(offline){for(const k of Object.keys(env))if(['PATH','GH_TOKEN','GITHUB_TOKEN'].includes(k.toUpperCase()))delete env[k];env.PATH=join(dir,'no-tools')}
 const child=spawn(process.execPath,[script,'--cache',cache,'--port',String(port),...args],{stdio:['ignore','pipe','pipe'],env});let log='',code=null;
 child.stdout.on('data',b=>log+=b);child.stderr.on('data',b=>log+=b);
 const done=new Promise(ok=>child.once('exit',c=>{code=c;ok(c)}));
 try{
  const until=Date.now()+120000;while(Date.now()<until&&code===null&&!log.includes('Loopback only.'))await new Promise(ok=>setTimeout(ok,100));
  if(expected){assert(log.includes('Loopback only.'),log);const u='http://127.0.0.1:'+port;const response=await fetch(u+'/apps/banners-of-war/research/integrated-agincourt/');assert(response.ok);assert((await response.text()).includes('integrated-agincourt/entry.js'));assert(log.includes('Commander Campaign'));if(candidate){const a=await fetch(u+'/art-evidence/mixed-atlas.json');assert(a.ok);assert(Object.keys((await a.json()).entries).length)}if(audio){const a=await fetch(u+'/audio-evidence/frozen/field-select.wav');assert(a.ok);assert.equal((await a.arrayBuffer()).byteLength,23084);assert(log.includes('audioTrial=1'))}}
  else{assert.notEqual(await Promise.race([done,new Promise((_,fail)=>setTimeout(()=>fail(Error('Rejection timed out: '+log)),15000))]),0);assert(!log.includes('Loopback only.'))}
  results.push({label,expected,candidate,audio,offline,elapsedMs:Date.now()-started,passed:true,log});
 }catch(e){results.push({label,passed:false,error:e.stack,log});throw e}finally{if(code===null){child.kill();await done}}
}
try{
 await run('schematic',['--schematic']);await run('candidate-without-cache',['--candidate'],false);await run('missing-directory',['--assets',join(dir,'absent')],false);
 const invalid=join(dir,'corrupt.zip');await writeFile(invalid,'not the pinned archive');await run('wrong-zip',['--archive',invalid],false);
 if(process.env.BOW_TEST_FETCH==='1'){await run('windows-authorized-fetch',['--fetch','--audio-fetch'],true,true,true);await run('windows-cache-reuse',['--candidate','--audio'],true,true,true,true);const folder=join(cache,'sound-'+SOUND_PIN.id,'assets'),wav=join(folder,'frozen','field-select.wav'),bak=wav+'.bak';await rename(wav,bak);try{await run('windows-missing-audio-cache',['--candidate','--audio'],false,false,false,true);await run('windows-art-without-audio',['--candidate'],true,true,false,true);await run('windows-schematic-without-audio',['--schematic'],true,false,false,true);await writeFile(wav,'corrupt');await run('windows-corrupt-audio-cache',['--candidate','--audio'],false,false,false,true)}finally{await rm(wav,{force:true});await rename(bak,wav)}await run('windows-restored-cache',['--candidate','--audio'],true,true,true,true)}
 const original=process.env.BOW_ORIGINAL_ZIP;
 if(original){await run('pinned-original-zip',['--archive',resolve(original)],true,true);await run('cached-reuse',['--candidate'],true,true);const folder=join(cache,'assets');await run('authorized-local-directory',['--assets',folder],true,true);
  const file=join(folder,'grass.png'),bak=file+'.bak';await rename(file,bak);try{await run('missing-required-file',['--assets',folder],false);const data=await readFile(bak);data[Math.floor(data.length/2)]^=1;await writeFile(file,data);await run('corrupt-local-png',['--assets',folder],false);await run('corrupt-cached-png',['--candidate'],false)}finally{await rm(file,{force:true});await rename(bak,file)}await run('restored-cache',['--candidate'],true,true);
 }
}finally{await writeFile(resolve(out,'launch.json'),JSON.stringify({platform:process.platform,node:process.version,results},null,2));await rm(dir,{recursive:true,force:true})}
