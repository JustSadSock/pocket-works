"""P0.11: bounded two-source isolated garment production study. No Cloth or adoption."""
from motion_cut import *
from time import perf_counter
from collections import Counter
import hashlib,trimesh
start=perf_counter();cc=Path(sys.argv[6]);integral=Path(sys.argv[7]);final=Path(sys.argv[8]);src=json.loads(Path(source_path).read_text());fit=np.array(src['fitting']['positions']).reshape(-1,3);ids=np.array(src['fitting']['sourceIndices']);assert np.array_equal(fit[ids],B);remap=np.full(len(fit),-1);remap[ids]=np.arange(len(B));dense=np.zeros((len(B),len(J)));np.add.at(dense,(np.arange(len(B))[:,None],bj),bw)
blob=final.read_bytes();njson=struct.unpack_from('<I',blob,12)[0];g=json.loads(blob[20:20+njson]);raw0=blob[28+njson:]
def rd(i):
 a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];width={'SCALAR':1,'VEC3':3,'VEC4':4}[a['type']];assert a['componentType']==5126;return np.frombuffer(raw0,dtype='<f4',count=a['count']*width,offset=v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,width)
for a in g['animations']:
 rot={};tr={}
 for c in a['channels']:
  j0=c['target']['node'];sm=a['samplers'][c['sampler']];ts=rd(sm['input']).ravel();vv=rd(sm['output']);assert sm.get('interpolation','LINEAR')=='LINEAR'
  if j0>=len(J):continue
  if c['target']['path']=='rotation':rot[j0]=(ts,Slerp(ts,R.from_quat(vv)))
  elif c['target']['path']=='translation':tr[j0]=(ts,vv)
 assert set(rot)==set(range(len(J)));clips[a['name']]=(rot,tr)
controls=[('rest',0),('idle',0),('walk',0),('walk',.26),('walk',.29),('walk',.77),('walk',38/48),('artisan-idle-contact-ik-v2',0),('artisan-walk-contact-ik-v2',.29),('artisan-walk-contact-ik-v2',.77)]
poses={k:transforms(*k)[:2] for k in controls};bodyposes={k:skin(B,bj,bw,*r) for k,r in poses.items()};names={j['name']:j['id'] for j in J}
def pack(d):
 d=np.maximum(d,0);j=np.argsort(-d,axis=1,kind='stable')[:,:8];w=np.take_along_axis(d,j,1);assert np.all(w.sum(1)>0);w/=w.sum(1)[:,None];return j,w
def external(name):
 p=next(cc.rglob(name+'viking.obj'));v=[];uv=[];f=[];uf=[]
 for l in p.read_text().splitlines():
  a=l.split()
  if not a:continue
  if a[0]=='v':v.append(list(map(float,a[1:4])))
  elif a[0]=='vt':uv.append(list(map(float,a[1:3])))
  elif a[0]=='f':
   face=[x.split('/') for x in a[1:]];assert all(int(x[0])>0 for x in face)
   for i in range(1,len(face)-1):
    t=[face[k] for k in [0,i,i+1]];f.append([int(x[0])-1 for x in t]);uf.append([int(x[1])-1 if len(x)>1 and x[1] else -1 for x in t])
 v,f,uv,uf=map(np.array,(v,f,uv,uf));cl=next(p.parent.glob('*.mhclo'));lines=cl.read_text().splitlines();rows=np.array([list(map(float,l.split())) for l in lines[lines.index('verts 0')+1:] if len(l.split())==9]);assert len(rows)==len(v);refs=rows[:,:3].astype(int);bary=rows[:,3:6];off=rows[:,6:];assert refs.min()>=0 and refs.max()<len(fit) and np.max(abs(bary.sum(1)-1))<3e-5;scale=np.ones(3)
 for l in lines:
  if '_scale ' in l:
   a,i,k,x=l.split();axis='xyz'.index(a[0]);scale[axis]=abs(fit[int(i),axis]-fit[int(k),axis])*10/float(x)
 q=np.einsum('nki,nk->ni',fit[refs],bary)+off*scale*.1;translation=np.median(q-v*.1,axis=0);err=np.linalg.norm(q-v*.1-translation,axis=1);valid=remap[refs]>=0;report={'name':name,'vertices':len(v),'triangles':len(f),'uvVertices':len(uv),'uvTriangles':int((uf>=0).all(1).sum()),'mappedRefs':int(valid.sum()),'totalRefs':refs.size,'negativeAffineCoefficients':int((bary<0).sum()),'scale':scale.tolist(),'coordinateTranslationM':translation.tolist(),'sourceFitResidualMm':(np.percentile(err,[50,95,100])*1000).tolist(),'objHeader':p.read_text().splitlines()[:4],'mhcloHeader':lines[:7],'objSha256':hashlib.sha256(p.read_bytes()).hexdigest(),'mhcloSha256':hashlib.sha256(cl.read_bytes()).hexdigest()}
 # Preserve raw UV corner indices, original affine placement, and full references.
 np.savez_compressed(out/(name+'-source-correspondence.npz'),original=v,uv=uv,uvFaces=uf,faces=f,sourceReferences=refs,affine=bary,offsets=off,scale=scale,adapted=q)
 if not valid.all():return q,f,None,None,report
 wb=np.maximum(bary,0);wb/=wb.sum(1)[:,None];d=np.einsum('nkj,nk->nj',dense[remap[refs]],wb);j,w=pack(d)
 return q,f,j,w,report
def topology(v,f):
 m=trimesh.Trimesh(v,f,process=False);e,c=np.unique(np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],axis=1),axis=0,return_counts=True);l=np.linalg.norm(v[e[:,0]]-v[e[:,1]],axis=1);q=v[f];a=np.linalg.norm(np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]),axis=1)/2;per=sum(np.linalg.norm(q[:,i]-q[:,(i+1)%3],axis=1)**2 for i in range(3));quality=4*np.sqrt(3)*a/np.maximum(per,1e-15);return {'vertices':len(v),'triangles':len(f),'components':m.body_count,'boundaryEdges':int((c==1).sum()),'nonmanifoldEdges':int((c>2).sum()),'windingConsistent':bool(m.is_winding_consistent),'edgeMm':(np.percentile(l,[0,5,50,95,100])*1000).tolist(),'triangleQuality':np.percentile(quality,[0,5,50,95,100]).tolist(),'degenerateTriangles':int((a<1e-12).sum())}
def measure(v,f,j,w,phases=controls,depth=True):
 E=np.unique(np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],axis=1),axis=0);L=np.linalg.norm(v[E[:,0]]-v[E[:,1]],axis=1);valid=L>1e-6;rows=[]
 for key in phases:
  r,t=poses[key];b=bodyposes[key];q=skin(v,j,w,r,t);_,pairs=classify(np.r_[q,b],np.r_[f,BF+len(v)],len(v),len(f));ratio=np.linalg.norm(q[E[:,0]]-q[E[:,1]],axis=1)[valid]/L[valid];worst=E[valid][ratio.argmax()];row={'action':key[0],'phase':key[1],'self':sum(y<len(f) for x,y in pairs),'body':sum(y>=len(f) for x,y in pairs),'max':float(ratio.max()),'p95':float(np.sort(ratio)[int((len(ratio)-1)*.95)]),'collapsed':int((ratio<.1).sum()),'shortEdges':int((~valid).sum()),'worstEdge':worst.tolist(),'worstEdgeBindMidpoint':v[worst].mean(0).tolist(),'pairs':pairs}
  if depth:
   tri=q[f];sd,_,inside=sdf(b,BF,np.r_[q,tri.mean(1)],True);neg=(sd<0)&inside;area=np.linalg.norm(np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]),axis=1)/2;row.update(depthMm=float(-sd[neg].min(initial=0)*1000),areaCm2=float(area[neg[len(q):]].sum()*1e4),signDisagreement=int(((sd<0)!=inside).sum()))
  rows.append(row)
 return {'rows':rows,'maxima':{k:max(r[k] for r in rows) for k in ['self','body','max','p95','collapsed','shortEdges']+(['depthMm','areaCm2'] if depth else [])}}
def regional(v):
 d=np.zeros((len(v),len(J)));x,y,z=v.T;h=np.array([.79,1.01,1.18,1.32,1.49]);bones=np.array([names[k] for k in ['root','spine05','spine03','spine01','spine01']]);idx=np.clip(np.searchsorted(h,y)-1,0,3);u=np.clip((y-h[idx])/(h[idx+1]-h[idx]),0,1);u=u*u*(3-2*u);d[np.arange(len(v)),bones[idx]]=1-u;np.add.at(d,(np.arange(len(v)),bones[idx+1]),u)
 for s,sign in [('L',1),('R',-1)]:
  should=P[names['upperarm01.'+s]];el=P[names['lowerarm01.'+s]];axis=el-should;length=np.linalg.norm(axis);axis/=length;a=(v-should)@axis;blend=np.clip((abs(x)-.14)/.13,0,1)*np.clip((y-1.0)/.19,0,1);blend=blend*blend*(3-2*blend)*(x*sign>=0);d*=1-blend[:,None];u=np.clip((a-(length-.055))/.11,0,1);u=u*u*(3-2*u);d[:,names['upperarm01.'+s]]+=blend*(1-u);d[:,names['lowerarm01.'+s]]+=blend*u
 return pack(d)
def save(tag,v,f,j,w):
 np.savez_compressed(out/(tag+'.npz'),v=v,f=f,j=j,w=w);trimesh.Trimesh(v,f,process=False).export(out/(tag+'.obj'))
A,af,aj,aw,ar=external('tunic');pants,pf,pj,pw,pr=external('pants');_,_,_,_,br=external('boots');bp=json.loads((integral/'sewn-document.json').read_text())['parts'][0];n=bp['outerVertexCount'];bv=np.array(bp['positions']).reshape(-1,3);bf=np.array(bp['indices']).reshape(-1,3);bj0=np.array(bp['joints8']).reshape(-1,8);bw0=np.array(bp['weights8']).reshape(-1,8);bf0=bf[np.max(bf,1)<n];assert np.array_equal(bv[:n],np.array(json.loads((integral/'sewn-assembled.json').read_text())['positions']))
report={'source':{'tunic':ar,'pants':pr,'boots':br},'scope':'ten matched archived poses, full source anatomy, isolated candidates; UV retained in original OBJ and separate raw correspondence, not new exports','stages':{}}
for tag,v,f,j,w in [('A',A,af,aj,aw),('B',bv[:n],bf0,bj0[:n],bw0[:n])]:
 m=trimesh.Trimesh(v,f,process=False);m.fix_normals();f=m.faces
 report['stages'][tag]={'topology':topology(v,f)};z=report['stages'][tag]
 for method,jj,ww in [('source',j,w),('region',*regional(v))]:
  z[method]=measure(v,f,jj,ww);save(tag+'-'+method,v,f,jj,ww);print(tag,method,z[method]['maxima'],flush=True)
 if tag=='B':q,g,jj,ww=bv,bf,bj0,bw0
 else:q,g,jj,ww,_=lined(v,f,j,w,.0025)
 z['linedSource']=measure(q,g,jj,ww);z['linedTopology']=topology(q,g);save(tag+'-lined',q,g,jj,ww);print(tag,'lined',z['linedSource']['maxima'],flush=True)
 (out/'production-stages.json').write_text(json.dumps(report,indent=2,allow_nan=False))
_,pairs=classify(np.r_[bv,B],np.r_[bf,BF+len(bv)],len(bv),len(bf));types=np.where(np.max(bf,1)<n,'outer',np.where(np.min(bf,1)>=n,'lining','rim'));counts=Counter(tuple(sorted([types[a],types[b]])) for a,b in pairs if b<len(bf));norm=normals(bv[:n],bf0);e=np.unique(np.sort(np.r_[bf0[:,[0,1]],bf0[:,[1,2]],bf0[:,[2,0]]],axis=1),axis=0);l=np.linalg.norm(bv[e[:,0]]-bv[e[:,1]],axis=1);angles=np.arccos(np.clip(np.sum(norm[e[:,0]]*norm[e[:,1]],1),-1,1));report['BThicknessDiagnosis']={'exactOriginalRestPairs':len(pairs),'bySurface':{'/'.join(k):v for k,v in counts.items()},'outerMinEdgeMm':float(l.min()*1000),'normalChangeDeg':np.percentile(np.rad2deg(angles),[50,95,100]).tolist(),'offsetMm':(np.percentile(np.linalg.norm(bv[:n]-bv[n:],axis=1),[0,50,100])*1000).tolist()}
m=trimesh.Trimesh(pants,pf,process=False);m.fix_normals();pf=m.faces;res=measure(pants,pf,pj,pw);save('pants-source',pants,pf,pj,pw);(out/'pants-control.json').write_text(json.dumps({'source':pr,'topology':topology(pants,pf),'control':res,'adopted':False},indent=2,allow_nan=False));print('pants',res['maxima'],flush=True)
report['seconds']=perf_counter()-start;(out/'production-stages.json').write_text(json.dumps(report,indent=2,allow_nan=False));print('done',report['BThicknessDiagnosis'],flush=True)
