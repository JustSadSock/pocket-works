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
old=decode(sys.argv[6]);new=decode(sys.argv[7]);os={p['name']:p for p in json.loads(Path(sys.argv[8]).read_text())['parts']};ns={p['name']:p for p in json.loads(Path(sys.argv[9]).read_text())['parts']}
def render(data,spec,action,phase,angle,N=640,center=(0,.9,0),height=1.88,silhouette=False):
 r,t,pp,_=transforms(action,phase);delta=pp[0]-P[0];vertices=[];faces=[];cols=[];off=0;rot=R.from_rotvec([0,angle,0])
 for name,p in spec.items():
  v,f,_,_=data[0][name];d=posed(data,name,action,phase)-delta;cam=rot.apply(d-np.array(center));q=cam[f];norm=np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]);norm/=np.maximum(np.linalg.norm(norm,axis=1)[:,None],1e-12);light=np.array([-.45,.72,.52]);shade=.53+.47*np.maximum(0,norm@light);col=np.tile(np.array(p['color']),(len(v),1))
  if p.get('vertexTint'):col*=np.array(p['vertexTint']).reshape(-1,3)
  col=np.clip(np.sqrt(np.maximum(col[f].mean(1),0))*shade[:,None]*255,0,255).astype(np.uint8) if not silhouette else np.full((len(f),3),30,dtype=np.uint8)
  cam[:,0]=cam[:,0]*N/height+N/2;cam[:,1]=N/2-cam[:,1]*N/height;vertices.append(cam);faces.append(f+off);cols.append(col);off+=len(v)
 return raster(np.concatenate(vertices),np.concatenate(faces).astype(np.int64),np.concatenate(cols),N)
def save(name,img):Image.fromarray(img).save(out/name)
variants=[('p07',old,os),('p08',new,ns)]
for tag,data,spec in variants:
 for view,angle in [('front',0),('side',np.pi/2),('three-quarter',-.65)]:
  save(tag+'-'+view+'.png',render(data,spec,'rest',0,angle));save(tag+'-lower-'+view+'.png',render(data,spec,'rest',0,angle,640,(0,.44,0),.94));save(tag+'-pouch-'+view+'.png',render(data,spec,'rest',0,angle,640,(.13,1.02,.11),.38));save(tag+'-face-'+view+'.png',render(data,spec,'rest',0,angle,640,(0,1.625,.05),.34));save(tag+'-silhouette-'+view+'.png',render(data,spec,'rest',0,angle,512,silhouette=True))
  for phase in [0,.26,.29,.77,38/48]:save(tag+'-walk-'+str(round(phase*100))+'-'+view+'.png',render(data,spec,'walk',phase,angle))
  for sz in [32,64,128,256,512]:save(tag+'-scale-'+str(sz)+'-'+view+'.png',render(data,spec,'rest',0,angle,sz))
for prefix in ['', 'lower-', 'pouch-']:
 imgs=[np.asarray(Image.open(out/f'{tag}-{prefix}{view}.png')) for tag,_,_ in variants for view in ['front','side','three-quarter']];save(prefix+'comparison.png',np.vstack([np.hstack(imgs[i:i+3]) for i in range(0,len(imgs),3)]))
duration=next(v[0][-1] for k,v in new[2].items() if k[0]=='walk');fps=24/float(duration)
for view,angle in [('front',0),('side',np.pi/2)]:
 vid=out/('final-rigid-walk-'+view+'.mp4');proc=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s','384x384','-r',str(fps),'-i','-','-c:v','libx264','-pix_fmt','yuv420p',str(vid)],stdin=subprocess.PIPE)
 frames=[render(new,ns,'walk',frame/24,angle,384).tobytes() for frame in range(24)]
 for frame in range(73):proc.stdin.write(frames[frame%24])
 proc.stdin.close();assert proc.wait()==0
print('final binary evidence complete; root-stabilized repeated local cycle, not native runtime')

# Rejected pattern isolated comparison from the actual native GLB.
pattern=decode(sys.argv[10]);ps={p['name']:p for p in json.loads(Path(sys.argv[11]).read_text())['parts']}
for action,phase in [('rest',0),('walk',0),('walk',38/48)]:
 for view,angle in [('front',0),('side',np.pi/2),('three-quarter',-.65)]:
  save('pattern-'+action+'-'+str(round(phase*100))+'-'+view+'.png',render(pattern,ps,action,phase,angle,640,(0,1.15,0),1.05))
