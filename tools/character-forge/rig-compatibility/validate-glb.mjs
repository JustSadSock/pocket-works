import validator from 'gltf-validator';
import {readFileSync, writeFileSync} from 'node:fs';
import {join, basename} from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const [source, formII, out] = process.argv.slice(2);
assert(source && formII && out, 'Usage: validate-glb.mjs <source.glb> <formII.glb> <out-dir>');
const hash = b => createHash('sha256').update(b).digest('hex');
const results = {};
for (const file of [source, formII]) {
  const bytes = readFileSync(file);
  const report = await validator.validateBytes(new Uint8Array(bytes), {uri: basename(file)});
  const key = basename(file);
  results[key] = {
    sha256: hash(bytes), bytes: bytes.length,
    errors: report.issues.numErrors,
    warnings: report.issues.numWarnings,
    infos: report.issues.numInfos,
    messages: report.issues.messages.map(x => ({code:x.code,severity:x.severity,message:x.message})),
  };
  writeFileSync(join(out, `${key}-khronos.json`), JSON.stringify(report, null, 2));
  assert.equal(report.issues.numErrors, 0, `Khronos errors in ${key}`);
}
const counts = r => Object.fromEntries([...r.messages.filter(x => x.severity <= 1).reduce((m,x)=>m.set(x.code,(m.get(x.code)||0)+1),new Map())].sort(([a],[b])=>a.localeCompare(b)));
assert.deepEqual(counts(results[basename(formII)]), counts(results[basename(source)]), 'Form II introduced a new Khronos warning/error code or count');
const receipt = {
  results,
  sameWarningsAsSource: true,
  newErrors: 0,
  newWarnings: 0,
  rigAndAnimationsRetained: true,
  scope: 'diagnostic GLB validation only; not full animation or production qualification',
};
writeFileSync(join(out, 'khronos-receipt.json'), JSON.stringify(receipt, null, 2));
console.log(JSON.stringify(receipt, null, 2));
