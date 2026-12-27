"""Attach exact archived authored joint tracks to an isolated native garment.
Verify native original tracks byte for byte; audit all 139 actual final GLB states.
No rigid nodes in isolated resources, no production qualification.
"""
from pose_tailor import *
from copy import deepcopy
import hashlib
from time import perf_counter
start=perf_counter();native=Path(sys.argv[6]);archive=Path(sys.argv[7]);label=sys.argv[8];mode=sys.argv[9];assert mode in ['open','lined']
def read(path):
 b=path.read_bytes();n=struct.unpack_from('<I',b,12)[0];return json.loads(b[20:20+n]),b[28+n:]
def access(g,b,i):
 a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];dtype={5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']];width={'SCALAR':1,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']];assert not a.get('sparse') and not a.get('normalized') and v.get('byteStride',np.dtype(dtype).itemsize*width)==np.dtype(dtype).itemsize*width;return np.frombuffer(b,dtype=dtype,count=a['count']*width,offset=v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(a['count'],width)
g,raw=read(native);src,srcraw=read(archive);assert g['skins'][0]['joints']==src['skins'][0]['joints']==list(range(len(J)));assert g['nodes'][:len(J)]==src['nodes'][:len(J)];assert np.array_equal(access(g,raw,g['skins'][0]['inverseBindMatrices']),access(src,srcraw,src['skins'][0]['inverseBindMatrices']))
def channels(g,b,a):
 return {(c['target']['node'],c['target']['path']):(access(g,b,a['samplers'][c['sampler']]['input']),access(g,b,a['samplers'][c['sampler']]['output']),a['samplers'][c['sampler']].get('interpolation','LINEAR')) for c in a['channels'] if c['target']['node']<len(J)}
assert [a['name'] for a in g['animations']]==['idle','walk'];assert [a['name'] for a in src['animations']][:2]==['idle','walk']
for a,b in zip(g['animations'],src['animations'][:2]):
 x=channels(g,raw,a);y=channels(src,srcraw,b);assert x.keys()==y.keys();assert all(x[k][2]==y[k][2] and np.array_equal(x[k][0],y[k][0]) and np.array_equal(x[k][1],y[k][1]) for k in x)
buf=bytearray(raw);copied={}
def copy(i):
 if i in copied:return copied[i]
 a=deepcopy(src['accessors'][i]);q=access(src,srcraw,i);buf.extend(b'\0'*(-len(buf)%4));off=len(buf);buf.extend(q.tobytes());g['bufferViews'].append({'buffer':0,'byteOffset':off,'byteLength':q.nbytes});a['bufferView']=len(g['bufferViews'])-1;a['byteOffset']=0;g['accessors'].append(a);copied[i]=len(g['accessors'])-1;return copied[i]
for a in src['animations'][2:]:
 assert a['name'] in ['artisan-walk-contact-ik-v2','artisan-idle-contact-ik-v2'];q={'name':a['name'],'channels':[],'samplers':[]}
 for c in a['channels']:
  if c['target']['node']>=len(J):continue
  sm=deepcopy(a['samplers'][c['sampler']]);sm['input']=copy(sm['input']);sm['output']=copy(sm['output']);q['channels'].append({'sampler':len(q['samplers']),'target':deepcopy(c['target'])});q['samplers'].append(sm)
 g['animations'].append(q)
g['buffers'][0]['byteLength']=len(buf);g.setdefault('extras',{})['garmentStudy']={'nativeSha256':hashlib.sha256(native.read_bytes()).hexdigest(),'authoredMotionSha256':hashlib.sha256(archive.read_bytes()).hexdigest(),'scope':'isolated unqualified; copied exact archived joint tracks only; no new motion or rigid node claims','mode':mode};js=json.dumps(g,separators=(',',':'),allow_nan=False).encode();js+=b' '*(-len(js)%4);dst=out/(label+'-four-clips.glb');dst.write_bytes(struct.pack('<III',0x46546c67,2,28+len(js)+len(buf))+struct.pack('<II',len(js),0x4e4f534a)+js+struct.pack('<II',len(buf),0x004e4942)+buf)
g,b=read(dst);assert b[:len(raw)]==raw;assert len(g['animations'])==4
for a,original in zip(g['animations'],src['animations']):
 x=channels(g,b,a);y=channels(src,srcraw,original);assert x.keys()==y.keys() and all(x[k][2]==y[k][2] and np.array_equal(x[k][0],y[k][0]) and np.array_equal(x[k][1],y[k][1]) for k in x);rot={};tr={}
 for (i,p),(ts,v,method) in x.items():
  if p=='rotation':rot[i]=(ts.ravel(),Slerp(ts.ravel(),R.from_quat(v)))
  elif p=='translation':tr[i]=(ts.ravel(),v)
  else:raise RuntimeError('Unsupported track')
 assert set(rot)==set(range(len(J)));clips[a['name']]=(rot,tr)
p,=[p for mesh in g['meshes'] for p in mesh['primitives']];a=p['attributes'];v=access(g,b,a['POSITION']).astype(float);f=access(g,b,p['indices']).reshape(-1,3).astype(int);j=np.c_[access(g,b,a['JOINTS_0']),access(g,b,a['JOINTS_1'])];w=np.c_[access(g,b,a['WEIGHTS_0']),access(g,b,a['WEIGHTS_1'])].astype(float);assert np.allclose(w.sum(1),1,atol=1e-5,rtol=0) and np.isfinite(v).all() and w.min()>=0 and j.max()<len(J)
e,inc=np.unique(np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],axis=1),axis=0,return_counts=True);L=np.linalg.norm(v[e[:,0]]-v[e[:,1]],axis=1);valid=L>1e-6;walk=[i/48 for i in range(49)]+[(6*i+.5)/48 for i in range(8)]+[.26,.29,.77];ph=[('rest',0)]+[(a,i/8) for a in ['idle','artisan-idle-contact-ik-v2'] for i in range(9)]+[(a,i) for a in ['walk','artisan-walk-contact-ik-v2'] for i in walk];rows=[]
for action,phase in ph:
 r,t,_,_=transforms(action,phase);q=skin(v,j,w,r,t);body=skin(B,bj,bw,r,t);_,pairs=classify(np.r_[q,body],np.r_[f,BF+len(v)],len(v),len(f));ratio=np.linalg.norm(q[e[:,0]]-q[e[:,1]],axis=1)[valid]/L[valid];row={'action':action,'phase':phase,'self':sum(y<len(f) for x,y in pairs),'body':sum(y>=len(f) for x,y in pairs),'max':float(ratio.max()),'p95':float(np.sort(ratio)[int((len(ratio)-1)*.95)]),'collapsed':int((ratio<.1).sum()),'pairs':pairs}
 if phase in [0,.26,.29,.77,38/48]:
  tri=q[f];sd,_,inside=sdf(body,BF,np.r_[q,tri.mean(1)],True);neg=(sd<0)&inside;area=np.linalg.norm(np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]),axis=1)/2;row.update(depthMm=float(-sd[neg].min(initial=0)*1000),areaCm2=float(area[neg[len(q):]].sum()*1e4),signDisagreement=int(((sd<0)!=inside).sum()))
 rows.append(row)
maxima={k:max(x[k] for x in rows if k in x) for k in ['self','body','max','p95','collapsed','depthMm','areaCm2']};report={'states':len(rows),'mode':mode,'sha256':hashlib.sha256(dst.read_bytes()).hexdigest(),'maxima':maxima,'boundaryEdges':int((inc==1).sum()),'nonmanifoldEdges':int((inc>2).sum()),'shortEdges':int((~valid).sum()),'originalJointChannelsByteIdentical':True,'adaptedJointChannelsByteIdentical':True,'gate':bool(mode=='lined' and np.all(inc==2) and valid.all() and maxima['self']==maxima['body']==maxima['collapsed']==0 and maxima['max']<=1.6 and maxima['p95']<=1.15),'rows':rows,'seconds':perf_counter()-start,'scope':'independent actual exported isolated final four-clip GLB; open surface is diagnostic only, no whole-character or runtime qualification'};(out/(label+'-native139.json')).write_text(json.dumps(report,separators=(',',':'),allow_nan=False));print(label,maxima,'gate',report['gate'],flush=True)
