"""Regression for the exact output-window transformation."""
import importlib.util
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
spec=importlib.util.spec_from_file_location('window',Path(__file__).with_name('v64-window.py'));win=importlib.util.module_from_spec(spec);spec.loader.exec_module(win)
source="""def render(box,w,h):
 x0,y0,ww,hh=box;k=w/ww
 X,Y=np.meshgrid(x0+(np.arange(w)+.5)*ww/w,y0+(np.arange(h)+.5)*hh/h)
 height=np.cos(X*.1)+np.sin(Y*.15)
 gy,gx=np.gradient(height,hh/h,ww/w)
 col=np.stack((110+45*gx+15*np.cos(X*.81+Y),100+35*gy+15*np.sin(Y*.4),90+20*height),axis=-1)
 im=Image.fromarray(np.uint8(np.clip(col,0,255)),'RGB').convert('RGBA')
 sh=Image.new('RGBA',im.size);d=ImageDraw.Draw(sh)
 d.ellipse((w*.21,h*.23,w*.73,h*.8),fill=(32,46,30,100))
 im=Image.alpha_composite(im,sh.filter(ImageFilter.GaussianBlur(1.45)))
 d=ImageDraw.Draw(im,'RGBA');d.line((0,0,w-1,h-1),fill=(100,110,80,128),width=1)
 return np.asarray(im)
"""
a={'np':np,'Image':Image,'ImageDraw':ImageDraw,'ImageFilter':ImageFilter};b=a.copy()
exec(source,a);exec(win.transform(source),b)
cases=0;pixels=0
for k in (2,4,8,16,32,64,128):
    w,h=800,600;box=(960,350,w/k,h/k)
    ref=a['render'](box,w,h)
    for roi in ((140,40,660,560),(0,0,520,520),(280,80,800,600),(0,0,800,600)):
        b['material_roi']=roi;l,t,r,z=roi
        v=b['render'](box,w,h)
        assert v.shape==ref.shape
        assert np.array_equal(ref[t:z,l:r],v[t:z,l:r]),(k,roi)
        cases+=1;pixels+=(r-l)*(z-t)
    b['material_roi']=None;assert np.array_equal(ref,b['render'](box,w,h))
assert win.roi_for_metatile(960,368,976,384,952,360,1024,1024,32)==(252,252,772,772)
assert win.roi_for_metatile(0,0,4,4,0,0,1536,1536,128)==(0,0,516,516)
assert win.roi_for_metatile(1184,896,1200,900,1176,888,768,384,32)==(252,252,768,384)
b['material_roi']=(-1,0,800,600)
try:b['render']((0,0,100,100),800,600);raise RuntimeError('invalid window accepted')
except AssertionError:pass
print(f'V64 PASS: {cases} exact material/drawing windows, {pixels} pixels, edge gradients and invalid ROI')
