from PIL import Image,ImageDraw,ImageFilter
import json,random,hashlib
from pathlib import Path
r=random.Random(70);rows=[]
# A single colored shape over deterministic background checks rounding and double blending.
for i in range(320):
 w,h=37,33;mode='RGB' if i%2==0 else 'RGBA';kind='ellipse' if i%4<2 else 'polygon';fill=(112,43,211,107)
 if kind=='ellipse':
  x,y=r.randint(-12,35),r.randint(-12,31);pts=[[x,y],[x+r.randint(0,32),y+r.randint(0,32)]]
 else:
  x,y=r.randint(-12,35),r.randint(-12,31);pts=[[x+r.randint(-12,12),y+r.randint(-12,12)] for _ in range(r.randint(3,8))]
 im=Image.new(mode,(w,h),(51,108,73) if mode=='RGB' else (51,108,73,255));getattr(ImageDraw.Draw(im,'RGBA'),kind)([tuple(p) for p in pts],fill=fill)
 rows.append(dict(w=w,h=h,blend=mode=='RGB',kind=kind,pts=pts,fill=fill,sha=hashlib.sha256(im.convert('RGB').tobytes()).hexdigest()))
blur=[]
for w,h in [(1,1),(1,5),(5,1),(7,8),(32,29),(64,64)]:
 for sigma in [.5,.68,1.02,1.36,1.45]:
  raw=bytes((i*71+19)%256 for i in range(w*h*4));b=Image.frombytes('RGBA',(w,h),raw).filter(ImageFilter.GaussianBlur(sigma));blur.append(dict(w=w,h=h,sigma=sigma,sha=hashlib.sha256(b.tobytes()).hexdigest()))
(Path(__file__).parent/'v70-primitives.json').write_text(json.dumps(dict(shapes=rows,blur=blur),separators=(',',':')))
