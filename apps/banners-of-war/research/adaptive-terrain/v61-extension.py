#!/usr/bin/env python3
"""Offline targeted V16 authoring. Add immutable files; switch manifest last."""
import argparse,copy,hashlib,io,json,os,subprocess,sys,tempfile,time,importlib.util
from pathlib import Path
import numpy as np
from PIL import Image
here=Path(__file__).resolve().parent
planes=('ground','foliage','buildings')
identity=('seed','signature','width','height','core','gutter')
sha=lambda b:hashlib.sha256(b).hexdigest()
def manifest(p):return json.loads((p/'manifest.json').read_text())
def atomic(p,b):
 tmp=p.with_name(p.name+'.tmp');tmp.write_bytes(b);tmp.replace(p)
def read(p,rec):
 name=rec['file'];assert Path(name).name==name
 b=(p/name).read_bytes();assert len(b)==rec['bytes'] and sha(b)==rec['sha256'],name;return b
def keytuple(key):
 k,i,j=map(int,key.split('/'));assert key==f'{k}/{i}/{j}' and k in (16,32,64,128) and 0<=i*512<1200*k and 0<=j*512<900*k;return k,i,j
def rgba(p,rec,key):
 k,i,j=keytuple(key);w=min(512,1200*k-i*512)+8;h=min(512,900*k-j*512)+8
 if rec is None:return np.zeros((h,w,4),np.uint8)
 with Image.open(io.BytesIO(read(p,rec))) as im:a=np.asarray(im.convert('RGBA')).copy()
 assert a.shape==(h,w,4),key;return a
def validate_request(m,r):
 assert r['baseRevision']==m['revision'] and r['seed']==m['seed'] and r['signature']==m['signature'],'stale or foreign request'
 keys=r['keys'];assert isinstance(keys,list) and len(keys)<=16 and len(set(keys))==len(keys)
 for key in keys:assert keytuple(key)[0]==r['level']
 return [key for key in keys if key not in m['tiles']]
def build(base,request,out,source,archive,rendered=None):
 t=time.perf_counter();base=Path(base);out=Path(out);m=manifest(base);keys=validate_request(m,request);out.mkdir(parents=True,exist_ok=False)
 if not keys:
  atomic(out/'manifest.json',json.dumps(m,sort_keys=True).encode());return {'newTiles':0,'newFiles':0,'baseRevision':m['revision'],'revision':m['revision']}
 with tempfile.TemporaryDirectory() as d:
  stage=Path(d);raw=stage/'raw';start=time.perf_counter()
  if rendered is None:
   exporter=here/'v55-export.py'
   if not exporter.exists():exporter=here/'v53-export.py'
   env={**os.environ,'OPENBLAS_NUM_THREADS':'1','OMP_NUM_THREADS':'1'}
   if os.environ.get('BANNERS_DETAIL_ACCELERATED')=='1':
    exporter=here/'v63-export.py';env['BANNERS_WINDOWED_MATERIAL']='1'
   subprocess.run([sys.executable,str(exporter),str(source),str(archive),str(raw),'--keys',*keys],check=True,env=env)
  else:raw=Path(rendered)
  generated=manifest(raw);assert all(generated[f]==m[f] for f in identity);assert set(generated['tiles'])==set(keys)
  bake=time.perf_counter()-start;work=stage/'work';work.mkdir();rows={};neighbors=set()
  for key in keys:
   k,i,j=keytuple(key)
   for di in (-1,0,1):
    for dj in (-1,0,1):
     n=f'{k}/{i+di}/{j+dj}'
     if n in m['tiles']:neighbors.add(n)
  for key in sorted(set(keys)|neighbors):
   before=m['tiles'].get(key);root=base if before else raw;row=before or generated['tiles'][key];rows[key]={}
   for p in planes:
    rec=row[p]
    if not rec:rows[key][p]=None;continue
    a=rgba(root,rec,key);assert (a[...,3]==255).all() if p=='ground' else a[...,3].any()
    name=key.replace('/','-')+'-'+p+'.png';Image.fromarray(a).save(work/name);b=(work/name).read_bytes();rows[key][p]=dict(file=name,bytes=len(b),sha256=sha(b))
  patch=dict(m,tiles=rows);atomic(work/'manifest.json',json.dumps(patch).encode())
  spec=importlib.util.spec_from_file_location('gutters',here/'v61-sparse-gutters.py');mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod);repair=mod.repair(work,base,raw,m,generated,rows,keys,rgba,keytuple);fixed=dict(m,tiles=rows)
  updated=copy.deepcopy(m);count=0;total=0;changed_existing=0;pixels=0;seams=0
  for key,row in fixed['tiles'].items():
   old=m['tiles'].get(key);new={}
   for p in planes:
    rec=row[p];a=rgba(work,rec,key);prior=old[p] if old else None
    if old:
     b=rgba(base,prior,key);assert np.array_equal(a[4:-4,4:-4],b[4:-4,4:-4]),'changed existing core'
     if np.array_equal(a,b):new[p]=prior;continue
    if p!='ground' and not a[...,3].any():new[p]=None;continue
    im=Image.fromarray(a);png=io.BytesIO();webp=io.BytesIO();im.save(png,format='PNG');im.save(webp,format='WEBP',lossless=True,exact=True,method=4)
    ext,encoded=min((('png',png.getvalue()),('webp',webp.getvalue())),key=lambda t:len(t[1]))
    with Image.open(io.BytesIO(encoded)) as decoded:assert np.array_equal(a,np.asarray(decoded.convert('RGBA')))
    h=sha(encoded);name=key.replace('/','-')+'-'+p+'-'+h[:16]+'.'+ext;atomic(out/name,encoded);new[p]=dict(file=name,bytes=len(encoded),sha256=h);count+=1;total+=len(encoded);pixels+=a.shape[0]*a.shape[1]
   updated['tiles'][key]=new
   if old and new!=old:changed_existing+=1
  def image(key,p):
   rec=updated['tiles'][key][p];return rgba(out if rec and (out/rec['file']).is_file() else base,rec,key)
  for key in fixed['tiles']:
   k,i,j=keytuple(key)
   for di,dj in ((1,0),(0,1),(-1,0),(0,-1)):
    other=f'{k}/{i+di}/{j+dj}'
    if other not in updated['tiles']:continue
    for p in planes:
     a,b=image(key,p),image(other,p)
     if di==1:a,b=a[:,-8:],b[:,:8]
     elif di==-1:a,b=a[:,:8],b[:,-8:]
     elif dj==1:a,b=a[-8:],b[:8]
     else:a,b=a[:8],b[-8:]
     assert np.array_equal(a,b),(key,other,p);seams+=a.shape[0]*a.shape[1]
  updated['revision']=sha(json.dumps(updated['tiles'],sort_keys=True).encode());atomic(out/'manifest.json',json.dumps(updated,sort_keys=True).encode())
  return dict(baseRevision=m['revision'],revision=updated['revision'],newTiles=len(keys),newFiles=count,newBytes=total,changedExisting=changed_existing,coreChanges=0,rgbaPixelsVerified=pixels,overlapPixels=seams,overlapChanged=0,repair=repair,bakeSeconds=round(bake,3),totalSeconds=round(time.perf_counter()-t,3))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('base',type=Path);p.add_argument('request',type=Path);p.add_argument('out',type=Path);p.add_argument('source',type=Path);p.add_argument('archive',type=Path);p.add_argument('--rendered',type=Path);a=p.parse_args();r=build(a.base,json.loads(a.request.read_text()),a.out,a.source,a.archive,a.rendered);atomic(a.out/'extension-receipt.json',json.dumps(r,indent=2).encode());print(json.dumps(r,indent=2))
