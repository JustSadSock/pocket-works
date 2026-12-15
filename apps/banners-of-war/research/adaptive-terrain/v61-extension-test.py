import importlib.util,json,tempfile,hashlib
from pathlib import Path
from PIL import Image
import numpy as np
spec=importlib.util.spec_from_file_location('extension',Path(__file__).with_name('v61-extension.py'));mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
with tempfile.TemporaryDirectory() as d:
 root=Path(d);base=root/'base';raw=root/'raw';base.mkdir();raw.mkdir()
 def make(path,key,color):
  a=np.empty((520,520,4),np.uint8);a[:]=color
  name=key.replace('/','-')+'-ground.png';Image.fromarray(a).save(path/name);b=(path/name).read_bytes();return {'ground':dict(file=name,bytes=len(b),sha256=hashlib.sha256(b).hexdigest()),'foliage':None,'buildings':None}
 identity=dict(seed='alder-season-15',signature='fixture',width=1200,height=900,core=512,gutter=4)
 left,right='16/6/8','16/7/8'
 old=make(base,left,[20,90,30,255]);new=make(raw,right,[150,70,90,255])
 m=dict(identity,revision='a',tiles={left:old});(base/'manifest.json').write_text(json.dumps(m));(raw/'manifest.json').write_text(json.dumps(dict(identity,revision='raw',tiles={right:new})))
 r=dict(seed=m['seed'],signature=m['signature'],baseRevision='a',level=16,keys=[right]);out=root/'out'
 report=mod.build(base,r,out,None,None,raw);assert report['newTiles']==1 and report['changedExisting']==1 and report['coreChanges']==0 and report['overlapChanged']==0
 updated=mod.manifest(out);assert len(updated['tiles'])==2
 assert mod.manifest(base)==m;assert mod.read(base,old['ground'])
 a=mod.rgba(out,updated['tiles'][left]['ground'],left);b=mod.rgba(out,updated['tiles'][right]['ground'],right)
 assert np.array_equal(a[:,-8:],b[:,:8]);assert (a[4:-4,4:-4]==[20,90,30,255]).all()
 assert updated['tiles'][left]['ground']['file']!=old['ground']['file']
 try:mod.validate_request(updated,r);raise RuntimeError('stale request accepted')
 except AssertionError:pass
 noop=dict(r,baseRevision=updated['revision']);assert not mod.validate_request(updated,noop)
 print('V61 PASS: immutable assets, changed neighboring gutters only, exact overlap, stale request rejected, existing tile skipped')
