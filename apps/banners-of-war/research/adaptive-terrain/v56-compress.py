#!/usr/bin/env python3
"""Choose smaller lossless PNG/WebP assets, verify exact decoded RGBA."""
import argparse, hashlib, io, json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image

def compress(src,dst,workers=2):
    src=Path(src);dst=Path(dst);assert src.resolve()!=dst.resolve();dst.mkdir(parents=True,exist_ok=True)
    manifest=json.loads((src/'manifest.json').read_text());jobs=[(key,plane,rec) for key,t in manifest['tiles'].items() for plane,rec in t.items() if rec]
    def convert(job):
        key,plane,rec=job;name=rec['file'];assert Path(name).name==name
        raw=(src/name).read_bytes();assert len(raw)==rec['bytes'] and hashlib.sha256(raw).hexdigest()==rec['sha256']
        with Image.open(io.BytesIO(raw)) as original: im=original.convert('RGBA')
        buf=io.BytesIO();im.save(buf,format='WEBP',lossless=True,exact=True,method=4);encoded=buf.getvalue()
        with Image.open(io.BytesIO(encoded)) as decoded: assert np.array_equal(np.asarray(im),np.asarray(decoded.convert('RGBA'))),name
        if len(encoded)<len(raw): out=encoded;filename=Path(name).with_suffix('.webp').name
        else:out=raw;filename=name
        assert Path(filename).suffix in ('.png','.webp');(dst/filename).write_bytes(out)
        return key,plane,len(raw),dict(file=filename,bytes=len(out),sha256=hashlib.sha256(out).hexdigest()),im.width*im.height
    totals={};pixels=0
    with ThreadPoolExecutor(max_workers=workers) as pool:
        for key,plane,old,rec,n in pool.map(convert,jobs):
            manifest['tiles'][key][plane]=rec;r=totals.setdefault(plane,{'files':0,'before':0,'after':0});r['files']+=1;r['before']+=old;r['after']+=rec['bytes'];pixels+=n
    manifest['revision']=hashlib.sha256(json.dumps(manifest['tiles'],sort_keys=True).encode()).hexdigest()
    (dst/'manifest.json.tmp').write_text(json.dumps(manifest,sort_keys=True));(dst/'manifest.json.tmp').replace(dst/'manifest.json')
    return {'exactRGBA':True,'pixelsVerified':pixels,'files':len(jobs),'planes':totals,'before':sum(t['before'] for t in totals.values()),'after':sum(t['after'] for t in totals.values())}
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('src',type=Path);p.add_argument('dst',type=Path);p.add_argument('--workers',type=int,choices=[1,2],default=2);a=p.parse_args();print(json.dumps(compress(a.src,a.dst,a.workers),indent=2))
