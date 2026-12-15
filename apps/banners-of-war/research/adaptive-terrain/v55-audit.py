#!/usr/bin/env python3
"""Strict coverage, provenance, pixel dimensions and overlap audit for a layered pack."""
import argparse,hashlib,json,math
from pathlib import Path
from functools import lru_cache
import numpy as np
from PIL import Image

def audit(p,full=(2,4)):
 m=json.loads((p/'manifest.json').read_text());rows=m['tiles'];planes=('ground','foliage','buildings');count=0;total_bytes=0;decoded=0;stats={}
 assert (m['width'],m['height'],m['core'],m['gutter'])==(1200,900,512,4)
 assert m['seed']=='alder-season-15' and m['signature']=='dab1f9e22e75aedd390b1e7d3f8abca6b7160defe32b5e92bb1ddcb777edb13b'
 @lru_cache(maxsize=18)
 def img(key,plane):
  k,i,j=map(int,key.split('/'));span=512//k;w=min(span,1200-i*span)*k+8;h=min(span,900-j*span)*k+8;r=rows[key][plane]
  if r is None:return np.zeros((h,w,4),np.uint8)
  with Image.open(p/r['file']) as im:return np.asarray(im.convert('RGBA')).copy()
 for key,r in rows.items():
  k,i,j=map(int,key.split('/'));assert k in (2,4,8,16,32,64,128) and i>=0 and j>=0 and i*512<1200*k and j*512<900*k
  s=stats.setdefault(k,dict(tiles=0,bytes=0,planes=0,pairs=0,pixels=0,changed=0,maxDelta=0,groundChanged=0,upperChanged=0));s['tiles']+=1
  assert set(r)==set(planes)
  for label,rec in r.items():
   if rec is None:assert label!='ground';continue
   assert Path(rec['file']).name==rec['file']
   raw=(p/rec['file']).read_bytes();assert len(raw)==rec['bytes'] and hashlib.sha256(raw).hexdigest()==rec['sha256'];a=img(key,label);span=512//k;assert a.shape==(min(span,900-j*span)*k+8,min(span,1200-i*span)*k+8,4)
   assert (a[:,:,3]==255).all() if label=='ground' else a[:,:,3].any()
   count+=1;total_bytes+=len(raw);s['bytes']+=len(raw);s['planes']+=1;decoded+=a.nbytes
  for di,dj in ((1,0),(0,1)):
   other=f'{k}/{i+di}/{j+dj}'
   if other not in rows:continue
   s['pairs']+=1
   for label in planes:
    a,b=img(key,label),img(other,label)
    a,b=(a[:,-8:],b[:,:8]) if di else (a[-8:,:],b[:8,:]);assert a.shape==b.shape
    d=np.abs(a.astype(np.int16)-b.astype(np.int16));different=np.any(d,axis=2);n=int(different.sum());s['pixels']+=different.size;s['changed']+=n;s['maxDelta']=max(s['maxDelta'],int(d.max()));s['groundChanged' if label=='ground' else 'upperChanged']+=n
 for k in full:assert stats[k]['tiles']==math.ceil(1200/(512/k))*math.ceil(900/(512/k))
 result={'tiles':len(rows),'files':count,'bytes':total_bytes,'decodedBytesAll':decoded,'levels':stats}
 print(json.dumps(result,indent=2))
 assert all(r['changed']==0 for r in stats.values()),'nonidentical sampling gutters'
 return result
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('pack',type=Path);p.add_argument('--full',type=int,nargs='*',default=[2,4]);p.add_argument('--out',type=Path);a=p.parse_args();r=audit(a.pack,a.full)
 if a.out:a.out.write_text(json.dumps(r,indent=2)+'\n')
