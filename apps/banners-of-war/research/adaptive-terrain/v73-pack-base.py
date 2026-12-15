#!/usr/bin/env python3
"""Create a complete 2x static layered base from independently qualified raw pixels."""
import argparse, hashlib, io, json
from pathlib import Path
from PIL import Image
sha=lambda b:hashlib.sha256(b).hexdigest()
planes=('ground','foliage','buildings')
p=argparse.ArgumentParser();p.add_argument('raw',type=Path);p.add_argument('out',type=Path);a=p.parse_args()
a.out.mkdir(parents=True,exist_ok=True);refs=json.loads((a.raw/'references.json').read_text());assert {c['key'] for c in refs}=={f'2/{i}/{j}' for i in range(5) for j in range(4)}
tiles={};total=0;decoded_pixels=0;files=0;images={}
for c in refs:
 key=c['key'];width,height=c['width'],c['height'];_,i,j=map(int,key.split('/'));assert (width,height)==(min(512,2400-i*512)+8,min(512,1800-j*512)+8);row={}
 for plane in planes:
  raw=(a.raw/(key.replace('/','-')+'-'+plane+'.rgba')).read_bytes();assert len(raw)==width*height*4 and sha(raw)==c[plane],(key,plane);im=Image.frombytes('RGBA',(width,height),raw);images[key,plane]=im
  present=im.getchannel('A').getextrema()[1]!=0;assert present==c['presence'][plane],(key,plane)
  if not present:assert not any(raw);row[plane]=None;continue
  if plane=='ground':assert im.getchannel('A').getextrema()==(255,255)
  buf=io.BytesIO();im.save(buf,format='WEBP',lossless=True,exact=True,method=4);webp=buf.getvalue();buf=io.BytesIO();im.save(buf,format='PNG');png=buf.getvalue()
  data,ext=min(((webp,'webp'),(png,'png')),key=lambda t:len(t[0]));assert Image.open(io.BytesIO(data)).convert('RGBA').tobytes()==raw,(key,plane)
  file=key.replace('/','-')+'-'+plane+'.'+ext;(a.out/file).write_bytes(data);row[plane]=dict(file=file,bytes=len(data),sha256=sha(data));total+=len(data);decoded_pixels+=width*height;files+=1
 tiles[key]=row
pairs=0;seam_pixels=0
for key in tiles:
 k,i,j=map(int,key.split('/'))
 for di,dj in ((1,0),(0,1)):
  other=f'{k}/{i+di}/{j+dj}'
  if other not in tiles:continue
  for plane in planes:
   x,y=images[key,plane],images[other,plane]
   if di:u,v=x.crop((x.width-8,0,x.width,x.height)),y.crop((0,0,8,y.height))
   else:u,v=x.crop((0,x.height-8,x.width,x.height)),y.crop((0,0,y.width,8))
   assert u.size==v.size and u.tobytes()==v.tobytes(),(key,other,plane);seam_pixels+=u.width*u.height
  pairs+=1
revision=sha(json.dumps(tiles,sort_keys=True,separators=(',',':')).encode());manifest=dict(revision=revision,seed='alder-season-15',signature='dab1f9e22e75aedd390b1e7d3f8abca6b7160defe32b5e92bb1ddcb777edb13b',width=1200,height=900,core=512,gutter=4,tiles=tiles)
(a.out/'manifest.json').write_text(json.dumps(manifest,sort_keys=True,separators=(',',':'))+'\n')
receipt=dict(revision=revision,tiles=len(tiles),files=files,textureBytes=total,decodedPixels=decoded_pixels,neighborPairs=pairs,seamPixels=seam_pixels,changedPixels=0)
(a.out/'receipt.json').write_text(json.dumps(receipt,indent=2)+'\n');print('V72 PACK '+json.dumps(receipt))
