#!/usr/bin/env python3
"""Reproduce original V16 RGB-before-drawing references from the archived source."""
import argparse,hashlib,importlib.util,json,time,zipfile,zlib
from pathlib import Path
import numpy as np
from scipy.ndimage import spline_filter
from PIL import Image
here=Path(__file__).resolve().parent
def transform(source):
    marker=" im=Image.fromarray(np.uint8(np.clip(col,0,255)),'RGB').convert('RGBA')"
    assert source.count(marker)==1
    return source.replace(marker," return np.uint8(np.clip(col,0,255))",1)
def main():
    p=argparse.ArgumentParser();p.add_argument('source',type=Path);p.add_argument('archive',type=Path);p.add_argument('out',type=Path);a=p.parse_args()
    a.out.mkdir(parents=True,exist_ok=True)
    spec=importlib.util.spec_from_file_location('ground',here/'v50-ground.py');mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
    with zipfile.ZipFile(a.archive) as z:
        manifest=json.loads(z.read(next(n for n in z.namelist() if n.endswith('/manifest.json'))))
    s,kwargs,baseline,_,material=mod.load(a.source.resolve(),manifest,ground_transform=transform)
    rows,cols=s['rows'],s['cols'];road=baseline['road_geometry'](s)
    coeff={k:spline_filter(np.pad(np.array(s[k],dtype=np.float64).reshape(rows,cols),12,mode='edge'),order=3,mode='nearest').ravel().tolist() for k in ('height','moisture','canopy')}
    scene={k:s[k] for k in ('rows','cols','cell','channel','canopy')}
    scene.update(coefficients=coeff,road=road.tolist(),seed=zlib.crc32(s['seed'].encode()),crofts=kwargs['crofts'])
    (a.out/'scene.json').write_text(json.dumps(scene,separators=(',',':')))
    cases=[('forest32',952,360,32,32,1024,1024,[251,251,773,773]),('village16',184,248,48,48,768,768,[123,123,645,645]),('edge128',0,0,12,12,1536,1536,[0,0,517,517]),('south32',1176,888,24,12,768,384,[251,251,768,384]),('ford32',576,176,32,32,1024,1024,[251,251,773,773])]
    grids=[]
    for name,x0,y0,ww,hh,w,h,roi in cases:
        t=time.perf_counter();l,top,r,b=roi
        rgb=np.ascontiguousarray(material['render'](s,[x0,y0,ww,hh],w,h,**kwargs)[top:b,l:r])
        assert rgb.shape==(b-top,r-l,3) and rgb.dtype==np.uint8
        rgb.tofile(a.out/(name+'.rgb'));Image.fromarray(rgb).save(a.out/(name+'-reference.png'))
        grid=dict(x0=x0,y0=y0,ww=ww,hh=hh,w=w,h=h,roi=roi)
        grids.append(dict(name=name,grid=grid,sha256=hashlib.sha256(rgb.tobytes()).hexdigest(),pixels=rgb.shape[0]*rgb.shape[1]))
        print(name,grids[-1]['sha256'],round(time.perf_counter()-t,3),flush=True)
    (a.out/'grids.json').write_text(json.dumps(grids,indent=2))
if __name__=='__main__':main()
