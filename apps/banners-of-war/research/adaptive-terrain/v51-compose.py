#!/usr/bin/env python3
"""V51: independent crown and house planes over V16 ground."""
import argparse, importlib.util, io, json, zipfile, zlib
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
spec=importlib.util.spec_from_file_location('v50',Path(__file__).with_name('v50-ground.py'))
v50=importlib.util.module_from_spec(spec);spec.loader.exec_module(v50)
def metrics(a,b):
    d=np.abs(np.asarray(a.convert('RGB'),dtype=np.int16)-np.asarray(b.convert('RGB'),dtype=np.int16))
    return dict(pixels=int(np.any(d,axis=2).sum()),mae=float(d.mean()),max=int(d.max()),above2=int(np.any(d>2,axis=2).sum()))
def main():
    p=argparse.ArgumentParser();p.add_argument('source',type=Path);p.add_argument('archive',type=Path);p.add_argument('out',type=Path);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
    with zipfile.ZipFile(a.archive) as z:
        prefix=next(n for n in z.namelist() if n.endswith('/manifest.json')).removesuffix('manifest.json');m=json.loads(z.read(prefix+'manifest.json'))
        for key,t in m['tiles'].items():
            data=z.read(prefix+t['file']);assert len(data)==t['bytes'] and v50.sha(data)==t['sha256'],key
        s,kwargs,base,_,ground=v50.load(a.source.resolve(),m)
        trees,houses,_=base['objects'](s,base['road_geometry'](s));trees=sorted([*trees,*kwargs['edge_trees']],key=lambda o:o[1]);assert len(trees)==5240 and len(houses)==14
        for name,key in [('forest','8/15/5'),('village','8/3/4'),('ford','16/19/6'),('edge','4/0/0')]:
            tile=m['tiles'][key];k,i,j=map(int,key.split('/'));span=512//k;meta=2 if k<=8 else 1;bx,by=i//meta*meta*span,j//meta*meta*span;ex,ey=min(1200,bx+meta*span),min(900,by+meta*span);ox,oy=max(0,bx-8),max(0,by-8);rx,ry=min(1200,ex+8),min(900,ey+8);box=[ox,oy,rx-ox,ry-oy];w,h=(rx-ox)*k,(ry-oy)*k
            def crop(im):
                l,t=(tile['x']-ox)*k-4,(tile['y']-oy)*k-4;r,b=l+tile['w']*k+8,t+tile['h']*k+8;arr=np.asarray(im);part=arr[max(0,t):min(b,h),max(0,l):min(r,w)];return Image.fromarray(np.pad(part,((max(0,-t),max(0,b-h)),(max(0,-l),max(0,r-w)),(0,0)),mode='edge'))
            point=lambda x,y:((x-ox)*k,(y-oy)*k)
            inside=lambda x,y:ox-8<=x<=rx+8 and oy-8<=y<=ry+8
            g=ground['render'](s,box,w,h,**kwargs)[0].convert('RGBA');ordered=g.copy();foliage=Image.new('RGBA',g.size);buildings=Image.new('RGBA',g.size);d=ImageDraw.Draw(buildings)
            for x,y,r,grade,salt in trees:
                if not inside(x,y):continue
                cx,cy=point(x,y);style=kwargs['crown_style'].get((x,y),'A')
                base['tree'](ordered,cx,cy,r*k,grade,salt,style);base['tree'](foliage,cx,cy,r*k,grade,salt,style)
            for x,y,L,B,angle,roof in houses:
                if inside(x,y):base['house'](d,point,x,y,L,B,angle,roof,k,zlib.crc32(s['seed'].encode()))
            assert set(np.unique(np.asarray(buildings)[...,3])).issubset({0,255})
            exact=Image.alpha_composite(ordered,buildings);flat=Image.alpha_composite(Image.alpha_composite(g,foliage),buildings)
            actor=Image.new('RGBA',g.size);ImageDraw.Draw(actor).rectangle((w//4,h//4,3*w//4,3*h//4),fill=(38,79,137,220))
            actor_scene=Image.alpha_composite(Image.alpha_composite(Image.alpha_composite(g,actor),foliage),buildings)
            original=crop(base['render'](s,box,w,h,**kwargs)[0]);exact=crop(exact.convert('RGB'));flat=crop(flat.convert('RGB'))
            err=metrics(exact,original);delta=metrics(flat,original);assert err['max']==0,(name,err)
            buf=io.BytesIO();exact.save(buf,format='WEBP',quality=94,method=4);assert buf.getvalue()==z.read(prefix+tile['file']),name
            for label,im in [('ground',g),('foliage',foliage),('buildings',buildings),('actor-scene',actor_scene)]:crop(im).save(a.out/f'{name}-{label}.png')
            flat.save(a.out/f'{name}-flat.png');exact.save(a.out/f'{name}-exact.png')
            row=dict(name=name,key=key,scale=k,ordered=err,flattened=delta,archiveBytesExact=True,foliagePixels=int(np.count_nonzero(np.asarray(crop(foliage))[...,3])),buildingPixels=int(np.count_nonzero(np.asarray(crop(buildings))[...,3])))
            (a.out/f'{name}.json').write_text(json.dumps(row,indent=2)+'\n');print(json.dumps(row),flush=True)
if __name__=='__main__':main()
