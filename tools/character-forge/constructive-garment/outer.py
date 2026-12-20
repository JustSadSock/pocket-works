"""Independent garment pattern. One exterior attempt and one localized cap correction.
No body topology copied, no offset, no garment interior or textures if exterior fails."""
import sys,json,hashlib
from pathlib import Path
import numpy as np,trimesh,vtk
from vtk.util.numpy_support import numpy_to_vtk,numpy_to_vtkIdTypeArray
from PIL import Image,ImageDraw,ImageFont
here=Path(__file__).resolve().parent;sys.path.insert(0,str(here.parent/'native-hybrid-study'));sys.path.insert(0,str(here.parent/'authored-mesh'))
from audit import glb_data,render
from collision import classify
src,out=map(Path,sys.argv[1:3]);variant=sys.argv[3];assert variant in ['v1','v2'];out.mkdir(parents=True,exist_ok=True)
source=src/'makehuman-base.glb';assert hashlib.sha256(source.read_bytes()).hexdigest()=='3c76a8fd4b825df50acbaae53c00d611e3507d0f1d395097ad531d45585260fd'
body=glb_data(source);_,V,F,J,W,_,_=body[0][0];art=glb_data(src/'v9-artisan.glb')
m=json.loads((src/'makehuman-base.json').read_text());names=[x['name'] for x in m['joints']];by={s:i for i,s in enumerate(names)};pos=np.array([j['position'] for j in m['joints']])
def skin(v,j,w,r,t):return ((np.einsum('nkij,nj->nki',r[j],v)+t[j])*w[:,:,None]).sum(1)
def edges(f):return np.unique(np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],1),axis=0)
def strain(v,q,f):
 e=edges(f);L=np.linalg.norm(v[e[:,0]]-v[e[:,1]],axis=1);e=e[L>1e-6];L=L[L>1e-6];return e,np.linalg.norm(q[e[:,0]]-q[e[:,1]],axis=1)/L
N=64;theta=np.arange(N)*2*np.pi/N
rows=[(1.075,.172,.126,.035),(1.13,.174,.132,.034),(1.20,.180,.140,.035),(1.265,.190,.145,.035),(1.31,.204,.145,.030),(1.35,.215,.139,.024),(1.40,.219,.129,.018),(1.445,.218,.112,.018),(1.48,.195,.092,.020),(1.49,.148,.074,.022),(1.497,.101,.060,.027),(1.505,.061,.052,.029)]
pts=[];weights=[];faces=[];tags=[];rings=[]
def blend(pairs):
 d={}
 for name,w in pairs:
  if w>1e-9:d[by[name]]=d.get(by[name],0)+w
 s=sum(d.values());a=sorted(d.items(),key=lambda z:-z[1]);assert len(a)<=8;return [i for i,w in a]+[0]*(8-len(a)),[w/s for i,w in a]+[0]*(8-len(a))
def add(p,w):pts.append(p);weights.append(w);return len(pts)-1
def face(a,b,c,tag):faces.append([a,b,c]);tags.append(tag)
def torso_weight(y,x):
 side='L' if x>=0 else 'R';shoulder=np.clip((y-1.31)/.15,0,1)*np.clip((abs(x)-.08)/.13,0,1)*.65
 neck=np.clip((y-1.475)/.035,0,1)*np.clip((.12-abs(x))/.06,0,1)*.65
 trunk=1-shoulder-neck;hi=np.clip((y-1.19)/.15,0,1)
 return blend([('spine02',trunk*(1-hi)),('spine01',trunk*hi),('upperarm01.'+side,shoulder),('neck01',neck)])
for k,(y,rx,rz,z0) in enumerate(rows):
 ring=[]
 for i,a0 in enumerate(theta):
  x=rx*np.sin(a0);z=z0+rz*np.cos(a0);Y=y
  if k<4:z+=.005*np.cos(5*a0+.7*k)*np.cos(a0);x+=.003*np.sin(7*a0+.4*k)*np.sin(a0)
  if k>=9:Y-=.023*max(0,np.cos(a0))*((k-8)/3)
  ring.append(add([x,Y,z],torso_weight(Y,x)))
 rings.append(ring)
def hole(i,k):return 4<=k<8 and (10<=i<22 or 42<=i<54)
for k in range(len(rows)-1):
 for i in range(N):
  if hole(i,k):continue
  j=(i+1)%N;a,b=rings[k][i],rings[k][j];c,d=rings[k+1][i],rings[k+1][j];tag='collar' if k>=10 else 'front' if np.cos((i+.5)*2*np.pi/N)>=0 else 'back'
  face(a,b,d,tag);face(a,d,c,tag)
F0=np.array(faces);ee,ct=np.unique(np.sort(np.r_[F0[:,[0,1]],F0[:,[1,2]],F0[:,[2,0]]],1),axis=0,return_counts=True);bd=ee[ct==1];adj={}
for a,b in bd:adj.setdefault(a,[]).append(b);adj.setdefault(b,[]).append(a)
loops=[];visited=set()
for a in adj:
 if a in visited:continue
 loop=[a];prev=-1;cur=a
 while True:
  nxt=next(x for x in adj[cur] if x!=prev)
  if nxt==a:break
  loop.append(nxt);prev,cur=cur,nxt
 visited.update(loop);loops.append(loop)
assert len(loops)==4
for side,s in [('L',1),('R',-1)]:
 loop=next(l for l in loops if len(l)!=N and s*np.mean(np.array(pts)[l,0])>0)
 P=np.array(pts)[loop];U=pos[by['upperarm01.'+side]];L=pos[by['lowerarm01.'+side]];axis=(L-U)/np.linalg.norm(L-U);A=np.array([s*abs(axis[1]),abs(axis[0]),0]);A/=np.linalg.norm(A);B=np.cross(axis,A);B/=np.linalg.norm(B)
 center=P.mean(0);ang=np.unwrap(np.arctan2((P-center)@B,(P-center)@A))
 if variant=='v2':
  direction=np.sign(ang[-1]-ang[0]);ang=ang[0]+direction*2*np.pi*np.arange(len(loop))/len(loop)
 prior=loop
 for k in range(1,13):
  t=k/12;C=U+axis*(.23*t+.045*(1-t));rad=(.105*(1-t)+.087*t)+.004*np.sin(4*ang+3*t);target=C+rad[:,None]*(np.cos(ang)[:,None]*A+np.sin(ang)[:,None]*B)
  Q=(1-t)*P+t*target
  if variant=='v2':Q[:,0]=s*np.maximum(s*Q[:,0],s*P[:,0]+.10*t)
  ring=[]
  for i,p0 in enumerate(Q):
   ids,ww=weights[loop[i]];w0=[(names[j],w*(1-t)) for j,w in zip(ids,ww) if w>0];w0 += [('upperarm01.'+side,t*(1-.15*t)),('lowerarm01.'+side,.15*t*t)]
   ring.append(add(p0.tolist(),blend(w0)))
  for i in range(len(loop)):
   j=(i+1)%len(loop);face(prior[i],prior[j],ring[j],'sleeve-'+side);face(prior[i],ring[j],ring[i],'sleeve-'+side)
  prior=ring
P=np.array(pts);G=np.array(faces);used=np.unique(G);remap=np.full(len(P),-1);remap[used]=np.arange(len(used));G=remap[G];P=P[used];Jg=np.array([weights[i][0] for i in used]);Wg=np.array([weights[i][1] for i in used]);mesh=trimesh.Trimesh(P,G,process=False);trimesh.repair.fix_winding(mesh);G=np.array(mesh.faces);assert mesh.is_winding_consistent and mesh.body_count==1
tri=P[G];norm=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]);test=(abs(tri.mean(1)[:,0])<.12)&(tri.mean(1)[:,2]>.08);G=G[:,::-1] if np.mean(norm[test,2])<0 else G
def distance(v,f,q):
 pp=vtk.vtkPoints();pp.SetData(numpy_to_vtk(v.astype(np.float64),deep=True));cells=vtk.vtkCellArray();cells.SetCells(len(f),numpy_to_vtkIdTypeArray(np.c_[np.full(len(f),3),f].astype(np.int64).ravel(),deep=True));poly=vtk.vtkPolyData();poly.SetPoints(pp);poly.SetPolys(cells);d=vtk.vtkImplicitPolyDataDistance();d.SetInput(poly);return np.array([d.EvaluateFunction(x) for x in q])
E=edges(G);report=[];panels={k:np.array([i for i,x in enumerate(tags) if x==k]) for k in set(tags)}
for action,phase in [('rest',0),('idle',0),('idle',.5),('walk',.25),('walk',.5),('walk',.75)]:
 r,t,_,_=art[1](action,phase);q=skin(V,J,W,r,t);p0=skin(P,Jg,Wg,r,t);ff=np.r_[G,F+len(P)];_,ps=classify(np.r_[p0,q],ff,len(P),len(G));ps=np.array(ps,dtype=int).reshape(-1,2);cross=int((ps[:,1]>=len(G)).sum());self0=len(ps)-cross;dist=distance(q,F,np.r_[p0,p0[E].mean(1),p0[G].mean(1)])*1000;ee,ratio=strain(P,p0,G);regional={k:float(np.percentile(strain(P,p0,G[ix])[1],95)) for k,ix in panels.items()};row=dict(action=action,phase=phase,selfPairs=self0,bodyPairs=cross,minSampledMm=float(dist.min()),negativeSamples=int((dist<0).sum()),maxStretch=float(ratio.max()),regionalP95=regional,collapse=int((ratio<.1).sum()));report.append(row);np.savez_compressed(out/f'outer-{action}-{phase}.npz',pairs=ps,distancesMm=dist,edges=ee,stretch=ratio);print(row,flush=True)
receipt=dict(vertices=len(P),triangles=len(G),connected=mesh.body_count==1,outerOpen=True,rows=report,restGate=not any(report[0][k] for k in ['selfPairs','bodyPairs','negativeSamples','collapse']),motionGate=all(not any(x[k] for k in ['selfPairs','bodyPairs','negativeSamples','collapse']) and x['maxStretch']<=1.6 and max(x['regionalP95'].values())<=1.15 for x in report))
(out/'outer.json').write_text(json.dumps(receipt,indent=2));(out/'outer-mesh.json').write_text(json.dumps(dict(positions=P.tolist(),faces=G.tolist(),joints8=Jg.tolist(),weights8=Wg.tolist(),panels=tags)))
def data(gray=False):
 b=list(body[0][0]);b[5]=np.full_like(V,.48) if gray else np.tile([.46,.36,.28],(len(V),1))
 return ([tuple(b),('exterior',P,G,Jg,Wg,np.full_like(P,.48) if gray else np.tile([.28,.12,.18],(len(P),1)),None)],art[1])
def sheet(rows,path,N=512):
 im=Image.new('RGB',(max(len(x[1]) for x in rows)*N,len(rows)*(N+30)),(245,243,237));d=ImageDraw.Draw(im);font=ImageFont.load_default(size=17)
 for k,(label,imgs) in enumerate(rows):
  d.text((8,k*(N+30)+5),label,font=font,fill=(25,25,25))
  for j,img in enumerate(imgs):im.paste(img,(j*N,k*(N+30)+30))
 im.save(path)
angles=[0,np.pi/2,np.pi,.62]
sheet([(f'{act} {phase}',[render(data(),act,phase,a,N=512,height=.85,center=(0,1.3,.025)) for a in angles]) for act,phase in [('rest',0),('walk',.25),('walk',.75)]],out/'outer-views.png')
sheet([('Neutral exterior',[render(data(True),'rest',0,a,N=640,height=.68,center=(0,1.34,.025)) for a in angles]),('Shoulder / armpit / neckline',[render(data(True),'rest',0,a,N=640,height=h,center=c,pitch=pitch) for a,c,h,pitch in [(.7,(.2,1.4,.02),.38,.1),(-.9,(-.2,1.3,.02),.40,-.35),(.1,(0,1.48,.035),.30,.12),(2.6,(.15,1.41,.02),.38,.1)]])],out/'outer-detail.png',640)
assert not receipt['restGate'] and not receipt['motionGate'],'Unexpected diagnostic outcome: do not automatically advance construction'
