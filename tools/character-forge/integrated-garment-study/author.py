"""One bounded historical garment fragment, not a body author or sewing simulator.
Cut anatomically guided surface with shared armhole/collar pattern lines, author drape
and connected thickness, export independent UV chart vertices. Original guide untouched.
Both attempts retained; V2 is one construction correction, not a new pose iteration.
"""
import sys,json,hashlib,math,time
from pathlib import Path
import numpy as np,trimesh
from scipy.sparse import csr_matrix
src,out=map(Path,sys.argv[1:3]);variant=sys.argv[3] if len(sys.argv)>3 else 'v2';assert variant in ['v1','v2'];out.mkdir(parents=True,exist_ok=True);start=time.perf_counter()
source=src/'makehuman-base.glb';assert hashlib.sha256(source.read_bytes()).hexdigest()=='3c76a8fd4b825df50acbaae53c00d611e3507d0f1d395097ad531d45585260fd'
m=json.loads((src/'makehuman-base.json').read_text());p=m['parts'][0];v=np.array(p['positions']).reshape(-1,3);f=np.array(p['indices']).reshape(-1,3);joints=m['joints'];js=np.array(p['joints8']).reshape(-1,8);ws=np.array(p['weights8']).reshape(-1,8);J={j['name']:np.array(j['position']) for j in joints}
unit=lambda a:a/np.maximum(np.linalg.norm(a,axis=-1,keepdims=True),1e-12)
def smooth(a,b,x):t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
u=J['upperarm01.L'];d=unit(J['lowerarm01.L']-u);X=v.copy();X[:,0]=abs(X[:,0]);long=(X-u)@d
neckline=1.474+.12*smooth(.068,.150,abs(v[:,0]))-.032*smooth(.05,.13,v[:,2])*np.exp(-(v[:,0]/.07)**2)
fields=np.c_[v[:,1]-1.075,neckline-v[:,1],.238-long+.8*(1-smooth(.125,.205,abs(v[:,0]))),neckline-v[:,1]-.023,long-.026,v[:,2]-.025]
P=v.tolist();W=[{int(k):float(t) for k,t in zip(a,b) if t>0} for a,b in zip(js,ws)];S=fields.tolist();cache={}
def edge(a,b,k):
 key=(min(a,b),max(a,b),k)
 if key in cache:return cache[key]
 va,vb=S[a][k],S[b][k];t=va/(va-vb)
 if t<1e-9:return a
 if t>1-1e-9:return b
 i=len(P);P.append(((1-t)*np.array(P[a])+t*np.array(P[b])).tolist());s=(1-t)*np.array(S[a])+t*np.array(S[b]);s[k]=0;S.append(s.tolist());w={}
 for q,r in [(a,1-t),(b,t)]:
  for joint,x in W[q].items():w[joint]=w.get(joint,0)+r*x
 W.append(w);cache[key]=i;return i
def clip(poly,k,sign=1):
 if not poly:return []
 result=[]
 for a,b in zip(poly,poly[1:]+poly[:1]):
  aok=sign*S[a][k]>=-1e-10;bok=sign*S[b][k]>=-1e-10
  if aok:result.append(a)
  if aok!=bok:result.append(edge(a,b,k))
 result=[a for i,a in enumerate(result) if i==0 or a!=result[i-1]]
 if len(result)>1 and result[0]==result[-1]:result.pop()
 return result if len(result)>=3 else []
faces=[];labels=[]
for tri in f:
 poly=tri.tolist()
 for k in range(3):poly=clip(poly,k)
 if not poly:continue
 panels=[(poly,'')]
 for k,tags in [(3,('wool','linen')),(4,('sleeve','torso')),(5,('front','back'))]:
  nxt=[]
  for a,tag in panels:
   vals=np.array([S[i][k] for i in a]);choices=[(1,tags[0])] if vals.min()>=-1e-10 else [(-1,tags[1])] if vals.max()<=1e-10 else [(1,tags[0]),(-1,tags[1])]
   for sign,label in choices:
    q=clip(a,k,sign)
    if q:nxt.append((q,tag+'/'+label))
  panels=nxt
 for poly,label in panels:
  for b,c in zip(poly[1:-1],poly[2:]):
   if len({poly[0],b,c})==3:faces.append([poly[0],b,c]);labels.append(label[1:])
F=np.array(faces);used=np.unique(F);mp=np.full(len(P),-1);mp[used]=np.arange(len(used));F=mp[F];G=np.array(P)[used];sc=np.array(S)[used];WW=[W[i] for i in used];n=len(G)
a=np.linalg.norm(np.cross(G[F[:,1]]-G[F[:,0]],G[F[:,2]]-G[F[:,0]]),axis=1);assert a.min()>1e-12,('degenerate cut',a.min())
E=np.sort(np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]],axis=1);E,c=np.unique(E,axis=0,return_counts=True);assert c.max()==2;boundary=E[c==1];assert len(boundary)>0
A=csr_matrix((np.ones(len(E)*2),(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),shape=(n,n));deg=np.array(A.sum(1)).ravel();assert deg.min()>0
bnd=np.zeros(n,bool);bnd[boundary.ravel()]=True
def cloth_field(V0,t,neckD):
 x,y,z=V0.T;ax=abs(x);sleeve=smooth(-.045,.10,t);neck=smooth(0,.065,neckD);front=smooth(-.02,.10,z);under=1-smooth(1.27,1.39,y)
 base=(.027+.008*front+.004*smooth(1.1,1.32,y))*(1-sleeve)+(.020+.006*(1-smooth(.12,.23,t)))*sleeve
 base*=.35+.65*neck
 base+=.0035*np.exp(-((t-.026)/.012)**2)+.0018*np.exp(-((neckD-.023)/.006)**2)
 foldA=(.0035+.004*under)*np.cos(13*(z-.025)+29*t+.55*np.sin(24*y))*np.exp(-((t-.10)/.13)**2)*smooth(.015,.055,ax)
 foldB=.0045*np.cos(34*x+3.5*np.sin(11*y))*smooth(1.075,1.17,y)*(1-smooth(1.22,1.37,y))*(1-sleeve)
 return base+(foldA+foldB)*neck,.0038-.0011*(1-smooth(.015,.028,neckD))
if variant=='v1':
 Q=G.copy()
 for _ in range(5):Q+=.37*(A@Q/deg[:,None]-Q)*(~bnd)[:,None]
 N=trimesh.Trimesh(Q,F,process=False).vertex_normals.copy();N=unit(N+A@N/deg[:,None]);off,thick=cloth_field(G,sc[:,4]+.026,sc[:,1]);outer=Q+N*off[:,None];inner=outer-N*thick[:,None]
else:
 # Construct on original topology first, then clip; limit offset by local concavity.
 OE=np.unique(np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],axis=1),axis=0);AA=csr_matrix((np.ones(len(OE)*2),(np.r_[OE[:,0],OE[:,1]],np.r_[OE[:,1],OE[:,0]])),shape=(len(v),len(v)));DD=np.array(AA.sum(1)).ravel();Q=v.copy()
 for _ in range(3):Q+=.32*(AA@Q/DD[:,None]-Q)
 N=trimesh.Trimesh(Q,f,process=False).vertex_normals.copy();N=unit(N+AA@N/DD[:,None]);off,thick0=cloth_field(v,long,fields[:,1])
 E0=Q[OE[:,1]]-Q[OE[:,0]];DN=N[OE[:,1]]-N[OE[:,0]];den=np.einsum('ij,ij->i',E0,DN);rad=np.full(len(OE),.1);neg=den<0;rad[neg]=.65*np.einsum('ij,ij->i',E0[neg],E0[neg])/(-den[neg]);cap=np.full(len(v),.10);np.minimum.at(cap,OE[:,0],rad);np.minimum.at(cap,OE[:,1],rad);off=np.minimum(off,np.maximum(.006,cap));outer0=Q+N*off[:,None];inner0=outer0-N*thick0[:,None]
 outer_list=outer0.tolist();inner_list=inner0.tolist()
 for (a,b,k),i in sorted(cache.items(),key=lambda z:z[1]):
  assert i==len(outer_list)
  t0=S[a][k]/(S[a][k]-S[b][k]);outer_list.append(((1-t0)*np.array(outer_list[a])+t0*np.array(outer_list[b])).tolist());inner_list.append(((1-t0)*np.array(inner_list[a])+t0*np.array(inner_list[b])).tolist())
 outer=np.array(outer_list)[used];inner=np.array(inner_list)[used];thick=np.linalg.norm(outer-inner,axis=1)
V=np.r_[outer,inner];count={}
for a,b,c in F:
 for i,j in [(a,b),(b,c),(c,a)]:
  key=tuple(sorted((i,j)));count.setdefault(key,[]).append((int(i),int(j)))
rim=[];rl=[]
for pairs in count.values():
 if len(pairs)!=1:continue
 a,b=pairs[0];rim.extend([[b,a,a+n],[b,a+n,b+n]]);rl.extend(['rim','rim'])
FF=np.r_[F,F[:,::-1]+n,np.array(rim)];alllabels=labels+labels+rl;mesh=trimesh.Trimesh(V,FF,process=False);assert mesh.is_watertight and mesh.is_winding_consistent and mesh.body_count==1 and mesh.volume>0
def weights(w,k):
 a=sorted(w.items(),key=lambda x:(-x[1],x[0]))[:k];s=sum(x for _,x in a);return [j for j,x in a]+[0]*(k-len(a)),[x/s for j,x in a]+[0.]*(k-len(a))
W8=[weights(w,8) for w in WW]*2;W4=[weights(w,4) for w in WW]*2;discard=max(1-sum(t for _,t in sorted(w.items(),key=lambda x:-x[1])[:8]) for w in WW)
No=trimesh.Trimesh(outer,F,process=False).vertex_normals.copy();Ni=trimesh.Trimesh(inner,F[:,::-1],process=False).vertex_normals.copy();NV=np.r_[No,Ni]
parts=[];physical=[];uvrows=[]
for kind in ['wool','linen']:
 positions=[];normals=[];uv=[];inds=[];ids=[];weights4=[];ids8=[];weights8=[];mapping={};phys=[];fallback=0;per=.10 if kind=='wool' else .08
 for fi,tri in enumerate(FF):
  lab=alllabels[fi];mat='linen' if lab.startswith('linen') else 'wool'
  if lab=='rim':mat='linen' if np.mean(sc[tri%n,1])<.009 else 'wool'
  if kind!=mat:continue
  layer=0 if fi<len(F) else 1 if fi<2*len(F) else 2;pts=V[tri];fn=unit(np.cross(pts[1]-pts[0],pts[2]-pts[0]));side=1 if pts[:,0].mean()>=0 else -1
  local=pts.copy();local[:,0]*=side;delta=local-u;isarm='/sleeve/' in lab and not lab.startswith('linen')
  if isarm:
   a0=np.array([d[1],-d[0],0]);ang=np.arctan2(delta[:,2],delta@a0);Y=delta@d;radius=.077
  else:
   ang=np.arctan2(pts[:,2]-.025,pts[:,0]);Y=pts[:,1];radius=.17
  theta=ang[0]+(ang-ang[0]+np.pi)%(2*np.pi)-np.pi;chart=('arm'+str(side) if isarm else 'torso',layer)
  UV=np.c_[theta*radius/per,Y/per];det=np.linalg.det(UV[1:]-UV[0]);area=np.linalg.norm(np.cross(pts[1]-pts[0],pts[2]-pts[0]))
  if layer==2 or abs(det)<area/per**2*.08:
   k=int(np.argmax(abs(fn)));a0,b0=[i for i in range(3) if i!=k];UV=pts[:,[a0,b0]]/per;chart=('planar',layer,k);det=np.linalg.det(UV[1:]-UV[0]);fallback+=1
  assert abs(det)>1e-12
  face=[]
  for i,coord in zip(tri,UV):
   normal=fn if layer==2 else NV[i];key=(int(i),chart,1 if det>0 else -1,round(float(coord[0]),9),round(float(coord[1]),9),tuple(np.round(normal,8)) if layer==2 else ())
   if key not in mapping:
    mapping[key]=len(positions);positions.append(V[i].tolist());normals.append(normal.tolist());uv.append(coord.tolist());ids.append(W4[i][0]);weights4.append(W4[i][1]);ids8.append(W8[i][0]);weights8.append(W8[i][1]);phys.append(int(i))
   face.append(mapping[key])
  inds.append(face)
 parts.append({'name':kind+' garment','component':'garment study','binding':0,'color':[1,1,1],'material':{'kind':kind},'positions':np.ravel(positions).tolist(),'normals':np.ravel(normals).tolist(),'texcoords':np.ravel(uv).tolist(),'indices':np.ravel(inds).tolist(),'joints':np.ravel(ids).tolist(),'weights':np.ravel(weights4).tolist(),'joints8':np.ravel(ids8).tolist(),'weights8':np.ravel(weights8).tolist()});physical.append(phys);uvrows.append({'material':kind,'vertices':len(positions),'triangles':len(inds),'fallbackFaces':fallback})
body=dict(p);body['color']=[.46,.32,.25];body['material']={'roughness':.72,'metallic':0};body['name']='Original anatomy guide';m['parts']=[body]+parts;m['spec']['recipe']='integrated-anatomical-garment-study';m['spec']['actions']=[];m['spec']['provenance'].append({'author':'Pocket Works','license':'original','origin':'independent cut, sculpted drape, armhole/collar lines, thick shell on original anatomical guide'});m['approval']='research-only';m['statistics']={'vertices':sum(len(x['positions'])//3 for x in m['parts']),'triangleCount':sum(len(x['indices'])//3 for x in m['parts']),'joints':len(joints)}
(out/'model.json').write_text(json.dumps(m,separators=(',',':'),allow_nan=False));(out/'topology.json').write_text(json.dumps({'positions':V.tolist(),'faces':FF.tolist(),'outerCount':n,'labels':alllabels,'exportPhysicalIds':physical,'joints8':[a for a,b in W8],'weights8':[b for a,b in W8]},separators=(',',':')));(out/'author-receipt.json').write_text(json.dumps({'variant':variant,'sourceSha256':hashlib.sha256(source.read_bytes()).hexdigest(),'sourceShapeUnchanged':True,'closed':bool(mesh.is_watertight),'components':int(mesh.body_count),'oriented':bool(mesh.is_winding_consistent),'volumeM3':float(mesh.volume),'physicalVertices':len(V),'physicalTriangles':len(FF),'maxDiscardedWeight':float(discard),'thicknessMm':[float(thick.min()*1000),float(thick.max()*1000)],'uv':uvrows,'seconds':time.perf_counter()-start,'scope':'one garment fragment, no fit or artistic admission'},indent=2));print(m['statistics'],uvrows,len(V),len(FF))
