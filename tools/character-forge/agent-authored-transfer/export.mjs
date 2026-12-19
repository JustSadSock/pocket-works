// Existing Character Forge native exporter; one research resource, no new Core or catalogue.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {glb,inspectGLB} from '../glb.mjs';
import {validateGeometry} from '../authored-surface.mjs';
import {pose,deform} from '../core.mjs';
const [out,control]=process.argv.slice(2),m=validateGeometry(JSON.parse(readFileSync(join(out,'model.json')))),old=JSON.parse(readFileSync(control));
const hash=b=>createHash('sha256').update(b).digest('hex');
const stats=(model)=>{const rows=[];let b;for(let i=0;i<10;i++){const t=performance.now();b=glb(model);rows.push(performance.now()-t)}return {bin:b,report:{triangles:model.parts.reduce((n,p)=>n+p.indices.length/3,0),joints:model.joints.length,bytes:b.length,sha256:hash(b),nativeExportMs:rows,medianMs:([...rows].sort((a,b)=>a-b)[4]+[...rows].sort((a,b)=>a-b)[5])/2,rssBytes:process.memoryUsage().rss}}};
const a=stats(m),b=stats(old);const repeat=glb(m);if(!repeat.equals(a.bin))throw Error('Nondeterministic native export');const doc=inspectGLB(a.bin);if(doc.skins[0].joints.length!==m.joints.length||m.joints.length>192||a.report.triangles>35000||doc.animations.length!==2||a.bin.length>16000000)throw Error('Budget or channel inventory');for(const action of m.spec.actions)for(let i=0;i<=48;i++){const w=pose(m,action,i/48);for(const p of m.parts)if(deform(m,p,w).flat().some(x=>!Number.isFinite(x)))throw Error('Nonfinite native motion')}
writeFileSync(join(out,'character.glb'),a.bin);writeFileSync(join(out,'native-receipt.json'),JSON.stringify({candidate:a.report,archivedArtisanNativeExportOnly:b.report,repeatIdentical:true,scope:'same existing exporter, ten runs each, old pre-rigid native model only; not complete authoring effort or game FPS',productionAccepted:false},null,2));
