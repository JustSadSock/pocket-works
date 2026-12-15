# Independent oracle, executed against the recovered original canopy.py.
# Run with original canopy module on PYTHONPATH and recovered object JSON as argv[1].
import sys,json,hashlib
import numpy as np
from PIL import Image
from canopy import tree
r=json.load(open(sys.argv[1]));out=[]
for name,x,y in [('forest',966.9067396290122,372.54612759235215),('village',212.22197801100629,277.7737314724924),('ford',591.2121922626026,188.00000000000003),('edge',0,0)]:
 for k in [1,2,4,8,16]:
  W=H=64*k
  im=Image.new('RGBA',(W,H));g=Image.new('RGBA',(W,H),(124,133,83,255))
  arr=np.zeros((H,W,4),dtype=np.uint8);arr[H//4:3*H//4,W//4:3*W//4]=[38,79,137,220]
  for o in sorted(r['objects'],key=lambda o:o['y']):
   if o['kind']!='tree' or not(x-8<=o['x']<=x+72 and y-8<=o['y']<=y+72):continue
   v=o['components']['visual'];tree(im,(o['x']-x)*k,(o['y']-y)*k,v['radius']*k,v['grade'],v['salt'],v['variant'])
  comp=Image.alpha_composite(Image.alpha_composite(g,Image.fromarray(arr)),im)
  out.append([name,x,y,k,hashlib.sha256(im.tobytes()).hexdigest(),hashlib.sha256(comp.tobytes()).hexdigest()])
print(json.dumps(out,separators=(',',':')))
