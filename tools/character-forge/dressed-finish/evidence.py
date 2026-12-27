"""Matched actual binary visual evidence; neutral/art geometry render, silhouettes and scale."""
import sys,json,math,subprocess
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw,ImageFont
from numba import njit
sys.path.insert(0,str(Path(__file__).resolve().parent.parent/'native-hybrid-study'))
from audit import glb_data,posed,render,R
from surface_ops import normals
@njit(cache=True)
def raster(v,f,c,N):
 zbuf=np.full((N,N),-1e9);img=np.full((N,N,3),238,dtype=np.uint8)
 for i in range(len(f)):
  a,b,d=v[f[i]];xmin=max(0,int(np.floor(min(a[0],b[0],d[0]))));xmax=min(N-1,int(np.ceil(max(a[0],b[0],d[0]))));ymin=max(0,int(np.floor(min(a[1],b[1],d[1]))));ymax=min(N-1,int(np.ceil(max(a[1],b[1],d[1]))));den=(b[1]-d[1])*(a[0]-d[0])+(d[0]-b[0])*(a[1]-d[1])
  if abs(den)<1e-10:continue
  for y in range(ymin,ymax+1):
   for x in range(xmin,xmax+1):
    u=((b[1]-d[1])*(x+.5-d[0])+(d[0]-b[0])*(y+.5-d[1]))/den;w=((d[1]-a[1])*(x+.5-d[0])+(a[0]-d[0])*(y+.5-d[1]))/den;t=1-u-w
    if min(u,w,t)<0:continue
    depth=u*a[2]+w*b[2]+t*d[2]
    if depth>zbuf[y,x]:
     zbuf[y,x]=depth
     for k in range(3):img[y,x,k]=min(255,max(0,int(u*c[f[i,0],k]+w*c[f[i,1],k]+t*c[f[i,2],k])))
 return img
def artistic(data,action='rest',phase=0,angle=.55,N=512,height=1.90,center=(0,.88,0),pitch=.08):
 vs,pos=posed(data,action,phase);rot=R.from_euler('xy',[pitch,angle]);v=[];f=[];colors=[];off=0;rootz=pos[0,2] if action=='walk' else 0
 for s,q in zip(data[0],vs):
  name,_,tri,_,_,col,_=s;cam=rot.apply(q-np.array(center)-[0,0,rootz]);nn=normals(cam,tri);light=.33+.64*np.maximum(0,nn@np.array([-.40,.64,.66]))+.12*np.maximum(0,nn@np.array([.55,.12,-.60]));cc=np.sqrt(np.maximum(col,0))*light[:,None]*np.array([1.04,.99,.93])*255;cam[:,0]=cam[:,0]*N/height+N/2;cam[:,1]=N/2-cam[:,1]*N/height;v.append(cam);f.append(tri+off);colors.append(cc);off+=len(q)
 return Image.fromarray(raster(np.concatenate(v),np.concatenate(f),np.concatenate(colors),N))
root=Path(sys.argv[1]);root.mkdir(parents=True,exist_ok=True);items=[('F-rocker',glb_data(sys.argv[2])),('Leatherworker',glb_data(sys.argv[3])),('Finish I',glb_data(sys.argv[4])),('Finish II',glb_data(sys.argv[5]))];motion=glb_data(sys.argv[6]);font=ImageFont.load_default(size=17)
def grid(rows,filename,N=480):
 cols=max(len(a) for _,a in rows);im=Image.new('RGB',(cols*N,len(rows)*(N+31)),(247,245,239));draw=ImageDraw.Draw(im)
 for i,(label,images) in enumerate(rows):
  draw.text((10,i*(N+31)+7),label,fill=(32,32,30),font=font)
  for j,image in enumerate(images):im.paste(image,(j*N,i*(N+31)+31))
 im.save(root/filename)
angles=[0,.6,np.pi/2]
grid([(n,[render(g,angle=a,N=480) for a in angles]) for n,g in items],'neutral-matched.png')
grid([(n,[artistic(g,angle=a,N=480) for a in angles]) for n,g in items],'art-matched.png')
grid([(n,[artistic(g,angle=a,N=480,height=.83,center=(0,1.13,.04)) for a in [0,.55,np.pi/2]]) for n,g in items],'costume-details.png')
grid([(n,[render(g,'walk',.375,a,N=480) for a in angles]) for n,g in items],'matched-walk-37_5.png')
for n,g in items:
 for size in [24,32,64,80,128,256,512]:
  im=artistic(g,N=size,pitch=.35);im.save(root/f'{n.replace(" ","-")}-{size}.png')
  a=np.array(im);m=np.any(a!=238,axis=2);a[m]=[22,22,22];Image.fromarray(a).save(root/f'{n.replace(" ","-")}-silhouette-{size}.png')
scale=Image.new('RGB',(sum([24,32,64,80,128,256,512])+9*8,len(items)*552),(247,245,239));draw=ImageDraw.Draw(scale)
for i,(n,g) in enumerate(items):
 draw.text((8,i*552+7),n,fill=(32,32,32),font=font);x=8
 for size in [24,32,64,80,128,256,512]:
  scale.paste(Image.open(root/f'{n.replace(" ","-")}-{size}.png'),(x,i*552+34+512-size));draw.text((x,i*552+15),str(size),fill=(32,32,32),font=ImageFont.load_default(size=11));x+=size+8
scale.save(root/'game-scale-matched.png')
# Exact frozen/new motion on same geometry, synchronized native clip time; no speed manipulation.
N=384;n=48;fps=n/1.18
p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{N*2}x{N}','-r',str(fps),'-i','-','-c:v','libx264','-pix_fmt','yuv420p',str(root/'motion-comparison.mp4')],stdin=subprocess.PIPE)
frames=[np.concatenate([np.array(artistic(items[-1][1],'walk',i/n,np.pi/2,N=N)),np.array(artistic(motion,'walk',i/n,np.pi/2,N=N))],1).tobytes() for i in range(n)]
for i in range(n*3):p.stdin.write(frames[i%n])
p.stdin.close();assert p.wait()==0
(root/'visual-receipt.json').write_text(json.dumps({'source':'actual native binary GLBs','matched':['camera','scale','bind pose','original walk phase .375'],'artShading':'software smooth geometry normals and vertex colors, not physical PBR or game screenshot','sizes':[24,32,64,80,128,256,512],'motionComparison':'left original; right upper-body author revision, rejected if strict gate fails'},indent=2))
