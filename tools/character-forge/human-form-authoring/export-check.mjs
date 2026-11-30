// Existing native GLB exporter as an independent exact geometry/reference-rig check.
import {glb,inspectGLB} from '../glb.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import validator from 'gltf-validator';
const out=process.argv[2],src=process.argv[3],m=JSON.parse(readFileSync(join(out,'native-model.json'))),original=JSON.parse(readFileSync(join(src,'makehuman-base.json')));
assert.deepEqual(m.joints,original.joints);assert.deepEqual(m.spec.actions,[]);
for(const k of ['indices','joints','joints8','weights','weights8'])assert.deepEqual(m.parts[0][k],original.parts[0][k],k);
const b=glb(m);assert(b.equals(glb(m)));const d=inspectGLB(b),p=d.meshes[0].primitives[0];
const bytes=(buf,doc,id)=>{let a=doc.accessors[id],v=doc.bufferViews[a.bufferView];return buf.subarray(28+buf.readUInt32LE(12)+(v.byteOffset??0)+(a.byteOffset??0),28+buf.readUInt32LE(12)+(v.byteOffset??0)+v.byteLength)};
const s=readFileSync(join(out,'authored-static.glb')),sd=inspectGLB(s),sp=sd.meshes[0].primitives[0];
for(const k of ['POSITION','NORMAL'])assert(bytes(b,d,p.attributes[k]).equals(bytes(s,sd,sp.attributes[k])),k);
assert(bytes(b,d,p.indices).equals(bytes(s,sd,sp.indices)));assert.equal(d.animations,undefined);assert.equal(d.extras.uvAudit.generated,1);
writeFileSync(join(out,'native-reference-rig.glb'),b);
const results={};for(const f of ['source-static.glb','authored-static.glb','local-edit-static.glb','native-reference-rig.glb']){const q=readFileSync(join(out,f)),r=await validator.validateBytes(new Uint8Array(q));writeFileSync(join(out,f+'-khronos.json'),JSON.stringify(r,null,2));results[f]={sha256:createHash('sha256').update(q).digest('hex'),bytes:q.length,errors:r.issues.numErrors,warnings:r.issues.numWarnings,infos:r.issues.numInfos};assert.equal(r.issues.numErrors,0);}
writeFileSync(join(out,'export-receipt.json'),JSON.stringify({results,deterministic:true,staticGeometryBytesIdentical:true,referenceRigUnchanged:true,generatedUv:'native exporter fallback only; not authored atlas',rigQualified:false},null,2));
assert(JSON.parse(readFileSync(join(out,'receipt.json'))).gate,'Static shape geometry gate failed');
