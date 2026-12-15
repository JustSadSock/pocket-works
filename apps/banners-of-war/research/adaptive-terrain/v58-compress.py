#!/usr/bin/env python3
"""Incremental lossless PNG/WebP packing; reuse only verified identical RGBA."""
import argparse, hashlib, io, json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image

def checked(root,record):
    name=record['file'];assert Path(name).name==name and Path(name).suffix in ('.png','.webp')
    raw=(root/name).read_bytes()
    assert len(raw)==record['bytes'] and hashlib.sha256(raw).hexdigest()==record['sha256'],name
    return raw

def compress(src,dst,previous=None,workers=2):
    src,dst=Path(src),Path(dst);previous=Path(previous) if previous else None
    assert src.resolve()!=dst.resolve() and (not previous or previous.resolve()!=dst.resolve())
    dst.mkdir(parents=True,exist_ok=True)
    m=json.loads((src/'manifest.json').read_text());old=json.loads((previous/'manifest.json').read_text()) if previous else {}
    for field in ('seed','signature','width','height','core','gutter'):
        if old:assert old[field]==m[field],field
    jobs=[(key,p,r) for key,t in m['tiles'].items() for p,r in t.items() if r]
    def convert(job):
        key,plane,rec=job;raw=checked(src,rec)
        with Image.open(io.BytesIO(raw)) as im: original=im.convert('RGBA')
        a=np.asarray(original); prior=old.get('tiles',{}).get(key,{}).get(plane);reused=False
        if prior:
            encoded=checked(previous,prior)
            with Image.open(io.BytesIO(encoded)) as im: same=np.array_equal(np.asarray(im.convert('RGBA')),a)
            if same and len(encoded)<=len(raw): out=encoded;name=prior['file'];reused=True
        if not reused:
            buf=io.BytesIO();original.save(buf,format='WEBP',lossless=True,exact=True,method=4);encoded=buf.getvalue()
            with Image.open(io.BytesIO(encoded)) as im: assert np.array_equal(np.asarray(im.convert('RGBA')),a),key
            if len(encoded)<len(raw):out=encoded;name=Path(rec['file']).with_suffix('.webp').name
            else:out=raw;name=rec['file']
        temp=dst/(name+'.tmp');temp.write_bytes(out);temp.replace(dst/name)
        return key,plane,len(raw),dict(file=name,bytes=len(out),sha256=hashlib.sha256(out).hexdigest()),original.width*original.height,reused
    totals={};pixels=0;reuse=0
    with ThreadPoolExecutor(max_workers=workers) as pool:
        for key,plane,before,rec,n,reused in pool.map(convert,jobs):
            m['tiles'][key][plane]=rec;r=totals.setdefault(plane,{'files':0,'before':0,'after':0,'reused':0});r['files']+=1;r['before']+=before;r['after']+=rec['bytes'];r['reused']+=int(reused);pixels+=n;reuse+=int(reused)
    m['revision']=hashlib.sha256(json.dumps(m['tiles'],sort_keys=True).encode()).hexdigest()
    (dst/'manifest.json.tmp').write_text(json.dumps(m,sort_keys=True));(dst/'manifest.json.tmp').replace(dst/'manifest.json')
    return dict(exactRGBA=True,pixelsVerified=pixels,files=len(jobs),reused=reuse,encoded=len(jobs)-reuse,planes=totals,before=sum(v['before'] for v in totals.values()),after=sum(v['after'] for v in totals.values()))
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('src',type=Path);p.add_argument('dst',type=Path);p.add_argument('--previous',type=Path);p.add_argument('--workers',type=int,choices=[1,2],default=2);a=p.parse_args();print(json.dumps(compress(a.src,a.dst,a.previous,a.workers),indent=2))
