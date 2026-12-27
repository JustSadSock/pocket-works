"""Single diagnostic correction. No production model or shape mutation."""
import json,sys,hashlib
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation as R
from PIL import Image,ImageDraw,ImageFont
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/'native-hybrid-study'));sys.path.insert(0,str(here.parent/'authored-mesh'))
from audit import glb_data,render
src,out=map(Path,sys.argv[1:3]);out.mkdir(parents=True,exist_ok=True)
source=src/'makehuman-base.glb';sha=hashlib.sha256(source.read_bytes()).hexdigest();assert sha=='3c76a8fd4b825df50acbaae53c00d611e3507d0f1d395097ad531d45585260fd'
m=json.loads((src/'makehuman-base.json').read_text());p=m['parts'][0];v=np.array(p['positions']).reshape(-1,3);f=np.array(p['indices']).reshape(-1,3);j=m['joints'];by={a['name']:a['id'] for a in j};pos=np.array([a['position'] for a in j]);js=np.array(p['joints8']).reshape(-1,8);ws=np.array(p['weights8']).reshape(-1,8);e=np.unique(np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],1),axis=0);L=np.linalg.norm(v[e[:,0]]-v[e[:,1]],axis=1);ok=L>1e-6;e=e[ok];L=L[ok]
def local(mode):
 q=np.tile(np.eye(3),(len(j),1,1))
 if mode=='bind':return q
 for side,s in [('L',1),('R',-1)]:
  def setr(name,axis,deg):q[by[name+'.'+side]]=R.from_rotvec(np.array(axis)*np.deg2rad(deg)).as_matrix()
  setr('upperarm01',[0,0,1],-s*25);setr('lowerarm01',[1,0,0],25)
 return q
def world(q):
 rr=[];pp=[]
 for a in j:
  i=a['id'];par=a['parent'];l=np.array(a['local']);rr.append(q[i] if par<0 else rr[par]@q[i]);pp.append(l if par<0 else pp[par]+rr[par]@l)
 rr=np.array(rr);pp=np.array(pp);return rr,pp-np.einsum('nij,nj->ni',rr,pos),pp
def deform(q,ids=js,w=ws):
 rr,t,pp=world(q);return np.sum((np.einsum('nkij,nj->nki',rr[ids],v)+t[ids])*w[:,:,None],axis=1)
def ratios(a):return np.linalg.norm(a[e[:,0]]-a[e[:,1]],axis=1)/L
q=local('old');a=deform(q);r=ratios(a);assert (r>1.6).sum()==6
new=local('bind');bad=np.unique(e[r>1.6]);wnew=ws.copy();adj=[set() for _ in v];oldEdges=[]
for a0,b0 in e:adj[a0].add(b0);adj[b0].add(a0)
for k in np.where(r>1.6)[0]:
 oldEdges.append({'vertices':e[k].tolist(),'ratio':float(r[k]),'weights':[{j[k]['name']:float(w) for k,w in zip(js[i],ws[i]) if w>0} for i in e[k]]})
for side,s in [('L',1),('R',-1)]:
 def setr(n,axis,deg):new[by[n+'.'+side]]=R.from_rotvec(np.array(axis)/np.linalg.norm(axis)*np.deg2rad(deg)).as_matrix()
 setr('clavicle',[0,0,1],-s*3);setr('shoulder01',[0,0,1],-s*2);setr('upperarm01',[0,0,1],-s*20)
 u=pos[by['lowerarm01.'+side]]-pos[by['upperarm01.'+side]];l=pos[by['wrist.'+side]]-pos[by['lowerarm01.'+side]];axis=np.cross(l,u);setr('lowerarm01',axis,25)
 wrist=pos[by['wrist.'+side]];palm=pos[by['finger3-1.'+side]]-wrist;across=pos[by['finger5-1.'+side]]-pos[by['finger2-1.'+side]];normal=np.cross(palm,across)*s
 for d in range(2,6):
  for k,deg in [(1,8),(2,12),(3,6)]:
   name=f'finger{d}-{k}';idx=by[name+'.'+side];par=j[idx]['parent'];direction=pos[idx]-pos[par];ax=np.cross(direction,normal);setr(name,ax,deg)
 for i in bad[v[bad,0]*s>0]:
  a=by['upperarm02.'+side];b=by['lowerarm01.'+side];pairs={k:w for k,w in zip(js[i],ws[i]) if w>0};assert set(pairs)=={a,b}
  neigh=[sum(w for k,w in zip(js[t],ws[t]) if k==b) for t in sorted(adj[i]) if set(js[t][ws[t]>0])=={a,b}];target=.5*pairs[b]+.5*np.mean(neigh);wnew[i]=[target if k==b else 1-target if k==a else 0 for k in js[i]]
b=deform(new,js,wnew);rr=ratios(b);assert len(bad)==12 and np.allclose(wnew.sum(1),1,atol=1e-5);assert np.array_equal(ws[np.setdiff1d(np.arange(len(v)),bad)],wnew[np.setdiff1d(np.arange(len(v)),bad)])
d=glb_data(source);gray=[(x[0],x[1],x[2],x[3],x[4],np.full_like(x[5],.48),x[6]) for x in d[0]]
def dataset(q,w):
 p0=gray[0];p0=(p0[0],p0[1],p0[2],js,w,p0[5],None);return ([p0],lambda *_:(*world(q),{}))
sets=[('Original A pose',dataset(local('bind'),ws)),('Prior relaxed pose (rejected)',dataset(local('old'),ws)),('One corrected pose (rejected)',dataset(new,wnew))]
font=ImageFont.load_default(size=20)
def sheet(rows,name,N=512):
 im=Image.new('RGB',(len(rows[0][1])*N,len(rows)*(N+32)),(244,242,235));dr=ImageDraw.Draw(im)
 for k,(label,imgs) in enumerate(rows):
  dr.text((10,k*(N+32)+4),label,fill=(20,20,20),font=font)
  for t,img in enumerate(imgs):im.paste(img,(t*N,k*(N+32)+32))
 im.save(out/name)
angles=[0,np.pi/2,np.pi,.62]
sheet([(name,[render(d0,'rest',0,x,N=512,height=1.95,center=(0,.9,0)) for x in angles]) for name,d0 in sets],'pose-comparison.png')
sheet([(name,[render(d0,'rest',0,.62,N=512,height=h,center=c) for c,h in [((0,1.4,.02),.60),((.25,1.16,.1),.55),((0,.92,0),.65),((0,.34,.03),.74)]]) for name,d0 in sets],'joint-details.png')
sizes=[24,32,64,80,128,256,512];im=Image.new('RGB',(sum(sizes)+16*(len(sizes)+1),3*560),(244,242,235));dr=ImageDraw.Draw(im)
for k,(name,d0) in enumerate(sets):
 x=16;dr.text((16,k*560+4),name,font=font,fill=(20,20,20))
 for s in sizes:
  dr.text((x,k*560+28),str(s),font=font,fill=(20,20,20));im.paste(render(d0,'rest',0,.62,N=s,height=1.95,center=(0,.9,0)),(x,k*560+45+512-s));x+=s+16
im.save(out/'pose-scale.png')
report={'sourceSha256':sha,'bindShapeUnchanged':True,'modifiedWeightVertices':bad.tolist(),'oldMax':float(r.max()),'oldOver':int((r>1.6).sum()),'newMax':float(rr.max()),'newOver':int((rr>1.6).sum()),'globalP95':float(np.percentile(rr,95)),'collapsed':int((rr<.1).sum()),'qualified':False,'originalBadEdges':oldEdges,'worstEdges':[{'indices':e[k].tolist(),'ratio':float(rr[k])} for k in np.argsort(rr)[-8:][::-1]],'scope':'static source-weight diagnostic; not independent native collision or animation qualification; pelvis and feet unchanged; load distribution not biomechanically measured; clavicle and shoulder chain used, no independent scapula motion proof'}
(out/'pose-receipt.json').write_text(json.dumps(report,indent=2));(out/'pose-input.json').write_text(json.dumps({'rotations':R.from_matrix(new).as_quat().tolist(),'weights8':wnew.ravel().tolist(),'joints8':js.ravel().tolist()}));print(report)
