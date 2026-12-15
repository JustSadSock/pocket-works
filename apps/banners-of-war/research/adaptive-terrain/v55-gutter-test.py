"""Regression: mixed sparse alpha, diagonal corners, no changed cores, idempotence."""
import hashlib,importlib.util,json,tempfile
from pathlib import Path
import numpy as np
from PIL import Image
def load(name):
 s=importlib.util.spec_from_file_location(name,Path(__file__).with_name(name+'.py'));m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
repair=load('v55-gutters').run
audit=load('v55-audit').audit
with tempfile.TemporaryDirectory() as d:
 p=Path(d);tiles={};cores={}
 for j in range(2):
  for i in range(2):
   key=f'2/{i}/{j}';tiles[key]={'ground':None,'foliage':None,'buildings':None}
   for plane in ('ground','foliage'):
    if plane=='foliage' and (i,j)!=(1,1):continue
    a=np.zeros((520,520,4),np.uint8)
    if plane=='ground':
     a[4:-4,4:-4]=[20+i*50,100+j*50,65,255];a[...,3]=255
    else:a[4:16,4:16]=[31,100,22,255]
    cores[key,plane]=a[4:-4,4:-4].copy()
    f=key.replace('/','-')+'-'+plane+'.png';Image.fromarray(a).save(p/f);b=(p/f).read_bytes();tiles[key][plane]={'file':f,'bytes':len(b),'sha256':hashlib.sha256(b).hexdigest()}
 m=dict(revision='fixture',seed='alder-season-15',signature='dab1f9e22e75aedd390b1e7d3f8abca6b7160defe32b5e92bb1ddcb777edb13b',width=1200,height=900,core=512,gutter=4,tiles=tiles)
 (p/'manifest.json').write_text(json.dumps(m))
 first=repair(p);assert first['changedGutterPixels']>0 and first['coreChanges']==0
 assert audit(p,())['tiles']==4
 m=json.loads((p/'manifest.json').read_text())
 for k,r in m['tiles'].items():
  for plane,meta in r.items():
   if not meta:continue
   core=np.asarray(Image.open(p/meta['file']))[4:-4,4:-4]
   assert np.array_equal(core,cores.get((k,plane),np.zeros_like(core)))
 assert repair(p)['changedGutterPixels']==0
 print('V55 PASS: overlap, alpha gutter propagation, unchanged core, repeat idempotence')
