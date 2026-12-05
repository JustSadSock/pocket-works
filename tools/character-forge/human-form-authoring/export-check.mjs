// Exact geometry, immutable Form I regression, native rig-reference export and Khronos.
import {glb,inspectGLB} from '../glb.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import validator from 'gltf-validator';
const out=process.argv[2],src=process.argv[3];
const m=JSON.parse(readFileSync(join(out,'native-model.json'))),original=JSON.parse(readFileSync(join(src,'makehuman-base.json')));
const hash=b=>createHash('sha256').update(b).digest('hex');
assert.equal(hash(readFileSync(join(src,'makehuman-base.glb'))),'3c76a8fd4b825df50acbaae53c00d611e3507d0f1d395097ad531d45585260fd');
assert.equal(hash(readFileSync(join(src,'makehuman-base.json'))),'11338d4659f010c5941ef5174e72ecc6bb41f79c67dc1016846bdc1e1193464b');
assert.equal(hash(readFileSync(join(out,'form-i-recipe.json'))),'01c0d2f47c517a821f3d8e12cc3b4f32dec0ad504c4311ea6b06b4555b4144e6');
assert.equal(hash(readFileSync(join(out,'form-i-static.glb'))),'977d8e24b1ae8697d7c865621b02d5296877b23b4f8101b38171f87b7de89bd6');
assert.deepEqual(m.joints,original.joints);assert.deepEqual(m.spec.actions,[]);
for(const k of ['indices','joints','joints8','weights','weights8'])assert.deepEqual(m.parts[0][k],original.parts[0][k],k);
const b=glb(m);assert(b.equals(glb(m)));const d=inspectGLB(b),p=d.meshes[0].primitives[0];
const bytes=(buf,doc,id)=>{let a=doc.accessors[id],v=doc.bufferViews[a.bufferView];return buf.subarray(28+buf.readUInt32LE(12)+(v.byteOffset??0)+(a.byteOffset??0),28+buf.readUInt32LE(12)+(v.byteOffset??0)+v.byteLength)};
const s=readFileSync(join(out,'authored-static.glb')),sd=inspectGLB(s),sp=sd.meshes[0].primitives[0];
for(const k of ['POSITION','NORMAL'])assert(bytes(b,d,p.attributes[k]).equals(bytes(s,sd,sp.attributes[k])),k);
assert(bytes(b,d,p.indices).equals(bytes(s,sd,sp.indices)));assert.equal(d.animations,undefined);assert.equal(d.extras.uvAudit.generated,1);
writeFileSync(join(out,'native-reference-rig.glb'),b);
const results={};
for(const f of ['source-static.glb','form-i-static.glb','authored-static.glb','local-edit-static.glb','native-reference-rig.glb']){
 const q=readFileSync(join(out,f)),r=await validator.validateBytes(new Uint8Array(q));
 writeFileSync(join(out,f+'-khronos.json'),JSON.stringify(r,null,2));
 results[f]={sha256:hash(q),bytes:q.length,errors:r.issues.numErrors,warnings:r.issues.numWarnings,infos:r.issues.numInfos};
 assert.equal(r.issues.numErrors,0,`Khronos errors in ${f}`);
}
writeFileSync(join(out,'export-receipt.json'),JSON.stringify({results,sourceSha256:hash(readFileSync(join(src,'makehuman-base.glb'))),formIUnchanged:true,formIStaticSha256:hash(readFileSync(join(out,'form-i-static.glb'))),deterministic:true,staticGeometryBytesIdentical:true,referenceRigUnchanged:true,generatedUv:'native exporter fallback only; not authored atlas',rigQualified:false,animationQualification:'not run by design'},null,2));
assert(JSON.parse(readFileSync(join(out,'receipt.json'))).gate,'Static shape geometry gate failed');
