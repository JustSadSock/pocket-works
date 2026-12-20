"""Matched diagnostic render of actual isolated candidate arrays, not generated illustration."""
from pose_tailor import *
from numba import njit
from PIL import Image,ImageDraw,ImageFont
from motion_cut import make_part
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

root=out;artifact=Path(sys.argv[6]);base=json.loads((artifact/'beard-wrap-document.json').read_text())['parts'];font=ImageFont.load_default(size=17)
def load(name,color):
 s=np.load(root/(name+'.npz'));v,f,j,w=[s[k] for k in ['v','f','j','w']];p=make_part('study tunic',v,f,j,w,len(v),color,{'kind':'cloth'},{})
 if 'tint' in s:p['vertexTint']=s['tint'].ravel().tolist()
 return p
def render(parts,action='rest',phase=0,angle=0,N=450,center=(0,1.1,.05),height=.98,mode='color'):
 r,t,pp,_=transforms(action,phase);verts=[];faces=[];colors=[];off=0;rot=R.from_rotvec([0,angle,0]);delta=pp[0]-P[0]
 for p in parts:
  v=np.array(p['positions']).reshape(-1,3);f=np.array(p['indices']).reshape(-1,3);j=np.array(p['joints8']).reshape(len(v),8);w=np.array(p['weights8']).reshape(len(v),8);d=skin(v,j,w,r,t)-delta;cam=rot.apply(d-np.array(center));q=cam[f];n=np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]);n/=np.maximum(np.linalg.norm(n,axis=1)[:,None],1e-12);shade=.56+.44*np.maximum(0,n@np.array([-.4,.65,.65]));col=np.tile(np.array(p['color']),(len(v),1))
  if p.get('vertexTint'):col*=np.array(p['vertexTint']).reshape(-1,3)
  if mode=='weights' and p['name']=='study tunic':
   palette=np.array([[.18,.65,.62] if 'arm' in x['name'] and x['name'].endswith('.L') else [.9,.4,.15] if 'arm' in x['name'] and x['name'].endswith('.R') else [.5,.48,.78] if 'spine' in x['name'] else [.6,.62,.25] for x in J]);col=(palette[j]*w[:,:,None]).sum(1)
  if mode=='depth' and p['name']=='study tunic':
   sd,_,inside=sdf(skin(B,bj,bw,r,t),BF,d+delta,True);a=np.clip(np.where(inside,-sd,0)/.035,0,1);col=np.array([.55,.62,.68])*(1-a[:,None])+np.array([.88,.035,.025])*a[:,None]
  c=np.clip(np.sqrt(np.maximum(col[f].mean(1),0))*shade[:,None]*255,0,255).astype(np.uint8);cam[:,0]=cam[:,0]*N/height+N/2;cam[:,1]=N/2-cam[:,1]*N/height;verts.append(cam);faces.append(f+off);colors.append(c);off+=len(v)
 return Image.fromarray(raster(np.concatenate(verts),np.concatenate(faces).astype(np.int64),np.concatenate(colors),N))
def sheet(rows,name):
 N=450;im=Image.new('RGB',(3*N,len(rows)*(N+33)),(249,247,242));draw=ImageDraw.Draw(im)
 for i,(label,imgs) in enumerate(rows):
  draw.text((12,i*(N+33)+7),label,fill=(30,30,30),font=font)
  for k,a in enumerate(imgs):im.paste(a,(N*k,i*(N+33)+33))
 im.save(root/name)
angles=[0,np.pi/2,-.65];A=load('A-source',[.35,.39,.29]);B0=load('B-source',[.35,.39,.29]);Art=load('A-historical-draft',[.27,.32,.22]);body=json.loads(Path(source_path).read_text())['parts'][0];body['color']=[.57,.40,.30]
sheet([(name,[render([body,p],angle=a) for a in angles]) for name,p in [('A: original MakeClothes geometry',A),('B: original draped outer surface',B0),('A: authored wool work tunic draft (rejected)',Art)]],'garment-comparison.png')
sheet([(name,[render([body,p],action='walk',phase=.29,angle=a,mode='depth') for a in angles]) for name,p in [('A: source weights, depth at Walk 29%',A),('B: source weights, depth at Walk 29%',B0),('B: regional weights, depth at Walk 29%',load('B-region',[.35,.39,.29]))]],'penetration-comparison.png')
sheet([(name,[render([p],angle=a,mode='weights') for a in angles]) for name,p in [('A: MakeClothes nonnegative transfer',A),('B: closest source triangle',B0),('B: authored region weights',load('B-region',[.35,.39,.29]))]],'weights-comparison.png')
comp=[Art if p['name']=='authored artisan tunic' else p for p in base];sheet([(name,[render(parts,angle=a,center=(0,.9,0),height=1.88) for a in angles]) for name,parts in [('P0.10 native radial beard rest geometry',base),('P0.11 external art mockup - not integrated, rejected',comp)]],'artisan-art-mockup.png')
for size in [32,64,128,256,512]:render(comp,angle=-.65,N=size,center=(0,.9,0),height=1.88).save(root/f'mockup-scale-{size}.png')
