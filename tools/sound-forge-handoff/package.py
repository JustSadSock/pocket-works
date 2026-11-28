"""Extract an intentionally small, source-pinned handoff; do not create new sounds."""
import json,pathlib,zipfile,sys,shutil
from prepare import verify,sha,dump
ac,mu,rt,plan,out=map(pathlib.Path,sys.argv[1:]);out.mkdir(parents=True,exist_ok=False)
a,m,c=map(zipfile.ZipFile,(ac,mu,rt));la,lm=verify(a),verify(m);assert len(la)==566 and len(lm)==107
provenance={}
def extract(z,name,dest,artifact):
 b=z.read(name);p=out/dest;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(b);provenance[dest]={'artifact':artifact,'path':name,'sha256':sha(b)}
for name in la:
 if name.startswith('production-authoring/'):
  rel=name.removeprefix('production-authoring/')
  if rel.startswith(('engine/','metal-package/','reference-tail/','ujjayi-package/','ujjayi-authored/')) or rel in ('reference-tail.json','ujjayi-custom.json','report.json'):extract(a,name,'acoustic/'+rel,15274563928)
manifest=json.loads(m.read('dependencies/metrics.json'));zones=[z for z in manifest['zones'] if z['instrument']=='flute'];assert len(zones)>=2
for z in zones:
 name='dependencies/library/objects/'+z['sourceSha256']+'.wav';extract(m,name,'music/'+name,15281123113)
for name in ('excerpt-recipe.json','recorded-report.json','upstream-rights-receipt.json','VSCO-LICENSE.txt','corrected-flute.wav','dependencies/metrics.json','dependencies/library/index.json'):
 extract(m,name,'music/'+name,15281123113)
for name in lm:
 if name.startswith('engine/recorded-') or name in ('engine/winter-recovery.mjs','engine/ensemble-room.mjs'):extract(m,name,'music/'+name,15281123113)
report=json.loads(c.read('report.json'))
for name in c.namelist():extract(c,name,'runtime/'+name,15281227200)
for name,h in report['sourceHashes'].items():assert provenance['runtime/'+name]['sha256']==h
for f in plan.iterdir():shutil.copyfile(f,out/f.name)
root=pathlib.Path(__file__).parent
for f in ('backend-contract.mjs','replay-flute.mjs','validate.mjs'):shutil.copyfile(root/f,out/'music'/f)
shutil.copyfile(root/'README.md',out/'README.md')
dump(out/'provenance.json',provenance)
dump(out/'archive-sha256.json',{str(f.relative_to(out)):sha(f.read_bytes()) for f in sorted(out.rglob('*')) if f.is_file() and f.name!='archive-sha256.json'})
