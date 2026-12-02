import {createHash} from 'node:crypto';
import {createReadStream,openSync,closeSync} from 'node:fs';
import {mkdir,readFile,writeFile,rename,rm,stat,readdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {homedir} from 'node:os';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {startPreview} from '../integrated-agincourt/server.mjs';
import {SOUND_PIN,verifySound,importSound} from './audio-cache.mjs';

const PIN={id:15244108584,sha256:'0ddcfdbf284976394f8100ba9485602356e087f1ea3e5b5271db00ddb4a84d04',repo:'JustSadSock/pocket-works'};
const args=process.argv.slice(2),has=x=>args.includes(x),arg=x=>{const i=args.indexOf(x);if(i<0)return null;if(!args[i+1]||args[i+1].startsWith('--'))throw Error('Missing value for '+x);return args[i+1]};
const root=fileURLToPath(new URL('../../../../',import.meta.url));
const cache=resolve(arg('--cache')||join(homedir(),'.pocket-works','banners-playtest',String(PIN.id)));
const hash=async path=>{const h=createHash('sha256');for await(const b of createReadStream(path))h.update(b);return h.digest('hex')};
async function present(path){try{return (await stat(path)).isFile()}catch{return false}}
function verifyPng(buf,name){
 if(buf.length<45||!buf.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))throw Error('Invalid PNG: '+name);
 const table=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0);return c>>>0});
 let i=8,first=true,idat=false,end=false;
 while(i+12<=buf.length){const size=buf.readUInt32BE(i),j=i+12+size;if(j>buf.length)throw Error('Truncated PNG: '+name);const type=buf.toString('ascii',i+4,i+8);
  if(first){if(type!=='IHDR'||size!==13||!buf.readUInt32BE(i+8)||!buf.readUInt32BE(i+12))throw Error('Invalid PNG header: '+name);first=false}
  let crc=0xffffffff;for(let k=i+4;k<j-4;k++)crc=(crc>>>8)^table[(crc^buf[k])&255];if(((crc^0xffffffff)>>>0)!==buf.readUInt32BE(j-4))throw Error('PNG checksum mismatch: '+name);
  if(type==='IDAT')idat=true;if(type==='IEND'){if(size!==0||j!==buf.length||!idat)throw Error('Invalid PNG end: '+name);end=true;break}i=j;
 }if(!end)throw Error('Missing PNG IEND: '+name);
}
async function verifyAssets(folder,expected=null){
 const meta=JSON.parse(await readFile(join(folder,'mixed-atlas.json'),'utf8'));
 if(!meta.pages||!meta.entries||!Object.keys(meta.pages).length||!Object.keys(meta.entries).length)throw Error('Invalid mixed atlas');
 const pages=Object.keys(meta.pages);if(pages.some(k=>!/^\d+$/.test(k)))throw Error('Invalid atlas page');
 const names=['mixed-atlas.json',...pages.map(i=>'page-'+i+'.png'),...['grass','sparse','road','stone'].map(k=>k+'.png'),...['tree1','tree2','tree3','bush'].flatMap(k=>[k+'.png',k+'.json'])];
 const files={};
 for(const name of names){const path=join(folder,name);if(!await present(path))throw Error('Missing required resource: '+path);
  if(name.endsWith('.png'))verifyPng(await readFile(path),name)
  else JSON.parse(await readFile(path,'utf8'));
  files[name]=await hash(path);if(expected&&expected[name]!==files[name])throw Error('Cached resource hash mismatch: '+name);
 }
 if(expected&&Object.keys(expected).length!==names.length)throw Error('Cache manifest file count mismatch');
 return files;
}
async function unpack(archive,folder){
 if(await hash(archive)!==PIN.sha256)throw Error('ZIP SHA-256 differs from pinned original; refusing import');
 const py=String.raw`import sys,zipfile,pathlib,json
archive,out=sys.argv[1:]
with zipfile.ZipFile(archive) as z:
 names=z.namelist()
 matches=[n for n in names if pathlib.PurePosixPath(n).name=='mixed-atlas.json']
 if len(matches)!=1: raise ValueError('Expected one mixed atlas')
 prefix=matches[0][:-len('mixed-atlas.json')]
 meta=json.loads(z.read(matches[0]))
 pages=list(meta['pages'])
 if isinstance(meta['pages'],list): pages=list(range(len(meta['pages'])))
 if any(not str(k).isdigit() for k in pages): raise ValueError('Invalid atlas pages')
 files=['mixed-atlas.json']+['page-'+str(k)+'.png' for k in pages]+[k+'.png' for k in ['grass','sparse','road','stone']]+[k+'.'+e for k in ['tree1','tree2','tree3','bush'] for e in ['png','json']]
 files += [n[len(prefix):] for n in names if n.startswith(prefix) and '/' not in n[len(prefix):] and ('provenance' in n[len(prefix):].lower() or 'license' in n[len(prefix):].lower()) and not n.endswith('/')]
 for n in dict.fromkeys(files):
  if names.count(prefix+n)!=1: raise ValueError('Missing or ambiguous resource '+n)
  (pathlib.Path(out)/n).write_bytes(z.read(prefix+n))
`;
 await mkdir(folder,{recursive:true});
 let res=spawnSync(process.platform==='win32'?'py':'python3',[...(process.platform==='win32'?['-3']:[]),'-c',py,archive,folder],{stdio:'inherit'});
 if(res.error||res.status!==0)throw Error('Python 3 is required to extract the verified ZIP; alternatively use --assets with an authorized extracted directory');
}
async function importArchive(archive){
 const temp=join(cache,'import-'+process.pid),folder=join(cache,'assets');
 try{await unpack(archive,temp);const files=await verifyAssets(temp);await writeFile(join(temp,'playtest-manifest.json'),JSON.stringify({source:PIN,files},null,2));await rm(folder,{recursive:true,force:true});await rename(temp,folder);return folder}finally{await rm(temp,{recursive:true,force:true})}
}
async function fetchArchive(pin=PIN,dir=cache){
 await mkdir(dir,{recursive:true});const path=join(dir,'candidate.zip'),tmp=path+'.partial-'+process.pid;
 if(await present(path)&&await hash(path)===pin.sha256)return path;
 const fd=openSync(tmp,'wx');let res;try{res=spawnSync('gh',['api','repos/'+pin.repo+'/actions/artifacts/'+pin.id+'/zip'],{stdio:['ignore',fd,'inherit']})}finally{closeSync(fd)}
 try{if(res.error||res.status!==0)throw Error('GitHub CLI download failed. Install gh, authenticate with authorized repository access, or use --archive / --assets / --schematic.');if(await hash(tmp)!==pin.sha256)throw Error('Downloaded archive failed pinned SHA-256');await rm(path,{force:true});await rename(tmp,path);return path}finally{await rm(tmp,{force:true})}
}
async function main(){
 if(has('--help')){console.log('Node 22+; no npm install. Options: --schematic | --candidate | --fetch | --archive ZIP | --assets DIR | --cache DIR | --port 4179 | --audio-fetch | --audio. --fetch needs authenticated gh + Python 3. Keep authorized Candidate resources privately.');return}
 if(+process.versions.node.split('.')[0]<22)throw Error('Node.js 22+ required');
 const port=Number(arg('--port')||4179);if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Use a stable port from 1024 to 65535 (saves are origin-scoped)');
 if(has('--schematic')&&(has('--candidate')||has('--fetch')||arg('--archive')||arg('--assets')))throw Error('Choose schematic or Candidate resources, not both');
 const supplied=arg('--assets'),archive=arg('--archive');if([!!supplied,!!archive,has('--fetch')].filter(Boolean).length>1)throw Error('Choose one asset source');
 await mkdir(cache,{recursive:true});let folder=join(cache,'assets'),candidate=false;
 if(!has('--schematic')){
  if(supplied){folder=resolve(supplied);await verifyAssets(folder);candidate=true;console.log('Authorized local resources: structure and SHA-256 computed; provenance not independently attested.')}
  else if(archive||has('--fetch')){folder=await importArchive(archive?resolve(archive):await fetchArchive());candidate=true}
  else if(await present(join(folder,'playtest-manifest.json'))){let m=JSON.parse(await readFile(join(folder,'playtest-manifest.json'),'utf8'));if(m.source?.sha256!==PIN.sha256||m.source?.id!==PIN.id)throw Error('Wrong cached source');await verifyAssets(folder,m.files);candidate=true}
 }
 if(!candidate&&has('--candidate'))throw Error('Candidate unavailable. Use --fetch while authorized original exists, or --archive/--assets; schematic is independent.');
 if(!candidate){folder=join(cache,'schematic-empty');await mkdir(folder,{recursive:true});console.log('Candidate absent: schematic playtest is available without artwork.')}
 process.chdir(root);
 let audioFolder=null;const soundCache=join(cache,'sound-'+SOUND_PIN.id),soundAssets=join(soundCache,'assets');
 if(has('--audio-fetch'))audioFolder=await importSound(await fetchArchive(SOUND_PIN,soundCache),soundAssets);else if(has('--audio'))audioFolder=await verifySound(soundAssets);
 const {server,url}=await startPreview(folder,port,audioFolder);
 const view=candidate?'candidate':'schematic';
 console.log('Loopback only. Custom Battle and Commander Campaign share saves on this port.');
 for(const style of ['field','ledger'])for(const art of candidate?['study','composition','crafted-battlefield']:['composition'])console.log(style+' / '+art+': '+url+'?view='+view+'&commandStyle='+style+'&fieldArt='+art);
 console.log('Compact command layout (experimental): '+url+'?view='+view+'&commandStyle=field&commandLayout=compact');
 if(candidate)console.log('Crafted / compact: '+url+'?view=candidate&fieldArt=crafted-battlefield&commandStyle=field&commandLayout=compact');
 if(candidate)console.log('Alder Reach · Custom Battle: '+url+'?view=candidate&commandStyle=field&fieldArt=before&interfaceArt=command-hud&battlefield=alder-reach&surface=relief');
 if(audioFolder)console.log('Historical audio trial (off until enabled in Menu): '+url+'?view='+view+'&commandStyle=field&fieldArt=crafted-battlefield&audioTrial=1');
 console.log('Ctrl+C to stop. Authorized local art cache: '+cache);
 for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>server.close(()=>process.exit(0)));
}
main().catch(e=>{console.error('Banners playtest: '+e.message);process.exitCode=1});
