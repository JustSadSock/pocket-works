"""Matched CPU renders/videos from exact GLTF Linear/Slerp skinning of original and Human Form II."""
import json,struct,subprocess,shutil,argparse
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation as R,Slerp
from numba import njit
from PIL import Image,ImageDraw,ImageFont
args=argparse.ArgumentParser();args.add_argument('--source-dir',type=Path,required=True);args.add_argument('--form-dir',type=Path,required=True);args.add_argument('--out-dir',type=Path,required=True);cfg=args.parse_args();SRC=cfg.source_dir/'makehuman-base.json';GLB=cfg.source_dir/'makehuman-base.glb';NPZ=cfg.form_dir/'authored-editable.npz';OUT=cfg.out_dir;OUT.mkdir(parents=True,exist_ok=True);FRAMES=OUT/'frames';FRAMES.mkdir(exist_ok=True)
m=json.load(open(SRC));part=m['parts'][0];J=m['joints'];P=np.array([x['position'] for x in J],float)
b=GLB.read_bytes();jl=struct.unpack_from('<I',b,12)[0];doc=json.loads(b[20:20+jl]);raw=b[28+jl:]
def acc(i):
 a=doc['accessors'][i];v=doc['bufferViews'][a['bufferView']];dt={5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']];k={'VEC4':4,'VEC3':3,'SCALAR':1,'MAT4':16}[a['type']];return np.frombuffer(raw,dtype=dt,count=a['count']*k,offset=v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(a['count'],k)
meshnode=next(i for i,n in enumerate(doc['nodes']) if 'skin' in n);prim=doc['meshes'][doc['nodes'][meshnode]['mesh']]['primitives'][0];attrs=prim['attributes'];V=acc(attrs['POSITION']).astype(float);F=acc(prim['indices']).astype(np.int64).reshape(-1,3);j=np.c_[acc(attrs['JOINTS_0']),acc(attrs['JOINTS_1'])].astype(np.int64);w=np.c_[acc(attrs['WEIGHTS_0']),acc(attrs['WEIGHTS_1'])].astype(float);V2=np.array(np.load(NPZ)['formII'],dtype='float32').astype(float)
clips={}
for a in doc['animations']:
 rot={};times=[]
 for c in a['channels']:
  s=a['samplers'][c['sampler']];t=acc(s['input']).ravel();rot[c['target']['node']]=(t,Slerp(t,R.from_quat(acc(s['output']))));times.extend(t)
 clips[a['name']]={'rot':rot,'times':np.unique(times),'duration':max(times)}
def transform(action,t):
 rots=[];pos=[]
 for x in J:
  ts,sl=clips[action]['rot'][x['id']];q=sl([np.clip(t,ts[0],ts[-1])])[0];rots.append(q);pos.append(np.array(x['local']) if x['parent']<0 else pos[x['parent']]+rots[x['parent']].apply(x['local']))
 r=np.array([q.as_matrix() for q in rots]);tr=np.array(pos)-np.einsum('nij,nj->ni',r,P);return r,tr,np.array(pos)
def skin(v,r,tr):return ((np.einsum('nkij,nj->nki',r[j],v)+tr[j])*w[:,:,None]).sum(1)
@njit(cache=True)
def vertex_normals(v,f):
 n=np.zeros_like(v)
 for tri in f:
  a=v[tri[0]];b=v[tri[1]];c=v[tri[2]];q=np.cross(b-a,c-a)
  for k in range(3):n[tri[k]]+=q
 for i in range(len(n)):
  l=np.sqrt((n[i]*n[i]).sum());
  if l>1e-12:n[i]/=l
 return n
@njit(cache=True)
def raster(q,f,norm,N):
 zbuf=np.full((N,N),-1e20);out=np.empty((N,N,3),np.uint8);out[:,:,0]=242;out[:,:,1]=239;out[:,:,2]=231
 lx=-.37;ly=.58;lz=.72;ll=np.sqrt(lx*lx+ly*ly+lz*lz);lx/=ll;ly/=ll;lz/=ll
 for ti in range(len(f)):
  ia,ib,ic=f[ti];a=q[ia];b=q[ib];c=q[ic]
  den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
  if abs(den)<1e-10:continue
  x0=max(0,int(np.floor(min(a[0],b[0],c[0]))));x1=min(N-1,int(np.ceil(max(a[0],b[0],c[0]))));y0=max(0,int(np.floor(min(a[1],b[1],c[1]))));y1=min(N-1,int(np.ceil(max(a[1],b[1],c[1]))))
  for y in range(y0,y1+1):
   for x in range(x0,x1+1):
    px=x+.5;py=y+.5;u=((b[1]-c[1])*(px-c[0])+(c[0]-b[0])*(py-c[1]))/den;v0=((c[1]-a[1])*(px-c[0])+(a[0]-c[0])*(py-c[1]))/den;w0=1-u-v0
    if u<0 or v0<0 or w0<0:continue
    depth=u*a[2]+v0*b[2]+w0*c[2]
    if depth<=zbuf[y,x]:continue
    nn=norm[ia]*u+norm[ib]*v0+norm[ic]*w0;nl=np.sqrt((nn*nn).sum())
    if nl<1e-10:continue
    nn/=nl;diff=max(0.,nn[0]*lx+nn[1]*ly+nn[2]*lz);back=max(0.,nn[0]*.12+nn[1]*.18+nn[2]*.98);shade=.38+.54*diff+.08*back
    zbuf[y,x]=depth;out[y,x,0]=min(255,int(188*shade));out[y,x,1]=min(255,int(184*shade));out[y,x,2]=min(255,int(177*shade))
 return out
def render(v,angle,size=448,center=(0,.874,.06),span=1.95,bones=None,zoom=None):
 n=vertex_normals(v,F);c=np.array(center);q=v-c;nn=n.copy();ca=np.cos(angle);sa=np.sin(angle);x=ca*q[:,0]-sa*q[:,2];z=sa*q[:,0]+ca*q[:,2];q=np.c_[x,q[:,1],z];nx=ca*nn[:,0]-sa*nn[:,2];nz=sa*nn[:,0]+ca*nn[:,2];nn=np.c_[nx,nn[:,1],nz]
 scale=size/(span if zoom is None else zoom);q[:,0]=q[:,0]*scale+size/2;q[:,1]=size/2-q[:,1]*scale
 im=Image.fromarray(raster(q,F,nn,size));
 if bones is not None:
  dr=ImageDraw.Draw(im);ids=[('root','spine05'),('spine05','spine04'),('spine04','spine03'),('spine03','spine02'),('spine02','spine01'),('spine01','neck01'),('neck01','neck02'),('neck02','neck03'),('neck03','head'),('spine01','clavicle.L'),('spine01','clavicle.R'),('clavicle.L','shoulder01.L'),('clavicle.R','shoulder01.R'),('shoulder01.L','upperarm01.L'),('shoulder01.R','upperarm01.R'),('upperarm01.L','upperarm02.L'),('upperarm01.R','upperarm02.R'),('upperarm02.L','lowerarm01.L'),('upperarm02.R','lowerarm01.R'),('lowerarm01.L','lowerarm02.L'),('lowerarm01.R','lowerarm02.R'),('lowerarm02.L','wrist.L'),('lowerarm02.R','wrist.R'),('root','upperleg01.L'),('root','upperleg01.R'),('upperleg01.L','upperleg02.L'),('upperleg01.R','upperleg02.R'),('upperleg02.L','lowerleg01.L'),('upperleg02.R','lowerleg01.R'),('lowerleg01.L','lowerleg02.L'),('lowerleg01.R','lowerleg02.R'),('lowerleg02.L','foot.L'),('lowerleg02.R','foot.R')]
  by={x['name']:x['id'] for x in J};pts={}
  for name,pt in zip([x['name'] for x in J],bones):
   xx=ca*(pt[0]-c[0])-sa*(pt[2]-c[2]);zz=sa*(pt[0]-c[0])+ca*(pt[2]-c[2]);pts[name]=(int(xx*scale+size/2),int(size/2-(pt[1]-c[1])*scale))
  for a,b in ids:
   if a in pts and b in pts:dr.line((pts[a],pts[b]),fill=(40,105,139),width=2)
  for k,pt in pts.items():
   if k in ['shoulder01.L','shoulder01.R','upperarm02.L','upperarm02.R','lowerarm01.L','lowerarm01.R','upperleg01.L','upperleg01.R','lowerleg01.L','lowerleg01.R','foot.L','foot.R','head','jaw']:
    x,y=pt;dr.ellipse((x-3,y-3,x+3,y+3),fill=(205,74,57),outline=(245,244,239))
 return im
def posed_pair(action,phase):
 r,tr,p=transform(action,float(phase)*float(clips[action]['duration']));return skin(V,r,tr),skin(V2,r,tr),p
font=ImageFont.load_default(size=18)
def comparison_frame(a,b,labels=('Original MakeHuman','Human Form II')):
 canvas=Image.new('RGB',(a.width*2+16,a.height+38),(246,244,238));canvas.paste(a,(0,38));canvas.paste(b,(a.width+16,38));d=ImageDraw.Draw(canvas);d.text((12,10),labels[0],font=font,fill=(25,25,25));d.text((a.width+28,10),labels[1],font=font,fill=(25,25,25));return canvas
def write_video(action,view,fps=24,size=320):
 duration=clips[action]['duration'];count=int(round(duration*fps))+1;folder=FRAMES/f'{action}-{view}';folder.mkdir(exist_ok=True)
 angle={'front':0.,'side':np.pi/2,'threequarter':np.pi/4}[view]
 for i in range(count):
  phase=i/(count-1);t=duration*phase;v0,v2,p=posed_pair(action,phase);a=render(v0,angle,size);b=render(v2,angle,size);comparison_frame(a,b).save(folder/f'{i:04d}.png')
 out=OUT/f'{action}-comparison-{view}.mp4';subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-framerate',str(fps),'-i',str(folder/'%04d.png'),'-c:v','libx264','-pix_fmt','yuv420p','-movflags','+faststart',str(out)],check=True)
 shutil.rmtree(folder)
 return {'path':out.name,'frames':count,'duration':count/fps,'bytes':out.stat().st_size}
# Static matched neutral/representative poses, plus actual skeleton overlay.
rows=[]
for action,phase in [('idle',0),('idle',.5),('walk',.25),('walk',.5),('walk',.75)]:
 v0,v2,p=posed_pair(action,phase)
 for view,ang in [('front',0.),('side',np.pi/2),('threequarter',np.pi/4)]:
  a=render(v0,ang,512);b0=render(v2,ang,512);rows.append((f'{action} {phase:.2f} {view}',comparison_frame(a,b0)))
# Create a labelled grid.
w0,h0=rows[0][1].size;header=26;cols=3;rowsn=(len(rows)+cols-1)//cols;sheet=Image.new('RGB',(w0*cols,(h0+header)*rowsn),(246,244,238));d=ImageDraw.Draw(sheet)
for i,(label,img) in enumerate(rows):
 x=(i%cols)*w0;y=(i//cols)*(h0+header);d.text((x+6,y+5),label,font=font,fill=(25,25,25));sheet.paste(img,(x,y+header))
sheet.save(OUT/'matched-pose-comparisons.png')
# Detailed posed anatomical regions with same actual skeleton overlay.
details=[]
for label,action,phase,center,span,ang in [
 ('shoulders-neck','idle',.5,(0,1.43,0),.55,0.),('shoulders-neck-side','idle',.5,(0,1.43,0),.55,np.pi/2),
 ('elbows','walk',.25,(.28,1.25,.02),.36,0.),('elbows-side','walk',.25,(.28,1.25,.02),.36,np.pi/2),
 ('pelvis-hips','walk',.5,(0,.91,.02),.58,0.),('pelvis-hips-side','walk',.5,(0,.91,.02),.58,np.pi/2),
 ('knees','walk',.5,(0,.51,.02),.42,0.),('knees-side','walk',.5,(0,.51,.02),.42,np.pi/2),
 ('hands','walk',.5,(.40,1.03,.02),.34,0.),('face','idle',.5,(0,1.62,.09),.27,0.)]:
 v0,v2,p=posed_pair(action,phase)
 if label=='hands':
  center=tuple(p[next(x['id'] for x in J if x['name']=='wrist.L')]);span=.28
 a=render(v0,ang,512,center,span,p);b0=render(v2,ang,512,center,span,p);details.append((label,comparison_frame(a,b0)))
w0,h0=details[0][1].size;header=26;cols=2;rowsn=(len(details)+cols-1)//cols;sheet=Image.new('RGB',(w0*cols,(h0+header)*rowsn),(246,244,238));d=ImageDraw.Draw(sheet)
for i,(label,img) in enumerate(details):x=(i%cols)*w0;y=(i//cols)*(h0+header);d.text((x+6,y+5),label,font=font,fill=(25,25,25));sheet.paste(img,(x,y+header))
sheet.save(OUT/'joint-region-details.png')
# Skeleton overlays at the same idle and walk phases; these are diagnostic, not modified rig geometry.
for action,phase in [('idle',.5),('walk',.25),('walk',.5),('walk',.75)]:
 v0,v2,p=posed_pair(action,phase)
 for view,ang in [('front',0.),('side',np.pi/2)]:
  a=render(v0,ang,768,bones=p);b0=render(v2,ang,768,bones=p);comparison_frame(a,b0).save(OUT/f'rig-overlay-{action}-{phase:.2f}-{view}.png')
# Walk front/side videos, and idle front video. All are matched source/Form II renders.
vids=[write_video('walk','front'),write_video('walk','side'),write_video('idle','front')]
shutil.rmtree(FRAMES,ignore_errors=True)
(OUT/'render-receipt.json').write_text(json.dumps({'renderer':'deterministic CPU z-buffer rasterizer, actual source mesh and Form II mesh after original GLTF Slerp skinning; same camera, lighting, scale and neutral untextured material','videos':vids,'images':['matched-pose-comparisons.png','joint-region-details.png']+[x for x in ['rig-overlay-idle-0.50-front.png','rig-overlay-walk-0.25-front.png','rig-overlay-walk-0.50-side.png','rig-overlay-walk-0.75-front.png']],'scope':'research comparison; not target browser fidelity or artistic acceptance'},indent=2));print(json.dumps(vids,indent=2))
