"""Actual F batch 1/10/100; shared source parse separate, no simulated scaling."""
import json,sys,time,resource,runpy,tempfile,hashlib,statistics
from pathlib import Path
root=Path(sys.argv[1]);src=Path(sys.argv[2]);ctl=Path(sys.argv[3]);root.mkdir(parents=True,exist_ok=True);script=Path(__file__).with_name('author_F.py');report={'scope':'F actual authoring; repeated same author code, not distinct human artistic labor; archived Artisan full authoring time unavailable in this controlled batch','batches':[]}
t=time.perf_counter();prepared=(json.loads(src.read_text()),json.loads(ctl.read_text()));report['sharedPreparationSeconds']=time.perf_counter()-t
original=sys.argv[:]
for n in [1,10,100]:
 rows=[];t=time.perf_counter()
 with tempfile.TemporaryDirectory() as tmp:
  for i in range(n):
   p=Path(tmp)/str(i);sys.argv=[str(script),str(src),str(ctl),str(p)];runpy.run_path(str(script),run_name='__main__',init_globals={'_prepared_sources':prepared});r=json.loads((p/'author-receipt.json').read_text());r['sha256']=hashlib.sha256((p/'model.json').read_bytes()).hexdigest();rows.append(r)
 elapsed=time.perf_counter()-t;report['batches'].append({'count':n,'seconds':elapsed,'processPeakRssKiB':resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,'allByteIdentical':len(set(x['sha256'] for x in rows))==1,'rows':rows});(root/'batch-author.json').write_text(json.dumps(report,indent=2));assert report['batches'][-1]['allByteIdentical']
sys.argv=original
