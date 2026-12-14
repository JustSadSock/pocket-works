"""Offline only. Unpack the four recovered archives into sibling directories.
World-aligned tiles with a retained four-pixel gutter, baked by exact approved artist.
"""
from pathlib import Path
import argparse, hashlib, json, math, time
import numpy as np
from PIL import Image
W,H=1200,900
SIGNATURE='dab1f9e22e75aedd390b1e7d3f8abca6b7160defe32b5e92bb1ddcb777edb13b'
EXPECTED={'overview':'8d5f065634cfec005308597232131928d8f5750ddb808a467d704085dedd337e','village':'4f7da066d1a2027e78513fb96dcb9421da06c65cc18f507578ac86d17e518129','ford':'be86d15fe3ba7506386539db57a9c86a08b0ac14880b56af005a9656278ee06c','waterline':'e921d743b70455701580924347074201e21ef1388a3cf1a02ad9cd632c642d71'}
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def main():
 p=argparse.ArgumentParser();p.add_argument('source',type=Path);p.add_argument('out',type=Path);p.add_argument('--levels',type=int,nargs='+',default=[4,8,16]);p.add_argument('--core',type=int,choices=[512,1024],default=512);p.add_argument('--meta',type=int,choices=[1,2],default=2);p.add_argument('--halo',type=int,default=8);p.add_argument('--quality',type=int,default=94);p.add_argument('--micro-style',choices=['original','coverage'],default='original');p.add_argument('--fast-noise',action='store_true');p.add_argument('--region',type=float,nargs=4);p.add_argument('--full',action='store_true');a=p.parse_args()
 if bool(a.region)==a.full:p.error('choose exactly one of --region x y w h or --full')
 if any(k not in [2,4,8,16,32] for k in a.levels) or a.halo<4 or not 1<=a.quality<=100:p.error('unsupported levels/halo/quality')
 x,y,w,h=a.region or [0,0,W,H]
 if not (0<=x<x+w<=W and 0<=y<y+h<=H):p.error('region outside world')
 art=a.source.resolve()/'banners-approved-terrain-native/art.py';refs=art.parent/'site/apps/banners-of-war/assets/alder-procedural'
 for name,digest in EXPECTED.items():
  if sha(refs/f'alder-balanced-{name}.webp')!=digest:raise ValueError('reference mismatch '+name)
 ns={'__file__':str(art)};src,marker,_=art.read_text().partition('files=[]');assert marker
 exec(compile(src,str(art),'exec'),ns)
 if a.micro_style=='coverage':
  # Keep archived art.py untouched. Correct just the low-LOD brush layer.
  source=ns['src'];old=" col=mix(col,tuple(round(v*.78) for v in wet),ss(.35,.94,ca)*.49*(1-bank))";new=" col=mix(col,tuple(round(v*.78) for v in wet),((ss(.35,.94,ca)*.36)+forest_edge_extent(s,X,Y,seed)*.16)*(1-bank))"
  start=" d=ImageDraw.Draw(im,'RGBA')\n # World anchoring";end=" for x,y,r,g,salt in sorted(trees,key=lambda row:row[1]):"
  assert all(source.count(x)==1 for x in (old,start,end))
  source=source.replace(old,new).replace(start," if k<32:im=im.convert('RGB')\n d=ImageDraw.Draw(im,'RGBA')\n # World anchoring").replace(end," if k<32:\n  im=im.convert('RGBA');d=ImageDraw.Draw(im,'RGBA')\n"+end)
  scope={'__file__':ns['scope']['__file__'],'forest_edge_extent':ns['scope']['forest_edge_extent']}
  exec(compile(source,'alpha-correct-low-lod','exec'),scope);scope['objects']=ns['scope']['objects'];ns['scope']=scope
 if a.fast_noise:
  from fast_noise import accelerate
  accelerate(ns['scope'])
 kwargs=dict(variant=None,crofts=ns['plots'],crossing_style='ford',crown_style=ns['c'],edge_trees=ns['rural'],aged_path=True)
 a.out.mkdir(parents=True,exist_ok=True)
 manifest=dict(version=1,seed='alder-season-15',signature=SIGNATURE,width=W,height=H,core=a.core,gutter=4,codec='webp',quality=a.quality,microStyle=a.micro_style,fastNoise=a.fast_noise,region=[x,y,w,h],levels=sorted(set(a.levels)),referenceHashes=EXPECTED,tiles={})
 for k in manifest['levels']:
  span=a.core//k; ix0,iy0=int(x//span),int(y//span);ix1,iy1=math.ceil((x+w)/span),math.ceil((y+h)/span)
  for j in range(iy0,iy1,a.meta):
   for i in range(ix0,ix1,a.meta):
    bx,by=i*span,j*span;ex=min(W,min(i+a.meta,ix1)*span);ey=min(H,min(j+a.meta,iy1)*span)
    ox,oy=max(0,bx-a.halo),max(0,by-a.halo);rx,ry=min(W,ex+a.halo),min(H,ey+a.halo);box=[ox,oy,rx-ox,ry-oy]
    start=time.perf_counter();im=ns['scope']['render'](ns['s'],box,(rx-ox)*k,(ry-oy)*k,**kwargs)[0].convert('RGB');arr=np.asarray(im)
    for tj in range(j,min(j+a.meta,iy1)):
     for ti in range(i,min(i+a.meta,ix1)):
      tx,ty=ti*span,tj*span;tw,th=min(span,W-tx),min(span,H-ty);g=4
      l,t=(tx-ox)*k-g,(ty-oy)*k-g;r,b=l+tw*k+2*g,t+th*k+2*g
      part=arr[max(0,t):min(b,arr.shape[0]),max(0,l):min(r,arr.shape[1])]
      part=np.pad(part,((max(0,-t),max(0,b-arr.shape[0])),(max(0,-l),max(0,r-arr.shape[1])),(0,0)),mode='edge')
      assert part.shape==(th*k+8,tw*k+8,3)
      name=f'{k}-{ti}-{tj}.webp';file=a.out/name;Image.fromarray(part).save(file,quality=a.quality,method=4)
      manifest['tiles'][f'{k}/{ti}/{tj}']=dict(file=name,x=tx,y=ty,w=tw,h=th,bytes=file.stat().st_size,sha256=sha(file))
    print(f'LOD{k} metatile {i},{j}: {time.perf_counter()-start:.2f}s',flush=True)
 tmp=a.out/'manifest.json.tmp';tmp.write_text(json.dumps(manifest,separators=(',',':')));tmp.replace(a.out/'manifest.json')
if __name__=='__main__':main()
