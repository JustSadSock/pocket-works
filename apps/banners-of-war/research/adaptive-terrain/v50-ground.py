#!/usr/bin/env python3
"""V50 offline V16 ground extraction and archived tile comparison."""
import argparse, hashlib, io, json, math, time, zipfile
from pathlib import Path
import numpy as np
from PIL import Image
sha=lambda data:hashlib.sha256(data).hexdigest()
def replace_once(s,a,b):
    if s.count(a)!=1: raise ValueError(f'Unexpected source marker: {a!r}, count={s.count(a)}')
    return s.replace(a,b,1)
def load(root,manifest,ground_transform=lambda source:source):
    art=root/'banners-approved-terrain-native/art.py'
    for n,d in manifest['referenceHashes'].items():
        assert sha((art.parent/'site/apps/banners-of-war/assets/alder-procedural'/f'alder-balanced-{n}.webp').read_bytes())==d,n
    ns={'__file__':str(art)};src,marker,_=art.read_text().partition('files=[]');assert marker
    exec(compile(src,str(art),'exec'),ns)
    old=' col=mix(col,tuple(round(v*.78) for v in wet),ss(.35,.94,ca)*.49*(1-bank))'
    new=' col=mix(col,tuple(round(v*.78) for v in wet),((ss(.35,.94,ca)*.36)+forest_edge_extent(s,X,Y,seed)*.16)*(1-bank))'
    source=ns['src']
    if source.count(old)==1 and source.count(new)==0: source=replace_once(source,old,new)
    elif source.count(new)!=1 or source.count(old): raise ValueError('Unexpected forest coverage expression')
    start=" d=ImageDraw.Draw(im,'RGBA')\n # World anchoring";end=' for x,y,r,g,salt in sorted(trees,key=lambda row:row[1]):'
    source=replace_once(source,start," if k<32:im=im.convert('RGB')\n d=ImageDraw.Draw(im,'RGBA')\n # World anchoring")
    source=replace_once(source,end," if k<32:\n  im=im.convert('RGBA');d=ImageDraw.Draw(im,'RGBA')\n"+end)
    def scope_for(code):
        scope={'__file__':ns['scope']['__file__'],'forest_edge_extent':ns['scope']['forest_edge_extent']}
        exec(compile(code,'v16-coverage','exec'),scope);scope['objects']=ns['scope']['objects'];original=scope['noise']
        def noise(x,y,m,seed):
            if not (np.isscalar(x) and np.isscalar(y)):return original(x,y,m,seed)
            x,y=float(x)/m,float(y)/m;i,j=math.floor(x),math.floor(y);u,v=x-i,y-j;u=u*u*(3-2*u);v=v*v*(3-2*v)
            def h(a,b):
                k=((a+95)*374761393+(b+181)*668265263+int(seed)*104729)&0xffffffff;k=((k^(k>>13))*1274126177)&0xffffffff
                return ((k^(k>>16))&0xffff)/65535.
            return (h(i,j)*(1-u)+h(i+1,j)*u)*(1-v)+(h(i,j+1)*(1-u)+h(i+1,j+1)*u)*v
        scope['noise']=noise
        return scope
    baseline=scope_for(source)
    modified=replace_once(source,end,' capture("ground",im.copy())\n'+end)
    houses=' for x,y,L,B,a,roof in houses:'
    modified=replace_once(modified,houses,' capture("afterCrowns",im.copy())\n'+houses)
    split=scope_for(modified)
    ground_only=scope_for(ground_transform(replace_once(source,end," return im.convert('RGB'),{}\n"+end)))
    kwargs=dict(variant=None,crofts=ns['plots'],crossing_style='ford',crown_style=ns['c'],edge_trees=ns['rural'],aged_path=True)
    return ns['s'],kwargs,baseline,split,ground_only

def main():
    p=argparse.ArgumentParser();p.add_argument('source',type=Path);p.add_argument('archive',type=Path);p.add_argument('out',type=Path);p.add_argument('--ground-only',action='store_true');p.add_argument('--fixture',choices=['forest','village','ford','edge']);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
    rows=[]
    with zipfile.ZipFile(a.archive) as z:
        prefix=next(n for n in z.namelist() if n.endswith('/manifest.json')).removesuffix('manifest.json');m=json.loads(z.read(prefix+'manifest.json'))
        for key,t in m['tiles'].items():
            data=z.read(prefix+t['file']);assert len(data)==t['bytes'] and sha(data)==t['sha256'],key
        s,kwargs,baseline,split,ground_only=load(a.source.resolve(),m)
        for name,x,y,k in [('forest',966,372,8),('village',212,277,8),('ford',591,188,16),('edge',0,0,4)]:
            if a.fixture and a.fixture!=name:continue
            span=512//k;meta=2 if k<=8 else 1;i,j=int(x//span),int(y//span);key=f'{k}/{i}/{j}'
            if key not in m['tiles']:
                key=min((v for v in m['tiles'] if v.startswith(f'{k}/')),key=lambda v:(m['tiles'][v]['x']+span/2-x)**2+(m['tiles'][v]['y']+span/2-y)**2);_,i,j=map(int,key.split('/'))
            bi,bj=i//meta*meta,j//meta*meta;bx,by=bi*span,bj*span;ex,ey=min(1200,(bi+meta)*span),min(900,(bj+meta)*span);ox,oy=max(0,bx-8),max(0,by-8);rx,ry=min(1200,ex+8),min(900,ey+8);box=[ox,oy,rx-ox,ry-oy];w,h=(rx-ox)*k,(ry-oy)*k
            if a.ground_only:
                t0=time.perf_counter();im=ground_only['render'](s,box,w,h,**kwargs)[0];ms=(time.perf_counter()-t0)*1000
                tile=m['tiles'][key];l,t=(tile['x']-ox)*k-4,(tile['y']-oy)*k-4;r,b=l+tile['w']*k+8,t+tile['h']*k+8
                arr=np.asarray(im);part=arr[max(0,t):min(b,arr.shape[0]),max(0,l):min(r,arr.shape[1])];part=np.pad(part,((max(0,-t),max(0,b-arr.shape[0])),(max(0,-l),max(0,r-arr.shape[1])),(0,0)),mode='edge')
                expected=np.asarray(Image.open(a.out/f'{name}-ground.png').convert('RGB'));assert np.array_equal(part,expected),name
                row=dict(name=name,key=key,groundOnlyExact=True,groundSHA=sha(part.tobytes()),groundMs=round(ms,2));print(json.dumps(row),flush=True);(a.out/f'{name}-ground-receipt.json').write_text(json.dumps(row,indent=2)+'\n');continue
            cap={};split['capture']=lambda n,im:cap.__setitem__(n,im)
            t0=time.perf_counter();original=baseline['render'](s,box,w,h,**kwargs)[0];ms=(time.perf_counter()-t0)*1000
            actual=split['render'](s,box,w,h,**kwargs)[0];assert original.tobytes()==actual.tobytes(),name
            tile=m['tiles'][key];l,t=(tile['x']-ox)*k-4,(tile['y']-oy)*k-4;r,b=l+tile['w']*k+8,t+tile['h']*k+8
            def crop(im):
                arr=np.asarray(im.convert('RGB'));part=arr[max(0,t):min(b,arr.shape[0]),max(0,l):min(r,arr.shape[1])];return np.pad(part,((max(0,-t),max(0,b-arr.shape[0])),(max(0,l*-1),max(0,r-arr.shape[1])),(0,0)),mode='edge')
            full=crop(original);ground=crop(cap['ground']);crowns=crop(cap['afterCrowns']);ref=z.read(prefix+tile['file']);bio=io.BytesIO();Image.fromarray(full).save(bio,format='WEBP',quality=94,method=4);enc=bio.getvalue();decoded=np.asarray(Image.open(io.BytesIO(ref)).convert('RGB'));ours=np.asarray(Image.open(io.BytesIO(enc)).convert('RGB'));d=np.abs(decoded.astype('int16')-ours.astype('int16'))
            Image.fromarray(ground).save(a.out/f'{name}-ground.png');Image.fromarray(full).save(a.out/f'{name}-full.png');Image.fromarray(crowns).save(a.out/f'{name}-after-crowns.png')
            row=dict(name=name,key=key,scale=k,box=box,fullBytesExact=enc==ref,decodedExact=bool(np.array_equal(decoded,ours)),decodedMAE=float(d.mean()),decodedMax=int(d.max()),instrumentationExact=True,groundSHA=sha(ground.tobytes()),changedByCrowns=int(np.any(ground!=crowns,axis=2).sum()),changedByBuildings=int(np.any(crowns!=full,axis=2).sum()),renderMs=round(ms,2));rows.append(row);print(json.dumps(row),flush=True)
            (a.out/f'{name}-receipt.json').write_text(json.dumps(row,indent=2)+'\n')
    if not a.ground_only:(a.out/'receipt.json').write_text(json.dumps({'archiveTilesVerified':len(m['tiles']),'fixtures':rows},indent=2)+'\n')
if __name__=='__main__': main()
