#!/usr/bin/env python3
"""Export cubic coefficients once; compare geometry with original SciPy methods."""
import argparse,importlib.util,json,time,zipfile
from pathlib import Path
import numpy as np
from scipy.ndimage import spline_filter,map_coordinates
from scipy.spatial import cKDTree

def export(s,road,out,cases):
    rows,cols,cell=s['rows'],s['cols'],s['cell'];out.mkdir(parents=True,exist_ok=True)
    coeff={k:spline_filter(np.pad(np.array(s[k],dtype=np.float64).reshape(rows,cols),12,mode='edge'),order=3,mode='nearest').ravel().tolist() for k in ('height','moisture','canopy')}
    scene={k:s[k] for k in ('rows','cols','cell','channel','canopy')};scene.update(coefficients=coeff,road=np.asarray(road).tolist())
    (out/'scene.json').write_text(json.dumps(scene,separators=(',',':')))
    for case in cases:
        grid=case['grid'];x0,y0,ww,hh,w,h,roi=(grid[k] for k in ('x0','y0','ww','hh','w','h','roi'));l,t,r,b=roi
        X,Y=np.meshgrid(x0+(np.arange(w)[l:r]+.5)*ww/w,y0+(np.arange(h)[t:b]+.5)*hh/h)
        start=time.perf_counter()
        a={k:map_coordinates(np.array(s[k],dtype=np.float64).reshape(rows,cols),[Y/cell,X/cell],order=3,mode='nearest') for k in ('height','moisture','canopy')}
        a['canopy']=np.clip(a['canopy'],0,1)
        a['canopyLinear']=map_coordinates(np.array(s['canopy'],dtype=np.float64).reshape(rows,cols),[Y/cell,X/cell],order=1,mode='nearest')
        a['river']=np.interp(Y,np.arange(rows)*cell,s['channel'])
        a['roadDistance']=cKDTree(road).query(np.column_stack([X.ravel(),Y.ravel()]))[0].reshape(X.shape)
        np.stack(list(a.values())).astype('<f8').tofile(out/(case['name']+'.bin'))
        print(case['name'],'SciPy geometry ms',round((time.perf_counter()-start)*1000,2),flush=True)
    (out/'grids.json').write_text(json.dumps(cases))
def case(name,x0,y0,ww,hh,w,h,roi):
    return dict(name=name,grid=dict(x0=x0,y0=y0,ww=ww,hh=hh,w=w,h=h,roi=roi))
def main():
    p=argparse.ArgumentParser();p.add_argument('out',type=Path);p.add_argument('--source',type=Path);p.add_argument('--archive',type=Path);a=p.parse_args()
    if a.source:
        assert a.archive
        spec=importlib.util.spec_from_file_location('ground',Path(__file__).with_name('v50-ground.py'));ground=importlib.util.module_from_spec(spec);spec.loader.exec_module(ground)
        with zipfile.ZipFile(a.archive) as z:
            m=json.loads(z.read(next(n for n in z.namelist() if n.endswith('/manifest.json'))))
        s,_,baseline,_,_=ground.load(a.source.resolve(),m);road=baseline['road_geometry'](s)
        cases=[case('forest32',952,360,32,32,1024,1024,[251,251,773,773]),case('village16',184,248,48,48,768,768,[123,123,645,645]),case('edge128',0,0,12,12,1536,1536,[0,0,517,517]),case('south32',1176,888,24,12,768,384,[251,251,768,384]),case('boundary',-20,-20,1240,940,620,470,[0,0,620,470])]
    else:
        rows,cols,cell=13,17,20
        y,x=np.indices((rows,cols),dtype=np.float64)
        rng=np.random.default_rng(672)
        s=dict(rows=rows,cols=cols,cell=cell,height=(20+5*np.sin(x/4)+y*.8+rng.random(x.shape)).ravel().tolist(),moisture=rng.random(x.shape).ravel().tolist(),canopy=np.clip(np.sin(x/4)*np.cos(y/4)+.4,0,1).ravel().tolist(),channel=(140+25*np.sin(np.arange(rows)/3)).tolist())
        u=np.linspace(0,1,281);road=np.column_stack((u*320,120+70*np.sin(u*5)))
        road=np.vstack((road,[[160,40],[160,180],[160,180],[0,0],[320,240]]))
        cases=[case('interior',96,64,32,32,1024,1024,[251,251,773,773]),case('edge128',0,0,12,12,1536,1536,[0,0,517,517]),case('boundary',-20,-20,360,280,240,190,[0,0,240,190])]
    export(s,road,a.out,cases)
if __name__=='__main__':main()
