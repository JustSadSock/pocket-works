"""Actual 4x8 transparent 80px raster atlas batches on original native binaries."""
import json,time,resource,sys,hashlib,io
from pathlib import Path
import numpy as np
from PIL import Image
from audit import glb_data,render
root=Path(sys.argv[1]);root.mkdir(parents=True,exist_ok=True);report={'scope':'same software geometry renderer, four directions and eight frames, RGBA 80x80 cells, PNG encoded each repeat; no engine FPS','models':[]}
def atlas(data):
 a=Image.new('RGBA',(640,320))
 for j,d in enumerate([0,np.pi/2,np.pi,np.pi*1.5]):
  for i in range(8):
   img=np.array(render(data,'walk',i/8,d,N=80,pitch=.35));alpha=np.where(np.any(img!=238,axis=2),255,0).astype(np.uint8);a.paste(Image.fromarray(np.dstack([img,alpha])),(i*80,j*80))
 b=io.BytesIO();a.save(b,format='PNG');return b.getvalue()
for label,path in [('archivedArtisan',sys.argv[2]),('F',sys.argv[3])]:
 t=time.perf_counter();data=glb_data(path);prep=time.perf_counter()-t;rows=[]
 for count in [1,10,100]:
  t=time.perf_counter();hs=set();times=[]
  for i in range(count):
   s=time.perf_counter();b=atlas(data);times.append(time.perf_counter()-s);hs.add(hashlib.sha256(b).hexdigest())
  rows.append({'count':count,'seconds':time.perf_counter()-t,'atlasSeconds':times,'bytes':len(b),'deterministic':len(hs)==1,'processPeakRssKiB':resource.getrusage(resource.RUSAGE_SELF).ru_maxrss});assert len(hs)==1
  if count==1:(root/(label+'-atlas.png')).write_bytes(b)
 report['models'].append({'label':label,'prepareSeconds':prep,'batches':rows});(root/'batch-atlas.json').write_text(json.dumps(report,indent=2))
