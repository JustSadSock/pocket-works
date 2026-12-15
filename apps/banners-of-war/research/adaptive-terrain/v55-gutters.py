#!/usr/bin/env python3
"""Synchronize sampling gutters to authoritative world-coordinate cores."""
import argparse,hashlib,json
from pathlib import Path
from functools import lru_cache
import numpy as np
from PIL import Image

def run(p):
 m=json.loads((p/'manifest.json').read_text());tiles=m['tiles'];changes=0;files=0
 for k in sorted({int(key.split('/')[0]) for key in tiles}):
  selected={tuple(map(int,key.split('/')[1:])):(key,r) for key,r in tiles.items() if key.startswith(str(k)+'/')}
  for plane in ('ground','foliage','buildings'):
   @lru_cache(maxsize=12)
   def bitmap(i,j):
    key,r=selected[i,j];d=r[plane];w=min(512,1200*k-i*512);h=min(512,900*k-j*512)
    if not d:return np.zeros((h+8,w+8,4),np.uint8)
    with Image.open(p/d['file']) as im:return np.asarray(im.convert('RGBA')).copy()
   for (i,j),(key,r) in selected.items():
    a=bitmap(i,j);h,w=a.shape[:2];out=a.copy();y,x=np.indices((h,w));guard=(x<4)|(x>=w-4)|(y<4)|(y>=h-4)
    yy,xx=np.nonzero(guard);wx=np.clip(i*512+xx-4,0,1200*k-1);wy=np.clip(j*512+yy-4,0,900*k-1);oi,oj=wx//512,wy//512
    for ii,jj in set(zip(oi,oj)):
     if (ii,jj) not in selected:continue
     s=(oi==ii)&(oj==jj);out[yy[s],xx[s]]=bitmap(ii,jj)[wy[s]-jj*512+4,wx[s]-ii*512+4]
    n=int(np.any(a!=out,axis=2).sum());assert np.array_equal(a[4:-4,4:-4],out[4:-4,4:-4])
    if not n:continue
    d=r[plane];name=d['file'] if d else key.replace('/','-')+'-'+plane+'.png'
    if plane!='ground' and not out[...,3].any():
     if d:(p/name).unlink()
     r[plane]=None
    else:
     Image.fromarray(out).save(p/name);data=(p/name).read_bytes();r[plane]=dict(file=name,bytes=len(data),sha256=hashlib.sha256(data).hexdigest())
    changes+=n;files+=1
 m['revision']=hashlib.sha256(json.dumps(tiles,sort_keys=True).encode()).hexdigest();(p/'manifest.json.tmp').write_text(json.dumps(m,sort_keys=True));(p/'manifest.json.tmp').replace(p/'manifest.json');return dict(changedGutterPixels=changes,changedFiles=files,coreChanges=0)
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('pack',type=Path);a=p.parse_args();print(json.dumps(run(a.pack)))
