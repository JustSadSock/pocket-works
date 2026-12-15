"""Repair only sampling pixels affected by a new sparse tile footprint.
Prefer actual world cores, then existing authored sampling pixels, then new ones.
The source arrays are immutable throughout a transaction.
"""
import hashlib,json
from functools import lru_cache
from pathlib import Path
import numpy as np
from PIL import Image

def repair(work,base,raw,old,new,rows,keys,rgba,keytuple):
    work=Path(work);old=old['tiles'];new=new['tiles'];allrows={**old,**new};changed=files=0
    @lru_cache(maxsize=24)
    def source(key,plane):
        return rgba(base if key in old else raw,allrows[key][plane],key)
    def bounds(key):
        k,i,j=keytuple(key);x,y=i*512,j*512
        return x,y,min(x+512,1200*k),min(y+512,900*k)
    for key,row in rows.items():
        k,i,j=keytuple(key);x,y,ex,ey=bounds(key);w,h=ex-x+8,ey-y+8
        candidates=[f'{k}/{ii}/{jj}' for jj in range(j-1,j+2) for ii in range(i-1,i+2) if f'{k}/{ii}/{jj}' in allrows]
        candidates.sort(key=lambda a:(a not in old,keytuple(a)[2],keytuple(a)[1]))
        yy,xx=np.nonzero((np.arange(w)[None,:]<4)|(np.arange(w)[None,:]>=w-4)|(np.arange(h)[:,None]<4)|(np.arange(h)[:,None]>=h-4))
        wx=np.clip(x+xx-4,0,1200*k-1);wy=np.clip(y+yy-4,0,900*k-1)
        affected=np.zeros(wx.shape,bool);footprints={};cores={}
        for other in candidates:
            a,b,c,d=bounds(other);footprints[other]=(wx>=a-4)&(wx<c+4)&(wy>=b-4)&(wy<d+4)
            cores[other]=(wx>=a)&(wx<c)&(wy>=b)&(wy<d)
            if other in new:affected|=footprints[other]
        for plane in ('ground','foliage','buildings'):
            a=source(key,plane);out=a.copy();pending=affected.copy()
            for table in (cores,footprints):
                for other in candidates:
                    mask=pending&table[other]
                    if not mask.any():continue
                    ox,oy,_,_=bounds(other);out[yy[mask],xx[mask]]=source(other,plane)[wy[mask]-oy+4,wx[mask]-ox+4];pending[mask]=False
            assert not pending.any();assert np.array_equal(a[4:-4,4:-4],out[4:-4,4:-4])
            n=int(np.any(a!=out,axis=2).sum())
            if not n:continue
            rec=row[plane];name=rec['file'] if rec else key.replace('/','-')+'-'+plane+'.png'
            if plane!='ground' and not out[...,3].any():
                if rec:(work/name).unlink()
                row[plane]=None
            else:
                Image.fromarray(out).save(work/name);b=(work/name).read_bytes();row[plane]=dict(file=name,bytes=len(b),sha256=hashlib.sha256(b).hexdigest())
            changed+=n;files+=1
    return dict(changedGutterPixels=changed,changedFiles=files,coreChanges=0)
