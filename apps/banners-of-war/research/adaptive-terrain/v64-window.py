"""Calculate only material pixels needed by the output metatile.
Preserve full original sampling lattice, render origin and drawing extent.
One extra sample supports the central-difference gradient.
"""
def transform(source):
    a=' X,Y=np.meshgrid(x0+(np.arange(w)+.5)*ww/w,y0+(np.arange(h)+.5)*hh/h)'
    b=" im=Image.fromarray(np.uint8(np.clip(col,0,255)),'RGB').convert('RGBA')"
    assert source.count(a)==source.count(b)==1
    source=source.replace(a,''' roi=globals().get('material_roi')
 if roi is None:rx0,ry0,rx1,ry1=0,0,w,h
 else:
  l,t,r,b=roi
  assert all(isinstance(v,int) for v in roi) and 0<=l<r<=w and 0<=t<b<=h
  rx0,ry0,rx1,ry1=max(0,l-1),max(0,t-1),min(w,r+1),min(h,b+1)
 X,Y=np.meshgrid(x0+(np.arange(w)[rx0:rx1]+.5)*ww/w,y0+(np.arange(h)[ry0:ry1]+.5)*hh/h)''',1)
    return source.replace(b,''' material=Image.fromarray(np.uint8(np.clip(col,0,255)),'RGB').convert('RGBA')
 if rx0==0 and ry0==0 and rx1==w and ry1==h:im=material
 else:
  im=Image.new('RGBA',(w,h),(0,0,0,255));im.paste(material,(rx0,ry0))''',1)

def roi_for_metatile(bx,by,ex,ey,ox,oy,w,h,k):
    roi=(max(0,(bx-ox)*k-4),max(0,(by-oy)*k-4),min(w,(ex-ox)*k+4),min(h,(ey-oy)*k+4))
    l,t,r,b=roi
    assert all(isinstance(v,int) for v in roi) and 0<=l<r<=w and 0<=t<b<=h
    return roi
