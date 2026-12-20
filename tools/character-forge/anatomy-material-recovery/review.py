"""Restore original binaries, matched geometry evidence, and one diagnostic neutral stance.
No new character; legacy and rejected assets stay unchanged.
"""
import sys,json,hashlib,struct,math,shutil,subprocess
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation as R
from PIL import Image,ImageDraw,ImageFont
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/'native-hybrid-study'));sys.path.insert(0,str(here.parent/'authored-mesh'))
from audit import glb_data,posed,render
archive,out=map(Path,sys.argv[1:3]);out.mkdir(parents=True,exist_ok=True);originals=out/'originals';originals.mkdir(exist_ok=True)
records=json.loads((here/'archive-manifest.json').read_text());data=[];angles=[0,math.pi/2,math.pi,.62];font=ImageFont.load_default(size=17)
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def gray(d):return ([(s[0],s[1],s[2],s[3],s[4],np.full_like(s[5],.48),s[6]) for s in d[0]],d[1])
def sheet(rows,path,N=512):
 im=Image.new('RGB',(max(len(r[1]) for r in rows)*N,len(rows)*(N+30)),(245,243,237));dr=ImageDraw.Draw(im)
 for i,(name,imgs) in enumerate(rows):
  dr.text((10,i*(N+30)+6),name,font=font,fill=(30,30,30))
  for j,img in enumerate(imgs):im.paste(img,(j*N,i*(N+30)+30))
 im.save(out/path)
for r in records:
 src=archive/str(r['artifact'])/r['entry'];assert sha(src)==r['sha256'],r['name'];dst=originals/r['file'];shutil.copyfile(src,dst);d=glb_data(dst);b=dst.read_bytes();g=json.loads(b[20:20+struct.unpack_from('<I',b,12)[0]]);r.update(materials=len(g.get('materials',[])),textures=len(g.get('textures',[])),triangles=sum(len(s[2]) for s in d[0]),joints=len(g['skins'][0]['joints']));data.append((r,d))
(out/'archive-receipt.json').write_text(json.dumps(records,indent=2))
for k in range(0,len(data),4):
 for mode in ['neutral','original-base-color']:
  sheet([(r['name']+' | '+r['idle']+' 0 | front / side / rear / quarter',[render(gray(d) if mode=='neutral' else d,r['idle'],0,a,N=512,height=1.95,center=(0,.9,0)) for a in angles]) for r,d in data[k:k+4]],f'{mode}-{k//4+1}.png')
for k in range(0,len(data),5):
 sheet([(r['name']+' | '+r['walk']+' 0 / .25 / .5 / .75',[render(d,r['walk'],p,.62,N=384,height=1.95,center=(0,.9,0)) for p in [0,.25,.5,.75]]) for r,d in data[k:k+5] if r['walk']],f'walk-{k//5+1}.png',384)
sizes=[24,32,64,80,128,256,512];im=Image.new('RGB',(sum(sizes)+16*(len(sizes)+1),len(data)*550),(245,243,237));draw=ImageDraw.Draw(im)
for k,(r,d) in enumerate(data):
 x=16;draw.text((16,k*550+4),r['name'],font=font,fill=(30,30,30))
 for s in sizes:
  draw.text((x,k*550+24),str(s),font=font,fill=(30,30,30));im.paste(render(d,r['idle'],0,.62,N=s,height=1.95,center=(0,.9,0)),(x,k*550+38+512-s));x+=s+16
im.save(out/'game-scale.png')
d=data[0][1];source=archive/'15239386392'/'makehuman-base.json';shutil.copyfile(source,out/'source-model.json');m=json.loads(source.read_text());j=m['joints'];p=np.array([a['position'] for a in j]);by={a['name']:a['id'] for a in j};loc=np.tile(np.eye(3),(len(j),1,1))
for side,sign in [('L',1),('R',-1)]:
 loc[by['upperarm01.'+side]]=R.from_euler('z',-sign*25,degrees=True).as_matrix();loc[by['lowerarm01.'+side]]=R.from_euler('x',25,degrees=True).as_matrix()
rot=[];pos=[]
for a in j:
 i=a['id'];parent=a['parent'];l=np.array(a['local']);rot.append(loc[i] if parent<0 else rot[parent]@loc[i]);pos.append(l if parent<0 else pos[parent]+rot[parent]@l)
rot=np.array(rot);pos=np.array(pos);t=pos-np.einsum('nij,nj->ni',rot,p);relax=(gray(d)[0],lambda action,phase:(rot,t,pos,{}))
sheet([('Original MakeHuman A-pose',[render(gray(d),'rest',0,a,N=1024,height=1.95,center=(0,.9,0)) for a in angles]),('Relaxed shoulder / elbow pose study',[render(relax,'rest',0,a,N=1024,height=1.95,center=(0,.9,0)) for a in angles])],'anatomy-blockout.png',1024)
sheet([(n,[render(relax,'rest',0,a,N=512,height=h,center=c) for a in angles]) for n,c,h in [('Shoulder and neck',(0,1.37,.03),.53),('Pelvis and thigh',(0,.93,0),.56),('Knee, calf and ankle',(0,.40,.02),.84)]],'anatomy-detail.png')
v0=d[0][0][1];v1=posed(relax,'rest',0)[0][0];f=d[0][0][2];e=np.unique(np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],1),axis=0);length=np.linalg.norm(v0[e[:,0]]-v0[e[:,1]],axis=1);valid=length>1e-6;e=e[valid];length=length[valid];ratio=np.linalg.norm(v1[e[:,0]]-v1[e[:,1]],axis=1)/length;mid=v0[e].mean(1)
regions={}
for name,(a,b) in [('shoulder',(1.28,1.49)),('neck',(1.48,1.58)),('elbow',(1.10,1.27)),('hip',(.80,1.04)),('knee',(.40,.60)),('ankle',(0,.14))]:
 q=ratio[(mid[:,1]>=a)&(mid[:,1]<=b)];regions[name]={'max':float(q.max()),'p95':float(np.percentile(q,95))}
report={'sourceSha256':sha(originals/records[0]['file']),'pose':'upperarm Z +/-25 deg; forearm X +25 deg; no shape edits','maxStretch':float(ratio.max()),'globalP95':float(np.percentile(ratio,95)),'over1_6':int((ratio>1.6).sum()),'collapsed':int((ratio<.1).sum()),'heightBandDiagnostics':regions,'worstEdges':[{'indices':e[k].tolist(),'ratio':float(ratio[k]),'bindMidpoint':mid[k].tolist()} for k in np.argsort(ratio)[-6:][::-1]],'scope':'static pose-only diagnostics; not a formal regional or collision gate; no art or production admission','qualified':False}
(out/'blockout-receipt.json').write_text(json.dumps(report,indent=2))
for r,d in data:
 if not r['walk'] or r['name'] not in ['Hybrid v9 Artisan','P0.2 Merchant','P0.10 Artisan','Finish II','Merchant I','Merchant II rejected']:continue
 w=r['walk'];b=(originals/r['file']).read_bytes();g=json.loads(b[20:20+struct.unpack_from('<I',b,12)[0]]);a=next(x for x in g['animations'] if x['name']==w);duration=max(g['accessors'][s['input']]['max'][0] for s in a['samplers']);N=320;count=36
 proc=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{2*N}x{N}','-r',str(count/duration),'-i','-','-c:v','libx264','-pix_fmt','yuv420p',str(out/(Path(r['file']).stem+'-walk.mp4'))],stdin=subprocess.PIPE)
 frames=[]
 for i in range(count):
  phase=i/count;root=d[1](w,phase)[2][0];rest=d[1]('rest',0)[2][0];delta=root-rest;delta[1]=0
  center=(0,.9,0) if w=='walk' else tuple(np.array([0,.9,0])+delta)
  frames.append(np.concatenate([np.asarray(render(d,w,phase,a,N=N,height=1.95,center=center)) for a in [.62,math.pi/2]],axis=1).tobytes())
 for i in range(count*2):proc.stdin.write(frames[i%count])
 proc.stdin.close();assert proc.wait()==0
print(json.dumps(report,indent=2))
