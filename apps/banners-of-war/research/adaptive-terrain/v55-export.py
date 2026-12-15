#!/usr/bin/env python3
"""Export bounded lossless layered V16 tiles with independent alpha planes."""
import argparse, importlib.util, json, zipfile, zlib, os
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
spec=importlib.util.spec_from_file_location('v50',Path(__file__).with_name('v50-ground.py'))
v50=importlib.util.module_from_spec(spec);spec.loader.exec_module(v50)
def main():
    p=argparse.ArgumentParser();p.add_argument('source',type=Path);p.add_argument('archive',type=Path);p.add_argument('out',type=Path);p.add_argument('--keys',nargs='+',required=True);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
    with zipfile.ZipFile(a.archive) as z:
        prefix=next(n for n in z.namelist() if n.endswith('/manifest.json')).removesuffix('manifest.json');raw=z.read(prefix+'manifest.json');m=json.loads(raw)
        for key,t in m['tiles'].items():
            data=z.read(prefix+t['file']);assert len(data)==t['bytes'] and v50.sha(data)==t['sha256'],key
        window=None
        if os.environ.get('BANNERS_WINDOWED_MATERIAL')=='1':
            spec=importlib.util.spec_from_file_location('v64_window',Path(__file__).with_name('v64-window.py'))
            window=importlib.util.module_from_spec(spec);spec.loader.exec_module(window)
        options={'ground_transform':window.transform} if window else {}
        s,kwargs,base,_,ground=v50.load(a.source.resolve(),m,**options)
    if os.environ.get('BANNERS_FAST_NOISE')=='1':
        spec=importlib.util.spec_from_file_location('v62_noise',Path(__file__).with_name('v62-noise.py'))
        fast=importlib.util.module_from_spec(spec);spec.loader.exec_module(fast)
        fast.install(ground)

    trees,houses,_=base['objects'](s,base['road_geometry'](s));trees=sorted([*trees,*kwargs['edge_trees']],key=lambda o:o[1]);assert len(trees)==5240 and len(houses)==14
    tiles={};cached=None
    for key in sorted(set(a.keys),key=lambda key:(int(key.split('/')[0]),int(key.split('/')[2])//(2 if int(key.split('/')[0])<=8 else 1),int(key.split('/')[1])//(2 if int(key.split('/')[0])<=8 else 1),key)):
        k,i,j=map(int,key.split('/'));assert k in (2,4,8,16,32,64,128) and i>=0 and j>=0 and key==f'{k}/{i}/{j}'
        span=512//k;assert i*span<1200 and j*span<900
        tile=dict(x=i*span,y=j*span,w=min(span,1200-i*span),h=min(span,900-j*span))
        meta=2 if k<=8 else 1;bx,by=i//meta*meta*span,j//meta*meta*span;ex,ey=min(1200,bx+meta*span),min(900,by+meta*span);ox,oy=max(0,bx-8),max(0,by-8);rx,ry=min(1200,ex+8),min(900,ey+8);box=[ox,oy,rx-ox,ry-oy];w,h=(rx-ox)*k,(ry-oy)*k
        def crop(im):
            l,t=(tile['x']-ox)*k-4,(tile['y']-oy)*k-4;r,b=l+tile['w']*k+8,t+tile['h']*k+8;arr=np.asarray(im);part=arr[max(0,t):min(b,h),max(0,l):min(r,w)];return Image.fromarray(np.pad(part,((max(0,-t),max(0,b-h)),(max(0,-l),max(0,r-w)),(0,0)),mode='edge'))
        point=lambda x,y:((x-ox)*k,(y-oy)*k)
        inside=lambda x,y:ox-8<=x<=rx+8 and oy-8<=y<=ry+8
        group=(k,ox,oy,rx,ry)
        if cached!=group:
            if window:ground['material_roi']=window.roi_for_metatile(bx,by,ex,ey,ox,oy,w,h,k)
            g=ground['render'](s,box,w,h,**kwargs)[0].convert('RGBA');foliage=Image.new('RGBA',g.size);buildings=Image.new('RGBA',g.size);d=ImageDraw.Draw(buildings)
            for x,y,r,grade,salt in trees:
                if inside(x,y):base['tree'](foliage,*point(x,y),r*k,grade,salt,kwargs['crown_style'].get((x,y),'A'))
            for x,y,L,B,angle,roof in houses:
                if inside(x,y):base['house'](d,point,x,y,L,B,angle,roof,k,zlib.crc32(s['seed'].encode()))
            cached=group
        record={}
        for label,im in [('ground',g),('foliage',foliage),('buildings',buildings)]:
            part=crop(im);arr=np.asarray(part);assert arr.shape==(tile['h']*k+8,tile['w']*k+8,4)
            if label!='ground' and not arr[...,3].any():record[label]=None;continue
            file=f"{key.replace('/','-')}-{label}.png";part.save(a.out/file);data=(a.out/file).read_bytes();record[label]=dict(file=file,bytes=len(data),sha256=v50.sha(data))
        tiles[key]=record;print(key,flush=True)
    revision=v50.sha(json.dumps({'source':v50.sha(raw),'tiles':tiles},sort_keys=True).encode())
    manifest=dict(revision=revision,seed=m["seed"],signature=m["signature"],width=1200,height=900,core=512,gutter=4,tiles=tiles)
    (a.out/'manifest.json.tmp').write_text(json.dumps(manifest,sort_keys=True));(a.out/'manifest.json.tmp').replace(a.out/'manifest.json')
if __name__=='__main__':main()
