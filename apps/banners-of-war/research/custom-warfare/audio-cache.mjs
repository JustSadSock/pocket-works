// Private, exact Sound Forge handoff. No production catalog or synthesis.
import {createHash} from 'node:crypto';
import {mkdir,readFile,rename,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
export const SOUND_PIN={id:15286564491,repo:'JustSadSock/pocket-works',sha256:'6efff7223939cb7b9d215fbcae903702158a415b01b1bbd5521be641bedfaa60'};
export const SOUND_FILES=Object.freeze({
 'frozen/sound-family.js':'6695025bcc8da8cfc0c57af5fe556a9ebec09951a6f130b2a537f708114b8833',
 'frozen/spatial-audio.js':'7f497cef7667d44afe873347e95306d8144e747e14f9f82a9219a1f08dbfe676',
 'frozen/field-select.wav':'fb9d76d4969aca847ba3d2850762f1b2fea8209e1339ff237704f9baacd19388',
 'frozen/field-order.wav':'aa2e755be490d179bd7a7e7910de8ccb61f4a93da400b678a15fd996a273fbcd',
 'refusal.wav':'abf42ff529be8c679a1c43a97e840a4b35feb3e55840a87457050a6881af80c5',
 'operation-result.wav':'6b15f4bff4eec5483a948c2c606b45e6d947f48fb20acc84bd9dceb4b5d0cd66',
 'frozen/source-receipts.json':'634419d0c6d842d7618e0e8c05fdbf0d555afea28d2dbb3487c45ff1bb7b9615',
 'semantic-contract.json':'d5ef442f331883d50e398407b78acbe2f0a2b9bd3a02cb895bde6531297d2ea4',
 'frozen/manifest.json':'e2245a676f8d08e86138de771fd02b04bde8cac3125c065c3b28f6347ba11adc',
 'manifest.json':'1f3b4de48be10236c7c745f00ae4f1c6502b3103f989c6b92449eb797e75f5c5'
});
const sha=b=>createHash('sha256').update(b).digest('hex');
export async function verifySound(folder){for(const [name,want] of Object.entries(SOUND_FILES)){if(sha(await readFile(join(folder,name)))!==want)throw Error('Audio trial hash mismatch: '+name)}return folder}
export async function importSound(archive,folder){
 if(sha(await readFile(archive))!==SOUND_PIN.sha256)throw Error('Audio trial original ZIP hash mismatch');
 const temp=folder+'.partial-'+process.pid;await mkdir(temp,{recursive:true});
 try{
  const py="import sys,zipfile,pathlib,json\narchive,out,names=sys.argv[1:]\nwith zipfile.ZipFile(archive) as z:\n for n in json.loads(names):\n  if z.namelist().count(n)!=1: raise ValueError('Missing or ambiguous file '+n)\n  p=pathlib.Path(out)/n; p.parent.mkdir(parents=True,exist_ok=True); p.write_bytes(z.read(n))";
  const res=spawnSync(process.platform==='win32'?'py':'python3',[...(process.platform==='win32'?['-3']:[]),'-c',py,archive,temp,JSON.stringify(Object.keys(SOUND_FILES))],{stdio:'inherit'});
  if(res.error||res.status!==0)throw Error('Python 3 required for authorized sound import');
  await verifySound(temp);await rm(folder,{recursive:true,force:true});await rename(temp,folder);return folder;
 }finally{await rm(temp,{recursive:true,force:true})}
}
