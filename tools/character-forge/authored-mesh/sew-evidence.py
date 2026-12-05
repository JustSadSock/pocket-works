"""Original diagnostic images/video from the final GLB including actual rigid-node channels."""
from lower_depth import *
from numba import njit
from PIL import Image
import subprocess
@njit(cache=True)
def raster(v,f,colors,N):
 zbuf=np.full((N,N),-1e9);img=np.full((N,N,3),238,dtype=np.uint8)
 for i in range(len(f)):
  a,b,c=v[f[i]];xmin=max(0,int(np.floor(min(a[0],b[0],c[0]))));xmax=min(N-1,int(np.ceil(max(a[0],b[0],c[0]))));ymin=max(0,int(np.floor(min(a[1],b[1],c[1]))));ymax=min(N-1,int(np.ceil(max(a[1],b[1],c[1]))));den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
  if abs(den)<1e-10:continue
  for y in range(ymin,ymax+1):
   for x in range(xmin,xmax+1):
    u=((b[1]-c[1])*(x+.5-c[0])+(c[0]-b[0])*(y+.5-c[1]))/den;w=((c[1]-a[1])*(x+.5-c[0])+(a[0]-c[0])*(y+.5-c[1]))/den;t=1-u-w
    if min(u,w,t)<0:continue
    depth=u*a[2]+w*b[2]+t*c[2]
    if depth>zbuf[y,x]:
     zbuf[y,x]=depth
     for k in range(3):img[y,x,k]=colors[i,k]
 return img

# Actual simulated positions, same camera/lighting, no generated illustration.
spec=json.loads((out/'sew-draft.json').read_text());f=np.array(spec['faces']);body=B;faces=np.r_[BF,f+len(B)]
def picture(q,angle):
 v=np.r_[B,q];rot=R.from_rotvec([0,angle,0]);cam=rot.apply(v-np.array([0,1.15,0]));t=cam[faces];n=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]);n/=np.maximum(np.linalg.norm(n,axis=1)[:,None],1e-12);shade=.53+.47*np.maximum(0,n@np.array([-.45,.72,.52]));col=np.r_[np.tile([.68,.52,.41],(len(BF),1)),np.tile([.32,.37,.25],(len(f),1))];c=np.clip(np.sqrt(col)*shade[:,None]*255,0,255).astype(np.uint8);N=640;cam[:,0]=cam[:,0]*N/1.05+N/2;cam[:,1]=N/2-cam[:,1]*N/1.05;return raster(cam,faces.astype(np.int64),c,N)
for p in sorted(out.glob('sew-frame-*.json')):
 q=np.array(json.loads(p.read_text())['positions']);assert len(q)==len(spec['vertices'])
 for view,angle in [('front',0),('side',np.pi/2),('three-quarter',-.65)]:Image.fromarray(picture(q,angle)).save(out/(p.stem+'-'+view+'.png'))
